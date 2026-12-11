import {
  LEGACY_POST_TEXT_SELECTOR,
  LEGACY_QUOTED_POST_SELECTOR,
  POST_LAYOUT,
  REDESIGNED_POST_TEXT_SELECTOR,
  REDESIGNED_QUOTED_FRAME_SELECTOR,
  detectPostLayout,
  getPostArticle,
} from "./post-selectors.js";

function joinTextContent(elements) {
  return elements
    .map((element) => element.textContent ?? "")
    .filter(Boolean)
    .join("\n");
}

export function extractOwnPostText(postRoot) {
  if (detectPostLayout(postRoot) === POST_LAYOUT.LEGACY) {
    const ownTextElements = [
      ...postRoot.querySelectorAll(LEGACY_POST_TEXT_SELECTOR),
    ].filter(
      (element) => !element.closest(LEGACY_QUOTED_POST_SELECTOR),
    );
    return joinTextContent(ownTextElements);
  }

  const postArticle = getPostArticle(postRoot);
  const ownTextElements = [
    ...postRoot.querySelectorAll(REDESIGNED_POST_TEXT_SELECTOR),
  ]
    .filter((element) => element.closest("article") === postArticle)
    .filter((element) => !element.closest('[id$="-author"]'))
    .filter((element) => !element.closest(".x-middot-group"));

  return joinTextContent(ownTextElements);
}

export function extractQuotedPostText(postRoot) {
  if (detectPostLayout(postRoot) === POST_LAYOUT.LEGACY) {
    const quotedTextElements = [
      ...postRoot.querySelectorAll(LEGACY_QUOTED_POST_SELECTOR),
    ].flatMap((quotedPost) => [
      ...quotedPost.querySelectorAll(LEGACY_POST_TEXT_SELECTOR),
    ]);
    return joinTextContent(quotedTextElements);
  }

  const postArticle = getPostArticle(postRoot);
  const quotedTextElements = [
    ...postArticle.querySelectorAll("article"),
  ].flatMap((quotedArticle) => [
    ...quotedArticle.querySelectorAll(REDESIGNED_POST_TEXT_SELECTOR),
  ]);

  if (quotedTextElements.length > 0) {
    return joinTextContent(quotedTextElements);
  }

  const framedTextElements = [
    ...postRoot.querySelectorAll(
      `${REDESIGNED_QUOTED_FRAME_SELECTOR} ${REDESIGNED_POST_TEXT_SELECTOR}`,
    ),
  ];

  return joinTextContent(framedTextElements);
}

export function extractAuthorText(postRoot) {
  if (detectPostLayout(postRoot) === POST_LAYOUT.LEGACY) {
    return (
      postRoot.querySelector('[data-testid="User-Name"]')?.textContent ?? ""
    );
  }

  const authorElement =
    postRoot.querySelector('[id$="-author"]') ??
    postRoot.querySelector(".x-middot-group");
  const avatarElement = postRoot.querySelector(
    '[data-post-avatar="true"] img[alt^="@"]',
  );

  return [
    authorElement?.textContent ?? "",
    avatarElement?.getAttribute("alt") ?? "",
  ]
    .filter(Boolean)
    .join("\n");
}

export function extractAltText(postRoot) {
  const altTexts = [...postRoot.querySelectorAll("img[alt]")]
    .filter((image) => !image.closest('[data-post-avatar="true"]'))
    .filter(
      (image) =>
        !image.closest('[data-testid="Tweet-User-Avatar"]'),
    )
    .map((image) => image.getAttribute("alt") ?? "")
    .filter(Boolean);

  return altTexts.join("\n");
}

export function extractPostTextForMatching(postRoot, options) {
  const textParts = [extractOwnPostText(postRoot)];

  if (options.matchQuotedPost) {
    textParts.push(extractQuotedPostText(postRoot));
  }

  if (options.matchAuthorName) {
    textParts.push(extractAuthorText(postRoot));
  }

  if (options.matchAltText) {
    textParts.push(extractAltText(postRoot));
  }

  return textParts.filter(Boolean).join("\n");
}
