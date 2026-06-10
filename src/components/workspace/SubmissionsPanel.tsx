"use client";

import { useEffect, useMemo, useState } from "react";
import type { SubmissionsResponse, SubmissionSummary } from "@/lib/types";
import { LANGUAGE_LABELS } from "@/lib/types";
import { formatTimestamp, humanizeVerdict, readApiError } from "./format";

interface SubmissionsPanelProps {
  slug: string;
  /** Bumped by the workspace after every successful submit → refetch. */
  refreshToken: number;
}

export default function SubmissionsPanel({
  slug,
  refreshToken,
}: SubmissionsPanelProps) {
  const [submissions, setSubmissions] = useState<SubmissionSummary[] | null>(
    null,
  );
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    (async () => {
      try {
        const res = await fetch(
          `/api/problems/${encodeURIComponent(slug)}/submissions`,
        );
        if (!res.ok) {
          if (!cancelled) setError(await readApiError(res));
          return;
        }
        const data = (await res.json()) as SubmissionsResponse;
        if (!cancelled) setSubmissions(data.submissions);
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Failed to load submissions",
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [slug, refreshToken]);

  // Newest first, regardless of API ordering.
  const sorted = useMemo(() => {
    if (!submissions) return null;
    return [...submissions].sort(
      (a, b) =>
        Date.parse(b.createdAt) - Date.parse(a.createdAt) || b.id - a.id,
    );
  }, [submissions]);

  if (loading && !sorted) {
    return (
      <div className="flex items-center gap-3 px-5 py-6 text-sm text-lc-muted">
        <span className="h-4 w-4 animate-spin rounded-full border-2 border-lc-border border-t-lc-orange" />
        Loading submissions…
      </div>
    );
  }

  if (error) {
    return (
      <div className="px-5 py-6">
        <p className="text-sm text-lc-red">{error}</p>
      </div>
    );
  }

  if (!sorted || sorted.length === 0) {
    return (
      <div className="px-5 py-10 text-center text-sm text-lc-muted">
        No submissions yet
      </div>
    );
  }

  return (
    <div>
      {/* column headers */}
      <div className="flex items-center gap-3 border-b border-lc-border px-5 py-2 text-xs text-lc-muted">
        <span className="w-32 shrink-0">Status</span>
        <span className="w-20 shrink-0">Language</span>
        <span className="w-16 shrink-0">Passed</span>
        <span className="w-16 shrink-0">Runtime</span>
        <span className="ml-auto">Submitted</span>
      </div>

      <ul>
        {sorted.map((submission) => {
          const expanded = expandedId === submission.id;
          const accepted = submission.verdict === "ACCEPTED";
          return (
            <li key={submission.id} className="border-b border-lc-border">
              <button
                type="button"
                onClick={() =>
                  setExpandedId(expanded ? null : submission.id)
                }
                className={`flex w-full items-center gap-3 px-5 py-3 text-left transition-colors hover:bg-lc-surface ${
                  expanded ? "bg-lc-surface" : ""
                }`}
              >
                <span
                  className={`w-32 shrink-0 text-sm font-medium ${
                    accepted ? "text-lc-green" : "text-lc-red"
                  }`}
                >
                  {humanizeVerdict(submission.verdict)}
                </span>
                <span className="w-20 shrink-0 text-xs text-lc-muted">
                  {LANGUAGE_LABELS[submission.language]}
                </span>
                <span className="w-16 shrink-0 text-xs text-lc-muted">
                  {submission.passedCount} / {submission.totalCount}
                </span>
                <span className="w-16 shrink-0 text-xs text-lc-muted">
                  {submission.runtimeMs} ms
                </span>
                <span className="ml-auto whitespace-nowrap text-xs text-lc-muted">
                  {formatTimestamp(submission.createdAt)}
                </span>
              </button>

              {expanded && (
                <div className="space-y-2 bg-lc-surface px-5 pb-4 pt-1">
                  <pre className="overflow-x-auto rounded bg-lc-bg p-3 font-mono text-xs leading-5 text-lc-text">
                    {submission.code}
                  </pre>
                  {submission.error && (
                    <pre className="overflow-x-auto whitespace-pre-wrap rounded bg-lc-red/10 p-3 font-mono text-xs leading-5 text-lc-red">
                      {submission.error}
                    </pre>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
