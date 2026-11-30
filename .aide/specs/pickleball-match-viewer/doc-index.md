# ドキュメントインデックス: pickleball-match-viewer

## ドキュメント一覧

| ファイル名 | 用途 | 作成タイミング | ステータス |
|---|---|---|---|
| [session-notes.md](./session-notes.md) | ヒアリング・探索サイクルの構造化記録（確定事項・検討中・技術調査依頼・提案事項（AI代行判断 A1〜A16）・却下事項） | 企画フェーズ1・2 | ✅ 完了 |
| [planning-proposal.md](./planning-proposal.md) | 開発企画書（成功基準・技術的裏付け・難易度・運用コスト・リスクを追記した探索サイクル後の版） | 企画フェーズ1・2 | ✅ 完了 |
| [user-profile.md](./user-profile.md) | ユーザープロファイル（ドメイン知識・プログラミング・システム/インフラの3軸評価） | 企画フェーズ1 | ✅ 完了 |
| [handover-notes.md](./handover-notes.md) | 設計ワークフローへの引き継ぎメモ（注意点・意思決定の経緯・妥協点・未解決の技術課題・ユーザー技術レベルの所感・代行判断A1〜A16の一覧） | 企画フェーズ3 | ✅ 完了 |
| [tech-investigation/supabase-free-tier-and-realtime.md](./tech-investigation/supabase-free-tier-and-realtime.md) | Supabase 無料枠の制限と「今ここ」同期方式（Realtime＋ポーリング併用）の調査結果 | 企画フェーズ2 | ✅ 完了 |
| [tech-investigation/admin-pin-protection.md](./tech-investigation/admin-pin-protection.md) | 運営PIN保護の方式（RLS＋SECURITY DEFINER RPC＋ハッシュ化PIN）の調査結果 | 企画フェーズ2 | ✅ 完了 |
| [tech-investigation/xlsx-import-library.md](./tech-investigation/xlsx-import-library.md) | xlsx/CSV 取込ライブラリ（SheetJS 等）のライセンス・サイズ・導入方法の調査結果 | 企画フェーズ2 | ✅ 完了 |
| [tech-investigation/qrcode-library.md](./tech-investigation/qrcode-library.md) | QRコード生成ライブラリ（qrcode 等）の調査結果 | 企画フェーズ2 | ✅ 完了 |
| [tech-investigation/github-pages-hosting.md](./tech-investigation/github-pages-hosting.md) | GitHub Pages での静的公開（ビルド・ベースパス・制限）の調査結果 | 企画フェーズ2 | ✅ 完了 |
| [user-requirements.md](./user-requirements.md) | ユーザー要件定義書（MoSCoW分類・EARS構文。目的と手段の分離の判定根拠を含む） | 設計フェーズ1 | ✅ 完了 |
| [tech-references/user-hints.md](./tech-references/user-hints.md) | ユーザーヒント（一例として分離した技術候補: SheetJS・qrcode・Vite/GitHub Actions・bcrypt・Realtime+ポーリング・新方式公開キー） | 設計フェーズ1 | ✅ 完了 |
| [system-requirements.md](./system-requirements.md) | システム要件定義書（技術スタック・データ管理・セキュリティ・非機能要件・エラーハンドリング・ログ出力方針・制限事項・外部依存） | 設計フェーズ2 | ✅ 完了 |
| [dev-environment.md](./dev-environment.md) | 開発実行環境定義書（Node.js/npm環境、SheetJSのvendoring手順、環境変数・秘密情報管理、.gitignore方針） | 設計フェーズ2 | ✅ 完了 |
| [development-plan.md](./development-plan.md) | 開発計画書（要件整合性検証済み。プロジェクト概要・開発プロセス・最終成果物・技術スタックまとめ・リスクと対策・マイルストーン） | 設計フェーズ3 | ✅ 完了 |

## ドキュメント参照ガイド

- ヒアリングで確定した内容・未決事項を確認する → session-notes.md
- 企画の全体像（目的・機能・フロー）を確認する → planning-proposal.md
- ユーザーの技術レベルと説明粒度の方針を確認する → user-profile.md
- 設計WFで特に注意すること・ユーザーの意思決定の経緯・未解決の課題を確認する → handover-notes.md
- 技術的な裏付け（Supabase無料枠・PIN保護方式・xlsx取込・QR生成・GitHub Pages公開）を確認する → tech-investigation/ 配下の各ファイル
- ユーザー要件（MoSCoW分類・EARS構文）を確認する → user-requirements.md
- 一例として分離した技術候補（設計WF後続フェーズでの参考情報）を確認する → tech-references/user-hints.md
- 技術スタック・セキュリティ・非機能要件・ログ出力方針を確認する → system-requirements.md
- 開発環境の構築手順・SheetJSのvendoring手順・環境変数管理を確認する → dev-environment.md
- 開発計画・実装優先順位・リスク対策・マイルストーンを確認する → development-plan.md
