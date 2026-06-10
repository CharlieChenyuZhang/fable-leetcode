/**
 * Shared contracts for fable-leetcode.
 *
 * This file is the single source of truth for the shapes exchanged between
 * the judge (src/lib/judge), the API routes (src/app/api), the UI, and the
 * seed data (src/data/problems). Do not redefine these types elsewhere.
 */

export type Language = "javascript" | "python";
export type Difficulty = "EASY" | "MEDIUM" | "HARD";

/**
 * How a problem's expected output is compared against the user's output:
 *  - "exact":     recursive deep equality.
 *  - "unordered": arrays are compared as multisets, recursively — every array
 *                 (at any depth) is canonicalized by sorting its elements by
 *                 their JSON encoding before comparison. Use for problems like
 *                 3Sum / Group Anagrams where order of results doesn't matter.
 *  - "float":     numbers compare equal when |a - b| < 1e-6, recursively.
 */
export type JudgeType = "exact" | "unordered" | "float";

export type Verdict =
  | "ACCEPTED"
  | "WRONG_ANSWER"
  | "TIME_LIMIT_EXCEEDED"
  | "RUNTIME_ERROR"
  | "COMPILE_ERROR";

export const LANGUAGES: Language[] = ["javascript", "python"];

export const LANGUAGE_LABELS: Record<Language, string> = {
  javascript: "JavaScript",
  python: "Python 3",
};

// ---------------------------------------------------------------------------
// Judge (src/lib/judge) — implemented server-side only
// ---------------------------------------------------------------------------

/** A test case as fed to the judge. Both fields are JSON-encoded strings. */
export interface JudgeTestCase {
  /** JSON-encoded array of arguments, e.g. "[[2,7,11,15],9]" */
  input: string;
  /** JSON-encoded expected value, e.g. "[0,1]" */
  expected: string;
}

export interface JudgeOptions {
  language: Language;
  /** Full user source code defining the target function. */
  code: string;
  /** Name of the function to call, same for both languages, e.g. "twoSum". */
  functionName: string;
  judgeType: JudgeType;
  testCases: JudgeTestCase[];
  /** Per-test time limit in ms. Default 2000. */
  timeLimitMs?: number;
}

export type TestStatus =
  | "passed"
  | "wrong_answer"
  | "runtime_error"
  | "time_limit_exceeded";

export interface TestResult {
  passed: boolean;
  status: TestStatus;
  /** Echo of JudgeTestCase.input (JSON-encoded args array). */
  input: string;
  /** Echo of JudgeTestCase.expected (JSON-encoded value). */
  expected: string;
  /** JSON-encoded actual return value, or null when the test errored/timed out. */
  actual: string | null;
  /** Captured console.log/print output for this test (possibly truncated). */
  stdout: string;
  /** Error message + traceback for runtime errors, else null. */
  error: string | null;
  timeMs: number;
}

/**
 * Verdict semantics:
 *  - COMPILE_ERROR: code failed to parse/load. `results` may be empty and
 *    `error` holds the compiler/loader message.
 *  - Otherwise all test cases are executed (until a hard kill on hang) and the
 *    FIRST non-passing test determines the verdict:
 *    wrong_answer → WRONG_ANSWER, runtime_error → RUNTIME_ERROR,
 *    time_limit_exceeded → TIME_LIMIT_EXCEEDED.
 *  - ACCEPTED when every test passed.
 */
export interface JudgeResult {
  verdict: Verdict;
  results: TestResult[];
  passedCount: number;
  totalCount: number;
  /** Total wall-clock ms spent executing tests. */
  runtimeMs: number;
  /** Top-level error (compile/loader failure), else null. */
  error: string | null;
}

// ---------------------------------------------------------------------------
// API shapes (src/app/api)
// ---------------------------------------------------------------------------

/** GET /api/problems → ProblemsListResponse */
export interface ProblemListItem {
  slug: string;
  title: string;
  difficulty: Difficulty;
  tags: string[];
  order: number;
  /** Per-user status; null when logged out or never attempted. */
  status: "solved" | "attempted" | null;
  /** Username of the creator; null for built-in problems. */
  author: string | null;
}

export interface ProblemsListResponse {
  problems: ProblemListItem[];
}

/** Sample (visible) test case shown in the UI. JSON-encoded strings. */
export interface SampleCase {
  input: string;
  expected: string;
}

/** GET /api/problems/[slug] → ProblemDetail */
export interface ProblemDetail {
  slug: string;
  title: string;
  difficulty: Difficulty;
  tags: string[];
  /** Markdown. */
  description: string;
  functionName: string;
  starterCode: Record<Language, string>;
  sampleCases: SampleCase[];
  /** Username of the creator; null for built-in problems. */
  author: string | null;
}

/** POST /api/run and POST /api/submit share the request shape. */
export interface RunRequest {
  slug: string;
  language: Language;
  code: string;
}
export type SubmitRequest = RunRequest;

/** POST /api/run → RunResponse (judged against sample cases only). */
export type RunResponse = JudgeResult;

/** POST /api/submit → SubmitResponse (judged against ALL cases, persisted). */
export interface SubmitResponse extends JudgeResult {
  submissionId: number;
}

/** GET /api/problems/[slug]/submissions → SubmissionsResponse */
export interface SubmissionSummary {
  id: number;
  verdict: Verdict;
  language: Language;
  passedCount: number;
  totalCount: number;
  runtimeMs: number;
  /** ISO timestamp. */
  createdAt: string;
  code: string;
  error: string | null;
}

export interface SubmissionsResponse {
  submissions: SubmissionSummary[];
}

// ---------------------------------------------------------------------------
// Problem creation (POST /api/problems)
// ---------------------------------------------------------------------------

/** A test case as authored in the create-problem form. */
export interface NewTestCase {
  /** JSON-encoded array of arguments, e.g. "[[2,7,11,15],9]". */
  input: string;
  /** JSON-encoded expected value, e.g. "[0,1]". */
  expected: string;
  /** Sample cases are publicly visible and used by /api/run. */
  isSample: boolean;
}

/**
 * POST /api/problems → 201 CreateProblemResponse.
 *
 * Requires a signed-in user. The server judges `referenceSolution` against
 * `testCases` with the real judge; the problem is created ONLY if the
 * verdict is ACCEPTED. Otherwise the route responds 422 with
 * CreateProblemRejection so the author can fix the solution or the expected
 * values.
 *
 * Validation (server-enforced): title 3-80 chars; description 20-20000;
 * 1-5 tags of 1-24 chars; functionName a valid identifier; starter code
 * non-empty, ≤ 10000 chars per language; reference code ≤ 100000 chars;
 * 3-30 test cases, each input a JSON array and expected valid JSON, each
 * ≤ 5000 chars; at least one sample case.
 */
export interface CreateProblemRequest {
  title: string;
  difficulty: Difficulty;
  tags: string[];
  /** Markdown. */
  description: string;
  functionName: string;
  judgeType: JudgeType;
  starterCode: Record<Language, string>;
  referenceSolution: { language: Language; code: string };
  testCases: NewTestCase[];
}

export interface CreateProblemResponse {
  /** Slug of the newly created problem (derived from the title). */
  slug: string;
}

/** 422 body when the reference solution does not pass the test cases. */
export interface CreateProblemRejection extends ApiError {
  /** Full judge result so the form can show which cases failed. */
  judge?: JudgeResult;
}

/** GET /api/auth/me → MeResponse */
export interface UserInfo {
  id: number;
  username: string;
}
export interface MeResponse {
  user: UserInfo | null;
}

/** Error body for any non-2xx API response. */
export interface ApiError {
  error: string;
}

// ---------------------------------------------------------------------------
// Seed data (src/data/problems) — consumed by prisma/seed.ts
// ---------------------------------------------------------------------------

export interface TestCaseSeed {
  /** Array of arguments passed to the function, as plain JSON values. */
  input: unknown[];
  /** Expected return value, as a plain JSON value. */
  expected: unknown;
  /** Sample cases are visible in the UI and used by /api/run. ~3 per problem. */
  isSample?: boolean;
}

export interface ProblemSeed {
  slug: string;
  title: string;
  difficulty: Difficulty;
  tags: string[];
  /** Markdown: statement, 2-3 worked examples, constraints. */
  description: string;
  functionName: string;
  judgeType?: JudgeType;
  starterCode: { javascript: string; python: string };
  testCases: TestCaseSeed[];
  /** Display order in the problem list (unique across all problems). */
  order: number;
}
