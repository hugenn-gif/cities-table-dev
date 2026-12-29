# Cities Online 改良用コピー

このフォルダは独立した作業用コピーです。元のサイトとは接続しません。

1. Node.js 24 を用意し、GitHub の Code → Download ZIP で取得して展開するか、git clone します。展開先で npm install --ignore-scripts を実行します。
2. Windows では start.cmd をダブルクリックします。ほかの環境では展開先で node server.cjs を実行します。
3. ブラウザで http://127.0.0.1:8080/ を開きます。別のタブでも開くと2人分の動作確認ができます。
4. 終了は起動した画面で Ctrl+C を押します。

画面と音量は index.html、見た目は skin.css、3D描画は scene.js、ルールは game.cjs、通信は server.cjs、保存は save.cjs にあります。
編集後はサーバーを再起動してブラウザを再読み込みしてください。テストは npm test で実行します。

画像と音声は抽出済みです。Python スクリプトの実行は不要です。

改良を返すときは変更したソースファイルと変更点・確認手順だけを送ってください。
.local-save-key、.env、保存データは共有しないでください。公開版の対戦データは使えません。
別途公開する場合は自分の環境を用意し、原作の画像・音声などの利用条件を確認してください。

Standard Settlers (III/IV) の隣接データを添付の maps.db から import.py で抽出。陸地19枚をSVGで描画。
Cities3D Copyright (C) 2001-2009 Jason Fugate. GPL-2.0-or-later.
StandardRules の RuleContinueInitialPlacements、RuleDecreaseInitialPlayer、RuleInitialResources 等を参考に JavaScript で初期配置を再実装。
10点先取のブラウザ向け標準ルール。2〜4人、入室順。7で手札調整、盗賊、港、有限の銀行と駒、最長交易路、最大騎士力、発展カード25枚、二者間の提案・対案に対応。
## 3D盤面と追加ルール

Three.js を使用。ドラッグで視点の回転と傾き、右ドラッグで移動、ホイールでズーム。2Dにも切替可能。DrawSettlementObject、DrawRoadObject、DrawCityObject の比率をもとにブラウザ用の駒を再構築。原作の画像と効果音は添付の Cities Online.zip から extract.py で抽出。
部屋作成時に火山島、金鉱島、1〜3周目の7の振り直しを設定。原作の RuleGenerateVolcanoDesert、RuleVolcano、LogicIsValidDiceRollNo7s 等を参照。標準盤の砂漠を差し替える構成です。航海者・都市と騎士の全ルールは未対応。

## 保存

プレイ中は各席のブラウザに対戦ごとの最新状態を自動保存。別端末に移す場合は各自の .cities ファイルを使用。自席の復帰権限を含むため共有しないでください。部屋が消えた場合、最新の保存を持つ人が最初に復元し、各参加者が自分の保存で戻ります。既に進行中の部屋は巻き戻しません。復元時に未成立の取引は取り消します。
Renderでは環境変数 CITIES_SAVE_KEY をGenerateで一度だけ作成し維持してください。変更すると既存の保存が復元できなくなります。ローカルでは .local-save-key が生成され、公開サイトの保存との互換性はありません。
npm test で通信とルールを検証できます。
