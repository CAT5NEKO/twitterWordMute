import test from "node:test";
import assert from "node:assert/strict";
import {
  LEGACY_POST_TEXT_SELECTOR,
  collectPostRoots,
} from "../src/content/post-selectors.js";
import {
  extractAltText,
  extractAuthorText,
  extractOwnPostText,
  extractQuotedPostText,
} from "../src/content/extract-post-text.js";
import { installDomEnvironment } from "../support/install-dom-environment.js";

test("旧Xの投稿から本文と引用本文を分離する", () => {
  const window = installDomEnvironment(`
    <article data-testid="tweet">
      <div data-testid="User-Name">Alice @alice</div>
      <div data-testid="tweetText">Hello <span>world</span></div>
      <div data-testid="quoteTweet">
        <article data-testid="tweet">
          <div data-testid="tweetText">Quoted keyword</div>
        </article>
      </div>
    </article>
  `);

  const postRoots = collectPostRoots(window.document);

  assert.equal(postRoots.length, 1);
  assert.equal(extractOwnPostText(postRoots[0]), "Hello world");
  assert.equal(
    extractQuotedPostText(postRoots[0]),
    "Quoted keyword",
  );
  assert.match(extractAuthorText(postRoots[0]), /Alice/);
});

test("新Xの投稿から本文と引用本文を分離する", () => {
  const window = installDomEnvironment(`
    <div role="article" data-href="/alice/status/1">
      <article>
        <div id="post-author">
          <a href="/alice"><div dir="auto">Alice</div></a>
          <span>@alice</span>
        </div>
        <div dir="auto" lang="en" class="whitespace-pre-wrap">Own text</div>
        <div data-slot="embedded-tweet-frame">
          <article>
            <div id="author-2">
              <a href="/bob"><div dir="auto">Bob</div></a>
            </div>
            <div dir="auto" lang="en" class="line-clamp-5">Quoted text</div>
          </article>
        </div>
      </article>
    </div>
  `);

  const postRoots = collectPostRoots(window.document);

  assert.equal(postRoots.length, 1);
  assert.equal(extractOwnPostText(postRoots[0]), "Own text");
  assert.equal(
    extractQuotedPostText(postRoots[0]),
    "Quoted text",
  );
  assert.match(extractAuthorText(postRoots[0]), /Alice/);
});

test("新Xの単独投稿をルートとして検出する", () => {
  const window = installDomEnvironment(`
    <article>
      <a href="/alice/status/1">time</a>
      <div dir="auto" lang="en">Focal text</div>
    </article>
  `);

  const postRoots = collectPostRoots(window.document);

  assert.equal(postRoots.length, 1);
  assert.equal(extractOwnPostText(postRoots[0]), "Focal text");
});

test("画像の代替テキストを抽出しアバターを除外する", () => {
  const window = installDomEnvironment(`
    <article data-testid="tweet">
      <div data-testid="Tweet-User-Avatar">
        <img alt="@alice">
      </div>
      <div data-testid="tweetText">Body</div>
      <img alt="Alt keyword">
    </article>
  `);

  const post = window.document.querySelector(
    LEGACY_POST_TEXT_SELECTOR,
  ).closest("article");

  assert.equal(extractAltText(post), "Alt keyword");
});
