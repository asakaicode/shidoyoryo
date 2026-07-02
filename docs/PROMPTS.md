# PROMPTS.md — Claude Code セッション用プロンプト集

Phase 0〜1 を進めるためのプロンプト例。上から順に使う想定。
各プロンプトは1セッション1タスクを目安に、完了条件を明示してある。

---

## Session 1: 環境セットアップ

```
CLAUDE.md と docs/01-schema-draft.md を読んでから作業して。

このプロジェクトの開発環境をセットアップしたい。
- devDependencies: typescript, tsx, vitest, papaparse, @types/papaparse, eslint（最小構成）
- npm run etl / test / build が空実装でもエラーなく通る状態にする
- scripts/etl/run.ts のエントリポイントを作成（中身はTODOでよい）

完了条件: npm install 後、npm test と npm run build が成功すること。
```

## Session 2: ETL実装（Phase 0 の本体）

```
CLAUDE.md の「最重要の前提知識」を踏まえて、83V11（中学校）のETLを実装して。

仕様:
1. data/sources.json の 83V11 の csv URL から生CSVを data/raw/ にダウンロード
   （既にファイルがあればスキップするオプション付き）
2. BOM除去 → papaparse でパース（引用符内改行対応）
3. 1行目のタイトル行から tableId と version を抽出
4. src/types.ts の CurriculumCodeTable 形式に変換して
   data/normalized/83V11.json に出力
5. 変換時に以下を実施:
   - depth と parentCode の導出（有効プレフィックス方式、詳細は docs/01-schema-draft.md）
   - textNormalized の生成（NFKC正規化、ルビ《…》除去）
   - コード形式チェック（^[0-9A-Za-z]{16}$ に合わないものは flags に記録）
   - 親が見つからない項目は flags: ["orphan"] を付けて収録（除外しない）
6. 実行ログに件数サマリを出す（総件数 / flags別件数 / 教科別件数）

完了条件: npm run etl で 83V11.json が生成され、総件数と教科の内訳が
中学校の実データとして妥当であること。flags付き項目の一覧を報告して。
```

## Session 3: ETLのテスト

```
Session 2 のETLに対する vitest テストを書いて。

必須ケース:
- 既知コードの存在確認（例: 8350213111100000 = 数学「正の数と負の数の必要性と意味」）
- 英字混在コードが正しく収録されている（83A…, 83212A…, 83802B…, 83n…）
- 全項目が code 16桁英数字を満たす、または flags が付いている
- parentCode の整合: parentCode が非null なら、そのコードが items 内に実在する
- meta.tableId === "83V11"、meta.version === "1.1"
- BOM・複数行フィールドが正しく処理されている（改行を含む text の件数 > 0）

完了条件: npm test 全通過。
```

## Session 4: コード割り当て表の反映

```
data/sources.json の codeAllocationTable.url からコード割り当て表（xlsx）を取得し、
桁→意味の正式マッピングを調べて実装に反映して。

やること:
1. xlsx の内容を読み、1〜16桁それぞれの定義を docs/02-digit-mapping.md にまとめる
2. src/parse.ts の ParsedCode 生成ロジックを正式マッピングに基づいて実装
3. 「83n…」(小文字n) と数学第2学年の不規則パターンが割り当て表で説明できるか検証し、
   結果を docs/02-digit-mapping.md に追記
4. 判明した内容に応じて flags の種類を整理

完了条件: parseCode("8350213111100000") が正しい構造化結果を返し、テストが通ること。
```

## Session 5: 公開API実装（Phase 1）

```
src/ に公開APIを実装して。docs/01-schema-draft.md の「npmパッケージAPI（案）」参照。

- parseCode(code: string): ParsedCode — 不正コードは例外ではなく Result 型で返す
- validateCode(code: string, table?): ValidationResult
- search(query: SearchQuery): CurriculumItem[] — normalized JSON をロードして検索
- getAncestors(code: string): CurriculumItem[] — ルートから順に返す
- loadTable(tableId: string): CurriculumCodeTable

README.md に Quick Start（インストール〜search の使用例）を追記。
完了条件: 全APIにテストがあり npm test 通過、npm run build 成功。
```

## Session 6: npm 公開準備

```
npm publish の準備をして。

- package.json の精査（files, exports, sideEffects, repository, version 0.1.0）
- README.md 仕上げ: バッジ、出典表記（CC BY 4.0 / 文部科学省）、
  「16桁の数字ではなく英数字」の注意書き、対応表の一覧（83V11のみ✅、他は予定）
- CHANGELOG.md 作成
- npm pack --dry-run で同梱物を確認し、data/normalized が含まれることを検証

完了条件: npm pack --dry-run の結果が妥当で、公開手順が README に書かれていること。
```

---

## 使い方のコツ

- 各セッションの冒頭で「CLAUDE.md を読んで」と付けると文脈のブレが減る
- ETL実装後に想定外のデータが見つかったら、docs/01-schema-draft.md を更新してから直す
  （ドキュメント＝仕様を正とする運用。仕様設計の練習も兼ねる）
- 大きめの変更は plan mode で計画を出させてから実装に入る
