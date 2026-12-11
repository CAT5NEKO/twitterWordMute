import { KEYWORD_MATCH_MODE } from "./storage-schema.js";
import { normalizeSearchText } from "./normalize-search-text.js";

export function compileKeywordMatcher(keywords) {
  const compiledKeywords = [];

  for (const keyword of Array.isArray(keywords) ? keywords : []) {
    const compiledKeyword = compileKeyword(keyword);
    if (compiledKeyword) {
      compiledKeywords.push(compiledKeyword);
    }
  }

  const literalKeywords = compiledKeywords.filter(
    (keyword) =>
      keyword.mode !== KEYWORD_MATCH_MODE.REGULAR_EXPRESSION,
  );

  return {
    compiledKeywords,
    hasKeywords: compiledKeywords.length > 0,
    needsLowerCaseText: literalKeywords.some(
      (keyword) => !keyword.caseSensitive,
    ),
    needsOriginalCaseText: literalKeywords.some(
      (keyword) => keyword.caseSensitive,
    ),
  };
}

function compileKeyword(keyword) {
  const pattern = String(keyword?.pattern ?? "").trim();
  if (!pattern) {
    return null;
  }

  if (keyword.mode === KEYWORD_MATCH_MODE.REGULAR_EXPRESSION) {
    try {
      return {
        ...keyword,
        pattern,
        regularExpression: new RegExp(
          pattern,
          keyword.caseSensitive === true ? "u" : "iu",
        ),
      };
    } catch {
      return null;
    }
  }

  return {
    ...keyword,
    pattern,
    normalizedPattern: normalizeSearchText(
      pattern,
      keyword.caseSensitive === true,
    ),
  };
}
