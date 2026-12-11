import { createPostFilterController } from "./create-post-filter-controller.js";

const postFilterController = createPostFilterController();

postFilterController.start().catch((error) => {
  console.error("X Keyword Eraser failed to start", error);
});

browser.runtime.onMessage.addListener(
  (message, _sender, sendResponse) => {
    if (message?.type === "xke:get-hidden-count") {
      sendResponse({
        count: postFilterController.getHiddenCount(),
      });
      return;
    }

    if (message?.type === "xke:rescan") {
      postFilterController.rescan();
      sendResponse({
        ok: true,
      });
    }
  },
);
