import {
  STORAGE_KEY,
  normalizeStoredSettings,
} from "./storage-schema.js";

export async function readStoredSettings() {
  const storedValues = await browser.storage.local.get(STORAGE_KEY);
  return normalizeStoredSettings(storedValues[STORAGE_KEY]);
}

export async function writeStoredSettings(settings) {
  const normalizedSettings = normalizeStoredSettings(settings);
  await browser.storage.local.set({
    [STORAGE_KEY]: normalizedSettings,
  });
  return normalizedSettings;
}

export function subscribeToStoredSettings(listener) {
  const handleStorageChange = (changes, areaName) => {
    if (areaName !== "local") {
      return;
    }
    const change = changes[STORAGE_KEY];
    if (!change) {
      return;
    }
    listener(normalizeStoredSettings(change.newValue));
  };

  browser.storage.onChanged.addListener(handleStorageChange);

  return () => {
    browser.storage.onChanged.removeListener(handleStorageChange);
  };
}
