export const HIDDEN_POST_ATTRIBUTE = "data-xke-hidden";
export const HIDDEN_POST_ATTRIBUTE_VALUE = "1";

export function createHiddenPostRegistry() {
  let hiddenTargets = new Set();
  let matchedPostsByTarget = new WeakMap();
  let targetByPost = new WeakMap();

  function apply(postRoot, hideTarget, matches) {
    const previousTarget = targetByPost.get(postRoot);

    if (previousTarget && previousTarget !== hideTarget) {
      removeMatch(previousTarget, postRoot);
    }

    targetByPost.set(postRoot, hideTarget);

    if (matches) {
      addMatch(hideTarget, postRoot);
      return;
    }

    removeMatch(hideTarget, postRoot);
  }

  function addMatch(hideTarget, postRoot) {
    let matchedPosts = matchedPostsByTarget.get(hideTarget);

    if (!matchedPosts) {
      matchedPosts = new Set();
      matchedPostsByTarget.set(hideTarget, matchedPosts);
    }

    matchedPosts.add(postRoot);

    if (hiddenTargets.has(hideTarget)) {
      return;
    }

    hiddenTargets.add(hideTarget);
    hideTarget.setAttribute(
      HIDDEN_POST_ATTRIBUTE,
      HIDDEN_POST_ATTRIBUTE_VALUE,
    );
  }

  function removeMatch(hideTarget, postRoot) {
    const matchedPosts = matchedPostsByTarget.get(hideTarget);

    if (!matchedPosts) {
      return;
    }

    matchedPosts.delete(postRoot);

    if (matchedPosts.size > 0) {
      return;
    }

    matchedPostsByTarget.delete(hideTarget);
    hiddenTargets.delete(hideTarget);
    hideTarget.removeAttribute(HIDDEN_POST_ATTRIBUTE);
  }

  function revealAll() {
    for (const hideTarget of hiddenTargets) {
      hideTarget.removeAttribute(HIDDEN_POST_ATTRIBUTE);
    }

    hiddenTargets = new Set();
    matchedPostsByTarget = new WeakMap();
    targetByPost = new WeakMap();
  }

  function getHiddenCount() {
    let count = 0;

    for (const hideTarget of hiddenTargets) {
      if (!hideTarget.isConnected) {
        hiddenTargets.delete(hideTarget);
        matchedPostsByTarget.delete(hideTarget);
        continue;
      }

      count += 1;
    }

    return count;
  }

  return {
    apply,
    getHiddenCount,
    revealAll,
  };
}
