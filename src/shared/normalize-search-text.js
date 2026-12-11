const ZERO_WIDTH_CHARACTERS = /[\u200B-\u200D\u2060\uFEFF]/g;
const COLLAPSIBLE_WHITESPACE = /\s+/g;

export function normalizeSearchText(text, caseSensitive = false) {
  const normalizedText = String(text ?? "")
    .normalize("NFKC")
    .replace(ZERO_WIDTH_CHARACTERS, "")
    .replace(COLLAPSIBLE_WHITESPACE, " ")
    .trim();

  return caseSensitive ? normalizedText : normalizedText.toLowerCase();
}
