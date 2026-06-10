"use client";

import ReactMarkdown, { type Components } from "react-markdown";
import type { ProblemDetail } from "@/lib/types";
import { DIFFICULTY_META } from "./format";

/**
 * Tailwind-styled element renderers for react-markdown (the typography
 * plugin is not available, so every element is styled explicitly).
 */
const markdownComponents: Components = {
  h1: ({ children }) => (
    <h1 className="mb-3 mt-5 text-lg font-semibold text-lc-text first:mt-0">
      {children}
    </h1>
  ),
  h2: ({ children }) => (
    <h2 className="mb-2 mt-5 text-base font-semibold text-lc-text first:mt-0">
      {children}
    </h2>
  ),
  h3: ({ children }) => (
    <h3 className="mb-2 mt-4 text-sm font-semibold text-lc-text first:mt-0">
      {children}
    </h3>
  ),
  h4: ({ children }) => (
    <h4 className="mb-2 mt-4 text-sm font-semibold text-lc-text first:mt-0">
      {children}
    </h4>
  ),
  p: ({ children }) => <p className="mb-3 leading-6 last:mb-0">{children}</p>,
  ul: ({ children }) => (
    <ul className="mb-3 list-disc space-y-1.5 pl-5">{children}</ul>
  ),
  ol: ({ children }) => (
    <ol className="mb-3 list-decimal space-y-1.5 pl-5">{children}</ol>
  ),
  li: ({ children }) => <li className="leading-6">{children}</li>,
  strong: ({ children }) => (
    <strong className="font-semibold text-lc-text">{children}</strong>
  ),
  em: ({ children }) => <em className="italic">{children}</em>,
  code: ({ className, children }) => (
    <code
      className={`rounded bg-lc-surface2 px-1 py-0.5 font-mono text-[12.5px] text-lc-text ${
        className ?? ""
      }`}
    >
      {children}
    </code>
  ),
  // Block code: give the <pre> the surface background and strip the inline
  // code styling from the nested <code>.
  pre: ({ children }) => (
    <pre className="mb-3 overflow-x-auto rounded bg-lc-surface p-3 font-mono text-[12.5px] leading-5 text-lc-text [&_code]:bg-transparent [&_code]:p-0">
      {children}
    </pre>
  ),
  a: ({ children, href }) => (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="text-lc-blue hover:underline"
    >
      {children}
    </a>
  ),
  blockquote: ({ children }) => (
    <blockquote className="mb-3 border-l-2 border-lc-border pl-3 text-lc-muted">
      {children}
    </blockquote>
  ),
  hr: () => <hr className="my-4 border-lc-border" />,
};

export default function DescriptionPanel({
  problem,
}: {
  problem: ProblemDetail;
}) {
  const difficulty = DIFFICULTY_META[problem.difficulty];
  return (
    <article className="px-5 py-4">
      <h1 className="text-xl font-semibold leading-snug text-lc-text">
        {problem.title}
      </h1>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span
          className={`rounded-full bg-lc-surface2 px-2.5 py-1 text-xs font-medium ${difficulty.className}`}
        >
          {difficulty.label}
        </span>
        {problem.tags.map((tag) => (
          <span
            key={tag}
            className="rounded-full bg-lc-surface2 px-2.5 py-1 text-xs text-lc-muted"
          >
            {tag}
          </span>
        ))}
      </div>

      {problem.author !== null && (
        <p className="mt-2 text-xs text-lc-muted">Created by {problem.author}</p>
      )}

      <div className="mt-5 pb-6 text-sm text-lc-text/90">
        <ReactMarkdown components={markdownComponents}>
          {problem.description}
        </ReactMarkdown>
      </div>
    </article>
  );
}
