export const STORAGE_KEY = "xKeywordEraserSettings";
export const SETTINGS_SCHEMA_VERSION = 1;
export const MAXIMUM_KEYWORD_LENGTH = 200;

export const KEYWORD_MATCH_MODE = Object.freeze({
  SUBSTRING: "substring",
  WHOLE_WORD: "whole-word",
  REGULAR_EXPRESSION: "regular-expression",
});

export const DEFAULT_SETTINGS_OPTIONS = Object.freeze({
  matchQuotedPost: true,
  matchAuthorName: false,
  matchAltText: false,
  enableNetworkFilter: true,
});

const ALLOWED_KEYWORD_MATCH_MODES = new Set(Object.values(KEYWORD_MATCH_MODE));

export function createDefaultSettings() {
  return {
    schemaVersion: SETTINGS_SCHEMA_VERSION,
    enabled: true,
    keywords: [],
    options: {
      ...DEFAULT_SETTINGS_OPTIONS,
    },
  };
}

export function createKeywordEntry(
  pattern,
  mode = KEYWORD_MATCH_MODE.SUBSTRING,
  caseSensitive = false,
) {
  return {
    id: createIdentifier(),
    pattern: normalizeKeywordPattern(pattern),
    mode: normalizeKeywordMatchMode(mode),
    caseSensitive: Boolean(caseSensitive),
  };
}

export function normalizeStoredSettings(rawSettings) {
  if (!rawSettings || typeof rawSettings !== "object") {
    return createDefaultSettings();
  }

  const seenKeywords = new Set();
  const normalizedKeywords = [];

  for (const rawKeyword of Array.isArray(rawSettings.keywords)
    ? rawSettings.keywords
    : []) {
    const keyword = normalizeKeywordEntry(rawKeyword);
    if (!keyword) {
      continue;
    }
    const keywordIdentity = `${keyword.mode}\u0000${keyword.caseSensitive}\u0000${keyword.pattern}`;
    if (seenKeywords.has(keywordIdentity)) {
      continue;
    }
    seenKeywords.add(keywordIdentity);
    normalizedKeywords.push(keyword);
  }

  return {
    schemaVersion: SETTINGS_SCHEMA_VERSION,
    enabled: rawSettings.enabled !== false,
    keywords: normalizedKeywords,
    options: {
      matchQuotedPost: rawSettings.options?.matchQuotedPost !== false,
      matchAuthorName: rawSettings.options?.matchAuthorName === true,
      matchAltText: rawSettings.options?.matchAltText === true,
      enableNetworkFilter:
        rawSettings.options?.enableNetworkFilter !== false,
    },
  };
}

export function normalizeKeywordPattern(pattern) {
  return String(pattern ?? "")
    .trim()
    .slice(0, MAXIMUM_KEYWORD_LENGTH);
}

export function normalizeKeywordMatchMode(mode) {
  return ALLOWED_KEYWORD_MATCH_MODES.has(mode)
    ? mode
    : KEYWORD_MATCH_MODE.SUBSTRING;
}

function normalizeKeywordEntry(rawKeyword) {
  if (!rawKeyword || typeof rawKeyword !== "object") {
    return null;
  }

  const pattern = normalizeKeywordPattern(rawKeyword.pattern);
  if (!pattern) {
    return null;
  }

  return {
    id:
      typeof rawKeyword.id === "string" && rawKeyword.id
        ? rawKeyword.id
        : createIdentifier(),
    pattern,
    mode: normalizeKeywordMatchMode(rawKeyword.mode),
    caseSensitive: rawKeyword.caseSensitive === true,
  };
}

function createIdentifier() {
  if (globalThis.crypto?.randomUUID) {
    return globalThis.crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}
