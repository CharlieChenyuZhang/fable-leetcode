"use client";

import { Fragment } from "react";
import type { JudgeResult, TestStatus, Verdict } from "@/lib/types";
import { humanizeVerdict, prettyValue } from "@/components/workspace/format";

/** "wrong_answer" → "Wrong Answer" (failed statuses uppercase into Verdicts). */
function humanizeStatus(status: TestStatus): string {
  return humanizeVerdict(status.toUpperCase() as Verdict);
}

const CELL = "px-2 py-1.5 align-top";
const MONO_CELL = `${CELL} break-all font-mono text-[11px] leading-4 text-lc-text`;

/**
 * Compact table of the reference solution's failing cases, shown under the
 * 422 rejection banner so the author can fix the solution or the expected
 * values.
 */
export default function FailureTable({ judge }: { judge: JudgeResult }) {
  const failures = judge.results
    .map((result, index) => ({ result, caseNumber: index + 1 }))
    .filter(({ result }) => !result.passed);

  return (
    <div className="rounded border border-lc-red/40 bg-lc-surface p-3">
      <p className="mb-2 text-xs text-lc-muted">
        Reference solution:{" "}
        <span className="font-medium text-lc-red">
          {humanizeVerdict(judge.verdict)}
        </span>{" "}
        — {judge.passedCount} / {judge.totalCount} test cases passed
      </p>

      {/* top-level compile/loader error (results may be empty in that case) */}
      {judge.error && (
        <pre className="mb-2 overflow-x-auto whitespace-pre-wrap rounded bg-lc-red/10 px-3 py-2 font-mono text-[11px] leading-4 text-lc-red">
          {judge.error}
        </pre>
      )}

      {failures.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-lc-border text-lc-muted">
                <th scope="col" className={`${CELL} w-12 font-medium`}>
                  Case
                </th>
                <th scope="col" className={`${CELL} w-32 font-medium`}>
                  Status
                </th>
                <th scope="col" className={`${CELL} font-medium`}>
                  Input
                </th>
                <th scope="col" className={`${CELL} font-medium`}>
                  Expected
                </th>
                <th scope="col" className={`${CELL} font-medium`}>
                  Actual
                </th>
              </tr>
            </thead>
            <tbody>
              {failures.map(({ result, caseNumber }) => (
                <Fragment key={caseNumber}>
                  <tr
                    className={
                      result.error
                        ? "align-top"
                        : "border-b border-lc-border/60 align-top last:border-b-0"
                    }
                  >
                    <td className={`${CELL} text-lc-muted`}>#{caseNumber}</td>
                    <td className={`${CELL} whitespace-nowrap text-lc-red`}>
                      {humanizeStatus(result.status)}
                    </td>
                    <td className={MONO_CELL}>{prettyValue(result.input)}</td>
                    <td className={MONO_CELL}>
                      {prettyValue(result.expected)}
                    </td>
                    <td className={MONO_CELL}>
                      {result.actual !== null
                        ? prettyValue(result.actual)
                        : "—"}
                    </td>
                  </tr>
                  {result.error && (
                    <tr className="border-b border-lc-border/60 last:border-b-0">
                      <td colSpan={5} className="px-2 pb-2">
                        <pre className="overflow-x-auto whitespace-pre-wrap rounded bg-lc-red/10 px-2 py-1.5 font-mono text-[11px] leading-4 text-lc-red">
                          {result.error}
                        </pre>
                      </td>
                    </tr>
                  )}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
