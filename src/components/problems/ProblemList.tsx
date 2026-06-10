"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import type {
  Difficulty,
  ProblemListItem,
  ProblemsListResponse,
} from "@/lib/types";

type DifficultyFilter = "ALL" | Difficulty;

const DIFFICULTY_LABELS: Record<Difficulty, string> = {
  EASY: "Easy",
  MEDIUM: "Medium",
  HARD: "Hard",
};

const DIFFICULTY_COLORS: Record<Difficulty, string> = {
  EASY: "text-lc-green",
  MEDIUM: "text-lc-yellow",
  HARD: "text-lc-red",
};

const MAX_VISIBLE_TAGS = 3;
const SKELETON_ROW_COUNT = 8;

function StatusIcon({ status }: { status: ProblemListItem["status"] }) {
  if (status === "solved") {
    return (
      <span title="Solved" aria-label="Solved" className="inline-flex text-lc-green">
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={2.5}
          className="h-4 w-4"
          aria-hidden="true"
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
        </svg>
      </span>
    );
  }
  if (status === "attempted") {
    return (
      <span
        title="Attempted"
        aria-label="Attempted"
        className="inline-flex text-lc-yellow"
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={2.5}
          className="h-4 w-4"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="8" />
        </svg>
      </span>
    );
  }
  return null;
}

function SkeletonRows() {
  return (
    <div className="divide-y divide-lc-border" aria-hidden="true">
      {Array.from({ length: SKELETON_ROW_COUNT }).map((_, i) => (
        <div key={i} className="flex animate-pulse items-center gap-4 px-4 py-4">
          <div className="h-4 w-4 shrink-0 rounded bg-lc-surface2" />
          <div className="h-4 flex-1 rounded bg-lc-surface2" />
          <div className="h-4 w-16 shrink-0 rounded bg-lc-surface2" />
          <div className="hidden h-4 w-40 shrink-0 rounded bg-lc-surface2 sm:block" />
        </div>
      ))}
    </div>
  );
}

function ProblemRow({ problem }: { problem: ProblemListItem }) {
  const visibleTags = problem.tags.slice(0, MAX_VISIBLE_TAGS);
  const hiddenTagCount = problem.tags.length - visibleTags.length;

  return (
    <tr className="odd:bg-lc-surface even:bg-lc-bg hover:bg-lc-surface2/60">
      <td className="w-16 px-4 py-3 text-center">
        <StatusIcon status={problem.status} />
      </td>
      <td className="px-4 py-3">
        <Link
          href={`/problems/${problem.slug}`}
          className="font-medium text-lc-text transition-colors hover:text-lc-orange"
        >
          {problem.order}. {problem.title}
        </Link>
        {problem.author !== null && (
          <span className="ml-2 text-xs text-lc-muted">by {problem.author}</span>
        )}
      </td>
      <td className={`w-28 px-4 py-3 ${DIFFICULTY_COLORS[problem.difficulty]}`}>
        {DIFFICULTY_LABELS[problem.difficulty]}
      </td>
      <td className="hidden px-4 py-3 sm:table-cell">
        <div className="flex flex-wrap items-center gap-1.5">
          {visibleTags.map((tag) => (
            <span
              key={tag}
              className="whitespace-nowrap rounded-full bg-lc-surface2 px-2 py-0.5 text-xs text-lc-muted"
            >
              {tag}
            </span>
          ))}
          {hiddenTagCount > 0 && (
            <span
              className="text-xs text-lc-muted"
              title={problem.tags.slice(MAX_VISIBLE_TAGS).join(", ")}
            >
              +{hiddenTagCount}
            </span>
          )}
        </div>
      </td>
    </tr>
  );
}

export function ProblemList() {
  const [problems, setProblems] = useState<ProblemListItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [difficulty, setDifficulty] = useState<DifficultyFilter>("ALL");

  const load = useCallback(async () => {
    setError(null);
    setProblems(null);
    try {
      const res = await fetch("/api/problems", { cache: "no-store" });
      if (!res.ok) {
        throw new Error(`Failed to load problems (HTTP ${res.status})`);
      }
      const data = (await res.json()) as ProblemsListResponse;
      setProblems([...data.problems].sort((a, b) => a.order - b.order));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load problems",
      );
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    if (!problems) return [];
    const query = search.trim().toLowerCase();
    return problems.filter((p) => {
      if (difficulty !== "ALL" && p.difficulty !== difficulty) return false;
      if (query && !p.title.toLowerCase().includes(query)) return false;
      return true;
    });
  }, [problems, search, difficulty]);

  const solvedCount = useMemo(
    () => (problems ?? []).filter((p) => p.status === "solved").length,
    [problems],
  );

  const isLoading = problems === null && error === null;

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      {/* Header row: title + controls */}
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-2xl font-semibold text-lc-text">Problems</h1>
        <div className="flex items-center gap-3">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search questions"
            aria-label="Search problems by title"
            className="w-full rounded-md border border-lc-border bg-lc-surface2 px-3 py-1.5 text-sm text-lc-text placeholder:text-lc-muted focus:border-lc-orange focus:outline-none sm:w-56"
          />
          <select
            value={difficulty}
            onChange={(e) => setDifficulty(e.target.value as DifficultyFilter)}
            aria-label="Filter by difficulty"
            className="rounded-md border border-lc-border bg-lc-surface2 px-3 py-1.5 text-sm text-lc-text focus:border-lc-orange focus:outline-none"
          >
            <option value="ALL">All</option>
            <option value="EASY">Easy</option>
            <option value="MEDIUM">Medium</option>
            <option value="HARD">Hard</option>
          </select>
          <Link
            href="/problems/new"
            className="shrink-0 rounded bg-lc-orange px-3 py-2 text-sm font-medium text-black hover:opacity-90"
          >
            Create Problem
          </Link>
        </div>
      </div>

      {/* Summary */}
      {problems !== null && (
        <p className="mb-3 text-sm text-lc-muted">
          Solved{" "}
          <span className="font-medium text-lc-text">
            {solvedCount}/{problems.length}
          </span>
        </p>
      )}

      {/* Error state */}
      {error !== null && (
        <div className="flex flex-col items-center gap-4 rounded-lg border border-lc-border bg-lc-surface px-6 py-12 text-center">
          <p className="text-sm text-lc-red">{error}</p>
          <button
            type="button"
            onClick={() => void load()}
            className="rounded-md border border-lc-border bg-lc-surface2 px-4 py-1.5 text-sm text-lc-text transition-colors hover:border-lc-orange hover:text-lc-orange"
          >
            Retry
          </button>
        </div>
      )}

      {/* Loading skeleton */}
      {isLoading && (
        <div className="overflow-hidden rounded-lg border border-lc-border bg-lc-surface">
          <SkeletonRows />
        </div>
      )}

      {/* Table */}
      {problems !== null && (
        <div className="overflow-hidden rounded-lg border border-lc-border bg-lc-surface">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-lc-border text-xs uppercase tracking-wide text-lc-muted">
                <th scope="col" className="w-16 px-4 py-3 text-center font-medium">
                  Status
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Title
                </th>
                <th scope="col" className="w-28 px-4 py-3 font-medium">
                  Difficulty
                </th>
                <th scope="col" className="hidden px-4 py-3 font-medium sm:table-cell">
                  Tags
                </th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-12 text-center text-lc-muted">
                    No problems match
                  </td>
                </tr>
              ) : (
                filtered.map((problem) => (
                  <ProblemRow key={problem.slug} problem={problem} />
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
