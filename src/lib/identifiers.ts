/**
 * Function-name rule shared by the create-problem API and the authoring form.
 *
 * A problem's functionName must be usable in BOTH judged languages: the JS
 * harness appends `module.exports = { <name> };` (so JS reserved words are
 * parse errors) and Python solvers must be able to `def <name>(...)` (so `$`
 * and Python keywords are out). Names valid in only one language would pass
 * the creation gate — the reference solution is judged in a single language —
 * yet leave the problem permanently unsolvable in the other.
 */
export const FUNCTION_NAME_PATTERN = /^[A-Za-z_][A-Za-z0-9_]*$/;

export const RESERVED_FUNCTION_NAMES: ReadonlySet<string> = new Set([
  // JavaScript reserved words / forbidden binding names
  "await", "break", "case", "catch", "class", "const", "continue", "debugger",
  "default", "delete", "do", "else", "enum", "export", "extends", "false",
  "finally", "for", "function", "if", "implements", "import", "in",
  "instanceof", "interface", "let", "new", "null", "package", "private",
  "protected", "public", "return", "static", "super", "switch", "this",
  "throw", "true", "try", "typeof", "var", "void", "while", "with", "yield",
  "arguments", "eval",
  // Python keywords (those not already listed above)
  "and", "as", "assert", "async", "def", "del", "elif", "except", "from",
  "global", "is", "lambda", "nonlocal", "not", "or", "pass", "raise",
  "None", "True", "False",
]);

export function isValidFunctionName(name: string): boolean {
  return FUNCTION_NAME_PATTERN.test(name) && !RESERVED_FUNCTION_NAMES.has(name);
}
