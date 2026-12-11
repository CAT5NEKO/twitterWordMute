import test from "node:test";
import assert from "node:assert/strict";
import { createPostFilterController } from "../src/content/create-post-filter-controller.js";
import {
  KEYWORD_MATCH_MODE,
  SETTINGS_SCHEMA_VERSION,
  STORAGE_KEY,
} from "../src/shared/storage-schema.js";
import { installDomEnvironment } from "../support/install-dom-environment.js";

function createSettings(enabled, pattern) {
  return {
    schemaVersion: SETTINGS_SCHEMA_VERSION,
    enabled,
    keywords: pattern
      ? [
          {
            id: "keyword-1",
            pattern,
            mode: KEYWORD_MATCH_MODE.SUBSTRING,
            caseSensitive: false,
          },
        ]
      : [],
    options: {
      matchQuotedPost: true,
      matchAuthorName: false,
      matchAltText: false,
    },
  };
}

function installBrowserMock(initialSettings) {
  const storageChangeListeners = new Set();

  globalThis.browser = {
    storage: {
      local: {
        get: async () => ({
          [STORAGE_KEY]: initialSettings,
        }),
      },
      onChanged: {
        addListener(listener) {
          storageChangeListeners.add(listener);
        },
        removeListener(listener) {
          storageChangeListeners.delete(listener);
        },
      },
    },
    runtime: {
      sendMessage: async () => undefined,
    },
  };

  return storageChangeListeners;
}

function notifyStorageChange(listeners, nextSettings) {
  for (const listener of listeners) {
    listener(
      {
        [STORAGE_KEY]: {
          newValue: nextSettings,
        },
      },
      "local",
    );
  }
}

test("後から追加された投稿と本文変更を再評価する", async () => {
  const window = installDomEnvironment(`
    <main role="main">
      <section id="timeline"></section>
    </main>
  `);

  globalThis.location = window.location;

  installBrowserMock(createSettings(true, "hidden"));
  const controller = createPostFilterController();

  await controller.start();

  const timelineCell = window.document.createElement("div");
  timelineCell.setAttribute("data-testid", "cellInnerDiv");
  timelineCell.innerHTML = `
    <article data-testid="tweet">
      <div data-testid="tweetText">safe text</div>
    </article>
  `;
  window.document.querySelector("#timeline").append(timelineCell);

  await new Promise((resolve) => setTimeout(resolve, 10));

  assert.equal(
    timelineCell.hasAttribute("data-xke-hidden"),
    false,
  );

  const postText = timelineCell.querySelector(
    '[data-testid="tweetText"]',
  );
  postText.textContent = "now hidden keyword";

  await new Promise((resolve) => setTimeout(resolve, 10));

  assert.equal(
    timelineCell.getAttribute("data-xke-hidden"),
    "1",
  );

  controller.stop();

  delete globalThis.browser;
  delete globalThis.location;
});

test("一致する投稿を非表示にし、設定変更で解除する", async () => {
  const window = installDomEnvironment(`
    <div data-testid="cellInnerDiv">
      <article data-testid="tweet">
        <div data-testid="tweetText">hidden keyword</div>
      </article>
    </div>
  `);

  globalThis.location = window.location;

  const listeners = installBrowserMock(
    createSettings(true, "hidden"),
  );
  const controller = createPostFilterController();

  await controller.start();

  const timelineCell = window.document.querySelector(
    '[data-testid="cellInnerDiv"]',
  );

  assert.equal(
    timelineCell.getAttribute("data-xke-hidden"),
    "1",
  );
  assert.equal(controller.getHiddenCount(), 1);

  notifyStorageChange(listeners, createSettings(false, "hidden"));

  assert.equal(
    timelineCell.hasAttribute("data-xke-hidden"),
    false,
  );
  assert.equal(controller.getHiddenCount(), 0);

  notifyStorageChange(listeners, createSettings(true, "hidden"));

  assert.equal(
    timelineCell.getAttribute("data-xke-hidden"),
    "1",
  );

  controller.stop();

  assert.equal(
    timelineCell.hasAttribute("data-xke-hidden"),
    false,
  );

  delete globalThis.browser;
  delete globalThis.location;
});
