import { createKeywordEntry } from "../shared/storage-schema.js";
import {
  readStoredSettings,
  writeStoredSettings,
} from "../shared/storage-access.js";

const CONTEXT_MENU_ID = "x-keyword-eraser-add-selection";
const BADGE_BACKGROUND_COLOR = "#536471";
const PAGE_HOOK_SCRIPT_ID = "xke-page-hook";
const PAGE_HOOK_MATCHES = [
  "https://x.com/*",
  "https://www.x.com/*",
  "https://twitter.com/*",
  "https://www.twitter.com/*",
];

browser.runtime.onInstalled.addListener(() => {
  initializeExtension().catch((error) => {
    console.error("X Keyword Eraser initialization failed", error);
  });
});

browser.runtime.onStartup.addListener(() => {
  initializeExtension().catch((error) => {
    console.error("X Keyword Eraser startup failed", error);
  });
});

browser.contextMenus.onClicked.addListener((contextMenuInfo) => {
  handleContextMenuClick(contextMenuInfo).catch((error) => {
    console.error("X Keyword Eraser context menu failed", error);
  });
});

browser.runtime.onMessage.addListener((message, sender) => {
  if (message?.type !== "xke:hidden-count") {
    return;
  }

  const tabId = sender.tab?.id;
  if (typeof tabId !== "number") {
    return;
  }

  Promise.resolve(
    browser.action.setBadgeText({
      tabId,
      text: message.count > 0 ? String(message.count) : "",
    }),
  ).catch(() => undefined);
});

async function initializeExtension() {
  await initializeStoredSettings();
  await registerContextMenu();
  await registerPageHookContentScript();
  await browser.action.setBadgeBackgroundColor({
    color: BADGE_BACKGROUND_COLOR,
  });
}

async function registerPageHookContentScript() {
  if (!browser.scripting?.registerContentScripts) {
    return;
  }

  try {
    await browser.scripting.unregisterContentScripts({
      ids: [PAGE_HOOK_SCRIPT_ID],
    });
  } catch (error) {
    console.debug("X Keyword Eraser page hook unregister skipped", error);
  }

  await browser.scripting.registerContentScripts([
    {
      id: PAGE_HOOK_SCRIPT_ID,
      matches: PAGE_HOOK_MATCHES,
      js: ["page-hook.js"],
      runAt: "document_start",
      allFrames: false,
      world: "MAIN",
    },
  ]);
}

async function initializeStoredSettings() {
  const settings = await readStoredSettings();
  await writeStoredSettings(settings);
}

async function registerContextMenu() {
  await browser.contextMenus.removeAll();
  await browser.contextMenus.create({
    id: CONTEXT_MENU_ID,
    title: "選択したテキストをミュート語に追加",
    contexts: ["selection"],
    documentUrlPatterns: [
      "https://x.com/*",
      "https://www.x.com/*",
      "https://twitter.com/*",
      "https://www.twitter.com/*",
    ],
  });
}

async function handleContextMenuClick(contextMenuInfo) {
  if (contextMenuInfo.menuItemId !== CONTEXT_MENU_ID) {
    return;
  }

  const selectedText = String(
    contextMenuInfo.selectionText ?? "",
  ).trim();

  if (!selectedText) {
    return;
  }

  const settings = await readStoredSettings();
  const isAlreadyRegistered = settings.keywords.some(
    (keyword) => keyword.pattern === selectedText,
  );

  if (isAlreadyRegistered) {
    return;
  }

  settings.keywords.push(createKeywordEntry(selectedText));
  await writeStoredSettings(settings);
}
