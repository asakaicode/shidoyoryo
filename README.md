# shidoyoryo

文部科学省「教育データ標準」の**学習指導要領コード**を、開発者フレンドリーな JSON と TypeScript API で扱うためのライブラリ。

> Japanese Courses of Study codes (MEXT education data standard) — normalized dataset, parser, validator and search.

## なぜ必要か

学習指導要領コードは全教育コンテンツを紐づける共通キーとして公表されていますが、提供形態は Excel/CSV のみで、階層構造はコードの桁に暗黙的に埋め込まれています。さらに「16桁の数字」と紹介されることが多いものの、**実データには英字（A, B, n 等）が混在**し、体系の揺らぎも存在します。本ライブラリはこれらを正規化・検証済みのデータセットと API として提供します。

## ステータス

- [ ] Phase 0: 中学校【83V11】の正規化データセット
- [ ] Phase 1: parse / validate / search / getAncestors API + npm 公開
- [ ] Phase 2: コード準拠問題生成デモ
- [ ] Phase 3: コード推定（テキスト→コード候補）

## Quick Start（予定）

```ts
import { search, parseCode } from "shidoyoryo";

search({
  schoolType: "junior_high",
  subject: "数学",
  grade: 1,
  query: "負の数",
});
parseCode("8350213111100000");
```

## ライセンス

- コード: MIT
- データ（`data/normalized/`）: 文部科学省「教育データ標準」を加工。政府標準利用規約（第2.0版）/ CC BY 4.0 互換
  - 出典: 文部科学省「教育データ標準」 https://www.mext.go.jp/a_menu/other/data_00001.htm
