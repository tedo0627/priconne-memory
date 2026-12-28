# 開発ガイド

## ローカル起動

Node.js 22.12 以上と npm を使います。

```sh
npm ci
npm run dev
```

## テストとビルド

変更後は次の順で検証します。ブラウザーや E2E 用の依存関係は不要です。

```sh
npm test
npm run typecheck
npm run build
```

Vitest は計算、共有、目標設定、検索、並び順、保存形式、一括変更を検証します。成果物は dist に生成されます。ローカルで配信する場合は npm run preview を使います。

## マスターの更新

src 内の JSON を直接編集して再ビルドします。JSON はビルド時に取り込みます。

1. sources.json の id は一意にし、name に表示名、priority に初期順を指定します。女神の秘石は登録しません。
2. characters.json は衣装単位です。id は数値文字列で固定し、共有する衣装だけ同じ groupId にします。icon は public からの相対パスを優先し、null の場合は public/icons の衣装別画像を使用します。取得方法には重複のない ID 配列を指定します。
3. 初期★と区分、unlockCost（解放不可は null）、limitBreakCost（対象外は null）、star6 の個別費用、各 available、hasPurePiece を確認します。SP 対応時は専用1上限370が選べるようにします。
4. costs.json の rarity は到達★、caps は到達上限、equipment2 は到達★0からの段階別消費数です。累計値を入れないでください。sp は強化1回分です。段階自体を追加する場合は model.ts の選択肢とテストも見直します。
5. 保存済みの ID を削除・再利用したり段階を縮小したりする場合は、先に store.ts の移行処理を用意します。未知のIDや範囲外の保存値は拒否されます。

サンプル版の保存領域は変更しません。サンプル版のバックアップは日本版に取り込めません。

## GitHub Pages

リポジトリの Settings → Pages → Build and deployment で GitHub Actions を選択します。main への push または main での Pages ワークフロー手動実行で、依存関係の導入、テスト、型検査、ビルドが成功すると dist を配信します。プルリクエストでは配信しません。Vite の base は ./ でリポジトリ配下のパスに対応します。

## アイコンの更新

アプリは同じサイトの public/icons にある WebP を表示します。通常の起動、テスト、ビルド、Pages 配信時に外部の画像配信元への通信は発生しません。

`$priconne-master` はマスター更新時に不足画像も確認します。「アイコンだけ更新」にも対応します。手動での不足確認は `python3 scripts/fetch-icons.py --check` で行えます。

キャラ追加や★6実装時には、[画像の出典と利用条件](data-sources.md)を確認したうえで、必要に応じてリポジトリ直下で `python3 scripts/fetch-icons.py` を実行します。Python 3 と curl を使用します。初期★と実装済みの段階から必要な画像を選び、既存ファイルはスキップします。取得は逐次実行し、リクエスト開始を最低0.5秒空けます。取得に失敗した場合は原因を確認してください。新しい画像はマスターと合わせて管理します。
