const CONTENT_MESSAGE_SOURCE = "xke-content";
const PAGE_MESSAGE_SOURCE = "xke-page";

export function createSettingsBridge() {
  let latestSettings = null;

  function publishSettings(settings) {
    latestSettings = settings;

    window.postMessage(
      {
        source: CONTENT_MESSAGE_SOURCE,
        type: "settings",
        settings,
      },
      "*",
    );
  }

  function handleWindowMessage(event) {
    if (event.source !== window) {
      return;
    }

    const message = event.data;

    if (!message || message.source !== PAGE_MESSAGE_SOURCE) {
      return;
    }

    if (message.type !== "request-settings") {
      return;
    }

    if (latestSettings) {
      publishSettings(latestSettings);
    }
  }

  window.addEventListener("message", handleWindowMessage);

  return {
    publishSettings,
  };
}
