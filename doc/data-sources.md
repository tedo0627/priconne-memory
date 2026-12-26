# 日本版キャラクターデータ

2026年12月26日調査。恒常144、限定166、配布45、エクストラ3の計358衣装を収録。更新は手動です。

## 基準データと照合方法

[Expugn の日本版公開マスター](https://github.com/Expugn/priconne-database) の master_jp.db を参照しました。参照ファイルの SHA-256 は `af8f202d54d02014fc7bd914cf40fdb8e2799b12f0a99a28461106d5dcece709` です。これは非公式の公開データです。テーブル名が難読化されているため、以下の一覧と照合して転記しました。DB本体や記事はアプリに含めていません。

- [全キャラ評価](https://gamewith.jp/pricone-re/article/show/92923) の重複・表記差を除いた358衣装の名称、初期★と照合。IDは衣装別の6桁のユニットIDです。限定区分の初期★1はエクストラを除き配布に分類しました。
- [★6](https://gamewith.jp/pricone-re/article/show/185813) 72衣装、[専用1](https://gamewith.jp/pricone-re/article/show/131925) 305衣装、[SP](https://gamewith.jp/pricone-re/article/show/545169) 46衣装、[専用2](https://gamewith.jp/pricone-re/article/show/421723) 72衣装はそれぞれ対象集合まで照合しました。
- マスターの段階別消費数、初期★別解放費、★6のセット費、限界突破費を参照。★6の通常ピースは60衣装が50個、12衣装が25個。専用1上限は370、SPは300個。[専用2の費用](https://priconne_redive.rwiki.jp/装備/キャラ専用装備2) は作成50個と強化計100個です。
- [同名衣装でのピュア共有に関する公式告知](https://priconne-redive.jp/news/information/35700/) に従い、衣装名を除いた同一人物でグループ化。リン（デレマス）はリンと別人です。複数人ユニットは独立扱いです。ピュアアイテムがある75衣装のうち、ウヅキ・リン・ミオ（デレマス）は★6未実装です。全組み合わせのゲーム内検証は未実施です。

## 取得方法と対象外

[メモリーピース入手方法](https://gamewith.jp/pricone-re/article/show/352021) と公開マスターの報酬を参照しました。HARD 80衣装、VERY HARD 69衣装、サイドストーリー100衣装です。サイドは一覧の90衣装に報酬データから10衣装を追加しました。公式例は[カオリ（サマー）](https://priconne-redive.jp/news/update/13178/)と[クウカ（サマー）](https://priconne-redive.jp/news/update/32584/)です。

- ショップは[マスターショップ一覧](https://gamewith.jp/pricone-re/article/show/151595)と[カイザーインサイト](https://priconne-redive.jp/news/information/20119/)・[ネビア](https://priconne-redive.jp/news/information/28217/)の追加告知も参照。期間、交換上限、現在の在庫は追跡しません。スタートダッシュは一度限りの入手先です。
- 女神の秘石、期間限定イベント、汎用のランダム報酬は除外。取得方法の「−」は対象範囲で確認できた取得先がないことを示します。
- 初回は未所持扱いです。加入済みのキャラは所持に変更してください。恒常以外の本人ピース解放は計算しません。[エクストラの解放](https://gamewith.jp/pricone-re/article/show/291127) に使う他キャラ分を含む3000個は割り当てず、加入後の育成費だけを計算します。
- アイコンは [Redive Estertion](https://redive.estertion.win/icon/unit/) から必要なWebPだけを取得し、public/icons からサイトと一緒に配信します。現在の★1～2、★3～5、★6に応じて衣装IDに10、30、60を加えます。画像の権利は各権利者に帰属します。読み込み失敗時は共通の代替表示になります。サンプル版の保存データとは分離しています。
