# 差分設計: DDD モデリング（レイヤー構成・ユビキタス言語・ドメインモデル）（delta-ddd-modeling.md）

> フェーズ2 Step1。`ddd-modeling`（mode: delta。プロセスC）の手順で作成した。入力: 既存 layered-architecture.md（見出しと練習の追加の節）、既存 ubiquitous-language.md（見出し）、change-requirements.md、impact-analysis.md、approach.md。既存の設計書は変更しない（反映は Step12）。
> 読んだ範囲の制約は末尾 6 章に申告する。ユーザーは全判断を委任済み。決定は「M-n」として 5 章に一覧する。

## 1. 影響箇所の特定（Step 1）

| 観点 | 判定 | 内容 |
|---|---|---|
| レイヤー構成・依存ルール | **変更なし**（確認） | 3成果物（shared-logic・viewer-page・admin-page）のレイヤー構成とドメイン→他層に依存しない原則は維持。チームの範囲は**リポジトリ・ゲートウェイの引数**で表し、交流戦のドメイン（`Event`・`MatchTable`・`RenamePlan` ほか）はチームを知らない（approach.md OCP検討）。ただし「開発者ページ」という新しい成果物（`dev-page`）が加わる（2.3） |
| 設計モデル確定判定 | **再判定が必要**（追加成果物） | `dev-page`（開発者ページ）は、画面・ゲートウェイ・サービスを持つクラス構成（またはクラス＋関数の混合）。viewer-page・admin-page と同じ「準拠するプラットフォーム規定構成」 |
| DDD 採用可否 | 維持（採用） | ルールを持つ（チームID規則・参加状態・結果あり/なし・1万試合の保持・日ごとのラウンド番号）。変更の主体は自チーム |
| ドメインモデル | **変更あり** | 練習の集約を置換（`PracticeSession` → 練習の記録）。`Team` 系の値オブジェクトを新設。結果・参加状態・日付の規則を追加 |
| ユビキタス言語 | **変更あり** | 追加・廃止・読み替えあり（3章） |

## 2. 差分設計

### 2.1 レイヤー構成・依存ルールの変更（before → after）

| 項目 | before | after |
|---|---|---|
| 成果物 | shared-logic・viewer-page・admin-page | ＋**dev-page**（開発者ページ。`dev/index.html`。別バンドル） |
| dev-page の層 | — | presentation（`src/presentation/dev/`）・application（`src/application/dev/`）・infrastructure（`src/infrastructure/dev/`）。domain は shared-logic の `src/domain/team/` を使う |
| 依存ルール | 既存（presentation → application → domain ← infrastructure。viewer-page と admin-page は互いに import しない） | 同じ。**dev-page は viewer-page・admin-page を import しない**（逆も同じ）。3ページが共有してよいのは shared（`src/domain`・`src/shared`）だけ。禁止importの具体は delta-program-structure.md |
| チームの範囲 | なし | **チームIDを、リポジトリ・ゲートウェイ・ポートの引数**（`TeamId` 型）として渡す。交流戦のドメインオブジェクトはチームIDを保持しない（`Event` は変更なし） |
| 認可資格 | PIN（`AdminPin`） | **`AdminToken`（ログインの鍵。アプリケーション層の型）**。ゲートウェイの引数。ドメイン層は認可の概念を持たない（現行どおり） |

### 2.2 ドメインモデルの変更（before → after）

#### A. 新設: チーム（`src/domain/team/`）

| 型 | 種別 | 役割・不変条件 |
|---|---|---|
| `TeamId` | 値オブジェクト | チームID。3〜30文字・`[a-z0-9-]`・先頭末尾は英小文字か数字・**予約語でない**（`ReservedTeamIds`）。生成時に検査し、不正は `TeamIdError`（`TOO_SHORT`・`TOO_LONG`・`INVALID_CHARACTER`・`HYPHEN_AT_EDGE`・`RESERVED`）。同値性は文字列の完全一致。**作成後に変更できない**（変更するメソッドを持たない。AC-109） |
| `TeamDisplayName` | 値オブジェクト | 表示名。前後空白を除いて1〜20文字（AC-110）。**サーバーの `private.name_issue` と同じ禁止文字検査（制御文字・不可視文字・`<` `>`）を持つ**（サーバー側だけに任せず、不正は送信前に弾く）。既存の `EventName` と同じ規則の流用はしない（上限が違うため独立。M-1） |
| `ReservedTeamIds` | 規則（定数集合） | 予約語（delta-infra-interface.md 1章の34語）。判定関数 `isReserved(id)` を持つ。DB の CHECK と一致することを試験で検証 |
| `Team` | 値オブジェクトの組（読み取り用） | `TeamId`＋`TeamDisplayName`。公開ページ・開発者ページで表示する情報。振る舞いは持たない（「ID は不変・表示名だけ変更可」を `withDisplayName(name)` で表す） |
| `ShareLinkBuilder` | ドメインサービス（純粋関数） | `src/domain/team/share-link-builder.ts`。`publicUrl(team: TeamId, baseUrl): string`（`…/?team=<TeamId>`）。**運営ページと開発者ページで共用する**（3ページは互いに import しないため、共有できる `src/domain/team/` に置く。オーケストレータ決定）。QR の描画は各ページの `render-qr-code.ts` が行い、ここは URL の組み立てだけ |
| `DisplayMode` | 値オブジェクト（列挙） | `Practice`・`Match`・`Unselected`（未選択）。公開ページの表示と運営のモードの共通語（M-2） |

#### B. 置換: 練習の集約（`src/domain/practice/`）

| before | after | 理由 |
|---|---|---|
| `PracticeSession`（集約）＋`PracticeSessionId`・`PracticeSessionName`・`PracticeSessionSummary`・`PracticeSessionJson`・`PracticeSessionJsonReader` | **`PracticeRecord`（練習の記録。チームごとに1つの連続した集約）**。ID・名前・一覧・JSON は廃止（AC-044・AC-045） | 練習会の区切りの廃止（REQ-C-008）。行単位保存（D5）のため、JSON の読み書きも不要 |
| `PracticeRoster`（名簿）・`PracticeMember` | 維持＋**`Participation`（参加/不参加）を `PracticeMember` に追加**。既定は「不参加」（AC-120）。`PracticeRoster.participants()` で参加の人だけを返す。`remove` は行ごと削除（`active` 印・`MAX_TOTAL` は廃止）。一括の `setAllParticipation(participating)` を持つ（AC-144。状態が変わる人だけを変える）。名簿の名前（`PracticeMemberName`）は区切り文字と OPEN を許可する（サーバーは `name_issue` の 'team' 相当で、REQUIRED・TOO_LONG・INVALID_CHAR だけ検査する） | REQ-C-009 |
| `PracticeRound`・`PracticeMatch` | `PracticeRound`（現行は `number: number`〔1以上の整数〕・`participants`・`matches`・`resting` を `MemberId` で保持）に **`PlayDate`（JST の日付）と日ごとの `PracticeRoundNumber`** を追加。`PracticeMatch`（現行は `courtNumber`・`pairA`・`pairB`・`score: MatchScore`）の点数を **`MatchResult`（結果なし／結果あり）**に置換 | REQ-C-008・REQ-C-012 |
| `MatchScore`（`ScoreValue`）・`ScoredMatchRecord`・`PracticeStandings` | 現行の `ScoreValue` は 0〜99 の整数（`clamp` あり）、`MatchScore` は「ペアA・Bそれぞれ未入力 null または点数」を持ち**半入力を許す**（両方入ると記録済み）。after: 範囲は 0〜30（AC-103）。**半入力は廃止**し、`MatchResult`（`None`＝結果なし／`Scored(a, b)`）に置き換える（DB の CHECK「両方 NULL か両方 0〜30」と一致）。`ScoreValue.clamp` は削除する。`PracticeStandings` は結果ありの試合だけを数え、引き分け（`draws`。0対0を含む同点）も数える（現行の `PlayerStanding.draws` を維持。サーバー集計の `standings` と同じ項目）。`ScoredMatchRecord` は「結果ありの試合の記録」の名前で維持（集計の入力） | REQ-C-012 |
| `MemberId` | **現行は「練習会の中の通し番号」（1以上の整数。ubiquitous-language.md 161行）**。after: 端末が採番する uuid 文字列（サーバーの `practice_members.id`。人ごとの設定の相手指定も `member_id`）。ペア決めのアルゴリズムは名簿内の添字（数値）で動くため変更しない（変換は `PairingContextBuilder`）。サーバーが試合の4人を名前で保存するため、行変換（`PracticeRowMapper`）が名簿と ID↔名前を変換する（delta-program-structure.md I-PS7）。**オーケストレータ決定（委任）**: `MemberId` はサーバーの行 ID（`practice_members.id`。uuid の文字列）に合わせる。名簿から削除した人は**行ごと消す**（現行の `PracticeMember.active`〔削除済み印〕と `PracticeRoster.MAX_TOTAL = 300`〔削除済みを含む上限〕は廃止し、名簿の上限は100名のみ）。過去の試合の名前は、その時点の名前を試合の側に残す（スナップショット。`PracticeMatch` は4人の名前を持つ）。delta-infra-interface.md I-11 と delta-object-design.md 5.5 の U-1 と一致 | REQ-C-007・REQ-C-009 |
| `MemberSettings`・`PairingContext` | 維持（現行の型名は `MemberSetting`・`MemberSettingEntry`・`MemberSettingsBook`・`PairingContext`）。ただし**参加の人だけを対象に**する（`PairingContext` は参加の人の名簿から作る）。**履歴（試合数の窓・ペア回数・対戦回数・途中参加）の範囲は「今日（JST）のラウンド」**（練習会1件から変更。オーケストレータ決定。delta-object-design.md O-6）。固定ペアの相手が不参加のときは、その固定ペアの条件を**適用しない**（AC-137）。不参加の人の設定は保持（AC-122） | REQ-C-009・REQ-C-010 |
| `PairingPlanner`・`PairingEvaluator`・`PairingSearch`・`PairingRandom` | **変更なし**（アルゴリズム・優先順位・重みづけ。AC-118） | 変更を最小にする |

**`PracticeRecord`（集約ルート）の責務・不変条件**

| 項目 | 内容 |
|---|---|
| 持つもの | 名簿（`PracticeRoster`）・試合全体の対戦種類設定（既存の `MatchupRules`）・ラウンドの列（`PracticeRound`。日付つき）。チームIDは持たない（チームの範囲はリポジトリの引数） |
| 振る舞い | `addMember`・`modifyMember`（**改名のときは今日の試合の4名の名前と休みの名前も新名に置き換える**。同じ人なので途中参加扱いにならない。M-4）・`removeMember`（**削除した人だけ**過去・今日の試合に名前を残す＝スナップショット）・`setParticipation`・`setAllParticipation`（AC-144。状態が変わる人だけを変え、アプリケーション層は**バッチ RPC 1回**〔`practice_set_all_participation`〕で送る。m-1）・`importMembers`（新しい人は不参加。既存の人は変えない）・`appendRound(plan, today, courtCount)`（アプリケーション層が `PairingContextBuilder`・`PairingPlanner` で作った組み合わせ〔`RoundPlan`〕を、**今日（JST）の次のラウンド番号**で追加）・`replaceLatestRound(plan)`（作り直し。結果は `None` に戻る）・`swapInLatestRound(...)`（2人の入れ替え。人が変わった試合の結果は `None` に戻る）。名前は現行の `PracticeSession` の `replaceLatestRound`・`swapInLatestRound` を維持し、delta-object-design.md と一致させる（オーケストレータ整合）・`recordResult(matchId, a, b)`・`clearResult(matchId)`・`clearAllMatches()`・`standings()`（全期間・結果ありだけ）・`todayRound(today)` |
| 不変条件 | (1) 名簿は100名以下・名前は完全一致で一意。(2) ラウンド番号は日付ごとに1から連番。(3) 1ラウンドの試合は25以下。(4) 結果は両方0〜30。(5) 総試合数が1万を超えたときの古い順（日付→ラウンド番号）の削除は**サーバー（W24）だけ**が行う（AC-138。クライアントのドメインには持たない。m-8）。(6) 参加者が4人未満のときは組み合わせを作れず失敗する（既存の `PracticeError` の `NOT_ENOUGH_PARTICIPANTS`。AC-053。表示の文言は既存の「参加者が4人未満のため、ラウンドを作れません」を維持）。(7) 作成済みのラウンド・記録済みの結果は、参加状態の変更で変わらない（AC-050） |
| 副作用 | なし（純粋なドメイン）。時刻と乱数は引数で受ける（既存の `PracticeDate`・`PairingRandom` の方針を維持） |
| テスト観点 | 参加者だけで組む・固定ペア相手が不参加・途中参加の優先・日をまたぐとラウンド番号が1に戻る・1万試合を超えたときの古い順の削除・結果なしを成績に数えない・0対0は結果あり |

**その他の追加・変更（`src/domain/practice/`）**

| 型 | 種別 | 内容 |
|---|---|---|
| `PlayDate` | 値オブジェクト | JST の日付（`YYYY-MM-DD`）。`fromInstant(date, 'Asia/Tokyo')`。比較可能。旧 `PracticeDate`（練習会の日付）を置き換える（AC-131・AC-141） |
| `PracticeRoundNumber` | 値オブジェクト | 1 以上の整数。日付ごとに採番（`next(existing)`）。**交流戦の `RoundNumber`（`src/domain/schedule/round-number.ts`。1〜30）が現行にあるため、別名にする**（delta-program-structure.md I-PS5。本書の他の箇所の練習の `RoundNumber` は `PracticeRoundNumber` と読み替える） |
| `MatchResult` | 値オブジェクト | `None`（結果なし）または `Scored(a, b)`（0〜30）。`isScored()`。**0対0は `Scored(0,0)`**（引き分け。AC-071）。`clear()` で `None` に戻す。「一度でも動かしたら結果あり」は、動かした側の値＋動かさなかった側の 0 で `Scored` を作る規則（`fromDrum(first, second)`。AC-069） |
| （`PracticeRetention` は作らない） | — | 総試合数の上限（10000）と古い順の削除（AC-129・AC-138）は**サーバーだけ**の規則。クライアントは `practice_get_state` の結果に従う（二重実装による食い違いを避ける。m-8） |
| ~~`MatchupPolicy`~~（作らない） | — | 現行に `PracticeSettings` という型はなく、対戦種類6通りの許可/禁止は既存の **`MatchupRules`**（`matchup-rules.ts`。`allAllowed`・`restore`・`isAllowed`・`with`・`toRecord`）が持つ。意味は変更なく、改名の利益がないため**そのまま使う**（delta-program-structure.md I-PS6。本書の他の箇所の `MatchupPolicy` は `MatchupRules` と読み替える） |

#### C. 廃止するドメインの型（影響範囲の再確認）
`PracticeSession`・`PracticeSessionId`・`PracticeSessionName`・`PracticeSessionSummary`・`PracticeSessionJson`・`PracticeSessionJsonReader`・`PracticeDate`（`PlayDate` に置換）。これらを参照するポート `PracticeSessionRepository`（read）は、`PracticeViewReader` に置換（delta-object-design.md）。

#### D. ポートの変更（`src/domain/ports/`）
| ポート | before → after |
|---|---|
| `EventRepository`・`MatchTableRepository` | メソッドに `TeamId` を加える（`EventRepository`: `loadCurrent(team)`・`listSummaries(team)`・`load(team, eventId)`。`MatchTableRepository`: `findByEventId(team, eventId)`）。交流戦のドメインはチームを知らない（呼び出し側が渡す） |
| `EventChangeNotifier` | `start(team, listener)`（実体のメソッド名に合わせる。delta-object-design.md O-9）。通知の型に `PracticeChanged` と `ModeChanged` を追加 |
| `PracticeSessionRepository` | 廃止 → **`PracticeViewReader`**（練習の記録の読み取り：今日の試合・成績・名簿） |
| 新規: `TeamReader` | `find(teamId): Promise<TeamSummary \| null>`（`get_team`。モード・版数を含む） |

### 2.3 品質チェック（Step 3。ドメインのうち変更対象のみ）

| チェック | 結果 |
|---|---|
| ドメインモデル貧血症 | `TeamId`・`PlayDate`・`MatchResult` は規則を自身が持つ。`PracticeRecord` は振る舞い（`appendRound` ほか）を持つ。`Team` は表示用の組で振る舞いが少ないが、値オブジェクト（`withDisplayName`）であり許容（M-1） |
| 集約境界 | `PracticeRecord` は名簿・ラウンド・設定を含む。1万試合は大きいが、**永続化は行単位**（D5）で、集約全体をメモリに読むのは運営の画面の「今日」の分だけ（ドメイン操作の入力は名簿＋今日のラウンド。過去は集計のためサーバーが行う）。集約が大きい懸念に対し、`standings()` はクライアントでは**今日の記録だけ**で計算し、全期間はサーバー集計の結果を使う（M-4。詳細は delta-object-design.md の `PracticeProgress`） |
| インフラ浸食 | ドメインは Supabase・localStorage・`Date.now()` に依存しない（時刻・乱数は引数） |
| ユビキタス言語の統一 | `~Manager`・`~Data`・`~Helper` を使わない。3章の辞書で統一 |

## 3. ユビキタス言語辞書の更新（ubiquitous-language.md への変更）

### 3.1 追加

| 用語（日本語） | クラス・識別子（英語） | 定義 |
|---|---|---|
| チーム | `Team`・`TeamId` | データを分ける単位。チームIDと表示名を持つ。開発者だけが作る |
| チームID | `TeamId` | 英小文字・数字・ハイフンの3〜30文字。公開ページのURLに使う。作成後に変えられない |
| チーム表示名 | `TeamDisplayName` | 画面に出すチームの名前（1〜20文字）。変更できる |
| 予約語 | `ReservedTeamIds` | チームIDに使えない語（`admin`・`dev` など。一覧は設計で決めた34語） |
| 運営ログイン／ログインの鍵（トークン） | `AdminToken`・`AdminSession` | 運営がチームIDとPINでログインしたときにサーバーが発行する鍵。端末に保存し、以降の操作の認可に使う。PIN自体は保存しない |
| 開発者 | — | チームを作り管理する人。運営とは別の権限（開発者PIN） |
| 開発者PIN | `DevPin`（アプリケーション層のみ） | 開発者ページのログインに使う合言葉。運営PINとは別。メモリ内にだけ保持 |
| モード | `DisplayMode` | 運営が選ぶ「練習」「交流戦」。公開ページの表示と共通。未選択もある |
| 参加／不参加 | `Participation` | 練習の名簿の人ごとの状態。不参加の人は組み合わせに入れない。追加した人は不参加から始まる |
| 練習の記録 | `PracticeRecord` | チームごとの、練習の名簿・参加状態・対戦設定・試合・結果をまとめた1つの連続した記録（練習会に代わる） |
| 練習の日付 | `PlayDate` | 日本時間（JST）の日付。試合に付く。ラウンド番号を日ごとに数える |
| ラウンド番号（練習） | `PracticeRoundNumber` | 日付ごとに1から数える。交流戦のラウンド（`RoundNumber`）とは別。現行の「ラウンド（練習）」の項（`PracticeRound`。`RoundNumber` とは別の概念）と整合 |
| 結果あり／結果なし | `MatchResult`（`Scored`／`None`） | 一度でもドラムロールを動かした試合が「結果あり」。成績に数えるのは結果ありだけ |
| ドラムロール | `DrumRoll`（プレゼンテーション層） | 数字（0〜30）を上下に回して選ぶ入力部品 |
| 今日の試合 | `TodayRound` | 日本時間の今日のうち、最後に組んだラウンドのコートごとの組み合わせ（公開ページ） |
| 通算成績 | `PracticeStandings` | 全期間の、結果ありの試合の人ごとの勝敗・得失点（既存の語。全期間に変更） |
| 未送信 | `PendingChange`（アプリケーション層） | 通信できずに端末に一時保存した練習の変更 |
| 対戦設定 | — | 練習の画面の名前（旧「設定」）。試合全体の対戦種類と、参加の人ごとの設定 |
| 練習の記録の全消去 | `clearAllMatches` | 練習の試合の記録をすべて消す操作（名簿・対戦設定は残る） |

### 3.2 廃止・読み替え

| 用語 | 扱い |
|---|---|
| 練習会・練習会ID・練習会名・練習日の一覧 | **廃止**（練習の記録に置換）。`PracticeSession*` の語も廃止 |
| アップロード（練習） | **廃止**（自動保存） |
| 運営PIN（保持） | 「ログイン時にだけ入力する合言葉」に読み替え（保持しない。トークンが代わる） |
| 設定（練習の画面） | 「対戦設定」に改名 |
| 運営 | 「チームの運営」と読み替え |
| 点数（練習） | 「結果」に統一（点数ボタン入力の廃止）。数値は「点」のまま |
| 「未設定」（性別） | 維持（判定では男として扱う） |

### 3.2.1 現行の ubiquitous-language.md（185行）の個別の行との照合（Step1 補正）

現行の辞書を全行読み、before の用語・型名・備考が本書の after と食い違う行を次のとおり確定した。反映は Step12。

| 現行の行（節） | 現行の内容 | after |
|---|---|---|
| 「チーム」（エンティティ・値オブジェクト） | `Team`／`TeamNames`（2つのチーム名の組）。イベント名の表示にだけ使う | **日本語は「対抗チーム」に読み替える**（英語名 `Opposing Team`。型名 `TeamNames` は変更しない）。新しい「チーム」（`Team`・`TeamId`。データを分ける単位）と英語名 `Team` が衝突するため、現行の行の英語名を改める（M-5 の具体化） |
| 「チーム名（2つの組）」「名前の制約（…チーム名1〜20…）」（phase8 の追加用語） | `TeamNames`／`TeamName`、チーム名1〜20 | 「対抗チーム名」に読み替え。**新しい `TeamDisplayName`（チーム表示名・1〜20文字）は別の型**（規則の数値が同じでも共用しない。M-1） |
| 「ラウンド」 | `RoundNumber`（VO。1始まり） | 変更なし。練習のラウンド番号は **`PracticeRoundNumber`** に別名（現行の「ラウンド（練習）」の備考「交流戦の `RoundNumber`・ラウンドとは別の概念」と整合。delta-program-structure.md I-PS5） |
| 「練習会」「練習会ID」「練習会の名前」「練習日（日付）」（練習機能の追加） | `PracticeSession`・`PracticeSessionId`・`PracticeSessionName`・`PracticeDate` | 廃止（3.2 の表のとおり）。`PracticeDate` は `PlayDate`（JST の日付。時刻・タイムゾーンを引数で受ける）に置き換え |
| 「メンバーID」 | `MemberId`（練習会の中の通し番号。1以上の整数） | **端末が採番する uuid 文字列に変える**（名簿の行IDとして保存され、人ごとの設定の相手指定にも使う。「名前の修正で変わらない」の性質は維持）。2.2B の `MemberId` の行を参照 |
| 「参加者（その日出る人）」 | `participants`（属性）。名簿の部分集合。追加（遅刻）・外す（早退） | **`Participation`（参加／不参加）に置き換え**。名簿の各人が持つ状態で、追加時は不参加。「遅刻」「早退」は「途中参加」「早退」を、トグルの切り替えとして表す（AC-051） |
| 「点数」 | `MatchScore`・`ScoreValue`（0〜99・未入力あり。両ペアが入ると記録済み） | **「結果」に読み替え**。`MatchResult`（`None`＝結果なし／`Scored`＝結果あり。0〜30）。半入力はなくなる。「点」は数値の単位として残る |
| 「通算成績」 | `PracticeStandings`（複数件の合算）。名前の完全一致で合算 | 全期間・結果ありの試合だけ。**全期間の集計はサーバー**（`get_practice_view` の `standings`）。クライアントのドメイン（`PracticeStandings`）は今日の記録に使う（M-4）。名前の完全一致で合算する規則は維持 |
| 「ラウンド（練習）」「試合（練習）」 | `PracticeRound`・`PracticeMatch` | 維持。日付（`PlayDate`）と日ごとの番号を持つ。試合の4人はサーバーに名前で保存される（名簿から外れても残る） |
| 「アップロード」 | `upload`（運営PIN必須。同じ練習会IDは上書き） | 廃止（自動保存）。読み替え先はなし |
| 「ログインする／ログアウトする」 | `AdminSession.login / logout`（UC-011・013） | 維持（引数が「チームID・PIN」に変わる。保持するのは PIN でなくトークン） |
| 「PIN保持（タブ内）」（アプリケーション層・インフラ層） | `AdminPinStore`／`SessionStorageAdminPinStore` | 廃止。`AdminTokenStore`／`LocalStorageAdminTokenStore`（トークンとチームIDを localStorage に保存）に置き換え |
| 「運営の操作エラー」 | `AdminOperationError`（kind: `PinRejected`・`Locked`・`Validation`・`Conflict`・`Communication`・`ServiceUnavailable`・`Unexpected`・`NotLoggedIn`） | `PinRejected` を `TokenRejected`（トークン無効）に置き換え、ログイン専用の失敗（`PinRejected`〔ログイン画面で「チームIDまたはPINが正しくありません」を表示。残り回数は出さない〕）は別に持つ（delta-infra-interface.md 2.3）。`TeamNotFound`・`TeamIdTaken`・`TeamIdReserved`・`DevPinRejected`・`DevLocked` は開発者ページ側の型（`DevOperationError`） |
| 「運営の操作窓口（PIN付きの書き込み）」 | `AdminCommandGateway`／`SupabaseAdminCommandGateway`（12メソッド） | 「トークン付きの書き込み」に読み替え。メソッドの引数が `pin` から `token` に変わる |
| 「選択名（メモリ＋端末内保存）」「名前の保持（端末内）」 | `ParticipantSelection`・`ParticipantNameStore`／`LocalStorageNameStore` | 保存するのが `{teamId, name}` に変わり、チームが変わると名前を捨てる（AC-127）。キーは `pickle.viewer.selectedName.v2` |
| 「未対応の用語」の「参加者／運営」「PIN（合言葉）」 | 運営は PIN による認可（`AdminSession` とサーバー側RPC） | 「運営はチームIDと PIN でログインし、サーバーが発行したトークンで認可される」に更新。**「開発者」「開発者PIN」を追加**（3.1 のとおり。ドメインの型にはしない） |

### 3.3 「未対応の用語（要注意）」への追記
- 「チーム」は既存の交流戦で「チーム名（チームA・チームB）」として別の意味でも使われている（`events.team1_name`・`team2_name`）。**今回の「チーム」（データを分ける単位）と区別する**ため、交流戦の「チーム名」は「**対抗チーム名**」と呼ぶ（M-5。画面の文言は変えない。設計書・コードのコメントでの呼び方）。実装上の識別子（`team1Name`・`team2Name`）は変更しない。

## 4. 配置への影響（delta-program-structure.md への申し送り）
- `src/domain/team/`（新設）、`src/domain/practice/` の置換、`src/domain/ports/` のポート変更。dev-page の3層。詳細は delta-program-structure.md・delta-object-design.md。

## 5. AI決定の一覧

| # | 決定 | 根拠 |
|---|---|---|
| M-1 | `TeamDisplayName` を `EventName` と別の型にする（上限20文字・独立） | 規則の変更が連動するのを避ける（OCP）。`Team` は振る舞いの少ない値の組として許容 |
| M-2 | モードを `DisplayMode` 列挙（`Practice`・`Match`・`Unselected`）で表す | 公開と運営で同じ語。未選択を null にせず明示 |
| M-3 | **（QA 指摘対応で改訂）** 1万試合の保持規則はサーバー（RPC）だけが持つ。クライアントの `PracticeRetention.trim` は削除した（当初案は両方に持って試験で一致を確認していた） | 規則の二重実装による食い違いを避け、サーバーを唯一の正とする（m-8） |
| M-4 | クライアントの `PracticeRecord` は名簿・設定・**今日のラウンド**を扱い、全期間の通算成績はサーバー集計を使う | 1万試合を毎回運ばない（転送量）。集約の肥大化を避ける |
| M-5 | 交流戦の「チーム名」を、設計書上は「対抗チーム名」と呼ぶ | 新しい「チーム」と衝突する語の整理。識別子・画面の文言は変えない |
| M-6 | dev-page は独立した成果物（3層）とする。viewer・admin と相互に import しない | `check:dist` のバンドル分離規則（D1） |
| M-7 | **オーケストレータ決定（委任）**: (1) `MemberId` は uuid 文字列・削除は行ごと・過去の試合は名前のスナップショット（`active`・`MAX_TOTAL` 廃止）。(2) 通算・人ごとの成績に引き分け（`draws`）を含める。(3) ペア決めの履歴の範囲は今日（JST）のラウンド。(4) 公開への反映は版数の Realtime 通知＋15秒ポーリング（版数の比較で判定）。(5) `ShareLinkBuilder` を `src/domain/team/` に置き運営・開発者ページで共用。(6) 名前の衝突回避: `PracticeRoundNumber`・`MatchupRules`（`MatchupPolicy` は作らない）・パドル SVG は `src/presentation/viewer/paddle-icon.svg`。(7) 一括の参加操作 `setAllParticipation`（AC-144）を追加 | delta 間の食い違いの解消（Step1 整合作業） |
| M-8 | **オーケストレータ決定（委任・QA 指摘対応 Step5）**: (1) 改名はサーバーが同じトランザクションで試合・休みの名前も更新し、クライアントの `modifyMember` も同様に置き換える。名簿から削除した人だけ名前を残す（M-4）。(2) 全員トグルはバッチ RPC 1回（m-1）。(3) 保持規則はサーバーだけ（m-8）。(4) 日付をまたいだら運営画面は今日の分だけを表示し、前日の結果は修正できない。深夜0時でペア履歴は新しい日にリセット（m-8） | QA 指摘の解消 |

## 6. 読んだ範囲と制約（R-7 に関する申告。Step1 補正で更新）
- 既存 `ubiquitous-language.md`: 1〜185行を**全行読んだ**（3.2.1 に照合結果）。
- 既存 `layered-architecture.md`（329行）は、**本補正では読んでいない**（見出しの一覧のみ）。2.1 の「レイヤー構成・依存ルールの変更なし」の判断と、dev-page の追加が layered-architecture.md の成果物・設計モデルの確定判定（成果物ごとの表）と矛盾しないかは**未確認**。Step2 以降で全行を読んで再確認する必要がある。
- 型名・構造の before は、現行 `src/domain/practice/`（32ファイル）の `export` 宣言と、`member-id.ts`・`practice-match.ts`・`practice-round.ts`・`matchup-rules.ts`・`match-score.ts` の冒頭（各40〜70行）を読んで実体に合わせた。`practice-roster.ts`・`practice-member.ts`・`practice-standings.ts`・`member-settings.ts`・`pairing-context.ts` の本文は**読んでいない**（`export` 宣言のみ）。そのため `PracticeRecord` の振る舞い（2.2B）と現行 `PracticeSession`（`practice-session.ts` 63行以降のクラス）の責務の差分の網羅確認は未了。
- 適用上の注意: 本書の他の箇所に残る `MatchupPolicy`・練習の `RoundNumber`・「旧 `PracticeSettings`」の語は、2.2B の補正（`MatchupRules`・`PracticeRoundNumber`）に読み替える。
