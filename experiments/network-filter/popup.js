const STORAGE_KEY = "networkSpikeKeyword";

const keywordInput = getElement("keyword-input");
const saveButton = getElement("save-button");
const statusText = getElement("status-text");

loadKeyword().catch((error) => {
  statusText.textContent = `読み込みに失敗しました: ${error.message}`;
});

saveButton.addEventListener("click", () => {
  saveKeyword();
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
  } catch (error) {
    statusText.textContent = `保存に失敗しました: ${error.message}`;
  }
}

function getElement(id) {
  const element = document.getElementById(id);

  if (!element) {
    throw new Error(`要素が見つかりません: ${id}`);
  }

  return element;
}
