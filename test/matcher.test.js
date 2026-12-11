import test from "node:test";
import assert from "node:assert/strict";
import { compileKeywordMatcher } from "../src/shared/compile-keyword-matcher.js";
import { findMatchingKeyword } from "../src/shared/find-matching-keyword.js";
import { KEYWORD_MATCH_MODE } from "../src/shared/storage-schema.js";

function createKeyword(
  pattern,
  mode = KEYWORD_MATCH_MODE.SUBSTRING,
  caseSensitive = false,
) {
  return {
    pattern,
    mode,
    caseSensitive,
  };
}

test("部分一致は大文字小文字と全角半角を無視する", () => {
  const matcher = compileKeywordMatcher([
    createKeyword("ＣＡＴ"),
  ]);

  const matchedKeyword = findMatchingKeyword(
    "a cat appears",
    matcher,
  );

  assert.equal(matchedKeyword.pattern, "ＣＡＴ");
});

test("単語単位は英語の部分一致を除外する", () => {
  const matcher = compileKeywordMatcher([
    createKeyword("cat", KEYWORD_MATCH_MODE.WHOLE_WORD),
  ]);

  assert.equal(
    findMatchingKeyword("category", matcher),
    null,
  );
  assert.equal(
    findMatchingKeyword("a cat appears", matcher).pattern,
    "cat",
  );
});

test("単語単位は日本語の連続文字を区別する", () => {
  const matcher = compileKeywordMatcher([
    createKeyword("猫", KEYWORD_MATCH_MODE.WHOLE_WORD),
  ]);

  assert.equal(findMatchingKeyword("猫背", matcher), null);
  assert.equal(findMatchingKeyword("猫がいる", matcher).pattern, "猫");
});

test("正規表現で一致する", () => {
  const matcher = compileKeywordMatcher([
    createKeyword(
      "neko|cat",
      KEYWORD_MATCH_MODE.REGULAR_EXPRESSION,
    ),
  ]);

  assert.equal(
    findMatchingKeyword("I like cats", matcher).pattern,
    "neko|cat",
  );
});

test("無効な正規表現は無視される", () => {
  const matcher = compileKeywordMatcher([
    createKeyword(
      "[",
      KEYWORD_MATCH_MODE.REGULAR_EXPRESSION,
    ),
  ]);

  assert.equal(matcher.hasKeywords, false);
  assert.equal(findMatchingKeyword("[", matcher), null);
});

test("ゼロ幅文字を除去して一致する", () => {
  const matcher = compileKeywordMatcher([
    createKeyword("abc"),
  ]);

  assert.equal(
    findMatchingKeyword("a\u200Bb\u200Bc", matcher).pattern,
    "abc",
  );
});

test("NFKCで半角カナを正規化する", () => {
  const matcher = compileKeywordMatcher([
    createKeyword("ｶﾀｶﾅ"),
  ]);

  assert.equal(
    findMatchingKeyword("カタカナ", matcher).pattern,
    "ｶﾀｶﾅ",
  );
});

test("大文字小文字を区別する", () => {
  const matcher = compileKeywordMatcher([
    createKeyword("Cat", KEYWORD_MATCH_MODE.SUBSTRING, true),
  ]);

  assert.equal(findMatchingKeyword("cat", matcher), null);
  assert.equal(findMatchingKeyword("Cat", matcher).pattern, "Cat");
});
