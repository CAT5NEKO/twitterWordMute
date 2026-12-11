import { findMatchingKeyword } from "../shared/find-matching-keyword.js";
import { collectEntryTexts } from "./collect-entry-texts.js";

export function filterTimelineResponse(
  responseJson,
  matcher,
  options,
) {
  if (!matcher?.hasKeywords) {
    return 0;
  }

  const instructionArrays = findInstructionArrays(responseJson);
  let removedCount = 0;

  for (const instructions of instructionArrays) {
    for (const instruction of instructions) {
      if (Array.isArray(instruction.entries)) {
        const originalLength = instruction.entries.length;
        instruction.entries = instruction.entries.filter(
          (entry) =>
            !entryMatchesKeyword(entry, matcher, options),
        );
        removedCount +=
          originalLength - instruction.entries.length;
      }

      if (Array.isArray(instruction.moduleItems)) {
        const originalLength = instruction.moduleItems.length;
        instruction.moduleItems =
          instruction.moduleItems.filter(
            (moduleItem) =>
              !entryMatchesKeyword(
                moduleItem,
                matcher,
                options,
              ),
          );
        removedCount +=
          originalLength - instruction.moduleItems.length;
      }
    }
  }

  return removedCount;
}

function findInstructionArrays(value, foundArrays = new Set()) {
  if (!value || typeof value !== "object") {
    return [...foundArrays];
  }

  if (Array.isArray(value)) {
    for (const item of value) {
      findInstructionArrays(item, foundArrays);
    }
    return [...foundArrays];
  }

  if (Array.isArray(value.instructions)) {
    foundArrays.add(value.instructions);
  }

  for (const childValue of Object.values(value)) {
    findInstructionArrays(childValue, foundArrays);
  }

  return [...foundArrays];
}

function entryMatchesKeyword(entry, matcher, options) {
  const entryTexts = collectEntryTexts(entry, options);

  if (entryTexts.length === 0) {
    return false;
  }

  return Boolean(
    findMatchingKeyword(entryTexts.join("\n"), matcher),
  );
}
