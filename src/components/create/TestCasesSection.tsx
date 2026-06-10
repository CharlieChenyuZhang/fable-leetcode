"use client";

import type { JudgeType } from "@/lib/types";
import { isJsonArray, isValidJson } from "./templates";

export const MIN_TEST_CASES = 3;
export const MAX_TEST_CASES = 30;

/** A test-case row as edited in the form (id is a stable client-side key). */
export interface TestRowState {
  id: number;
  input: string;
  expected: string;
  isSample: boolean;
}

const JUDGE_TYPE_OPTIONS: {
  value: JudgeType;
  label: string;
  explanation: string;
}[] = [
  {
    value: "exact",
    label: "Exact match",
    explanation:
      "The output must deep-equal the expected value, including element order.",
  },
  {
    value: "unordered",
    label: "Unordered — arrays compared as multisets",
    explanation:
      "Arrays at any depth are compared as multisets — element order never matters.",
  },
  {
    value: "float",
    label: "Float — 1e-6 tolerance",
    explanation:
      "Numbers compare equal when they differ by less than 1e-6 (absolute).",
  },
];

const ROW_INPUT_BASE =
  "w-full rounded border bg-lc-surface2 px-3 py-1.5 font-mono text-xs text-lc-text placeholder:text-lc-muted outline-none transition-shadow focus:ring-1";
const ROW_INPUT_OK =
  "border-lc-border focus:border-lc-orange focus:ring-lc-orange";
const ROW_INPUT_BAD = "border-lc-red focus:border-lc-red focus:ring-lc-red";

interface TestCasesSectionProps {
  rows: TestRowState[];
  judgeType: JudgeType;
  /** After a submit attempt, empty fields are also flagged. */
  attempted: boolean;
  onJudgeTypeChange: (judgeType: JudgeType) => void;
  onRowChange: (id: number, patch: Partial<Omit<TestRowState, "id">>) => void;
  onAddRow: () => void;
  onRemoveRow: (id: number) => void;
}

export default function TestCasesSection({
  rows,
  judgeType,
  attempted,
  onJudgeTypeChange,
  onRowChange,
  onAddRow,
  onRemoveRow,
}: TestCasesSectionProps) {
  const selected = JUDGE_TYPE_OPTIONS.find((o) => o.value === judgeType);
  const canRemove = rows.length > MIN_TEST_CASES;

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-sm font-semibold text-lc-text">Test cases</h2>
        <span className="text-xs text-lc-muted">
          {rows.length} / {MAX_TEST_CASES} · sample cases are shown publicly and
          used by Run
        </span>
      </div>

      {/* judge type */}
      <div className="mb-4">
        <label
          htmlFor="judge-type"
          className="mb-1.5 block text-xs font-medium text-lc-muted"
        >
          Judge type
        </label>
        <select
          id="judge-type"
          value={judgeType}
          onChange={(event) =>
            onJudgeTypeChange(event.target.value as JudgeType)
          }
          className="w-full max-w-md cursor-pointer rounded border border-lc-border bg-lc-surface2 px-3 py-1.5 text-sm text-lc-text outline-none transition-colors hover:border-lc-muted focus:border-lc-orange"
        >
          {JUDGE_TYPE_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        {selected && (
          <p className="mt-1.5 text-xs text-lc-muted">{selected.explanation}</p>
        )}
      </div>

      {/* column headers */}
      <div className="mb-1 hidden gap-2 pr-24 text-xs font-medium text-lc-muted sm:flex">
        <span className="w-8 shrink-0" aria-hidden="true" />
        <span className="flex-1">Input — JSON array of arguments</span>
        <span className="flex-1">Expected — JSON</span>
      </div>

      <div className="space-y-2">
        {rows.map((row, index) => {
          const inputBad =
            !isJsonArray(row.input) && (attempted || row.input.trim() !== "");
          const expectedBad =
            !isValidJson(row.expected) &&
            (attempted || row.expected.trim() !== "");

          return (
            <div
              key={row.id}
              className="flex flex-col gap-2 sm:flex-row sm:items-start"
            >
              <span className="hidden w-8 shrink-0 pt-2 text-right font-mono text-xs text-lc-muted sm:block">
                {index + 1}.
              </span>
              <div className="flex-1">
                <input
                  type="text"
                  value={row.input}
                  onChange={(event) =>
                    onRowChange(row.id, { input: event.target.value })
                  }
                  placeholder="[[2,7,11,15], 9]"
                  aria-label={`Test case ${index + 1} input`}
                  className={`${ROW_INPUT_BASE} ${inputBad ? ROW_INPUT_BAD : ROW_INPUT_OK}`}
                />
                {inputBad && (
                  <p className="mt-0.5 text-[11px] leading-4 text-lc-red">
                    Must be a JSON array of arguments
                  </p>
                )}
              </div>
              <div className="flex-1">
                <input
                  type="text"
                  value={row.expected}
                  onChange={(event) =>
                    onRowChange(row.id, { expected: event.target.value })
                  }
                  placeholder="[0,1]"
                  aria-label={`Test case ${index + 1} expected output`}
                  className={`${ROW_INPUT_BASE} ${expectedBad ? ROW_INPUT_BAD : ROW_INPUT_OK}`}
                />
                {expectedBad && (
                  <p className="mt-0.5 text-[11px] leading-4 text-lc-red">
                    Must be valid JSON
                  </p>
                )}
              </div>
              <div className="flex shrink-0 items-center gap-2 pt-1.5">
                <label className="flex cursor-pointer select-none items-center gap-1.5 text-xs text-lc-muted">
                  <input
                    type="checkbox"
                    checked={row.isSample}
                    onChange={(event) =>
                      onRowChange(row.id, { isSample: event.target.checked })
                    }
                    className="h-3.5 w-3.5 cursor-pointer accent-lc-orange"
                  />
                  Sample
                </label>
                <button
                  type="button"
                  onClick={() => onRemoveRow(row.id)}
                  disabled={!canRemove}
                  title={
                    canRemove
                      ? "Remove this test case"
                      : `At least ${MIN_TEST_CASES} test cases are required`
                  }
                  aria-label={`Remove test case ${index + 1}`}
                  className="rounded px-1.5 py-0.5 text-sm leading-none text-lc-muted transition-colors hover:bg-lc-surface2 hover:text-lc-red disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-lc-muted"
                >
                  ✕
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <button
        type="button"
        onClick={onAddRow}
        disabled={rows.length >= MAX_TEST_CASES}
        className="mt-3 rounded border border-dashed border-lc-border px-3 py-1.5 text-xs text-lc-muted transition-colors hover:border-lc-orange hover:text-lc-orange disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:border-lc-border disabled:hover:text-lc-muted"
      >
        + Add test case
      </button>
    </div>
  );
}
