/**
 * Shared helpers for the API route handlers.
 *
 * The leading underscore keeps this folder out of the App Router's routing
 * table (private folder convention), so nothing here is publicly reachable.
 */
import { NextResponse } from "next/server";
import { isValidFunctionName } from "@/lib/identifiers";
import { LANGUAGES, LANGUAGE_LABELS } from "@/lib/types";
import type {
  ApiError,
  CreateProblemRequest,
  Language,
  NewTestCase,
} from "@/lib/types";

export const MAX_CODE_LENGTH = 100_000;

/** JSON error response with the shared ApiError shape. */
export function jsonError(error: string, status: number): NextResponse<ApiError> {
  return NextResponse.json({ error }, { status });
}

/** Parse the request body as JSON, signalling malformed input instead of throwing. */
export async function readJsonBody(
  request: Request,
): Promise<{ ok: true; body: unknown } | { ok: false }> {
  try {
    return { ok: true, body: await request.json() };
  } catch {
    return { ok: false };
  }
}

export interface ValidatedRunRequest {
  slug: string;
  language: Language;
  code: string;
}

export type RunRequestValidation =
  | { ok: true; value: ValidatedRunRequest }
  | { ok: false; error: string; status: number };

/** Validate the shared RunRequest/SubmitRequest body (slug existence is checked separately). */
export function validateRunRequest(body: unknown): RunRequestValidation {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return { ok: false, error: "Request body must be a JSON object", status: 400 };
  }
  const { slug, language, code } = body as Record<string, unknown>;
  if (typeof slug !== "string" || slug.length === 0) {
    return { ok: false, error: "slug must be a non-empty string", status: 400 };
  }
  if (language !== "javascript" && language !== "python") {
    return {
      ok: false,
      error: 'language must be "javascript" or "python"',
      status: 400,
    };
  }
  if (typeof code !== "string" || code.trim().length === 0) {
    return { ok: false, error: "code must be a non-empty string", status: 400 };
  }
  if (code.length > MAX_CODE_LENGTH) {
    return {
      ok: false,
      error: "code must be at most 100,000 characters",
      status: 400,
    };
  }
  return { ok: true, value: { slug, language, code } };
}

/** Parse the JSON-encoded tags column into a string[] (defensive against bad data). */
export function parseTags(raw: string): string[] {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((tag): tag is string => typeof tag === "string");
  } catch {
    return [];
  }
}

// ---------------------------------------------------------------------------
// POST /api/problems — CreateProblemRequest validation + slug derivation
// ---------------------------------------------------------------------------

/** Bounds documented on CreateProblemRequest in src/lib/types.ts. */
const TITLE_MIN = 3;
const TITLE_MAX = 80;
const DESCRIPTION_MIN = 20;
const DESCRIPTION_MAX = 20_000;
const TAGS_MAX = 5;
const TAG_MAX_LENGTH = 24;
const STARTER_CODE_MAX_LENGTH = 10_000;
const TEST_CASES_MIN = 3;
const TEST_CASES_MAX = 30;
const TEST_CASE_STRING_MAX_LENGTH = 5_000;
const MAX_SLUG_LENGTH = 60;

/**
 * Caps the nesting depth of test-case JSON. CPython's json.loads hits its
 * recursion limit near depth 1000, so deeper values would judge fine in JS
 * yet make every Python run fail — keep both runtimes comfortably safe.
 */
const MAX_JSON_DEPTH = 100;

function exceedsJsonDepth(value: unknown, depth = 1): boolean {
  if (depth > MAX_JSON_DEPTH) return true;
  if (Array.isArray(value)) {
    return value.some((item) => exceedsJsonDepth(item, depth + 1));
  }
  if (typeof value === "object" && value !== null) {
    return Object.values(value).some((item) =>
      exceedsJsonDepth(item, depth + 1),
    );
  }
  return false;
}

/** Slugs that can never be used as-is ("new" is the create-problem form's route). */
export const RESERVED_SLUGS: ReadonlySet<string> = new Set(["new"]);

export type CreateProblemValidation =
  | { ok: true; value: CreateProblemRequest }
  | { ok: false; error: string };

function invalid(error: string): CreateProblemValidation {
  return { ok: false, error };
}

/**
 * Validate a POST /api/problems body against the CreateProblemRequest
 * contract. On success the returned value is normalized: title, description,
 * tags and test-case strings are trimmed. Every failure carries a specific
 * human-readable message intended for a 400 response.
 */
export function validateCreateProblemRequest(
  body: unknown,
): CreateProblemValidation {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return invalid("Request body must be a JSON object");
  }
  const raw = body as Record<string, unknown>;

  if (typeof raw.title !== "string") {
    return invalid("Title must be a string");
  }
  const title = raw.title.trim();
  if (title.length < TITLE_MIN || title.length > TITLE_MAX) {
    return invalid("Title must be between 3 and 80 characters");
  }

  if (typeof raw.description !== "string") {
    return invalid("Description must be a string");
  }
  const description = raw.description.trim();
  if (
    description.length < DESCRIPTION_MIN ||
    description.length > DESCRIPTION_MAX
  ) {
    return invalid("Description must be between 20 and 20,000 characters");
  }

  if (
    !Array.isArray(raw.tags) ||
    raw.tags.length < 1 ||
    raw.tags.length > TAGS_MAX
  ) {
    return invalid("Provide between 1 and 5 tags");
  }
  const rawTags: unknown[] = raw.tags;
  const tags: string[] = [];
  for (const tag of rawTags) {
    if (typeof tag !== "string" || tag.trim().length === 0) {
      return invalid("Each tag must be a non-empty string");
    }
    const trimmedTag = tag.trim();
    if (trimmedTag.length > TAG_MAX_LENGTH) {
      return invalid("Each tag must be at most 24 characters");
    }
    tags.push(trimmedTag);
  }
  if (new Set(tags).size !== tags.length) {
    return invalid("Tags must be distinct");
  }

  const functionName = raw.functionName;
  if (typeof functionName !== "string" || !isValidFunctionName(functionName)) {
    return invalid(
      "Function name must be a valid identifier in both JavaScript and Python (letters, digits or _, not starting with a digit, not a reserved word)",
    );
  }

  const difficulty = raw.difficulty;
  if (
    difficulty !== "EASY" &&
    difficulty !== "MEDIUM" &&
    difficulty !== "HARD"
  ) {
    return invalid('Difficulty must be "EASY", "MEDIUM" or "HARD"');
  }

  const judgeType = raw.judgeType;
  if (
    judgeType !== "exact" &&
    judgeType !== "unordered" &&
    judgeType !== "float"
  ) {
    return invalid('Judge type must be "exact", "unordered" or "float"');
  }

  const starterCodeRaw = raw.starterCode;
  if (
    typeof starterCodeRaw !== "object" ||
    starterCodeRaw === null ||
    Array.isArray(starterCodeRaw)
  ) {
    return invalid(
      "starterCode must be an object with javascript and python entries",
    );
  }
  const starterCode = {} as Record<Language, string>;
  for (const language of LANGUAGES) {
    const code = (starterCodeRaw as Record<string, unknown>)[language];
    if (typeof code !== "string" || code.trim().length === 0) {
      return invalid(
        `Starter code for ${LANGUAGE_LABELS[language]} must be a non-empty string`,
      );
    }
    if (code.length > STARTER_CODE_MAX_LENGTH) {
      return invalid(
        `Starter code for ${LANGUAGE_LABELS[language]} must be at most 10,000 characters`,
      );
    }
    starterCode[language] = code;
  }

  const referenceRaw = raw.referenceSolution;
  if (
    typeof referenceRaw !== "object" ||
    referenceRaw === null ||
    Array.isArray(referenceRaw)
  ) {
    return invalid("referenceSolution must be an object with language and code");
  }
  const { language: refLanguage, code: refCode } = referenceRaw as Record<
    string,
    unknown
  >;
  if (refLanguage !== "javascript" && refLanguage !== "python") {
    return invalid(
      'Reference solution language must be "javascript" or "python"',
    );
  }
  if (typeof refCode !== "string" || refCode.trim().length === 0) {
    return invalid("Reference solution code must be a non-empty string");
  }
  if (refCode.length > MAX_CODE_LENGTH) {
    return invalid("Reference solution code must be at most 100,000 characters");
  }

  const testCasesRaw = raw.testCases;
  if (
    !Array.isArray(testCasesRaw) ||
    testCasesRaw.length < TEST_CASES_MIN ||
    testCasesRaw.length > TEST_CASES_MAX
  ) {
    return invalid("Provide between 3 and 30 test cases");
  }
  const testCases: NewTestCase[] = [];
  for (let i = 0; i < testCasesRaw.length; i++) {
    const label = `Test case ${i + 1}`;
    const entry: unknown = testCasesRaw[i];
    if (typeof entry !== "object" || entry === null || Array.isArray(entry)) {
      return invalid(`${label} must be an object with input, expected and isSample`);
    }
    const { input, expected, isSample } = entry as Record<string, unknown>;

    if (typeof input !== "string" || input.length > TEST_CASE_STRING_MAX_LENGTH) {
      return invalid(`${label}: input must be a string of at most 5,000 characters`);
    }
    const trimmedInput = input.trim();
    let parsedInput: unknown;
    try {
      parsedInput = JSON.parse(trimmedInput);
    } catch {
      return invalid(`${label}: input must be valid JSON`);
    }
    if (!Array.isArray(parsedInput)) {
      return invalid(
        `${label}: input must be a JSON array of arguments, e.g. [[2,7,11,15],9]`,
      );
    }
    if (exceedsJsonDepth(parsedInput)) {
      return invalid(
        `${label}: input is nested more than ${MAX_JSON_DEPTH} levels deep`,
      );
    }

    if (
      typeof expected !== "string" ||
      expected.length > TEST_CASE_STRING_MAX_LENGTH
    ) {
      return invalid(
        `${label}: expected must be a string of at most 5,000 characters`,
      );
    }
    const trimmedExpected = expected.trim();
    let parsedExpected: unknown;
    try {
      parsedExpected = JSON.parse(trimmedExpected);
    } catch {
      return invalid(`${label}: expected must be valid JSON`);
    }
    if (exceedsJsonDepth(parsedExpected)) {
      return invalid(
        `${label}: expected is nested more than ${MAX_JSON_DEPTH} levels deep`,
      );
    }

    if (typeof isSample !== "boolean") {
      return invalid(`${label}: isSample must be a boolean`);
    }

    testCases.push({ input: trimmedInput, expected: trimmedExpected, isSample });
  }
  if (!testCases.some((testCase) => testCase.isSample)) {
    return invalid("At least one test case must be marked as a sample");
  }

  return {
    ok: true,
    value: {
      title,
      difficulty,
      tags,
      description,
      functionName,
      judgeType,
      starterCode,
      referenceSolution: { language: refLanguage, code: refCode },
      testCases,
    },
  };
}

/**
 * Derive a URL slug from a problem title: lowercase, runs of non-alphanumeric
 * characters collapsed to "-", trimmed of leading/trailing "-", capped at 60
 * chars. Returns "" when the title has no letters or numbers.
 */
export function slugifyTitle(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, MAX_SLUG_LENGTH)
    .replace(/-+$/, "");
}
