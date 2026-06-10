import type { ApiError, Difficulty, Verdict } from "@/lib/types";

/** localStorage key under which editor code is persisted per problem+language. */
export function codeStorageKey(slug: string, language: string): string {
  return `fable-code:${slug}:${language}`;
}

/** "WRONG_ANSWER" → "Wrong Answer", "ACCEPTED" → "Accepted", ... */
export function humanizeVerdict(verdict: Verdict): string {
  return verdict
    .toLowerCase()
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

export const DIFFICULTY_META: Record<
  Difficulty,
  { label: string; className: string }
> = {
  EASY: { label: "Easy", className: "text-lc-green" },
  MEDIUM: { label: "Medium", className: "text-lc-yellow" },
  HARD: { label: "Hard", className: "text-lc-red" },
};

/**
 * Parse a JSON-encoded argument array (e.g. "[[2,7,11,15],9]") into one
 * display string per argument. Falls back to the raw string when it cannot
 * be parsed.
 */
export function parseArgs(input: string): string[] {
  try {
    const parsed: unknown = JSON.parse(input);
    if (Array.isArray(parsed)) {
      return parsed.map((arg) => JSON.stringify(arg));
    }
    return [JSON.stringify(parsed)];
  } catch {
    return [input];
  }
}

/** Compactly re-encode a JSON string for display; raw string on failure. */
export function prettyValue(encoded: string): string {
  try {
    return JSON.stringify(JSON.parse(encoded));
  } catch {
    return encoded;
  }
}

/** ISO timestamp → local date+time string. */
export function formatTimestamp(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? iso : date.toLocaleString();
}

/** Extract a human-readable message from a non-2xx API response. */
export async function readApiError(res: Response): Promise<string> {
  try {
    const body = (await res.json()) as Partial<ApiError> | null;
    if (body && typeof body.error === "string" && body.error.length > 0) {
      return body.error;
    }
  } catch {
    // Body was not JSON — fall through to the generic message.
  }
  return `Request failed (HTTP ${res.status})`;
}
