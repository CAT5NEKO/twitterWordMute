import { compileKeywordMatcher } from "../shared/compile-keyword-matcher.js";
import { normalizeStoredSettings } from "../shared/storage-schema.js";
import {
  readStoredSettings,
  subscribeToStoredSettings,
} from "../shared/storage-access.js";
import { createHiddenPostRegistry } from "./create-hidden-post-registry.js";
import { evaluatePostElement } from "./evaluate-post-element.js";
import { observeTimelineMutations } from "./observe-timeline-mutations.js";
import { collectPostRoots } from "./post-selectors.js";
import { reportHiddenCount } from "./report-hidden-count.js";
import { createSettingsBridge } from "./settings-bridge.js";
import { watchApplicationNavigation } from "./watch-application-navigation.js";

const RE_EVALUATION_DELAY_MILLISECONDS = 0;

function scheduleNextFrame(callback) {
  if (typeof requestAnimationFrame === "function") {
    return requestAnimationFrame(callback);
  }
  return setTimeout(callback, RE_EVALUATION_DELAY_MILLISECONDS);
}

function cancelScheduledFrame(handle) {
  if (typeof cancelAnimationFrame === "function") {
    cancelAnimationFrame(handle);
    return;
  }
  clearTimeout(handle);
}

export function createPostFilterController() {
  const hiddenPostRegistry = createHiddenPostRegistry();
  const settingsBridge = createSettingsBridge();

  let settings = null;
  let matcher = compileKeywordMatcher([]);
  let textSignatures = new WeakMap();
  let pendingPostRoots = new Set();
  let scheduledFrameHandle = null;
  let stopObservingTimeline = null;
  let stopWatchingNavigation = null;
  let stopWatchingSettings = null;

  async function start() {
    settings = await readStoredSettings();
    matcher = compileKeywordMatcher(settings.keywords);
    settingsBridge.publishSettings(settings);

    stopWatchingSettings = subscribeToStoredSettings(
      applySettings,
    );
    stopWatchingNavigation = watchApplicationNavigation(
      handleNavigation,
    );
    stopObservingTimeline = observeTimelineMutations({
      onAddedPostRoots: handleAddedPostRoots,
      onPostTextChanged: handlePostTextChanged,
    });

    evaluateAllPostElements();
  }

  function applySettings(nextSettings) {
    settings = normalizeStoredSettings(nextSettings);
    matcher = compileKeywordMatcher(settings.keywords);
    settingsBridge.publishSettings(settings);

    cancelPendingReevaluation();
    hiddenPostRegistry.revealAll();
    textSignatures = new WeakMap();

    if (!settings.enabled) {
      reportHiddenCount(0);
      return;
    }

    evaluateAllPostElements();
  }

  function handleNavigation() {
    textSignatures = new WeakMap();

    if (!settings?.enabled) {
      return;
    }

    evaluateAllPostElements();
  }

  function handleAddedPostRoots(postRoots) {
    if (!settings?.enabled) {
      return;
    }

    for (const postRoot of postRoots) {
      evaluatePostElementIfNeeded(postRoot, true);
    }

    reportCurrentHiddenCount();
  }

  function handlePostTextChanged(postRoots) {
    if (!settings?.enabled) {
      return;
    }

    for (const postRoot of postRoots) {
      pendingPostRoots.add(postRoot);
    }

    schedulePendingReevaluation();
  }

  function schedulePendingReevaluation() {
    if (scheduledFrameHandle !== null) {
      return;
    }

    scheduledFrameHandle = scheduleNextFrame(() => {
      scheduledFrameHandle = null;

      const postRootsToEvaluate = [...pendingPostRoots];
      pendingPostRoots.clear();

      for (const postRoot of postRootsToEvaluate) {
        evaluatePostElementIfNeeded(postRoot, false);
      }

      reportCurrentHiddenCount();
    });
  }

  function cancelPendingReevaluation() {
    pendingPostRoots.clear();

    if (scheduledFrameHandle === null) {
      return;
    }

    cancelScheduledFrame(scheduledFrameHandle);
    scheduledFrameHandle = null;
  }

  function evaluateAllPostElements() {
    for (const postRoot of collectPostRoots(document)) {
      evaluatePostElementIfNeeded(postRoot, true);
    }

    reportCurrentHiddenCount();
  }

  function evaluatePostElementIfNeeded(postRoot, forceEvaluation) {
    if (!settings?.enabled) {
      return;
    }

    const evaluation = evaluatePostElement(
      postRoot,
      settings,
      matcher,
    );

    if (
      !forceEvaluation &&
      textSignatures.get(postRoot) === evaluation.textSignature
    ) {
      return;
    }

    textSignatures.set(postRoot, evaluation.textSignature);

    hiddenPostRegistry.apply(
      postRoot,
      evaluation.hideTarget,
      Boolean(evaluation.matchedKeyword),
    );
  }

  function reportCurrentHiddenCount() {
    reportHiddenCount(hiddenPostRegistry.getHiddenCount());
  }

  function rescan() {
    cancelPendingReevaluation();
    textSignatures = new WeakMap();

    if (!settings?.enabled) {
      reportHiddenCount(0);
      return;
    }

    evaluateAllPostElements();
  }

  function getHiddenCount() {
    return hiddenPostRegistry.getHiddenCount();
  }

  function stop() {
    stopObservingTimeline?.();
    stopWatchingNavigation?.();
    stopWatchingSettings?.();
    cancelPendingReevaluation();
    hiddenPostRegistry.revealAll();
  }

  return {
    getHiddenCount,
    rescan,
    start,
    stop,
  };
}
