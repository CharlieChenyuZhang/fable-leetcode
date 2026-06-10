"use client";

import Link from "next/link";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type {
  CreateProblemRejection,
  CreateProblemRequest,
  CreateProblemResponse,
  Difficulty,
  JudgeResult,
  JudgeType,
  Language,
  MeResponse,
  NewTestCase,
  UserInfo,
} from "@/lib/types";
import { readApiError } from "@/components/workspace/format";
import CodeSection from "./CodeSection";
import FailureTable from "./FailureTable";
import TestCasesSection, {
  MAX_TEST_CASES,
  MIN_TEST_CASES,
  type TestRowState,
} from "./TestCasesSection";
import { isValidFunctionName } from "@/lib/identifiers";
import {
  isJsonArray,
  isValidJson,
  parseTags,
  referenceTemplate,
  starterTemplate,
} from "./templates";

type AuthState =
  | { status: "loading" }
  | { status: "guest" }
  | { status: "authed"; user: UserInfo };

const MAX_TAGS = 5;
const MAX_TAG_LENGTH = 24;

const DESCRIPTION_PLACEHOLDER = `Given an array of integers \`nums\` and an integer \`target\`, return the indices of the two numbers that add up to \`target\`.

**Example 1:**

\`\`\`
Input: nums = [2,7,11,15], target = 9
Output: [0,1]
\`\`\`

**Constraints:**

- \`2 <= nums.length <= 10^4\`
- \`-10^6 <= nums[i] <= 10^6\``;

const INPUT_CLASSES =
  "w-full rounded border border-lc-border bg-lc-surface2 px-3 py-2 text-sm text-lc-text placeholder:text-lc-muted outline-none transition-shadow focus:border-lc-orange focus:ring-1 focus:ring-lc-orange";

function SectionCard({ children }: { children: ReactNode }) {
  return (
    <section className="rounded border border-lc-border bg-lc-surface p-5">
      {children}
    </section>
  );
}

function SectionErrors({ show, errors }: { show: boolean; errors: string[] }) {
  if (!show || errors.length === 0) return null;
  return (
    <ul
      className="mt-3 list-inside list-disc space-y-0.5 text-xs text-lc-red"
      role="alert"
    >
      {errors.map((error, i) => (
        <li key={i}>{error}</li>
      ))}
    </ul>
  );
}

let nextRowId = 4;

export default function CreateProblemForm() {
  const [auth, setAuth] = useState<AuthState>({ status: "loading" });

  // -- form state -----------------------------------------------------------
  const [title, setTitle] = useState("");
  const [difficulty, setDifficulty] = useState<Difficulty>("EASY");
  const [tagsInput, setTagsInput] = useState("");
  const [functionName, setFunctionName] = useState("");
  const [description, setDescription] = useState("");
  const [starterJs, setStarterJs] = useState("");
  const [starterPy, setStarterPy] = useState("");
  const [referenceCode, setReferenceCode] = useState("");
  const [referenceLanguage, setReferenceLanguage] =
    useState<Language>("javascript");
  const [judgeType, setJudgeType] = useState<JudgeType>("exact");
  const [rows, setRows] = useState<TestRowState[]>([
    { id: 1, input: "", expected: "", isSample: true },
    { id: 2, input: "", expected: "", isSample: true },
    { id: 3, input: "", expected: "", isSample: false },
  ]);

  // -- submission state -----------------------------------------------------
  const [attempted, setAttempted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [rejection, setRejection] = useState<JudgeResult | null>(null);

  /** What "Fill templates" last wrote, so we know when editors are pristine. */
  const appliedTemplates = useRef<{
    js: string | null;
    py: string | null;
    ref: string | null;
  }>({ js: null, py: null, ref: null });

  useEffect(() => {
    let cancelled = false;
    async function loadMe() {
      try {
        const res = await fetch("/api/auth/me");
        if (!res.ok) throw new Error("failed");
        const data = (await res.json()) as MeResponse;
        if (cancelled) return;
        setAuth(
          data.user
            ? { status: "authed", user: data.user }
            : { status: "guest" },
        );
      } catch {
        if (!cancelled) setAuth({ status: "guest" });
      }
    }
    void loadMe();
    return () => {
      cancelled = true;
    };
  }, []);

  // `submitting` stays true through the success navigation; un-stick the
  // button if the browser restores this page from the back/forward cache.
  useEffect(() => {
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) setSubmitting(false);
    };
    window.addEventListener("pageshow", onPageShow);
    return () => window.removeEventListener("pageshow", onPageShow);
  }, []);

  const tags = useMemo(() => parseTags(tagsInput), [tagsInput]);

  // -- client-side pre-validation (mirrors the server's documented bounds) --
  const validation = useMemo(() => {
    const basics: string[] = [];
    const trimmedTitle = title.trim();
    if (trimmedTitle.length < 3 || trimmedTitle.length > 80) {
      basics.push("Title must be 3–80 characters.");
    } else if (!/[a-z0-9]/i.test(trimmedTitle)) {
      // Mirrors the server's slug derivation ([a-z0-9] after lowercasing).
      basics.push("Title must contain at least one letter or number.");
    }
    if (tags.length < 1) basics.push("Add at least one tag.");
    if (tags.length > MAX_TAGS) {
      basics.push(`At most ${MAX_TAGS} tags are allowed.`);
    }
    if (tags.some((tag) => tag.length > MAX_TAG_LENGTH)) {
      basics.push(`Each tag must be at most ${MAX_TAG_LENGTH} characters.`);
    }
    if (new Set(tags).size !== tags.length) {
      basics.push("Tags must be distinct.");
    }
    if (!isValidFunctionName(functionName.trim())) {
      basics.push(
        "Function name must be a valid identifier in both JavaScript and Python (letters, digits, underscores; not starting with a digit; not a reserved word).",
      );
    }

    const desc: string[] = [];
    const trimmedDescription = description.trim();
    if (trimmedDescription.length < 20) {
      desc.push("Description must be at least 20 characters.");
    }
    if (trimmedDescription.length > 20000) {
      desc.push("Description must be at most 20,000 characters.");
    }

    const code: string[] = [];
    if (starterJs.trim().length === 0) {
      code.push("JavaScript starter code must not be empty.");
    }
    if (starterJs.length > 10000) {
      code.push("JavaScript starter code must be at most 10,000 characters.");
    }
    if (starterPy.trim().length === 0) {
      code.push("Python starter code must not be empty.");
    }
    if (starterPy.length > 10000) {
      code.push("Python starter code must be at most 10,000 characters.");
    }
    if (referenceCode.trim().length === 0) {
      code.push("Reference solution must not be empty.");
    }
    if (referenceCode.length > 100000) {
      code.push("Reference solution must be at most 100,000 characters.");
    }

    const tests: string[] = [];
    if (rows.length < MIN_TEST_CASES || rows.length > MAX_TEST_CASES) {
      tests.push(
        `Between ${MIN_TEST_CASES} and ${MAX_TEST_CASES} test cases are required.`,
      );
    }
    rows.forEach((row, index) => {
      const label = `Case ${index + 1}`;
      const input = row.input.trim();
      const expected = row.expected.trim();
      if (!isJsonArray(input)) {
        tests.push(`${label}: input must be a JSON array of arguments.`);
      } else if (input.length > 5000) {
        tests.push(`${label}: input must be at most 5,000 characters.`);
      }
      if (!isValidJson(expected)) {
        tests.push(`${label}: expected must be valid JSON.`);
      } else if (expected.length > 5000) {
        tests.push(`${label}: expected must be at most 5,000 characters.`);
      }
    });
    if (!rows.some((row) => row.isSample)) {
      tests.push("Mark at least one test case as a sample.");
    }

    return { basics, description: desc, code, tests };
  }, [
    title,
    tags,
    functionName,
    description,
    starterJs,
    starterPy,
    referenceCode,
    rows,
  ]);

  const hasValidationErrors = Object.values(validation).some(
    (errors) => errors.length > 0,
  );

  // -- handlers -------------------------------------------------------------

  function handleFillTemplates() {
    const name = functionName.trim();
    if (!isValidFunctionName(name)) return;

    const next = {
      js: starterTemplate("javascript", name),
      py: starterTemplate("python", name),
      ref: referenceTemplate(referenceLanguage, name),
    };

    const pristine = (value: string, lastApplied: string | null) =>
      value.trim() === "" || value === lastApplied;
    const allPristine =
      pristine(starterJs, appliedTemplates.current.js) &&
      pristine(starterPy, appliedTemplates.current.py) &&
      pristine(referenceCode, appliedTemplates.current.ref);

    if (
      !allPristine &&
      !window.confirm(
        `Replace the contents of all three code editors with templates for "${name}"?`,
      )
    ) {
      return;
    }

    setStarterJs(next.js);
    setStarterPy(next.py);
    setReferenceCode(next.ref);
    appliedTemplates.current = next;
  }

  function handleRowChange(
    id: number,
    patch: Partial<Omit<TestRowState, "id">>,
  ) {
    setRows((prev) =>
      prev.map((row) => (row.id === id ? { ...row, ...patch } : row)),
    );
  }

  function handleAddRow() {
    if (rows.length >= MAX_TEST_CASES) return;
    const id = nextRowId++;
    setRows((prev) =>
      prev.length >= MAX_TEST_CASES
        ? prev
        : [...prev, { id, input: "", expected: "", isSample: false }],
    );
  }

  function handleRemoveRow(id: number) {
    setRows((prev) =>
      prev.length <= MIN_TEST_CASES
        ? prev
        : prev.filter((row) => row.id !== id),
    );
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    setAttempted(true);
    if (hasValidationErrors) return;

    setSubmitting(true);
    setServerError(null);
    setRejection(null);

    const testCases: NewTestCase[] = rows.map((row) => ({
      input: row.input.trim(),
      expected: row.expected.trim(),
      isSample: row.isSample,
    }));
    const payload: CreateProblemRequest = {
      title: title.trim(),
      difficulty,
      tags,
      description: description.trim(),
      functionName: functionName.trim(),
      judgeType,
      starterCode: { javascript: starterJs, python: starterPy },
      referenceSolution: { language: referenceLanguage, code: referenceCode },
      testCases,
    };

    try {
      const res = await fetch("/api/problems", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (res.status === 201) {
        const data = (await res.json()) as CreateProblemResponse;
        // Full navigation so the new problem loads fresh; keep the button
        // in its busy state until the page actually changes.
        window.location.assign("/problems/" + data.slug);
        return;
      }

      if (res.status === 422) {
        let message = "The reference solution did not pass the test cases.";
        let judge: JudgeResult | null = null;
        try {
          const body = (await res.json()) as CreateProblemRejection;
          if (body.error) message = body.error;
          judge = body.judge ?? null;
        } catch {
          // keep the fallback message
        }
        setServerError(message);
        setRejection(judge);
        setSubmitting(false);
        return;
      }

      // 400 / 401 / anything else with an { error } body.
      setServerError(await readApiError(res));
      setSubmitting(false);
    } catch {
      setServerError("Network error. Please try again.");
      setSubmitting(false);
    }
  }

  // -- auth gate ------------------------------------------------------------

  if (auth.status === "loading") {
    return (
      <div className="flex justify-center py-24" role="status" aria-live="polite">
        <span
          className="h-6 w-6 animate-spin rounded-full border-2 border-lc-border border-t-lc-orange"
          aria-label="Loading"
        />
      </div>
    );
  }

  if (auth.status === "guest") {
    return (
      <div className="flex min-h-full items-center justify-center px-4 py-16">
        <div className="w-full max-w-sm rounded-lg border border-lc-border bg-lc-surface p-8 text-center shadow-lg">
          <h1 className="text-lg font-semibold text-lc-text">
            Sign in to create a problem
          </h1>
          <p className="mt-2 text-sm text-lc-muted">
            You need an account to author problems on FableCode.
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <Link
              href="/login"
              className="rounded border border-lc-border px-4 py-2 text-sm text-lc-text transition-colors hover:bg-lc-surface2"
            >
              Sign in
            </Link>
            <Link
              href="/register"
              className="rounded bg-lc-orange px-4 py-2 text-sm font-semibold text-black transition-colors hover:bg-lc-orange/90"
            >
              Sign up
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // -- form -----------------------------------------------------------------

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <div className="mb-6">
        <h1 className="text-2xl font-semibold text-lc-text">Create Problem</h1>
        <p className="mt-1 text-sm text-lc-muted">
          Posting as{" "}
          <span className="font-medium text-lc-text">{auth.user.username}</span>
          . Your reference solution must pass every test case before the
          problem is published.
        </p>
      </div>

      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        {/* 1 — BASICS */}
        <SectionCard>
          <h2 className="mb-4 text-sm font-semibold text-lc-text">Basics</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label
                htmlFor="title"
                className="mb-1.5 block text-xs font-medium text-lc-muted"
              >
                Title
              </label>
              <input
                id="title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Two Sum"
                className={INPUT_CLASSES}
              />
            </div>

            <div>
              <label
                htmlFor="difficulty"
                className="mb-1.5 block text-xs font-medium text-lc-muted"
              >
                Difficulty
              </label>
              <select
                id="difficulty"
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value as Difficulty)}
                className={`${INPUT_CLASSES} cursor-pointer`}
              >
                <option value="EASY">Easy</option>
                <option value="MEDIUM">Medium</option>
                <option value="HARD">Hard</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="function-name"
                className="mb-1.5 block text-xs font-medium text-lc-muted"
              >
                Function name
              </label>
              <input
                id="function-name"
                type="text"
                value={functionName}
                onChange={(e) => setFunctionName(e.target.value)}
                placeholder="myFunction"
                spellCheck={false}
                className={`${INPUT_CLASSES} font-mono`}
              />
              <p className="mt-1.5 text-xs text-lc-muted">
                The same name is used for JavaScript and Python.
              </p>
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="tags"
                className="mb-1.5 block text-xs font-medium text-lc-muted"
              >
                Tags (comma-separated, max {MAX_TAGS})
              </label>
              <input
                id="tags"
                type="text"
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
                placeholder="Array, Hash Table"
                className={INPUT_CLASSES}
              />
              {tags.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {tags.map((tag, index) => (
                    <span
                      key={`${tag}-${index}`}
                      className={`whitespace-nowrap rounded-full px-2 py-0.5 text-xs ${
                        index >= MAX_TAGS ||
                        tag.length > MAX_TAG_LENGTH ||
                        tags.indexOf(tag) !== index
                          ? "bg-lc-red/15 text-lc-red"
                          : "bg-lc-surface2 text-lc-muted"
                      }`}
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
          <SectionErrors show={attempted} errors={validation.basics} />
        </SectionCard>

        {/* 2 — DESCRIPTION */}
        <SectionCard>
          <h2 className="mb-4 text-sm font-semibold text-lc-text">
            Description
          </h2>
          <label
            htmlFor="description"
            className="mb-1.5 block text-xs font-medium text-lc-muted"
          >
            Problem statement
          </label>
          <textarea
            id="description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={DESCRIPTION_PLACEHOLDER}
            spellCheck={false}
            className={`${INPUT_CLASSES} min-h-48 resize-y font-mono text-sm leading-5`}
          />
          <p className="mt-1.5 text-xs text-lc-muted">
            Markdown is supported — write the statement, a few{" "}
            <span className="font-mono">**Example**</span> blocks with
            Input/Output, and a{" "}
            <span className="font-mono">**Constraints:**</span> list.
          </p>
          <SectionErrors show={attempted} errors={validation.description} />
        </SectionCard>

        {/* 3 — CODE */}
        <SectionCard>
          <CodeSection
            starterJs={starterJs}
            starterPy={starterPy}
            referenceCode={referenceCode}
            referenceLanguage={referenceLanguage}
            canFillTemplates={isValidFunctionName(functionName.trim())}
            onStarterJsChange={setStarterJs}
            onStarterPyChange={setStarterPy}
            onReferenceCodeChange={setReferenceCode}
            onReferenceLanguageChange={setReferenceLanguage}
            onFillTemplates={handleFillTemplates}
          />
          <SectionErrors show={attempted} errors={validation.code} />
        </SectionCard>

        {/* 4 — TEST CASES */}
        <SectionCard>
          <TestCasesSection
            rows={rows}
            judgeType={judgeType}
            attempted={attempted}
            onJudgeTypeChange={setJudgeType}
            onRowChange={handleRowChange}
            onAddRow={handleAddRow}
            onRemoveRow={handleRemoveRow}
          />
          <SectionErrors show={attempted} errors={validation.tests} />
        </SectionCard>

        {/* 5 — SUBMIT */}
        <div className="space-y-3">
          {attempted && hasValidationErrors && (
            <div
              className="rounded border border-lc-red/40 bg-lc-red/10 px-3 py-2 text-sm text-lc-red"
              role="alert"
            >
              Please fix the highlighted issues above.
            </div>
          )}

          {serverError && (
            <div
              className="rounded border border-lc-red/40 bg-lc-red/10 px-3 py-2 text-sm text-lc-red"
              role="alert"
            >
              {serverError}
            </div>
          )}

          {rejection && <FailureTable judge={rejection} />}

          <div className="flex flex-col items-stretch justify-between gap-3 sm:flex-row sm:items-center">
            <p className="text-xs text-lc-muted">
              Submitting runs your reference solution against every test case.
            </p>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center justify-center gap-2 rounded bg-lc-orange px-5 py-2 text-sm font-semibold text-black transition-colors hover:bg-lc-orange/90 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting && (
                <span
                  className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-black/30 border-t-black"
                  aria-hidden="true"
                />
              )}
              {submitting ? "Judging reference solution…" : "Create problem"}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
