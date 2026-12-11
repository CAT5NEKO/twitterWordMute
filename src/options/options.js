import { compileKeywordMatcher } from "../shared/compile-keyword-matcher.js";
import { findMatchingKeyword } from "../shared/find-matching-keyword.js";
import {
  KEYWORD_MATCH_MODE,
  MAXIMUM_KEYWORD_LENGTH,
  createKeywordEntry,
  normalizeStoredSettings,
} from "../shared/storage-schema.js";
import {
  readStoredSettings,
  subscribeToStoredSettings,
  writeStoredSettings,
} from "../shared/storage-access.js";

const MATCH_MODE_LABELS = {
  [KEYWORD_MATCH_MODE.SUBSTRING]: "部分一致",
  [KEYWORD_MATCH_MODE.WHOLE_WORD]: "単語単位",
  [KEYWORD_MATCH_MODE.REGULAR_EXPRESSION]: "正規表現",
};

const enabledInput = getElement("enabled-input");
const addKeywordForm = getElement("add-keyword-form");
const keywordPatternInput = getElement("keyword-pattern-input");
const keywordModeSelect = getElement("keyword-mode-select");
const keywordCaseSensitiveInput = getElement(
  "keyword-case-sensitive-input",
);
const keywordFormStatus = getElement("keyword-form-status");
const keywordList = getElement("keyword-list");
const matchQuotedInput = getElement("match-quoted-input");
const matchAuthorInput = getElement("match-author-input");
const matchAltInput = getElement("match-alt-input");
const enableNetworkFilterInput = getElement(
  "enable-network-filter-input",
);
const testTextInput = getElement("test-text-input");
const testButton = getElement("test-button");
const testResult = getElement("test-result");
const exportButton = getElement("export-button");
const importInput = getElement("import-input");
const backupStatus = getElement("backup-status");

let currentSettings = null;

initialize().catch((error) => {
  setStatus(
    keywordFormStatus,
    `初期化に失敗しました: ${error.message}`,
    "error",
  );
});

async function initialize() {
  currentSettings = await readStoredSettings();
  keywordPatternInput.maxLength = MAXIMUM_KEYWORD_LENGTH;
  renderSettings();
  attachEventListeners();
  subscribeToStoredSettings(handleExternalSettingsChange);
}

function handleExternalSettingsChange(nextSettings) {
  currentSettings = nextSettings;
  renderSettings();
}

function attachEventListeners() {
  addKeywordForm.addEventListener("submit", (event) => {
    event.preventDefault();
    handleAddKeyword();
  });

  keywordList.addEventListener("click", (event) => {
    handleKeywordListClick(event);
  });

  enabledInput.addEventListener("change", () => {
    updateEnabledSetting(enabledInput.checked);
  });

  matchQuotedInput.addEventListener("change", () => {
    updateOptionSetting("matchQuotedPost", matchQuotedInput.checked);
  });

  matchAuthorInput.addEventListener("change", () => {
    updateOptionSetting("matchAuthorName", matchAuthorInput.checked);
  });

  matchAltInput.addEventListener("change", () => {
    updateOptionSetting("matchAltText", matchAltInput.checked);
  });

  enableNetworkFilterInput.addEventListener("change", () => {
    updateOptionSetting(
      "enableNetworkFilter",
      enableNetworkFilterInput.checked,
    );
  });

  testButton.addEventListener("click", () => {
    runKeywordTest();
  });

  exportButton.addEventListener("click", () => {
    exportSettings();
  });

  importInput.addEventListener("change", () => {
    importSettings();
  });
}

async function handleAddKeyword() {
  if (!currentSettings) {
    return;
  }

  const pattern = keywordPatternInput.value.trim();
  const mode = keywordModeSelect.value;
  const caseSensitive = keywordCaseSensitiveInput.checked;

  if (!pattern) {
    setStatus(
      keywordFormStatus,
      "キーワードを入力してください。",
      "error",
    );
    return;
  }

  if (mode === KEYWORD_MATCH_MODE.REGULAR_EXPRESSION) {
    try {
      new RegExp(pattern, caseSensitive ? "u" : "iu");
    } catch (error) {
      setStatus(
        keywordFormStatus,
        `正規表現が正しくありません: ${error.message}`,
        "error",
      );
      return;
    }
  }

  const isDuplicate = currentSettings.keywords.some(
    (keyword) =>
      keyword.pattern === pattern &&
      keyword.mode === mode &&
      keyword.caseSensitive === caseSensitive,
  );

  if (isDuplicate) {
    setStatus(
      keywordFormStatus,
      "同じ条件のキーワードが登録されています。",
      "error",
    );
    return;
  }

  currentSettings.keywords.push(
    createKeywordEntry(pattern, mode, caseSensitive),
  );

  const wasSaved = await persistSettings();

  if (!wasSaved) {
    return;
  }

  addKeywordForm.reset();
  setStatus(keywordFormStatus, "追加しました。", "success");
}

function handleKeywordListClick(event) {
  if (!currentSettings || !(event.target instanceof Element)) {
    return;
  }

  const deleteButton = event.target.closest("button[data-keyword-id]");

  if (!deleteButton) {
    return;
  }

  const keywordId = deleteButton.dataset.keywordId;
  currentSettings.keywords = currentSettings.keywords.filter(
    (keyword) => keyword.id !== keywordId,
  );
  persistSettings();
}

function updateEnabledSetting(enabled) {
  if (!currentSettings) {
    return;
  }

  currentSettings.enabled = enabled;
  persistSettings();
}

function updateOptionSetting(optionName, enabled) {
  if (!currentSettings) {
    return;
  }

  currentSettings.options[optionName] = enabled;
  persistSettings();
}

function runKeywordTest() {
  if (!currentSettings) {
    return;
  }

  const matcher = compileKeywordMatcher(currentSettings.keywords);
  const matchedKeyword = findMatchingKeyword(
    testTextInput.value,
    matcher,
  );

  if (matchedKeyword) {
    setStatus(
      testResult,
      `「${matchedKeyword.pattern}」に一致しました。`,
      "success",
    );
    return;
  }

  setStatus(testResult, "一致するキーワードはありません。", "neutral");
}

function exportSettings() {
  if (!currentSettings) {
    return;
  }

  const blob = new Blob(
    [JSON.stringify(currentSettings, null, 2)],
    { type: "application/json" },
  );
  const objectUrl = URL.createObjectURL(blob);
  const downloadLink = document.createElement("a");
  downloadLink.href = objectUrl;
  downloadLink.download = `x-keyword-eraser-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.append(downloadLink);
  downloadLink.click();
  downloadLink.remove();
  setTimeout(() => {
    URL.revokeObjectURL(objectUrl);
  }, 1000);
  setStatus(backupStatus, "エクスポートしました。", "success");
}

async function importSettings() {
  const file = importInput.files?.[0];

  if (!file) {
    return;
  }

  try {
    const parsedSettings = JSON.parse(await file.text());
    currentSettings = normalizeStoredSettings(parsedSettings);
    const wasSaved = await persistSettings();

    if (wasSaved) {
      setStatus(backupStatus, "インポートしました。", "success");
    }
  } catch (error) {
    setStatus(
      backupStatus,
      `インポートに失敗しました: ${error.message}`,
      "error",
    );
  } finally {
    importInput.value = "";
  }
}

async function persistSettings() {
  if (!currentSettings) {
    return false;
  }

  currentSettings = normalizeStoredSettings(currentSettings);
  renderSettings();

  try {
    await writeStoredSettings(currentSettings);
    return true;
  } catch (error) {
    setStatus(
      backupStatus,
      `保存に失敗しました: ${error.message}`,
      "error",
    );
    return false;
  }
}

function renderSettings() {
  if (!currentSettings) {
    return;
  }

  enabledInput.checked = currentSettings.enabled;
  matchQuotedInput.checked = currentSettings.options.matchQuotedPost;
  matchAuthorInput.checked = currentSettings.options.matchAuthorName;
  matchAltInput.checked = currentSettings.options.matchAltText;
  enableNetworkFilterInput.checked =
    currentSettings.options.enableNetworkFilter;
  renderKeywordList();
}

function renderKeywordList() {
  keywordList.replaceChildren();

  if (currentSettings.keywords.length === 0) {
    const emptyState = document.createElement("li");
    emptyState.className = "empty-state";
    emptyState.textContent = "まだ登録されていません。";
    keywordList.append(emptyState);
    return;
  }

  for (const keyword of currentSettings.keywords) {
    const keywordItem = document.createElement("li");
    keywordItem.className = "keyword-item";

    const keywordMain = document.createElement("div");
    keywordMain.className = "keyword-main";

    const keywordPattern = document.createElement("span");
    keywordPattern.className = "keyword-pattern";
    keywordPattern.textContent = keyword.pattern;

    const keywordMeta = document.createElement("span");
    keywordMeta.className = "keyword-meta";
    keywordMeta.textContent = `${MATCH_MODE_LABELS[keyword.mode]} / ${
      keyword.caseSensitive
        ? "大文字小文字を区別"
        : "大文字小文字を無視"
    }`;

    const deleteButton = document.createElement("button");
    deleteButton.type = "button";
    deleteButton.className = "delete-button";
    deleteButton.dataset.keywordId = keyword.id;
    deleteButton.textContent = "削除";

    keywordMain.append(keywordPattern, keywordMeta);
    keywordItem.append(keywordMain, deleteButton);
    keywordList.append(keywordItem);
  }
}

function setStatus(element, message, status) {
  element.textContent = message;
  element.dataset.status = status;
}

function getElement(id) {
  const element = document.getElementById(id);

  if (!element) {
    throw new Error(`要素が見つかりません: ${id}`);
  }

  return element;
}
