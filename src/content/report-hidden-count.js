let pendingReportTimeout = null;
let lastReportedCount = -1;

export function reportHiddenCount(count) {
  if (count === lastReportedCount) {
    return;
  }

  lastReportedCount = count;

  if (pendingReportTimeout !== null) {
    clearTimeout(pendingReportTimeout);
  }

  pendingReportTimeout = setTimeout(() => {
    pendingReportTimeout = null;

    if (typeof browser === "undefined" || !browser.runtime?.sendMessage) {
      return;
    }

    const sendResult = browser.runtime.sendMessage({
      type: "xke:hidden-count",
      count,
    });

    if (sendResult?.catch) {
      sendResult.catch(() => undefined);
    }
  }, 100);
}
