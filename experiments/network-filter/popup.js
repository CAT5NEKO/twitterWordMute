const STORAGE_KEY = "networkSpikeKeyword";

const keywordInput = getElement("keyword-input");
const saveButton = getElement("save-button");
const statusText = getElement("status-text");
const statusButton = getElement("status-button");
const backgroundStatus = getElement("background-status");

loadKeyword()
  .then(refreshBackgroundStatus)
  .catch((error) => {
    statusText.textContent = `読み込みに失敗しました: ${error.message}`;
  });

saveButton.addEventListener("click", () => {
  saveKeyword();
});

statusButton.addEventListener("click", () => {
  refreshBackgroundStatus();
});

keywordInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    saveKeyword();
  }
});

async function loadKeyword() {
  const storedValues = await browser.storage.local.get(STORAGE_KEY);
  keywordInput.value = String(storedValues[STORAGE_KEY] ?? "");
}

async function saveKeyword() {
  const keyword = keywordInput.value.trim();

  try {
    await browser.storage.local.set({
      [STORAGE_KEY]: keyword,
    });
    statusText.textContent = keyword
      ? `「${keyword}」を保存しました。`
      : "キーワードを空にしました。";
    await refreshBackgroundStatus();
  } catch (error) {
    statusText.textContent = `保存に失敗しました: ${error.message}`;
  }
}

async function refreshBackgroundStatus() {
  try {
    const status = await browser.runtime.sendMessage({
      type: "network-spike:get-status",
    });

    if (!status?.loaded) {
      backgroundStatus.textContent =
        "バックグラウンドの応答がありません。";
      return;
    }

    const removedLabel =
      status.lastRemovedCount < 0
        ? "解析失敗"
        : String(status.lastRemovedCount);

    backgroundStatus.textContent =
      `動作中 / GraphQL受信 ${status.observedRequestCount} / ` +
      `対象 ${status.targetRequestCount} / ` +
      `最後 ${status.lastOperationName || "なし"} / ` +
      `removed ${removedLabel}`;
  } catch {
    backgroundStatus.textContent =
      "バックグラウンドに接続できません。拡張機能を再読み込みしてください。";
  }
}

function getElement(id) {
  const element = document.getElementById(id);

  if (!element) {
    throw new Error(`要素が見つかりません: ${id}`);
  }

  return element;
}
