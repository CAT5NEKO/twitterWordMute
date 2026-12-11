const CONTENT_SCRIPT_ID = "xke-page-hook-main";
const TARGET_MATCHES = [
  "https://x.com/*",
  "https://www.x.com/*",
  "https://twitter.com/*",
  "https://www.twitter.com/*",
];

registerMainWorldHook().catch((error) => {
  console.error(
    "[page-hook-bg] registration failed",
    error,
  );
});

async function registerMainWorldHook() {
  try {
    await browser.scripting.unregisterContentScripts({
      ids: [CONTENT_SCRIPT_ID],
    });
  } catch (error) {
    console.debug("[page-hook-bg] unregister skipped", error);
  }

  await browser.scripting.registerContentScripts([
    {
      id: CONTENT_SCRIPT_ID,
      matches: TARGET_MATCHES,
      js: ["page-hook.js"],
      runAt: "document_start",
      allFrames: false,
      world: "MAIN",
    },
  ]);

  console.info("[page-hook-bg] registered MAIN world hook");
}
