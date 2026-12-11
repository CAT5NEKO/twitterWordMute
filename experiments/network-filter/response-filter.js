import { collectEntryTexts } from "./timeline-entry.js";

export function filterTimelineResponse(responseJson, keyword) {
  const normalizedKeyword = normalizeText(keyword);

  if (!normalizedKeyword) {
    return 0;
  }

  const instructionArrays = findInstructionArrays(responseJson);
  let removedCount = 0;

  for (const instructions of instructionArrays) {
    for (const instruction of instructions) {
      if (Array.isArray(instruction.entries)) {
        const originalLength = instruction.entries.length;
        instruction.entries = instruction.entries.filter(
          (entry) => !entryMatchesKeyword(entry, normalizedKeyword),
        );
        removedCount += originalLength - instruction.entries.length;
      }

      if (Array.isArray(instruction.moduleItems)) {
        removedCount += filterModuleItems(
          instruction,
          normalizedKeyword,
        );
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

function filterModuleItems(instruction, normalizedKeyword) {
  const originalLength = instruction.moduleItems.length;

  instruction.moduleItems = instruction.moduleItems.filter(
    (moduleItem) => !entryMatchesKeyword(moduleItem, normalizedKeyword),
  );

  return originalLength - instruction.moduleItems.length;
}

function entryMatchesKeyword(entry, normalizedKeyword) {
  return collectEntryTexts(entry).some((text) =>
    normalizeText(text).includes(normalizedKeyword),
  );
}

function normalizeText(text) {
  return String(text ?? "")
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\u200B-\u200D\u2060\uFEFF]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}
