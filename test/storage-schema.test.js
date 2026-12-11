import test from "node:test";
import assert from "node:assert/strict";
import {
  KEYWORD_MATCH_MODE,
  createDefaultSettings,
  createKeywordEntry,
  normalizeStoredSettings,
} from "../src/shared/storage-schema.js";

test("未保存の設定は既定値になる", () => {
  const settings = normalizeStoredSettings(undefined);

  assert.deepEqual(settings, createDefaultSettings());
});

test("不正なキーワードは除外する", () => {
  const settings = normalizeStoredSettings({
    keywords: [null, {}, { pattern: "   " }, { pattern: "ok" }],
  });

  assert.equal(settings.keywords.length, 1);
  assert.equal(settings.keywords[0].pattern, "ok");
});

test("同じ条件のキーワードは重複排除する", () => {
  const keyword = createKeywordEntry(
    "duplicate",
    KEYWORD_MATCH_MODE.SUBSTRING,
    false,
  );

  const settings = normalizeStoredSettings({
    keywords: [keyword, { ...keyword }, { ...keyword, caseSensitive: true }],
  });

  assert.equal(settings.keywords.length, 2);
});

test("既定の対象設定は引用を含み作者名を含まない", () => {
  const settings = normalizeStoredSettings({});

  assert.equal(settings.options.matchQuotedPost, true);
  assert.equal(settings.options.matchAuthorName, false);
  assert.equal(settings.options.matchAltText, false);
});
