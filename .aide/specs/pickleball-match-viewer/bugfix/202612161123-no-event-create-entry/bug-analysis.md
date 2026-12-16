# バグ原因分析

## 現状把握

### 設計書の状態
- doc-index.md あり。コア4ファイル（program-structure.md・dev-environment.md・system-requirements.md・user-requirements.md）は `✅ 完了` で、内容も具体的に書かれている（design-gate Step 3 は PASS）。
- design-gate Step 4（設計書と実装の整合性）は実施して PASS。program-structure.md が `<timestamp>` と書く移行ファイル9本は、実体が連番付きで存在する。軽微な記載の揺れのみ。
- プロダクト仕様書（deliverable-specs）は無い。既知の事項で PENDING-056 に登録済み。今回の分析・修正方針には影響しない。
- 乖離: 変更WF 202612081900 の設計書（approach.md 68〜70行、delta-design-header-routing.md）には「イベント管理の入口を外す」と書かれ、前提は「現在のイベント『テスト』を使い続ける（KPC のみ）」だった。「イベントがまだ無いチーム」の入口の代わりは設計されていない。

### 既存テストの状態
- 実行コマンド: `npx vitest run --project unit --project browser`（ローカル Supabase 不要の範囲。Docker が無いため `integration`・`db` は実行不可）。
- 総テスト数: 4,848（1回目の実行）
- パス: 4,841 / 失敗: 7（1回目）。2回目の実行では失敗の顔ぶれが変わり（9件）、同じ試験が毎回落ちるわけではなかった。
- 失敗テスト一覧（2回目）:
  - tests/scripts/backup-prod-json.test.ts（2件）・check-dist.test.ts（2件）・make-icons.test.ts（1件）・smoke-prod-rpc.test.ts（2件）: スクリプトを子プロセスで起動する試験。
  - tests/domain/practice/pairing-planner.guarantees.test.ts・pairing-search.test.ts（各1件）: 乱数の種を100通り回す探索の試験。
  - 1回目には tests/presentation/admin/handlers.browser.test.ts の「bindAdminHandlers_validNameWhenUnreachable_keepsDialogOpenWithRe…」（入力に13秒かかった）が失敗。
- 失敗の関連性: 今回のバグの箇所（イベント作成の入口）に関係する失敗は見つからなかった。全並列実行（153ワーカー）の負荷による時間切れの疑いが強いが、個別の再実行では確認していない。イベント作成に関わる `handler-actions.browser.test.ts`・`event-admin-service.browser.test.ts`（135件）は単独で全件パス。

## 原因分析

### 原因箇所
症状は「イベントを持たないチームでは、運営ページの進行・編集・取込・設定がすべて『現在のイベントがありません』だけになり、イベントを新しく作る入口がどこにも無い」こと。原因は次の3つが重なった結果。入口が無いことが直接の原因。

1. **入口の撤去（直接原因）**
   - ファイル: src/presentation/admin/render-admin-app.ts
   - 関数: `body`
   - 行番号: 173〜175（NoEvent のとき `messageScreen('現在のイベントがありません', 'none')` だけを返す。`'events'`（「イベント管理へ」リンク）を出さない）
   - コミット 921f597（2026-12-09、練習画面の簡素化とヘッダー整理）で、旧実装の「イベント名ボタン（`#/events`）」「NoEvent 画面の『イベント管理へ』リンク」を外した。
2. **イベント管理画面へ行く経路の撤去**
   - ファイル: src/presentation/admin/routing.ts
   - 関数: `ROUTE_OF_HASH`・`parseAdminHash`
   - 行番号: 12〜19（`'#/events'` を削除）、44〜59（`#/events` は既知のハッシュではないため、交流戦モードでは `matchScreen` に寄せる）
   - 画面ID `events` はハッシュから決まらなくなった。そのため `render-admin-app.ts` 162〜164行の `route === 'events'` の分岐（`renderEvents`）には、通常の操作では到達できない。
3. **作成を始める唯一のボタンが、到達できない画面の中にだけ残った**
   - ファイル: src/presentation/admin/render-events.ts
   - 関数: `renderEvents`
   - 行番号: 69（`data-action="new-event"` の「新規イベント作成」ボタン）
   - `new-event` を出す箇所は src 全体でここ1か所だけ（`git grep` で確認）。

### 原因の説明
運営ページには、新しいイベントを作る画面（イベント管理）が残っています。ところが、そこへ行くリンクと、リンク先のアドレスを、先の変更で両方とも外しました。そのとき想定していたのは「横浜の KPC は、既にあるイベント『テスト』をずっと使う」という場合です。そのため、イベントがまだ無いチーム（みんピク）では、作る入口も、作った後に参加者へ見せる入口も無くなりました。進行・編集・取込・設定の4つの画面はどれも、イベントが無いと「現在のイベントがありません」の1行しか出しません。残っているのは「共有」の QR だけです（QR はイベントが無くても出る作りのため）。

### 技術的な詳細
- NoEvent の発生: `admin-workspace-fetch.ts` 25行（`snapshot === null` なら `kind: 'noEvent'`）、39〜40行（`error: 'NoEvent'`・`snapshot: null`）。`repository.loadCurrent(team)` がチームの `app_state.current_event_id`（現在のイベント）を見て、無ければ null を返す。
- 画面の描画: `render-admin-app.ts` 165〜180行の `body`。`snapshot` が null で `status === 'Error' && error === 'NoEvent'` のとき、ルートが進行・編集・取込・設定のどれでも同じ1行画面になる（`share` と `events` だけは先に分岐して別の本文を返す）。
- 作成の流れ（コードは残っている）:
  - 開く: `handler-dispatch.ts` 166〜168行 `case 'new-event'` → `handler-actions.ts` 263〜266行 `openCreateEventDialog`（イベントIDを1回だけ採番し、DLG-7 を開く）。
  - 描画: `render-dialog.ts` 193〜195行 `createEventDialog`（「新規イベント」・入力欄・「作成」）。
  - 確定: `handler-actions.ts` 269〜284行 `createEvent`（`eventAdmin.createEvent` → ダイアログを閉じる → `workspace.openEvent(新ID)` → `#/settings` へ移動）。
  - サービス: `event-admin-service.ts` 68〜77行 `createEvent`（名前を検証し、RPC を呼ぶだけ。`setCurrentEvent` は呼ばない）。
  - RPC: `supabase/migrations/20261210100000_team_mode.sql` 628〜655行 `admin_create_event(p_token, p_event_id, p_name)`。
- **作成 RPC は作ったイベントを「現在のイベント」にしない**: `admin_create_event` は `events` に1行入れるだけ（`insert into public.events (id, name, team_id) ... on conflict (id) do nothing`）で、`app_state.current_event_id` を触らない。現在のイベントを設定するのは別の RPC `admin_set_current_event`（同ファイル 662行〜）だけ。pgTAP の `supabase/tests/database/04_rpc_admin_event_and_settings.test.sql` 124行にも「作成しても現在イベントは変わらない」と明記されている。
- そのため、作成後の状態は次のとおり。
  - `handler-actions.ts` の `createEvent` は `workspace.openEvent(新ID)` で、この端末の「編集対象」だけを新イベントにする（`admin-workspace.ts` 79〜86行。`targetEventId` を設定して `loadById`）。参加者に見せる「現在のイベント」は null のまま。
  - ページを再読み込みすると `targetEventId` は null に戻り、`loadCurrent` が null を返して、再び「現在のイベントがありません」になる。
  - 参加者に見せるには、続けて `admin_set_current_event` を呼ぶ必要がある。呼び出し元は `handler-actions.ts` 297〜314行付近の `makeCurrent`（DLG-3）で、これを出すのも `render-events.ts` の「現在イベントにする」ボタン（`make-current`）だけ。つまり到達できない画面の中にある。

### 再現結果（コードと試験での確認。実機は未実施）
- ローカル Supabase（Docker）が使えないため、実画面の再現はしていない。代わりに、vitest の browser 試験で一時的に試験を書いて実行した（実行後に削除済み）。
  - 条件: ログイン済み・交流戦モード・`workspace = { status: 'Error', error: 'NoEvent', snapshot: null }`。
  - 結果: ルートが `progress`・`edit`・`import`・`settings` の4つは、本文が「現在のイベントがありません」だけで、`data-action="new-event"` も `make-current` も無い。`share` は QR を出して、NoEvent のメッセージは出ない。
  - `parseAdminHash('#/events', true, 'match' | 'unselected' | 'practice', 'progress')` はいずれも `events` を返さない（到達不能）。
  - 参考: `route: 'events'` を直接渡して描くと `new-event` ボタンは出る（既存試験 `render-admin-app.browser.test.ts` 322〜325行が確認しているのと同じ）。部品としては動くが、通常の操作では開けない。
- 以上から、本番の報告（みんピク `event:null`・`current_event_id:null`）と同じ症状をコードの上で説明できる。画面での最終確認は、ユーザーまたは実機で行う前提（要確認事項として修正方針へ引き継ぐ）。

### 作成ダイアログから画面までの現存コードは使える状態か
- **コードは残っていて、単体の試験もある**（使える状態）。
  - `openCreateEventDialog`: `tests/presentation/admin/handler-actions.browser.test.ts` 782〜799行付近（ID の採番を1回だけにすること、開き直すと新しいID）。
  - `createEvent`（ハンドラ）: 同ファイル 800〜830行付近（成功・名前不正・通信失敗・再試行で同じID）。
  - `EventAdminService.createEvent`: `tests/application/admin/event-admin-service.browser.test.ts` 48〜64行（名前の検証・通信失敗・未ログイン）。
  - ゲートウェイ: `tests/infrastructure/admin/supabase-admin-command-gateway.browser.test.ts` 55・96行、実 DB 版は `...integration.test.ts` 85〜105行。
  - 実 Supabase 通しの試験: `tests/presentation/admin/handlers.integration.browser.test.ts` 434〜450行（`createEvent_withName_movesToSettingsAndLoadsTheNewEvent`）。今回は Docker が無いので実行していない。
  - 描画: `render-admin-app.browser.test.ts` 322〜325行（`events` ルートでは NoEvent でも `new-event` が出る）。
  - 上記の `handler-actions.browser.test.ts`・`event-admin-service.browser.test.ts`（135件）は今回の実行で全件パス。
- **結線は切れている**:
  - 「画面 → `new-event`」の結線が、NoEvent 画面・ヘッダー・ハッシュのどこにも無い（`new-event` を出す箇所は `render-events.ts` 69行のみ）。
  - 「作成 → 参加者に見える現在のイベントへ」の結線は、元から無い（作成は編集対象にするだけ。現在のイベントにするのは別操作の `make-current`）。
  - 「NoEvent の画面から新規作成を始め、作った結果が設定タブに出るまで」を通す試験は無い（NoEvent の画面に入口が無いことを確かめる試験は、むしろ AC-053 として入口の不在を固定している: `render-admin-app.browser.test.ts` 632〜665行、864行付近）。
- **イベント作成後に current_event となるか**: ならない。`admin_create_event` は `current_event_id` を変えない（上記）。ハンドラも `setCurrentEvent` を呼ばない。作成後に参加者へ見せるには、`admin_set_current_event`（`makeCurrent`）が別途必要。

## 影響範囲
（ここに挙げる対象は候補であり、確定は後続の差分設計で行う）
- src/presentation/admin/render-admin-app.ts: `body`（NoEvent 画面）・`messageScreen`・`MessageAction`（`'events'` 型が残るか要確認）・`AdminRenderContext`
- src/presentation/admin/routing.ts: `ROUTE_OF_HASH`・`parseAdminHash`・`isKnownAdminHash`（`#/events` を戻す案と、NoEvent 画面から直接ダイアログを開く案のどちらを取るかで変わる）
- src/presentation/admin/handler-dispatch.ts: `new-event`（166〜168行）・`make-current` ほか
- src/presentation/admin/handler-actions.ts: `createEvent`（作成後に現在のイベントにするか。`makeCurrent` の再利用可否）・`openCreateEventDialog`
- src/presentation/admin/handler-tabs.ts: `EVENTS_HASH`・`switchTab`（変更WF 202612081900 の approach.md 29行で触れた箇所）
- src/presentation/admin/render-events.ts・render-dialog.ts（DLG-7 / DLG-3）
- src/application/admin/event-admin-service.ts: `createEvent`・`setCurrentEvent`（作成と現在のイベント設定を1操作にするか。1操作=1RPC の方針との整合）
- supabase/migrations 側の `admin_create_event`（RPC を変える場合。サーバー側の変更は本番DBに影響するため慎重に）
- tests/presentation/admin/render-admin-app.browser.test.ts（AC-053 の固定: 632〜665行・864行付近）・routing の試験・handler-actions の試験・実 Supabase 通しの試験
- 設計書: gui-design.md（F7・NoEvent 画面）、user-requirements（UR-014・UR-021・UR-029 の注記）、変更WF 202612081900 の受入基準 AC-053
- 修正時に注意する点:
  - 変更WF 202612081900 の要件「ヘッダーにイベント名ボタンやイベント管理の入口を置かない（AC-051〜053）」と両立させる。入口を「イベントがまだ無いとき」に限って出す形になる。
  - 「作成だけでは参加者の表示は変わらない」（UC-025・`event-admin-service.ts` 61行）という既存の設計意図があり、現在のイベントにするかどうかはユーザー判断が要る。
  - KPC（現在のイベント「テスト」あり）の動きを変えないこと。

## 起因元ドキュメントフォルダ
- パス: `.aide/specs/pickleball-match-viewer/changes/202612081900-practice-simplify-header`
- 確認結果: git blame で `render-admin-app.ts` 174行（NoEvent の1行画面）と `routing.ts` の `#/events` 削除を調べると、コミット 921f597（2026-12-09 「wip: 練習画面の簡素化とヘッダー整理（ウェーブ1〜4）」）に行き着く。このコミットメッセージには `Docs:` フッターが無い。そこで、同フォルダの approach.md（68〜70行「イベント名ボタン・状態表示・イベント管理の入口を消す（REQ-C-008・G）」「`#/events` をルーティングで受け付けない」）と差分を照合し、コミットの変更がこの設計の実装であると確認した。起因元と判断する。
- コミットハッシュ: 921f59703fd4b8c69b76581b40b433a275686064
- コミットメッセージ1行目: wip: 練習画面の簡素化とヘッダー整理（ウェーブ1〜4）
- 補足: 同フォルダは `bc94cf4`（2026-12-11）で設計書反映・変更WFの記録がコミットされている。

## テストカバレッジ
- 原因箇所のテスト: あり（部分的）。「NoEvent の画面に入口が無い」ことは AC-053 の試験で固定されており、今回の症状を「正しい動作」として守っている。作成の部品（ダイアログ・ハンドラ・サービス・RPC）は単体試験がある。
- 影響範囲のテスト: 部分的。「イベントが無いチームが、画面操作でイベントを作り、設定・取込へ進める」という通し（結線）の試験は無い。実 Supabase を使った通しの試験は、作成ハンドラを画面の入口を通さず直接呼ぶ形になっており、入口の有無は検出できない。
