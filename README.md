# X Keyword Eraser

X（旧Twitter）の投稿を、登録したキーワードで非表示にするFirefox拡張機能です。

X公式のミュートワードはホームタイムラインと通知には有効ですが、検索結果には適用されません。  
この拡張機能は検索も含めてWeb UIから投稿を消すことを目的にしています。

## セットアップ

```bash
npm install
npm run build
```

Firefoxで `about:debugging#/runtime/this-firefox` を開き、「一時的なアドオンを読み込む」から `dist/manifest.json` を選択してください。  
Firefoxを再起動しても残したい場合は、AMOでunlisted（自己配布）として署名したXPIをインストールしてください。  

## 開発

```bash
npm run build
npm run lint
npm test
npm run check
```

`npm run watch` はJavaScriptの変更を監視します。HTMLとCSSを変更した場合は `npm run build` を実行してください。
