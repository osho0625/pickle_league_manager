# プログラム成果物リスト: pickleball-match-viewer

## 概要
本リストは、要求仕様に現れる「成果物がプログラムである項目」をすべて列挙した設計対象の母集合である。
後続フェーズ（DDD〜オブジェクト設計〜網羅性ゲート）はこのリストを設計対象集合として参照する。

## プログラム成果物一覧

| # | プログラム成果物名 | 種別 | 設計モデル方針（暫定） | 上流成果物（設計入力） | 対応する設計書（想定パス） | 採用プラットフォーム（フレームワーク/ランタイム） | プラットフォーム規定構成・構造制約 |
|---|---|---|---|---|---|---|---|
| 1 | viewer-page | frontend SPA | 混合構成（暫定） | gui-design.md（閲覧ページ画面）、system-architecture.md（ブロック図: 表示UI・データ取得・同期・端末内選択状態保持） | クラス化部分: object-design-viewer-page.md / 関数部分: function-spec-viewer-page.md | Vite（TypeScript, vanilla-ts）、@supabase/supabase-js | tech-references/vite-multi-page-structure.md（index.html をエントリとするマルチページ構成、distへのビルド出力、base=/pickle_league_manager/）。参照URL: https://vite.dev/guide/build.html |
| 2 | admin-page | frontend SPA | 混合構成（暫定） | gui-design.md（運営ページ画面）、system-architecture.md（ブロック図: 操作UI・試合表取込・検証処理・PIN入力保持・データ操作呼び出し） | クラス化部分: object-design-admin-page.md / 関数部分: function-spec-admin-page.md | Vite（TypeScript, vanilla-ts）、@supabase/supabase-js、SheetJS CE（動的import）、qrcode | 同上（admin/index.html をマルチページの第2エントリとして構成）。参照URL: https://vite.dev/guide/build.html |
| 3 | shared-logic | 関数群 | 関数構成（暫定） | system-architecture.md（ブロック図: 共有ロジック〔試合時刻・休憩者の計算、データ型定義、Supabase接続クライアント〕）、tech-references/match-time-calculation.md、tech-references/csv-column-format.md | 関数部分: function-spec-shared-logic.md | TypeScript（フレームワーク非依存の純粋関数群） | viewer-page・admin-pageの両方からimportされる共有モジュール。tech-references/vite-multi-page-structure.md に記載の `src/` 配下に配置する想定（詳細はphase10で確定）。判定理由: 試合時刻計算・休憩者計算はいずれも入力から出力を一意に導出する純粋関数であり、状態を持たないため関数構成が適切。GoFパターンの適用余地は小さい |
| 4 | supabase-schema-and-rpc | バッチ（マイグレーションSQL・DB定義） | 関数構成（暫定） | system-architecture.md（ブロック図: Supabaseバックエンド定義〔テーブル定義・RLSポリシー、RPC関数定義〕）、tech-references/admin-pin-protection.md相当（tech-investigation/admin-pin-protection.md）、system-requirements.md 3.2（データ構造概要） | 関数部分: function-spec-supabase-schema-and-rpc.md | Supabase CLI（PostgreSQL マイグレーション、PL/pgSQL） | Supabase CLIの規約ディレクトリ構成（`supabase/migrations/`、`supabase/config.toml`）を採用する想定（詳細はphase10で確定）。判定理由: RLSポリティ・RPC関数はSQL/PL/pgSQLによる定義であり、TypeScript側のクラス設計の対象ではないため関数構成（SQL定義の集合）として扱う |

## 設計モデル方針（暫定）の判定観点
各成果物の「設計モデル方針（暫定）」は、(1) 仕様拡張の可能性、(2) GoFデザインパターンの活用可能性を含む拡張性・再利用性の観点で概括的に方針付与する。本方針は暫定であり、最終確定は phase7 の設計モデル確定判定で行う。混合構成は、クラス化すべき部分と関数のままでよい部分が併存する場合に付与する暫定値である。

- viewer-page・admin-pageを「混合構成」とした理由: UIの状態管理（現在ラウンド、取込済みデータ、PIN状態等）はオブジェクト（クラス）として扱う拡張性があるが、表示用の変換処理やイベントハンドラは関数で十分なケースが多いため、クラス化部分と関数部分が併存すると判断した。
- shared-logicを「関数構成」とした理由: 試合時刻計算・休憩者計算は状態を持たない純粋関数であり、入出力が明確なため関数構成が適切。
- supabase-schema-and-rpcを「関数構成」とした理由: SQL/PL/pgSQLによるDB定義であり、TypeScript側のオブジェクト指向設計の対象ではない。

## 漏れ防止の自己チェック
- user-requirements.md のMust要件（UR-001〜026）を1つずつ確認し、全てが上記4成果物のいずれかで実現されることを確認した。
- system-architecture.md のブロック図の全構成要素（表示UI、データ取得・同期、端末内選択状態保持、操作UI、試合表取込・検証処理、PIN入力・保持、データ取得・操作呼び出し、共有ロジック3種、Supabaseバックエンド定義2種）が、上記4成果物のいずれかに1対1で対応していることを確認した。漏れは検出されなかった。
