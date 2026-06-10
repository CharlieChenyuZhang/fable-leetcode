"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { useMonaco } from "@monaco-editor/react";
import type { Language } from "@/lib/types";
import { LANGUAGES, LANGUAGE_LABELS } from "@/lib/types";

const MonacoEditor = dynamic(() => import("@monaco-editor/react"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full items-center justify-center text-sm text-lc-muted">
      Loading editor…
    </div>
  ),
});

type CodeTab = "starterJs" | "starterPy" | "reference";

const TABS: { key: CodeTab; label: string }[] = [
  { key: "starterJs", label: "Starter · JavaScript" },
  { key: "starterPy", label: "Starter · Python" },
  { key: "reference", label: "Reference solution" },
];

const TAB_HINTS: Record<CodeTab, string> = {
  starterJs: "The stub solvers see when they pick JavaScript.",
  starterPy: "The stub solvers see when they pick Python.",
  reference:
    "Your working solution — it is run against every test case and the problem is only created if it passes.",
};

interface CodeSectionProps {
  starterJs: string;
  starterPy: string;
  referenceCode: string;
  referenceLanguage: Language;
  /** Disables the fill-templates button when the function name is invalid. */
  canFillTemplates: boolean;
  onStarterJsChange: (value: string) => void;
  onStarterPyChange: (value: string) => void;
  onReferenceCodeChange: (value: string) => void;
  onReferenceLanguageChange: (language: Language) => void;
  onFillTemplates: () => void;
}

export default function CodeSection({
  starterJs,
  starterPy,
  referenceCode,
  referenceLanguage,
  canFillTemplates,
  onStarterJsChange,
  onStarterPyChange,
  onReferenceCodeChange,
  onReferenceLanguageChange,
  onFillTemplates,
}: CodeSectionProps) {
  const [tab, setTab] = useState<CodeTab>("starterJs");

  // One Monaco instance; a distinct `path` per tab keeps separate models
  // (and undo stacks), mirroring the workspace EditorPane.
  const editors: Record<
    CodeTab,
    { path: string; language: Language; value: string; onChange: (v: string) => void }
  > = {
    starterJs: {
      path: "fable-create/starter.js",
      language: "javascript",
      value: starterJs,
      onChange: onStarterJsChange,
    },
    starterPy: {
      path: "fable-create/starter.py",
      language: "python",
      value: starterPy,
      onChange: onStarterPyChange,
    },
    reference: {
      // One stable path regardless of language: the single referenceCode
      // string must always map to a single model, or a language round-trip
      // would resurrect stale text that diverges from the submitted state.
      // The `language` prop alone drives syntax highlighting.
      path: "fable-create/reference",
      language: referenceLanguage,
      value: referenceCode,
      onChange: onReferenceCodeChange,
    },
  };
  const current = editors[tab];

  // Monaco models are app-global; without disposal a later visit to
  // /problems/new would show this visit's text while the form state is
  // fresh. The mounted editor's own model cleanup runs first; getModels()
  // only returns the ones still alive.
  const monaco = useMonaco();
  useEffect(() => {
    return () => {
      if (!monaco) return;
      for (const model of monaco.editor.getModels()) {
        if (model.uri.path.includes("fable-create")) model.dispose();
      }
    };
  }, [monaco]);

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-lc-text">Code</h2>
        <button
          type="button"
          onClick={onFillTemplates}
          disabled={!canFillTemplates}
          title={
            canFillTemplates
              ? "Generate starter stubs and a reference skeleton for the current function name"
              : "Enter a valid function name first"
          }
          className="rounded border border-lc-border bg-lc-surface2 px-3 py-1.5 text-xs text-lc-text transition-colors hover:border-lc-orange hover:text-lc-orange disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:border-lc-border disabled:hover:text-lc-text"
        >
          Fill templates from function name
        </button>
      </div>

      {/* tab bar (+ reference language select) */}
      <div className="flex h-9 items-center justify-between gap-2 rounded-t border border-b-0 border-lc-border bg-lc-surface2/60 px-1">
        <div className="flex h-full items-center">
          {TABS.map(({ key, label }) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`relative h-full px-3 text-xs transition-colors ${
                tab === key
                  ? "font-medium text-lc-text"
                  : "text-lc-muted hover:text-lc-text"
              }`}
            >
              {label}
              {tab === key && (
                <span className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-lc-orange" />
              )}
            </button>
          ))}
        </div>
        {tab === "reference" && (
          <select
            value={referenceLanguage}
            onChange={(event) =>
              onReferenceLanguageChange(event.target.value as Language)
            }
            aria-label="Reference solution language"
            className="mr-1 cursor-pointer rounded border border-lc-border bg-lc-surface2 px-2 py-1 text-xs text-lc-text outline-none transition-colors hover:border-lc-muted focus:border-lc-orange"
          >
            {LANGUAGES.map((lang) => (
              <option key={lang} value={lang}>
                {LANGUAGE_LABELS[lang]}
              </option>
            ))}
          </select>
        )}
      </div>

      <div className="h-[260px] overflow-hidden rounded-b border border-lc-border">
        <MonacoEditor
          height="100%"
          theme="vs-dark"
          path={current.path}
          language={current.language}
          value={current.value}
          onChange={(value) => current.onChange(value ?? "")}
          options={{
            fontSize: 13,
            minimap: { enabled: false },
            automaticLayout: true,
            scrollBeyondLastLine: false,
            padding: { top: 8 },
            tabSize: 4,
            fixedOverflowWidgets: true,
          }}
        />
      </div>

      <p className="mt-1.5 text-xs text-lc-muted">{TAB_HINTS[tab]}</p>
    </div>
  );
}
