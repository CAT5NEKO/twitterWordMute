import {
  collectPostRoots,
  containsPostText,
  findNearestPostRoot,
  isElementNode,
  isWithinPostText,
} from "./post-selectors.js";

let contentArea = null;

export function observeTimelineMutations({
  onAddedPostRoots,
  onPostTextChanged,
}) {
  const observer = new MutationObserver((mutations) => {
    const addedPostRoots = new Set();
    const changedPostRoots = new Set();

    for (const mutation of mutations) {
      if (!isWithinContentArea(mutation.target)) {
        continue;
      }

      if (mutation.type === "childList") {
        for (const addedNode of mutation.addedNodes) {
          if (!isElementNode(addedNode)) {
            continue;
          }

          for (const postRoot of collectPostRoots(addedNode)) {
            addedPostRoots.add(postRoot);
          }
        }

        const targetElement = isElementNode(mutation.target)
          ? mutation.target
          : mutation.target.parentElement;
        const nearestPostRoot = findNearestPostRoot(targetElement);

        if (!nearestPostRoot) {
          continue;
        }

        const touchesPostText =
          isWithinPostText(targetElement) ||
          mutationTouchesPostText(mutation);

        if (touchesPostText) {
          changedPostRoots.add(nearestPostRoot);
        }
        continue;
      }

      if (mutation.type === "characterData") {
        const parentElement = isElementNode(mutation.target)
          ? mutation.target
          : mutation.target.parentElement;

        if (!isWithinPostText(parentElement)) {
          continue;
        }

        const nearestPostRoot = findNearestPostRoot(parentElement);
        if (nearestPostRoot) {
          changedPostRoots.add(nearestPostRoot);
        }
      }
    }

    if (addedPostRoots.size > 0) {
      onAddedPostRoots([...addedPostRoots]);
    }

    const changedRootsOutsideAdded = [...changedPostRoots].filter(
      (postRoot) => !addedPostRoots.has(postRoot),
    );

    if (changedRootsOutsideAdded.length > 0) {
      onPostTextChanged(changedRootsOutsideAdded);
    }
  });

  observer.observe(document.documentElement ?? document, {
    childList: true,
    subtree: true,
    characterData: true,
  });

  return () => observer.disconnect();
}

function mutationTouchesPostText(mutation) {
  for (const addedNode of mutation.addedNodes) {
    if (containsPostText(addedNode)) {
      return true;
    }
  }

  for (const removedNode of mutation.removedNodes) {
    if (containsPostText(removedNode)) {
      return true;
    }
  }

  return false;
}

function isWithinContentArea(node) {
  if (contentArea && contentArea.ownerDocument !== document) {
    contentArea = null;
  }

  if (contentArea?.isConnected) {
    if (contentArea !== document.documentElement) {
      return contentArea.contains(node);
    }

    const closestMain = findClosestMain(node);
    if (closestMain) {
      contentArea = closestMain;
    }

    return true;
  }

  const mainElement = document.querySelector('main, [role="main"]');
  contentArea =
    mainElement ?? document.documentElement ?? document;
  return contentArea.contains(node);
}

function findClosestMain(node) {
  const element = isElementNode(node) ? node : node?.parentElement;
  return element?.closest('main, [role="main"]') ?? null;
}
