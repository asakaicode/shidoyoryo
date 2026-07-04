# CLAUDE.md — shidoyoryo

## プロジェクト概要

文部科学省「教育データ標準」の**学習指導要領コード**（16桁英数字）を、開発者フレンドリーなJSONデータセットとTypeScript API（parse / validate / search / getAncestors）として提供するOSS。

- 背景・戦略: `docs/00-tatakidai.md`
- 実データ調査結果とスキーマ設計: `docs/01-schema-draft.md` ← **実装前に必読**
- 桁→意味の正式マッピング（コード割り当て表の照合結果）: `docs/02-digit-mapping.md`
- データソース定義: `data/sources.json`
- 型定義（スキーマの実装版）: `src/types.ts`

## 最重要の前提知識（実データ調査で判明済み）

1. **コードは「16桁の数字」ではない。英字を含む16桁英数字**
   - 例: `83A0000000000000`（美術）、`83212A3100000000`（地理的分野・第6桁Aは学年「第1・2学年」）、`83802B3100000000`（音楽・複数学年）、`83n0000000000000`（第2章見出し。小文字nは正式コード「各教科（共通）」）
   - 大文字小文字は別コード（例: `83N`=特別活動 / `83n`=各教科）。コード比較は必ずケースセンシティブに
   - バリデーションは `^[0-9A-Za-z]{16}$` + 桁ごとの定義域チェック（`src/allocation.ts` が正）
2. **CSVはBOM付きUTF-8、ヘッダは2行目**（1行目はタイトル行。表IDとバージョンをここから抽出する）
3. **引用符内改行を含むフィールドが多数** → RFC 4180準拠パーサ（papaparse推奨）必須。naiveな行splitは禁止
4. **コード体系に揺らぎが実在**（例: 数学第2学年の目標 `8350222220000000` は第1学年とパターンが異なる）。異常検知して `flags` に記録し、握りつぶさないこと
5. **階層は暗黙的**。親子カラムは無く、コードの有効プレフィックス（末尾ゼロ除去）から導出する。導出不能な項目は `seq`（文書内出現順）でフォールバック
6. 桁→意味の正式マッピングは**コード割り当て表**が正。推測で埋めない（照合済み: `docs/02-digit-mapping.md` にまとめ、`src/allocation.ts` に実装済み）

## リポジトリ構成

```
src/           ライブラリ本体（parse, validate, search, getAncestors）
scripts/etl/   CSVダウンロード→正規化JSON生成（run.ts をエントリに）
data/
  sources.json ソースURL定義
  raw/         DLした生CSV（gitignore済み）
  normalized/  生成した正規化JSON（これをnpmに同梱する）
docs/          設計ドキュメント・プロンプト集
tests/         vitest
```

## フェーズ計画と完了条件

- **Phase 0（今ここ）**: 83V11（中学校）のETL完成。`pnpm etl` で `data/normalized/83V11.json` が生成され、全項目がスキーマ検証を通る
- **Phase 1**: parse/validate/search/getAncestors 実装＋テスト、npm publish
- **Phase 2**: 問題生成デモ（別リポジトリ）
- **Phase 3**: コード推定（問題文→コード候補）

## コーディング規約

- パッケージマネージャは **pnpm**（`package.json` の `packageManager` で固定）。lockfile は `pnpm-lock.yaml` をコミットする
- TypeScript strict。`any` 禁止（やむを得ない場合は理由コメント）
- 関数は特に理由のない限り `const` のアロー関数式で宣言する。モジュールの主要関数（公開API・エントリポイント相当）は `function` 宣言でも可
- パスエイリアス: `~/*` = `src/*`、`@/*` = `tests/*`（tests/ と scripts/ から使用可）。**src/ 内は相対パスのみ**（tsc がエイリアスを書き換えず dist が壊れるため。ESLintで強制済み）
- フォーマットは Prettier（デフォルト設定）。`pnpm format` で整形、CIでは `pnpm format:check`
- ESM（`"type": "module"`）
- テストは vitest。ETLは実CSVのスナップショット的な検証（件数・既知コードの存在・親子整合・flags件数）を必ず含める
- 開発は main に直接コミットせず、**作業内容がブランチ名からわかる開発ブランチ**を切ってから行う（例: `feat/etl-83v11`、`build/setup-toolchain`。Angular の type をプレフィックスにする）
- **作業単位ごとにコミット**する。コミットメッセージは**英語・Angular形式**（`type(scope): summary`。type: feat / fix / docs / style / refactor / perf / test / build / ci / chore）
- 依存は最小限: papaparse（CSV）、必要なら xlsx（割り当て表の読み取りのみ）

## データの取り扱いルール

- 原文テキスト（学習指導要領本文）は**一切改変しない**。正規化は `textNormalized` にのみ適用
- 出典明記を全成果物に含める: 「出典: 文部科学省『教育データ標準』」+ URL
- コードは MIT、データ（data/normalized）は CC BY 4.0 として README で明示

## よく使うコマンド

```bash
pnpm etl           # ETL実行（data/normalized を再生成）
pnpm test          # vitest 一括実行
pnpm build         # tsc で dist 生成
pnpm lint          # ESLint（src / scripts / tests）
pnpm format        # Prettier で整形
```

## 判断に迷ったら

- スキーマの疑問 → `docs/01-schema-draft.md` を正とする。変更が必要なら同ファイルも更新してから実装
- コード体系の疑問 → コード割り当て表を確認。それでも不明なら `flags` に記録して先へ進む（ブロックしない）
- 「16桁の数字」と書かれた外部記事を信用しない（英字混在が事実）
