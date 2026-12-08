# 差分設計書: チーム対応と運営・公開ページの作り直し

> 変更WF 202612071524-team-mode-redesign。入力: change-requirements.md（REQ-C-001〜018・AC-001〜AC-144）・impact-analysis.md・approach.md（D1〜D11・段階 S1〜S9）。
> **構成**: 規模が大きいため、本ファイルは**索引**（設計方針・設計判断・AC 対応表・インターフェース影響サマリ・更新が必要な設計資料）。本文は分割ファイル `delta-design-{name}.md`（10件）にある。
> 設計系共通スキルの差分（各領域の before→after）: [delta-user-requirements.md](./delta-user-requirements.md)・[delta-system-requirements.md](./delta-system-requirements.md)・[delta-gui-design.md](./delta-gui-design.md)・[delta-ddd-modeling.md](./delta-ddd-modeling.md)・[delta-object-design.md](./delta-object-design.md)・[delta-infra-interface.md](./delta-infra-interface.md)・[delta-program-structure.md](./delta-program-structure.md)（Step1。整合済み）。本書の分割ファイルは、これらの設計を**実体（src・supabase/migrations）のファイル・署名に落とした実装向けの差分**で、矛盾しない。
> 作成方法の注記（違反の自己申告）: サブエージェントを起動できないため、実行者（AI）が change-delta-designer-prompt.md（mode: phase4）の手順を代行した。独立性がない点は懸念事項に記載する。ユーザーは全判断を委任済み。
> 開発者PIN・運営PINの値は、本書・分割ファイル・どのファイルにも書かない。

## 設計方針

1. **既存コードの変更は集約点の差し替えに限る**（OCP）。認可は `AdminSession`・`AuthorizedCommandExecutor`・`AdminCommandGateway`・`AdminTokenStore` の4か所、チームの範囲はリポジトリ・ゲートウェイ・ポートの引数 `TeamId`。交流戦のドメイン（`Event`・`MatchTable`・`RenamePlan` ほか）と、ペア決めのアルゴリズム（`PairingPlanner` ほか。AC-118）は変更しない。
2. **チーム帰属は `events.team_id` の1か所**。`roster_members`・`matches` は `events` 経由。`app_state` はチームごとに1行（現在の大会・モード・版数）。練習は行単位の新テーブル（名簿・ラウンド・試合・対戦設定）で、`practice_sessions`（練習会の JSON）は廃止。
3. **認可はトークン**。ログインでサーバーが発行し、DB は SHA-256 のハッシュだけを持つ。有効期限なし。ログアウト・運営PIN再設定・チーム削除で失効。開発者の操作は開発者PIN（毎回送る・メモリ保持・ログイン保持なし）。
4. **開発者ページは別の HTML エントリ**（`dev/index.html`）。閲覧バンドルは開発者のコード・書き込み RPC 名を含めない（`check:dist` の3エントリ分離）。
5. **練習の保存は小さな RPC ＋ 端末の未送信キュー**（冪等・後勝ち・畳み込み）。公開ページへの反映は `app_state` の版数の Realtime 通知と15秒ポーリング（公開側 `get_team`。失敗時の上限30秒）。
6. **本番へは全段階の完了後に1回で切り替える**（署名変更のため。DB 適用→開発者PIN投入→フロント配信の連続実行）。
7. **サブエージェントを使えない代行**であるため、各分割ファイルは before→after・変更理由・後方互換を自己完結させ、レビュー（Step4 QA）で独立に検証できるようにした。

## 設計判断（D-T01〜）

| # | 判断 | 内容・根拠 | 反映先 |
|---|---|---|---|
| D-T01 | 分割は「テーマ別10件」 | 設計の記述が数千行規模で、before/after が長大。レイヤー別（ファイル別）では「チーム」「練習」が各層にまたがり読みにくい。テーマ（team-auth・db-migration・practice-v2・presentation-admin・presentation-viewer・dev-page・drum-roll・existing-changes・tests・release）で分け、各ファイルを単独で読める形にした | 本書「分割ファイル一覧」 |
| D-T02 | **（Step5 で改訂）マイグレーションは1本 `20261210100000_team_mode.sql`（節 A〜K。全体が1トランザクション）**。当初の7本案は、途中失敗で部分適用が残るため取り下げた（C-2）。予約語の一覧は DB（CHECK）と `ReservedTeamIds` の2か所に持ち、**試験で集合一致を検証**する | 現行の最後が `20261205200000`。予約語を片方だけ変えると DB とクライアントが食い違うため（二重防御） | db-migration 1章・tests 2章 |
| D-T03 | 練習の画面ファイル名は**維持**（`render-practice-settings.ts` のまま「対戦設定」に改名など）。廃止は3ファイルのみ（`render-practice-score.ts`・`render-practice-sessions.ts`・`handler-practice-remote.ts`） | 差分を最小にし、既存の試験の追従を容易にする | presentation-admin 2章 |
| D-T04 | 未送信キューは `targetKey` で畳み込む（同一対象の連続変更は最新のみ）。`clearAll` はキューを経由しない | ドラムロールの再確定・トグルの連打でキューが膨らまない（O-3・O-5） | practice-v2 2.2 |
| D-T05 | ドラムロールは確定を「スナップ完了から 400ms のデバウンス」で1回だけ送る。動かさなかった側は 0。0に戻す操作も「結果あり」 | 通信量の抑制と AC-067・069・071 の両立 | drum-roll 2〜3章 |
| D-T06 | 起動順を固定: 旧キー削除（`LegacyStorageCleaner`）→トークンの復元→ワークスペース・同期の開始。ログアウト・`TOKEN_INVALID`・別チームログインで同じ後始末（Undo・ワークスペース・同期の停止）を行う | 旧データの混入（AC-134）と、別チームのトークンでの操作（AC-136）を防ぐ | team-auth 2.1・presentation-admin 1章 |
| D-T07 | 開発者PINの投入は、**環境変数 `DEV_PIN_VALUE` → `scripts/print-set-dev-pin-sql.mjs`（手元で bcrypt `$2a$`・cost 10 のハッシュを作り、`select private.set_dev_pin_hash(...)` だけを標準出力へ）→ SQL Editor に貼り付けて実行 → 履歴削除**。平文は DB・ログ・標準出力に出ない（M-3）。混入検査 `check-secret-leak.mjs` は CI 対象外 | 値をファイル・CI・チャットに残さない（D9）。現行の `set_admin_pin` の運用（SQL Editor）に合わせる | release 2〜3章 |
| D-T08 | 運営ページのルート `#/practice` と、PIN なしの練習画面を廃止。モードで画面が決まる | AC-035・031〜033 | presentation-admin 1章 |
| D-T09 | ペア決めの入力は、`PairingContextBuilder` が**名簿の登録順の添字**を数値キーにして従来のアルゴリズムへ渡す。履歴は今日（JST）のラウンドだけ | `MemberId` を uuid に変えてもアルゴリズムを変えない（I-PS7・O-6） | practice-v2 1.4 |
| D-T10 | 運営ログイン画面のチームIDの初期入力用に、localStorage `pickle.admin.lastTeamId.v1`（直近にログインしたチームID。PIN は保存しない）を持つ | G-4（PIN は復元しない）を実現する保存先が delta-infra-interface.md 4.7 になかったため追加（delta 側も補正） | presentation-admin 1章・infra 4.7 |
| D-T12 | **（Step5）DB 試験・統合試験・移行リハーサルを CI の `db-test` ジョブ（ローカルの使い捨て Supabase）で実行し、deploy はその成功を待つ**。本番の資格情報は CI に渡さない（C-1。PENDING-001 の解消） | 本番相当のシードで移行を毎回検証できる | tests 6章・release 1・2章 |
| D-T13 | **（Step5）RPC の引数名の規則**: PIN は `p_pin`、新しい運営PINは `p_new_pin`、トークンは `p_token`。禁止語（`admin_pin`・`dev_pin`・`team_pin` ほか）を関数名・引数名・応答の項目名に含めない。`dev_reset_team_pin` は `dev_reset_operator_pin` に改名 | `check:dist` の禁止語と開発者バンドルが衝突するため（担当1 M-1） | db-migration 1章 |
| D-T14 | **（Step5）`teams` は anon に直接 SELECT させず、`get_team`（SECURITY DEFINER）のみ**。ログイン失敗の応答はチームの存在・不在で同形（残り回数なし）。**チームIDは秘密ではない（公開ページの URL・QR に載り、`app_state` と `events` から匿名で列挙できる）。列挙の抑止は目的としない。目的は PIN の総当たり耐性と、一覧 RPC・`teams` の直接読み取りを作らないこと**（M-4・A3） | チーム一覧を返す RPC・`teams` の直接読み取りを作らない | db-migration 4.1 |
| D-T15 | **（Step5）切替の順序**: PR で全検査（`db-test` を含む）が緑→バックアップ→DB 適用→開発者PIN→`main` へマージ→スモーク。停止の見積もりは「配信完了＋最大約10分」（M-7） | 検査未了のコードを本番に出さない | release 2章 |
| D-T11 | 既存の設計資料（Step12 で反映）は、本書の「更新が必要な設計資料」に一覧した。設計書の直接変更は行っていない | 差分設計の担当外 | 本書 |

## 修正対象の差分設計

詳細は分割ファイルを参照:

- [delta-design-team-auth.md](./delta-design-team-auth.md) — チームの値オブジェクト（`src/domain/team/`）と、認可の PIN→トークン置換（`AdminSession`・`AuthorizedCommandExecutor`・`AdminCommandGateway`・`AdminOperationError`）、開発者の認可（`DevSession` ほか）
- [delta-design-practice-v2.md](./delta-design-practice-v2.md) — 練習の行単位データ・`PracticeRecord`・`PracticeWorkspace`・同期・未送信キュー・ペア決めの入力差し替え・公開の練習の読み取り
- [delta-design-presentation-admin.md](./delta-design-presentation-admin.md) — 運営ページ: ログイン・モード選択・練習の名簿/試合/対戦設定/成績・保存状態バー・共有・交流戦の維持
- [delta-design-presentation-viewer.md](./delta-design-presentation-viewer.md) — 公開ページ: タブ廃止・チーム決定・エラー/未公開・パドルのアイコン・練習の「今日の試合」と通算成績
- [delta-design-existing-changes.md](./delta-design-existing-changes.md) — 既存ファイルの変更・削除の一覧（ファイル単位）と、シグネチャ変更の呼び出し元の検索結果

## 新規追加の設計

- [delta-design-db-migration.md](./delta-design-db-migration.md) — マイグレーション1本 `20261210100000_team_mode.sql`（節 A〜K。teams・移行・トークン・開発者PIN・RPC の置換と署名・練習 v2 のテーブルと RPC）・RLS・権限
- [delta-design-dev-page.md](./delta-design-dev-page.md) — 開発者ページ（`dev/index.html`）の画面・ビルド・配信
- [delta-design-drum-roll.md](./delta-design-drum-roll.md) — ドラムロール部品（`DrumRollModel`・`DrumRoll`）
- [delta-design-tests.md](./delta-design-tests.md) — 試験の方針・段階別の新規試験・既存試験の更新/削除・`check:dist` の差分
- [delta-design-release.md](./delta-design-release.md) — 本番切替（バックアップ→マイグレーション→開発者PIN投入→フロント公開→確認）・新規スクリプト

## AC と設計の対応表（AC-001〜AC-144 すべて）

略称: **TA**=team-auth、**DB**=db-migration、**PV2**=practice-v2、**PA**=presentation-admin、**PVW**=presentation-viewer、**DEV**=dev-page、**DR**=drum-roll、**TST**=tests、**REL**=release。数字は分割ファイル内の章。

| REQ | AC | 設計の所在 |
|---|---|---|
| REQ-C-001 | AC-001・AC-002・AC-003・AC-004・AC-005 | TA 1（`TeamId`）／DB 2（`teams`・`events.team_id`・`app_state` のチーム別化）・4.2（チーム検査）／TST 2（S1・S2 の分離試験） |
| REQ-C-001 | AC-106・AC-107・AC-108・AC-109・AC-110 | TA 1（`TeamId`・`TeamDisplayName`・`ReservedTeamIds`）／DB 2（CHECK・ID 不変トリガー）／TST 2（予約語の一致検証） |
| REQ-C-002 | AC-006・AC-007・AC-008・AC-009・AC-010 | DB 2（移行の手順1〜7・ハッシュ移送・前後一致の保護）・5（`practice_sessions` の保護）／REL 2（手順1・5） |
| REQ-C-003 | AC-011・AC-012・AC-013・AC-014・AC-015・AC-016・AC-017・AC-018 | PVW 1（`TeamResolver`・`TeamStore`）・3（`main.ts`・`render-team-error.ts`）／DB 4.1（`get_team`）／TA 1（`ShareLinkBuilder`） |
| REQ-C-003 | AC-126・AC-127・AC-142 | PVW 1（URL 指定と記憶の扱いの違い・`resetForTeam`・削除済みの記憶の消去） |
| REQ-C-004 | AC-019・AC-020・AC-021・AC-022・AC-123・AC-124 | PVW 1（`ViewerSyncService`・`viewStateOf`）・3（`render-app.ts`・`render-unpublished.ts`）／DB 4.2（`admin_set_mode`）／PA 1（`ModeService`） |
| REQ-C-005 | AC-023・AC-024・AC-025・AC-026・AC-027・AC-028・AC-029・AC-030 | TA 2（`AdminSession`・`AdminTokenStore`・`AuthorizedCommandExecutor`）／DB 3・4.1（`team_login`・`team_logout`・`check_token`）／PA 1（ログイン） |
| REQ-C-005 | AC-111・AC-112・AC-113・AC-114・AC-136 | TA 2.2（別チームログイン時の旧トークン破棄・`isValidPinFormat`）／DB 3（`check_team_pin`・チーム別ロック・期限なし） |
| REQ-C-006 | AC-031・AC-032・AC-033・AC-034・AC-035・AC-125 | PA 1（`routing.ts`・`render-mode-select.ts`・`render-admin-app.ts`）／DB 4.1（`get_team` の `mode`） |
| REQ-C-007 | AC-036・AC-037・AC-038・AC-039・AC-040・AC-041・AC-042・AC-043 | PV2 2.2（`PracticeSyncService`・`PracticeQueueStore`）・3／PA 2（`SaveStatusBar`・アップロード系の削除）／DB 6（`practice_*`）・（DB 4.2 は Realtime 版数） |
| REQ-C-007 | AC-128・AC-134 | DB 6（`practice_save_round`・`practice_set_result` の後勝ち）／TA 2.1（`LegacyStorageCleaner`） |
| REQ-C-008 | AC-044・AC-045・AC-046・AC-047 | PV2 1（`PracticeRecord`・`PlayDate`）／PA 2（練習会タブの撤去）／DB 5（行単位テーブル） |
| REQ-C-008 | AC-129・AC-130・AC-138・AC-141 | PV2 1.2（`PracticeRoundNumber`。保持＝1万試合の古い順削除は**サーバーだけ**。クライアントに `PracticeRetention` は作らない）／DB 6（`practice_save_round` の古い順削除・`practice_clear_all`。pgTAP `13_practice_v2` で検証）／PA 2（全消去の確認） |
| REQ-C-009 | AC-048・AC-049・AC-050・AC-051・AC-052・AC-053・AC-054 | PV2 1.3（`setParticipation`・`appendRound`）・1.4／PA 2（`ParticipationToggle`・「次の試合を組む」） |
| REQ-C-009 | AC-118・AC-119・AC-120・AC-121・AC-135・AC-137・AC-144 | PV2 1.3（`setAllParticipation`・`importMembers`）・1.4（固定ペア相手の不参加）／DB 6（`practice_upsert_member` の既定・`practice_import_members`）／PA 2（名簿の一括操作・コート数入力） |
| REQ-C-010 | AC-055・AC-056・AC-057・AC-058・AC-059・AC-060・AC-122 | PA 2（`render-practice-settings.ts`）／PV2 1.3・1.4（参加者のみ・設定の保持）／DB 6（`practice_set_member_settings`） |
| REQ-C-011 | AC-061・AC-062・AC-063・AC-064・AC-065 | PA 2（`gender-buttons.ts`・`render-practice-roster.ts`）／PV2 2.3（CSV 取込の維持） |
| REQ-C-012 | AC-066・AC-067・AC-068・AC-069・AC-070・AC-071・AC-072・AC-073・AC-074 | DR 1〜3／PV2 1.2（`MatchResult`）／PA 2（`render-practice-play.ts`） |
| REQ-C-012 | AC-103・AC-104・AC-105 | DR 1（範囲 0〜30・ホイール・ドラッグ）・3（結果を消す）／DB 6（`RESULT_OUT_OF_RANGE`・`practice_clear_result`） |
| REQ-C-013 | AC-075・AC-076・AC-077・AC-078・AC-079・AC-080 | PVW 3（`render-practice-today.ts`・`render-practice-standings.ts`）／PV2 4／DB 6（`get_practice_view`） |
| REQ-C-013 | AC-131・AC-132・AC-139・AC-140 | DB 6（JST の今日・全期間 `standings`・`current_round`）／PV2 4（名前候補は名簿の全員・不参加の表示） |
| REQ-C-014 | AC-081・AC-082・AC-083・AC-084・AC-085 | PVW 3（`paddle-icon.ts`）／DEV 1〜2／TA 3（開発者の認可）／DB 3（`dev_pin`・ハッシュ）／REL 2（PIN の投入・混入検査） |
| REQ-C-014 | AC-115・AC-116・AC-117・AC-143 | DB 3（10分ロック）／DEV 1（メモリ内のみ）／PVW 3（`PaddleTapCounter`・全画面のヘッダー） |
| REQ-C-015 | AC-086・AC-087・AC-088・AC-089・AC-090・AC-091・AC-092・AC-093・AC-133 | DEV 1〜2／TA 3／DB 4.3（`dev_*`）／TA 1（`ShareLinkBuilder`） |
| REQ-C-016 | AC-094・AC-095 | PA 1（`render-share.ts`・`share-url.ts`）／TA 1（`ShareLinkBuilder`） |
| REQ-C-017 | AC-096・AC-097・AC-098・AC-099 | DB 4.2・5・権限（チーム越えの拒否・RLS）／TST 1・4（`check:dist` の差分・pgTAP）／REL 3（`check-secret-leak.mjs`）／PA 3（コントラスト） |
| REQ-C-018 | AC-100・AC-101・AC-102 | PA 1（交流戦の画面は変更なし）／PVW 3（`render-home` ほか変更なし）／TST 3（維持する試験）・REL 2（スモーク） |

## インターフェース影響サマリ

詳細（検索結果の件数）は [delta-design-existing-changes.md](./delta-design-existing-changes.md) 2章。

| 区分 | 内容 |
|---|---|
| ポート（シグネチャ変更） | `AdminCommandGateway`（13操作・第1引数 `AdminToken`）・`EventRepository`／`MatchTableRepository`（先頭に `TeamId`）・`EventChangeNotifier.start(team, listener)`・`ParticipantNameStore`（`teamId` 付き）・`AdminPinStore`→`AdminTokenStore` |
| 廃止 | `PracticeSession` ほかの練習会の型（ドメイン7）・`PracticeSessionRepository`・`PracticeSessionStore`・`PracticeUploadGateway`・`PracticeRemoteService`・`SessionStorageAdminPinStore`・旧 RPC（`admin_verify_pin`・`admin_replace_roster`・`admin_replace_match_table`・`admin_rename_slot`・`admin_open_slot`・`admin_upload_practice_session`・`admin_delete_practice_session`・`list_practice_sessions`・`get_practice_session`・`get_practice_records`） |
| 新規（ポート） | `TeamReader`・`PracticeViewReader`・`PracticeStateReader`・`PracticeCommandGateway`・`PracticeQueueStore`・`ConnectivityMonitor`・`TeamStore`・`DevGateway` |
| RPC（署名変更） | `get_snapshot(p_team_id, p_event_id)`、`admin_*` 10本（`p_token`） |
| RPC（新規） | `get_team`・`get_practice_view`・`team_login`・`team_logout`・`admin_set_mode`・`practice_*` 書き込み11本（`practice_set_all_participation` を含む）＋`practice_get_state`・`dev_*` 6本 |
| 保存領域 | 新規: `pickle.viewer.team.v1`・`pickle.viewer.selectedName.v2`・`pickle.admin.session.v1`・`pickle.admin.practiceQueue.v1.<teamId>`・`pickle.admin.lastTeamId.v1`。削除: `pickle.admin.pin.v1`（sessionStorage）・`pickle.viewer.selectedName.v1`・`pickle.practice.*` |
| 後方互換 | **すべてなし**。旧 QR（`?team=` なし）はチームの記憶のない端末でエラー（AC-015）。DB 適用〜フロント配信の間、旧フロントは動かない（D2） |
| 変更なし（確認済み） | 交流戦のドメイン、ペア決めのアルゴリズム、`ViewerHomeQuery`・`round-navigation`・`VisibilityNotifier`、`read-query.ts`・`json-reader.ts`・`supabase-client-factory.ts`・`supabase-error-translator.ts`、CSV 取込（`RosterCsvReader`・`RosterCsvParser`）、`private.touch_event` ほかの補助関数 |

## 更新が必要な設計資料（既存設計書は直接変更していない。反映は Step12 の doc-sync）

| 資料 | 反映する差分 |
|---|---|
| `user-requirements.md`・`usecases/`（usecase-list.md ほか） | [delta-user-requirements.md](./delta-user-requirements.md) |
| `system-requirements.md`・`dev-environment.md` | [delta-system-requirements.md](./delta-system-requirements.md)（dev-environment は 3 章） |
| `gui-design.md`・`function-spec-admin-page.md`・`function-spec-viewer-page.md`（関数仕様書への影響は delta-gui-design.md 7.6） | [delta-gui-design.md](./delta-gui-design.md)・本書の presentation-admin／viewer／dev-page／drum-roll |
| `ubiquitous-language.md`・`layered-architecture.md` | [delta-ddd-modeling.md](./delta-ddd-modeling.md) |
| `object-design-*.md`（admin-page／viewer-page／shared-logic の application・infrastructure・domain。新規 dev-page の object-design） | [delta-object-design.md](./delta-object-design.md)・本書の team-auth・practice-v2 |
| `infra-interface-design.md` | [delta-infra-interface.md](./delta-infra-interface.md)・本書の db-migration |
| `program-structure.md` | [delta-program-structure.md](./delta-program-structure.md)・本書の existing-changes（`scripts/print-set-dev-pin-sql.mjs` の追加を含む） |
| `doc-index.md`・`README.md`・`.env.example`・`docs/operations-checklist.md`・`docs/release-team-cutover.md`（新規） | 本書の release 5章 |

## 分割ファイル一覧（10件）

team-auth・db-migration・practice-v2・presentation-admin・presentation-viewer・dev-page・drum-roll・existing-changes・tests・release（上記の各リンク）。

## delta 7本との整合の記録（Step2 での補正）

| # | 補正 | 場所 |
|---|---|---|
| 1 | `pickle.admin.lastTeamId.v1`（直近のログインのチームID）を保存領域の表に追加（D-T10） | delta-infra-interface.md 4.7 |
| 2 | 開発者PINの投入手順に `scripts/print-set-dev-pin-sql.mjs`（環境変数 `DEV_PIN_VALUE` → 標準出力）を追記（D-T07） | delta-infra-interface.md 4.3・delta-program-structure.md 6章 |

## 懸念事項

- **（Step5）切替の失敗時**: 適用前の失敗は何も適用されない（旧スキーマのまま）。適用後のフロントの失敗は前進の修正。単一トランザクションの挙動（Supabase CLI が1ファイルを1トランザクションで適用すること）は、CI の移行リハーサルの「途中失敗」ケースで検証する。`begin;`／`commit;` は部分適用の有無によらず常に明示する（delta-design-db-migration.md 1章）。
- **（Step5）PENDING-001（DB 試験の CI 化）は `db-test` ジョブで解消する方針**。実装時に `supabase start` の所要時間（初回のイメージ取得）と、統合試験が読む環境変数名を確認する。
- **（Step5）`bcryptjs` を devDependency に追加する**（開発者PINのハッシュ生成。配信物には入らない。`check:dist` で dist に含まれないことを確認）。
- サブエージェントを使えず作成者が QA を兼ねるため独立性がない。Step4 の QA レビューで、分割10ファイルと delta 7本の整合を独立に検証すること。
- `src/` の実装本体は、ファイル名・署名・公開メソッドの確認にとどめ、全行は読んでいない（`practice-workspace.ts`・`pairing-context.ts` の冒頭ほか）。`PairingContextBuilder` の添字の写像（D-T09）・`render-practice-dialog.ts` の内容・`SupabaseEventChangeNotifier` の実装は、実装 WF で実体に合わせて確定する。
- **（Step5）匿名による失敗ロックの誘発（DoS）は仕様として受容**（delta-infra-interface.md I-16）。対策は強い PIN（12文字以上）の推奨表示とロックの手動復旧手順（delta-design-release.md 7章）。`delta-program-structure.md` の `private.set_dev_pin(...)` の記述は `set_dev_pin_hash` へ修正済み（Step5 2回目の担当B。残っていないことは QA で確認する）。
- 実機確認が必要な未確認事項: postgres_changes の `filter` が主キー付け替え後の `app_state` で動くこと、`team_login` の応答時間の一定性、1万試合の `standings` 集計時間、SQL Editor の履歴削除手順（delta-infra-interface.md 6章）。
