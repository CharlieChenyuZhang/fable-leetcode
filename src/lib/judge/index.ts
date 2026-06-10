/**
 * The FableCode judge: executes untrusted user solutions in a child process
 * (node / python3) inside a fresh temp directory and grades the results.
 *
 * Server-side Node code only — never import this from client components.
 *
 * Flow:
 *   1. mkdtemp("fable-judge-") under os.tmpdir().
 *   2. Write solution.js/solution.py, harness.js/harness.py, testcases.json.
 *   3. Spawn the runtime with cwd = temp dir and a minimal env; the harness
 *      appends one NDJSON record per event to results.ndjson (fsynced), so a
 *      hang still leaves earlier results readable.
 *   4. Hard SIGKILL at min(timeLimitMs * numTests + 2000, 62000) ms.
 *   5. Parse results.ndjson and map onto a JudgeResult per the contract in
 *      src/lib/types.ts.
 */
import { spawn } from "child_process";
import { promises as fs } from "fs";
import os from "os";
import path from "path";

import type {
  JudgeOptions,
  JudgeResult,
  TestResult,
  TestStatus,
  Verdict,
} from "@/lib/types";
import { JS_HARNESS, PY_HARNESS } from "./harnesses";

/** Hard cap applied to every stored string (stdout, errors, actual values). */
const MAX_OUTPUT_CHARS = 10000;
const DEFAULT_TIME_LIMIT_MS = 2000;
const KILL_GRACE_MS = 2000;
// Backstop above the worst legitimate batch: problem creation allows up to
// 30 test cases × 2s + grace. A lower cap would spuriously kill valid runs.
const MAX_WALL_CLOCK_MS = 62000;

const VALID_TEST_STATUSES: ReadonlySet<string> = new Set([
  "passed",
  "wrong_answer",
  "runtime_error",
  "time_limit_exceeded",
]);

const STATUS_TO_VERDICT: Record<Exclude<TestStatus, "passed">, Verdict> = {
  wrong_answer: "WRONG_ANSWER",
  runtime_error: "RUNTIME_ERROR",
  time_limit_exceeded: "TIME_LIMIT_EXCEEDED",
};

function truncate(s: string): string {
  return s.length > MAX_OUTPUT_CHARS ? s.slice(0, MAX_OUTPUT_CHARS) : s;
}

interface ChildOutcome {
  /** True when the parent SIGKILLed the child at the wall-clock deadline. */
  killed: boolean;
  /** Non-null when the process could not be spawned at all (e.g. no python3). */
  spawnError: string | null;
  /** Tail of the child's stderr, capped at MAX_OUTPUT_CHARS. */
  stderr: string;
}

function runChild(
  command: string,
  args: string[],
  cwd: string,
  killAfterMs: number,
): Promise<ChildOutcome> {
  return new Promise((resolve) => {
    let settled = false;
    let killed = false;
    let stderr = "";

    const child = spawn(command, args, {
      cwd,
      // Minimal env for the untrusted child. NODE_ENV is included because
      // Next.js augments ProcessEnv to require it.
      env: {
        PATH: process.env.PATH ?? "/usr/local/bin:/usr/bin:/bin",
        NODE_ENV: process.env.NODE_ENV,
      },
      stdio: ["ignore", "ignore", "pipe"],
      // Own process group, so user-spawned grandchildren can be reaped too.
      detached: true,
    });

    // SIGKILL the whole group: killing only the direct child would leave
    // grandchildren alive, holding the stderr pipe open forever.
    const killGroup = () => {
      if (child.pid !== undefined) {
        try {
          process.kill(-child.pid, "SIGKILL");
          return;
        } catch {
          /* group already gone */
        }
      }
      try {
        child.kill("SIGKILL");
      } catch {
        /* child already gone */
      }
    };

    const timer = setTimeout(() => {
      killed = true;
      killGroup();
    }, killAfterMs);

    const settle = (spawnError: string | null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      // Reap anything user code left running in the group.
      killGroup();
      resolve({ killed, spawnError, stderr });
    };

    child.stderr?.on("data", (chunk: Buffer) => {
      // Keep only the tail.
      stderr = (stderr + chunk.toString("utf8")).slice(-MAX_OUTPUT_CHARS);
    });
    child.on("error", (err) => {
      settle(err instanceof Error ? err.message : String(err));
    });
    child.on("close", () => settle(null));
    // "close" additionally waits for the stderr pipe to drain, which a
    // grandchild that inherited the fd can block indefinitely — so also
    // settle shortly after process death, leaving pending stderr a moment
    // to flush.
    child.on("exit", () => {
      setTimeout(() => settle(null), 250);
    });
  });
}

interface RawTestRecord {
  status: TestStatus;
  actual: string | null;
  stdout: string;
  error: string | null;
  timeMs: number;
}

interface ParsedRecords {
  /** Loader/compile failure message reported by the harness sentinel. */
  compileError: string | null;
  /** Whether ANY record (sentinel or test) was successfully parsed. */
  sawAnyRecord: boolean;
  tests: Map<number, RawTestRecord>;
}

async function readRecords(resultsPath: string): Promise<ParsedRecords> {
  let raw = "";
  try {
    raw = await fs.readFile(resultsPath, "utf8");
  } catch {
    // Missing file: the child never got far enough to write anything.
  }
  const parsed: ParsedRecords = { compileError: null, sawAnyRecord: false, tests: new Map() };
  for (const line of raw.split("\n")) {
    if (!line.trim()) continue;
    let rec: unknown;
    try {
      rec = JSON.parse(line);
    } catch {
      continue; // partial line written right before a hard kill — ignore
    }
    if (typeof rec !== "object" || rec === null) continue;
    const r = rec as Record<string, unknown>;
    parsed.sawAnyRecord = true;
    if (r.type === "compile_error") {
      parsed.compileError = truncate(
        typeof r.error === "string" && r.error.length > 0
          ? r.error
          : "Failed to load solution.",
      );
    } else if (r.type === "test" && typeof r.index === "number") {
      const status: TestStatus =
        typeof r.status === "string" && VALID_TEST_STATUSES.has(r.status)
          ? (r.status as TestStatus)
          : "runtime_error";
      parsed.tests.set(r.index, {
        status,
        actual: typeof r.actual === "string" ? truncate(r.actual) : null,
        stdout: typeof r.stdout === "string" ? truncate(r.stdout) : "",
        error: typeof r.error === "string" ? truncate(r.error) : null,
        timeMs:
          typeof r.timeMs === "number" && Number.isFinite(r.timeMs)
            ? Math.max(0, r.timeMs)
            : 0,
      });
    }
    // r.type === "loaded" only flips sawAnyRecord.
  }
  return parsed;
}

/**
 * Remove the judge temp-dir prefix from error messages/tracebacks so users
 * see "solution.js:3" rather than the server's filesystem layout. macOS
 * reports the realpath (/private/var/…) while os.tmpdir() gives /var/…, so
 * both forms are stripped.
 */
function scrubPaths(message: string, tmpDir: string): string {
  return message
    .split("/private" + tmpDir + path.sep)
    .join("")
    .split(tmpDir + path.sep)
    .join("");
}

/**
 * Run the user's code against the given test cases and grade it.
 * Never rejects for user-code failures — those map onto verdicts; it only
 * throws for unexpected infrastructure errors (e.g. temp dir creation).
 */
export async function runJudge(options: JudgeOptions): Promise<JudgeResult> {
  const timeLimitMs = options.timeLimitMs ?? DEFAULT_TIME_LIMIT_MS;
  const totalCount = options.testCases.length;

  // functionName is interpolated into solution.js; guard against anything
  // that is not a plain identifier.
  if (!/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(options.functionName)) {
    return {
      verdict: "COMPILE_ERROR",
      results: [],
      passedCount: 0,
      totalCount,
      runtimeMs: 0,
      error: "Invalid function name: " + options.functionName,
    };
  }

  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "fable-judge-"));
  try {
    const isJs = options.language === "javascript";
    const harnessPath = path.join(tmpDir, isJs ? "harness.js" : "harness.py");
    // For JS, export the plain top-level function declaration so the harness
    // can require() it. Python's harness imports the module directly.
    const solutionSource = isJs
      ? options.code + "\nmodule.exports = { " + options.functionName + " };\n"
      : options.code;

    await Promise.all([
      fs.writeFile(path.join(tmpDir, isJs ? "solution.js" : "solution.py"), solutionSource, "utf8"),
      fs.writeFile(harnessPath, isJs ? JS_HARNESS : PY_HARNESS, "utf8"),
      fs.writeFile(
        path.join(tmpDir, "testcases.json"),
        JSON.stringify({
          functionName: options.functionName,
          judgeType: options.judgeType,
          timeLimitMs,
          tests: options.testCases.map((t) => ({ input: t.input, expected: t.expected })),
        }),
        "utf8",
      ),
    ]);

    const killAfterMs = Math.min(
      timeLimitMs * Math.max(totalCount, 1) + KILL_GRACE_MS,
      MAX_WALL_CLOCK_MS,
    );
    const command = isJs ? process.execPath : "python3";
    const outcome = await runChild(command, [harnessPath], tmpDir, killAfterMs);
    const records = await readRecords(path.join(tmpDir, "results.ndjson"));

    if (records.compileError !== null) {
      return {
        verdict: "COMPILE_ERROR",
        results: [],
        passedCount: 0,
        totalCount,
        runtimeMs: 0,
        error: scrubPaths(records.compileError, tmpDir),
      };
    }

    if (outcome.spawnError !== null || (!records.sawAnyRecord && !outcome.killed)) {
      // Died before producing any sentinel/result (crash, missing runtime…).
      const detail =
        [outcome.spawnError, outcome.stderr.trim()].filter(Boolean).join("\n") ||
        "The judge process exited unexpectedly before producing any results.";
      return {
        verdict: "RUNTIME_ERROR",
        results: [],
        passedCount: 0,
        totalCount,
        runtimeMs: 0,
        error: truncate(scrubPaths(detail, tmpDir)),
      };
    }

    // Collect consecutively-reported tests starting at index 0.
    const results: TestResult[] = [];
    for (let i = 0; i < totalCount; i++) {
      const rec = records.tests.get(i);
      if (!rec) break;
      results.push({
        passed: rec.status === "passed",
        status: rec.status,
        input: options.testCases[i].input,
        expected: options.testCases[i].expected,
        actual: rec.actual,
        stdout: rec.stdout,
        error: rec.error === null ? null : scrubPaths(rec.error, tmpDir),
        timeMs: Math.round(rec.timeMs),
      });
    }

    if (results.length < totalCount) {
      // The child died before reporting every test; tests after the first
      // unreported one stay unreported. If the parent SIGKILLed it at the
      // wall-clock deadline, that test is the hang (TLE). Otherwise the
      // child crashed or exited on its own (process.exit, interpreter
      // abort, OOM…) — that is a runtime error, not a timeout.
      const i = results.length;
      if (outcome.killed) {
        results.push({
          passed: false,
          status: "time_limit_exceeded",
          input: options.testCases[i].input,
          expected: options.testCases[i].expected,
          actual: null,
          stdout: "",
          error: null,
          timeMs: timeLimitMs,
        });
      } else {
        results.push({
          passed: false,
          status: "runtime_error",
          input: options.testCases[i].input,
          expected: options.testCases[i].expected,
          actual: null,
          stdout: "",
          error: truncate(
            scrubPaths(
              outcome.stderr.trim() ||
                "The process exited unexpectedly while running this test.",
              tmpDir,
            ),
          ),
          timeMs: 0,
        });
      }
    }

    const firstFailing = results.find((r) => !r.passed);
    const verdict: Verdict = firstFailing
      ? STATUS_TO_VERDICT[firstFailing.status as Exclude<TestStatus, "passed">]
      : results.length === totalCount
        ? "ACCEPTED"
        : "TIME_LIMIT_EXCEEDED"; // defensive; unreachable

    return {
      verdict,
      results,
      passedCount: results.filter((r) => r.passed).length,
      totalCount,
      runtimeMs: Math.round(results.reduce((sum, r) => sum + r.timeMs, 0)),
      error: null,
    };
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true }).catch(() => undefined);
  }
}
