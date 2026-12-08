# 差分設計: プログラム構成（delta-program-structure.md）

> フェーズ2 Step1。`program-structure-design`（mode: delta）の手順で作成した。入力: 既存 program-structure.md（見出し・0章・練習の追加の節の見出し。**フォルダ構成ツリー（22〜239行）と各ファイルの役割は全行読めていない**。7章に申告）、change-requirements.md、impact-analysis.md（変更対象ファイルの一覧）、approach.md。既存の program-structure.md は変更しない（反映は Step12）。影響範囲外のファイル配置・importルールは変更しない。

## 1. フォルダ構成ツリーの変更（before → after）

### 1.1 新規追加

| パス | 内容 | 成果物・層 |
|---|---|---|
| `dev/index.html` | 開発者ページの HTML エントリ（別バンドル。D1） | dev-page |
| `src/presentation/dev/` | `main.ts`・`render-login.ts`・`render-teams.ts`・`render-dialogs.ts`・`handlers.ts`・`messages.ts`・`dev-ui-state.ts` | dev-page presentation |
| `src/application/dev/` | `dev-session.ts`・`team-admin-service.ts`・`dev-operation-error.ts`・`ports/dev-gateway.ts` | dev-page application |
| `src/infrastructure/dev/` | `supabase-dev-gateway.ts`・`dev-rpc-serializer.ts`（RPC の引数名は禁止語を含めない: 開発者PINは `p_pin`、新しい運営PINは `p_new_pin`。M-1）・`dev-rpc-result-mapper.ts` | dev-page infrastructure |
| `src/domain/team/` | `team-id.ts`・`team-display-name.ts`・`reserved-team-ids.ts`・`team.ts`・`display-mode.ts`・`team-errors.ts`・`share-link-builder.ts`（`ShareLinkBuilder`。運営ページと開発者ページで共用。オーケストレータ決定。I-PS10） | shared-logic domain |
| `src/domain/practice/` | `practice-record.ts`・`participation.ts`・`play-date.ts`・`practice-round-number.ts`（**`round-number.ts` から改名**。交流戦の `src/domain/schedule/round-number.ts`〔`RoundNumber`〕が既にあり、同名の型・ファイルが2つになるため。I-PS5）・`match-result.ts`。**`practice-retention.ts` は作らない**（1万試合の保持はサーバーだけの規則。m-8）。**`matchup-policy.ts` は作らない**（現行の `matchup-rules.ts`〔`MatchupRules`〕をそのまま使う。I-PS6） | shared-logic domain |
| `src/domain/ports/` | `practice-view-reader.ts`・`team-reader.ts`（運営の `PracticeStateReader` は `src/application/admin/ports/`。M-2） | shared-logic domain |
| `src/application/admin/` | `mode-service.ts`・`ports/admin-login.ts`（`AdminLogin`・`AdminToken` 型。**`ports/` に置く**。M-2）・`ports/admin-token-store.ts`（`share-link-builder.ts` は `src/domain/team/` に置く。I-PS10） | admin-page application |
| `src/application/admin/practice/` | `practice-sync-service.ts`・`practice-progress.ts`・`practice-change-factory.ts`（操作→`PracticeChange` の変換の唯一の場所。ドメインは `PracticeChange` を知らない。B4） | admin-page application |
| `src/application/admin/ports/`（**M-2: ポートとポートが使う型はすべてここ**。`infrastructure/admin` は `application/admin/ports/` だけを import できる既存の許可リストに合わせる） | `practice-command-gateway.ts`・`practice-queue-store.ts`・`practice-state-reader.ts`・`connectivity-monitor.ts`・`practice-change.ts`（`PracticeChange`）・`sync-state.ts`（`SyncState`）・`practice-state.ts`（`PracticeState`）・`admin-login.ts`（`AdminLogin`・`AdminToken`）・`admin-token-store.ts` | admin-page application（ports） |
| `src/application/viewer/` | `team-resolver.ts`・`ports/team-store.ts` | viewer-page application |
| `src/infrastructure/admin/` | `local-storage-admin-token-store.ts`・`legacy-storage-cleaner.ts`・`supabase-practice-command-gateway.ts`・`practice-rpc-serializer.ts`・`practice-rpc-result-mapper.ts`・`local-storage-practice-queue-store.ts`・`browser-connectivity-monitor.ts` | admin-page infrastructure |
| `src/infrastructure/supabase/` | `supabase-team-reader.ts`・`supabase-practice-view-reader.ts`・`practice-row-mapper.ts`（**`supabase-practice-state-reader.ts` はここに置かない**。`src/infrastructure/admin/` に置く。3.2 の規則に合わせた修正） | shared infrastructure（viewer・admin が共用） |
| `src/infrastructure/admin/`（1.1 の上の行への追加） | `supabase-practice-state-reader.ts`（`practice_get_state`。トークンを送る運営専用） | admin-page infrastructure |
| `src/infrastructure/viewer/` | `local-storage-team-store.ts`・`legacy-storage-cleaner.ts`（閲覧版。旧 `pickle.viewer.selectedName.v1` を起動時に削除。m-7。運営版とは別ファイルで、閲覧バンドルに運営のコードを入れない） | viewer-page infrastructure |
| `src/presentation/admin/` | `render-mode-select.ts`・`render-save-status.ts`・`render-practice-clear-confirm.ts`（全消去の確認。`render-practice-dialog.ts` の後継。m-7）・`drum-roll.ts`・`drum-roll-model.ts`・`participation-toggle.ts`・`gender-buttons.ts` | admin-page presentation |
| `src/presentation/viewer/` | `paddle-icon.ts`・`paddle-tap-counter.ts`・`render-team-error.ts`・`render-unpublished.ts`・`render-practice-today.ts` | viewer-page presentation |
| `src/presentation/dev/`（追加） | `render-qr-code.ts`（QR 描画。`qrcode` の動的 import。3.1 の許可） | dev-page presentation |
| `eslint.config.js`・`.env.example`・`README.md` | 変更（3.1・6章） | 設定 |
| `src/presentation/viewer/paddle-icon.svg` | パドルのアイコン資産（`?raw` で import し、`paddle-icon.ts` が画面に挿入する。型は現行の `src/vite-env.d.ts` の `vite/client` で足りる）。**置き場所は `src/presentation/viewer/`**（`public/` に置かない。アプリのアイコン〔`public/icons/`・50KB/200KB の検査〕と分離するため。**`src/presentation/shared/` というフォルダは現行になく、現行 5.2 は `presentation/viewer/**` が import できる先を `presentation/viewer/**`・`presentation/styles/**` に限っているため、`shared` を新設せず viewer の中に置く**。パドルは閲覧ページだけが使う。I-PS1 を修正） | viewer-page 資産 |
| `supabase/migrations/` | 新規1本（切替用マイグレーション1ファイル。delta-infra-interface.md 4.3） | DB |
| `supabase/tests/database/` | 既存01〜09を更新＋新規（チーム分離・トークン・開発者・移行の前後一致・練習v2） | DB 試験 |
| `docs/` | `release-team-cutover.md`（本番切替・開発者PIN投入・QR再配布の手順書。**値は書かない**） | 文書 |

### 1.2 廃止（削除）

| パス | 理由 |
|---|---|
| `src/domain/practice/practice-session.ts`・`practice-session-id.ts`・`practice-session-name.ts`・`practice-session-summary.ts`・`practice-session-json.ts`・`practice-session-json-reader.ts`・`practice-date.ts` | 練習会の廃止（`PracticeRecord`・`PlayDate` に置換） |
| `src/domain/ports/practice-session-repository.ts` | `PracticeViewReader` に置換 |
| `src/application/admin/ports/admin-pin-store.ts`・`src/infrastructure/admin/session-storage-admin-pin-store.ts` | `AdminTokenStore` に置換 |
| `src/application/admin/practice/practice-remote-service.ts`・`src/application/admin/ports/practice-upload-gateway.ts`・`src/application/admin/ports/practice-session-store.ts` | アップロード・端末の複数練習会の廃止 |
| `src/presentation/admin/render-practice-dialog.ts` | ダイアログの種類がアップロード・削除の運営PIN入力と上書き確認の3つだけのため、ファイルごと廃止（1.4。m-7） |
| `src/infrastructure/admin/local-storage-practice-session-store.ts`・`practice-store-index.ts`・`supabase-practice-upload-gateway.ts`・`practice-upload-result-mapper.ts` | 同上 |
| `src/infrastructure/supabase/supabase-practice-session-repository.ts`・`practice-session-mapper.ts` | `SupabasePracticeStateReader`・`PracticeViewReader` に置換 |
| `src/presentation/admin/render-practice-sessions.ts`・`handler-practice-remote.ts`（および練習会タブ・PINダイアログ関連のファイル） | A-PDLG（アップロード・削除PIN）の廃止 |
| `src/presentation/viewer/render-practice-list.ts`・`render-practice-detail.ts`（練習日の一覧・日別） | 「今日の試合」に統合 |
| 対応する `tests/` の廃止対象ファイル | 試験の削除（impact-analysis.md の「既存試験への影響」のとおり。一覧は Step8 のタスクリストで確定） |

### 1.3 変更（ファイルは残す）

impact-analysis.md の「変更対象ファイル」の A〜F をそのまま継承する（追加の発見はない）。主なもの: `src/application/admin/admin-session*.ts`・`authorized-command-executor.ts`・`ports/admin-command-gateway.ts`・各サービス・Undo、`src/infrastructure/admin/supabase-admin-command-gateway.ts`・`admin-rpc-*.ts`、`src/infrastructure/supabase/*`（チーム引数）、`src/presentation/**`、`src/presentation/styles/*.css`、`vite.config.ts`、`scripts/lib/dist-check.mjs`・`scripts/check-dist.mjs`・`smoke-prod-rpc.mjs`・`verify-db-concurrency.mjs`・`run-db-tests.mjs`、`.github/workflows/deploy.yml`（手順は維持）。

### 1.4 練習・チーム関連の既存ファイルの扱い（現行の `src/` の実体で確定。Step1 補正）

現行の `src/`（208ファイル）を一覧して、練習の画面・ドメイン・インフラの個別ファイルを次のとおり確定した。1.2 の「（…関連のファイル）」の曖昧な記述はこの表で置き換える。

#### admin presentation（`src/presentation/admin/` の練習系 16ファイル）
| ファイル | 扱い | 理由 |
|---|---|---|
| `handler-practice-remote.ts` | **廃止** | アップロード・練習会の読み込み・削除の操作 |
| `render-practice-sessions.ts` | **廃止** | 練習会の一覧・タブ |
| `render-practice-score.ts` | **廃止**（`drum-roll.ts`・`drum-roll-model.ts` に置換） | 点数ボタン（−5/−1/＋1/＋5）の入力 |
| `render-practice-dialog.ts` | **廃止（ファイルごと）**。実体を確認して確定: `PracticeDialogProps.kind` は `PRACTICE-PIN-UPLOAD`・`PRACTICE-PIN-DELETE`・`PRACTICE-OVERWRITE` の3種だけで、運営PIN入力欄とアップロード・削除・上書きの文言のみ。入れ替えは確認ダイアログではなく画面内操作（`swapMode`）。呼び出し元の `render-admin-app.ts`・型の `practice-ui-state.ts`（`PracticeDialogProps`）から参照を除く。後継は新規 `render-practice-clear-confirm.ts`（全消去の確認） | A-PDLG の廃止（AC-043） |
| `handler-practice.ts`・`handler-practice-play.ts`・`handler-practice-roster.ts`・`handler-practice-settings.ts` | 変更 | 自動保存・参加トグル・性別ボタン・対戦設定・「次の試合を組む」・結果を消す・記録の全消去 |
| `render-practice.ts`・`render-practice-play.ts`・`render-practice-roster.ts`・`render-practice-round.ts`・`render-practice-settings.ts`・`render-practice-standings.ts` | 変更 | 練習会タブの撤去、トグル・性別ボタン、「対戦設定」への改名（ファイル名は `render-practice-settings.ts` のまま）、結果入力の差し替え、通算成績の全期間化 |
| `practice-messages.ts`・`practice-ui-state.ts` | 変更 | 文言（未送信・保存失敗・トークン無効）、画面状態（練習会の選択状態を削除。保存状態を追加） |
| `login-state.ts`・`render-login.ts`・`routing.ts`・`ui-state.ts`・`main.ts`・`render-admin-app.ts`・`messages.ts`・`share-url.ts`・`render-share.ts`・`handler-*.ts`（練習以外）・`handlers.ts`・`handler-dispatch.ts` | 変更 | チームID入力つきのログイン、モード選択の経路、トークン無効時の遷移、共有のチーム別 URL |

#### viewer presentation（`src/presentation/viewer/` の練習系 6ファイル）
| ファイル | 扱い |
|---|---|
| `render-practice-list.ts`・`render-practice-detail.ts` | **廃止**（練習日の一覧・日別。「今日の試合」に統合） |
| `render-practice.ts`・`render-practice-standings.ts`・`practice-view-text.ts`・`handler-practice.ts` | 変更（タブ廃止。練習の表示は `render-practice-today.ts` と通算成績。全期間の集計はサーバー） |
| `render-app.ts`・`handlers.ts`・`routing.ts`・`main.ts`・`render-state.ts`・`dom.ts`・`view-text.ts`・`render-home.ts`・`render-picker.ts` | 変更（チーム決定・モード別描画・パドル・エラー画面。`routing.ts` は現行のハッシュルーティング `#/...` の中で、クエリ `?team=` を扱う: `?team=` は `#` の前にあるためハッシュと衝突しない） |

#### domain/practice（現行 32ファイル）
| 扱い | ファイル |
|---|---|
| 廃止 | `practice-session.ts`・`practice-session-id.ts`・`practice-session-name.ts`・`practice-session-summary.ts`・`practice-session-json.ts`・`practice-session-json-reader.ts`・`practice-date.ts` |
| 変更 | `member-id.ts`（**現行は 1 以上の整数。サーバーの行IDが uuid のため、文字列の ID に変更が必要**。I-PS7）・`match-score.ts`（`ScoreValue`: 0〜99 → 0〜30。`clamp`・半入力〔一方だけ null〕の廃止。`match-result.ts` と整理）・`practice-match.ts`・`practice-round.ts`（現行は `number` を整数で持つ。日付と日ごとの番号を追加）・`practice-member.ts`（参加状態）・`practice-roster.ts`（参加者の絞り込み・`participants()`）・`practice-standings.ts`（結果ありだけ・全期間はサーバー集計）・`scored-match-record.ts`・`practice-error.ts`（エラーコード追加）・`member-settings.ts`（参加者だけ・固定ペア相手の不参加の扱い）・`pairing-context.ts`（参加者だけから構築）・`round-plan.ts`・`roster-csv-parser.ts`（取込した人は不参加から。変更は呼び出し側の可能性あり） |
| 維持（変更なし） | `pairing-combinations.ts`・`pairing-cost.ts`・`pairing-evaluator.ts`・`pairing-limits.ts`・`pairing-planner.ts`・`pairing-random.ts`・`pairing-search.ts`・`gender.ts`（`MALE`・`FEMALE`・`UNSET`。DB の `M`・`F`・`U` との変換は `practice-row-mapper.ts` が行う）・`matchup-kind.ts`・`matchup-rules.ts`（`MatchupRules`。**改名しない**）・`pair-kind.ts`・`practice-member-name.ts` |
| 新規 | 1.1 の表のとおり（`practice-record.ts` ほか。`practice-round-number.ts` に改名） |

#### そのほか（練習のアプリケーション・インフラ）
| 扱い | ファイル |
|---|---|
| 廃止 | 1.2 の表のとおり。`src/application/admin/practice/practice-remote-service.ts`・`src/application/admin/ports/practice-upload-gateway.ts`・`practice-session-store.ts`・`src/infrastructure/admin/` の4ファイルと `src/infrastructure/supabase/practice-session-mapper.ts`・`supabase-practice-session-repository.ts` |
| 変更 | `src/application/admin/practice/practice-workspace.ts`・`practice-workspace-model.ts`・`practice-round-service.ts`・`practice-roster-import-service.ts`・`practice-services.ts`、`src/application/viewer/practice/practice-viewer-model.ts`・`practice-viewer-service.ts`、`src/application/admin/pin-format.ts`（`isValidPinFormat` は運営PINの形式検査としてログイン・PIN再設定で再利用。開発者PINにも同じ規則 8〜64文字。変更不要の見込み） |
| 維持 | `src/infrastructure/admin/math-pairing-random.ts`・`text-decoder-roster-csv-reader.ts`・`import-header-resolver.ts`・`import-text-decoder.ts`・`sheetjs-match-table-file-parser.ts` |

#### tests（練習会関連の削除・差し替え。一覧は Step8 のタスクリストで確定）
`tests/support/` の `in-memory-practice-session-repository(.test).ts`・`in-memory-practice-session-store(.test).ts`・`recording-practice-upload-gateway(.test).ts` は削除、`practice-handler-kit.ts`・`practice-services-kit.ts`・`practice-builders(.test).ts`・`integration-seed.ts`・`integration-seeder.ts`・`admin-integration.ts` は更新（詳細は delta-infra-interface.md 8.4）。

## 2. 各フォルダの役割（2章）の変更

| フォルダ | before | after |
|---|---|---|
| `src/domain/team/` | なし | チームの規則（値オブジェクト） |
| `src/domain/practice/` | 練習会・名簿・ペア決め | **練習の記録**（名簿・参加状態・日付・結果）・ペア決め（変更なし） |
| `src/application/dev/`・`src/infrastructure/dev/`・`src/presentation/dev/` | なし | 開発者ページ |
| `dev/` | なし | 開発者ページの HTML エントリ |

## 3. importルール（5章）の変更

### 3.1 追加する規則（許可・禁止）

| 規則 | 内容 |
|---|---|
| 許可 | `src/presentation/dev/` → `src/application/dev/`・`src/domain/team/`・`src/shared/` |
| 許可 | `src/application/dev/` → `src/domain/**`（`team` のみ使う）・`src/shared/` |
| 許可 | `src/infrastructure/dev/` → `src/application/dev/ports/`・`src/domain/**`・`src/shared/**`・`src/infrastructure/supabase/supabase-error-translator.ts`・`@supabase/supabase-js`（現行 5.2 の `infrastructure/admin` と同じ範囲。**`src/infrastructure/shared/` というフォルダは存在しない**。Supabase クライアントのファクトリは現行どおり `src/infrastructure/supabase/supabase-client-factory.ts` で、組み立ては各ページの `main.ts`〔コンポジションルート〕だけが行う） |
| 許可（新規） | `src/presentation/dev/main.ts` → `src/infrastructure/supabase/**`（ファクトリ）・`src/infrastructure/dev/**`（現行 `presentation/admin/main.ts` と同じ位置づけ） |
| 許可（新規・現行 5.2 の例外の追加） | **`src/infrastructure/admin/**` → `src/infrastructure/supabase/practice-row-mapper.ts`**（現行 5.2 は `infrastructure/admin` から `infrastructure/supabase` へ許すのを `supabase-error-translator.ts` の1ファイルに限っている。運営の `SupabasePracticeStateReader` が、閲覧と共用する行変換 `PracticeRowMapper` を使うために、許可を1ファイル追加する。`practice-row-mapper.ts` は RPC 名を含まず、`src/domain/**` と `src/shared/**` だけに依存する） |
| 許可（新規） | `src/presentation/dev/render-qr-code.ts` → `qrcode`（動的 import のみ）。現行は `presentation/admin/render-qr-code.ts` だけが `qrcode` を import できる。3ページは互いに import しないため、開発者ページには専用の同名ファイルを置く（小さな重複を許容。共有する場合は `src/shared` が外部パッケージを import できない規則に反するため置けない） |
| **禁止（新規）** | `src/**/dev/**` から `src/**/admin/**`・`src/**/viewer/**` への import、およびその逆（3ページは互いに import しない。D1・M-6）。共有は `src/domain`・`src/shared`・`src/infrastructure/supabase`（読み取り・エラー変換・ファクトリ・行変換のみ。書き込み系の RPC 名を含むファイルを置かない）・`src/presentation/styles` に限る（現行 5.4 の「共有するのは domain / shared / infrastructure/supabase / presentation/styles だけ」を踏襲。存在しない `src/infrastructure/shared` は使わない） |
| **禁止（新規）** | `src/presentation/viewer/**`・`src/application/viewer/**`・`src/infrastructure/viewer/**` から、`src/application/dev/**`・`src/infrastructure/dev/**`・`src/infrastructure/admin/**`（書き込み側）・`qrcode`・`xlsx`（SheetJS）への import（閲覧バンドルの分離。AC-098・check:dist） |
| **禁止（新規）** | `src/presentation/admin/**`・`src/application/admin/**` から `src/application/dev/**`・`src/infrastructure/dev/**` への import（運営バンドルに開発者コードを含めない） |
| 維持 | ドメイン層は他の層に依存しない。ドメインは Supabase・localStorage・DOM・`Date.now()` に依存しない（時刻・乱数は引数） |
| M-2: ポートの配置と ESLint | `src/application/admin/practice/ports/` というフォルダは作らない。運営の新ポート（`PracticeCommandGateway`・`PracticeQueueStore`・`PracticeStateReader`・`ConnectivityMonitor`）とポートが使う型（`AdminToken`・`AdminLogin`・`PracticeChange`・`SyncState`・`PracticeState`）は `src/application/admin/ports/` に置く。これで現行の `eslint.config.js` の `src/infrastructure/admin/**` の許可リスト（`application/admin/ports/`）のままで、`infrastructure/admin` の実装が import できる（許可リストの変更は不要）。`src/application/admin/**` は `application/admin/` の下を自由に import できるため、`application/admin/practice/` 側（`PracticeSyncService`・`PracticeProgress`）からは `ports/` を import する。逆に `ports/` の型が `application/admin/practice/` を import しないこと（型は `ports/` 内で完結させる）。`eslint.config.js` の変更は、下記の `dev` 層・`infrastructure/admin` → `practice-row-mapper.ts` の例外・閲覧→開発者の禁止だけ |
| 追加の検査 | 現行 5.5 の手段（**ESLint の `no-restricted-imports`。`eslint.config.js` のフォルダごとの `files` ブロック。追加プラグインは入れない**）に、上記の許可・禁止の `files` ブロックを追加する。**変更対象に `eslint.config.js` を加える**（`dev` の3層のブロック、`viewer`・`admin` から `dev` への禁止、`infrastructure/admin` から `practice-row-mapper.ts` を許可する例外）。現行の禁止「`src/application/viewer/**` ↔ `src/application/admin/**`」の形に倣い、`dev` を第3の独立ページとして加える |
| 現行 5.3 の禁止の更新 | 現行 5.3 の「`src/presentation/viewer/**`（`main.ts` 以外）→ `src/application/admin/**` ほか」の行は、`dev` も禁止先に加える。現行の `src/infrastructure/supabase/**` →「`src/infrastructure/viewer/**`・`src/infrastructure/admin/**`」の禁止に `src/infrastructure/dev/**` を加える。`src/domain/team/` は `domain` の規則（他層・外部パッケージを import しない）に従う |

### 3.2 共有する infrastructure の扱い
`src/infrastructure/supabase/` は閲覧・運営の両方が読み取りに使う。**書き込み系（`admin_*`・`practice_*`（書き込み）・`dev_*` の RPC 名）を含むファイルは `src/infrastructure/admin/`・`src/infrastructure/dev/` に置き、`src/infrastructure/supabase/` には置かない**（閲覧バンドルに書き込み RPC 名を入れないため。check:dist）。`SupabaseTeamReader`・`SupabasePracticeViewReader`（`get_team`・`get_practice_view`）は閲覧側で使うため `supabase/` に置く。`SupabasePracticeStateReader`（`practice_get_state`。トークンを送る運営専用）は **`src/infrastructure/admin/` に置く**（`practice_` の語を閲覧バンドルに入れない。I-PS2。1.1 の表の配置を修正する）。

> 修正: 1.1 の表で `supabase-practice-state-reader.ts` を `src/infrastructure/supabase/` としたが、上記の規則により **`src/infrastructure/admin/supabase-practice-state-reader.ts`** に置く。`practice-row-mapper.ts` は閲覧（`get_practice_view` の戻り）と運営（`practice_get_state` の戻り）の両方で使うため `src/infrastructure/supabase/` に置く（変換のみで RPC 名を含まない）。

## 4. 命名規則（4章）
変更なし（TypeScript のケバブケース・1ファイル1クラス・200行以下の目安）。新しいファイルにも適用。`dev/index.html` は小文字・ディレクトリ名を `dev` とする（チームIDの予約語 `dev` と一致。公開ページのパス `/dev/` と衝突しないよう、チームIDで `dev` を禁止している。1章）。

## 5. テストコードのディレクトリ構成（6章）の変更

| 追加・変更 | 内容 |
|---|---|
| `tests/domain/team/` | `TeamId`（形式・予約語・境界）・`TeamDisplayName`・`ReservedTeamIds`（**DB の予約語との一致検証**を含む） |
| `tests/domain/practice/` | `practice-record`（改名で今日の試合・休みの名前が置き換わる・削除した人の名前は残る・日付またぎ）・`participation`・`play-date`・`practice-round-number`・`match-result`。（`practice-retention` の試験は作らない。保持はサーバーだけ。）ペア決め（探索・評価・乱数）の試験は維持。練習会・JSON・名前・IDの試験は削除 |
| `tests/application/admin/` | `admin-session`（トークン・別チームログイン）・`authorized-command-executor`・`mode-service`・`practice-sync-service`（キュー・再送・畳み込み・`TOKEN_INVALID` 保持。**置き換えたラウンドの結果系を同時に除く・結果系 NOT_FOUND を捨てる・恒久的な拒否を先頭から外して後続が進む・「破棄」「読み込み直す」。M-5**） |
| `tests/application/viewer/` | `team-resolver`（URL→記憶→エラーの全分岐。形式検証済みの `TeamId` だけが `get_team`・フィルタ・URL に渡る）・`viewer-sync-service`（モード切替）・`participant-selection`（チーム変更で名前消去） |
| `tests/application/dev/`・`tests/infrastructure/dev/`・`tests/presentation/dev/` | 開発者ページの各層（削除確認・PIN 非表示・ロック表示） |
| `tests/presentation/admin/` | `drum-roll-model`（純粋ロジック）・ドラムロール（ブラウザ試験: スワイプ・ホイール・キーボード）・トグル・性別ボタン・保存状態バー |
| `tests/presentation/viewer/` | `paddle-tap-counter`（5秒・10回）・全画面でのパドル表示・チームエラー・未公開・今日の試合 |
| `tests/scripts/` | `check-dist`・`dist-check`（3エントリ・新しい禁止パターン・バンドル分離） |
| `supabase/tests/database/` | pgTAP 既存9ファイルのうち 01・03〜08 を新署名に更新、02 をチームPIN・開発者PIN・トークンの試験に書き換え、09（練習会）を練習v2の試験に置換＋新規（delta-infra-interface.md 4.3・8.3） |
| `tests/support/` | integration-seed・integration-seeder・admin-integration・practice-builders をチーム・トークン対応に更新。練習会系（`in-memory-practice-session-*`・`recording-practice-upload-gateway`）は削除（1.4 のとおり） |
| `tests/scripts/` | 既存の `check-dist`・`dist-check` の試験に加え、`dist-check.d.mts`（型宣言）の更新と、`check-secret-leak` の試験（値は試験内で乱数生成。固定の値を置かない） |

## 6. 設定ファイル・環境変数・ビルド・公開（7・9・10章）の変更

| 項目 | before → after |
|---|---|
| `vite.config.ts` | `rollupOptions.input`: `{ main: index.html, admin: admin/index.html }` → **＋`dev: dev/index.html`** |
| 環境変数 | 変更なし（`VITE_SUPABASE_URL`・`VITE_SUPABASE_PUBLISHABLE_KEY`）。**開発者PINを環境変数・`.env` に入れない**。リリース前のローカル検査だけが、検査の実行時に環境変数 `DEV_PIN_VALUE`・`ADMIN_PIN_VALUE` を受け取る（`.env.example` には値を含めず変数名だけを記す。D9） |
| `scripts/check-dist.mjs`・`scripts/lib/dist-check.mjs`・`scripts/lib/dist-check.d.mts` | **現行の実体（確認済み）**: `check-dist.mjs` は `index.html`・`admin/index.html` の2エントリを固定で確認し、`checkViewerBundle`（閲覧の静的チャンクだけを検査。`VIEWER_FORBIDDEN_CONTENT`＝`/\badmin_[a-z_]+/`・`sheetjs`、`VIEWER_FORBIDDEN_SOURCES`＝SheetJS・`node_modules/qrcode/`・`admin/`〔`presentation/admin`・`infrastructure/admin`・`application/admin`〕）と、全ファイルを走査する `scanForbiddenPatterns`（`FORBIDDEN_RULES`: `sb_secret_`・`service_role`・JWT・PEM・`pin_hash`・`set_admin_pin`・`admin_pin`・接続文字列）と、`checkIconLinks`（HTML の `link rel=icon`・`apple-touch-icon` の存在・1枚50KB・全体200KB）を実行する。**運営バンドルの検査（開発者のコードを含めない）は現行にない**ため、新しい検査関数が必要。<br>**after**: (1) `checkViewerBundle` を、入口キー・禁止の内容・禁止のソースを引数に取る汎用の関数（例: `checkBundle(manifest, readChunk, entryKey, rules)`）に一般化し、閲覧（`index.html`）・運営（`admin/index.html`）・開発者（`dev/index.html`）の3つに適用する（現行の `checkViewerBundle` は閲覧用の既定値つきの呼び出しとして残し、現行の試験を壊さない）。(2) 禁止の内容（正規表現）は **RPC 名を列挙した形**にする（delta-infra-interface.md 6章。`\bpractice_`・`\bset_` のような広い語は使わない。閲覧が読む `practice_revision`・ライブラリの語に誤検出するため）。閲覧: 現行の `admin_*` に `dev_*`（6本）・`team_login`・`team_logout`・`practice_*`（書き込み11本＋`practice_get_state`）を加える。運営: `dev_*`（6本）。開発者: `admin_*`・`practice_*`・`team_login` ほか運営の RPC 名。(3) 禁止のソース: 閲覧に `src/(presentation\|application\|infrastructure)/dev/` と `^dev/`（開発者）を加える。運営に開発者のソース、開発者に運営・閲覧のソースと SheetJS（開発者ページは qrcode のみ使う）。(4) `FORBIDDEN_RULES` に `admin_token`・`dev_pin`・`team_pin`・`token_hash`、および `/private\.(admin_token\|team_pin\|dev_pin\|check_\|set_)/` を追加（単純な `private.` は使わない）。(5) `check-dist.mjs` の必須エントリに `dev/index.html` を追加し、`checkIconLinks` に渡す `pages` に `dev/index.html` を含める（`link rel=icon`・`apple-touch-icon` が必須のため。**開発者ページは運営ページのアイコン `public/icons/admin-32.png`・`admin-192.png`・`admin-180.png` を参照する**。新しい画像は作らず、アイコン全体の容量〔パス単位で数える〕は増えない。現行 8.1 の「閲覧用・運営用の各1組、合計6枚」は変えない）。**パドルのアイコンの画像資産は SVG をバンドルに埋め込み、閲覧バンドルに含まれてよい**（`checkIconLinks` は HTML の `<link>` だけを検査するため対象外。容量は 5KB 以下を目標）。 |
| 開発者PINの投入補助（Step2 追加 D-T07） | 新規 `scripts/print-set-dev-pin-sql.mjs`（環境変数 `DEV_PIN_VALUE` を読み、手元で bcrypt（`$2a$`・cost 10）のハッシュを作り、`select private.set_dev_pin_hash('<ハッシュ>')` の SQL だけを標準出力に出す。平文は出力しない。ファイル書き込み・通信なし。CI 非対象。Step5 M-3） |
| リリース前の検査 | 新規 `scripts/check-secret-leak.mjs`（ローカル実行のみ。`DEV_PIN_VALUE` と `ADMIN_PIN_VALUE`（運営PINの試験値）を環境変数で受け取り、`dist/`・リポジトリ・ログにその文字列が含まれないことを確認する。**値は表示・保存しない**。CI には組み込まない。D9） |
| `.github/workflows/deploy.yml` | 手順は維持（lint・型・単体・ビルド・check:dist・実ブラウザ試験・Pages 配信）。DB の資格情報も開発者PINも渡さない |
| `scripts/smoke-prod-rpc.mjs`・`verify-db-concurrency.mjs`・`run-db-tests.mjs` | トークン・チーム指定に更新。スモークに「移行の前後一致」（AC-007）を追加。環境変数は `DEV_PIN_VALUE`（開発者PIN）・`ADMIN_PIN_VALUE`（運営PIN）に統一（`ADMIN_PIN` は使わない） |
| `docs/` | 本番切替手順書（DB 適用→フロント配信の連続実行・開発者PINの投入手順・QR 再配布。値は書かない）。`operations-checklist.md`・`README.md`・`.env.example` に追記 |

## 7. 網羅確認と読んだ範囲（R-7 に関する申告。Step1 補正で更新）

- 新しいクラス・ファイル（delta-ddd-modeling.md・delta-object-design.md）のファイル配置は、1.1 の表に含めた（`DisplayMode`→`display-mode.ts`、`Team`→`team.ts`、`AdminLogin`→`admin-login.ts`、`PracticeProgress`→`practice-progress.ts`、`PaddleTapCounter`→`paddle-tap-counter.ts`、`DrumRollModel`→`drum-roll-model.ts` ほか）。delta-object-design.md は本担当では読んでいなかったが、Step1 整合作業（オーケストレータ指示）で7本を全行読み、検索で `MatchupPolicy`・練習の `RoundNumber`・パドルの置き場所・`ShareLinkBuilder` の配置を揃えた（本書の記録は整合作業のレポートに記載）。
- 練習の presentation・domain の個別ファイルは、現行 `src/` の実体一覧（208ファイル）から 1.4 で確定した（廃止・変更・維持・新規）。
- 既存 program-structure.md（828行）のうち、**5章（436〜525行。importルール・許可・禁止・依存方向図・静的検査）の冒頭から525行までを読んだ**。1章（22〜239行のツリー）・2〜3章（240〜417行）・6章以降（518〜828行）は**全行は読んでいない**（見出し一覧のみ確認。ツリーの代わりに現行 `src/` の実ファイル一覧を使った）。そのため既存の3章（各ファイルの役割）・11章（網羅確認）・「実装の最終形で追加されたファイル」の節との重複・漏れの照合は未了で、Step12（設計書への反映）の前に突き合わせる必要がある。
- 実体の確認に使った他の資料: `src/` の全ファイル一覧と `export` 宣言（`domain/practice`・`domain/schedule/round-number.ts`・`domain/names/team-name*.ts`・`application/admin/pin-format.ts`）、`scripts/lib/dist-check.mjs`（全205行）・`scripts/check-dist.mjs`（全63行）・`vite.config.ts`、`admin/index.html` のアイコン参照、`public/icons/`（6枚）、`package.json` のスクリプト名、`.github/workflows/deploy.yml` のステップ名。
## 8. AI決定

| # | 決定 | 根拠 |
|---|---|---|
| I-PS1 | パドルのアイコン資産は **`src/presentation/viewer/paddle-icon.svg`** に置き（`?raw` で import）、ビルドで埋め込む（`public/` に置かない）。当初案の `src/presentation/shared/` は、現行にそのフォルダがなく、現行 5.2 が viewer の presentation の import 先を `presentation/viewer/**`・`presentation/styles/**` に限っているため取り下げ | アプリのアイコン（`public/icons`）の検査・容量規則と混ざらない。approach.md の「アセットの置き場所は設計で決める」への回答 |
| I-PS2 | `practice_get_state` を呼ぶリーダーは `src/infrastructure/admin/` に置く | 閲覧バンドルに `practice_`（書き込み側）の語を入れない |
| I-PS3 | 開発者ページは独立した3層（成果物 dev-page）。viewer・admin と相互に import しない | D1 |
| I-PS4 | リリース前の秘密混入検査は `scripts/check-secret-leak.mjs`（環境変数で値を受け取る・CI 非対象） | D9 |
| I-PS5 | 練習のラウンド番号の型・ファイルは `PracticeRoundNumber`（`practice-round-number.ts`）とする | 交流戦の `RoundNumber`（`src/domain/schedule/round-number.ts`）が現行にあり、同名の型が2つになるのを避ける。ubiquitous-language.md の現行の注記（「ラウンド（練習）は交流戦の `RoundNumber`・ラウンドとは別の概念」）とも一致 |
| I-PS6 | `MatchupPolicy` への改名は行わず、現行の `MatchupRules`（`matchup-rules.ts`）を使い続ける | 現行に `PracticeSettings` という型はなく、対戦種類の許可は `MatchupRules`。改名は影響範囲（試験・設計書）に見合う利益がない（YAGNI） |
| I-PS7 | 練習の `MemberId` を、現行の「1以上の整数」から、端末が採番する uuid 文字列に変える | サーバーの行ID（`practice_members.id uuid`）と人ごとの設定の相手指定（`member_id` の配列）に使うため。`MemberId.compare`（並べ替え）は、名簿の登録順（`position`）に置き換える（`PracticeRoster` の責務）。**`PairingContext`・`PairingSearch` は名簿内の添字（数値）で動いているため、アルゴリズムは変更しない**（変換は `PairingContextBuilder` が行う）。ただし `PracticeMatch`・`PracticeRound` が `MemberId` で参照している4人・休みの人を、サーバーでは名前（スナップショット）で保存するため、`PracticeRowMapper` が名簿との間で ID↔名前を変換する（名簿から外れた人の名前は ID を持たない。AC の「作成済みの試合の4名の名前は残る」）。**整合確認済み（オーケストレータ決定・委任）**: delta-ddd-modeling.md（`MemberId`・`PracticeRoster` の削除は行ごと・`active`/`MAX_TOTAL` 廃止）と delta-object-design.md（U-1）を同じ内容に揃えた |
| I-PS10 | **オーケストレータ決定（委任）**: `ShareLinkBuilder` は `src/domain/team/share-link-builder.ts` に置き、運営ページと開発者ページで共用する（3ページは互いに import しないため、共有できる domain に置く）。`src/application/admin/share-link-builder.ts` は作らない | 開発者ページの QR（D-DLG）と運営の共有画面（A-SHARE）で同じ URL 規則を使う |
| I-PS8 | `src/infrastructure/admin/` から `src/infrastructure/supabase/practice-row-mapper.ts` への import を、現行 5.2 の例外として1ファイルだけ許可する | 閲覧と運営で行変換を共用する。RPC 名を含まないため、閲覧バンドルの分離に影響しない |
| I-PS9 | 開発者ページのアイコンは運営ページと同じ PNG を参照する（新しい画像を作らない） | `checkIconLinks` が各 HTML に `rel=icon`・`apple-touch-icon` を要求するため。現行 8.1 の6枚の規則を保つ |
| I-PS11 | **オーケストレータ決定（QA 指摘対応 M-2）**: 運営の新ポートとポートが使う型は `src/application/admin/ports/` に置く（`application/admin/practice/ports/` は作らない）。`AdminLogin`・`AdminToken` も `ports/admin-login.ts` | `infrastructure/admin` が import できる範囲が `application/admin/ports/` だけで、`eslint.config.js` の許可リストを広げずに済む |
| I-PS12 | **オーケストレータ決定（QA 指摘対応 m-7）**: 閲覧版の `LegacyStorageCleaner` を `src/infrastructure/viewer/legacy-storage-cleaner.ts` に置く。`render-practice-dialog.ts` はファイルごと廃止し、全消去の確認は新規 `render-practice-clear-confirm.ts` | 実体の確認（ダイアログ3種がすべて廃止対象）。閲覧バンドルに運営のコードを入れない |
