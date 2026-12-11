import test from "node:test";
import assert from "node:assert/strict";
import { resolveHideTargetForPost } from "../src/content/resolve-hide-target.js";
import { installDomEnvironment } from "../support/install-dom-environment.js";

test("旧Xの投稿はタイムラインセルを非表示にする", () => {
  const window = installDomEnvironment(`
    <div data-testid="cellInnerDiv">
      <article data-testid="tweet">
        <div data-testid="tweetText">Body</div>
      </article>
    </div>
  `);

  const post = window.document.querySelector(
    'article[data-testid="tweet"]',
  );
  const hideTarget = resolveHideTargetForPost(post);

  assert.equal(
    hideTarget.getAttribute("data-testid"),
    "cellInnerDiv",
  );
});

test("旧Xの通知はタイムラインセルを優先する", () => {
  const window = installDomEnvironment(`
    <div data-testid="cellInnerDiv">
      <div data-testid="notification">
        <article data-testid="tweet">
          <div data-testid="tweetText">Body</div>
        </article>
      </div>
    </div>
  `);

  const post = window.document.querySelector(
    'article[data-testid="tweet"]',
  );
  const hideTarget = resolveHideTargetForPost(post);

  assert.equal(
    hideTarget.getAttribute("data-testid"),
    "cellInnerDiv",
  );
});

test("新Xの投稿は投稿ラッパーを非表示にする", () => {
  const window = installDomEnvironment(`
    <ul>
      <li>
        <div role="article" data-href="/alice/status/1">
          <article>
            <div dir="auto" lang="en">Body</div>
          </article>
        </div>
      </li>
    </ul>
  `);

  const wrapper = window.document.querySelector(
    'div[role="article"][data-href]',
  );
  const hideTarget = resolveHideTargetForPost(wrapper);

  assert.equal(hideTarget, wrapper);
});

test("新Xの単独投稿はarticleを非表示にする", () => {
  const window = installDomEnvironment(`
    <article>
      <a href="/alice/status/1">time</a>
      <div dir="auto" lang="en">Body</div>
    </article>
  `);

  const article = window.document.querySelector("article");
  const hideTarget = resolveHideTargetForPost(article);

  assert.equal(hideTarget, article);
});

test("新Xの通知行はリスト項目を非表示にする", () => {
  const window = installDomEnvironment(`
    <ul>
      <li>
        <article>
          <a href="/alice">Alice</a>
          <div dir="auto" lang="en">Notification body</div>
        </article>
      </li>
    </ul>
  `);

  const article = window.document.querySelector("article");
  const hideTarget = resolveHideTargetForPost(article);

  assert.equal(hideTarget.tagName, "LI");
});
