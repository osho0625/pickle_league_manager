# GitHub Pages での静的公開（ビルド有無・ベースパス）

## 調査概要
- 調査対象: GitHub Pages で静的フロントを公開する方法（ビルドの要否、ベースパス、制限）
- 調査日: 2026-11-30
- 調査の背景: 企画書 1.1（GitHub Pages で公開しQRで共有）、3.1（構成）、3.5（運用コスト）

## 調査結果

### 実現可能性: 条件付き可能（公開リポジトリ前提。非公開リポジトリの可否は確認できなかった）

### 公開方式
- GitHub Pages はリポジトリのHTML/CSS/JSを配信する静的ホスティング。ビルド処理を挟んでもよい。
- プロジェクトサイトの URL は `https://<owner>.github.io/<repository>/`。
- ビルドが必要なフレームワーク（Vite等）では、Settings → Pages → Source を「GitHub Actions」にし、ワークフロー（checkout → setup-node → `npm ci` → `npm run build` → `actions/configure-pages` → `actions/upload-pages-artifact`（dist）→ `actions/deploy-pages`）で公開する（Vite公式ガイドのサンプルあり）。
- ベースパス: `https://<owner>.github.io/<repo>/` で公開する場合、Vite の `base` を `'/<repo>/'` にする。ユーザー/組織サイト（`<owner>.github.io`）または独自ドメインなら `'/'`。
- 注意（公式未確認の一般知識。実装WFで確認）: GitHub Pages はサーバー側の書き換え（SPAのフォールバック）を持たないため、画面遷移はハッシュ方式（`#/...`）にするか、404.html での対処が必要になる。

### 制限（公式）
- サイトサイズ 1GB 以下、ソースリポジトリ推奨 1GB、デプロイのタイムアウト10分、月間帯域のソフト上限 100GB、1時間あたり10ビルドのソフト上限（カスタムActionsワークフローには適用されない）。本件は数百KB規模で、全て余裕がある。
- 商用利用やSaaS用途は不可。本件（社内クラブの進行支援）は該当しない。
- 訪問者のIPアドレスがセキュリティ目的で記録される（公式の Data collection）。

### 未確認事項
- 非公開リポジトリから Pages を公開できるプラン条件: 「What is GitHub Pages?」「GitHub Pages limits」では確認できなかった。そのため、リポジトリを公開しても安全な構成（秘密情報を一切含めない）にして不確実性を避ける（session-notes A15）。
- 社内（京セラ）のコード公開・外部サービス利用ポリシー: 本調査の範囲外。ユーザー（運営者）が確認する前提を handover-notes に記載する。
- 現在のワークスペースの origin は CodeCommit（`codecommit::ap-northeast-1://src.dcm.frontend.dev`）であり、GitHub Pages には GitHub 上のリポジトリが別途必要。

## 推奨事項
- Vite 等のビルド付き静的サイトを GitHub Actions で Pages に公開する。ビルド有りでも無料枠で運用できる。
- Supabase の URL と公開キー（`sb_publishable_...`）はビルド時の環境変数で渡す。公開キーはブラウザに露出する前提のため、リポジトリに入れても漏えいにはならないが、secret / service_role キーは絶対に入れない。

## 情報源
- https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages （サイト種別・URL形式・IP記録）
- https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits （サイズ・帯域・ビルド等の制限）
- https://vite.dev/guide/static-deploy.html （GitHub Pages 用の base 設定とActionsワークフロー例）
