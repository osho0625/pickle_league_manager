# ユビキタス言語辞書

## 概要
本ドキュメントは、ユーザー要件で使用されるビジネス用語と、設計・実装で使用するクラス名・メソッド名の対応を定義する（フェーズ7の初期版）。
フェーズ8（オブジェクト設計）で、クラス名・メソッド名と突き合わせて詳細化する。名前の表記は本辞書に従う。
- 同じ概念に複数の呼び方がある場合は、正式名称を1つに決める（例: 「交流戦」と「イベント」→ 正式名称は「イベント」。画面の文言では「交流戦」を併用してよい）。
- ドメイン層には ~Manager、~Data、~Info、~Helper などの技術的な名前を使わない。

## 用語対応表
### エンティティ・値オブジェクト（名詞）
| ビジネス用語（日本語） | 英語名 | 設計上の型名 | 分類 | 備考 |
|---|---|---|---|---|
| イベント（交流戦1回分） | Event | Event | Entity（集約ルート） | 試合表・設定・名簿のまとまり。UR-013 |
| イベント識別子 | Event ID | EventId | VO | |
| 試合表 | Match Table | MatchTable | Entity（集約ルート） | イベントIDで参照。Matchの集合 |
| 試合 | Match | Match | Entity（MatchTableの内部） | 1ラウンド・1コートの1試合。1ラウンド=1試合は固定（UR-020）だが、「試合」は1コートの対戦を指す |
| ラウンド | Round | RoundNumber | VO | 1始まり。ラウンド数は取込行から決まる |
| 今ここ（現在ラウンド） | Current Round | CurrentRound | VO | 未開始（NotStarted）または1〜Nのラウンド。設計上の用語として残す。**画面の文字には「現在ラウンド」を使う**（「今ここ」は表示しない。変更WF 202612021415） |
| コート | Court | CourtId | VO | A〜F |
| ペア | Pair | Pair | VO | 2名の枠を持つ |
| 枠 | Slot | Slot | VO | 名前あり（Named）またはOPEN。編集の単位（1試合4枠） |
| OPEN | Open | Slot（Open） | VO | 対戦相手が欠けている状態。休憩者を割り当てられる |
| 名前（表示名・ニックネーム可） | Player Name | PlayerName | VO | UR-027 |
| 名簿 | Roster | Roster | VO | 取り込んだ試合表に登場する名前の一覧（チームを分けない1つの一覧）と、欠席者の記録。名前の変更で新しい名前が末尾に加わり、「すべてのラウンド」の変更で旧名が外れる（変更WF 202612042124）。上限100名（変更WF 202612021415。旧: チームごとの名前の一覧） |
| 欠席者 | Absent Player | AbsentEntry | VO | 運営が名前を消して OPEN にした人、または名前を「このラウンド以降」で変更した元の人（名前と開始ラウンド。変更WF 202612042124 で後者を追加）。OPEN にしたラウンド以降は休憩者にも OPEN 枠への割当候補にも出ない。名簿には残る（V-PICK で選べて、UR-003 の「欠席または未登録」の判定が働く）（変更WF 202612021415 で新規） |
| 出場者の一覧 | Roster Extraction | RosterExtractor.extract の戻り値 | （算出値） | 試合表に登場する名前を、ラウンド・コート・位置の初出順に、重複なし・OPEN なしで並べたもの。取込時に名簿になる（保存の正は DB の `admin_import_match_table`）（新規） |
| OPEN の伝播 | Open Propagation | OpenPropagationPlan | VO | ラウンド n で名前を消して OPEN にしたとき、n 以降の同名の枠も OPEN になる、その対象の一覧（保存の前の計算結果）（新規） |
| 名前の変更の範囲 | Rename Scope | RenameScope（`'SLOT'`・`'FROM_ROUND'`・`'ALL'`） | 型 | 「この枠だけ」「このラウンド以降」「すべてのラウンド」。名前を変更するとき、起点の枠と同じ旧名の、どの枠まで変えるか（変更WF 202612042124） |
| 名前変更の計画 | Rename Plan | RenamePlan | VO | 範囲ごとに、変更される枠・名簿への追加と除外・欠席の記録・拒否の理由を求める保存前の計算結果（`OpenPropagationPlan` と同じ位置づけ。保存の正は DB の `admin_rename_member`）（変更WF 202612042124） |
| 名前変更の拒否 | Rename Rejection | RenameRejection | 型 | 新しい名前が対象のラウンドで別の枠にいる（`NAME_ALREADY_IN_ROUND`）／欠席として記録されている（`NAME_ABSENT_IN_ROUND`）／名簿が上限（`ROSTER_FULL`）のいずれか。何も保存しない（変更WF 202612042124） |
| 旧名・新しい名前 | Original / New Name | originalName・newName | （属性） | 名前の変更の前・後の名前。「元の人」は旧名の人（変更WF 202612042124） |
| チーム | Team | TeamNames（2つのチーム名の組） | VO | 画面のイベント名の表示（「チーム名 VS チーム名」）にだけ使う。名簿の区分としては使わない（Roster のチーム区分は変更WF 202612021415 で削除） |
| 開始時刻 | Start Time | EventSettings.startTime（TimeOfDay） | VO | |
| 1試合の長さ | Match Duration | EventSettings.matchMinutes | VO | 1〜60分 |
| コート数 | Court Count | EventSettings.courtCount | VO | 1〜6 |
| 試合設定 | Event Settings | EventSettings | VO | 開始時刻・1試合の長さ・コート数 |
| 試合時刻 | Scheduled Time | RoundSchedule が返す TimeOfDay | VO | 開始時刻+(n−1)×1試合の長さ |
| 休憩者 | Rest Player | MatchTable.restPlayersOf の戻り値 | （算出値） | 名簿のうち、そのラウンドの出場者と、そのラウンド以降は欠席の人（欠席者）を除いた人。保存しない |
| 次の試合・休憩（判定結果） | Next Match Result | NextMatchResult | VO | 今の試合／次の試合／休憩／終了／名前なし |
| 取込検証結果（エラー・警告） | Import Report | MatchTableImportReport | VO | エラーは取込不可（名簿の上限100名の超過を含む）、警告（同一ラウンドの同名重複）は継続可。「名簿に無い名前」の警告は無い（変更WF 202612021415） |
| 最終更新日時 | Updated At | Event.updatedAt | 属性 | 「試合表更新」の時刻（UR-007） |
| 版数 | Revision | Event.revision | 属性 | 変更検知用（Realtime・ポーリング） |
| マス（現在ラウンドの表のマス） | Table Cell | `<td>`（`renderRound` が作る） | （表示用語） | コートの1行にある、1人の名前（または OPEN）を入れる1つの区画。1行は「コート｜名前｜名前｜vs｜名前｜名前」の6つ。ドメインの型には対応しない（presentation の表現）。「枠」（`Slot`＝試合の1枠、ドメインの型）とは別。UR-001・UR-040（変更WF 202612041629） |
| アプリのアイコン | App Icon | `public/icons/*.png`（`icon-design.mjs` の定義） | （成果物） | ブラウザのタブに出る favicon と、ホーム画面の apple-touch-icon の総称。閲覧用と運営用がある。ドメインの型には対応しない。UR-039（変更WF 202612041629） |
| マス（現在ラウンドの表のマス） | Table Cell | `<td>`（`renderRound` が作る） | （表示用語） | コートの1行にある、1人の名前（または OPEN）を入れる1つの区画。1行は「コート｜名前｜名前｜vs｜名前｜名前」の6つ。ドメインの型には対応しない（presentation の表現）。「枠」（`Slot`＝試合の1枠、ドメインの型）とは別。UR-001・UR-040（変更WF 202612041629） |
| アプリのアイコン | App Icon | `public/icons/*.png`（`icon-design.mjs` の定義） | （成果物） | ブラウザのタブに出る favicon と、ホーム画面の apple-touch-icon の総称。閲覧用と運営用がある。ドメインの型には対応しない。UR-039（変更WF 202612041629） |
### 振る舞い（動詞）
| ビジネス用語（日本語） | 英語名 | 設計上のメソッド名 | 所属クラス | 備考 |
|---|---|---|---|---|
| 試合表を取り込む | import match table | MatchTableImportService.analyze（解析・検証）→ MatchTableImportService.commit（保存） | MatchTableImportService | 解析→検証→保存。上書き時は確認（commitに確認済みフラグが必須）とUndo（UC-014・016）。phase8で2段階に分割 |
| 取込内容を検証する | validate import | validate | MatchTableImportValidator | 列欠け・コート超過・名簿の上限超過（旧: 名簿に無い名前の警告は廃止） |
| 現在ラウンドを切り替える | switch round | Event.switchRound | Event | 範囲検証（未開始〜最終ラウンド） |
| 名前を消してOPENにする | open slot | MatchTableEditService.openSlot（`OpenPropagationPlan.of` で伝播の計画 → ゲートウェイ `openSlotFromRound`） | MatchTableEditService | UC-020。起点以降の同名の枠も OPEN にし、欠席者を記録する。`MatchTable.openSlot(ref)`（1枠）は枠単位のドメイン操作として残る（変更WF 202612021415） |
| OPENに休憩者を割り当てる | assign rest player | MatchTable.assignRestPlayer | MatchTable | 割当対象はそのラウンドの休憩者のみ（UC-021） |
| 名前を変更する | rename slot | MatchTable.renameSlot（枠の置換のドメイン操作）／運営の操作は MatchTableEditService.renameSlot（範囲・名簿・欠席・取り消し付き。保存前の判断は planRename） | MatchTable／MatchTableEditService | UC-022。範囲は RenameScope。名簿に無い名前は「名簿に加わる」旨の警告で、保存すると名簿に加わる（名簿が空のときは加えない）。変更WF 202612042124 で範囲選択・名簿・欠席・取り消しを追加 |
| 名前の変更を取り消す | undo rename | RestoreRenameOperation | UndoRegistry（UndoableOperation） | 5秒。枠・名簿への追加と除外・欠席の記録を変更前に戻す。別の操作で変わった枠は戻さず件数で知らせる（変更WF 202612042124） |
| 休憩者を算出する | derive rest players | MatchTable.restPlayersOf | MatchTable | |
| 試合時刻を計算する | compute start time | RoundSchedule.startTimeOf | RoundSchedule | |
| 次の試合を探す | find next match | NextMatchFinder.find | NextMatchFinder | UC-001・004 |
| 自分のラウンドの予定を並べる | list my rounds | NextMatchFinder.scheduleOf | NextMatchFinder | UC-001（変更WF 202612041255） |
| 表示するラウンドを決める | resolve round navigation | `resolveRoundNavigation` | `round-navigation.ts`（関数） | 基準・固定表示・ラウンド数から、表示ラウンドと前後の移動先を決める（端では移動先なし。UC-006・UC-001。変更WF 202612041255） |
| 固定表示を整理する | settle pinned round | `settlePinnedRound`（画面ごとの整理は `ViewerHomeQuery.settlePins`） | `round-navigation.ts`（関数）／`ViewerHomeQuery` | 固定表示が基準と同じになった・範囲外になったとき、固定を解除する（追従に戻す。変更WF 202612041255） |
| 現在ラウンド画面の表示データを作る | build round view | `ViewerHomeQuery.buildRound` | `ViewerHomeQuery` | UC-005（旧 `buildAll` の置き換え。変更WF 202612041255） |
| 設定を変更する | change settings | Event.changeSettings | Event | 使用中コートより小さいコート数は不可 |
| 名簿を置き換える | replace roster | Event.replaceRoster | Event | ドメイン操作として残る。運営の「名簿を保存する」操作は廃止（名簿は取込で作られる。変更WF 202612021415） |
| 名簿を作る | create roster | RosterExtractor.extract（クライアントの件数表示・上限検証）／DB の `admin_import_match_table`（保存の正） | RosterExtractor | 運営の操作ではなく、取込の副作用（新規） |
| 現在イベントにする | set current event | EventAdminService.setCurrentEvent | EventAdminService | 参加者に表示するイベントの選択（UC-026） |
| 名前を選ぶ（参加者） | choose my name | ParticipantNameStore.save | ParticipantNameStore | 端末内のみ保持（UC-001） |
| ログインする／ログアウトする | log in / log out | AdminSession.login / logout | AdminSession | UC-011・013 |
| 元に戻す | undo | UndoRegistry.undoLast | UndoRegistry | ラウンド切替・名前の変更（`RestoreRenameOperation`。変更WF 202612042124）・OPEN化（伝播した枠と欠席者の記録をまとめて戻す。`RestoreOpenSlotsOperation`）・取込上書き（試合表と、上書き前の名簿・欠席者の記録を戻す。`RestoreMatchTableOperation`）（UC-016・019・020） |
| 同期する（再取得する） | sync | ViewerSyncService.refresh | ViewerSyncService | UC-008 |

### 未対応の用語（要注意）
| ビジネス用語 | 未対応の理由 |
|---|---|
| 参加者／運営 | 利用者の役割であり、ドメインオブジェクトではない。参加者は閲覧のみ、運営は PIN による認可（アプリケーション層の AdminSession とサーバー側RPC）で表現する |
| PIN（合言葉） | 認可の手段であり、ドメインの概念ではない。アプリケーション層（AdminSession）とSQL側で扱う |
| QRコード・URL | 共有の手段。プレゼンテーション層（運営画面）の関数で扱い、ドメインには持たない |
| 前日確認 | 運用手順であり、設計上のクラスには対応しない |
| 修正履歴 | Won't（UR-032）。Undoは直前の1操作のみクライアントで保持し、履歴として保存しない |
| マス（表のマス）・アプリのアイコン | 画面・配信物の表現であり、ドメインオブジェクトではない。presentation の関数（`renderRound`）と scripts（`make-icons.mjs`・`icon-design.mjs`）で扱い、ドメインには持たない（変更WF 202612041629） |
| マス（表のマス）・アプリのアイコン | 画面・配信物の表現であり、ドメインオブジェクトではない。presentation の関数（`renderRound`）と scripts（`make-icons.mjs`・`icon-design.mjs`）で扱い、ドメインには持たない（変更WF 202612041629） |
## phase8での詳細化（フェーズ8で追記。クラス名・メソッド名との突き合わせ結果）

> 上の初期版（フェーズ7）の用語対応表は残し、フェーズ8で変更・追加した点のみを以下に示す。表記の正は本節（変更がある項目）と上の表（変更がない項目）。

### 初期版からの変更点

| 初期版の記載 | 変更後 | 理由 |
|---|---|---|
| `MatchTableImportService.importMatchTable`（旧） | `MatchTableImportService.analyze`（解析・検証・プレビュー）と `MatchTableImportService.commit`（保存） | 画面の流れ（ファイル選択→確認→確定）に合わせて2段階に分けたため。確定には上書き確認済みフラグが必須（UR-016） |
| 休憩者の戻り値 `MatchTable.restPlayersOf`（算出値） | 変更なし（引数に名簿 `Roster` を追加: `restPlayersOf(round, roster)`） | 試合表は名簿を持たず（別の集約）、算出時に名簿を受け取るため |
| 「現在ラウンドを切り替える」`Event.switchRound` | 変更なし。アプリケーション層の操作名は `RoundSwitchService.next` / `previous` / `jumpTo` | UC-017（±1）とUC-018（直接）の区別 |
| `ViewerSyncService.refresh` | 変更なし（`retry` を追加: 失敗状態からの「再読み込み」） | UC-009 |
| 次の試合・休憩（判定結果） `NextMatchResult` | 変更なし。状態の名前は `NotInTable`（試合表に名前なし）・`Waiting`（未開始）・`Playing`（今の試合）・`Resting`（今は休憩）・`Finished`（今日は終了） | gui-design.md 2.2の判定表と1対1 |

### 追加した用語（ドメイン層）

| ビジネス用語（日本語） | 英語名 | 設計上の型名 | 分類 | 備考 |
|---|---|---|---|---|
| チーム名（2つの組） | Team Names | TeamNames / TeamName | VO | 「チーム名 VS チーム名」の表示は `TeamNames.label()` |
| イベント名 | Event Name | EventName | VO | 1〜40文字 |
| 時刻（時・分） | Time of Day | TimeOfDay | VO | 開始時刻・各ラウンドの試合時刻。HH:MM |
| 枠の位置（ペア1の1人目〜ペア2の2人目） | Slot Position | SlotPosition | VO | 0〜3 |
| 枠の特定（ラウンド・コート・位置） | Slot Reference | SlotRef | VO | 編集操作の対象 |
| 取込ファイルの1行（未検証） | Raw Match Row | RawMatchRow | VO | 検証前の文字列 |
| 取込の指摘1件 | Import Issue | ImportIssue | VO | エラー（取込不可）と警告（取込可） |
| 入力の問題点（欄ごと） | Validation Issue | ValidationIssue | VO | 保存前の検証結果。画面が欄の下に表示する |
| イベント一覧の1行 | Event Summary | EventSummary | VO | A-EVENTS |
| 同時点のイベントと試合表の組 | Event Snapshot | EventSnapshot | VO | 整合した読み取りの単位。「現在イベント」と「編集対象イベント」のどちらにも使う |
| 全コート表示用の1ラウンド | Round Overview | RoundOverview / RoundOverviewBuilder | VO / ドメインサービス | V-ROUND（現在ラウンド。旧 V-ALL）・過去イベント閲覧・運営の表示で共通（変更WF 202612041255 で画面名を読み替え） |
| 表示ラウンド | Displayed Round | `RoundNavigation.displayRound` | （算出値） | 閲覧ページが今表示している1つのラウンド（1〜ラウンド数）。保存しない（変更WF 202612041255） |
| 基準ラウンド | Base Round | `RoundNavigation.baseRound` | （算出値） | 参加者が操作しないときに表示するラウンド。現在ラウンドの画面は現在ラウンド（未開始ならラウンド1）、自分の試合は次の試合（無ければ現在ラウンド）。運営が現在ラウンドを進めると変わる（変更WF 202612041255） |
| 固定表示 | Pinned Round | `PinnedRounds`（画面ごとの `number \| null`）・`ViewerUiState.pinned` | 画面の状態 | 参加者が前後ボタンで基準以外のラウンドへ移ったときに覚えておく表示ラウンド。null は固定なし（基準へ追従）。端末の画面内だけの状態で、サーバー・端末内保存（localStorage）には書かない（変更WF 202612041255） |
| ラウンドの移動先 | Round Move | `RoundMove`（`round`・`pin`） | VO | 前後ボタン・戻るボタン1つの動作。押したあとに表示するラウンドと、固定表示として覚える値（移動先が基準なら null）（変更WF 202612041255） |
| ラウンド切替の判断結果 | Round Navigation | `RoundNavigation` | VO | 表示ラウンド・前後の移動先・基準かどうか・基準への戻り先の組（変更WF 202612041255） |
| 自分の全ラウンドの予定 | Participant Schedule | `NextMatchFinder.scheduleOf` の戻り値（`ParticipantRound[]`） | （算出値） | 選んだ名前の、ラウンド1〜最終ラウンドの予定（試合・休憩・欠席）をラウンド順に並べたもの。名前が試合表に無いときは空（変更WF 202612041255） |
| 参加者の1ラウンド分の予定 | Participant Round | ParticipantRound | VO | 試合・休憩・欠席の3種（欠席は変更WF 202612021415 D-080 で追加） |
| 名前の制約（長さ・禁止文字） | Name Rules | PlayerName / TeamName / EventName の検証 | — | 参加者名1〜20、チーム名1〜20、イベント名1〜40。禁止: 制御文字・`<`・`>`。参加者名はさらに区切り文字（`・` `/` `,` `、`）と予約語 `OPEN` を禁止 |

### 追加した用語（アプリケーション層・インフラ層・その他）

| ビジネス用語（日本語） | 英語名 | 設計上の型名 | 層 | 備考 |
|---|---|---|---|---|
| 現在イベント（参加者に表示） | Current Event | `EventRepository.loadCurrent` で取得 | ドメイン（ポート） | 運営が `EventAdminService.setCurrentEvent` で選ぶ（UR-014） |
| 編集対象イベント | Edit Target Event | `AdminWorkspace.targetEventId` | アプリケーション | 運営が今操作しているイベント。既定は現在イベント。「現在イベント」とは別の概念（新規作成直後は異なる） |
| 同期状態 | Sync Status | `SyncStatus`（Loading/Live/Polling/Stale/Failed） | アプリケーション（viewer） | gui-design.md 3.4 |
| 取込プレビュー | Import Preview | `ImportPreview` | アプリケーション（admin） | サマリ・エラー・警告・上書き有無 |
| 取り消し可能な操作 | Undoable Operation | `UndoableOperation`（`RestoreRoundOperation`・`RestoreOpenSlotsOperation`・`RestoreRenameOperation`・`RestoreMatchTableOperation`） | アプリケーション（admin） | 直前の1操作のみ。期限: 切替5秒・OPEN化5秒・名前の変更5秒・取込上書き10秒（`RestoreSlotNameOperation` は変更WF 202612021415 で `RestoreOpenSlotsOperation` に置換） |
| ゲートウェイの結果 | Gateway Outcome | `ImportMatchTableOutcome`・`OpenFromRoundOutcome`・`RestoreOpenSlotsOutcome`・`RenameMemberOutcome`・`RestoreRenameOutcome` | アプリケーション（ポート） | 取込・OPEN 伝播・伝播の取り消しの戻り（変更WF 202612021415 で新規）。名前の変更とその取り消しの戻り（変更WF 202612042124 で追加） |
| 運営の操作エラー | Admin Operation Error | `AdminOperationError`（kind: PinRejected/Locked/Validation/Conflict/Communication/ServiceUnavailable/Unexpected/NotLoggedIn） | アプリケーション（admin） | 画面は kind から利用者向けの日本語メッセージを決める |
| 運営の操作窓口（PIN付きの書き込み） | Admin Command Gateway | `AdminCommandGateway` / `SupabaseAdminCommandGateway` | アプリケーション（ポート）/ インフラ | 書き込みは1操作=1RPC |
| 名前の保持（端末内） | Name Store | `ParticipantNameStore` / `LocalStorageNameStore` | アプリケーション（ポート）/ インフラ（viewer） | 初期版どおり |
| 選択名（メモリ＋端末内保存） | Participant Selection | `ParticipantSelection` | アプリケーション（viewer） | 保存領域が使えなくてもそのタブ内では選択を保持する |
| PIN保持（タブ内） | Admin PIN Store | `AdminPinStore` / `SessionStorageAdminPinStore` | アプリケーション（ポート）/ インフラ（admin） | 初期版の「PIN入力・保持」 |

### 用語の整合チェック結果（phase8）

- ドメイン層のクラス名・メソッド名に技術的命名（~Manager・~Data・~Info・~Helper）は無い（内部の非公開ヘルパー関数 `normalizeText` 等は公開APIではなくドメイン用語ではないため対象外）。
- 同義語の揺れ: 「現在のラウンド」「今ここ」→正式名称は「現在ラウンド」（**画面の文言も「現在ラウンド」に統一。「今ここ」を表示しない**。変更WF 202612021415）。「休憩者」と「休み」→正式名称は「休憩者」。「枠」と「セル」→正式名称は「枠」（取込ファイルのセルは「ペアセル」と呼ぶ）。「名簿」と「メンバー表」→正式名称は「名簿」。「欠席者」（人）と「欠席」（状態）を区別して使う。
- 変更WF 202612041255: 「表示しているラウンド」→正式名称は「表示ラウンド」。「前のラウンド」「次のラウンド」はボタンの文言（操作名）で、用語としては「表示ラウンド」を前後に移すと呼ぶ。画面名は V-ROUND（現在ラウンド。タブ名も「現在ラウンド」）で、旧 V-ALL（全コート一覧）は廃止した（旧リンク `#/all` は V-ROUND の別名として残す）。
- 変更WF 202612041629: 「マス」は現在ラウンドの表の1区画の呼び名（画面の表現）。ドメインの「枠」（`Slot`）とは別の語で、混同しない。「アプリのアイコン」はタブ・ホーム画面のアイコン（favicon・apple-touch-icon）を指し、画面内の操作ボタンの記号（gui-design.md 4.5）とは別。画面の文字「対」は「vs」に変わった（要件の本文の「ペア対ペア」は意味のため変更しない）。
- 変更WF 202612041629: 「マス」は現在ラウンドの表の1区画の呼び名（画面の表現）。ドメインの「枠」（`Slot`）とは別の語で、混同しない。「アプリのアイコン」はタブ・ホーム画面のアイコン（favicon・apple-touch-icon）を指し、画面内の操作ボタンの記号（gui-design.md 4.5）とは別。画面の文字「対」は「vs」に変わった（要件の本文の「ペア対ペア」は意味のため変更しない）。
- 日本語の業務用語と英語名の対応は、上の初期版の表と本節の表で全て明記した。

---

## 練習機能の追加（変更WF 202612051511-practice-pairing。Step12 で差分設計から反映）

> 本章は変更WF 202612051511-practice-pairing の差分設計（delta-ddd-modeling.md 3章）を、実装の最終形（design-sync-log.md の DS-1〜DS-27 の補足を含む）に合わせて反映したものである。差分設計の原本は `.aide/specs/pickleball-match-viewer/changes/202612051511-practice-pairing/` に履歴として残す。

### 3. ユビキタス言語辞書への追加（ubiquitous-language.md「用語対応表」へ）
| 日本語（要件の語） | 英語（コード） | 種別 | 備考 |
|---|---|---|---|
| 練習会 | `PracticeSession` | 集約 | 日付・名前・練習会ID を持つ。交流戦の「イベント」（`Event`）とは別 |
| 練習会ID | `PracticeSessionId` | 値オブジェクト | UUID。日付・名前を変えても変わらない。同じ ID を再アップロードすると上書き |
| 練習会の名前 | `PracticeSessionName` | 値オブジェクト | 1〜40文字。初期値は「練習」 |
| 練習日（日付） | `PracticeDate` | 値オブジェクト | `YYYY-MM-DD`。端末の当日が初期値 |
| 練習の名簿 | `PracticeRoster` | 値オブジェクト | 交流戦の `Roster` とは別。最大100名 |
| 名簿の人 | `PracticeMember` | エンティティ | メンバーID・名前・性別・名簿に残っているか |
| メンバーID | `MemberId` | 値オブジェクト | 練習会の中の通し番号。名前の修正で変わらない |
| 練習用の名前 | `PracticeMemberName` | 値オブジェクト | 1〜20文字・制御文字と `<` `>` 禁止・正規化しない（`PlayerName` とは別） |
| 性別（男・女・未設定） | `Gender`（`MALE`・`FEMALE`・`UNSET`） | 値オブジェクト | 未設定は男として扱う（`effective()`） |
| ペア種類（男子ダブルス・女子ダブルス・ミックス） | `PairKind`（`MM`・`FF`・`MX`） | 値オブジェクト | |
| 対戦種類（6通り） | `MatchupKind` | 値オブジェクト | 例 `MM_FF` は「男子ダブルス対女子ダブルス」 |
| 対戦種類の許可 | `MatchupRules` | 値オブジェクト | 初期値はすべて許可 |
| 人ごとの設定 | `MemberSettingsBook`（1人分は `MemberSetting`） | 値オブジェクト | 入ってよいペア種類・ペアにしない相手・対戦させない相手・固定ペア |
| 固定ペア | `fixedPartner` | 属性 | お互いに効く。1人につき1人まで |
| 参加者（その日出る人） | `participants` | 属性 | 名簿の部分集合。追加（遅刻）・外す（早退） |
| ラウンド（練習） | `PracticeRound` | エンティティ | 交流戦の `RoundNumber`・ラウンドとは別の概念 |
| 試合（練習） | `PracticeMatch` | エンティティ | コート番号・ペアA・ペアB・点数 |
| 休み | `resting` | 属性 | そのラウンドで出ない参加者 |
| 点数 | `MatchScore`・`ScoreValue` | 値オブジェクト | 0〜99・未入力あり。両ペアが入ると「記録済み」 |
| 勝数・敗数・得点・失点・得失点差 | `PlayerStanding` | 値オブジェクト | 引き分けは勝敗に数えず、得点・失点には含める |
| 通算成績 | `PracticeStandings`（複数件の合算） | ドメインサービス | 名前の完全一致で合算 |
| 組み合わせ（ペア決め） | `PairingPlanner`・`RoundPlan` | ドメインサービス・値 | 乱数は `PairingRandom` から受け取る |
| 費用（条件違反の数） | `PairingCost` | 値 | 辞書順: 固定ペア→人ごとの設定→対戦種類→重複 |
| 作り直し | `redo` | 操作 | 最新のラウンドのみ |
| 入れ替え | `swap` | 操作 | 最新のラウンドのみ。条件に反しても警告しない |
| アップロード | `upload` | 操作 | 運営PIN必須。同じ練習会IDは上書き |

- 既存用語との衝突確認: 「ラウンド」「試合」「名簿」「ペア」は交流戦にもある。コード上は `practice` フォルダ・`Practice` 接頭辞で区別し、画面の文言は「練習」の画面の中に閉じるため、利用者の混乱は小さい（用語定義の「練習のラウンド」「練習の名簿」で明記。delta-user-requirements.md 3章）。
- 品質チェック結果: 技術用語（localStorage・JSON・RPC）がドメイン層の名前に混入していない（`PracticeSessionJson` は変換の入口で、ドメインの値を JSON に写すだけ。名前に「JSON」を含むが、保存形式の定義はドメイン知識でなく共有契約のため、`domain/practice/` に置く）。


