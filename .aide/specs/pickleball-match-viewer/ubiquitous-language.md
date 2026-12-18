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
| 対抗チーム（交流戦の2チーム） | Opposing Team | TeamNames（2つの対抗チーム名の組） | VO | 画面のイベント名の表示（「チーム名 VS チーム名」）にだけ使う。名簿の区分としては使わない（Roster のチーム区分は変更WF 202612021415 で削除）。**英語名・呼称を「チーム」から改めた**（変更WF 202612071524。新しい「チーム」＝`Team`・`TeamId`＝データを分ける単位と区別するため。型名 `TeamNames`・識別子 `team1Name`・`team2Name`・画面の文言は変更しない） |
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
| イベントを作って現在のイベントにする | create as current event | EventAdminService.createAsCurrentEvent | EventAdminService | 新しいイベントを作り、続けてそのチームの現在のイベントにする。現在のイベントが無いチームの交流戦の本文の「イベントを作る」から使う（バグ修正WF 202612161123-no-event-create-entry）。作成だけの `createEvent`（UC-025）、選ぶだけの `setCurrentEvent`（UC-026）とは別の操作 |
| 名前を選ぶ（参加者） | choose my name | ParticipantNameStore.save（`save(teamId, name)`） | ParticipantNameStore | 端末内のみ保持（UC-001）。チームごとに保存し、別チームに変わると捨てる（変更WF 202612071524。AC-127） |
| ログインする／ログアウトする | log in / log out | AdminSession.login / logout | AdminSession | UC-011・013。変更WF 202612071524 で、引数が「チームID・PIN」に変わり（変更WF 202612111000 で、チームIDは運営がチームの表示名から選んだもの〔「チームの選択（ログイン）」〕）、保持するのは PIN でなくトークン（`AdminToken`）。`logout` は非同期（サーバーのトークンを失効し、端末のトークンは必ず消す） |
| 元に戻す | undo | UndoRegistry.undoLast | UndoRegistry | ラウンド切替・名前の変更（`RestoreRenameOperation`。変更WF 202612042124）・OPEN化（伝播した枠と欠席者の記録をまとめて戻す。`RestoreOpenSlotsOperation`）・取込上書き（試合表と、上書き前の名簿・欠席者の記録を戻す。`RestoreMatchTableOperation`）（UC-016・019・020） |
| 同期する（再取得する） | sync | ViewerSyncService.refresh | ViewerSyncService | UC-008 |

### 未対応の用語（要注意）
| ビジネス用語 | 未対応の理由 |
|---|---|
| 参加者／運営／開発者 | 利用者の役割であり、ドメインオブジェクトではない。参加者は閲覧のみ。運営はチームIDと運営PINでログインし、サーバーが発行したトークンで認可される（アプリケーション層の AdminSession とサーバー側RPC）。開発者は開発者PINで別の権限（チームの作成・管理。アプリケーション層の DevSession）（変更WF 202612071524） |
| PIN（合言葉）・トークン（ログインの鍵） | 認可の手段であり、ドメインの概念ではない。アプリケーション層（AdminSession・DevSession）とSQL側で扱う。運営PINはログイン時にだけ入力し保持しない。保持するのはトークン（変更WF 202612071524） |
| QRコード・URL | 「QR」画面（旧「共有」。変更WF 202612111000）で扱う手段。プレゼンテーション層（運営画面）の関数で扱い、ドメインには持たない |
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
| 次の試合・休憩（判定結果） `NextMatchResult` | 状態の名前は変更なし: `NotInTable`（試合表に名前なし）・`Waiting`（未開始）・`Playing`（今の試合）・`Resting`（今は休憩）・`Finished`（今日は終了）。変更WF 202612181031 で項目に基準ラウンドの予定 `base` を追加し、`upcoming`（この後の予定）は基準ラウンドより後だけにした | gui-design.md 2.2の判定表と1対1 |

### 追加した用語（ドメイン層）

| ビジネス用語（日本語） | 英語名 | 設計上の型名 | 分類 | 備考 |
|---|---|---|---|---|
| 対抗チーム名（2つの組） | Team Names | TeamNames / TeamName | VO | 「チーム名 VS チーム名」の表示は `TeamNames.label()`。新しい「チーム」（`Team`）と区別するため設計書上は「対抗チーム名」と呼ぶ（変更WF 202612071524） |
| イベント名 | Event Name | EventName | VO | 1〜40文字 |
| 時刻（時・分） | Time of Day | TimeOfDay | VO | 開始時刻・各ラウンドの試合時刻。HH:MM |
| 枠の位置（ペア1の1人目〜ペア2の2人目） | Slot Position | SlotPosition | VO | 0〜3 |
| 枠の特定（ラウンド・コート・位置） | Slot Reference | SlotRef | VO | 編集操作の対象 |
| 取込ファイルの1行（未検証） | Raw Match Row | RawMatchRow | VO | 検証前の文字列 |
| 取込の指摘1件 | Import Issue | ImportIssue | VO | エラー（取込不可）と警告（取込可） |
| 入力の問題点（欄ごと） | Validation Issue | ValidationIssue | VO | 保存前の検証結果。画面が欄の下に表示する |
| イベント一覧の1行 | Event Summary | EventSummary | VO | A-EVENTS |
| 同時点のイベントと試合表の組 | Event Snapshot | EventSnapshot | VO | 整合した読み取りの単位。「現在イベント」と「編集対象イベント」のどちらにも使う |
| 全コート表示用の1ラウンド | Round Overview | RoundOverview / RoundOverviewBuilder | VO / ドメインサービス | V-ROUND（ドロー表。旧 V-ALL）・過去イベント閲覧・運営の表示で共通（変更WF 202612041255 で画面名を読み替え。変更WF 202612171444 で画面名を「ドロー表」に改めた） |
| ドロー表 | Draw Table | V-ROUND（`renderRound`） | 画面名（表示用語） | 表示しているラウンド1つ分の全コートの組み合わせの画面。画面の文字には「ドロー表」を使う（アドレスは `#/round` のまま）。「現在ラウンド」は引き続き、運営が進める現在のラウンドを指す用語（変更WF 202612171444） |
| 表示ラウンド | Displayed Round | `RoundNavigation.displayRound` | （算出値） | 閲覧ページが今表示している1つのラウンド（1〜ラウンド数）。保存しない（変更WF 202612041255） |
| 基準ラウンド | Base Round | `RoundNavigation.baseRound` | （算出値） | 参加者が操作しないときに表示するラウンド。ドロー表は現在ラウンド（未開始ならラウンド1）、自分の試合は未開始なら最初に出場するラウンド（出場が無ければラウンド1）・開始後は現在ラウンド（出場・休憩・欠席のいずれでも。変更WF 202612171444）。算出値は、ドロー表は `RoundNavigation.baseRound`、自分の試合は `NextMatchResult.base`（判定の結果で1か所に定義。変更WF 202612181031）。「この後の予定」はこの基準ラウンドより後になる。運営が現在ラウンドを進めると変わる（変更WF 202612041255） |
| 固定表示 | Pinned Round | `PinnedRounds`（画面ごとの `number \| null`）・`ViewerUiState.pinned` | 画面の状態 | 参加者が前後ボタンで基準以外のラウンドへ移ったときに覚えておく表示ラウンド。null は固定なし（基準へ追従）。端末の画面内だけの状態で、サーバー・端末内保存（localStorage）には書かない（変更WF 202612041255）。ドロー表（`round`）と自分の試合（`home`）で別々に持つ。自分の試合は一時、固定表示を持たなかった（`PinnedRounds.home` は常に null。変更WF 202612171444）が、前後切替を戻したため再び持つ（変更WF 202612181031。変更WF 202612041255 の仕様に戻した） |
| この後の予定 | Upcoming | `NextMatchResult.upcoming` | （算出値） | 基準ラウンドより後のラウンドの予定（試合・休憩・欠席）を時刻順に並べたもの。基準ラウンド自身は含めない。画面名・ボタン名ではなく、カードの見出し「この後の予定」と `NextMatchResult.upcoming` の対応を示す（変更WF 202612181031。それまでは現在ラウンド以降） |
| 基準の種類 | Round Base Kind | `RoundBaseKind`（`FirstMatch`・`CurrentRound`） | 型（値の列挙） | 自分の試合の基準ラウンドの種類。`FirstMatch`＝未開始の最初の出場ラウンド、`CurrentRound`＝開始後の現在ラウンド。戻るボタンの文言（「最初の試合に戻る」「現在のラウンドに戻る」）の出し分けに使う（変更WF 202612181031。画面の文言は画面ごとの別の文言で、用語としては「基準へ戻る」に統一する） |
| ラウンドの移動先 | Round Move | `RoundMove`（`round`・`pin`） | VO | 前後ボタン・戻るボタン1つの動作。押したあとに表示するラウンドと、固定表示として覚える値（移動先が基準なら null）（変更WF 202612041255） |
| ラウンド切替の判断結果 | Round Navigation | `RoundNavigation` | VO | 表示ラウンド・前後の移動先・基準かどうか・基準への戻り先の組（変更WF 202612041255） |
| 自分の全ラウンドの予定 | Participant Schedule | `NextMatchFinder.scheduleOf` の戻り値（`ParticipantRound[]`） | （算出値） | 選んだ名前の、ラウンド1〜最終ラウンドの予定（試合・休憩・欠席）をラウンド順に並べたもの。名前が試合表に無いときは空（変更WF 202612041255） |
| 参加者の1ラウンド分の予定 | Participant Round | ParticipantRound | VO | 試合・休憩・欠席の3種（欠席は変更WF 202612021415 D-080 で追加） |
| 名前の制約（長さ・禁止文字） | Name Rules | PlayerName / TeamName / EventName の検証 | — | 参加者名1〜20、対抗チーム名1〜20、イベント名1〜40。禁止: 制御文字・`<`・`>`。参加者名はさらに区切り文字（`・` `/` `,` `、`）と予約語 `OPEN` を禁止。チームID（3〜30・`[a-z0-9-]`）とチーム表示名（1〜20）は別の型 `TeamId`・`TeamDisplayName`（変更WF 202612071524） |

### 追加した用語（アプリケーション層・インフラ層・その他）

| ビジネス用語（日本語） | 英語名 | 設計上の型名 | 層 | 備考 |
|---|---|---|---|---|
| 現在イベント（参加者に表示） | Current Event | `EventRepository.loadCurrent` で取得 | ドメイン（ポート） | 運営が `EventAdminService.setCurrentEvent` で選ぶ（UR-014） |
| 編集対象イベント | Edit Target Event | `AdminWorkspace.targetEventId` | アプリケーション | 運営が今操作しているイベント。既定は現在イベント。「現在イベント」とは別の概念（新規作成直後は異なる） |
| 同期状態 | Sync Status | `SyncStatus`（Loading/Live/Polling/Stale/Failed） | アプリケーション（viewer） | gui-design.md 3.4。ポーリング間隔は15秒（失敗時の上限30秒）。チームの公開状態（モード）に応じて交流戦・練習を取得（変更WF 202612071524） |
| 取込プレビュー | Import Preview | `ImportPreview` | アプリケーション（admin） | サマリ・エラー・警告・上書き有無 |
| 取り消し可能な操作 | Undoable Operation | `UndoableOperation`（`RestoreRoundOperation`・`RestoreOpenSlotsOperation`・`RestoreRenameOperation`・`RestoreMatchTableOperation`） | アプリケーション（admin） | 直前の1操作のみ。期限: 切替5秒・OPEN化5秒・名前の変更5秒・取込上書き10秒（`RestoreSlotNameOperation` は変更WF 202612021415 で `RestoreOpenSlotsOperation` に置換） |
| ゲートウェイの結果 | Gateway Outcome | `ImportMatchTableOutcome`・`OpenFromRoundOutcome`・`RestoreOpenSlotsOutcome`・`RenameMemberOutcome`・`RestoreRenameOutcome` | アプリケーション（ポート） | 取込・OPEN 伝播・伝播の取り消しの戻り（変更WF 202612021415 で新規）。名前の変更とその取り消しの戻り（変更WF 202612042124 で追加） |
| 運営の操作エラー | Admin Operation Error | `AdminOperationError`（kind: TokenRejected/PinRejected/Locked/Validation/Conflict/Communication/ServiceUnavailable/Unexpected/NotLoggedIn） | アプリケーション（admin） | 画面は kind から利用者向けの日本語メッセージを決める。`TokenRejected` は運営操作でトークンが無効だったとき（変更WF 202612071524。`PinRejected`・`Locked` はログイン画面専用） |
| 運営の操作窓口（トークン付きの書き込み） | Admin Command Gateway | `AdminCommandGateway` / `SupabaseAdminCommandGateway` | アプリケーション（ポート）/ インフラ | 書き込みは1操作=1RPC。13メソッド（`login`・`logout`・`setMode` を含む。変更WF 202612071524。旧: PIN付きの12メソッド） |
| 名前の保持（端末内） | Name Store | `ParticipantNameStore` / `LocalStorageNameStore` | アプリケーション（ポート）/ インフラ（viewer） | チームごと（`{teamId, name}`）に保持（変更WF 202612071524） |
| 選択名（メモリ＋端末内保存） | Participant Selection | `ParticipantSelection` | アプリケーション（viewer） | 保存領域が使えなくてもそのタブ内では選択を保持する。チームごとに管理（`resetForTeam`。変更WF 202612071524） |
| ログインの鍵の保持（端末内） | Admin Token Store | `AdminTokenStore` / `LocalStorageAdminTokenStore` | アプリケーション（ポート）/ インフラ（admin） | トークンとチームIDを端末に保持。PIN は保存しない（変更WF 202612071524。旧 `AdminPinStore`／`SessionStorageAdminPinStore`＝PIN をタブ内に保持は廃止） |

### 用語の整合チェック結果（phase8）

- ドメイン層のクラス名・メソッド名に技術的命名（~Manager・~Data・~Info・~Helper）は無い（内部の非公開ヘルパー関数 `normalizeText` 等は公開APIではなくドメイン用語ではないため対象外）。
- 同義語の揺れ: 「現在のラウンド」「今ここ」→正式名称は「現在ラウンド」（**画面の文言も「現在ラウンド」に統一。「今ここ」を表示しない**。変更WF 202612021415）。「休憩者」と「休み」→正式名称は「休憩者」。「枠」と「セル」→正式名称は「枠」（取込ファイルのセルは「ペアセル」と呼ぶ）。「名簿」と「メンバー表」→正式名称は「名簿」。「欠席者」（人）と「欠席」（状態）を区別して使う。
- 変更WF 202612041255: 「表示しているラウンド」→正式名称は「表示ラウンド」。「前のラウンド」「次のラウンド」はボタンの文言（操作名）で、用語としては「表示ラウンド」を前後に移すと呼ぶ。画面名は V-ROUND（ドロー表。変更WF 202612171444 で「現在ラウンド」から改名。旧タブ名は「現在ラウンド」）で、旧 V-ALL（全コート一覧）は廃止した（旧リンク `#/all` は V-ROUND の別名として残す）。
- 変更WF 202612041629: 「マス」は現在ラウンドの表の1区画の呼び名（画面の表現）。ドメインの「枠」（`Slot`）とは別の語で、混同しない。「アプリのアイコン」はタブ・ホーム画面のアイコン（favicon・apple-touch-icon）を指し、画面内の操作ボタンの記号（gui-design.md 4.5）とは別。画面の文字「対」は「vs」に変わった（要件の本文の「ペア対ペア」は意味のため変更しない）。
- 変更WF 202612041629: 「マス」は現在ラウンドの表の1区画の呼び名（画面の表現）。ドメインの「枠」（`Slot`）とは別の語で、混同しない。「アプリのアイコン」はタブ・ホーム画面のアイコン（favicon・apple-touch-icon）を指し、画面内の操作ボタンの記号（gui-design.md 4.5）とは別。画面の文字「対」は「vs」に変わった（要件の本文の「ペア対ペア」は意味のため変更しない）。
- 日本語の業務用語と英語名の対応は、上の初期版の表と本節の表で全て明記した。

---

## チーム対応・練習の作り替え（変更WF 202612071524-team-mode-redesign で反映）

> 本章は変更WF 202612071524-team-mode-redesign の差分設計（delta-ddd-modeling.md 3章・3.2.1）を、実装の最終形に合わせて反映したものである。変更WF 202612051511-practice-pairing で追加した「練習会」中心の用語（練習会・練習会ID・練習会の名前・練習日・アップロード・点数〔`MatchScore`〕・参加者〔属性 `participants`〕・練習のメンバーID〔通し番号〕ほか）は、練習会の廃止・自動保存・結果入力の作り替えで**廃止または読み替え**た。差分設計の原本は `.aide/specs/pickleball-match-viewer/changes/202612071524-team-mode-redesign/` に履歴として残す。

### 追加した用語

| 日本語（要件の語） | 英語（コード） | 種別 | 備考 |
|---|---|---|---|
| チーム | `Team`・`TeamId` | 値オブジェクト | **データを分ける単位**。チームIDと表示名を持つ。開発者だけが作る。交流戦の「チーム名」（`TeamNames`）とは別の概念（下の「対抗チーム名」） |
| チームID | `TeamId` | 値オブジェクト | 英小文字・数字・ハイフンの3〜30文字。公開ページの URL（`?team=`）に使う。作成後に変えられない（予約語は使えない） |
| チーム表示名 | `TeamDisplayName` | 値オブジェクト | 画面に出すチームの名前（1〜20文字）。変更できる |
| 予約語 | `ReservedTeamIds` | 規則（定数集合） | チームIDに使えない語（`admin`・`dev` など34語。`kpc-admin` は使える） |
| 対抗チーム名 | `TeamNames`・`TeamName`（型名は変更しない） | 値オブジェクト | 交流戦の「チームA・チームB」の名前。新しい「チーム」と区別するための呼称（画面の文言は変えない。M-5） |
| モード | `DisplayMode`（`practice`・`match`・`unselected`） | 値オブジェクト | 運営が選ぶ「練習」「交流戦」。公開ページの表示と共通。未選択もある |
| 運営ログイン／ログインの鍵（トークン） | `AdminToken`・`AdminLogin`・`AdminSession` | 型（アプリケーション層） | 運営がチームIDと運営PINでログインしたときにサーバーが発行する鍵。端末に保存し、以降の操作の認可に使う。PIN自体は保存しない。ログアウト・運営PIN再設定・チーム削除で失効 |
| 運営PIN | （認可の手段） | — | ログイン時にだけ入力する合言葉（保持しない）。チームごとに別 |
| 開発者 | `DevSession`・`TeamAdminService`（アプリケーション層。dev-page） | — | チームを作り管理する人。運営とは別の権限 |
| 開発者PIN | `DevSession`（メモリ内のみ保持） | — | 開発者ページのログインに使う合言葉。運営PINとは別。ログイン保持なし |
| 共有リンク | `ShareLinkBuilder` | ドメインサービス（純粋） | チームの公開ページの URL（`?team=<チームID>`）を作る。運営と開発者ページで共用 |
| 参加／不参加 | `Participation`（`Participating`・`NotParticipating`） | 値オブジェクト | 練習の名簿の人ごとの状態。不参加の人は組み合わせに入れない。追加した人は不参加から始まる |
| 練習の記録 | `PracticeRecord` | 集約 | チームごとの、練習の名簿・参加状態・対戦設定・試合・結果をまとめた1つの連続した記録（練習会に代わる）。クライアントは今日のラウンドだけ持つ |
| 練習の日付 | `PlayDate` | 値オブジェクト | 日本時間（JST）の日付。試合に付く。ラウンド番号を日ごとに数える（`PracticeDate` を置換） |
| ラウンド番号（練習） | `PracticeRoundNumber` | 値オブジェクト | 日付ごとに1から数える。交流戦のラウンド（`RoundNumber`）とは別 |
| 結果あり／結果なし | `MatchResult`（`Scored`・`None`） | 値オブジェクト | 一度でもドラムロールを動かした試合が「結果あり」（0〜30。0対0は引き分け）。成績に数えるのは結果ありだけ。**「点数」の読み替え先**（点数ボタンの入力は廃止。数値は「点」のまま） |
| ドラムロール | `DrumRoll`・`DrumRollModel`（プレゼンテーション層） | 部品 | 数字（0〜30）を上下に回して選ぶ入力部品。確定は操作が止まってから400ms後に1回 |
| 今日の試合 | `TodayRound`（公開データ `PracticeView.currentRound`／`todayRounds`） | — | 日本時間の今日のうち、最後に組んだラウンドのコートごとの組み合わせ（公開ページ） |
| 通算成績 | `PracticeStandings`（全期間はサーバー集計） | ドメインサービス | 全期間の、結果ありの試合の人ごとの勝敗・得失点（既存の語を全期間に変更。引き分け〔分〕の列を持つ） |
| 対戦設定 | — | — | 練習の画面の名前（旧「設定」）。試合全体の対戦種類と、人ごとの設定 |
| 未送信 | `PracticeChange`（キューの1件）・`SyncState` | アプリケーション層 | 通信できずに端末に一時保存した練習の変更。保存状態バーが「未送信 N 件」を示す |
| 保存状態（保存しました／送信中／未送信／ログインが必要／保存できなかった） | `SyncState`（`Saved`・`Sending`・`Pending`・`AwaitingLogin`・`Rejected`） | アプリケーション層 | 練習の自動保存の状態 |
| 端末の写し | `PracticeStateCache` | アプリケーション層（ポート） | 練習の状態の端末内の写し。通信できないまま開き直したときの土台（AC-040）。ログアウト・別チームのログインで消す |
| 練習の記録の全消去 | `clearAllMatches`（サーバー: `practice_clear_all`） | 操作 | 練習の試合の記録をすべて消す（名簿・対戦設定は残る） |
| チーム確認・チーム決定 | `TeamResolver`・`TeamReader`・`TeamStore` | アプリケーション層（viewer） | 公開ページが開くチームを URL（`?team=`）→覚えているチームの順で決め、存在を確かめる |
| 練習の公開データ | `PracticeView`・`PracticeViewReader` | ドメイン（ポート） | 公開ページの練習モードが読むデータ（今日の試合・名簿・全期間の成績） |

### 廃止・読み替えた用語

| 用語 | 扱い |
|---|---|
| 練習会・練習会ID・練習会の名前・練習日（`PracticeSession`・`PracticeSessionId`・`PracticeSessionName`・`PracticeSessionSummary`・`PracticeDate`・`PracticeSessionJson`） | **廃止**（練習の記録 `PracticeRecord` と練習の日付 `PlayDate` に置換） |
| アップロード（練習。`upload`・`PracticeRemoteService`・`PracticeUploadGateway`） | **廃止**（自動保存。練習の変更は小さな RPC と端末の未送信キューで保存） |
| 点数（練習。`MatchScore`・`ScoreValue` の 0〜99・半入力） | 「結果」に読み替え（`MatchResult`。0〜30・半入力なし）。点数ボタン入力は廃止 |
| 参加者（その日出る人。属性 `participants`）と「遅刻」「早退」 | 名簿の各人の `Participation`（参加／不参加）に置き換え。遅刻・早退はトグルの切替（途中参加・早退として表す） |
| メンバーID（練習会の中の通し番号） | 端末が採番する uuid 文字列に変更（名簿の行ID。名前の修正で変わらない性質は維持） |
| 運営PIN（保持） | 「ログイン時にだけ入力する合言葉」に読み替え（保持しない。トークンが代わる） |
| PIN保持（タブ内。`AdminPinStore`・`SessionStorageAdminPinStore`） | **廃止**（`AdminTokenStore`・`LocalStorageAdminTokenStore`。トークンとチームIDを保存） |
| 設定（練習の画面） | 「対戦設定」に改名 |
| 運営 | 「チームの運営」と読み替え |
| 練習日の一覧・日別・手動更新（公開ページ） | **廃止**（モードが練習の間は自動更新。「今日の試合」「通算成績」の2ビュー） |
| タブ（公開ページの自分の試合・現在ラウンド・練習） | **廃止**（モードで本文が決まる。交流戦・練習とも内部2ビューの切替だけ） |
| 運営の「練習」タブ（旧）・PIN なしの練習画面 | **廃止**（モード選択で画面が決まる）。なお `#/practice` は、変更WF 202612081030 で上部タブの「練習」の画面のハッシュとして再び使う（ログイン必須。PIN なしの画面ではない） |
| モード選択（A-MODE）・`renderModeSelect`・`#/mode`・ヘッダーの「モード切替」リンク・ハンドラ `selectMode`（`data-action="select-mode"`） | **廃止**（変更WF 202612081030-admin-tabs-practice-ui。上部タブ「練習」「交流戦」に置き換え。下の「上部タブ化と練習の画面の整理」章） |

### 現行の用語対応表の更新（上の表との差分）

| 上の表の記載（before） | 後（after） |
|---|---|
| 「チーム」＝`TeamNames`（2つのチーム名の組）。イベント名の表示だけに使う | **「対抗チーム名」に読み替え**（型名は `TeamNames` のまま）。「チーム」は新しい `Team`（データを分ける単位）を指す |
| 「ログインする／ログアウトする」`AdminSession.login / logout` | 維持（引数が「チームID・PIN」に変わる。保持するのは PIN でなくトークン。`logout` は非同期でトークンを失効） |
| 「名前を選ぶ（参加者）」`ParticipantNameStore.save` | チームごとに保存（`save(teamId, name)`。保存は `{teamId, name}`。別チームに変わると選択名を捨てる。AC-127）。キー `pickle.viewer.selectedName.v2` |
| 「運営の操作エラー」`AdminOperationError`（kind: PinRejected/Locked/…） | `TokenRejected`（トークン無効）を追加。`PinRejected`・`Locked` はログイン画面専用。残り回数は持たない。開発者側は `DevOperationError`（`TeamNotFound`・`TeamIdTaken`・`TeamIdReserved`・`DevPinRejected`・`DevLocked`・`ConfirmMismatch` ほか） |
| 「運営の操作窓口（PIN付きの書き込み）」`AdminCommandGateway`（12メソッド） | 「トークン付きの書き込み」。13メソッド（`login`・`logout`・`setMode` を追加、`verifyPin`・`renameSlot` を削除）。第1引数は `token`（`login` は `teamId`・`pin`） |
| 「PIN保持（タブ内）」`AdminPinStore`／`SessionStorageAdminPinStore` | 廃止。`AdminTokenStore`／`LocalStorageAdminTokenStore` |
| 「同期状態」`SyncStatus`（viewer） | 維持。ポーリング間隔は15秒（失敗時の上限30秒）。チームの公開状態（`TeamSummary.mode`）に応じて交流戦・練習を取得。`FailureReason` に `TeamNotFound` を追加 |
| 未対応の用語「参加者／運営」「PIN（合言葉）」 | 運営は「チームIDと運営PINでログインし、サーバーが発行したトークンで認可される」。開発者は「開発者PIN」で別の権限（ドメインの型にはしない）。トークン・PIN は認可の手段でドメインの概念ではない（アプリケーション層の `AdminSession`・`DevSession` とSQL側で扱う） |
| 「通算成績」`PracticeStandings`（複数件の合算） | 全期間・結果ありの試合だけ。**全期間の集計はサーバー**（`standings`。`draws` を含む）。クライアントの `PracticeStandings` は今日の記録に使う |

### 用語の整合チェック結果（変更WF 202612071524）

- 「練習の記録」と「練習会」は同時に使わない（練習会は廃止）。「結果」と「点数」: 試合の入力・状態は「結果」（結果あり・結果なし）、数値の単位は「点」。
- 交流戦の「ラウンド（`RoundNumber`）」と練習の「ラウンド番号（`PracticeRoundNumber`）」は別の型で、日付ごとに数える点が異なる。「参加者」は交流戦の閲覧者・運営の役割を指す語としても残り、練習の名簿の状態は「参加／不参加」と呼んで区別する。
- 「チーム」（データを分ける単位）と「対抗チーム名」（交流戦の2チーム）を混同しない。設計書・コードコメントでは後者を「対抗チーム名」と呼ぶ。

---

## 運営ページの上部タブ化と練習の画面の整理（変更WF 202612081030-admin-tabs-practice-ui で反映）

> 差分設計（delta-ddd-modeling.md・delta-object-design.md O-10）の反映。ドメイン層の型・不変条件の変更は名前の控え（`PracticeRecord.formerNames`・`displayNameOf`）だけで、他の差分は画面・アプリケーション層の用語。

### 追加した用語

| 用語 | 英語名 | コード上の名前 | 層 | 定義・注意 |
|---|---|---|---|---|
| ~~上部タブ~~ → 練習／交流戦の切替 | ~~Top Tab~~ → Mode Toggle | ~~`renderTopTabs`~~ → `renderModeToggle`・`data-action="switch-tab"`・`handler-tabs.ts` の `switchTab` | プレゼンテーション（admin） | **「上部タブ」は変更WF 202612081900 で廃止**（独立した段をやめ、ヘッダーの中の部品にした）。**練習／交流戦の切替**＝ヘッダーの中の「練習」「交流戦」の2つ並びのボタン（`aria-pressed`）。選んだものはサーバーに保存される「モード」（`DisplayMode`）と同じ値で、公開ページの表示も決める。画面の状態を別に持たない（モードは「モードを選ぶ操作の見た目」が練習／交流戦の切替）。詳細は末尾の「練習画面の簡素化・名簿のモーダル化・ヘッダーの簡素化（変更WF 202612081900）」の章 |
| 下部タブバー | Bottom Tab Bar | `renderBottomTabBar`・`BottomTabItem`・`MATCH_TAB_ITEMS`・`PRACTICE_TAB_ITEMS` | プレゼンテーション（admin） | 画面下部の切替。交流戦は進行・編集・取込・設定・共有（`#/…` のハッシュ）、練習は試合・名簿・対戦設定・成績（画面の状態。ハッシュなし）。1つの関数が項目の一覧だけを変えて作る |
| 下部画面 | Bottom Screen | `MatchScreenRoute`・`PracticeView`（`PRACTICE_VIEWS`） | プレゼンテーション（admin） | 下部タブバーの1項目が表す画面。上部タブごとに1つが「開いている」状態になる。運営の `PracticeView` と、公開ページ（閲覧側）の練習の本文を表す `PracticeView` は**別の型**。変更WF 202612081900 で練習の下部画面は試合・名簿・対戦設定の3つ（`PRACTICE_VIEWS`）になり、成績は一時停止中の画面（`SUSPENDED_PRACTICE_VIEWS`）として型に残る |
| 下部画面の記憶 | Bottom Screen Memory | `BottomScreenMemory`（ポート）・`LocalStorageBottomScreenMemory`・`rememberedMatchScreen`・`rememberedPracticeView`・`rememberScreens`（`screen-memory.ts`） | アプリケーション（ポート）／インフラ（admin）／プレゼンテーション | タブごとに最後に開いていた下部画面の名前を、チームごと・端末ごとに覚える。保存先はその端末の localStorage（`pickle.admin.bottomScreen.v1`）だけ。入力途中の文字・スクロール位置は対象外。別の端末へは引き継がない。許可リスト外の値は記憶なしとして既定（交流戦は進行、練習は試合）に戻す |
| 初回の自動選択 | Initial Mode Selection | `ModeService.selectInitial` | アプリケーション（admin） | モードがサーバーで「未選択」と確認できたときだけ、運営の初回ログインで「練習」を選ぶこと。確認できなかったとき（取得の失敗）は行わない |
| 保存待ちのモード | Unsynced Mode | `ModeService.hasUnsynced`・`flush` | アプリケーション（admin） | 画面では切り替わっているが、通信できずサーバーへ保存できていないモード。通信が戻る（`online`・15秒ごと）と保存し直す |
| モードの取得結果 | Restore Result | `RestoreResult`（`Restored`・`ConfirmedUnselected`・`Unchanged`・`Failed`） | アプリケーション（admin） | 再読み込み時にサーバーのモードを取り直した結果。`ConfirmedUnselected` のときだけ初回の自動選択を行う |
| アイコンボタン | Icon Button | `renderIconButton`・`IconKind`（`gear`・`pencil`・`trash`・`logout`） | プレゼンテーション（admin） | 見える文字を持たず、読み上げ名（`aria-label`）だけを持つボタン。絵は線だけのインライン SVG。名簿の行の⚙（対戦設定）・✐（修正）・ゴミ箱（削除）とヘッダーのログアウト（`logout`。変更WF 202612081900）に使う。⚙・✐は `haspopup: 'dialog'`（モーダルを開く）で、`aria-haspopup="dialog"` を付ける |
| 名前の控え | Former Name | `PracticeRecord.formerNames` | ドメイン（practice） | 名簿から削除した人（ラウンドには ID が残る）の名前の控え。サーバーの試合・休みの名前のスナップショットに当たる。表示・成績・サーバーへの送信の名前は `displayNameOf` が引く |
| 表示用の名前 | Display Name Of | `PracticeRecord.displayNameOf(id)`・`REMOVED_MEMBER_NAME` | ドメイン（practice） | 名簿 → 名前の控え → 「（削除した人）」の順で名前を返す。例外を投げない。ID の文字列は画面に出さない |
| 合成 ID | Synthetic Member ID | `practice-state-mapper` の内部（先頭 `ffffffff` の uuid） | インフラ（admin） | 名簿にいない名前（削除した人）に、名前から決まる ID を割り当てたもの（FNV-1a。同じ名前なら同じ ID）。サーバーには送らない。サーバーが振る行 ID と区別するため先頭を `ffffffff` に固定する |

### 廃止・変更した用語

| 用語 | 扱い |
|---|---|
| モード選択（A-MODE）・`renderModeSelect`・「モード切替」・`selectMode`・`#/mode`・`SELECTED_BADGE_TEXT`・`SAVING_TEXT`・`MODE_NOTE_TEXT`・`AdminUiState.modeSaving`・`modeError` | **廃止**（上部タブに置き換え。ハッシュが反対側の画面を指すときは、モード側の画面へ書き換える。旧ブックマーク `#/mode` は壊れずモード側の画面を開く） |
| 練習の「切替ボタン列」（`.practice-tabs`・`renderTabs`。名簿・試合・対戦設定・成績） | **廃止**（練習の下部タブバーに置き換え。並びは試合・名簿・対戦設定・成績。`PRACTICE_VIEWS` が唯一の定義） |
| 「全員を参加」「全員を不参加」（運営画面）・`handler-practice-roster.ts` の `setAllParticipation` | 運営画面の操作として**廃止**（UI・ハンドラ・画面状態から削除）。ドメインの `PracticeRecord.setAllParticipation`・`PracticeSyncService`・RPC・未送信の旧種別の再送は残す |
| 「結果を消す」（運営画面）・`handler-practice-play.ts` の `clearResult` | 運営画面の操作として**廃止**。ドメインの `PracticeRecord.clearResult`・旧種別の再送は残す |
| 「練習の記録をすべて消す」・確認ダイアログ（`renderPracticeClearConfirm`）・`closeClearConfirm`・`PracticeUiState.clearConfirmOpen`・`clearBusy`・`clearFailed` | 運営画面の操作として**廃止**。`PracticeSyncService.clearAll`・`practice_clear_all` は1万試合超の自動削除の周辺の互換のため残す |
| 「結果あり」「結果なし」のバッジ（運営画面）・「保存しました」「送信しています…」「読み込んでいます…」（保存状態バー） | 運営ページの表示として**廃止**（公開ページの表示と、成績に数える規則は変更なし）。保存状態バーは成功時に何も出さない（`renderSaveStatus` が `null` を返す） |
| 名簿の「人を選ぶボタン列」と個人設定（対戦設定の画面内。`practice-settings-member-<id>`・`data-other`） | **移動**（名簿の行の⚙で開く個人設定へ。`practice-member-gear-<id>`・`data-member`。相手の選択肢は名簿の全員。「相手は不参加のため…」の注記は廃止） |
| 「参加」「不参加」の文字入れ替えのトグル（`参加／不参加` のラベル） | **変更**（つまみの位置と ✓ で状態を示す。属性 `role="switch"`・`aria-checked`・`aria-label` は維持） |

### 用語の整合チェック結果（変更WF 202612081030）
- 「タブ」は、公開ページから廃止済みのタブ（上の廃止表）とは別。運営ページの「下部タブバー」だけを指す（「上部タブ」は変更WF 202612081900 で廃止し、「練習／交流戦の切替」に置き換えた）。
- 「モード」は `DisplayMode` のまま。練習／交流戦の切替は「モードを選ぶ操作の見た目」で、状態を二重に持たない。
- 「下部画面の記憶」は、ログアウトしても端末に残る（消さない）。PIN・トークンは保存しない。

---

## 練習画面の簡素化・名簿のモーダル化・ヘッダーの簡素化（変更WF 202612081900-practice-simplify-header で反映）

> 差分設計（delta-ddd-modeling.md）の反映。影響はプレゼンテーション層（画面の見せ方と操作の入口）だけで、ドメイン層（`PracticeRecord`・`PracticeRound`・`PracticeMatch`・ペア決め）の型・不変条件の変更はない。`swapInLatestRound`（最新のラウンド内の入れ替え。人が変わった試合の結果を「結果なし」に戻す）の振る舞いも変えない。レイヤー構成・依存ルール・DDD 採用判断は変更なし（運営ページ・閲覧ページのプレゼンテーション層は関数構成。新規の `render-practice-modal.ts`・`handler-practice-modal.ts` も関数構成〔クラス化部分なし〕と判定）。

### 追加・変更した用語

| 用語 | 英語名 | コード上の名前 | 層 | 定義・注意 |
|---|---|---|---|---|
| 練習／交流戦の切替 | Mode Toggle | `renderModeToggle`・`MODE_TOGGLE_OPTIONS`・`data-action="switch-tab"`・`data-mode` | プレゼンテーション（admin） | ヘッダーの中の「練習」「交流戦」の2つ並びのボタン。選択中は `aria-pressed`。表示モード（`DisplayMode`）を変える操作の入口。旧「上部タブ」（独立した段）を置き換えた。旧「モード切替」（モード選択画面への入口。変更WF 202612081030 で廃止済み）とは別物なので混ぜない |
| モーダル（練習用モーダル） | Practice Modal | `renderPracticeModal`・`PRACTICE_MODAL_ID`・`PracticeModal`・`activePracticeModal`・`closePracticeModal`・`closeMemberSettings` | プレゼンテーション（admin） | 画面の上に重ねて表示し、背景の操作を止める `<dialog>`（`showModal()`）。名簿の⚙（個人設定）と✐（名前の修正）に使う。同時に開くのは1つだけ。確認ダイアログ（DLG-n。`ui.dialog`・`render-dialog.ts`）とは別の部品。`PracticeModal` は画面の状態の用語で、ドメイン層には置かない |
| 名前の選択（選択状態） | Selected Name | `PracticeUiState.swapFirst`・`pickSwap`・`renderName`（`aria-pressed`） | プレゼンテーション（admin） | 試合の画面で、最新のラウンドの名前をタップして選んだ状態。同時に1つだけ。旧「入れ替えの1人目（入れ替えの途中だけ）」を置き換えた。同じ名前をもう一度タップで解除。練習の下部画面の切替・他画面への移動・次の試合を組んだときに解除する |
| 入れ替え | Swap | `pickSwap`・`PracticeRecord.swapInLatestRound` | プレゼンテーション・ドメイン | 試合の画面で名前をタップして選び、次に別の名前をタップして、2人の位置を入れ替えること（最新のラウンド内。別コート・休みの人・同じペアの相手とも可）。旧: 「入れ替え」ボタンから始める手順。人が変わった試合の結果は「結果なし」に戻る。取り消しは設けない（もう一度入れ替える） |
| 作り直し | Redo Round | `redoRound`（関数は残る） | プレゼンテーション | 最新のラウンドを同じ参加者・条件で別の組み合わせにすること。**運営ページに操作を設けない**（廃止。ボタン `practice-redo` を削除）。関数・`PracticeRecordRoundService.redoLatest` は残す |
| 一時停止中の画面・機能 | Suspended Screen | `SUSPENDED_PRACTICE_VIEWS`（成績）・`renderDrum`・`renderOperations`（結果入力・作り直し／入れ替えボタン）・`renderEvents`（イベント管理）・公開ページの `viewToggle`・`renderTotal` | プレゼンテーション | 運営ページ（および公開ページの練習）の画面からは到達できない画面・機能で、コードを残して再表示に備えているもの: 成績・結果入力・イベント管理（入口は `#/events`・ヘッダーのイベント名ボタン・NoEvent のリンク）・公開ページの通算成績。型検査・lint のため、非公開だった関数には `export` を付け「一時停止中（画面から呼ばない）」と書く。「廃止」（コードも削除）とは区別する |
| ヘッダーの切替・チーム名・ログアウトのアイコン | Admin Header | `header(ctx)`（render-admin-app.ts）・`renderModeToggle`・`renderIconButton({ icon: 'logout' })` | プレゼンテーション（admin） | ヘッダーは「チーム名」「練習／交流戦の切替」「ログアウトのアイコン」の3部品・1段だけ。状態表示（現在ラウンド・試合表更新）とイベント名ボタンは廃止 |

### 廃止・変更した用語

| 用語 | 扱い |
|---|---|
| 上部タブ（`renderTopTabs`・`TOP_TAB_MODES`・`.top-tabs`・`role="tablist"`） | **廃止**（練習／交流戦の切替に置き換え。属性は `role="tab"`・`aria-selected` から `aria-pressed` に変わるが、`data-action="switch-tab"`・`data-mode` は同じ） |
| 名簿の行内展開（`renderEditRow`・⚙のパネルの行下展開・`expanded`） | **廃止**（練習用モーダルに置き換え。⚙・✐は `haspopup: 'dialog'`） |
| 「作り直し」「入れ替え」「取消」ボタン（`practice-redo`・`practice-swap-start`・`practice-swap-cancel`）・入れ替えのモード（`swapMode`。画面は読まない） | **廃止**（名前のタップで選んで入れ替える。`swapMode` は一時停止中の方式の状態として型に残す） |
| 成績（運営ページの練習の下部タブ）・結果入力（ドラムロール）・イベント管理への入口 | **一時停止**（上表。コードは残す） |
| 公開ページの練習の「結果」の列・「結果」の行・「今日の試合／通算成績」の切替 | **廃止**（組み合わせと休みだけを出す。通算成績のコードは一時停止として残す） |

### 用語の整合チェック結果（変更WF 202612081900）
- 「選択状態」「入れ替えの1人目」は「選択状態（名前）」に統一する。画面に出す文言（ユーザーに見せる文字）は変えない（「入れ替え」のボタンの文字は廃止）。
- 「モード切替」（旧・廃止済みのモード選択画面への入口）と「練習／交流戦の切替」は別。「タブ」は運営ページの「下部タブバー」だけを指す。
- 「モーダル」は練習用モーダル（⚙・✐）を指し、確認ダイアログ（DLG-n）は「ダイアログ」と呼んで区別する。
- 「一時停止」（コードを残す）と「廃止」（コードも削除）を区別する。

## ログインのチーム選択・QRタブ・運営ヘッダーのパドル（変更WF 202612111000-login-dropdown-qr-tab で反映）
> 差分設計（delta-ddd-modeling.md）の反映。ドメイン層に読み取り専用のポート `TeamChoiceReader` を1つ足した。新しいエンティティ・値オブジェクト・集約はなく、レイヤー構成・依存ルール・DDD 採用判断は変更なし。
### 追加・変更した用語
| 用語 | 英語名 | コード上の名前 | 層 | 定義・注意 |
|---|---|---|---|---|
| チームの選択肢 | Team Choice | `TeamChoiceReader`（ポート）・`TeamChoiceService`・`list_team_choices`（DB の関数） | ドメイン（ポート）・アプリケーション・インフラ | 運営ページのログイン画面で運営が選ぶチームの一覧。持つのは表示名とチームIDだけ。公開ページの「チームを決める」操作とは別で、公開ページには出さない。`TeamChoiceService` は一覧の読み込み状態（`Idle`・`Loading`・`Loaded`・`Failed`）という画面向けの状態だけを持ち、ドメインのルールは持たない |
| チームの選択（ログイン） | Team Selection | `ui.teamIdInput`・`TEAM_SELECT_ID`・`selectTeam` | プレゼンテーション（admin） | ログイン画面で、チームの表示名から1つ選ぶ操作。選択肢にはチームIDを出さない。チームIDを手で入力する欄はない（旧「チームIDの入力」を置き換えた）。直近にログインしたチームが一覧にあれば選んだ状態で開く |
| QR（タブ・画面） | QR | `share`・`#/share`・`renderShare`・A-SHARE | プレゼンテーション（admin） | 運営ページの下部タブと画面の表示名。旧「共有」。交流戦と練習の両方の下部タブにある（交流戦は進行・編集・取込・設定・QR、練習は試合・名簿・対戦設定・QR）。内部名（`share` など）は変えない。「共有」は UI の表示名としては廃止 |
| 隠しの入口（パドル） | Hidden Entrance (Paddle) | `renderPaddleIcon`・`bindPaddle`・`PaddleTapCounter`・`PADDLE_ACTION` | プレゼンテーション（admin） | ピックルボールのパドルのアイコン。最初のタップから5秒以内に10回タップすると開発者ページへ移る。公開ページの左上と、運営ページのログイン後のヘッダーの左端（練習・交流戦の両方）に置く。ログイン画面には置かない。運営のログイン状態は変えない |
### 廃止・変更した用語
| 用語 | 扱い |
|---|---|
| 共有（運営ページの画面・下部タブの表示名） | **廃止**（「QR」に改名。内部名 `share`・`#/share`・`renderShare`・A-SHARE は維持） |
| 共有リンク（`ShareLinkBuilder`） | **維持**。公開ページの URL（`?team=<チームID>`）を作るドメインサービスで、画面名とは別の概念 |
| ヘッダーの3部品（チーム名・切替・ログアウト） | **変更**: パドルを先頭に加えた4部品（パドル・チーム名・練習／交流戦の切替・ログアウト） |
| 下部タブバー（練習の項目） | **変更**: 試合・名簿・対戦設定・QR（`PRACTICE_TAB_ITEMS`）。交流戦は進行・編集・取込・設定・QR |
### 用語の整合チェック結果（変更WF 202612111000）
- 「チームの選択肢」（運営のログイン用の一覧）と、公開ページの「チームを決める」操作（`?team=`・チーム確認・チーム決定）は別の概念として混ぜない。
- 「共有」は UI の表示名としては使わず「QR」と呼ぶ。「共有リンク」はドメインの語として残す。
