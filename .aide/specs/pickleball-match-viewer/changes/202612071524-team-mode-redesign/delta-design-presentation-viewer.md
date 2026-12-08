# 差分設計: 公開ページ（タブ廃止・チーム決定・未公開・パドルのアイコン・練習表示）

> メインファイル: [delta-design.md](./delta-design.md) の「修正対象の差分設計」「新規追加の設計」より分割。対象 REQ: REQ-C-003・004・013・014（入口）・018。段階 S4・S8。
> 画面の仕様の正は [delta-gui-design.md](./delta-gui-design.md) 2.1〜2.4。

## 1. アプリケーション（`src/application/viewer/`）

| 対象 | before | after | AC |
|---|---|---|---|
| `team-resolver.ts` `TeamResolver`（新規） | — | `resolve(urlTeam: string \| null): Promise<TeamResolution>`。結果 `Resolved{team}` / `NotSpecified` / `NotFound{source: 'url' \| 'memory'}` / `CommunicationError`。順序: (1) `urlTeam` があれば `TeamId.tryCreate`（不正なら `NotFound{url}`）→`TeamReader.find`。存在すれば `TeamStore.save`・`Resolved`。存在しなければ `NotFound{url}`（**記憶は変えない**）。(2) なければ `TeamStore.load()`。あれば `find`→存在で `Resolved`、不在で `TeamStore.clear()` して `NotFound{memory}`（AC-142）。(3) どちらもなければ `NotSpecified`。チームが前回と変わったら `ParticipantSelection.resetForTeam` を呼ぶ。**`TeamId.tryCreate` で形式検証を通った `TeamId` だけを** `get_team`・Realtime のフィルタ（`team_id=eq.<id>`）・URL（共有リンク・`location`）に渡す。記憶（`TeamStore.load()`）から読んだ値も `TeamId.tryCreate` を通してから使い、通らなければ破棄して `clear()`（未検証の文字列を RPC 引数・フィルタ文字列・URL に連結しない。M-8） | AC-011〜018・126・142 |
| `ports/team-store.ts`（新規） | — | `TeamStore`: `load(): TeamId \| null`・`save(id): boolean`・`clear(): void`（例外を送出しない） | AC-016 |
| `ports/team-reader.ts`（`src/domain/ports/`・新規） | — | `TeamReader.find(id: TeamId): Promise<TeamSummary \| null>`（`TeamSummary = {id, displayName, mode: DisplayMode, currentEventId, revision, practiceRevision}`） | AC-011 |
| `ViewerSyncService` | `start()`。常に `eventRepository.loadCurrent()`。状態 `Loading/Live/Polling/Stale/Failed`、失敗理由 `NoCurrentEvent/FetchFailed/ServiceSuspected` | `start(team: TeamId)`。1回の取得: `teamReader.find(team)`→`mode` により `eventRepository.loadCurrent(team)`（`match`）／`practiceViewReader.read(team)`（`practice`）。`SyncModel` に `team: TeamSummary \| null`・`practice: PracticeView \| null`。純粋関数 `viewStateOf(model): ViewState` = `TeamError` / `Unpublished`（`mode == unselected`）/ `Match(snapshot)` / `Practice(view)`。`find` が `null`（削除）→`TeamError(NotFound)` と記憶の消去。ポーリング（**15秒間隔。取得に失敗したらバックオフし、間隔の上限は30秒。成功で15秒に戻す**。m-5）は `get_team` の版数比較で詳細の再取得を判断。`ChangeSignal`: `ModeChanged`（両方再取得）・`PracticeChanged`（練習のときだけ）。状態機械（バックオフ・直列取得・画面復帰）は維持 | AC-020〜022・037・123・124 |
| `ParticipantSelection` | `(store)`・`current()`・`select(name)` | `(store, teamId)`。`resetForTeam(teamId)` を追加。保存は `{teamId, name}` | AC-127 |
| `ports/participant-name-store.ts` | `load(): PlayerName \| null`・`save(name): boolean` | `load(teamId): PlayerName \| null`（保存された `teamId` が違えば `null`）・`save(teamId, name): boolean`・`clear(): void` | AC-127 |
| `ViewerHomeQuery`・`round-navigation.ts`・`visibility-notifier.ts` | — | **変更なし**（交流戦の純粋な問い合わせ。AC-022・102） | AC-022 |
| `practice-viewer-service.ts`・`practice-viewer-model.ts` | 練習日の一覧・日別・手動更新 | delta-design-practice-v2.md 4章 | AC-075〜080 |

## 2. インフラ（`src/infrastructure/viewer/`・`supabase/`）

| 対象 | before → after |
|---|---|
| `local-storage-team-store.ts`（新規） | キー `pickle.viewer.team.v1`。値は文字列のチームID。不正な値は破棄して `null` |
| `local-storage-name-store.ts` | キー `pickle.viewer.selectedName.v1`（名前だけ）→ `pickle.viewer.selectedName.v2`（`{teamId, name}`）。`load(teamId)`・`save(teamId, name)`・`clear()`。旧 `v1` は `LegacyStorageCleaner`（閲覧用の呼び出し）が起動時に削除 |
| `legacy-storage-cleaner.ts`（新規。`src/infrastructure/viewer/`。m-7） | 起動時に旧キー `pickle.viewer.selectedName.v1` を削除する（閲覧版。運営版の `src/infrastructure/admin/legacy-storage-cleaner.ts` とは別ファイルで、閲覧バンドルに運営のコードを入れない）。例外を送出しない |
| `supabase-team-reader.ts`（新規） | `get_team(p_team_id)`。`team: null` を `null` に写す。通信失敗は `DataAccessError` |
| `supabase-event-repository.ts`・`supabase-match-table-repository.ts` | `loadCurrent()`・`loadById(id)`・`listSummaries()`・`findByEventId(id)` → 先頭引数に `team: TeamId`。`get_snapshot(p_team_id, p_event_id)`。`listSummaries` は `events` を `.eq('team_id', team)`、`app_state` を `.eq('team_id', team).single()` |
| `supabase-event-change-notifier.ts` | `start(listener)`・チャンネル `pickle-changes` → `start(team, listener)`・チャンネル `pickle-changes-<teamId>`・`events`/`app_state` に `filter: team_id=eq.<id>`（`<id>` は `TeamResolver` が形式検証した `TeamId` だけ）。直前に見た `revision`・`practice_revision` を保持し、増えたら `CurrentEventChanged`＋`ModeChanged`／`PracticeChanged` を出す（I-14）。`ChangeSignal` に2種を追加 |

## 3. プレゼンテーション（`src/presentation/viewer/`）

| ファイル | before | after | AC |
|---|---|---|---|
| `main.ts` | イベント取得→描画 | 起動順: `LegacyStorageCleaner`（閲覧版）→`TeamResolver.resolve(new URLSearchParams(location.search).get('team'))`→`Resolved` なら `ViewerSyncService.start(team)`、それ以外はエラー画面。`?team=` は `#` の前にあるため、ハッシュルーティングと衝突しない | AC-011〜018 |
| `routing.ts` | ハッシュ `#/`・`#/round`・`#/practice`（`ViewerRoute`・`PracticeDetail` 系） | `#/practice` と練習日の詳細ルートを削除。交流戦の内部2ビュー（自分の試合・現在ラウンド）と練習の内部2ビュー（今日の試合・通算成績）のルートを持つ。ルートはモードに従属（モードが違う場合は既定ビューへ） | AC-019 |
| `render-app.ts` | 下部/上部タブ（自分の試合・現在ラウンド・練習）と本文 | **タブを廃止**。共通ヘッダー（`PaddleIcon`＋チーム表示名＋交流戦のときのチーム名・更新状態）＋モード別本文（`viewStateOf` の分岐）。モード別の描画を呼び分ける1か所のみ（OCP） | AC-019・020 |
| `render-state.ts` | `NoCurrentEvent`・`FetchFailed`・`ServiceSuspected` の全画面状態、警告バナー | 既存3状態は交流戦モードのときだけ。追加: `render-team-error.ts`（「チームが指定されていません」「チームが見つかりません」。チームの一覧・選択操作なし。チームID・RPC名を出さない。`role="alert"`）、`render-unpublished.ts`（「まだ公開されていません」。`role="status"`。15秒で自動再取得） | AC-013〜015・124 |
| `paddle-icon.ts`・`paddle-icon.svg`・`paddle-tap-counter.ts`（新規） | — | `PaddleIcon`: 共通ヘッダーの左上（48px以上のタップ領域。`aria-label="ピックルボール"`。視覚フィードバックなし）。SVG は `?raw` で import（5KB 以下）。`PaddleTapCounter`: `tap(nowMs: number): boolean`（最初のタップから5秒以内の10回目で `true`。5秒を超えたら数え直す。純粋ロジック）。`true` で `location.assign(<base>/dev/)` | AC-081〜083・117・143 |
| `handlers.ts` | タブ切替・名前選択・練習日選択 | タブ切替を廃止（モード内の2ビュー切替のみ）。名前選択は交流戦・練習の両方で開ける。チームが変わったら選択名を消す。**交流戦から練習へ切り替えたとき、公開ページで選んでいた名前が練習の名簿にいなければ選択を外す**（名簿にいれば維持） | AC-076・127 |
| `render-practice.ts`・`render-practice-today.ts`（新規）・`render-practice-standings.ts`・`practice-view-text.ts`・`handler-practice.ts` | 練習日の一覧・日別・通算・手動更新ボタン | `render-practice-today.ts`: 「ラウンド N」＋コート表（既存の現在ラウンドの表と同じ見た目。結果は「11 − 9」、結果なしは「—」）＋休みの人。名前選択時は自分の試合（相手・パートナー・結果）か休み、不参加は「今日は不参加です」。今日未開始は「今日の試合はまだ始まっていません」。`render-practice-standings.ts`: 順位・名前・勝・敗・分・得点・失点・得失点差（サーバー集計。注記つき）。`handler-practice.ts`: 「今日の試合」「通算成績」の切替・名前選択のみ。**練習の更新ボタン・練習日の一覧・日別は削除** | AC-075〜080・139・140 |
| `render-practice-list.ts`・`render-practice-detail.ts` | 練習日の一覧・日別 | **削除** | AC-045・080 |
| `render-home.ts`・`render-round.ts`・`render-round-nav.ts`・`render-picker.ts` | 交流戦の描画 | **変更なし**（AC-102）。`render-picker.ts` の候補は交流戦の名簿のまま。練習の名前候補は練習側が持つ | AC-102 |
| `dom.ts`・`view-text.ts` | タブの要素・文言 | タブ関連を削除、ヘッダー（パドル・チーム表示名）・チームエラー・未公開の文言を追加 | |

## 4. 変更理由・後方互換

- 変更理由: チームごとの専用 URL とモード自動表示（REQ-C-003・004）。パドルを共通ヘッダーに置くことでエラー画面を含む全画面に表示できる（AC-143）。閲覧バンドルに開発者のコード・書き込み RPC 名を入れず、パドルは `dev/` への遷移だけを行う（D1）。
- 後方互換: 配布済みの旧 QR（`?team=` なし）は、チームの記憶のない端末ではエラー表示になる（AC-015。ユーザー承認済み。QR の再配布が必要。delta-design-release.md）。
- 閲覧バンドルの制約: `admin_*`・`dev_*`・`team_login`・`team_logout`・`practice_(書き込み)`の RPC 名、`qrcode`、SheetJS を含めない（`check:dist`。delta-design-tests.md 4章）。閲覧が使う `get_team`・`get_practice_view`・`get_snapshot`・`practice_revision` は許可。
