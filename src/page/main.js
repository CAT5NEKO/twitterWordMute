import { compileKeywordMatcher } from "../shared/compile-keyword-matcher.js";
import { filterTimelineResponse } from "../network/filter-timeline-response.js";

const CONTENT_MESSAGE_SOURCE = "xke-content";
const PAGE_MESSAGE_SOURCE = "xke-page";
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
const REQUEST_URL_KEY = Symbol("xkeRequestUrl");
const FILTERED_SOURCE_KEY = Symbol("xkeFilteredSource");
const FILTERED_TEXT_KEY = Symbol("xkeFilteredText");
const isIsolatedWorld =
  typeof browser !== "undefined" &&
  Boolean(browser.runtime?.id);

if (!isIsolatedWorld && !window.__xkeNetworkFilterInstalled) {
  installNetworkFilter();
}

function installNetworkFilter() {
  const status = {
    installed: true,
    enabled: false,
    seenOperations: new Set(),
    fetchRequests: 0,
    xhrRequests: 0,
    lastOperationName: "",
    lastRemovedCount: 0,
    lastError: "",
  };

  const state = {
    status,
    enabled: false,
    matcher: compileKeywordMatcher([]),
    options: {
      matchQuotedPost: true,
      matchAuthorName: false,
      matchAltText: false,
    },
  };

  window.__xkeNetworkFilterInstalled = true;
  window.__xkeNetworkFilterStatus = status;

  window.addEventListener("message", (event) => {
    if (event.source !== window) {
      return;
    }

    const message = event.data;

    if (
      !message ||
      message.source !== CONTENT_MESSAGE_SOURCE ||
      message.type !== "settings"
    ) {
      return;
    }

    applySettings(state, message.settings);
  });

  window.postMessage(
    {
      source: PAGE_MESSAGE_SOURCE,
      type: "request-settings",
    },
    "*",
  );

  installFetchHook(state);
  installXhrHook(state);
}

function applySettings(state, settings) {
  state.enabled =
    settings?.enabled === true &&
    settings?.options?.enableNetworkFilter === true;
  state.options = settings?.options ?? state.options;
  state.matcher = compileKeywordMatcher(
    settings?.keywords ?? [],
  );
  state.status.enabled = state.enabled;
  state.status.lastError = "";
}

function installFetchHook(state) {
  const originalFetch = window.fetch;

  window.fetch = async function (...args) {
    const response = await originalFetch.apply(this, args);
    const operationName = extractOperationName(
      getRequestUrl(args[0]),
    );

    if (
      !isTargetOperation(operationName) ||
      !state.enabled ||
      !state.matcher.hasKeywords
    ) {
      return response;
    }

    recordOperation(state, operationName);
    state.status.fetchRequests += 1;

    try {
      const responseJson = await response.clone().json();
      const removedCount = filterTimelineResponse(
        responseJson,
        state.matcher,
        state.options,
      );

      state.status.lastRemovedCount = removedCount;

      if (removedCount === 0) {
        return response;
      }

      return new Response(JSON.stringify(responseJson), {
        status: response.status,
        statusText: response.statusText,
        headers: {
          "content-type": "application/json",
        },
      });
    } catch (error) {
      state.status.lastError = String(error);
      return response;
    }
  };
}

function installXhrHook(state) {
  const originalOpen = XMLHttpRequest.prototype.open;

  XMLHttpRequest.prototype.open = function (
    method,
    url,
    ...rest
  ) {
    this[REQUEST_URL_KEY] = getRequestUrl(url);

    const operationName = extractOperationName(
      this[REQUEST_URL_KEY],
    );

    if (isTargetOperation(operationName)) {
      recordOperation(state, operationName);
      state.status.xhrRequests += 1;
    }

    return originalOpen.call(this, method, url, ...rest);
  };

  const responseTextDescriptor = Object.getOwnPropertyDescriptor(
    XMLHttpRequest.prototype,
    "responseText",
  );

  Object.defineProperty(XMLHttpRequest.prototype, "responseText", {
    configurable: true,
    enumerable: responseTextDescriptor.enumerable,
    get() {
      const originalText =
        responseTextDescriptor.get.call(this);
      return getFilteredXhrText(this, originalText, state);
    },
  });

  const responseDescriptor = Object.getOwnPropertyDescriptor(
    XMLHttpRequest.prototype,
    "response",
  );

  Object.defineProperty(XMLHttpRequest.prototype, "response", {
    configurable: true,
    enumerable: responseDescriptor.enumerable,
    get() {
      const originalResponse =
        responseDescriptor.get.call(this);
      const operationName = extractOperationName(
        this[REQUEST_URL_KEY],
      );

      if (
        !isTargetOperation(operationName) ||
        !state.enabled ||
        !state.matcher.hasKeywords ||
        this.readyState !== 4
      ) {
        return originalResponse;
      }

      if (
        this.responseType === "json" &&
        originalResponse
      ) {
        return filterResponseObject(
          originalResponse,
          state,
        );
      }

      if (
        this.responseType === "" ||
        this.responseType === "text"
      ) {
        return getFilteredXhrText(
          this,
          String(originalResponse ?? ""),
          state,
        );
      }

      return originalResponse;
    },
  });
}

function getFilteredXhrText(xhr, originalText, state) {
  const operationName = extractOperationName(
    xhr[REQUEST_URL_KEY],
  );

  if (
    !isTargetOperation(operationName) ||
    !state.enabled ||
    !state.matcher.hasKeywords ||
    xhr.readyState !== 4
  ) {
    return originalText;
  }

  if (xhr[FILTERED_SOURCE_KEY] === originalText) {
    return xhr[FILTERED_TEXT_KEY];
  }

  try {
    const responseJson = JSON.parse(originalText);
    const removedCount = filterTimelineResponse(
      responseJson,
      state.matcher,
      state.options,
    );

    if (removedCount === 0) {
      xhr[FILTERED_SOURCE_KEY] = originalText;
      xhr[FILTERED_TEXT_KEY] = originalText;
      return originalText;
    }

    const filteredText = JSON.stringify(responseJson);
    xhr[FILTERED_SOURCE_KEY] = originalText;
    xhr[FILTERED_TEXT_KEY] = filteredText;
    state.status.lastRemovedCount = removedCount;
    return filteredText;
  } catch (error) {
    state.status.lastError = String(error);
    return originalText;
  }
}

function filterResponseObject(responseJson, state) {
  try {
    const removedCount = filterTimelineResponse(
      responseJson,
      state.matcher,
      state.options,
    );
    state.status.lastRemovedCount = removedCount;
    return responseJson;
  } catch (error) {
    state.status.lastError = String(error);
    return responseJson;
  }
}

function recordOperation(state, operationName) {
  state.status.seenOperations.add(operationName);
  state.status.lastOperationName = operationName;
}

function getRequestUrl(input) {
  try {
    if (input instanceof Request) {
      return input.url;
    }
    return new URL(String(input), location.href).href;
  } catch {
    return String(input);
  }
}

function extractOperationName(url) {
  try {
    const pathname = new URL(url, location.href).pathname;
    const pathSegments = pathname.split("/").filter(Boolean);
    const graphqlIndex = pathSegments.indexOf("graphql");

    if (graphqlIndex === -1) {
      return "";
    }

    return pathSegments[graphqlIndex + 2] ?? "";
  } catch {
    return "";
  }
}

function isTargetOperation(operationName) {
  return TARGET_OPERATIONS.has(operationName);
}
