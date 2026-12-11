export const LEGACY_POST_SELECTOR = 'article[data-testid="tweet"]';
export const LEGACY_POST_TEXT_SELECTOR = '[data-testid="tweetText"]';
export const LEGACY_QUOTED_POST_SELECTOR = '[data-testid="quoteTweet"]';
export const LEGACY_TIMELINE_CELL_SELECTOR = '[data-testid="cellInnerDiv"]';
export const LEGACY_NOTIFICATION_SELECTOR = '[data-testid="notification"]';

export const REDESIGNED_POST_WRAPPER_SELECTOR =
  'div[role="article"][data-href*="/status/"]';
export const REDESIGNED_POST_TEXT_SELECTOR =
  'div[dir="auto"][lang], div[dir="auto"][class*="whitespace-pre-wrap"]';
export const REDESIGNED_QUOTED_FRAME_SELECTOR =
  '[data-slot="embedded-tweet-frame"]';

export const POST_ROOT_CANDIDATE_SELECTOR = `article, ${REDESIGNED_POST_WRAPPER_SELECTOR}`;

export const POST_LAYOUT = Object.freeze({
  LEGACY: "legacy",
  REDESIGNED: "redesigned",
});

export function isElementNode(value) {
  return value?.nodeType === 1;
}

export function detectPostLayout(postRoot) {
  if (
    postRoot.matches(LEGACY_POST_SELECTOR) ||
    postRoot.querySelector(LEGACY_POST_SELECTOR)
  ) {
    return POST_LAYOUT.LEGACY;
  }
  return POST_LAYOUT.REDESIGNED;
}

export function getPostArticle(postRoot) {
  if (postRoot.matches("article")) {
    return postRoot;
  }
  return postRoot.querySelector("article") ?? postRoot;
}

export function findOutermostLegacyPost(post) {
  let outermostPost = post;
  let ancestorPost = post.parentElement?.closest(LEGACY_POST_SELECTOR);

  while (ancestorPost) {
    outermostPost = ancestorPost;
    ancestorPost = ancestorPost.parentElement?.closest(
      LEGACY_POST_SELECTOR,
    );
  }

  return outermostPost;
}

export function isTopLevelLegacyPost(post) {
  return findOutermostLegacyPost(post) === post;
}

export function hasStatusLink(element) {
  return Boolean(
    element.querySelector('a[href*="/status/"], div[data-href*="/status/"]'),
  );
}

export function isStandaloneRedesignedArticle(article) {
  if (article.closest(REDESIGNED_POST_WRAPPER_SELECTOR)) {
    return false;
  }
  if (article.parentElement?.closest("article")) {
    return false;
  }
  if (article.closest(LEGACY_POST_SELECTOR)) {
    return false;
  }
  if (hasStatusLink(article)) {
    return true;
  }
  return Boolean(
    article.querySelector('div[dir="auto"][lang]') &&
      article.querySelector('a[href^="/"]'),
  );
}

export function collectPostRoots(root) {
  const postRoots = [];
  const seenPostRoots = new Set();

  const addPostRoot = (postRoot) => {
    if (!postRoot || seenPostRoots.has(postRoot)) {
      return;
    }
    seenPostRoots.add(postRoot);
    postRoots.push(postRoot);
  };

  const addPostRootIfEligible = (candidate) => {
    if (candidate.matches(REDESIGNED_POST_WRAPPER_SELECTOR)) {
      addPostRoot(candidate);
      return;
    }

    if (candidate.matches(LEGACY_POST_SELECTOR)) {
      if (isTopLevelLegacyPost(candidate)) {
        addPostRoot(candidate);
      }
      return;
    }

    if (isStandaloneRedesignedArticle(candidate)) {
      addPostRoot(candidate);
    }
  };

  if (
    isElementNode(root) &&
    root.matches(POST_ROOT_CANDIDATE_SELECTOR)
  ) {
    addPostRootIfEligible(root);
  }

  for (const candidate of root.querySelectorAll(
    POST_ROOT_CANDIDATE_SELECTOR,
  )) {
    addPostRootIfEligible(candidate);
  }

  return postRoots;
}

export function isWithinPostText(node) {
  const element = isElementNode(node)
    ? node
    : node?.parentElement;

  if (!element) {
    return false;
  }

  return Boolean(
    element.closest(LEGACY_POST_TEXT_SELECTOR) ||
      element.closest(REDESIGNED_POST_TEXT_SELECTOR),
  );
}

export function containsPostText(node) {
  if (isWithinPostText(node)) {
    return true;
  }

  if (!isElementNode(node)) {
    return false;
  }

  return Boolean(
    node.querySelector(LEGACY_POST_TEXT_SELECTOR) ||
      node.querySelector(REDESIGNED_POST_TEXT_SELECTOR),
  );
}

export function findNearestPostRoot(element) {
  if (!isElementNode(element)) {
    return null;
  }

  const redesignedWrapper = element.closest(
    REDESIGNED_POST_WRAPPER_SELECTOR,
  );
  if (redesignedWrapper) {
    return redesignedWrapper;
  }

  const legacyPost = element.closest(LEGACY_POST_SELECTOR);
  if (legacyPost) {
    return findOutermostLegacyPost(legacyPost);
  }

  const article = element.closest("article");
  if (!article) {
    return null;
  }

  let outermostArticle = article;
  let ancestorArticle = article.parentElement?.closest("article");

  while (ancestorArticle) {
    outermostArticle = ancestorArticle;
    ancestorArticle = ancestorArticle.parentElement?.closest("article");
  }

  return isStandaloneRedesignedArticle(outermostArticle)
    ? outermostArticle
    : null;
}
