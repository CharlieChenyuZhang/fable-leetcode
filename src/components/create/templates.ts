import type { Language } from "@/lib/types";

// The function-name rule lives in @/lib/identifiers (shared with the API).

/**
 * Canonical starter stub shown to solvers, in the same style as the seeded
 * problems (JSDoc header for JS, docstring for Python).
 */
export function starterTemplate(language: Language, functionName: string): string {
  if (language === "javascript") {
    return `/**
 * @param {*} arg1
 * @return {*}
 */
function ${functionName}(arg1) {

}
`;
  }
  return `def ${functionName}(arg1):
    """
    :type arg1: Any
    :rtype: Any
    """
    `;
}

/** Skeleton for the author's reference solution in the selected language. */
export function referenceTemplate(
  language: Language,
  functionName: string,
): string {
  if (language === "javascript") {
    return `function ${functionName}(arg1) {
  // TODO: implement the reference solution
}
`;
  }
  return `def ${functionName}(arg1):
    # TODO: implement the reference solution
    pass
`;
}

/** True when `value` parses as JSON at all. */
export function isValidJson(value: string): boolean {
  try {
    JSON.parse(value);
    return true;
  } catch {
    return false;
  }
}

/** True when `value` parses as a JSON *array* (the judge's argument list). */
export function isJsonArray(value: string): boolean {
  try {
    return Array.isArray(JSON.parse(value));
  } catch {
    return false;
  }
}

/** "a, b,, c " → ["a", "b", "c"] — split on commas, trim, drop empties. */
export function parseTags(raw: string): string[] {
  return raw
    .split(",")
    .map((tag) => tag.trim())
    .filter((tag) => tag.length > 0);
}
