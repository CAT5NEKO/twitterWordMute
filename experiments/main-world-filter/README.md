# Main World Filter Spike

XのGraphQLはService Worker経由のフォールバックで返されるため、`webRequest.filterResponseData` では本文を書き換えられません。

このスパイクはページのMAIN worldで `fetch` と `XMLHttpRequest` をフックし、返ってきたJSONから一致投稿を除去します。

## コンソールの用語

- **ページコンソール**: Xのタブで `F12` または `Ctrl+Shift+K` を押して開くコンソール。Xページの `window`、`localStorage`、`[page-hook]` ログを確認する。
- **ブラウザコンソール**: `Ctrl+Shift+J` で開くコンソール。拡張機能バックグラウンドの `[page-hook-bg]` ログを確認する。

## 読み込み

1. `about:debugging#/runtime/this-firefox` を開く
2. 「一時的なアドオンを読み込む」
3. `experiments/main-world-filter/manifest.json` を指定する

## キーワード設定

Xのページコンソールで設定します。

```js
localStorage.setItem("xkeSpikeKeyword", "消したい語")
```

設定後、`https://x.com/home` を再読み込みしてください。

## 確認

ページコンソールに次のログが出ます。

```text
[page-hook] installed
[page-hook] seen operation HomeTimeline
[page-hook] fetch HomeTimeline removed 2
```

XHR経由の場合は `xhr HomeTimeline removed 2` になります。

## 注意

- キーワードはページの `localStorage` に保存します
- 空文字の場合は何も除去しません
- `fetch` / XHRの両方をフックします
- 既に取得済みのレスポンスには適用されません。再読み込みしてください
