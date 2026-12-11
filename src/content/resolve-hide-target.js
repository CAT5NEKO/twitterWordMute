import {
  LEGACY_NOTIFICATION_SELECTOR,
  LEGACY_TIMELINE_CELL_SELECTOR,
  REDESIGNED_POST_WRAPPER_SELECTOR,
} from "./post-selectors.js";

export function resolveHideTargetForPost(postRoot) {
  const timelineCell = postRoot.closest(
    LEGACY_TIMELINE_CELL_SELECTOR,
  );
  if (timelineCell) {
    return timelineCell;
  }

  const notification = postRoot.closest(
    LEGACY_NOTIFICATION_SELECTOR,
  );
  if (notification) {
    return notification;
  }

  const redesignedWrapper = postRoot.closest(
    REDESIGNED_POST_WRAPPER_SELECTOR,
  );
  if (redesignedWrapper) {
    return redesignedWrapper;
  }

  const listItem = postRoot.closest("li");
  if (
    listItem &&
    listItem.querySelectorAll(REDESIGNED_POST_WRAPPER_SELECTOR)
      .length <= 1
  ) {
    return listItem;
  }

  const article = postRoot.matches("article")
    ? postRoot
    : postRoot.querySelector("article");

  return article ?? postRoot;
}
