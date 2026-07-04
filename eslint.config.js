import eslint from "@eslint/js";
import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["dist/", "data/", "coverage/"] },
  eslint.configs.recommended,
  ...tseslint.configs.recommended,
  {
    rules: {
      // CLAUDE.md: `any` 禁止（やむを得ない場合は理由コメント + disable コメント）
      "@typescript-eslint/no-explicit-any": "error",
      // 日本語コメント内の全角スペースは許容（コード・正規表現内は \u3000 を明示する）
      "no-irregular-whitespace": ["error", { skipComments: true }],
      // 未実装スタブの引数は `_` プレフィックスで許容
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
      ],
    },
  },
  {
    // src 内はエイリアス import 禁止: tsc はビルド時に paths を書き換えないため、
    // dist に `~/...` が残り公開パッケージが壊れる。src 内は相対パスを使うこと。
    files: ["src/**/*.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["~/*", "@/*"],
              message:
                "src 内では相対パスで import する（tsc はエイリアスを書き換えないため dist が壊れる）",
            },
          ],
        },
      ],
    },
  },
);
