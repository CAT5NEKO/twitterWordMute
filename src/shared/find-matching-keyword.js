import { KEYWORD_MATCH_MODE } from "./storage-schema.js";
import { normalizeSearchText } from "./normalize-search-text.js";

const WORD_CHARACTER_PATTERN = /[\p{L}\p{N}_]/u;
const WORD_SEGMENTER =
  typeof Intl !== "undefined" &&
  typeof Intl.Segmenter === "function"
    ? new Intl.Segmenter(undefined, {
        granularity: "word",
      })
    : null;

export function findMatchingKeyword(text, matcher) {
  if (!matcher?.hasKeywords) {
    return null;
  }

  const sourceText = String(text ?? "");
  const needsLowerCaseText = matcher.needsLowerCaseText ?? true;
  const needsOriginalCaseText = matcher.needsOriginalCaseText ?? true;
  const lowerCaseText = needsLowerCaseText
    ? normalizeSearchText(sourceText, false)
    : "";
  const originalCaseText = needsOriginalCaseText
    ? normalizeSearchText(sourceText, true)
    : "";

  let lowerCaseWordBoundaries = null;
  let originalCaseWordBoundaries = null;

  for (const keyword of matcher.compiledKeywords) {
    if (keyword.mode === KEYWORD_MATCH_MODE.REGULAR_EXPRESSION) {
      keyword.regularExpression.lastIndex = 0;
      if (keyword.regularExpression.test(sourceText)) {
        return keyword;
      }
      continue;
    }

    const haystack = keyword.caseSensitive ? originalCaseText : lowerCaseText;
    const pattern = keyword.normalizedPattern;

    if (!pattern) {
      continue;
    }

    if (keyword.mode === KEYWORD_MATCH_MODE.WHOLE_WORD) {
      let wordBoundaries;

      if (keyword.caseSensitive) {
        originalCaseWordBoundaries ??= collectWordBoundaries(
          originalCaseText,
        );
        wordBoundaries = originalCaseWordBoundaries;
      } else {
        lowerCaseWordBoundaries ??= collectWordBoundaries(
          lowerCaseText,
        );
        wordBoundaries = lowerCaseWordBoundaries;
      }

      if (containsWholeWord(haystack, pattern, wordBoundaries)) {
        return keyword;
      }
      continue;
    }

    if (haystack.includes(pattern)) {
      return keyword;
    }
  }

  return null;
}

function collectWordBoundaries(text) {
  if (!WORD_SEGMENTER) {
    return null;
  }

  const boundaries = new Set();

  for (const segment of WORD_SEGMENTER.segment(text)) {
    boundaries.add(segment.index);
    boundaries.add(segment.index + segment.segment.length);
  }

  return boundaries;
}

function containsWholeWord(text, pattern, wordBoundaries) {
  if (wordBoundaries) {
    let matchIndex = text.indexOf(pattern);

    while (matchIndex !== -1) {
      if (
        wordBoundaries.has(matchIndex) &&
        wordBoundaries.has(matchIndex + pattern.length)
      ) {
        return true;
      }
      matchIndex = text.indexOf(pattern, matchIndex + 1);
    }

    return false;
  }

  const firstCharacter = pattern[0];
  const lastCharacter = pattern[pattern.length - 1];

  if (
    !WORD_CHARACTER_PATTERN.test(firstCharacter) &&
    !WORD_CHARACTER_PATTERN.test(lastCharacter)
  ) {
    return text.includes(pattern);
  }

  let matchIndex = text.indexOf(pattern);

  while (matchIndex !== -1) {
    const beforeCharacter = matchIndex > 0 ? text[matchIndex - 1] : "";
    const afterCharacter =
      matchIndex + pattern.length < text.length
        ? text[matchIndex + pattern.length]
        : "";
    const beforeIsWordCharacter =
      beforeCharacter !== "" && WORD_CHARACTER_PATTERN.test(beforeCharacter);
    const afterIsWordCharacter =
      afterCharacter !== "" && WORD_CHARACTER_PATTERN.test(afterCharacter);

    if (!beforeIsWordCharacter && !afterIsWordCharacter) {
      return true;
    }

    matchIndex = text.indexOf(pattern, matchIndex + 1);
  }

  return false;
}
