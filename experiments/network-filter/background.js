import { filterTimelineResponse } from "./response-filter.js";

const STORAGE_KEY = "networkSpikeKeyword";
const REQUEST_URL_PATTERNS = [
  "https://x.com/i/api/graphql/*",
  "https://api.x.com/graphql/*",
];
const TARGET_OPERATIONS = new Set([
  "HomeTimeline",
  "HomeLatestTimeline",
  "SearchTimeline",
  "Notifications",
  "NotificationsTimeline",
  "TweetDetail",
  "UserTweets",
  "UserTweetsAndReplies",
  "ListLatestTweetsTimeline",
]);

let activeKeyword = "";
let observedRequestCount = 0;
let targetRequestCount = 0;
let lastOperationName = "";
let lastRemovedCount = 0;
const seenOperationNames = new Set();

console.info("[network-spike] background loaded");
loadActiveKeyword();

browser.storage.onChanged.addListener((changes, areaName) => {
  if (areaName !== "local" || !changes[STORAGE_KEY]) {
    return;
  }
  activeKeyword = normalizeKeyword(changes[STORAGE_KEY].newValue);
  console.info("[network-spike] keyword changed", activeKeyword);
});

browser.runtime.onMessage.addListener(
  (message, _sender, sendResponse) => {
    if (message?.type !== "network-spike:get-status") {
      return;
    }

    sendResponse({
      loaded: true,
      keyword: activeKeyword,
      observedRequestCount,
      targetRequestCount,
      lastOperationName,
      lastRemovedCount,
    });
  },
);

browser.webRequest.onBeforeSendHeaders.addListener(
  removeAcceptEncodingHeader,
  {
    urls: REQUEST_URL_PATTERNS,
    types: ["xmlhttprequest"],
  },
  ["blocking", "requestHeaders"],
);

browser.webRequest.onBeforeRequest.addListener(
  createResponseFilter,
  {
    urls: REQUEST_URL_PATTERNS,
    types: ["xmlhttprequest"],
  },
  ["blocking"],
);

async function loadActiveKeyword() {
  const storedValues = await browser.storage.local.get(STORAGE_KEY);
  activeKeyword = normalizeKeyword(storedValues[STORAGE_KEY]);
}

function removeAcceptEncodingHeader(details) {
  const operationName = extractOperationName(details.url);

  if (!TARGET_OPERATIONS.has(operationName)) {
    return {};
  }

  const requestHeaders = (details.requestHeaders ?? []).filter(
    (header) => header.name.toLowerCase() !== "accept-encoding",
  );

  return { requestHeaders };
}

function createResponseFilter(details) {
  const operationName = extractOperationName(details.url);

  observedRequestCount += 1;
  lastOperationName = operationName;

  if (!seenOperationNames.has(operationName)) {
    seenOperationNames.add(operationName);
    console.info(
      "[network-spike] seen operation",
      operationName,
    );
  }

  if (!TARGET_OPERATIONS.has(operationName)) {
    return {};
  }

  targetRequestCount += 1;

  const filter = browser.webRequest.filterResponseData(
    details.requestId,
  );
  const chunks = [];

  filter.ondata = (event) => {
    chunks.push(new Uint8Array(event.data));
  };

  filter.onstop = () => {
    processResponseChunks(chunks, operationName, filter);
  };

  filter.onerror = () => {
    console.warn(
      "[network-spike] filter canceled",
      operationName,
      filter.error,
    );
  };

  return {};
}

function processResponseChunks(chunks, operationName, filter) {
  const originalBytes = concatenateChunks(chunks);

  if (!activeKeyword) {
    filter.write(originalBytes);
    filter.close();
    return;
  }

  try {
    const originalText = new TextDecoder().decode(originalBytes);
    const responseJson = JSON.parse(originalText);
    const removedCount = filterTimelineResponse(
      responseJson,
      activeKeyword,
    );

    lastRemovedCount = removedCount;

    console.info(
      `[network-spike] ${operationName} removed ${removedCount}`,
    );

    if (removedCount === 0) {
      filter.write(originalBytes);
      filter.close();
      return;
    }

    const filteredText = JSON.stringify(responseJson);
    filter.write(new TextEncoder().encode(filteredText));
    filter.close();
  } catch (error) {
    lastRemovedCount = -1;
    filter.write(originalBytes);
    filter.close();
    console.warn(
      `[network-spike] ${operationName} passed through`,
      error,
    );
  }
}

function concatenateChunks(chunks) {
  const totalLength = chunks.reduce(
    (sum, chunk) => sum + chunk.byteLength,
    0,
  );
  const combinedBytes = new Uint8Array(totalLength);
  let offset = 0;

  for (const chunk of chunks) {
    combinedBytes.set(chunk, offset);
    offset += chunk.byteLength;
  }

  return combinedBytes;
}

function extractOperationName(url) {
  try {
    const pathname = new URL(url).pathname;
    const pathSegments = pathname.split("/").filter(Boolean);
    return pathSegments.at(-1) ?? "";
  } catch {
    return "";
  }
}

function normalizeKeyword(value) {
  return String(value ?? "").trim();
}
