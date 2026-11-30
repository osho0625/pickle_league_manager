# Vite マルチページアプリ構成（プラットフォーム規定構成）

## 出典
- 根拠となる要件: system-requirements.md 2.1〜2.2（Vite採用）、system-architecture.md 設計判断（閲覧ページと運営ページを別SPAとして分離）
- 参照した公式ドキュメント: https://vite.dev/guide/build.html （Multi-Page App セクション）、https://vite.dev/guide/#index-html-and-project-root

## 内容

### 標準ディレクトリ構成（Vite公式）
Viteはプロジェクトルートの `index.html` をビルドのデフォルトエントリポイントとして扱う。複数のHTMLファイルをエントリポイントに指定することで、マルチページアプリを構成できる（公式ガイドの例）:

```
├── package.json
├── vite.config.ts
├── index.html          <- 閲覧ページのエントリ
├── main.ts
└── admin/
    ├── index.html       <- 運営ページのエントリ
    └── admin.ts
```

### ビルド時のマルチエントリ設定
`vite.config.ts` の `build.rolldownOptions.input`（旧 `build.rollupOptions.input`）に複数の `.html` ファイルを指定する:

```ts
import { resolve } from 'node:path'
import { defineConfig } from 'vite'

export default defineConfig({
  base: '/pickle_league_manager/',
  build: {
    rolldownOptions: {
      input: {
        main: resolve(import.meta.dirname, 'index.html'),
        admin: resolve(import.meta.dirname, 'admin/index.html'),
      },
    },
  },
})
```

- 開発時は `/admin/` にアクセスすれば運営ページが通常の静的ファイルサーバーと同様に機能する（公式記載）。
- ビルド後、Vite は各HTMLファイルの解決済みIDに基づいて `dist/` 内の構造を生成する（エントリ名ではなくファイルパスを尊重する）。
- `base` オプションは `github-pages-hosting.md` の調査結果どおり `/pickle_league_manager/`（リポジトリ名）に設定する。

### サーバー/クライアント分離規約
Viteは本質的にフロントエンド専用のビルドツールであり、サーバーサイドコードの配置規約は持たない（本プロジェクトはBaaS=Supabaseを使うため、サーバーサイドコードは発生しない）。Supabaseのスキーマ・RPC定義（SQL）は、Viteのビルド対象外として `supabase/`（Supabase CLIの規約ディレクトリ）に配置する方針とする（AI判断。理由: Supabase CLIの標準構成に合わせることで、マイグレーション管理がしやすくなるため。詳細はphase10のプログラム構成フェーズで確定する）。

## 後続フェーズでの用途
- phase7（レイヤードアーキテクチャ設計）: frontend（閲覧ページ・運営ページ）のレイヤー→構成マッピングの根拠として参照する。
- phase8（オブジェクト設計）: 各SPAのソースファイル配置の根拠として参照する。
- phase10（プログラム構成設計）: 実際のフォルダ構成（`index.html` / `admin/index.html` / `src/` 配下の共有ロジック配置）を確定する際の規定構成として参照する。
