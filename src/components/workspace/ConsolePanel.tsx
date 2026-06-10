"use client";

import { useEffect, useState, type ReactNode } from "react";
import type { JudgeResult, Language, SampleCase, TestResult } from "@/lib/types";
import { LANGUAGE_LABELS } from "@/lib/types";
import { humanizeVerdict, parseArgs, prettyValue } from "./format";

type ConsoleTab = "testcase" | "result";
type BusyMode = "run" | "submit";

const VALUE_PRE =
  "overflow-x-auto rounded bg-lc-surface2 px-3 py-2 font-mono text-xs leading-5 text-lc-text";

interface ConsolePanelProps {
  sampleCases: SampleCase[];
  tab: ConsoleTab;
  onTabChange: (tab: ConsoleTab) => void;
  busy: BusyMode | null;
  result: JudgeResult | null;
  /** Whether the current result came from Run (samples) or Submit (all). */
  resultSource: BusyMode | null;
  /** The language the current result was judged in. */
  resultLanguage: Language | null;
  /** Network/API failure from the last run/submit request. */
  judgeError: string | null;
  onRun: () => void;
  onSubmit: () => void;
}

export default function ConsolePanel({
  sampleCases,
  tab,
  onTabChange,
  busy,
  result,
  resultSource,
  resultLanguage,
  judgeError,
  onRun,
  onSubmit,
}: ConsolePanelProps) {
  return (
    <div className="flex h-[40%] shrink-0 flex-col border-t border-lc-border bg-lc-bg">
      {/* header: tabs left, action buttons right */}
      <div className="flex h-11 shrink-0 items-center justify-between gap-2 border-b border-lc-border px-3">
        <div className="flex h-full items-center">
          <ConsoleTabButton
            label="Testcase"
            active={tab === "testcase"}
            onClick={() => onTabChange("testcase")}
          />
          <ConsoleTabButton
            label="Result"
            active={tab === "result"}
            onClick={() => onTabChange("result")}
          />
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={busy !== null}
            onClick={onRun}
            className="rounded bg-lc-surface2 px-4 py-1.5 text-sm font-medium text-lc-text transition-colors hover:bg-lc-border disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy === "run" ? "Running…" : "Run"}
          </button>
          <button
            type="button"
            disabled={busy !== null}
            onClick={onSubmit}
            className="rounded bg-lc-green px-4 py-1.5 text-sm font-medium text-black transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy === "submit" ? "Submitting…" : "Submit"}
          </button>
        </div>
      </div>

      {/* scrollable body */}
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
        {tab === "testcase" ? (
          <TestcaseView sampleCases={sampleCases} />
        ) : (
          <ResultView
            busy={busy}
            result={result}
            resultSource={resultSource}
            resultLanguage={resultLanguage}
            judgeError={judgeError}
          />
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------

function ConsoleTabButton({
  label,
  active,
  onClick,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`relative h-full px-3 text-sm transition-colors ${
        active ? "font-medium text-lc-text" : "text-lc-muted hover:text-lc-text"
      }`}
    >
      {label}
      {active && (
        <span className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-lc-orange" />
      )}
    </button>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <p className="mb-1.5 text-xs text-lc-muted">{label}</p>
      {children}
    </div>
  );
}

function ArgList({ input }: { input: string }) {
  const args = parseArgs(input);
  return (
    <div className="space-y-1.5">
      {args.map((arg, i) => (
        <pre key={i} className={VALUE_PRE}>
          {arg}
        </pre>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------

function TestcaseView({ sampleCases }: { sampleCases: SampleCase[] }) {
  const [selected, setSelected] = useState(0);

  if (sampleCases.length === 0) {
    return (
      <p className="text-sm text-lc-muted">
        No sample test cases for this problem.
      </p>
    );
  }

  const index = Math.min(selected, sampleCases.length - 1);
  const current = sampleCases[index];

  return (
    <div>
      <div className="flex flex-wrap gap-2">
        {sampleCases.map((_, i) => (
          <button
            key={i}
            type="button"
            onClick={() => setSelected(i)}
            className={`rounded px-3 py-1 text-xs font-medium transition-colors ${
              i === index
                ? "bg-lc-surface2 text-lc-text"
                : "text-lc-muted hover:bg-lc-surface hover:text-lc-text"
            }`}
          >
            Case {i + 1}
          </button>
        ))}
      </div>

      <div className="mt-3 space-y-3 pb-2">
        <Field label="Input">
          <ArgList input={current.input} />
        </Field>
        <Field label="Expected">
          <pre className={VALUE_PRE}>{prettyValue(current.expected)}</pre>
        </Field>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------

function ResultView({
  busy,
  result,
  resultSource,
  resultLanguage,
  judgeError,
}: {
  busy: BusyMode | null;
  result: JudgeResult | null;
  resultSource: BusyMode | null;
  resultLanguage: Language | null;
  judgeError: string | null;
}) {
  const [selected, setSelected] = useState(0);

  // When a new result arrives, jump to the first failing case (or case 1).
  useEffect(() => {
    if (!result) return;
    const firstFailed = result.results.findIndex((r) => !r.passed);
    setSelected(firstFailed >= 0 ? firstFailed : 0);
  }, [result]);

  if (busy !== null) {
    return (
      <div className="flex h-full items-center justify-center gap-3 text-sm text-lc-muted">
        <span className="h-4 w-4 animate-spin rounded-full border-2 border-lc-border border-t-lc-orange" />
        {busy === "run"
          ? "Running on sample cases…"
          : "Judging your submission…"}
      </div>
    );
  }

  if (judgeError) {
    return (
      <div>
        <p className="text-xl font-semibold text-lc-red">Error</p>
        <pre className="mt-3 overflow-x-auto whitespace-pre-wrap rounded bg-lc-red/10 p-3 font-mono text-xs leading-5 text-lc-red">
          {judgeError}
        </pre>
      </div>
    );
  }

  if (!result) {
    return (
      <div className="flex h-full items-center justify-center text-sm text-lc-muted">
        Run or submit your code to see results here.
      </div>
    );
  }

  const accepted = result.verdict === "ACCEPTED";
  const cases = result.results;
  const index = cases.length > 0 ? Math.min(selected, cases.length - 1) : 0;
  const current: TestResult | undefined = cases[index];

  return (
    <div className="pb-2">
      {/* verdict header */}
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span
          className={`text-xl font-semibold ${
            accepted ? "text-lc-green" : "text-lc-red"
          }`}
        >
          {humanizeVerdict(result.verdict)}
        </span>
        <span className="text-sm text-lc-muted">
          {result.passedCount} / {result.totalCount} testcases passed
        </span>
        <span className="text-sm text-lc-muted">·</span>
        <span className="text-sm text-lc-muted">
          Runtime: {result.runtimeMs} ms
        </span>
        {resultSource !== null && (
          <span className="text-xs text-lc-muted">
            ({resultSource === "run" ? "sample cases" : "all test cases"}
            {resultLanguage !== null
              ? ` · ${LANGUAGE_LABELS[resultLanguage]}`
              : ""}
            )
          </span>
        )}
      </div>

      {/* top-level (compile/loader) error */}
      {result.error && (
        <pre className="mt-3 overflow-x-auto whitespace-pre-wrap rounded bg-lc-red/10 p-3 font-mono text-xs leading-5 text-lc-red">
          {result.error}
        </pre>
      )}

      {/* per-test details — results may be shorter than totalCount */}
      {cases.length > 0 && current && (
        <>
          <div className="mt-4 flex flex-wrap gap-2">
            {cases.map((testCase, i) => (
              <button
                key={i}
                type="button"
                onClick={() => setSelected(i)}
                className={`flex items-center gap-1.5 rounded px-3 py-1 text-xs font-medium transition-colors ${
                  i === index
                    ? "bg-lc-surface2 text-lc-text"
                    : "text-lc-muted hover:bg-lc-surface hover:text-lc-text"
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    testCase.passed ? "bg-lc-green" : "bg-lc-red"
                  }`}
                />
                Case {i + 1}
              </button>
            ))}
          </div>

          <div className="mt-3 space-y-3">
            {current.input === "" ? (
              // Hidden case redacted by /api/submit (sample cases and the
              // first failing case stay visible).
              <p className="text-xs text-lc-muted">
                Hidden test case — input and output are not shown.
              </p>
            ) : (
              <>
                <Field label="Input">
                  <ArgList input={current.input} />
                </Field>
                <Field label="Expected">
                  <pre className={VALUE_PRE}>
                    {prettyValue(current.expected)}
                  </pre>
                </Field>
                <Field label="Your Output">
                  <pre
                    className={`${VALUE_PRE} ${
                      current.passed ? "" : "!text-lc-red"
                    }`}
                  >
                    {current.actual !== null
                      ? prettyValue(current.actual)
                      : "—"}
                  </pre>
                </Field>
              </>
            )}
            {current.stdout && current.stdout.length > 0 && (
              <Field label="Stdout">
                <pre className={`${VALUE_PRE} whitespace-pre-wrap`}>
                  {current.stdout}
                </pre>
              </Field>
            )}
            {current.error && (
              <Field label="Error">
                <pre className="overflow-x-auto whitespace-pre-wrap rounded bg-lc-red/10 px-3 py-2 font-mono text-xs leading-5 text-lc-red">
                  {current.error}
                </pre>
              </Field>
            )}
          </div>
        </>
      )}

      {cases.length > 0 && cases.length < result.totalCount && (
        <p className="mt-3 text-xs text-lc-muted">
          Execution stopped early — {result.totalCount - cases.length}{" "}
          remaining {result.totalCount - cases.length === 1 ? "case" : "cases"}{" "}
          did not run.
        </p>
      )}
    </div>
  );
}
