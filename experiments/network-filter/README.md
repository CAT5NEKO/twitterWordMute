# Network Filter Spike

`webRequest.filterResponseData` でXのGraphQLレスポンスを書き換え、キーワードに一致する投稿を描画前に除去できるかを検証するための最小拡張機能です。

本体の `dist/` とは独立しています。

## 読み込み

1. `about:debugging#/runtime/this-firefox` を開く
2. 「一時的なアドオンを読み込む」を選ぶ
3. `experiments/network-filter/manifest.json` を指定する

## 使い方

1. ツールバーの Network Spike アイコンを開く
2. 検証したいキーワードを保存する
3. `https://x.com/home` を再読み込みする
4. ブラウザコンソールを開く
5. `[network-spike] HomeTimeline removed N` のようなログが出るか確認する

一致した投稿がホームから消え、ページングやスクロールが壊れなければスパイク成功です。

## 確認ポイント

- `[network-spike] ... passed through` が出る場合は、レスポンスが圧縮されているか、JSONの形が想定と違います
- ログが一切出ない場合は、`Accept-Encoding` の削除が効いていないか、操作名が `TARGET_OPERATIONS` に含まれていません
- ホームの無限スクロールで追加読み込みが止まらないか確認してください
- 検索結果、通知、投稿詳細でも同じ処理が動くか確認してください

## 注意

- レスポンス本文を書き換える実験用拡張機能です。常用せず、検証が終わったら無効化してください
- `Content-Length` や圧縮の扱いによってはX側がエラーを出す可能性があります
- 失敗した場合は元のレスポンスをそのまま返すフェイルオープン設計です

## 次の段階

スパイクが通ったら、本体のV1に「実験的ネットワークフィルタ」として統合します。DOMフィルタは保険として残します。
