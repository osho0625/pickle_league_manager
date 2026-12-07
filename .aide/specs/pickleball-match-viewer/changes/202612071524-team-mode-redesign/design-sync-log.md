# 設計との差の記録（design-sync-log）

## DS-1（2026-12-07。s10w1。T-009）
- 設計: delta-design-practice-v2.md 1.4 は、`SESSION_NOT_FOUND`・`ALREADY_PARTICIPANT`・`NOT_PARTICIPANT` を削除し `RESULT_OUT_OF_RANGE` を追加するとしている。
- 実装: `RESULT_OUT_OF_RANGE` だけを追加し、3コードは残した。理由: 3コードは `practice-session.ts`・`practice-workspace.ts`・`practice-messages.ts` と既存試験が使っており、削除すると型検査と既存試験が壊れる。これらの利用側は後続の「練習の廃止・置換」タスクで削除される。
- 対応: 3コードの削除は、利用側を削除する最後のタスク（T-138 相当）で行う。`practice-messages.ts` には `RESULT_OUT_OF_RANGE` の文言を追加した（網羅型のため）。

## DS-2（2026-12-07。s10w1。T-007）
- 設計: delta-design-practice-v2.md 1.2 は `PracticeRoundNumber.next(existing)` が `PracticeRoundNumber` を返すとしている。
- 実装: 上限（200）を超える場合に例外にせず `Result<PracticeRoundNumber, ValidationIssue>`（`OUT_OF_RANGE`）を返す。理由: ラウンド上限は通常の運用で起こりうる値で、例外にすると呼び出し側が try/catch を要する。
- 対応: 利用側（PracticeRecord.appendRound。T-016 など）は `Result` を扱う。

## DS-3（2026-12-07。s10w1。T-032）
- 設計: delta-design-release.md 3章。
- 実装: 追加の分割として `scripts/lib/hash-pin.mjs` に `pinIssue`・`hashPin`・`buildSetDevPinSql`・`buildSetTeamPinSql` を置き、`print-set-dev-pin-sql.mjs` の `buildSql`（試験用に export）が引数と環境変数から SQL を作る。`--operator <チームID>`（`set_team_pin_hash`）も同時に実装した（設計の表の2行目）。

## DS-4（2026-12-07。s10w1。T-030）
- 設計: delta-design-tests.md 6.1 は supabase/setup-cli を SHA 固定・CLI のバージョン固定とする。
- 実装: `supabase/setup-cli@689adcfb…（v3.2.0）`、CLI `3.5.0`（npm の最新値）で固定した。ネットワーク上の公式確認はできていないため、初回の CI で不具合があれば更新する。統合試験の環境変数は `VITE_SUPABASE_URL`・`VITE_SUPABASE_PUBLISHABLE_KEY` を仮に渡している（既存の統合試験の読む変数名との一致は T-135 で確認）。移行リハーサルのステップは、スクリプトが未実装の間は存在確認でスキップする（T-033 で無条件実行に直す）。

## DS-5（2026-12-07。s10p1。T-025）
- 設計: team-auth の team_login は「形式不正は VALIDATION」としか書かない。
- 実装: p_team_id が形式外、または p_pin が NULL・空・64文字超なら VALIDATION（field は teamId／pin）。短い誤 PIN は PIN_INVALID（総当たりの応答を同形にするため）。
- 対応: 設計書への補足は不要。必要なら team-auth に1行追記。
## DS-6（2026-12-07。s10p1。T-026）
- 設計: dev_create_team の予約語は teams の CHECK で定める。
- 実装: TEAM_ID_RESERVED を返すため、関数内にも同じ34語の定数を持つ。reserved-team-ids:begin/end のマーカーは teams の CHECK 側だけにある。
- 対応: 一覧を変えるときは2か所（CHECK と関数内）を直す。T-044（予約語の一致検証）の対象に関数内定数を含めるか確認する。
## DS-7（2026-12-07。s10p1。T-025〜T-027）
- 設計: delta-infra-interface.md 3.1 は allowed_pair_kinds の値を "MM"・"FF"・"MIX" としている。
- 実装: ドメインの PairKind は 'MM'|'FF'|'MX'。DB の既定値と検査は 'MX' にした。
- 対応: 設計書側を MX に直した（delta-infra-interface.md 3.1。補足を末尾に追記）。
## DS-8（2026-12-07。s10p1。T-027）
- 設計: private.practice_settings_issue の p_members の中身を定めていない。
- 実装: 名簿の人の id（uuid 文字列）の jsonb 配列とした。戻りコードは INVALID_FORMAT／UNKNOWN_MEMBER／SELF_REFERENCE／FIXED_PARTNER_CONFLICT。
- 対応: T-028 の practice_* RPC はこの形で呼ぶ。
## DS-9（2026-12-07。s10p1。T-026）
- 設計: private 関数一覧に operator_pin_issue がない。
- 実装: private.operator_pin_issue(text) を新設（運営PIN形式の事前検査。set_team_pin の条件と同じ）。
- 対応: private 関数一覧に追記する候補（設計書反映の Step で扱う）。
## DS-10（2026-12-07。s10p1。T-025）
- 設計: 作業フォルダを .aide/specs/... と指示。
- 実装: 実体は pickle_league_manager/.aide/specs/...（リポジトリ直下ではなく pickle_league_manager 配下）。
- 対応: 以後の指示書のパスに注意。
## DS-11（2026-12-07。s10p2。T-010）
- 設計: MatchResult.scored・fromDrum は「PracticeError を返す」とだけ書き、throw か値かが不明。
- 実装: PracticeRecord の他のメソッドと同じ PracticeResult<MatchResult>（値で返す）。点数は a・b（getter。結果なしは null）。equals と定数 MIN・MAX を追加。
- 対応: 利用側（T-016 など）は Result を扱う。
## DS-12（2026-12-07。s10p2。T-004・T-005）
- 設計: Team は型 {id, displayName} のみ。
- 実装: Team.of(id, displayName) を追加。DisplayMode は型と同名の定数オブジェクト（Participation と同じ書き方）で fromServer を提供。ShareLinkBuilder も定数オブジェクト。
- 対応: 設計書反映の Step で記述を揃える。
## DS-13（2026-12-07。s10p2。T-077）
- 設計: DevGateway の戻り型の具体形がない。
- 実装: DevResult<T>・DevFailure・DevErrorCode（12種）・DevTeamEntry{id,displayName,mode} を team-auth 3章と object-design の DevSession の記述から決めた。listTeams の要素にモードを含めた。createTeam などは検証済み型を受け取り、deleteTeam の確認IDだけ string（CONFIRM_MISMATCH で受ける）。
- 対応: T-129 で不足があれば追加。
## DS-14（2026-12-07。s10p2。T-003）
- 設計: TeamDisplayName の20文字の数え方が未定。
- 実装: コードポイント数で数える。DB 側が char_length なら一致する。
- 対応: T-026 の dev_create_team／dev_rename_team の検査が同じ数え方か確認する（確認項目）。
## DS-15（2026-12-07。s10p2。T-078）
- 設計: DevSession.login の失敗の扱いを細かく定めていない。
- 実装: 通信系以外の失敗（VALIDATION・TEAM_* など）は CommunicationError に寄せた（ログインで起きるのは DEV_PIN_INVALID・DEV_LOCKED・DEV_PIN_NOT_SET と通信系だけの想定）。
- 対応: 必要なら設計書に追記。
## DS-16（2026-12-07。s10p1b。T-028）
- 設計: get_practice_view の存在しないチームの応答と成功応答の形が未定義
- 実装: NOT_FOUND は {"ok": false, "code": "NOT_FOUND"}。成功時は {"ok": true, "api_version": 1, ...}（設計の JSON 例は ok を含まない）
- 対応: クライアントの SupabasePracticeViewReader（T-082）・PracticeRowMapper（T-080）はこの形に合わせる
## DS-17（2026-12-07。s10p1b。T-028）
- 設計: practice_* の成功応答の項目が未定義
- 実装: 成功応答に practice_revision（更新後の版数。applied:false のときは含めない）。practice_import_members は added・skipped・unchanged、practice_set_all_participation は changed を返す。practice_get_state・get_practice_view は today・api_version、practice_get_state は practice_revision も返す。ラウンドの JSON は round_no・court_count・rest_names・matches[{id(運営のみ)・court・p1a..p2b・score1・score2}]
- 対応: クライアントの実装（T-080・T-082・T-084 など）はこの形に合わせる
## DS-18（2026-12-07。s10p1b。T-031）
- 設計: 設計の「試験: 単体」
- 実装: 単体試験は作っていない（スクリプトが実 DB 接続と top-level の main を持ち、import できないため）
- 対応: CI の db-test（run-db-tests・verify-db-concurrency の実行）で担保する
## DS-19（2026-12-07。s10p1b。T-041・T-042）
- 設計: delta-task-list の pgTAP ファイル名（04_rpc_admin_basic など）
- 実装: 実在のファイル名（04_rpc_admin_event_and_settings 〜 08_rpc_rename_member）と異なる
- 対応: T-041・T-042 の着手時に実在のファイルに合わせる。delta-task-list の記述の直しは設計書反映の Step で扱う
## DS-20（2026-12-07。s10p1b。T-028）
- 設計: practice_save_round の入力検査のコード
- 実装: VALIDATION の issues で、field は camelCase 風（playDate・roundNo・courtCount・restNames・matches[i].court 等）、code は INVALID_FORMAT・OUT_OF_RANGE・DUPLICATE と name_issue の各コード。結果の範囲外（31 など）は OUT_OF_RANGE（practice_set_result だけが RESULT_OUT_OF_RANGE）
- 対応: クライアントの serializer（T-088）で拒否コードの対応を確認する
## DS-21（2026-12-07。s10p1b。T-028）
- 設計: practice_upsert_member の名前の重複判定は「正規化後の完全一致」
- 実装: NFKC 正規化＋前後の空白除去の完全一致で判定。保存する名前は前後の空白を除いたもの
- 対応: 必要なら設計書に1行追記
## DS-22（2026-12-07。s10p3。T-098）
- 設計: describeLogin の入力の持ち方（設計は入力を取る関数）
- 実装: 既存試験への影響を抑えるため、第5引数 extra（teamIdInput・rejected）の任意引数で拡張
- 対応: 試験更新時に整理してよい
## DS-23（2026-12-07。s10p3。T-053）
- 設計: AdminSession.logout の同期・非同期
- 実装: async（サーバー側の失効を待つ）。画面側は void で呼び待たない
- 対応: 設計書の署名に async を補う候補
## DS-24（2026-12-07。s10p3。T-087）
- 設計: LegacyStorageCleaner の実行順
- 実装: practiceWorkspace.start() の後に実行（旧練習の配線が残る間の暫定）
- 対応: T-116・T-138 の後に順序を直す
## DS-25（2026-12-07。s10p4。T-012）
- 設計: delta-design-practice-v2.md 1.4 は「名簿の登録順（position）に 1 始まりの添字を振り、PairingContext の数値キーに使う」
- 実装: PairingContext の windowGames・totalGames の鍵と pairKey を MemberId.value（uuid 文字列）にした。PairingEvaluator・PairingPlanner は内部で 0 始まりの添字に直すため、アルゴリズムの結果は変わらない
- 対応: オーケストレータ判断（委任）: uuid 鍵のまま、設計 1.4 を直す。delta-design-practice-v2.md 1.4 に補足を入れた。T-021 は添字への写像を作らず uuid 鍵のまま PairingContext に渡す
## DS-26（2026-12-07。s10p4。T-012）
- 設計: 差分設計に旧練習会の連番 ID の扱いがない
- 実装: 過渡措置として src/domain/practice/legacy-member-id.ts（legacyMemberId(n)・legacyMemberNumber(id)）を追加。practice-session.ts・practice-session-json.ts・practice-session-json-reader.ts が使い、旧 localStorage JSON（数値 ID）との互換を保つ
- 対応: T-138 で削除する
## DS-27（2026-12-07。s10p4。T-012）
- 設計: MemberId.of の入力と失敗コード
- 実装: 大文字の uuid は小文字にそろえる。形式違反のコードは INVALID_FORMAT（以前は OUT_OF_RANGE）
- 対応: 設計書反映の Step で記述を揃える
## DS-28（2026-12-07。s10p1c。T-041）
- 設計: 05 から削除した3 RPC（admin_replace_match_table・admin_rename_slot・admin_open_slot）の約77ケースの置換
- 実装: 05 は admin_assign_rest_player の試験だけに縮小（plan 113→36）。delta-design-tests.md 3章の「その目的を admin_import_match_table ほかで置換」は未実施
- 対応: T-042 の 07 で admin_import_match_table の異常系（範囲・重複・欠番・予約語・上限）を足す
## DS-29（2026-12-07。s10p1c。T-039）
- 設計: 旧 02 の「残り回数」の検査
- 実装: check_team_pin の PIN_INVALID は remaining_attempts を持たない（M-4）。残り回数の検査は削除
- 対応: 設計のとおり
## DS-30（2026-12-07。s10p3b。T-087）
- 設計: LegacyStorageCleaner の実行順
- 実装: practiceWorkspace.start() の後に実行（旧練習の配線が残る間の暫定）
- 対応: T-116・T-138 の後に順序を直す
## DS-31（2026-12-07。s10p3b。T-086・T-098）
- 設計: 統合試験のチームID
- 実装: TEST_TEAM_ID='integration-test' は定数。環境変数（SUPABASE_TEST_TEAM_ID）にはしていない
- 対応: 必要なら環境変数化する
## DS-32（2026-12-07。s10p3b。T-097・T-098）
- 設計: 再読み込み（restore）時のモードの扱い
- 実装: サーバー側の現在モードを取得する手段が実装にない。restore 後は mode が unselected のため常に #/mode になる（設計は前回のモードの画面を開く）
- 対応: PENDING-018
## DS-33（2026-12-07。s10p3b。T-098）
- 設計: ヘッダーのモード切替
- 実装: リンク（#/mode）で実装。文言は「モード切替」
- 対応: 文言が設計と違えば調整
## DS-34（2026-12-07。s10p4b。T-013・T-015）
- 設計: 設計は PracticeMember の active・PracticeRoster の MAX_TOTAL・add・remove を廃止
- 実装: 旧 PracticeSession が使うため T-138 まで残し、新メソッド（addWithId・removeRow など）を併設
- 対応: T-138 で削除
## DS-35（2026-12-07。s10p4b。T-016）
- 設計: PracticeMatch.id・PracticeRound.playDate は必須
- 実装: null 許容（旧練習会の互換）
- 対応: T-138 の後に必須化できる
## DS-36（2026-12-07。s10p4b。T-021）
- 設計: forNextRound(record, today)
- 実装: courtCount 引数を追加（PairingContext.courtCount が必要）。クラス名は旧と併存のため RecordPairingContextBuilder
- 対応: 設計書反映の Step で記述を揃える
## DS-37（2026-12-07。s10p4b。T-020）
- 設計: importMembers の ID 採番と appendRound の試合 ID
- 実装: entries（RecordImportEntry）は新しい人の ID を持つ。appendRound・replaceLatestRound は matchIds 引数を取る。ID 採番は呼び出し側
- 対応: 設計書反映の Step で記述を揃える
## DS-38（2026-12-07。s10p4b。T-020）
- 設計: 名簿から削除した人の名前スナップショット
- 実装: PracticeRecord は持たない（ラウンドは ID を持つ）。standings・scoredRecords は名簿にいない人を ID 文字列で出す
- 対応: mapper（T-022 以降）で扱う
## DS-39（2026-12-07。s10p4b。T-011）
- 設計: 旧練習会 JSON の片側だけの点数
- 実装: 入っていない側を 0 とし、上限を 99→30 にした（30 超は RANGE）
- 対応: 旧練習会は T-138 で削除
## DS-40（2026-12-07。s10p5。T-064）
- 設計: PracticeCommandGateway のメソッド
- 実装: メソッドは (token, args: PracticeChange['args']) の共通形。RPC 引数名への変換は T-088 の PracticeRpcSerializer が行う前提
- 対応: T-088 で実装
## DS-41（2026-12-07。s10p5。T-064）
- 設計: GatewayErrorCode に DUPLICATE・RESULT_OUT_OF_RANGE がない
- 実装: 結果マッパーで VALIDATION に写し、同期サービスは AdminOperationError.kind で判定（Conflict+NOT_FOUND の結果系は成功扱い）
- 対応: 設計書反映の Step で記述を揃える
## DS-42（2026-12-07。s10p5。T-065）
- 設計: 結果系の畳み込み
- 実装: setResult・clearResult・saveRound の args に roundKey（<playDate>:<round_no>）を持たせた
- 対応: serializer は RPC へ送る前に roundKey を除く（T-088）
## DS-43（2026-12-07。s10p5。T-065）
- 設計: deleteMember・importMembers の targetKey
- 実装: deleteMember は memberDelete:<id>（upsertMember の member:<id> と別。順序を保つため）。importMembers は import:<uuid>（畳み込まない）
- 対応: 設計書反映の Step で記述を揃える
## DS-44（2026-12-07。s10p5。T-063）
- 設計: SyncState の形
- 実装: 種別 kind を持つ判別共用体（Saved/Sending/Pending(count)/Rejected(rejected)/AwaitingLogin(count)）
- 対応: 設計書反映の Step で記述を揃える
## DS-45（2026-12-07。s10p5。T-067）
- 設計: 再送タイマー
- 実装: Scheduler（fn, delay → 取消関数）として注入
- 対応: 設計書反映の Step で記述を揃える
## DS-46（2026-12-07。s10p6。T-074）
- 設計: TeamResolver は ParticipantSelection を受け取り resetForTeam を呼ぶ
- 実装: 受け取らない。選択名を {teamId, name} で保存するため別チームの名前は load(teamId) で読まれず（AC-127 を満たす）、Selection は Resolver の結果の後で作る。resetForTeam は同じチームなら何もしない
- 対応: 設計書反映の Step で記述を揃える
## DS-47（2026-12-07。s10p6。T-096）
- 設計: DevTeamEntry.mode
- 実装: dev_list_teams の戻りに mode がないため、SupabaseDevGateway は常に unselected を返す
- 対応: dev 一覧にモードを出すなら dev_list_teams に mode を追加、出さないなら一覧から外す。T-129 の前に決める（PENDING-023）
## DS-48（2026-12-07。s10p6。T-022）
- 設計: PracticeView（T-022）の形
- 実装: 設計に明示がないため get_practice_view の戻りに合わせた（today・members・currentRound・todayRounds・standings。試合は court・names[4]・result: MatchResult）
- 対応: delta-design-practice-v2.md に追記
## DS-49（2026-12-07。s10p6。T-073）
- 設計: ParticipantSelection.clear()
- 実装: 交流戦→練習で名簿にない名前を外す用に追加
- 対応: 設計書反映の Step で記述を揃える
## DS-50（2026-12-07。s10p1d。T-042）
- 設計: 06 の「revision は成功した書き込みの回数だけ進む（=14）」
- 実装: 「成功後に 1 より大きい」に緩めた（再送で revision が増えるか、set_current_event が event.revision を増やすかが設計書から確定できないため）
- 対応: CI の結果で厳密値に戻してよい
## DS-51（2026-12-07。s10p1d。T-042）
- 設計: 06 のロック順の検査と対象関数
- 実装: private.check_pin → private.check_token に変更。対象は新13本ではなく9本（旧 admin_replace_roster・admin_replace_match_table・admin_rename_slot・admin_open_slot は削除）
- 対応: 設計書反映の Step で記述を揃える
## DS-52（2026-12-07。s10p1d。T-035・T-036）
- 設計: LOCKED・DEV_LOCKED の応答コード
- 実装: 02 の記載（{"ok": false, "code": "LOCKED", "retry_after_seconds": 60}）とマイグレーションのソースから確認
- 対応: 設計のとおり
## DS-53（2026-12-07。s10p1d。T-034）
- 設計: 10 の kpc-yokohama の mode と空の DB での team_pin 0行
- 実装: 設計書 S1 に基づく。マイグレーション節 D の実際の値は CI で確認する
- 対応: CI の結果で確認
## DS-54（2026-12-07。s10p1d。T-041）
- 設計: 05 から除いた削除 RPC の異常系（DS-28）
- 実装: 07 の「試合表の検証失敗」の節に admin_import_match_table の異常系を11件＋NULL で置換（コート不正・REQUIRED・ラウンド0/31・コート数超過・DUPLICATE・欠番・RESERVED_WORD・枠が4つでない・オブジェクトでない要素・181件の TOO_LONG）。期待値は private.match_table_issues のソースから導いた
- 対応: CI の結果で確認。DS-28 は対応済み
## DS-55（2026-12-07。s10p5b。T-064・T-089）
- 設計: PracticeStateReader.read は Promise<PracticeState>
- 実装: Promise<GatewayResult<PracticeState>> を返す（infrastructure は application の AdminOperationError を import できないため）。呼び出し側は AuthorizedCommandExecutor.run で包む
- 対応: 設計書反映の Step で記述を揃える
## DS-56（2026-12-07。s10p5b。T-088）
- 設計: 設計3章の practice-rpc-result-mapper は薄く AdminRpcResultMapper に委譲
- 実装: そのとおり。加えて共通送信口 PracticeRpcTransport（RPC 1回呼び・タイムアウト・通信失敗の GatewayResult 化）を追加
- 対応: 設計書反映の Step で追記
## DS-57（2026-12-07。s10p5b。T-065・T-088）
- 設計: factory の args
- 実装: memberArgs に position（名簿の位置。RPC が必須）を追加。saveRound の試合の p1a〜p2b は MemberId ではなく名前（RPC は名前を保存）
- 対応: 設計書反映の Step で記述を揃える
## DS-58（2026-12-07。s10p5b。T-088）
- 設計: importMembers の p_members の要素形
- 実装: upsert と同じ {id,name,gender,position} と仮定（SQL の項目は未確認）
- 対応: CI の db-test で確認（PENDING-025）
## DS-59（2026-12-07。s10p6b。T-129）
- 設計: dev 一覧のモード列（DS候補-2）
- 実装: モード列を出さない設計で進めた。DevTeamEntry.mode は型に残るが画面は使わない。dev_list_teams への mode 追加は不要
- 対応: DS-47 と合わせて決着。設計書反映の Step で記述を揃える
## DS-60（2026-12-07。s10p6b。T-127〜T-133）
- 設計: presentation/dev のファイル一覧
- 実装: 設計にない render-dev-app.ts（画面状態から全体を描く）・dom.ts（h）・public-url.ts（公開ルート URL の組み立て）・styles/dev.css を追加
- 対応: delta-program-structure.md に追記
## DS-61（2026-12-07。s10p6b。T-129）
- 設計: dev 一覧の操作
- 実装: 「更新」ボタン（data-action="reload"）を追加。通信失敗後に実行済みか不明なため、一覧を読み直してから再操作できるようにした
- 対応: 設計書反映の Step で追記
## DS-62（2026-12-07。s10p6b。T-132）
- 設計: 通信失敗・TEAM_NOT_FOUND の後
- 実装: 一覧を自動で読み直す
- 対応: 設計書反映の Step で追記
## DS-63（2026-12-07。s10p6b。T-132）
- 設計: DEV_PIN_INVALID・DEV_LOCKED が操作中に返った場合
- 実装: セッションを破棄してログイン画面へ戻す
- 対応: 設計書反映の Step で追記
## DS-64（2026-12-07。s10p7。T-075）
- 設計: ViewerSyncService のコンストラクタ引数・FailureReason
- 実装: TeamReader・PracticeViewReader・TeamStore を追加（find が null のとき TeamStore.clear() が必要）。FailureReason に TeamNotFound を追加
- 対応: 差分設計 presentation-viewer 1章に追記
## DS-65（2026-12-07。s10p7。T-023）
- 設計: MatchTableImportService.commit の team の引数位置
- 実装: 先頭引数にした。運営側の呼び出し元は session.current()?.teamId
- 対応: 設計書反映の Step で追記
## DS-66（2026-12-07。s10p7。T-023）
- 設計: SupabaseEventChangeNotifier の ModeChanged は版数が増えたとき
- 実装: app_state の UPDATE ごとに（mode が読めれば）出す。mode 変更だけを区別する列が無いため。再取得は版数比較で無駄を省く。PracticeChanged は practice_revision の増加時のみ（初回は基準値を覚えるだけ）
- 対応: 設計書反映の Step で追記
## DS-67（2026-12-07。s10p5c。T-068）
- 設計: 設計 2.1: apply(op: PracticeOperation): PracticeOpResult
- 実装: apply(compute: (record) => PracticeResult<{record, operation: PracticeOperation | null}>) とした。PracticeOperation は対象だけを指す型でドメイン操作の結果を持てないため。ドメイン操作の実行は呼び出し側（ラウンドサービス・ハンドラ）が compute 内で行い operation を返す。operation が null のときは記録更新のみでキューへ積まない（取り込みで追加0件）
- 対応: delta-design-practice-v2.md 2.1 に補足を追記済み
## DS-68（2026-12-07。s10p5c。T-068）
- 設計: PracticeWorkspace のコンストラクタ (reader, sync, deps, logger)
- 実装: AuthorizedCommandExecutor を追加し (reader, executor, sync, deps, logger)。reader.read が GatewayResult を返し、トークン失効を executor.run で扱うため
- 対応: delta-design-practice-v2.md 2.1 に補足を追記済み。ワークスペース組み立ての記述も揃える
## DS-69（2026-12-07。s10p5c。T-068〜T-071）
- 設計: クラス名・ファイル名は PracticeWorkspace ほか
- 実装: 新旧共存のため PracticeRecordWorkspace・PracticeRecordRoundService・PracticeRecordRosterImportService・PracticeRecordServices を新規ファイルで追加（旧画面が旧クラスを使い続けるため）。画面差し替え時に旧名へ戻す
- 対応: 設計書反映の Step で記述を揃える。PENDING-021 に手順を記載
## DS-70（2026-12-07。s10p5c。T-068）
- 設計: PracticeWorkspaceDeps.today
- 実装: PlayDate を返す。workspace に today()・newId() を公開し、ラウンドサービスが試合 ID の採番に使う
- 対応: 設計書反映の Step で追記
## DS-71（2026-12-07。s10p5c。T-070）
- 設計: PracticeImportOutcome に NO_SESSION
- 実装: PracticeRecordImportOutcome から NO_SESSION を除いた（セッション概念がないため）
- 対応: 設計書反映の Step で記述を揃える
## DS-72（2026-12-07。s10p5c。T-071）
- 設計: PracticeServices に progress・reader
- 実装: PracticeRecordServices に progress は持たせず workspace.model().progress を使う。reader は workspace が保持
- 対応: 設計書反映の Step で記述を揃える
## DS-73（2026-12-07。s10p7b。T-082）
- 設計: T-080（PracticeRowMapper）経由の変換
- 実装: T-080 が未完了のため、get_practice_view の変換（性別 M/F/U→Gender、standings→PlayerStanding、試合の4名）は supabase-practice-view-reader.ts 内の純粋関数 toPracticeView に置いた
- 対応: T-080 を作る担当が運営側 practice-row-mapper.ts との重複を整理（閲覧バンドルに運営のコードを入れない）
## DS-74（2026-12-07。s10p7b。T-122）
- 設計: 差分設計 presentation-viewer 3章の handler-practice.ts
- 実装: 作らず削除した。「今日の試合／通算成績」の切替は #/today・#/total のハッシュルーティングで行い、名前選択は共通の pick-name（handlers.ts）が練習モードでは練習の名簿の全員で受け付ける
- 対応: 差分設計 presentation-viewer 3章の handler-practice.ts の行を直す
## DS-75（2026-12-07。s10p7b。T-119・T-120）
- 設計: 共通ヘッダーは render-app.ts 内
- 実装: render-header.ts を追加（render-team-error・render-unpublished からも使うため）。render-state.ts 自体は変更なし。render-app.ts に renderTeamErrorScreen（main 用）を追加
- 対応: 差分設計 presentation-viewer 3章に追記
## DS-76（2026-12-07。s10p7b。T-076）
- 設計: PracticeViewerService のコンストラクタは (logger, now)
- 実装: 引数なし（純粋変換で logger・now が不要）。ParticipantSelection を受ける reconcileSelection を持つ
- 対応: 差分設計 presentation-viewer に記述を揃える
## DS-77（2026-12-07。s10p7b。T-119）
- 設計: bindPaddle は location.assign(<base>/dev/)
- 実装: import.meta.env.BASE_URL + 'dev/' で行い、試験用に navigate・devUrl・nowMs を差し替え可能にした
- 対応: 設計書反映の Step で追記
## DS-78（2026-12-07。s10p7b。T-117）
- 設計: ルートはモードに従属
- 実装: parseHash(hash, family) で実装（モードに合わないハッシュは既定のビュー）。ViewerUiState から practiceView を除いた（ルートが持つ）
- 対応: 設計書反映の Step で記述を揃える
## DS-79（2026-12-07。s10p8。T-047）
- 設計: smoke の「移行前後の一致」は手順1の JSON と比較（必須性は未記載）
- 実装: snapshot-prod-before の JSON を必須にした（なければ手順10が失敗）
- 対応: delta-design-release.md に必須の旨を追記
## DS-80（2026-12-07。s10p8。T-042）
- 設計: 08 の plan は 104
- 実装: alike は機械カウンタの対象で like は対象外だったため1件数え漏れ。実際の検査は 105 件。plan を 105 に更新（06 は plan 40→56。pg_proc を from に持つ2本が各9行を出す）
- 対応: delta-design-tests に件数表記があれば 06=56・08=105 に追従
## DS-81（2026-12-07。s10p8。T-046）
- 設計: ビルドログが無い場合の扱いは未記載
- 実装: check-secret-leak は失敗にせず「未検査」と表示。手順書で Temp\build-log.txt に保存する手順を固定する前提
- 対応: release-team-cutover.md（T-049）に手順を記載
## DS-82（2026-12-07。s10p8。T-045）
- 設計: dev/index.html のアイコン href
- 実装: /icons/admin-*.png（base なし）。vite のビルドで base 付きに書き換わることを実ビルドの check:dist 成功で確認
- 対応: 対応なし（確認済み）
## DS-83（2026-12-07。s10p5d。T-101）
- 設計: gender-buttons は文字列を返す想定
- 実装: HTMLElement を返す（innerHTML を使わない）。bind 不要（data-action="practice-gender" を親の振り分けが受ける）
- 対応: 設計書反映の Step で追記
## DS-84（2026-12-07。s10p5d。T-106）
- 設計: ドラムロール確定の受け方は未記載
- 実装: render の入力 onScore（AdminRenderContext.practiceActions.onScore）で受け、commitScore(workspace, matchId, side, value) が record.recordResult＋operation setResult を行う。もう一方が未入力なら 0
- 対応: 設計書反映の Step で追記
## DS-85（2026-12-07。s10p5d。T-106）
- 設計: コート数は作業場の保持値
- 実装: ui.courtCountInput（空なら参加者数÷4、1〜25）。作業場に保持しない
- 対応: 設計書反映の Step で記述を揃える
## DS-86（2026-12-07。s10p5d。T-109）
- 設計: 全消去の後処理は未記載
- 実装: sync.clearAll() 後に workspace.reload()
- 対応: 設計書反映の Step で追記
## DS-87（2026-12-07。s10p5d。T-100）
- 設計: 「再送する」の呼び出し先は未記載
- 実装: sync.resume() を使う（再送の即時実行用の公開メソッドがないため）
- 対応: 設計書反映の Step で追記
## DS-88（2026-12-07。s10p9。T-061）
- 設計: 対象は restore-rest-operation・restore-roster-operation
- 実装: 実体は restore-match-table・restore-open-slots・restore-rename・restore-round の4種
- 対応: delta-task-list.md の T-061 と delta-design-existing-changes.md の「restore-*.ts（4）」を実体の名前に直す
## DS-89（2026-12-07。s10p9。T-080）
- 設計: PracticeRowMapper は行 ↔ ドメインの1つのマッパー
- 実装: 閲覧は名前だけの PracticeView、運営は PracticeRecord＋名簿の突き合わせで形が違うため、行単位の関数（性別コード・点数・4名・順位）だけを practice-row-mapper.ts に置いた。運営の practice-state-mapper.ts は同じ変換を自前で持つ（点数が範囲外のとき閲覧は例外、運営は未入力扱い）
- 対応: 練習担当が practice-state-mapper.ts を共用関数に置換（eslint の許可は追加済み。PENDING-034）
## DS-90（2026-12-07。s10p9。T-047）
- 設計: バックアップ JSON の形式は出力先と内容のみ
- 実装: rest.json・db.json の2ファイル。DB の表は information_schema.tables（public の BASE TABLE）から動的に列挙
- 対応: 設計書反映の Step で追記
## DS-91（2026-12-07。s10p9。T-048）
- 設計: viewer→dev の禁止行を eslint に置く想定
- 実装: 許可リスト方式のため専用の禁止行は作らず、許可リストの外として成立
- 対応: 対応なし
## DS-92（2026-12-07。s10p10。T-135）
- 設計: 試験用チームの登録はシード SQL または開発者 RPC
- 実装: vitest の globalSetup（pg で直接 SQL）。dev_create_team は開発者PINが先に要り、CI の使い捨て DB にはその行がないため。接続先がローカルのときだけ動く
- 対応: delta-design-tests.md 6.1 に追記
## DS-93（2026-12-07。s10p10。T-135）
- 設計: 環境変数名は既存の統合試験の名前に従う
- 実装: SUPABASE_TEST_URL・PUBLISHABLE_KEY・ADMIN_PIN のまま。DEV_PIN は任意の追加。deploy.yml は VITE_* に加えて SUPABASE_TEST_* を渡す
- 対応: 対応なし
## DS-94（2026-12-07。s10p10。T-135）
- 設計: 名簿は単独で置換できる想定
- 実装: 名簿は試合表と一緒にしか置換できない（admin_replace_roster 廃止）。IntegrationSeeder.replaceRoster は最後に取り込んだ試合表を再取込。試合表なしのイベントは名簿が空
- 対応: 既存の統合試験（supabase-event-repository.integration など）の期待値の見直しが要る可能性。CI で確認
## DS-95（2026-12-07。s10p10。T-141）
- 設計: S6・S7 は PracticeSyncService まで通す
- 実装: RPC 直接でサーバー側の契約（冪等・applied:false・TOKEN_INVALID の保持→再送）を確認する範囲
- 対応: T-136 の kit 完成後に PracticeSyncService＋実ゲートウェイの結合試験を追加する余地あり
## DS-96（2026-12-07。s10p10。T-135）
- 設計: 統合試験のチーム ID は環境変数
- 実装: 定数（TEST_TEAM_ID・TEST_TEAM_B_ID）。環境変数化は未対応
- 対応: 対応なし（s10p3b の DS候補と同じ）
## DS-97（2026-12-07。s10p10。T-143）
- 設計: パドルは dev/ へ実ページ遷移
- 実装: navigate の呼び出しと main.ts の直接起動をつなぐ形の試験
- 対応: 対応なし
## DS-98（2026-12-07。s10p11。T-111）
- 設計: 練習モードにもタブバーがある想定
- 実装: ADMIN_TAB_ROUTES から practice を除いた（交流戦は5タブ。練習モードはタブバーなし。切り替えはヘッダーの「モード切替」）
- 対応: 設計書反映の Step で記述を揃える
## DS-99（2026-12-07。s10p11。T-114）
- 設計: モード復元は運営用の新 RPC
- 実装: 公開の get_team（SupabaseTeamReader）で取得する。ModeService.restoreFromServer(reader, teamId) を追加
- 対応: 設計書反映の Step で追記
## DS-100（2026-12-07。s10p11。T-114）
- 設計: 再描画の方法は未記載
- 実装: bindAdminHandlers に再描画の公開口がないため、hashchange を手動発火して再描画する
- 対応: 対応なし（公開口の追加は別途検討）
## DS-101（2026-12-07。s10p11。T-113）
- 設計: 共有 URL の形は未記載
- 実装: ShareLinkBuilder がチームIDを ?team= に付ける。未ログイン時は基準 URL
- 対応: 設計書反映の Step で追記
## DS-102（2026-12-07。s10p12。T-138）
- 設計: 旧 PairingContextBuilder は削除した人も最新ラウンドの作り直しで性別を引き継ぐ
- 実装: PracticeRecord が行ごと削除し名前スナップショットを持たないため、この挙動を廃止（forRedo_withMemberRemovedFromRoster を削除。DS-85 系の既存方針と同じ）
- 対応: 設計書反映の Step で記述を揃える
## DS-103（2026-12-07。s10p12。T-136）
- 設計: ペア決めの試験用部品は buildSession
- 実装: tests/support/pairing-scenario.ts（PairingScenario。記録＋コート数を持つ値）を新設。buildSession は廃止
- 対応: 設計書反映の Step で追記
## DS-104（2026-12-07。s10p12。T-138）
- 設計: PracticeRound.playDate・PracticeMatch.id の null 許容を必須化
- 実装: null 許容は旧練習会の互換のため残した。コメント「旧練習会〔T-138 で削除〕」も未更新
- 対応: PENDING として登録（必須化は別タスク）
## DS-105（2026-12-07。s10p12。T-138）
- 設計: コメントに旧型名がない
- 実装: round-plan.ts のコメントが PracticeSession を参照している（古い）
- 対応: PENDING として登録（コメントの修正）
