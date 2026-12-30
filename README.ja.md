[English](README.md) · [한국어](README.ko.md) · **日本語**

<img src="docs/icon.png" width="96" alt="ポケットジオラマのアイコン">

# ポケットジオラマ

使わなくなったスマホを3Dフィギュアの展示ケースに変えるAndroidアプリです。

![画面](docs/screens.jpg)

- **視線追跡**: 前面カメラが顔を追い、フィギュアがスマホの中に立っているように、または飛び出しているように見えます。
- **ホログラム**: 45度の透明板を使うケース用に、反転した映像を回して表示します。スマホを伏せて置くと自動で始まります。
- **モーション**: フィギュアがカメラの穴に掛けた輪からぶら下がり、スマホの動きに合わせて揺れます。指で回したり、引っ張ったり、軽くたたいたりでき、チェーン、革ひも、組みひも、糸で動きが違います。
- **スノードーム**: スマホを振ると粉が舞います。音楽や拍手、声に反応させることもできます。
- **タッチ**: シーンを指で回し、拡大し、動かして鑑賞できます。
- 自分のGLBフィギュアや小物、台座、背景、照明、たき火、シーンの保存、指紋でロックする非公開フォルダー。
- シーンを1つのファイルにまとめて別のスマホへ移動。
- 韓国語、英語、日本語。

## ダウンロード

[リリース](https://github.com/orgkwood-create/pocket-diorama/releases/latest)からAPKをダウンロードし、スマホで開いてください。Android 9以降に対応しています。ブラウザーやファイルアプリからのインストールを許可する必要がある場合があります。

アプリにインターネット権限はありません。カメラの映像はスマホの中だけで処理し、保存も送信もしません。マイクはスノードームの音への反応をオンにしたときだけ使い、音の大きさだけを測って録音はしません。

## ビルド

Node.js 20以降、JDK 17以降、Android SDK（`build-tools` 35以降と`platforms;android-35`）が必要です。

```
npm install
npm run build
npm run apk
```

`pocket-diorama.apk`ができます。SDKが見つからない場合は`ANDROID_HOME`を設定してください。ビルドはLinuxでのみ確認しています。

最初のビルドで署名用の`debug.keystore`が作られます。Androidは同じ鍵で署名したアプリだけを上書きできます。自分で配布する場合は`KEYSTORE`、`KEYSTORE_PASS`、`KEY_ALIAS`で自分の鍵を指定し、その鍵はリポジトリに入れないでください。

PCのブラウザーで見るには、`npm run build`のあとに`npm start`を実行し、http://localhost:8080 を開きます。センサー、指紋、明るさの調整はアプリでのみ動きます。ブラウザーではMediaPipeが利用統計をGoogleに送る場合があります（`web/www/licenses/mediapipe-notice.txt`）。アプリにはインターネット権限がないため送信できません。権限を追加する場合はご注意ください。

## 改造する

| 変えたいもの | 見る場所 |
|---|---|
| 画面の構成と文言 | `web/www/index.html` |
| 主なコード | `web/src/app.js` |
| ぶら下がるフィギュアとひもの形と物理、スノードーム、丸い台座、台座、たき火 | `web/src/rope.js`、`globe.js`、`disc.js`、`stand.js`、`fire.js` |
| 写真の背景 | `web/src/world.js`、`web/www/env` |
| GLBを追加するときにテクスチャを自動で軽くする | `web/src/slim.js` |
| シーンの書き出しと読み込み | `web/src/share.js` |
| 顔認識 | `web/src/track.js` |
| 翻訳 | `web/i18n/strings.tsv`。1行に`韓国語\|英語\|日本語`で、韓国語がキーです |
| 標準フィギュア | `web/www/keeper.glb`。`lamp`という名前のノードからランタンの光が出ます |
| センサー、カメラ、非公開フォルダー、アプリ名 | `android` |

改造版を配布する場合はパッケージ名を変えてください。`android/AndroidManifest.xml`、`Main.java`とそのフォルダーのパスにあります。

## AIで作りました

このプロジェクトは最初から最後までAIで作りました。アプリのコードすべて、翻訳、この説明書はClaude（Anthropic）が書きました。標準フィギュアはChatGPTで描き、Meshyで立体にしました。企画と方向づけ、実機でのテストは[orgkwood](https://github.com/orgkwood-create)です。

背景の写真、素材、小物はAIで作ったものではなく、Poly Havenの素材です。

## ライセンス

コードは[MIT](LICENSE)、© 2026 orgkwoodです。標準フィギュア「ランタンキーパー」はorgkwoodによるCC BY 4.0の作品です。その他は[ASSETS.md](ASSETS.md)にあります。
