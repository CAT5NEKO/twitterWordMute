(() => {
  if (window.__xkePageHookStatus) {
    console.info("[page-hook] already installed");
    return;
  }

  const KEYWORD_STORAGE_KEY = "xkeSpikeKeyword";
  const isIsolatedWorld =
    typeof browser !== "undefined" &&
    Boolean(browser.runtime?.id);
  const worldName = isIsolatedWorld ? "ISOLATED" : "MAIN";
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
  const seenOperations = new Set();
  const status = {
    installed: true,
    world: worldName,
    keyword: getKeyword(),
    seenOperations,
    fetchRequests: 0,
    xhrRequests: 0,
    lastOperationName: "",
    lastRemovedCount: 0,
    lastError: "",
  };

  const badge = createBadge();

  window.__xkePageHookStatus = status;
  updateWorldMarker();
  mountBadge();

  installFetchHook();
  installXhrHook();
  console.info("[page-hook] installed");

  function createBadge() {
    const element = document.createElement("div");
    element.id = `xke-page-hook-badge-${worldName.toLowerCase()}`;
    element.textContent = `XKE ${worldName}`;
    element.style.cssText =
      "position:fixed;z-index:2147483647;right:8px;bottom:8px;" +
      "background:#1d9bf0;color:#fff;font:12px system-ui,sans-serif;" +
      "padding:4px 8px;border-radius:999px;pointer-events:none;opacity:.9;";
    return element;
  }

  function updateWorldMarker() {
    const root = document.documentElement;

    if (!root) {
      setTimeout(updateWorldMarker, 50);
      return;
    }

    if (
      worldName === "MAIN" ||
      !root.getAttribute("data-xke-page-hook-world")
    ) {
      root.setAttribute(
        "data-xke-page-hook-world",
        worldName,
      );
    }

    root.setAttribute("data-xke-page-hook", "installed");
  }

  function mountBadge() {
    const root = document.documentElement;

    if (!root) {
      setTimeout(mountBadge, 50);
      return;
    }

    root.setAttribute("data-xke-page-hook", "installed");
    root.append(badge);
  }

  function updateBadge(message) {
    badge.textContent = `XKE ${worldName} ${message}`;
  }

  function installFetchHook() {
    const originalFetch = window.fetch;

    window.fetch = async function (...args) {
      const response = await originalFetch.apply(this, args);
      const requestUrl = getRequestUrl(args[0]);
      const operationName = extractOperationName(requestUrl);

      if (!isTargetOperation(operationName)) {
        return response;
      }

      status.fetchRequests += 1;
      status.lastOperationName = operationName;
      logSeenOperation(operationName);
      updateBadge(`XKE ${operationName}`);
      const keyword = getKeyword();

      if (!keyword) {
        return response;
      }

      try {
        const responseJson = await response.clone().json();
        const removedCount = filterTimelineResponse(
          responseJson,
          keyword,
        );

        status.lastRemovedCount = removedCount;
        updateBadge(
          `XKE ${operationName} removed ${removedCount}`,
        );

        if (removedCount === 0) {
          return response;
        }

        console.info(
          `[page-hook] fetch ${operationName} removed ${removedCount}`,
        );

        return new Response(JSON.stringify(responseJson), {
          status: response.status,
          statusText: response.statusText,
          headers: {
            "content-type": "application/json",
          },
        });
      } catch (error) {
        status.lastError = String(error);
        updateBadge(`XKE ${operationName} error`);
        console.warn(
          `[page-hook] fetch ${operationName} passed through`,
          error,
        );
        return response;
      }
    };
  }

  function installXhrHook() {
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
        status.xhrRequests += 1;
        status.lastOperationName = operationName;
        updateBadge(`XKE ${operationName}`);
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
        return getFilteredXhrText(this, originalText);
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
          this.readyState !== 4
        ) {
          return originalResponse;
        }

        logSeenOperation(operationName);
        const keyword = getKeyword();

        if (!keyword) {
          return originalResponse;
        }

        if (
          this.responseType === "json" &&
          originalResponse
        ) {
          return filterJsonObject(
            originalResponse,
            operationName,
          );
        }

        if (
          this.responseType === "" ||
          this.responseType === "text"
        ) {
          return getFilteredXhrText(
            this,
            String(originalResponse ?? ""),
          );
        }

        return originalResponse;
      },
    });
  }

  function getFilteredXhrText(xhr, originalText) {
    const operationName = extractOperationName(
      xhr[REQUEST_URL_KEY],
    );

    if (
      !isTargetOperation(operationName) ||
      xhr.readyState !== 4
    ) {
      return originalText;
    }

    logSeenOperation(operationName);

    if (!getKeyword()) {
      return originalText;
    }

    if (xhr[FILTERED_SOURCE_KEY] === originalText) {
      return xhr[FILTERED_TEXT_KEY];
    }

    try {
      const responseJson = JSON.parse(originalText);
      const removedCount = filterTimelineResponse(
        responseJson,
        getKeyword(),
      );

      if (removedCount === 0) {
        xhr[FILTERED_SOURCE_KEY] = originalText;
        xhr[FILTERED_TEXT_KEY] = originalText;
        return originalText;
      }

      const filteredText = JSON.stringify(responseJson);
      xhr[FILTERED_SOURCE_KEY] = originalText;
      xhr[FILTERED_TEXT_KEY] = filteredText;
      status.lastRemovedCount = removedCount;
      updateBadge(
        `XKE ${operationName} removed ${removedCount}`,
      );
      console.info(
        `[page-hook] xhr ${operationName} removed ${removedCount}`,
      );
      return filteredText;
    } catch (error) {
      status.lastError = String(error);
      updateBadge(`XKE ${operationName} error`);
      console.warn(
        `[page-hook] xhr ${operationName} passed through`,
        error,
      );
      return originalText;
    }
  }

  function filterJsonObject(responseJson, operationName) {
    try {
      const removedCount = filterTimelineResponse(
        responseJson,
        getKeyword(),
      );

      status.lastRemovedCount = removedCount;

      if (removedCount > 0) {
        console.info(
          `[page-hook] xhr ${operationName} removed ${removedCount}`,
        );
      }

      return responseJson;
    } catch (error) {
      status.lastError = String(error);
      console.warn(
        `[page-hook] xhr ${operationName} passed through`,
        error,
      );
      return responseJson;
    }
  }

  function filterTimelineResponse(responseJson, keyword) {
    const normalizedKeyword = normalizeText(keyword);

    if (!normalizedKeyword) {
      return 0;
    }

    const instructionArrays = findInstructionArrays(responseJson);
    let removedCount = 0;

    for (const instructions of instructionArrays) {
      for (const instruction of instructions) {
        if (Array.isArray(instruction.entries)) {
          const originalLength = instruction.entries.length;
          instruction.entries = instruction.entries.filter(
            (entry) => !entryMatchesKeyword(entry, normalizedKeyword),
          );
          removedCount +=
            originalLength - instruction.entries.length;
        }

        if (Array.isArray(instruction.moduleItems)) {
          const originalLength = instruction.moduleItems.length;
          instruction.moduleItems =
            instruction.moduleItems.filter(
              (moduleItem) =>
                !entryMatchesKeyword(
                  moduleItem,
                  normalizedKeyword,
                ),
            );
          removedCount +=
            originalLength - instruction.moduleItems.length;
        }
      }
    }

    return removedCount;
  }

  function findInstructionArrays(
    value,
    foundArrays = new Set(),
  ) {
    if (!value || typeof value !== "object") {
      return [...foundArrays];
    }

    if (Array.isArray(value)) {
      for (const item of value) {
        findInstructionArrays(item, foundArrays);
      }
      return [...foundArrays];
    }

    if (Array.isArray(value.instructions)) {
      foundArrays.add(value.instructions);
    }

    for (const childValue of Object.values(value)) {
      findInstructionArrays(childValue, foundArrays);
    }

    return [...foundArrays];
  }

  function entryMatchesKeyword(entry, normalizedKeyword) {
    return collectEntryTexts(entry).some((text) =>
      normalizeText(text).includes(normalizedKeyword),
    );
  }

  function collectEntryTexts(entry) {
    const texts = [];

    collectItemContentTexts(entry?.content?.itemContent, texts);
    collectItemContentTexts(entry?.item?.itemContent, texts);

    const moduleItems = entry?.content?.items;

    if (Array.isArray(moduleItems)) {
      for (const moduleItem of moduleItems) {
        collectItemContentTexts(
          moduleItem?.item?.itemContent ??
            moduleItem?.itemContent,
          texts,
        );
      }
    }

    return texts.filter(Boolean);
  }

  function collectItemContentTexts(itemContent, texts) {
    if (!itemContent || typeof itemContent !== "object") {
      return;
    }

    collectTweetResultTexts(
      itemContent?.tweet_results?.result,
      texts,
    );
    collectTweetResultTexts(
      itemContent?.tweet_result?.result,
      texts,
    );
    collectNotificationTexts(
      itemContent?.notification_results?.result,
      texts,
    );
  }

  function collectNotificationTexts(notification, texts) {
    if (!notification || typeof notification !== "object") {
      return;
    }

    if (notification.rich_message?.text) {
      texts.push(notification.rich_message.text);
    }

    if (notification.message?.text) {
      texts.push(notification.message.text);
    }

    const targetObjects = notification.template?.target_objects;

    if (Array.isArray(targetObjects)) {
      for (const targetObject of targetObjects) {
        collectTweetResultTexts(
          targetObject?.tweet_results?.result,
          texts,
        );
      }
    }
  }

  function collectTweetResultTexts(result, texts) {
    if (!result || typeof result !== "object") {
      return;
    }

    if (result.__typename === "TweetWithVisibilityResults") {
      collectTweetResultTexts(result.tweet, texts);
      return;
    }

    if (result.__typename === "TweetTombstone") {
      const tombstoneText = result.tombstone?.text?.text;
      if (tombstoneText) {
        texts.push(tombstoneText);
      }
      return;
    }

    const noteText =
      result.note_tweet?.note_tweet_results?.result?.text;
    const legacyText = result.legacy?.full_text;

    if (noteText) {
      texts.push(noteText);
    } else if (legacyText) {
      texts.push(legacyText);
    }

    collectTweetResultTexts(
      result.quoted_status_result?.result,
      texts,
    );
  }

  function normalizeText(text) {
    return String(text ?? "")
      .normalize("NFKC")
      .toLowerCase()
      .replace(/[\u200B-\u200D\u2060\uFEFF]/g, "")
      .replace(/\s+/g, " ")
      .trim();
  }

  function getKeyword() {
    try {
      return normalizeText(
        localStorage.getItem(KEYWORD_STORAGE_KEY) ?? "",
      );
    } catch {
      return "";
    }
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

  function logSeenOperation(operationName) {
    if (!operationName || seenOperations.has(operationName)) {
      return;
    }

    seenOperations.add(operationName);
    status.lastOperationName = operationName;
    status.keyword = getKeyword();
    updateBadge(`XKE ${operationName}`);
    console.info("[page-hook] seen operation", operationName);
  }
})();
