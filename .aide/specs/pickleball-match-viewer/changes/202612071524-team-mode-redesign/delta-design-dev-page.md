# 差分設計: 開発者ページ（`dev/index.html`。新規成果物 dev-page）

> メインファイル: [delta-design.md](./delta-design.md) の「新規追加の設計」より分割。対象 REQ: REQ-C-014・015。段階 S3。
> アプリケーション・インフラ層は [delta-design-team-auth.md](./delta-design-team-auth.md) 3章。画面の仕様は [delta-gui-design.md](./delta-gui-design.md) 2.7。開発者PINの値はどこにも書かない。

## 1. 新規ファイル（before: なし）

| パス | 内容 |
|---|---|
| `dev/index.html` | HTML エントリ（`<div id="app">`・`<script type="module" src="/src/presentation/dev/main.ts">`）。`<link rel="icon">`・`apple-touch-icon` は運営ページと同じ `public/icons/admin-32.png`・`admin-192.png`・`admin-180.png` を参照（新しい画像を作らない。I-PS9）。`<meta name="robots" content="noindex">` |
| `src/presentation/dev/main.ts` | コンポジションルート。`createSupabaseClient`（既存ファクトリ）→`SupabaseDevGateway`→`DevSession`・`TeamAdminService`→描画。**localStorage・sessionStorage は一切使わない**（AC-116） |
| `src/presentation/dev/dev-ui-state.ts` | 画面状態: `LoggedOut`／`LoggedIn(teams)`／ダイアログ（`Create`・`Rename`・`ResetPin`・`Delete`・`Qr`）。入力中の PIN 文字列は state に残さず、送信後に必ず空にする |
| `src/presentation/dev/render-login.ts` | D-LOGIN: 開発者PIN（`type=password`）・「ログイン」。失敗「開発者PINが正しくありません」（残り回数は出さない）、ロック「N分後に再試行してください」、未設定「開発者PINが設定されていません」 |
| `src/presentation/dev/render-teams.ts` | D-TEAMS: 「チームを作成」＋一覧（チームID・表示名・各行「QR」「表示名を変更」「運営PINを再設定」「削除」〔赤〕）。0件は「チームはまだありません」。「公開ページへ戻る」リンク |
| `src/presentation/dev/render-dialogs.ts` | D-DLG: 作成（チームID・表示名・運営PIN。説明「英小文字・数字・ハイフン。3〜30文字。作成後は変更できません」。エラーは該当欄の直下）、表示名の変更、運営PINの再設定（注記「このチームの全端末のログインが切れます」）、削除（削除するチームIDの入力欄。入力が一致するまで「削除する」を無効）、QR（URL テキスト・コピー・QR） |
| `src/presentation/dev/render-qr-code.ts` | `qrcode` を動的 import して QR を描画（運営の同名ファイルと同じ方式。3ページ相互 import 禁止のため重複を許容） |
| `src/presentation/dev/handlers.ts`・`messages.ts` | 操作の束ね・文言（入力値を含まない） |

## 2. 主な処理

| 操作 | 処理 | AC |
|---|---|---|
| ログイン | `DevSession.login(pin)` → `dev_login`。成功で PIN をメモリに保持（`DevSession.pin()` は `TeamAdminService` からのみ参照）。運営PINでは `DEV_PIN_INVALID` | AC-084 |
| 作成 | `TeamAdminService.create`（`DevGateway.createTeam(pin, teamId, displayName, newPin)`）が `TeamId`・`TeamDisplayName`（サーバーの `name_issue` と同じ禁止文字検査を含む）・PIN 形式を先に検査し、不正は送信しない。成功後に一覧を再取得、入力欄を空にする。応答・画面に運営PINを再表示しない | AC-086・092・106〜111 |
| 表示名の変更 | `rename`。ID は変更不可（UI に ID の編集欄を置かない） | AC-088・109 |
| PIN 再設定 | `resetPin`（RPC は `dev_reset_operator_pin(p_pin, p_team_id, p_new_pin)`）。成功の通知にPINを含めない | AC-089 |
| 削除 | 入力 ID が一致するまでボタン無効。`remove` が不一致なら送信せず `ConfirmMismatch`（二重防御）。サーバーも `CONFIRM_MISMATCH` | AC-090・133 |
| QR | `ShareLinkBuilder.publicUrl(teamId, 公開ページの baseUrl)`。`baseUrl` は `location.origin + <base path>`（`dev/` を除いた公開ページのルート） | AC-091 |

### 2.1 強い PIN の推奨表示（m-3）

作成ダイアログ（運営PIN）と運営PINの再設定ダイアログの PIN 欄の下に、注記「推測されにくい PIN を使ってください（12文字以上を推奨。8文字未満は受け付けません）」を表示する（サーバーの検査は従来どおり 8〜64文字。推奨は表示のみで、保存・拒否はしない）。開発者ログイン画面のロック表示は「N分後に再試行してください」のまま（失敗ロックを第三者が誘発しうることは仕様として受容。delta-design-db-migration.md 4.3）。

## 3. ビルド・配信

| 対象 | before | after |
|---|---|---|
| `vite.config.ts` `rollupOptions.input` | `{ main: index.html, admin: admin/index.html }` | ＋`dev: dev/index.html` |
| `scripts/check-dist.mjs`・`scripts/lib/dist-check.mjs` | 2エントリ。`checkViewerBundle` のみ | 3エントリ（`dev/index.html` を必須に）。汎用 `checkBundle(manifest, readChunk, entryKey, rules)` を閲覧・運営・開発者に適用。開発者バンドルには運営・閲覧のソース、SheetJS を含めない。`checkIconLinks` の `pages` に `dev/index.html` を追加（delta-design-tests.md 4章） |
| import ルール（`eslint.config.js`） | 2ページ（viewer・admin）の分離 | dev を第3の独立ページとして追加（相互 import 禁止。`presentation/dev/main.ts` だけが `infrastructure/supabase`（ファクトリ）・`infrastructure/dev` を import 可） |

## 4. 変更理由・後方互換

- 変更理由: 閲覧バンドルは `check:dist` で運営コード・qrcode・書き込み RPC 名を含めないと決まっているため、開発者ページを閲覧ページ内に置くと規則を緩める必要がある。別エントリなら規則を保てる（D1）。
- 後方互換: 新規のため既存への影響なし。公開ページからは `dev/` へのリンク遷移（パドル10回）だけが接続点。チームID `dev` は予約語（パス衝突の回避）。
