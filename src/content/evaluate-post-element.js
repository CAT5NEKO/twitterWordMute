import { findMatchingKeyword } from "../shared/find-matching-keyword.js";
import { extractPostTextForMatching } from "./extract-post-text.js";
import { resolveHideTargetForPost } from "./resolve-hide-target.js";

export function evaluatePostElement(postRoot, settings, matcher) {
  const matchingText = extractPostTextForMatching(
    postRoot,
    settings.options,
  );

  return {
    hideTarget: resolveHideTargetForPost(postRoot),
    matchedKeyword: findMatchingKeyword(matchingText, matcher),
    textSignature: matchingText,
  };
}
