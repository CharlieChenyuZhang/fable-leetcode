"use client";

import dynamic from "next/dynamic";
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

const FILE_EXTENSION: Record<Language, string> = {
  javascript: "js",
  python: "py",
};

interface EditorPaneProps {
  slug: string;
  language: Language;
  code: string;
  /** True while a run/submit is in flight — switching language then would
   *  misattribute the incoming verdict to the other editor buffer. */
  busy: boolean;
  onLanguageChange: (language: Language) => void;
  onCodeChange: (value: string) => void;
  onReset: () => void;
}

export default function EditorPane({
  slug,
  language,
  code,
  busy,
  onLanguageChange,
  onCodeChange,
  onReset,
}: EditorPaneProps) {
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* toolbar */}
      <div className="flex h-10 shrink-0 items-center justify-between border-b border-lc-border bg-lc-surface px-3">
        <div className="flex items-center gap-2">
          <span className="font-mono text-xs text-lc-orange">{"</>"}</span>
          <select
            value={language}
            disabled={busy}
            onChange={(event) =>
              onLanguageChange(event.target.value as Language)
            }
            aria-label="Editor language"
            className="cursor-pointer rounded border border-lc-border bg-lc-surface2 px-2 py-1 text-xs text-lc-text outline-none transition-colors hover:border-lc-muted focus:border-lc-orange disabled:cursor-not-allowed disabled:opacity-50"
          >
            {LANGUAGES.map((lang) => (
              <option key={lang} value={lang}>
                {LANGUAGE_LABELS[lang]}
              </option>
            ))}
          </select>
        </div>
        <button
          type="button"
          onClick={onReset}
          title="Restore the starter code for this language"
          className="rounded px-2.5 py-1 text-xs text-lc-muted transition-colors hover:bg-lc-surface2 hover:text-lc-text"
        >
          Reset code
        </button>
      </div>

      {/* editor */}
      <div className="min-h-0 flex-1">
        <MonacoEditor
          height="100%"
          theme="vs-dark"
          // Distinct path per problem+language keeps separate Monaco models
          // (and undo stacks) when switching languages.
          path={`fable/${slug}.${FILE_EXTENSION[language]}`}
          language={language === "javascript" ? "javascript" : "python"}
          value={code}
          onChange={(value) => onCodeChange(value ?? "")}
          options={{
            fontSize: 14,
            minimap: { enabled: false },
            automaticLayout: true,
            scrollBeyondLastLine: false,
            padding: { top: 10 },
            tabSize: 4,
            fixedOverflowWidgets: true,
          }}
        />
      </div>
    </div>
  );
}
