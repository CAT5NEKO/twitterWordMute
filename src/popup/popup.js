import {
  readStoredSettings,
  writeStoredSettings,
} from "../shared/storage-access.js";

const enabledInput = getElement("enabled-input");
const hiddenCount = getElement("hidden-count");
const rescanButton = getElement("rescan-button");
const optionsButton = getElement("options-button");
const pageStatus = getElement("page-status");

let activeTabId = null;

initialize().catch((error) => {
  setStatus(`初期化に失敗しました: ${error.message}`);
});

async function initialize() {
  const settings = await readStoredSettings();
  enabledInput.checked = settings.enabled;

  const [activeTab] = await browser.tabs.query({
    active: true,
    currentWindow: true,
  });
  activeTabId = activeTab?.id ?? null;

  await refreshHiddenCount();
  attachEventListeners();
}

function attachEventListeners() {
  enabledInput.addEventListener("change", () => {
    updateEnabledSetting();
  });

  rescanButton.addEventListener("click", () => {
    rescanActiveTab();
  });

  optionsButton.addEventListener("click", () => {
    browser.runtime.openOptionsPage();
    window.close();
  });
}

async function updateEnabledSetting() {
  try {
    const settings = await readStoredSettings();
    settings.enabled = enabledInput.checked;
    await writeStoredSettings(settings);
    await refreshHiddenCount();
  } catch (error) {
    setStatus(`保存に失敗しました: ${error.message}`);
  }
}

async function rescanActiveTab() {
  if (activeTabId === null) {
    setStatus("Xのタブで開くか、再読み込みしてください。");
    return;
  }

  try {
    await browser.tabs.sendMessage(activeTabId, {
      type: "xke:rescan",
    });
    await refreshHiddenCount();
  } catch {
    setStatus("Xのタブで開くか、再読み込みしてください。");
  }
}

async function refreshHiddenCount() {
  if (activeTabId === null) {
    hiddenCount.textContent = "—";
    setStatus("Xのタブで開くか、再読み込みしてください。");
    return;
  }

  try {
    const response = await browser.tabs.sendMessage(activeTabId, {
      type: "xke:get-hidden-count",
    });
    hiddenCount.textContent = String(response?.count ?? 0);
    setStatus("");
  } catch {
    hiddenCount.textContent = "—";
    setStatus("Xのタブで開くか、再読み込みしてください。");
  }
}

function setStatus(message) {
  pageStatus.textContent = message;
}

function getElement(id) {
  const element = document.getElementById(id);

  if (!element) {
    throw new Error(`要素が見つかりません: ${id}`);
  }

  return element;
}
