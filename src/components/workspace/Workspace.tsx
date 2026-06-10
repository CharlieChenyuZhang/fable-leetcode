"use client";

import Link from "next/link";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
} from "react";
import type {
  JudgeResult,
  Language,
  ProblemDetail,
  RunRequest,
  SubmitResponse,
} from "@/lib/types";
import { LANGUAGES, LANGUAGE_LABELS } from "@/lib/types";
import ConsolePanel from "./ConsolePanel";
import DescriptionPanel from "./DescriptionPanel";
import EditorPane from "./EditorPane";
import SubmissionsPanel from "./SubmissionsPanel";
import { codeStorageKey, readApiError } from "./format";

type LeftTab = "description" | "submissions";
type ConsoleTab = "testcase" | "result";
type BusyMode = "run" | "submit";

type LoadState =
  | { status: "loading" }
  | { status: "notfound" }
  | { status: "error"; message: string }
  | { status: "ready"; problem: ProblemDetail };

const LEFT_TABS: { id: LeftTab; label: string }[] = [
  { id: "description", label: "Description" },
  { id: "submissions", label: "Submissions" },
];

export default function Workspace({ slug }: { slug: string }) {
  const [load, setLoad] = useState<LoadState>({ status: "loading" });
  const [leftTab, setLeftTab] = useState<LeftTab>("description");
  const [language, setLanguage] = useState<Language>("javascript");
  const [codeByLanguage, setCodeByLanguage] = useState<
    Record<Language, string>
  >({ javascript: "", python: "" });
  const [busy, setBusy] = useState<BusyMode | null>(null);
  const [result, setResult] = useState<JudgeResult | null>(null);
  const [resultSource, setResultSource] = useState<BusyMode | null>(null);
  const [resultLanguage, setResultLanguage] = useState<Language | null>(null);
  const [judgeError, setJudgeError] = useState<string | null>(null);
  const [consoleTab, setConsoleTab] = useState<ConsoleTab>("testcase");
  const [submissionsVersion, setSubmissionsVersion] = useState(0);

  // Resizable split between the two columns.
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [leftPct, setLeftPct] = useState(50);
  const [dragging, setDragging] = useState(false);

  // ----- load the problem -----------------------------------------------
  useEffect(() => {
    let cancelled = false;
    setLoad({ status: "loading" });
    (async () => {
      try {
        const res = await fetch(`/api/problems/${encodeURIComponent(slug)}`);
        if (res.status === 404) {
          if (!cancelled) setLoad({ status: "notfound" });
          return;
        }
        if (!res.ok) {
          const message = await readApiError(res);
          if (!cancelled) setLoad({ status: "error", message });
          return;
        }
        const problem = (await res.json()) as ProblemDetail;
        if (cancelled) return;

        // Restore persisted code per language, falling back to starter code.
        const initial: Record<Language, string> = {
          javascript: "",
          python: "",
        };
        for (const lang of LANGUAGES) {
          let stored: string | null = null;
          try {
            stored = window.localStorage.getItem(codeStorageKey(slug, lang));
          } catch {
            stored = null;
          }
          // An empty/whitespace-only stored value (user cleared the editor)
          // must not shadow the starter code.
          initial[lang] =
            stored !== null && stored.trim().length > 0
              ? stored
              : problem.starterCode[lang] ?? "";
        }
        setCodeByLanguage(initial);
        setLoad({ status: "ready", problem });
      } catch (err) {
        if (!cancelled) {
          setLoad({
            status: "error",
            message:
              err instanceof Error ? err.message : "Failed to load problem",
          });
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [slug]);

  // ----- editor code handling --------------------------------------------
  const handleCodeChange = useCallback(
    (value: string) => {
      setCodeByLanguage((prev) => ({ ...prev, [language]: value }));
      try {
        if (value.trim().length === 0) {
          // A cleared editor falls back to starter code on the next visit.
          window.localStorage.removeItem(codeStorageKey(slug, language));
        } else {
          window.localStorage.setItem(codeStorageKey(slug, language), value);
        }
      } catch {
        // Storage unavailable (private mode / quota) — edits stay in memory.
      }
    },
    [slug, language],
  );

  const handleReset = useCallback(() => {
    if (load.status !== "ready") return;
    const confirmed = window.confirm(
      `Reset the ${LANGUAGE_LABELS[language]} editor to the default starter code? Your current code will be discarded.`,
    );
    if (!confirmed) return;
    setCodeByLanguage((prev) => ({
      ...prev,
      [language]: load.problem.starterCode[language],
    }));
    try {
      window.localStorage.removeItem(codeStorageKey(slug, language));
    } catch {
      // ignore
    }
  }, [load, language, slug]);

  // ----- run / submit ------------------------------------------------------
  const execute = useCallback(
    async (mode: BusyMode) => {
      if (load.status !== "ready" || busy !== null) return;
      setBusy(mode);
      setResult(null);
      setResultSource(mode);
      setResultLanguage(language);
      setJudgeError(null);
      setConsoleTab("result");
      try {
        const body: RunRequest = {
          slug: load.problem.slug,
          language,
          code: codeByLanguage[language],
        };
        const res = await fetch(mode === "run" ? "/api/run" : "/api/submit", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
        if (!res.ok) {
          setJudgeError(await readApiError(res));
          return;
        }
        const data = (await res.json()) as JudgeResult | SubmitResponse;
        setResult(data);
        if (mode === "submit") {
          // Tell the submissions panel to refetch.
          setSubmissionsVersion((v) => v + 1);
        }
      } catch (err) {
        setJudgeError(
          err instanceof Error ? err.message : "Network error — try again.",
        );
      } finally {
        setBusy(null);
      }
    },
    [load, busy, language, codeByLanguage],
  );

  // ----- split dragging ----------------------------------------------------
  const startDrag = useCallback((event: ReactMouseEvent) => {
    event.preventDefault();
    setDragging(true);
  }, []);

  useEffect(() => {
    if (!dragging) return;
    const handleMove = (event: MouseEvent) => {
      const container = containerRef.current;
      if (!container) return;
      const rect = container.getBoundingClientRect();
      if (rect.width === 0) return;
      const pct = ((event.clientX - rect.left) / rect.width) * 100;
      setLeftPct(Math.min(75, Math.max(25, pct)));
    };
    const stop = () => setDragging(false);
    window.addEventListener("mousemove", handleMove);
    window.addEventListener("mouseup", stop);
    return () => {
      window.removeEventListener("mousemove", handleMove);
      window.removeEventListener("mouseup", stop);
    };
  }, [dragging]);

  // ----- render --------------------------------------------------------------
  if (load.status === "loading") {
    return (
      <div className="flex h-[calc(100vh-3rem)] items-center justify-center bg-lc-bg">
        <div className="flex items-center gap-3 text-sm text-lc-muted">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-lc-border border-t-lc-orange" />
          Loading problem…
        </div>
      </div>
    );
  }

  if (load.status === "notfound" || load.status === "error") {
    return (
      <div className="flex h-[calc(100vh-3rem)] flex-col items-center justify-center gap-3 bg-lc-bg px-6 text-center">
        <p className="text-lg font-medium text-lc-text">
          {load.status === "notfound"
            ? "Problem not found"
            : "Failed to load problem"}
        </p>
        <p className="text-sm text-lc-muted">
          {load.status === "notfound"
            ? `No problem exists with the slug “${slug}”.`
            : load.message}
        </p>
        <Link
          href="/problems"
          className="mt-2 rounded bg-lc-surface2 px-4 py-2 text-sm text-lc-text transition-colors hover:bg-lc-border"
        >
          ← Back to problems
        </Link>
      </div>
    );
  }

  const { problem } = load;

  return (
    <div
      ref={containerRef}
      className="flex h-[calc(100vh-3rem)] overflow-hidden bg-lc-bg"
    >
      {/* LEFT PANEL */}
      <section
        style={{ width: `${leftPct}%` }}
        className="flex min-w-0 shrink-0 flex-col"
      >
        <div className="flex h-10 shrink-0 items-center gap-1 border-b border-lc-border bg-lc-surface px-2">
          {LEFT_TABS.map((tab) => (
            <TabButton
              key={tab.id}
              label={tab.label}
              active={leftTab === tab.id}
              onClick={() => setLeftTab(tab.id)}
            />
          ))}
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto bg-lc-bg">
          {leftTab === "description" ? (
            <DescriptionPanel problem={problem} />
          ) : (
            <SubmissionsPanel slug={slug} refreshToken={submissionsVersion} />
          )}
        </div>
      </section>

      {/* DIVIDER */}
      <div
        role="separator"
        aria-orientation="vertical"
        onMouseDown={startDrag}
        className={`w-[3px] shrink-0 cursor-col-resize transition-colors hover:bg-lc-orange ${
          dragging ? "bg-lc-orange" : "bg-lc-border"
        }`}
      />

      {/* RIGHT PANEL */}
      <section className="flex min-w-0 flex-1 flex-col">
        <EditorPane
          slug={slug}
          language={language}
          code={codeByLanguage[language]}
          busy={busy !== null}
          onLanguageChange={setLanguage}
          onCodeChange={handleCodeChange}
          onReset={handleReset}
        />
        <ConsolePanel
          sampleCases={problem.sampleCases}
          tab={consoleTab}
          onTabChange={setConsoleTab}
          busy={busy}
          result={result}
          resultSource={resultSource}
          resultLanguage={resultLanguage}
          judgeError={judgeError}
          onRun={() => void execute("run")}
          onSubmit={() => void execute("submit")}
        />
      </section>

      {/* Capture mouse events over Monaco while dragging the divider. */}
      {dragging && <div className="fixed inset-0 z-50 cursor-col-resize" />}
    </div>
  );
}

function TabButton({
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
