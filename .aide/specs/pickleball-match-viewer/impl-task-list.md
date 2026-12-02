# 実装タスクリスト: pickleball-match-viewer

生成日時: 2026-11-30 17:50
総タスク数: 136（親タスク）/ 244（実装単位＝サブタスク＋サブタスクなしの親タスク）／うちサブタスク 155
フェーズ数: 9（フェーズ0〜8）

> 生成方法: impl-task-planning (aide-powers skill) と impl-planner-prompt.md の手順に従い、サブエージェント起動不可の環境のためオーケストレータが代行して生成した（手順・出力フォーマットは変更していない）。ユーザーの事前承認指示「確認は不要。最後まで回し切ること」に基づき、判断はAIが安全側（堅実・ルール準拠・YAGNI）で行い「AI判断」として理由を明記する。
> 本プロジェクトは TypeScript のため、プロンプトテンプレートの Python 前提表記（`__init__`・`src/*.py`・`pytest`）は TypeScript（コンストラクタ・`*.ts`・Vitest）に読み替えた。また入力設計書は実在する `object-design-*-{layer}.md`（shared-logic/viewer-page/admin-page別）・`function-spec-*.md`・`infra-interface-design.md`・`program-structure.md` を使用した（テンプレートの固定名 `object-design-domain.md` 等は本プロジェクトに存在しない）。

## 運用ルール・AI判断（タスク分解方針）

| # | 判断 | 理由 |
|---|---|---|
| 1 | 親タスク=1ファイル（クラスまたは関数群）。サブタスク=クラスの publicメソッド／複数関数ファイルの関数／SQLファイル内のRPC・関数 | impl-task-planning の2層構造ルール |
| 2 | 値オブジェクト・列挙型・例外・型のみのファイル・サービスが1メソッドだけのクラスは、サブタスクを分けず親タスクを実装単位とする（`find`・`validate` 等の単一メソッドのクラスは1サブタスクとして記載） | スキルの「メソッドのないクラス（値オブジェクト、列挙型、例外クラス等）はサブタスクなし」に従う。ただし PlayerName・CurrentRound・TimeOfDay・EventSettings・CourtId・Roster は factory＋小さな振る舞いを持つため、親タスク単位で全メソッドを網羅して試験する（懸念事項として報告） |
| 3 | 型の相互参照（domain-errors.ts の例外が SlotRef・PlayerName 等を `import type` で参照し、値オブジェクトは DomainValidationError を送出する）は型のみの循環で実行時の循環ではない。依存グラフは実行時依存で構築し、各タスクの検証は Vitest（型検査なし）と ESLint、型検査（`npm run typecheck`）はフェーズ末で全体に対し実行する | 循環依存扱いで設計修正を求めると進行不能になるが、設計は TypeScript として成立している（設計不備ではなく「型検査のタイミング」の問題）。ユーザーへの報告事項として記録 |
| 4 | 試験は「ダミー・モック禁止」（layered-architecture.md）。接続を伴うクラスのタスクは、実Supabase（試験用プロジェクト）と DB定義タスク（フェーズ2）・共通インフラ（フェーズ3）に依存させた | 試験に実物が必要なため、アプリ層の統合試験タスクがインフラ実装タスクの後ろに並ぶ（依存方向の設計とは逆順に見えるが、コード上の依存方向は変わらない） |
| 5 | ESLint設定・Vitest設定・Vite設定・tsconfig を最初のフェーズ0に置き、以降の全タスクの前提とする | 環境検証メモで検証済みの設定を正式化するため。禁止import検査を初期から効かせる |
| 6 | 設計の実装優先順位（第1段階ポーリング→第2段階Realtime→第3段階QR・過去イベント）は、クラスが1ファイル=1親タスクのため段階別に分離せず、サブタスク順序（`start`→`refresh`→…）とマイルストーンの確認順で守る | 同一ファイルを複数親タスクで編集すると競合するため |
| 7 | 閲覧ページ(フェーズ4)は運営ページより先に仕上げ、実機（スマホ）での確認を早く得る | 成功基準S1〜S3（3タップ・30秒反映）の検証を早期化 |
| 8 | `*.browser.test.ts` は Vitest ブラウザモード＋ `@vitest/browser-playwright` ＋ ローカルの Google Chrome（`channel: 'chrome'`）で実行する。CI（GitHub Actions）では当面実行しない（program-structure.md 9章） | 環境検証メモ（phase2レポート）で実Chromeでの動作を確認済み |
| 9 | `SheetJsMatchTableFileParser` タスクは、検証で判明した「vendor の `xlsx.mini.min.js`（UMD）は `vite dev`・Vitestブラウザ（未バンドル）では動的importしても公開APIが得られない（本番ビルドでは動作）」を前提に着手時に方式を決める（`xlsx.mjs`（ESM, 本番チャンク488KB）への切替を design-sync で設計書へ反映するか、UMD対応の読込を用いるか） | 設計書は「mini不足なら full に切替」と記載済み。実装WFで確定する事項（phase2レポートの懸念事項参照） **【決定済み・フェーズ6（2026-12-03）】** vendor の `xlsx.mini.min.js`（UMD）を維持し、`loadSheetJsModule`（動的 import の戻り→`default`→`globalThis.XLSX` の順に公開APIを取得）で読む。`xlsx.mjs`（約488KB）への切替は不要。実Chrome（Vitestブラウザ＝vite dev相当）と本番ビルド（遅延チャンク257,155バイト）の両方で動作を確認済み。設計書は design-sync で反映済み（object-design-admin-page-infrastructure.md 末尾「フェーズ6」#1）。 |

## 全体の依存関係（フェーズ間）

```mermaid
graph TD
    F0["フェーズ0: 基盤設定（設定ファイル・型宣言）（タスク 1〜7）"]
    F1["フェーズ1: 共通基盤（shared・ドメイン層・テスト補助）（タスク 8〜51）"]
    F2["フェーズ2: Supabase DB（スキーマ・RLS・RPC・pgTAP）（タスク 52〜58）"]
    F3["フェーズ3: 共通インフラ（Supabase読み取り・購読）（タスク 59〜65）"]
    F4["フェーズ4: 閲覧ページ（UC-001〜009）（タスク 66〜85）"]
    F5["フェーズ5: 運営基盤（認証・PIN付き実行・Undo・運営インフラ）（タスク 86〜101）"]
    F6["フェーズ6: 運営ユースケースサービス（取込・編集・切替・イベント管理）（タスク 102〜112）"]
    F7["フェーズ7: 運営ページ プレゼンテーション（タスク 113〜133）"]
    F8["フェーズ8: 公開・検査・運用（CI/CD・配信物検査・運用手順）（タスク 134〜136）"]
    F0 --> F1
    F0 --> F2
    F1 --> F3
    F2 --> F3
    F3 --> F4
    F3 --> F5
    F2 --> F5
    F5 --> F6
    F6 --> F7
    F4 --> F7
    F7 --> F8
```

- 並列スタート: フェーズ0とフェーズ2（DBは設定に依存しない）は並行に着手できる。フェーズ4（閲覧）とフェーズ5（運営基盤）はフェーズ3完了後に並行に着手できる。

## フェーズ0: 基盤設定（設定ファイル・型宣言）

### 依存グラフ

```mermaid
graph TD
    T1["1: tsconfig.json"]
    T2["2: vite.config.ts"]
    T3["3: vitest.config.ts"]
    T4["4: eslint.config.js"]
    T5["5: .env.example"]
    T6["6: src/vite-env.d.ts"]
    T7["7: src/types/vendor-sheetjs.d.ts"]
    T1 --> T2
    T1 --> T3
    T1 --> T4
    T1 --> T6
    T1 --> T7
```

（他フェーズのタスクへの依存は下表「依存先」列に記載。グラフはフェーズ内の依存のみ描画）

### 実行リンク

- **並列スタート**（フェーズ内の依存先なし。他フェーズの依存先が完了していれば同時に着手可能）: 1, 5
- **リンク**（矢印の左が完了したら右を開始）: 1 → 2, 1 → 3, 1 → 4, 1 → 6, 1 → 7

### 依存エッジの根拠

各タスクの依存先と、依存の理由（依存先の種別ごとに1文）。理由が書けない依存は設定していない。DIPに従い、具象→具象の依存はテストに実物が必要な場合（ダミー禁止方針）に限り設定した。

| タスク | 依存先 | 理由 |
|---|---|---|
| 1 | なし | （依存なし） |
| 2 | 1 | ビルド・型・テスト・静的解析の設定が先に必要 |
| 3 | 1 | ビルド・型・テスト・静的解析の設定が先に必要 |
| 4 | 1 | ビルド・型・テスト・静的解析の設定が先に必要 |
| 5 | なし | （依存なし） |
| 6 | 1 | ビルド・型・テスト・静的解析の設定が先に必要 |
| 7 | 1 | ビルド・型・テスト・静的解析の設定が先に必要 |

### 並列実行予測

依存先がすべて完了した時点で起動可能になるタスク群（全体のWave番号＝最長依存経路の深さ。フェーズ0・2は並行）:

| Wave | 起動可能タスク（このフェーズ内） | 並列度 |
|---|---|---|
| 1 | 1, 5 | 2 |
| 2 | 2, 3, 4, 6, 7 | 5 |

### タスク詳細

| # | タスク | ステータス | 対象ファイル | テストファイル | 依存先 | 設計参照 |
|---|--------|-----------|-------------|--------------|--------|---------|
| 1 | tsconfig.json | ✅ done | `tsconfig.json` | （なし） | なし | program-structure.md 7.1 |
| 2 | vite.config.ts | ✅ done | `vite.config.ts` | （なし） | 1 | program-structure.md 7.1・tech-references/vite-multi-page-structure.md |
| 3 | vitest.config.ts | ✅ done | `vitest.config.ts` | （なし） | 1 | program-structure.md 6章・7.1 |
| 4 | eslint.config.js | ✅ done | `eslint.config.js` | （なし） | 1 | program-structure.md 5章（5.2・5.3・5.5） |
| 5 | .env.example | ✅ done | `.env.example` | （なし） | なし | program-structure.md 7.2 |
| 6 | src/vite-env.d.ts | ✅ done | `src/vite-env.d.ts` | （なし） | 1 | program-structure.md 1章 |
| 7 | src/types/vendor-sheetjs.d.ts | ✅ done | `src/types/vendor-sheetjs.d.ts` | （なし） | 1 | program-structure.md 12章 #3・dev-environment.md 5章 |

### ユーザー試験マイルストーン

- フェーズ0完了条件: `npm run typecheck`・`npm run lint`・`npm test`（0件でも成功）が実行できる。確認内容: 設定ファイルが program-structure.md 5・6・7章と一致し、環境検証メモ（phase2レポート Step2）の検証済み設定と矛盾しない。ユーザー試験: なし（画面なし）。

## フェーズ1: 共通基盤（shared・ドメイン層・テスト補助）

### 依存グラフ

```mermaid
graph TD
    T8["8: resolveLogLevel / LogLevel"]
    T9["9: formatLogLine / redactSecrets"]
    T10["10: createLogger / Logger / LogSink"]
    T11["11: formatClock"]
    T12["12: readConnectionConfig / ConfigurationError"]
    T13["13: ValidationIssue"]
    T14["14: Result<T,E>"]
    T15["15: normalizeText / countCodePoints / hasForbiddenChar"]
    T16["16: DomainError 系7例外"]
    T17["17: DataAccessError"]
    T18["18: EventId"]
    T19["19: PlayerName"]
    T20["20: TeamName"]
    T21["21: TeamNames"]
    T22["22: EventName"]
    T23["23: TimeOfDay"]
    T24["24: CourtId"]
    T25["25: EventSettings"]
    T26["26: RoundNumber"]
    T27["27: CurrentRound"]
    T28["28: RoundSchedule"]
    T29["29: Slot"]
    T30["30: SlotPosition"]
    T31["31: SlotRef"]
    T32["32: Pair"]
    T33["33: Match（エンティティ）"]
    T34["34: Roster"]
    T35["35: MatchTable（集約ルート）"]
    T36["36: Event（集約ルート）"]
    T37["37: EventSnapshot"]
    T38["38: EventSummary"]
    T39["39: ParticipantRound"]
    T40["40: NextMatchResult"]
    T41["41: RoundOverview / MatchOverview"]
    T42["42: テスト補助ビルダー（実クラスで試合表・イベントを組み立てる）"]
    T43["43: NextMatchFinder"]
    T44["44: RoundOverviewBuilder"]
    T45["45: RawMatchRow"]
    T46["46: ImportIssue / ImportIssueCode"]
    T47["47: MatchTableImportReport"]
    T48["48: MatchTableImportValidator"]
    T49["49: EventRepository（ポート）"]
    T50["50: MatchTableRepository（ポート）"]
    T51["51: EventChangeNotifier ほか（ポート）"]
    T8 --> T9
    T8 --> T10
    T9 --> T10
    T13 --> T16
    T16 --> T17
    T16 --> T18
    T14 --> T18
    T13 --> T18
    T15 --> T19
    T16 --> T19
    T14 --> T19
    T13 --> T19
    T15 --> T20
    T16 --> T20
    T14 --> T20
    T13 --> T20
    T20 --> T21
    T15 --> T22
    T16 --> T22
    T14 --> T22
    T13 --> T22
    T16 --> T23
    T14 --> T23
    T13 --> T23
    T16 --> T24
    T14 --> T24
    T13 --> T24
    T23 --> T25
    T24 --> T25
    T16 --> T25
    T14 --> T25
    T13 --> T25
    T16 --> T26
    T14 --> T26
    T13 --> T26
    T26 --> T27
    T16 --> T27
    T25 --> T28
    T26 --> T28
    T23 --> T28
    T19 --> T29
    T16 --> T30
    T26 --> T31
    T24 --> T31
    T30 --> T31
    T29 --> T32
    T19 --> T32
    T26 --> T33
    T24 --> T33
    T32 --> T33
    T29 --> T33
    T30 --> T33
    T19 --> T33
    T19 --> T34
    T14 --> T34
    T13 --> T34
    T18 --> T35
    T33 --> T35
    T31 --> T35
    T34 --> T35
    T24 --> T35
    T26 --> T35
    T19 --> T35
    T16 --> T35
    T18 --> T36
    T22 --> T36
    T21 --> T36
    T25 --> T36
    T34 --> T36
    T27 --> T36
    T24 --> T36
    T16 --> T36
    T36 --> T37
    T35 --> T37
    T28 --> T37
    T26 --> T37
    T19 --> T37
    T18 --> T38
    T22 --> T38
    T26 --> T39
    T23 --> T39
    T24 --> T39
    T29 --> T39
    T39 --> T40
    T26 --> T41
    T23 --> T41
    T24 --> T41
    T29 --> T41
    T19 --> T41
    T37 --> T42
    T35 --> T42
    T36 --> T42
    T34 --> T42
    T37 --> T43
    T40 --> T43
    T39 --> T43
    T19 --> T43
    T42 --> T43
    T37 --> T44
    T41 --> T44
    T42 --> T44
    T46 --> T47
    T35 --> T47
    T45 --> T48
    T46 --> T48
    T47 --> T48
    T18 --> T48
    T25 --> T48
    T34 --> T48
    T33 --> T48
    T35 --> T48
    T19 --> T48
    T24 --> T48
    T26 --> T48
    T32 --> T48
    T29 --> T48
    T42 --> T48
    T37 --> T49
    T38 --> T49
    T18 --> T49
    T17 --> T49
    T35 --> T50
    T18 --> T50
    T17 --> T50
    T18 --> T51
```

（他フェーズのタスクへの依存は下表「依存先」列に記載。グラフはフェーズ内の依存のみ描画）

### 実行リンク

- **並列スタート**（フェーズ内の依存先なし。他フェーズの依存先が完了していれば同時に着手可能）: 8, 11, 12, 13, 14, 15, 45, 46
- **リンク**（矢印の左が完了したら右を開始）: 8 → 9, 8 → 10, 9 → 10, 13 → 16, 16 → 17, 16 → 18, 14 → 18, 13 → 18, 15 → 19, 16 → 19, 14 → 19, 13 → 19, 15 → 20, 16 → 20, 14 → 20, 13 → 20, 20 → 21, 15 → 22, 16 → 22, 14 → 22, 13 → 22, 16 → 23, 14 → 23, 13 → 23, 16 → 24, 14 → 24, 13 → 24, 23 → 25, 24 → 25, 16 → 25, 14 → 25, 13 → 25, 16 → 26, 14 → 26, 13 → 26, 26 → 27, 16 → 27, 25 → 28, 26 → 28, 23 → 28, 19 → 29, 16 → 30, 26 → 31, 24 → 31, 30 → 31, 29 → 32, 19 → 32, 26 → 33, 24 → 33, 32 → 33, 29 → 33, 30 → 33, 19 → 33, 19 → 34, 14 → 34, 13 → 34, 18 → 35, 33 → 35, 31 → 35, 34 → 35, 24 → 35, 26 → 35, 19 → 35, 16 → 35, 18 → 36, 22 → 36, 21 → 36, 25 → 36, 34 → 36, 27 → 36, 24 → 36, 16 → 36, 36 → 37, 35 → 37, 28 → 37, 26 → 37, 19 → 37, 18 → 38, 22 → 38, 26 → 39, 23 → 39, 24 → 39, 29 → 39, 39 → 40, 26 → 41, 23 → 41, 24 → 41, 29 → 41, 19 → 41, 37 → 42, 35 → 42, 36 → 42, 34 → 42, 37 → 43, 40 → 43, 39 → 43, 19 → 43, 42 → 43, 37 → 44, 41 → 44, 42 → 44, 46 → 47, 35 → 47, 45 → 48, 46 → 48, 47 → 48, 18 → 48, 25 → 48, 34 → 48, 33 → 48, 35 → 48, 19 → 48, 24 → 48, 26 → 48, 32 → 48, 29 → 48, 42 → 48, 37 → 49, 38 → 49, 18 → 49, 17 → 49, 35 → 50, 18 → 50, 17 → 50, 18 → 51

### 依存エッジの根拠

各タスクの依存先と、依存の理由（依存先の種別ごとに1文）。理由が書けない依存は設定していない。DIPに従い、具象→具象の依存はテストに実物が必要な場合（ダミー禁止方針）に限り設定した。

| タスク | 依存先 | 理由 |
|---|---|---|
| 8 | 3, 4 | ビルド・型・テスト・静的解析の設定が先に必要 |
| 9 | 3, 4, 8 | ビルド・型・テスト・静的解析の設定が先に必要／ロガー・接続設定等の共通関数を使う |
| 10 | 8, 9 | ロガー・接続設定等の共通関数を使う |
| 11 | 3, 4 | ビルド・型・テスト・静的解析の設定が先に必要 |
| 12 | 3, 4 | ビルド・型・テスト・静的解析の設定が先に必要 |
| 13 | 3, 4 | ビルド・型・テスト・静的解析の設定が先に必要 |
| 14 | 3, 4 | ビルド・型・テスト・静的解析の設定が先に必要 |
| 15 | 3, 4 | ビルド・型・テスト・静的解析の設定が先に必要 |
| 16 | 13 | ドメイン型を引数・戻り値・内部で参照する |
| 17 | 16 | ドメイン型を引数・戻り値・内部で参照する |
| 18 | 13, 14, 16 | ドメイン型を引数・戻り値・内部で参照する |
| 19 | 13, 14, 15, 16 | ドメイン型を引数・戻り値・内部で参照する |
| 20 | 13, 14, 15, 16 | ドメイン型を引数・戻り値・内部で参照する |
| 21 | 20 | ドメイン型を引数・戻り値・内部で参照する |
| 22 | 13, 14, 15, 16 | ドメイン型を引数・戻り値・内部で参照する |
| 23 | 13, 14, 16 | ドメイン型を引数・戻り値・内部で参照する |
| 24 | 13, 14, 16 | ドメイン型を引数・戻り値・内部で参照する |
| 25 | 13, 14, 16, 23, 24 | ドメイン型を引数・戻り値・内部で参照する |
| 26 | 13, 14, 16 | ドメイン型を引数・戻り値・内部で参照する |
| 27 | 16, 26 | ドメイン型を引数・戻り値・内部で参照する |
| 28 | 23, 25, 26 | ドメイン型を引数・戻り値・内部で参照する |
| 29 | 19 | ドメイン型を引数・戻り値・内部で参照する |
| 30 | 16 | ドメイン型を引数・戻り値・内部で参照する |
| 31 | 24, 26, 30 | ドメイン型を引数・戻り値・内部で参照する |
| 32 | 19, 29 | ドメイン型を引数・戻り値・内部で参照する |
| 33 | 19, 24, 26, 29, 30, 32 | ドメイン型を引数・戻り値・内部で参照する |
| 34 | 13, 14, 19 | ドメイン型を引数・戻り値・内部で参照する |
| 35 | 16, 18, 19, 24, 26, 31, 33, 34 | ドメイン型を引数・戻り値・内部で参照する |
| 36 | 16, 18, 21, 22, 24, 25, 27, 34 | ドメイン型を引数・戻り値・内部で参照する |
| 37 | 19, 26, 28, 35, 36 | ドメイン型を引数・戻り値・内部で参照する |
| 38 | 18, 22 | ドメイン型を引数・戻り値・内部で参照する |
| 39 | 23, 24, 26, 29 | ドメイン型を引数・戻り値・内部で参照する |
| 40 | 39 | ドメイン型を引数・戻り値・内部で参照する |
| 41 | 19, 23, 24, 26, 29 | ドメイン型を引数・戻り値・内部で参照する |
| 42 | 34, 35, 36, 37 | ドメイン型を引数・戻り値・内部で参照する |
| 43 | 19, 37, 39, 40, 42 | ドメイン型を引数・戻り値・内部で参照する |
| 44 | 37, 41, 42 | ドメイン型を引数・戻り値・内部で参照する |
| 45 | 3, 4 | ビルド・型・テスト・静的解析の設定が先に必要 |
| 46 | 3, 4 | ビルド・型・テスト・静的解析の設定が先に必要 |
| 47 | 35, 46 | ドメイン型を引数・戻り値・内部で参照する |
| 48 | 18, 19, 24, 25, 26, 29, 32, 33, 34, 35, 42, 45, 46, 47 | ドメイン型を引数・戻り値・内部で参照する |
| 49 | 17, 18, 37, 38 | ドメイン型を引数・戻り値・内部で参照する |
| 50 | 17, 18, 35 | ドメイン型を引数・戻り値・内部で参照する |
| 51 | 18 | ドメイン型を引数・戻り値・内部で参照する |

### 並列実行予測

依存先がすべて完了した時点で起動可能になるタスク群（全体のWave番号＝最長依存経路の深さ。フェーズ0・2は並行）:

| Wave | 起動可能タスク（このフェーズ内） | 並列度 |
|---|---|---|
| 3 | 8, 11, 12, 13, 14, 15, 45, 46 | 8 |
| 4 | 9, 16 | 2 |
| 5 | 10, 17, 18, 19, 20, 22, 23, 24, 26, 30 | 10 |
| 6 | 21, 25, 27, 29, 31, 34, 38, 51 | 8 |
| 7 | 28, 32, 36, 39, 41 | 5 |
| 8 | 33, 40 | 2 |
| 9 | 35 | 1 |
| 10 | 37, 47, 50 | 3 |
| 11 | 42, 49 | 2 |
| 12 | 43, 44, 48 | 3 |

### タスク詳細

| # | タスク | ステータス | 対象ファイル | テストファイル | 依存先 | 設計参照 |
|---|--------|-----------|-------------|--------------|--------|---------|
| 8 | resolveLogLevel / LogLevel | ✅ done | `src/shared/log-level.ts` | `tests/shared/log-level.test.ts` | 3, 4 | function-spec-shared-logic.md |
| 9 | formatLogLine / redactSecrets | ✅ done | `src/shared/log-format.ts` | `tests/shared/log-format.test.ts` | 3, 4, 8 | function-spec-shared-logic.md |
| 9.1 | └ formatLogLine | ✅ done | （同一ファイル） | （同一テストファイル） | 親の依存先 | function-spec-shared-logic.md |
| 9.2 | └ redactSecrets | ✅ done | （同一ファイル） | （同一テストファイル） | 9.1 | function-spec-shared-logic.md |
| 10 | createLogger / Logger / LogSink | ✅ done | `src/shared/logger.ts` | `tests/shared/logger.test.ts` | 8, 9 | function-spec-shared-logic.md |
| 11 | formatClock | ✅ done | `src/shared/format-clock.ts` | `tests/shared/format-clock.test.ts` | 3, 4 | function-spec-shared-logic.md |
| 12 | readConnectionConfig / ConfigurationError | ✅ done | `src/shared/connection-config.ts` | `tests/shared/connection-config.test.ts` | 3, 4 | function-spec-shared-logic.md |
| 13 | ValidationIssue | ✅ done | `src/domain/common/validation-issue.ts` | （なし） | 3, 4 | object-design-shared-logic-domain.md 例外クラス |
| 14 | Result<T,E> | ✅ done | `src/domain/common/result.ts` | （なし） | 3, 4 | object-design-shared-logic-domain.md 例外クラス |
| 15 | normalizeText / countCodePoints / hasForbiddenChar | ✅ done | `src/domain/common/text-rules.ts` | `tests/domain/common/text-rules.test.ts` | 3, 4 | object-design-shared-logic-domain.md 共通の制約値 |
| 15.1 | └ normalizeText | ✅ done | （同一ファイル） | （同一テストファイル） | 親の依存先 | object-design-shared-logic-domain.md 共通の制約値 |
| 15.2 | └ countCodePoints | ✅ done | （同一ファイル） | （同一テストファイル） | 15.1 | object-design-shared-logic-domain.md 共通の制約値 |
| 15.3 | └ hasForbiddenChar | ✅ done | （同一ファイル） | （同一テストファイル） | 15.2 | object-design-shared-logic-domain.md 共通の制約値 |
| 16 | DomainError 系7例外 | ✅ done | `src/domain/errors/domain-errors.ts` | `tests/domain/errors/domain-errors.test.ts` | 13 | object-design-shared-logic-domain.md 例外クラス |
| 17 | DataAccessError | ✅ done | `src/domain/errors/data-access-error.ts` | `tests/domain/errors/data-access-error.test.ts` | 16 | object-design-shared-logic-domain.md 例外クラス |
| 18 | EventId | ✅ done | `src/domain/names/event-id.ts` | `tests/domain/names/event-id.test.ts` | 13, 14, 16 | object-design-shared-logic-domain.md 値オブジェクト（名称系） |
| 19 | PlayerName | ✅ done | `src/domain/names/player-name.ts` | `tests/domain/names/player-name.test.ts` | 13, 14, 15, 16 | object-design-shared-logic-domain.md 値オブジェクト（名称系）・共通の制約値 |
| 20 | TeamName | ✅ done | `src/domain/names/team-name.ts` | `tests/domain/names/team-name.test.ts` | 13, 14, 15, 16 | object-design-shared-logic-domain.md 値オブジェクト（名称系） |
| 21 | TeamNames | ✅ done | `src/domain/names/team-names.ts` | `tests/domain/names/team-names.test.ts` | 20 | object-design-shared-logic-domain.md 値オブジェクト（名称系） |
| 22 | EventName | ✅ done | `src/domain/names/event-name.ts` | `tests/domain/names/event-name.test.ts` | 13, 14, 15, 16 | object-design-shared-logic-domain.md 値オブジェクト（名称系） |
| 23 | TimeOfDay | ✅ done | `src/domain/schedule/time-of-day.ts` | `tests/domain/schedule/time-of-day.test.ts` | 13, 14, 16 | object-design-shared-logic-domain.md 値オブジェクト（時刻・ラウンド・コート系） |
| 24 | CourtId | ✅ done | `src/domain/schedule/court-id.ts` | `tests/domain/schedule/court-id.test.ts` | 13, 14, 16 | object-design-shared-logic-domain.md 値オブジェクト（時刻・ラウンド・コート系） |
| 25 | EventSettings | ✅ done | `src/domain/schedule/event-settings.ts` | `tests/domain/schedule/event-settings.test.ts` | 13, 14, 16, 23, 24 | object-design-shared-logic-domain.md 値オブジェクト（時刻・ラウンド・コート系） |
| 26 | RoundNumber | ✅ done | `src/domain/schedule/round-number.ts` | `tests/domain/schedule/round-number.test.ts` | 13, 14, 16 | object-design-shared-logic-domain.md 値オブジェクト（時刻・ラウンド・コート系） |
| 27 | CurrentRound | ✅ done | `src/domain/schedule/current-round.ts` | `tests/domain/schedule/current-round.test.ts` | 16, 26 | object-design-shared-logic-domain.md 値オブジェクト（時刻・ラウンド・コート系） |
| 28 | RoundSchedule | ✅ done | `src/domain/schedule/round-schedule.ts` | `tests/domain/schedule/round-schedule.test.ts` | 23, 25, 26 | object-design-shared-logic-domain.md 値オブジェクト（時刻・ラウンド・コート系） |
| 29 | Slot | ✅ done | `src/domain/match-table/slot.ts` | `tests/domain/match-table/slot.test.ts` | 19 | object-design-shared-logic-domain.md 枠・ペア・名簿系 |
| 30 | SlotPosition | ✅ done | `src/domain/match-table/slot-position.ts` | `tests/domain/match-table/slot-position.test.ts` | 16 | object-design-shared-logic-domain.md 枠・ペア・名簿系 |
| 31 | SlotRef | ✅ done | `src/domain/match-table/slot-ref.ts` | `tests/domain/match-table/slot-ref.test.ts` | 24, 26, 30 | object-design-shared-logic-domain.md 枠・ペア・名簿系 |
| 32 | Pair | ✅ done | `src/domain/match-table/pair.ts` | `tests/domain/match-table/pair.test.ts` | 19, 29 | object-design-shared-logic-domain.md 枠・ペア・名簿系 |
| 33 | Match（エンティティ） | ✅ done | `src/domain/match-table/match.ts` | `tests/domain/match-table/match.test.ts` | 19, 24, 26, 29, 30, 32 | object-design-shared-logic-domain.md エンティティ Match |
| 33.1 | └ of | ✅ done | （同一ファイル） | （同一テストファイル） | 親の依存先 | object-design-shared-logic-domain.md エンティティ Match |
| 33.2 | └ slotAt | ✅ done | （同一ファイル） | （同一テストファイル） | 33.1 | object-design-shared-logic-domain.md エンティティ Match |
| 33.3 | └ withSlot | ✅ done | （同一ファイル） | （同一テストファイル） | 33.2 | object-design-shared-logic-domain.md エンティティ Match |
| 33.4 | └ participants | ✅ done | （同一ファイル） | （同一テストファイル） | 33.3 | object-design-shared-logic-domain.md エンティティ Match |
| 33.5 | └ includes | ✅ done | （同一ファイル） | （同一テストファイル） | 33.4 | object-design-shared-logic-domain.md エンティティ Match |
| 34 | Roster | ✅ done | `src/domain/event/roster.ts` | `tests/domain/event/roster.test.ts` | 13, 14, 19 | object-design-shared-logic-domain.md 枠・ペア・名簿系 |
| 35 | MatchTable（集約ルート） | ✅ done | `src/domain/match-table/match-table.ts` | `tests/domain/match-table/match-table.test.ts` | 16, 18, 19, 24, 26, 31, 33, 34 | object-design-shared-logic-domain.md エンティティ MatchTable |
| 35.1 | └ create | ✅ done | （同一ファイル） | （同一テストファイル） | 親の依存先 | object-design-shared-logic-domain.md エンティティ MatchTable |
| 35.2 | └ roundCount | ✅ done | （同一ファイル） | （同一テストファイル） | 35.1 | object-design-shared-logic-domain.md エンティティ MatchTable |
| 35.3 | └ matchesOf | ✅ done | （同一ファイル） | （同一テストファイル） | 35.2 | object-design-shared-logic-domain.md エンティティ MatchTable |
| 35.4 | └ highestUsedCourt | ✅ done | （同一ファイル） | （同一テストファイル） | 35.3 | object-design-shared-logic-domain.md エンティティ MatchTable |
| 35.5 | └ participantsOf | ✅ done | （同一ファイル） | （同一テストファイル） | 35.4 | object-design-shared-logic-domain.md エンティティ MatchTable |
| 35.6 | └ restPlayersOf | ✅ done | （同一ファイル） | （同一テストファイル） | 35.5 | object-design-shared-logic-domain.md エンティティ MatchTable |
| 35.7 | └ appears | ✅ done | （同一ファイル） | （同一テストファイル） | 35.6 | object-design-shared-logic-domain.md エンティティ MatchTable |
| 35.8 | └ slotAt | ✅ done | （同一ファイル） | （同一テストファイル） | 35.7 | object-design-shared-logic-domain.md エンティティ MatchTable |
| 35.9 | └ renameSlot | ✅ done | （同一ファイル） | （同一テストファイル） | 35.8 | object-design-shared-logic-domain.md エンティティ MatchTable |
| 35.10 | └ openSlot | ✅ done | （同一ファイル） | （同一テストファイル） | 35.9 | object-design-shared-logic-domain.md エンティティ MatchTable |
| 35.11 | └ assignRestPlayer | ✅ done | （同一ファイル） | （同一テストファイル） | 35.10 | object-design-shared-logic-domain.md エンティティ MatchTable |
| 35.12 | └ namesNotIn | ✅ done | （同一ファイル） | （同一テストファイル） | 35.11 | object-design-shared-logic-domain.md エンティティ MatchTable |
| 36 | Event（集約ルート） | ✅ done | `src/domain/event/event.ts` | `tests/domain/event/event.test.ts` | 16, 18, 21, 22, 24, 25, 27, 34 | object-design-shared-logic-domain.md エンティティ Event |
| 36.1 | └ restore | ✅ done | （同一ファイル） | （同一テストファイル） | 親の依存先 | object-design-shared-logic-domain.md エンティティ Event |
| 36.2 | └ rename | ✅ done | （同一ファイル） | （同一テストファイル） | 36.1 | object-design-shared-logic-domain.md エンティティ Event |
| 36.3 | └ changeTeamNames | ✅ done | （同一ファイル） | （同一テストファイル） | 36.2 | object-design-shared-logic-domain.md エンティティ Event |
| 36.4 | └ changeSettings | ✅ done | （同一ファイル） | （同一テストファイル） | 36.3 | object-design-shared-logic-domain.md エンティティ Event |
| 36.5 | └ replaceRoster | ✅ done | （同一ファイル） | （同一テストファイル） | 36.4 | object-design-shared-logic-domain.md エンティティ Event |
| 36.6 | └ switchRound | ✅ done | （同一ファイル） | （同一テストファイル） | 36.5 | object-design-shared-logic-domain.md エンティティ Event |
| 36.7 | └ nextRound | ✅ done | （同一ファイル） | （同一テストファイル） | 36.6 | object-design-shared-logic-domain.md エンティティ Event |
| 36.8 | └ previousRound | ✅ done | （同一ファイル） | （同一テストファイル） | 36.7 | object-design-shared-logic-domain.md エンティティ Event |
| 36.9 | └ isRosterMember | ✅ done | （同一ファイル） | （同一テストファイル） | 36.8 | object-design-shared-logic-domain.md エンティティ Event |
| 37 | EventSnapshot | ✅ done | `src/domain/event/event-snapshot.ts` | `tests/domain/event/event-snapshot.test.ts` | 19, 26, 28, 35, 36 | object-design-shared-logic-domain.md 結果の値オブジェクト |
| 37.1 | └ roundCount | ✅ done | （同一ファイル） | （同一テストファイル） | 親の依存先 | object-design-shared-logic-domain.md 結果の値オブジェクト |
| 37.2 | └ schedule | ✅ done | （同一ファイル） | （同一テストファイル） | 37.1 | object-design-shared-logic-domain.md 結果の値オブジェクト |
| 37.3 | └ restPlayersOf | ✅ done | （同一ファイル） | （同一テストファイル） | 37.2 | object-design-shared-logic-domain.md 結果の値オブジェクト |
| 38 | EventSummary | ✅ done | `src/domain/event/event-summary.ts` | （なし） | 18, 22 | object-design-shared-logic-domain.md 結果の値オブジェクト |
| 39 | ParticipantRound | ✅ done | `src/domain/query/participant-round.ts` | （なし） | 23, 24, 26, 29 | object-design-shared-logic-domain.md 結果の値オブジェクト |
| 40 | NextMatchResult | ✅ done | `src/domain/query/next-match-result.ts` | （なし） | 39 | object-design-shared-logic-domain.md 結果の値オブジェクト |
| 41 | RoundOverview / MatchOverview | ✅ done | `src/domain/query/round-overview.ts` | （なし） | 19, 23, 24, 26, 29 | object-design-shared-logic-domain.md 結果の値オブジェクト |
| 42 | テスト補助ビルダー（実クラスで試合表・イベントを組み立てる） | ✅ done | `tests/support/domain-builders.ts` | （なし） | 34, 35, 36, 37 | program-structure.md 6章（tests/support） |
| 43 | NextMatchFinder | ✅ done | `src/domain/query/next-match-finder.ts` | `tests/domain/query/next-match-finder.test.ts` | 19, 37, 39, 40, 42 | object-design-shared-logic-domain.md ドメインサービス NextMatchFinder |
| 43.1 | └ find | ✅ done | （同一ファイル） | （同一テストファイル） | 親の依存先 | object-design-shared-logic-domain.md ドメインサービス NextMatchFinder |
| 44 | RoundOverviewBuilder | ✅ done | `src/domain/query/round-overview-builder.ts` | `tests/domain/query/round-overview-builder.test.ts` | 37, 41, 42 | object-design-shared-logic-domain.md ドメインサービス RoundOverviewBuilder |
| 44.1 | └ build | ✅ done | （同一ファイル） | （同一テストファイル） | 親の依存先 | object-design-shared-logic-domain.md ドメインサービス RoundOverviewBuilder |
| 44.2 | └ buildRound | ✅ done | （同一ファイル） | （同一テストファイル） | 44.1 | object-design-shared-logic-domain.md ドメインサービス RoundOverviewBuilder |
| 45 | RawMatchRow | ✅ done | `src/domain/match-table-import/raw-match-row.ts` | （なし） | 3, 4 | object-design-shared-logic-domain.md 枠・ペア・名簿系 |
| 46 | ImportIssue / ImportIssueCode | ✅ done | `src/domain/match-table-import/import-issue.ts` | （なし） | 3, 4 | object-design-shared-logic-domain.md ImportIssue.code 一覧 |
| 47 | MatchTableImportReport | ✅ done | `src/domain/match-table-import/match-table-import-report.ts` | `tests/domain/match-table-import/match-table-import-report.test.ts` | 35, 46 | object-design-shared-logic-domain.md 結果の値オブジェクト |
| 48 | MatchTableImportValidator | ✅ done | `src/domain/match-table-import/match-table-import-validator.ts` | `tests/domain/match-table-import/match-table-import-validator.test.ts` | 18, 19, 24, 25, 26, 29, 32, 33, 34, 35, 42, 45, 46, 47 | object-design-shared-logic-domain.md ドメインサービス MatchTableImportValidator |
| 48.1 | └ validate | ✅ done | （同一ファイル） | （同一テストファイル） | 親の依存先 | object-design-shared-logic-domain.md ドメインサービス MatchTableImportValidator |
| 49 | EventRepository（ポート） | ✅ done | `src/domain/ports/event-repository.ts` | （なし） | 17, 18, 37, 38 | object-design-shared-logic-domain.md リポジトリインターフェース |
| 50 | MatchTableRepository（ポート） | ✅ done | `src/domain/ports/match-table-repository.ts` | （なし） | 17, 18, 35 | object-design-shared-logic-domain.md リポジトリインターフェース |
| 51 | EventChangeNotifier ほか（ポート） | ✅ done | `src/domain/ports/event-change-notifier.ts` | （なし） | 18 | object-design-shared-logic-domain.md リポジトリインターフェース |

### ユーザー試験マイルストーン

- フェーズ1完了条件: shared・ドメイン層の単体テストが全PASS（モック・ダミーなし、実データ）、`npm run lint`（禁止importゼロ）・`npm run typecheck`（型の循環参照を含む全体）がPASS。ユーザー試験: なし（画面なし。業務ルールの確認はユーザーが試験項目表を査読）。

## フェーズ2: Supabase DB（スキーマ・RLS・RPC・pgTAP）

### 依存グラフ

```mermaid
graph TD
    T52["52: supabase/config.toml"]
    T53["53: マイグレーション1 create_tables"]
    T54["54: マイグレーション2 rls_and_grants ＋ 01_rls_and_grants.test.sql"]
    T55["55: マイグレーション3 private_pin_functions ＋ 02_pin_and_lock.test.sql"]
    T56["56: マイグレーション4 rpc_read ＋ 03_rpc_read.test.sql"]
    T57["57: マイグレーション5 rpc_admin ＋ 04/05/06 pgTAP"]
    T58["58: マイグレーション6 realtime_publication"]
    T52 --> T53
    T53 --> T54
    T53 --> T55
    T54 --> T56
    T55 --> T56
    T55 --> T57
    T56 --> T57
    T53 --> T58
```

（他フェーズのタスクへの依存は下表「依存先」列に記載。グラフはフェーズ内の依存のみ描画）

### 実行リンク

- **並列スタート**（フェーズ内の依存先なし。他フェーズの依存先が完了していれば同時に着手可能）: 52
- **リンク**（矢印の左が完了したら右を開始）: 52 → 53, 53 → 54, 53 → 55, 54 → 56, 55 → 56, 55 → 57, 56 → 57, 53 → 58

### 依存エッジの根拠

各タスクの依存先と、依存の理由（依存先の種別ごとに1文）。理由が書けない依存は設定していない。DIPに従い、具象→具象の依存はテストに実物が必要な場合（ダミー禁止方針）に限り設定した。

| タスク | 依存先 | 理由 |
|---|---|---|
| 52 | なし | （依存なし） |
| 53 | 52 | 試験・実行でDB定義（RPC・権限）が先に必要 |
| 54 | 53 | 試験・実行でDB定義（RPC・権限）が先に必要 |
| 55 | 53 | 試験・実行でDB定義（RPC・権限）が先に必要 |
| 56 | 54, 55 | 試験・実行でDB定義（RPC・権限）が先に必要 |
| 57 | 55, 56 | 試験・実行でDB定義（RPC・権限）が先に必要 |
| 58 | 53 | 試験・実行でDB定義（RPC・権限）が先に必要 |

### 並列実行予測

依存先がすべて完了した時点で起動可能になるタスク群（全体のWave番号＝最長依存経路の深さ。フェーズ0・2は並行）:

| Wave | 起動可能タスク（このフェーズ内） | 並列度 |
|---|---|---|
| 1 | 52 | 1 |
| 2 | 53 | 1 |
| 3 | 54, 55, 58 | 3 |
| 4 | 56 | 1 |
| 5 | 57 | 1 |

### タスク詳細

| # | タスク | ステータス | 対象ファイル | テストファイル | 依存先 | 設計参照 |
|---|--------|-----------|-------------|--------------|--------|---------|
| 52 | supabase/config.toml | ✅ done | `supabase/config.toml` | （なし） | なし | program-structure.md 7.1・10章 |
| 53 | マイグレーション1 create_tables | ✅ done | `supabase/migrations/20261201100000_create_tables.sql` | （なし） | 52 | infra-interface-design.md 2.3・テーブル定義 |
| 54 | マイグレーション2 rls_and_grants ＋ 01_rls_and_grants.test.sql | ⏸ 保留 | `supabase/migrations/20261201100100_rls_and_grants.sql` | `supabase/tests/database/01_rls_and_grants.test.sql` | 53 | infra-interface-design.md 2.3・RLS |
| 55 | マイグレーション3 private_pin_functions ＋ 02_pin_and_lock.test.sql | ⏸ 保留 | `supabase/migrations/20261201100200_private_pin_functions.sql` | `supabase/tests/database/02_pin_and_lock.test.sql` | 53 | function-spec-supabase-schema-and-rpc.md |
| 55.1 | └ private.check_pin | ⏸ 保留 | （同一ファイル） | （同一テストファイル） | 親の依存先 | function-spec-supabase-schema-and-rpc.md |
| 55.2 | └ private.set_admin_pin | ⏸ 保留 | （同一ファイル） | （同一テストファイル） | 55.1 | function-spec-supabase-schema-and-rpc.md |
| 55.3 | └ private.touch_event | ⏸ 保留 | （同一ファイル） | （同一テストファイル） | 55.2 | function-spec-supabase-schema-and-rpc.md |
| 55.4 | └ private.name_issue | ⏸ 保留 | （同一ファイル） | （同一テストファイル） | 55.3 | function-spec-supabase-schema-and-rpc.md |
| 56 | マイグレーション4 rpc_read ＋ 03_rpc_read.test.sql | ⏸ 保留 | `supabase/migrations/20261201100300_rpc_read.sql` | `supabase/tests/database/03_rpc_read.test.sql` | 54, 55 | function-spec-supabase-schema-and-rpc.md |
| 56.1 | └ public.get_snapshot | ⏸ 保留 | （同一ファイル） | （同一テストファイル） | 親の依存先 | function-spec-supabase-schema-and-rpc.md |
| 57 | マイグレーション5 rpc_admin ＋ 04/05/06 pgTAP | ⏸ 保留 | `supabase/migrations/20261201100400_rpc_admin.sql` | `supabase/tests/database/04_rpc_admin_event_and_settings.test.sql`<br>`supabase/tests/database/05_rpc_admin_match_table.test.sql`<br>`supabase/tests/database/06_atomicity_and_idempotency.test.sql` | 55, 56 | function-spec-supabase-schema-and-rpc.md |
| 57.1 | └ admin_verify_pin | ⏸ 保留 | （同一ファイル） | （同一テストファイル） | 親の依存先 | function-spec-supabase-schema-and-rpc.md |
| 57.2 | └ admin_create_event | ⏸ 保留 | （同一ファイル） | （同一テストファイル） | 57.1 | function-spec-supabase-schema-and-rpc.md |
| 57.3 | └ admin_set_current_event | ⏸ 保留 | （同一ファイル） | （同一テストファイル） | 57.2 | function-spec-supabase-schema-and-rpc.md |
| 57.4 | └ admin_update_event_settings | ⏸ 保留 | （同一ファイル） | （同一テストファイル） | 57.3 | function-spec-supabase-schema-and-rpc.md |
| 57.5 | └ admin_replace_roster | ⏸ 保留 | （同一ファイル） | （同一テストファイル） | 57.4 | function-spec-supabase-schema-and-rpc.md |
| 57.6 | └ admin_set_current_round | ⏸ 保留 | （同一ファイル） | （同一テストファイル） | 57.5 | function-spec-supabase-schema-and-rpc.md |
| 57.7 | └ admin_replace_match_table | ⏸ 保留 | （同一ファイル） | （同一テストファイル） | 57.6 | function-spec-supabase-schema-and-rpc.md |
| 57.8 | └ admin_rename_slot | ⏸ 保留 | （同一ファイル） | （同一テストファイル） | 57.7 | function-spec-supabase-schema-and-rpc.md |
| 57.9 | └ admin_open_slot | ⏸ 保留 | （同一ファイル） | （同一テストファイル） | 57.8 | function-spec-supabase-schema-and-rpc.md |
| 57.10 | └ admin_assign_rest_player | ⏸ 保留 | （同一ファイル） | （同一テストファイル） | 57.9 | function-spec-supabase-schema-and-rpc.md |
| 58 | マイグレーション6 realtime_publication | ✅ done | `supabase/migrations/20261201100500_realtime_publication.sql` | （なし） | 53 | infra-interface-design.md 2.3（Realtime） |

### ユーザー試験マイルストーン

- フェーズ2完了条件: pgTAP（`supabase test db` または試験用プロジェクトへの `--linked` 実行）で RLS・権限の許可/拒否テストが全PASS（企画書R1・R2対策）。ユーザー試験: Supabase試験用プロジェクトへのマイグレーション適用とPIN設定（SQL Editorで手動。リポジトリには残さない）を依頼。

## フェーズ3: 共通インフラ（Supabase読み取り・購読）

### 依存グラフ

```mermaid
graph TD
    T59["59: SupabaseErrorTranslator"]
    T60["60: SupabaseClientFactory"]
    T61["61: tests/fixtures/get-snapshot.json（get_snapshot の実JSON）"]
    T62["62: SnapshotMapper"]
    T63["63: SupabaseEventRepository"]
    T64["64: SupabaseMatchTableRepository"]
    T65["65: SupabaseEventChangeNotifier"]
    T61 --> T62
    T62 --> T63
    T59 --> T63
    T60 --> T63
    T62 --> T64
    T59 --> T64
    T60 --> T64
    T60 --> T65
```

（他フェーズのタスクへの依存は下表「依存先」列に記載。グラフはフェーズ内の依存のみ描画）

### 実行リンク

- **並列スタート**（フェーズ内の依存先なし。他フェーズの依存先が完了していれば同時に着手可能）: 59, 60, 61
- **リンク**（矢印の左が完了したら右を開始）: 61 → 62, 62 → 63, 59 → 63, 60 → 63, 62 → 64, 59 → 64, 60 → 64, 60 → 65

### 依存エッジの根拠

各タスクの依存先と、依存の理由（依存先の種別ごとに1文）。理由が書けない依存は設定していない。DIPに従い、具象→具象の依存はテストに実物が必要な場合（ダミー禁止方針）に限り設定した。

| タスク | 依存先 | 理由 |
|---|---|---|
| 59 | 10, 17 | ドメイン型を引数・戻り値・内部で参照する／ロガー・接続設定等の共通関数を使う |
| 60 | 5, 10, 12 | ロガー・接続設定等の共通関数を使う／ビルド・型・テスト・静的解析の設定が先に必要 |
| 61 | 56 | 試験・実行でDB定義（RPC・権限）が先に必要 |
| 62 | 17, 23, 27, 35, 37, 38, 42, 61 | ドメイン型を引数・戻り値・内部で参照する／実データの試験用ファイルが先に必要 |
| 63 | 49, 56, 59, 60, 62 | ドメイン型を引数・戻り値・内部で参照する／実Supabase接続の共通インフラを使う（ダミー禁止のため実物が先に必要）／試験・実行でDB定義（RPC・権限）が先に必要 |
| 64 | 50, 56, 59, 60, 62 | ドメイン型を引数・戻り値・内部で参照する／実Supabase接続の共通インフラを使う（ダミー禁止のため実物が先に必要）／試験・実行でDB定義（RPC・権限）が先に必要 |
| 65 | 10, 51, 58, 60 | ドメイン型を引数・戻り値・内部で参照する／実Supabase接続の共通インフラを使う（ダミー禁止のため実物が先に必要）／試験・実行でDB定義（RPC・権限）が先に必要／ロガー・接続設定等の共通関数を使う |

### 並列実行予測

依存先がすべて完了した時点で起動可能になるタスク群（全体のWave番号＝最長依存経路の深さ。フェーズ0・2は並行）:

| Wave | 起動可能タスク（このフェーズ内） | 並列度 |
|---|---|---|
| 5 | 61 | 1 |
| 6 | 59, 60 | 2 |
| 7 | 65 | 1 |
| 12 | 62 | 1 |
| 13 | 63, 64 | 2 |

### タスク詳細

| # | タスク | ステータス | 対象ファイル | テストファイル | 依存先 | 設計参照 |
|---|--------|-----------|-------------|--------------|--------|---------|
| 59 | SupabaseErrorTranslator | ✅ done | `src/infrastructure/supabase/supabase-error-translator.ts` | `tests/infrastructure/supabase/supabase-error-translator.test.ts` | 10, 17 | object-design-shared-logic-infrastructure.md |
| 59.1 | └ translate | ✅ done | （同一ファイル） | （同一テストファイル） | 親の依存先 | object-design-shared-logic-infrastructure.md |
| 60 | SupabaseClientFactory | ⏸ 保留 | `src/infrastructure/supabase/supabase-client-factory.ts` | `tests/infrastructure/supabase/supabase-client-factory.test.ts`<br>`tests/infrastructure/supabase/supabase-client-factory.integration.test.ts` | 5, 10, 12 | object-design-shared-logic-infrastructure.md |
| 60.1 | └ create | ⏸ 保留 | （同一ファイル） | （同一テストファイル） | 親の依存先 | object-design-shared-logic-infrastructure.md |
| 61 | tests/fixtures/get-snapshot.json（get_snapshot の実JSON） | ✅ done | `tests/fixtures/get-snapshot.json` | （なし） | 56 | program-structure.md 6章（fixtures） |
| 62 | SnapshotMapper | ✅ done | `src/infrastructure/supabase/snapshot-mapper.ts` | `tests/infrastructure/supabase/snapshot-mapper.test.ts` | 17, 23, 27, 35, 37, 38, 42, 61 | object-design-shared-logic-infrastructure.md・infra-interface-design.md 4.2 |
| 62.1 | └ toSnapshot | ✅ done | （同一ファイル） | （同一テストファイル） | 親の依存先 | object-design-shared-logic-infrastructure.md・infra-interface-design.md 4.2 |
| 62.2 | └ toMatchTable | ✅ done | （同一ファイル） | （同一テストファイル） | 62.1 | object-design-shared-logic-infrastructure.md・infra-interface-design.md 4.2 |
| 62.3 | └ toSummaries | ✅ done | （同一ファイル） | （同一テストファイル） | 62.2 | object-design-shared-logic-infrastructure.md・infra-interface-design.md 4.2 |
| 63 | SupabaseEventRepository | ⏸ 保留 | `src/infrastructure/supabase/supabase-event-repository.ts` | `tests/infrastructure/supabase/supabase-event-repository.integration.test.ts` | 49, 56, 59, 60, 62 | object-design-shared-logic-infrastructure.md |
| 63.1 | └ loadCurrent | ⏸ 保留 | （同一ファイル） | （同一テストファイル） | 親の依存先 | object-design-shared-logic-infrastructure.md |
| 63.2 | └ loadById | ⏸ 保留 | （同一ファイル） | （同一テストファイル） | 63.1 | object-design-shared-logic-infrastructure.md |
| 63.3 | └ listSummaries | ⏸ 保留 | （同一ファイル） | （同一テストファイル） | 63.2 | object-design-shared-logic-infrastructure.md |
| 64 | SupabaseMatchTableRepository | ⏸ 保留 | `src/infrastructure/supabase/supabase-match-table-repository.ts` | `tests/infrastructure/supabase/supabase-match-table-repository.integration.test.ts` | 50, 56, 59, 60, 62 | object-design-shared-logic-infrastructure.md |
| 64.1 | └ findByEventId | ⏸ 保留 | （同一ファイル） | （同一テストファイル） | 親の依存先 | object-design-shared-logic-infrastructure.md |
| 65 | SupabaseEventChangeNotifier | ⏸ 保留 | `src/infrastructure/supabase/supabase-event-change-notifier.ts` | `tests/infrastructure/supabase/supabase-event-change-notifier.integration.test.ts` | 10, 51, 58, 60 | object-design-shared-logic-infrastructure.md |
| 65.1 | └ start | ⏸ 保留 | （同一ファイル） | （同一テストファイル） | 親の依存先 | object-design-shared-logic-infrastructure.md |
| 65.2 | └ connectionState | ⏸ 保留 | （同一ファイル） | （同一テストファイル） | 65.1 | object-design-shared-logic-infrastructure.md |

### ユーザー試験マイルストーン

- フェーズ3完了条件: 試験用Supabaseに対する統合試験（`npm run test:integration`）で現在イベントの整合読み取り・一覧・Realtime通知が全PASS。ユーザー試験: なし。

## フェーズ4: 閲覧ページ（UC-001〜009）

### 依存グラフ

```mermaid
graph TD
    T66["66: VisibilityNotifier（ポート）"]
    T67["67: ParticipantNameStore（ポート）"]
    T68["68: ViewerSyncService"]
    T69["69: ViewerHomeQuery"]
    T70["70: LocalStorageNameStore"]
    T71["71: BrowserVisibilityNotifier"]
    T72["72: h（安全な要素生成）"]
    T73["73: parseHash"]
    T74["74: 表示文字列・表示判断の純粋関数"]
    T75["75: src/presentation/styles/base.css"]
    T76["76: src/presentation/styles/viewer.css"]
    T77["77: renderHome（V-HOME）"]
    T78["78: renderAll（V-ALL）"]
    T79["79: renderPickerSheet（V-PICK）"]
    T80["80: renderStateScreen（V-STATE）"]
    T81["81: 画面全体・警告バナー・設定エラー"]
    T82["82: index.html（閲覧エントリ）"]
    T83["83: ParticipantSelection"]
    T84["84: 操作ハンドラ・自動スクロール"]
    T85["85: main（閲覧ページ コンポジションルート）"]
    T66 --> T68
    T67 --> T70
    T66 --> T71
    T68 --> T74
    T75 --> T76
    T72 --> T77
    T74 --> T77
    T69 --> T77
    T76 --> T77
    T72 --> T78
    T74 --> T78
    T69 --> T78
    T76 --> T78
    T72 --> T79
    T74 --> T79
    T69 --> T79
    T76 --> T79
    T72 --> T80
    T74 --> T80
    T76 --> T80
    T77 --> T81
    T78 --> T81
    T79 --> T81
    T80 --> T81
    T73 --> T81
    T67 --> T83
    T70 --> T83
    T81 --> T84
    T83 --> T84
    T68 --> T84
    T74 --> T84
    T84 --> T85
    T82 --> T85
    T69 --> T85
    T83 --> T85
    T70 --> T85
    T71 --> T85
```

（他フェーズのタスクへの依存は下表「依存先」列に記載。グラフはフェーズ内の依存のみ描画）

### 実行リンク

- **並列スタート**（フェーズ内の依存先なし。他フェーズの依存先が完了していれば同時に着手可能）: 66, 67, 69, 72, 73, 75, 82
- **リンク**（矢印の左が完了したら右を開始）: 66 → 68, 67 → 70, 66 → 71, 68 → 74, 75 → 76, 72 → 77, 74 → 77, 69 → 77, 76 → 77, 72 → 78, 74 → 78, 69 → 78, 76 → 78, 72 → 79, 74 → 79, 69 → 79, 76 → 79, 72 → 80, 74 → 80, 76 → 80, 77 → 81, 78 → 81, 79 → 81, 80 → 81, 73 → 81, 67 → 83, 70 → 83, 81 → 84, 83 → 84, 68 → 84, 74 → 84, 84 → 85, 82 → 85, 69 → 85, 83 → 85, 70 → 85, 71 → 85

### 依存エッジの根拠

各タスクの依存先と、依存の理由（依存先の種別ごとに1文）。理由が書けない依存は設定していない。DIPに従い、具象→具象の依存はテストに実物が必要な場合（ダミー禁止方針）に限り設定した。

| タスク | 依存先 | 理由 |
|---|---|---|
| 66 | 3, 4 | ビルド・型・テスト・静的解析の設定が先に必要 |
| 67 | 19 | ドメイン型を引数・戻り値・内部で参照する |
| 68 | 10, 17, 49, 51, 63, 65, 66 | ドメイン型を引数・戻り値・内部で参照する／アプリケーション層の型・ポート・サービスを使う／ロガー・接続設定等の共通関数を使う／実Supabase接続の共通インフラを使う（ダミー禁止のため実物が先に必要） |
| 69 | 37, 42, 43, 44 | ドメイン型を引数・戻り値・内部で参照する |
| 70 | 10, 19, 67 | アプリケーション層の型・ポート・サービスを使う／ロガー・接続設定等の共通関数を使う／ドメイン型を引数・戻り値・内部で参照する |
| 71 | 10, 66 | アプリケーション層の型・ポート・サービスを使う／ロガー・接続設定等の共通関数を使う |
| 72 | 3, 4 | ビルド・型・テスト・静的解析の設定が先に必要 |
| 73 | 3, 4 | ビルド・型・テスト・静的解析の設定が先に必要 |
| 74 | 11, 29, 40, 68 | アプリケーション層の型・ポート・サービスを使う／ドメイン型を引数・戻り値・内部で参照する／ロガー・接続設定等の共通関数を使う |
| 75 | 3, 4 | ビルド・型・テスト・静的解析の設定が先に必要 |
| 76 | 75 | 先行する表示部品・純粋関数を使う |
| 77 | 69, 72, 74, 76 | 先行する表示部品・純粋関数を使う／アプリケーション層の型・ポート・サービスを使う |
| 78 | 69, 72, 74, 76 | 先行する表示部品・純粋関数を使う／アプリケーション層の型・ポート・サービスを使う |
| 79 | 69, 72, 74, 76 | 先行する表示部品・純粋関数を使う／アプリケーション層の型・ポート・サービスを使う |
| 80 | 72, 74, 76 | 先行する表示部品・純粋関数を使う |
| 81 | 73, 77, 78, 79, 80 | 先行する表示部品・純粋関数を使う |
| 82 | 2 | ビルド・型・テスト・静的解析の設定が先に必要 |
| 83 | 19, 67, 70 | アプリケーション層の型・ポート・サービスを使う／ドメイン型を引数・戻り値・内部で参照する |
| 84 | 68, 74, 81, 83 | 先行する表示部品・純粋関数を使う／アプリケーション層の型・ポート・サービスを使う |
| 85 | 6, 10, 12, 60, 63, 65, 69, 70, 71, 82, 83, 84 | 先行する表示部品・純粋関数を使う／アプリケーション層の型・ポート・サービスを使う／実Supabase接続の共通インフラを使う（ダミー禁止のため実物が先に必要）／ロガー・接続設定等の共通関数を使う／ビルド・型・テスト・静的解析の設定が先に必要 |

### 並列実行予測

依存先がすべて完了した時点で起動可能になるタスク群（全体のWave番号＝最長依存経路の深さ。フェーズ0・2は並行）:

| Wave | 起動可能タスク（このフェーズ内） | 並列度 |
|---|---|---|
| 3 | 66, 72, 73, 75, 82 | 5 |
| 4 | 76 | 1 |
| 6 | 67, 71 | 2 |
| 7 | 70 | 1 |
| 8 | 83 | 1 |
| 13 | 69 | 1 |
| 14 | 68 | 1 |
| 15 | 74 | 1 |
| 16 | 77, 78, 79, 80 | 4 |
| 17 | 81 | 1 |
| 18 | 84 | 1 |
| 19 | 85 | 1 |

### タスク詳細

| # | タスク | ステータス | 対象ファイル | テストファイル | 依存先 | 設計参照 |
|---|--------|-----------|-------------|--------------|--------|---------|
| 66 | VisibilityNotifier（ポート） | ✅ done | `src/application/viewer/ports/visibility-notifier.ts` | （なし） | 3, 4 | object-design-viewer-page-application.md ポート |
| 67 | ParticipantNameStore（ポート） | ✅ done | `src/application/viewer/ports/participant-name-store.ts` | （なし） | 19 | object-design-viewer-page-application.md ポート |
| 68 | ViewerSyncService | ⏸ 保留 | `src/application/viewer/viewer-sync-service.ts` | `tests/application/viewer/viewer-sync-service.browser.test.ts`<br>`tests/application/viewer/viewer-sync-service.integration.browser.test.ts` | 10, 17, 49, 51, 63, 65, 66 | object-design-viewer-page-application.md ViewerSyncService（状態遷移表） |
| 68.1 | └ start | ⏸ 保留 | （同一ファイル） | （同一テストファイル） | 親の依存先 | object-design-viewer-page-application.md ViewerSyncService（状態遷移表） |
| 68.2 | └ stop | ✅ done | （同一ファイル） | （同一テストファイル） | 68.1 | object-design-viewer-page-application.md ViewerSyncService（状態遷移表） |
| 68.3 | └ refresh | ✅ done | （同一ファイル） | （同一テストファイル） | 68.2 | object-design-viewer-page-application.md ViewerSyncService（状態遷移表） |
| 68.4 | └ retry | ✅ done | （同一ファイル） | （同一テストファイル） | 68.3 | object-design-viewer-page-application.md ViewerSyncService（状態遷移表） |
| 68.5 | └ subscribe | ✅ done | （同一ファイル） | （同一テストファイル） | 68.4 | object-design-viewer-page-application.md ViewerSyncService（状態遷移表） |
| 68.6 | └ model | ✅ done | （同一ファイル） | （同一テストファイル） | 68.5 | object-design-viewer-page-application.md ViewerSyncService（状態遷移表） |
| 69 | ViewerHomeQuery | ✅ done | `src/application/viewer/viewer-home-query.ts` | `tests/application/viewer/viewer-home-query.test.ts` | 37, 42, 43, 44 | object-design-viewer-page-application.md ViewerHomeQuery |
| 69.1 | └ buildHome | ✅ done | （同一ファイル） | （同一テストファイル） | 親の依存先 | object-design-viewer-page-application.md ViewerHomeQuery |
| 69.2 | └ buildAll | ✅ done | （同一ファイル） | （同一テストファイル） | 69.1 | object-design-viewer-page-application.md ViewerHomeQuery |
| 69.3 | └ buildPicker | ✅ done | （同一ファイル） | （同一テストファイル） | 69.2 | object-design-viewer-page-application.md ViewerHomeQuery |
| 70 | LocalStorageNameStore | ✅ done | `src/infrastructure/viewer/local-storage-name-store.ts` | `tests/infrastructure/viewer/local-storage-name-store.browser.test.ts` | 10, 19, 67 | object-design-viewer-page-infrastructure.md |
| 70.1 | └ load | ✅ done | （同一ファイル） | （同一テストファイル） | 親の依存先 | object-design-viewer-page-infrastructure.md |
| 70.2 | └ save | ✅ done | （同一ファイル） | （同一テストファイル） | 70.1 | object-design-viewer-page-infrastructure.md |
| 71 | BrowserVisibilityNotifier | ✅ done | `src/infrastructure/viewer/browser-visibility-notifier.ts` | `tests/infrastructure/viewer/browser-visibility-notifier.browser.test.ts` | 10, 66 | object-design-viewer-page-infrastructure.md |
| 71.1 | └ start | ✅ done | （同一ファイル） | （同一テストファイル） | 親の依存先 | object-design-viewer-page-infrastructure.md |
| 72 | h（安全な要素生成） | ✅ done | `src/presentation/viewer/dom.ts` | `tests/presentation/viewer/dom.browser.test.ts` | 3, 4 | function-spec-viewer-page.md 8. h |
| 73 | parseHash | ✅ done | `src/presentation/viewer/routing.ts` | `tests/presentation/viewer/routing.test.ts` | 3, 4 | function-spec-viewer-page.md 2. parseHash |
| 74 | 表示文字列・表示判断の純粋関数 | ✅ done | `src/presentation/viewer/view-text.ts` | `tests/presentation/viewer/view-text.test.ts` | 11, 29, 40, 68 | function-spec-viewer-page.md 3〜7 |
| 74.1 | └ describeFailure | ✅ done | （同一ファイル） | （同一テストファイル） | 親の依存先 | function-spec-viewer-page.md 3〜7 |
| 74.2 | └ footerTexts | ✅ done | （同一ファイル） | （同一テストファイル） | 74.1 | function-spec-viewer-page.md 3〜7 |
| 74.3 | └ slotText | ✅ done | （同一ファイル） | （同一テストファイル） | 74.2 | function-spec-viewer-page.md 3〜7 |
| 74.4 | └ describeNextMatch | ✅ done | （同一ファイル） | （同一テストファイル） | 74.3 | function-spec-viewer-page.md 3〜7 |
| 74.5 | └ decideAutoScroll | ✅ done | （同一ファイル） | （同一テストファイル） | 74.4 | function-spec-viewer-page.md 3〜7 |
| 75 | src/presentation/styles/base.css | ✅ done | `src/presentation/styles/base.css` | （なし） | 3, 4 | gui-design.md 共通UIルール・mockups/style.css |
| 76 | src/presentation/styles/viewer.css | ✅ done | `src/presentation/styles/viewer.css` | （なし） | 75 | gui-design.md・mockups/style.css |
| 77 | renderHome（V-HOME） | ✅ done | `src/presentation/viewer/render-home.ts` | `tests/presentation/viewer/render-home.browser.test.ts` | 69, 72, 74, 76 | function-spec-viewer-page.md 10〜15 |
| 78 | renderAll（V-ALL） | ✅ done | `src/presentation/viewer/render-all.ts` | `tests/presentation/viewer/render-all.browser.test.ts` | 69, 72, 74, 76 | function-spec-viewer-page.md 10〜15 |
| 79 | renderPickerSheet（V-PICK） | ✅ done | `src/presentation/viewer/render-picker.ts` | `tests/presentation/viewer/render-picker.browser.test.ts` | 69, 72, 74, 76 | function-spec-viewer-page.md 10〜15 |
| 80 | renderStateScreen（V-STATE） | ✅ done | `src/presentation/viewer/render-state.ts` | `tests/presentation/viewer/render-state.browser.test.ts` | 72, 74, 76 | function-spec-viewer-page.md 10〜15 |
| 81 | 画面全体・警告バナー・設定エラー | ✅ done | `src/presentation/viewer/render-app.ts` | `tests/presentation/viewer/render-app.browser.test.ts` | 73, 77, 78, 79, 80 | function-spec-viewer-page.md 9・10〜15 |
| 81.1 | └ renderApp | ✅ done | （同一ファイル） | （同一テストファイル） | 親の依存先 | function-spec-viewer-page.md 9・10〜15 |
| 81.2 | └ renderStaleBanner | ✅ done | （同一ファイル） | （同一テストファイル） | 81.1 | function-spec-viewer-page.md 9・10〜15 |
| 81.3 | └ renderConfigError | ✅ done | （同一ファイル） | （同一テストファイル） | 81.2 | function-spec-viewer-page.md 9・10〜15 |
| 82 | index.html（閲覧エントリ） | ✅ done | `index.html` | （なし） | 2 | program-structure.md 1章・tech-references/vite-multi-page-structure.md |
| 83 | ParticipantSelection | ✅ done | `src/application/viewer/participant-selection.ts` | `tests/application/viewer/participant-selection.browser.test.ts` | 19, 67, 70 | object-design-viewer-page-application.md ParticipantSelection |
| 83.1 | └ current | ✅ done | （同一ファイル） | （同一テストファイル） | 親の依存先 | object-design-viewer-page-application.md ParticipantSelection |
| 83.2 | └ select | ✅ done | （同一ファイル） | （同一テストファイル） | 83.1 | object-design-viewer-page-application.md ParticipantSelection |
| 84 | 操作ハンドラ・自動スクロール | ⏸ 保留 | `src/presentation/viewer/handlers.ts` | `tests/presentation/viewer/handlers.browser.test.ts`<br>`tests/presentation/viewer/handlers.integration.browser.test.ts` | 68, 74, 81, 83 | function-spec-viewer-page.md 16・17 |
| 84.1 | └ bindHandlers | ⏸ 保留 | （同一ファイル） | （同一テストファイル） | 親の依存先 | function-spec-viewer-page.md 16・17 |
| 84.2 | └ scrollToCurrentRound | ✅ done | （同一ファイル） | （同一テストファイル） | 84.1 | function-spec-viewer-page.md 16・17 |
| 85 | main（閲覧ページ コンポジションルート） | ✅ done | `src/presentation/viewer/main.ts` | （なし） | 6, 10, 12, 60, 63, 65, 69, 70, 71, 82, 83, 84 | function-spec-viewer-page.md 1. main |

### ユーザー試験マイルストーン

- 【ユーザー試験マイルストーン M2a】閲覧ページ: スマホ（iOS Safari・Android Chrome）で名前選択→次の試合/休憩、全コート一覧、ポーリング追従、画面復帰時再取得、Realtime切断→ポーリング切替を実機確認する。データは試験用Supabaseの SQL Editor で投入。前提: フェーズ4の全タスク完了。
- 【実施状況（2026-12-02）】フェーズ4の実装・単体試験・ブラウザ試験・レビューは完了（68・68.1・84・84.1 の run_test は DB接続が必要な統合試験のため ⏸ 保留。pending-issues.md PENDING-001）。**ユーザー確認待ち**: 実機確認の手順は testing/manual-test-plan.md の MT-005〜MT-012（データ投入は testing/procedures/MT-005.md）。AIは実施していない。

## フェーズ5: 運営基盤（認証・PIN付き実行・Undo・運営インフラ）

### 依存グラフ

```mermaid
graph TD
    T86["86: AdminCommandGateway（ポート）ほか"]
    T87["87: AdminPinStore（ポート）"]
    T88["88: MatchTableFileParser（ポート）ほか"]
    T89["89: AdminOperationError"]
    T90["90: AdminRpcPayloadSerializer"]
    T91["91: AdminRpcResultMapper"]
    T92["92: SessionStorageAdminPinStore"]
    T93["93: SupabaseAdminCommandGateway"]
    T94["94: AdminSession"]
    T95["95: AuthorizedCommandExecutor"]
    T96["96: AdminWorkspace"]
    T97["97: UndoableOperation（インターフェース）"]
    T98["98: UndoRegistry"]
    T99["99: RestoreRoundOperation"]
    T100["100: RestoreSlotNameOperation"]
    T101["101: RestoreMatchTableOperation"]
    T86 --> T89
    T86 --> T91
    T87 --> T92
    T86 --> T93
    T90 --> T93
    T91 --> T93
    T86 --> T94
    T87 --> T94
    T89 --> T94
    T93 --> T94
    T92 --> T94
    T94 --> T95
    T89 --> T95
    T86 --> T95
    T93 --> T95
    T97 --> T98
    T89 --> T98
    T97 --> T99
    T95 --> T99
    T86 --> T99
    T97 --> T100
    T95 --> T100
    T86 --> T100
    T97 --> T101
    T95 --> T101
    T86 --> T101
```

（他フェーズのタスクへの依存は下表「依存先」列に記載。グラフはフェーズ内の依存のみ描画）

### 実行リンク

- **並列スタート**（フェーズ内の依存先なし。他フェーズの依存先が完了していれば同時に着手可能）: 86, 87, 88, 90, 96, 97
- **リンク**（矢印の左が完了したら右を開始）: 86 → 89, 86 → 91, 87 → 92, 86 → 93, 90 → 93, 91 → 93, 86 → 94, 87 → 94, 89 → 94, 93 → 94, 92 → 94, 94 → 95, 89 → 95, 86 → 95, 93 → 95, 97 → 98, 89 → 98, 97 → 99, 95 → 99, 86 → 99, 97 → 100, 95 → 100, 86 → 100, 97 → 101, 95 → 101, 86 → 101

### 依存エッジの根拠

各タスクの依存先と、依存の理由（依存先の種別ごとに1文）。理由が書けない依存は設定していない。DIPに従い、具象→具象の依存はテストに実物が必要な場合（ダミー禁止方針）に限り設定した。

| タスク | 依存先 | 理由 |
|---|---|---|
| 86 | 13, 18, 19, 22, 27, 31, 34, 35, 36 | ドメイン型を引数・戻り値・内部で参照する |
| 87 | 3, 4 | ビルド・型・テスト・静的解析の設定が先に必要 |
| 88 | 45, 46 | ドメイン型を引数・戻り値・内部で参照する |
| 89 | 13, 86 | アプリケーション層の型・ポート・サービスを使う／ドメイン型を引数・戻り値・内部で参照する |
| 90 | 34, 35, 36, 42 | ドメイン型を引数・戻り値・内部で参照する |
| 91 | 13, 86 | アプリケーション層の型・ポート・サービスを使う／ドメイン型を引数・戻り値・内部で参照する |
| 92 | 10, 87 | アプリケーション層の型・ポート・サービスを使う／ロガー・接続設定等の共通関数を使う |
| 93 | 10, 57, 59, 60, 86, 90, 91 | アプリケーション層の型・ポート・サービスを使う／実Supabase接続の共通インフラを使う（ダミー禁止のため実物が先に必要）／試験・実行でDB定義（RPC・権限）が先に必要／ロガー・接続設定等の共通関数を使う |
| 94 | 10, 86, 87, 89, 92, 93 | アプリケーション層の型・ポート・サービスを使う／ロガー・接続設定等の共通関数を使う |
| 95 | 10, 86, 89, 93, 94 | アプリケーション層の型・ポート・サービスを使う／ロガー・接続設定等の共通関数を使う |
| 96 | 10, 37, 49, 51, 63, 65 | ドメイン型を引数・戻り値・内部で参照する／ロガー・接続設定等の共通関数を使う／実Supabase接続の共通インフラを使う（ダミー禁止のため実物が先に必要） |
| 97 | 3, 4 | ビルド・型・テスト・静的解析の設定が先に必要 |
| 98 | 89, 97 | アプリケーション層の型・ポート・サービスを使う |
| 99 | 18, 27, 86, 95, 97 | アプリケーション層の型・ポート・サービスを使う／ドメイン型を引数・戻り値・内部で参照する |
| 100 | 18, 19, 31, 86, 95, 97 | アプリケーション層の型・ポート・サービスを使う／ドメイン型を引数・戻り値・内部で参照する |
| 101 | 18, 35, 86, 95, 97 | アプリケーション層の型・ポート・サービスを使う／ドメイン型を引数・戻り値・内部で参照する |

### 並列実行予測

依存先がすべて完了した時点で起動可能になるタスク群（全体のWave番号＝最長依存経路の深さ。フェーズ0・2は並行）:

| Wave | 起動可能タスク（このフェーズ内） | 並列度 |
|---|---|---|
| 3 | 87, 97 | 2 |
| 4 | 88 | 1 |
| 6 | 92 | 1 |
| 10 | 86 | 1 |
| 11 | 89, 91 | 2 |
| 12 | 90, 98 | 2 |
| 13 | 93 | 1 |
| 14 | 94, 96 | 2 |
| 15 | 95 | 1 |
| 16 | 99, 100, 101 | 3 |

### タスク詳細

| # | タスク | ステータス | 対象ファイル | テストファイル | 依存先 | 設計参照 |
|---|--------|-----------|-------------|--------------|--------|---------|
| 86 | AdminCommandGateway（ポート）ほか | ✅ done | `src/application/admin/ports/admin-command-gateway.ts` | （なし） | 13, 18, 19, 22, 27, 31, 34, 35, 36 | object-design-admin-page-application.md ポート |
| 87 | AdminPinStore（ポート） | ✅ done | `src/application/admin/ports/admin-pin-store.ts` | （なし） | 3, 4 | object-design-admin-page-application.md ポート |
| 88 | MatchTableFileParser（ポート）ほか | ✅ done | `src/application/admin/ports/match-table-file-parser.ts` | （なし） | 45, 46 | object-design-admin-page-application.md ポート |
| 89 | AdminOperationError | ✅ done | `src/application/admin/admin-operation-error.ts` | `tests/application/admin/admin-operation-error.test.ts` | 13, 86 | object-design-admin-page-application.md 共通の型・例外 |
| 90 | AdminRpcPayloadSerializer | ✅ done | `src/infrastructure/admin/admin-rpc-payload-serializer.ts` | `tests/infrastructure/admin/admin-rpc-payload-serializer.test.ts` | 34, 35, 36, 42 | object-design-admin-page-infrastructure.md |
| 90.1 | └ matches | ✅ done | （同一ファイル） | （同一テストファイル） | 親の依存先 | object-design-admin-page-infrastructure.md |
| 90.2 | └ roster | ✅ done | （同一ファイル） | （同一テストファイル） | 90.1 | object-design-admin-page-infrastructure.md |
| 90.3 | └ event | ✅ done | （同一ファイル） | （同一テストファイル） | 90.2 | object-design-admin-page-infrastructure.md |
| 91 | AdminRpcResultMapper | ✅ done | `src/infrastructure/admin/admin-rpc-result-mapper.ts` | `tests/infrastructure/admin/admin-rpc-result-mapper.test.ts` | 13, 86 | object-design-admin-page-infrastructure.md |
| 91.1 | └ toResult | ✅ done | （同一ファイル） | （同一テストファイル） | 親の依存先 | object-design-admin-page-infrastructure.md |
| 92 | SessionStorageAdminPinStore | ✅ done | `src/infrastructure/admin/session-storage-admin-pin-store.ts` | `tests/infrastructure/admin/session-storage-admin-pin-store.browser.test.ts` | 10, 87 | object-design-admin-page-infrastructure.md |
| 92.1 | └ load | ✅ done | （同一ファイル） | （同一テストファイル） | 親の依存先 | object-design-admin-page-infrastructure.md |
| 92.2 | └ save | ✅ done | （同一ファイル） | （同一テストファイル） | 92.1 | object-design-admin-page-infrastructure.md |
| 92.3 | └ clear | ✅ done | （同一ファイル） | （同一テストファイル） | 92.2 | object-design-admin-page-infrastructure.md |
| 93 | SupabaseAdminCommandGateway | ⏸ 保留 | `src/infrastructure/admin/supabase-admin-command-gateway.ts` | `tests/infrastructure/admin/supabase-admin-command-gateway.integration.test.ts`<br>`tests/infrastructure/admin/supabase-admin-command-gateway.browser.test.ts` | 10, 57, 59, 60, 86, 90, 91 | object-design-admin-page-infrastructure.md・infra-interface-design.md 1.2 |
| 93.1 | └ verifyPin | ⏸ 保留 | （同一ファイル） | （同一テストファイル） | 親の依存先 | object-design-admin-page-infrastructure.md・infra-interface-design.md 1.2 |
| 93.2 | └ createEvent | ⏸ 保留 | （同一ファイル） | （同一テストファイル） | 93.1 | object-design-admin-page-infrastructure.md・infra-interface-design.md 1.2 |
| 93.3 | └ setCurrentEvent | ⏸ 保留 | （同一ファイル） | （同一テストファイル） | 93.2 | object-design-admin-page-infrastructure.md・infra-interface-design.md 1.2 |
| 93.4 | └ updateEventSettings | ⏸ 保留 | （同一ファイル） | （同一テストファイル） | 93.3 | object-design-admin-page-infrastructure.md・infra-interface-design.md 1.2 |
| 93.5 | └ replaceRoster | ⏸ 保留 | （同一ファイル） | （同一テストファイル） | 93.4 | object-design-admin-page-infrastructure.md・infra-interface-design.md 1.2 |
| 93.6 | └ setCurrentRound | ⏸ 保留 | （同一ファイル） | （同一テストファイル） | 93.5 | object-design-admin-page-infrastructure.md・infra-interface-design.md 1.2 |
| 93.7 | └ replaceMatchTable | ⏸ 保留 | （同一ファイル） | （同一テストファイル） | 93.6 | object-design-admin-page-infrastructure.md・infra-interface-design.md 1.2 |
| 93.8 | └ renameSlot | ⏸ 保留 | （同一ファイル） | （同一テストファイル） | 93.7 | object-design-admin-page-infrastructure.md・infra-interface-design.md 1.2 |
| 93.9 | └ openSlot | ⏸ 保留 | （同一ファイル） | （同一テストファイル） | 93.8 | object-design-admin-page-infrastructure.md・infra-interface-design.md 1.2 |
| 93.10 | └ assignRestPlayer | ⏸ 保留 | （同一ファイル） | （同一テストファイル） | 93.9 | object-design-admin-page-infrastructure.md・infra-interface-design.md 1.2 |
| 94 | AdminSession | ⏸ 保留 | `src/application/admin/admin-session.ts`<br>`src/application/admin/admin-session-model.ts`<br>`src/application/admin/pin-format.ts` | `tests/application/admin/admin-session.integration.test.ts`<br>`tests/application/admin/admin-session.browser.test.ts`<br>`tests/application/admin/pin-format.test.ts` | 10, 86, 87, 89, 92, 93 | object-design-admin-page-application.md AdminSession |
| 94.1 | └ restore | ⏸ 保留 | （同一ファイル） | （同一テストファイル） | 親の依存先 | object-design-admin-page-application.md AdminSession |
| 94.2 | └ login | ⏸ 保留 | （同一ファイル） | （同一テストファイル） | 94.1 | object-design-admin-page-application.md AdminSession |
| 94.3 | └ logout | ⏸ 保留 | （同一ファイル） | （同一テストファイル） | 94.2 | object-design-admin-page-application.md AdminSession |
| 94.4 | └ requirePin | ⏸ 保留 | （同一ファイル） | （同一テストファイル） | 94.3 | object-design-admin-page-application.md AdminSession |
| 94.5 | └ onPinRejected | ⏸ 保留 | （同一ファイル） | （同一テストファイル） | 94.4 | object-design-admin-page-application.md AdminSession |
| 94.6 | └ onLocked | ⏸ 保留 | （同一ファイル） | （同一テストファイル） | 94.5 | object-design-admin-page-application.md AdminSession |
| 94.7 | └ tick | ⏸ 保留 | （同一ファイル） | （同一テストファイル） | 94.6 | object-design-admin-page-application.md AdminSession |
| 94.8 | └ remainingLockSeconds | ⏸ 保留 | （同一ファイル） | （同一テストファイル） | 94.7 | object-design-admin-page-application.md AdminSession |
| 94.9 | └ subscribe | ⏸ 保留 | （同一ファイル） | （同一テストファイル） | 94.8 | object-design-admin-page-application.md AdminSession |
| 94.10 | └ model | ⏸ 保留 | （同一ファイル） | （同一テストファイル） | 94.9 | object-design-admin-page-application.md AdminSession |
| 95 | AuthorizedCommandExecutor | ⏸ 保留 | `src/application/admin/authorized-command-executor.ts` | `tests/application/admin/authorized-command-executor.integration.test.ts`<br>`tests/application/admin/authorized-command-executor.integration.browser.test.ts`<br>`tests/application/admin/authorized-command-executor.browser.test.ts` | 10, 86, 89, 93, 94 | object-design-admin-page-application.md AuthorizedCommandExecutor |
| 95.1 | └ run | ⏸ 保留 | （同一ファイル） | （同一テストファイル） | 親の依存先 | object-design-admin-page-application.md AuthorizedCommandExecutor |
| 96 | AdminWorkspace | ⏸ 保留 | `src/application/admin/admin-workspace.ts`<br>`src/application/admin/admin-workspace-model.ts`<br>`src/application/admin/admin-workspace-fetch.ts` | `tests/application/admin/admin-workspace.integration.test.ts`<br>`tests/application/admin/admin-workspace.browser.test.ts`<br>`tests/application/admin/admin-workspace-model.test.ts`<br>`tests/application/admin/admin-workspace-fetch.test.ts` | 10, 37, 49, 51, 63, 65 | object-design-admin-page-application.md AdminWorkspace |
| 96.1 | └ start | ⏸ 保留 | （同一ファイル） | （同一テストファイル） | 親の依存先 | object-design-admin-page-application.md AdminWorkspace |
| 96.2 | └ stop | ⏸ 保留 | （同一ファイル） | （同一テストファイル） | 96.1 | object-design-admin-page-application.md AdminWorkspace |
| 96.3 | └ openEvent | ⏸ 保留 | （同一ファイル） | （同一テストファイル） | 96.2 | object-design-admin-page-application.md AdminWorkspace |
| 96.4 | └ reload | ⏸ 保留 | （同一ファイル） | （同一テストファイル） | 96.3 | object-design-admin-page-application.md AdminWorkspace |
| 96.5 | └ subscribe | ⏸ 保留 | （同一ファイル） | （同一テストファイル） | 96.4 | object-design-admin-page-application.md AdminWorkspace |
| 96.6 | └ model | ⏸ 保留 | （同一ファイル） | （同一テストファイル） | 96.5 | object-design-admin-page-application.md AdminWorkspace |
| 97 | UndoableOperation（インターフェース） | ✅ done | `src/application/admin/undo/undoable-operation.ts` | （なし） | 3, 4 | object-design-admin-page-application.md UndoRegistry と Undo操作 |
| 98 | UndoRegistry | ✅ done | `src/application/admin/undo/undo-registry.ts` | `tests/application/admin/undo/undo-registry.test.ts` | 89, 97 | object-design-admin-page-application.md UndoRegistry |
| 98.1 | └ register | ✅ done | （同一ファイル） | （同一テストファイル） | 親の依存先 | object-design-admin-page-application.md UndoRegistry |
| 98.2 | └ pending | ✅ done | （同一ファイル） | （同一テストファイル） | 98.1 | object-design-admin-page-application.md UndoRegistry |
| 98.3 | └ undoLast | ✅ done | （同一ファイル） | （同一テストファイル） | 98.2 | object-design-admin-page-application.md UndoRegistry |
| 98.4 | └ clear | ✅ done | （同一ファイル） | （同一テストファイル） | 98.3 | object-design-admin-page-application.md UndoRegistry |
| 99 | RestoreRoundOperation | ⏸ 保留 | `src/application/admin/undo/restore-round-operation.ts` | `tests/application/admin/undo/restore-round-operation.integration.test.ts`<br>`tests/application/admin/undo/restore-operations.browser.test.ts` | 18, 27, 86, 95, 97 | object-design-admin-page-application.md Undo操作 |
| 99.1 | └ undo | ⏸ 保留 | （同一ファイル） | （同一テストファイル） | 親の依存先 | object-design-admin-page-application.md Undo操作 |
| 100 | RestoreSlotNameOperation | ⏸ 保留 | `src/application/admin/undo/restore-slot-name-operation.ts` | `tests/application/admin/undo/restore-slot-name-operation.integration.test.ts`<br>`tests/application/admin/undo/restore-operations.browser.test.ts` | 18, 19, 31, 86, 95, 97 | object-design-admin-page-application.md Undo操作 |
| 100.1 | └ undo | ⏸ 保留 | （同一ファイル） | （同一テストファイル） | 親の依存先 | object-design-admin-page-application.md Undo操作 |
| 101 | RestoreMatchTableOperation | ⏸ 保留 | `src/application/admin/undo/restore-match-table-operation.ts` | `tests/application/admin/undo/restore-match-table-operation.integration.test.ts`<br>`tests/application/admin/undo/restore-operations.browser.test.ts` | 18, 35, 86, 95, 97 | object-design-admin-page-application.md Undo操作 |
| 101.1 | └ undo | ⏸ 保留 | （同一ファイル） | （同一テストファイル） | 親の依存先 | object-design-admin-page-application.md Undo操作 |

### ユーザー試験マイルストーン

- フェーズ5完了条件: 運営基盤（ログイン・PIN失敗ロック・Undo・ゲートウェイ10RPC）の統合試験が全PASS。ユーザー試験: なし（画面はフェーズ7）。

## フェーズ6: 運営ユースケースサービス（取込・編集・切替・イベント管理）

### 依存グラフ

```mermaid
graph TD
    T102["102: tests/fixtures/match-table-utf8.csv"]
    T103["103: tests/fixtures/match-table-sjis.csv"]
    T104["104: tests/fixtures/match-table.xlsx"]
    T105["105: tests/fixtures/match-table-invalid.csv"]
    T106["106: ImportTextDecoder"]
    T107["107: ImportHeaderResolver"]
    T108["108: SheetJsMatchTableFileParser"]
    T109["109: MatchTableImportService"]
    T110["110: MatchTableEditService"]
    T111["111: RoundSwitchService"]
    T112["112: EventAdminService"]
    T102 --> T106
    T103 --> T106
    T106 --> T108
    T107 --> T108
    T102 --> T108
    T103 --> T108
    T104 --> T108
    T105 --> T108
    T108 --> T109
```

（他フェーズのタスクへの依存は下表「依存先」列に記載。グラフはフェーズ内の依存のみ描画）

### 実行リンク

- **並列スタート**（フェーズ内の依存先なし。他フェーズの依存先が完了していれば同時に着手可能）: 102, 103, 104, 105, 107, 110, 111, 112
- **リンク**（矢印の左が完了したら右を開始）: 102 → 106, 103 → 106, 106 → 108, 107 → 108, 102 → 108, 103 → 108, 104 → 108, 105 → 108, 108 → 109

### 依存エッジの根拠

各タスクの依存先と、依存の理由（依存先の種別ごとに1文）。理由が書けない依存は設定していない。DIPに従い、具象→具象の依存はテストに実物が必要な場合（ダミー禁止方針）に限り設定した。

| タスク | 依存先 | 理由 |
|---|---|---|
| 102 | 3, 4 | ビルド・型・テスト・静的解析の設定が先に必要 |
| 103 | 3, 4 | ビルド・型・テスト・静的解析の設定が先に必要 |
| 104 | 3, 4 | ビルド・型・テスト・静的解析の設定が先に必要 |
| 105 | 3, 4 | ビルド・型・テスト・静的解析の設定が先に必要 |
| 106 | 102, 103 | 実データの試験用ファイルが先に必要 |
| 107 | 3, 4 | ビルド・型・テスト・静的解析の設定が先に必要 |
| 108 | 7, 10, 88, 102, 103, 104, 105, 106, 107 | アプリケーション層の型・ポート・サービスを使う／ビルド・型・テスト・静的解析の設定が先に必要／実データの試験用ファイルが先に必要／ロガー・接続設定等の共通関数を使う |
| 109 | 48, 50, 64, 93, 95, 98, 101, 108 | アプリケーション層の型・ポート・サービスを使う／ドメイン型を引数・戻り値・内部で参照する／実Supabase接続の共通インフラを使う（ダミー禁止のため実物が先に必要） |
| 110 | 34, 35, 93, 95, 98, 100 | アプリケーション層の型・ポート・サービスを使う／ドメイン型を引数・戻り値・内部で参照する |
| 111 | 36, 93, 95, 98, 99 | アプリケーション層の型・ポート・サービスを使う／ドメイン型を引数・戻り値・内部で参照する |
| 112 | 22, 25, 28, 34, 49, 63, 93, 95 | ドメイン型を引数・戻り値・内部で参照する／アプリケーション層の型・ポート・サービスを使う／実Supabase接続の共通インフラを使う（ダミー禁止のため実物が先に必要） |

### 並列実行予測

依存先がすべて完了した時点で起動可能になるタスク群（全体のWave番号＝最長依存経路の深さ。フェーズ0・2は並行）:

| Wave | 起動可能タスク（このフェーズ内） | 並列度 |
|---|---|---|
| 3 | 102, 103, 104, 105, 107 | 5 |
| 4 | 106 | 1 |
| 6 | 108 | 1 |
| 16 | 112 | 1 |
| 17 | 109, 110, 111 | 3 |

### タスク詳細

| # | タスク | ステータス | 対象ファイル | テストファイル | 依存先 | 設計参照 |
|---|--------|-----------|-------------|--------------|--------|---------|
| 102 | tests/fixtures/match-table-utf8.csv | ✅ done | `tests/fixtures/match-table-utf8.csv` | （なし） | 3, 4 | tech-references/csv-column-format.md |
| 103 | tests/fixtures/match-table-sjis.csv | ✅ done | `tests/fixtures/match-table-sjis.csv` | （なし） | 3, 4 | tech-references/csv-column-format.md |
| 104 | tests/fixtures/match-table.xlsx | ✅ done | `tests/fixtures/match-table.xlsx` | （なし） | 3, 4 | tech-references/csv-column-format.md |
| 105 | tests/fixtures/match-table-invalid.csv | ✅ done | `tests/fixtures/match-table-invalid.csv` | （なし） | 3, 4 | usecases/usecase-UC-015.md |
| 106 | ImportTextDecoder | ✅ done | `src/infrastructure/admin/import-text-decoder.ts` | `tests/infrastructure/admin/import-text-decoder.test.ts` | 102, 103 | object-design-admin-page-infrastructure.md |
| 106.1 | └ decode | ✅ done | （同一ファイル） | （同一テストファイル） | 親の依存先 | object-design-admin-page-infrastructure.md |
| 107 | ImportHeaderResolver | ✅ done | `src/infrastructure/admin/import-header-resolver.ts` | `tests/infrastructure/admin/import-header-resolver.test.ts` | 3, 4 | object-design-admin-page-infrastructure.md |
| 107.1 | └ resolve | ✅ done | （同一ファイル） | （同一テストファイル） | 親の依存先 | object-design-admin-page-infrastructure.md |
| 108 | SheetJsMatchTableFileParser | ✅ done | `src/infrastructure/admin/sheetjs-match-table-file-parser.ts` | `tests/infrastructure/admin/sheetjs-match-table-file-parser.browser.test.ts` | 7, 10, 88, 102, 103, 104, 105, 106, 107 | object-design-admin-page-infrastructure.md・dev-environment.md 5章 |
| 108.1 | └ parse | ✅ done | （同一ファイル） | （同一テストファイル） | 親の依存先 | object-design-admin-page-infrastructure.md・dev-environment.md 5章 |
| 109 | MatchTableImportService | ⏸ 保留 | `src/application/admin/match-table-import-service.ts` | `tests/application/admin/match-table-import-service.integration.test.ts` | 48, 50, 64, 93, 95, 98, 101, 108 | object-design-admin-page-application.md MatchTableImportService |
| 109.1 | └ analyze | ⏸ 保留 | （同一ファイル） | （同一テストファイル） | 親の依存先 | object-design-admin-page-application.md MatchTableImportService |
| 109.2 | └ commit | ⏸ 保留 | （同一ファイル） | （同一テストファイル） | 109.1 | object-design-admin-page-application.md MatchTableImportService |
| 110 | MatchTableEditService | ⏸ 保留 | `src/application/admin/match-table-edit-service.ts` | `tests/application/admin/match-table-edit-service.integration.test.ts` | 34, 35, 93, 95, 98, 100 | object-design-admin-page-application.md MatchTableEditService |
| 110.1 | └ renameSlot | ⏸ 保留 | （同一ファイル） | （同一テストファイル） | 親の依存先 | object-design-admin-page-application.md MatchTableEditService |
| 110.2 | └ openSlot | ⏸ 保留 | （同一ファイル） | （同一テストファイル） | 110.1 | object-design-admin-page-application.md MatchTableEditService |
| 110.3 | └ assignRestPlayer | ⏸ 保留 | （同一ファイル） | （同一テストファイル） | 110.2 | object-design-admin-page-application.md MatchTableEditService |
| 110.4 | └ restPlayersOf | ⏸ 保留 | （同一ファイル） | （同一テストファイル） | 110.3 | object-design-admin-page-application.md MatchTableEditService |
| 111 | RoundSwitchService | ⏸ 保留 | `src/application/admin/round-switch-service.ts` | `tests/application/admin/round-switch-service.integration.test.ts` | 36, 93, 95, 98, 99 | object-design-admin-page-application.md RoundSwitchService |
| 111.1 | └ next | ⏸ 保留 | （同一ファイル） | （同一テストファイル） | 親の依存先 | object-design-admin-page-application.md RoundSwitchService |
| 111.2 | └ previous | ⏸ 保留 | （同一ファイル） | （同一テストファイル） | 111.1 | object-design-admin-page-application.md RoundSwitchService |
| 111.3 | └ jumpTo | ⏸ 保留 | （同一ファイル） | （同一テストファイル） | 111.2 | object-design-admin-page-application.md RoundSwitchService |
| 112 | EventAdminService | ⏸ 保留 | `src/application/admin/event-admin-service.ts` | `tests/application/admin/event-admin-service.integration.test.ts` | 22, 25, 28, 34, 49, 63, 93, 95 | object-design-admin-page-application.md EventAdminService |
| 112.1 | └ createEvent | ⏸ 保留 | （同一ファイル） | （同一テストファイル） | 親の依存先 | object-design-admin-page-application.md EventAdminService |
| 112.2 | └ setCurrentEvent | ⏸ 保留 | （同一ファイル） | （同一テストファイル） | 112.1 | object-design-admin-page-application.md EventAdminService |
| 112.3 | └ saveSettings | ⏸ 保留 | （同一ファイル） | （同一テストファイル） | 112.2 | object-design-admin-page-application.md EventAdminService |
| 112.4 | └ saveRoster | ⏸ 保留 | （同一ファイル） | （同一テストファイル） | 112.3 | object-design-admin-page-application.md EventAdminService |
| 112.5 | └ previewSchedule | ⏸ 保留 | （同一ファイル） | （同一テストファイル） | 112.4 | object-design-admin-page-application.md EventAdminService |
| 112.6 | └ listEvents | ⏸ 保留 | （同一ファイル） | （同一テストファイル） | 112.5 | object-design-admin-page-application.md EventAdminService |
| 112.7 | └ loadForReview | ⏸ 保留 | （同一ファイル） | （同一テストファイル） | 112.6 | object-design-admin-page-application.md EventAdminService |

### ユーザー試験マイルストーン

- フェーズ6完了条件: 取込（実Excel保存のUTF-8/Shift_JIS CSV・xlsx）・編集・切替・イベント管理サービスの統合試験が全PASS。Shift_JIS・xlsx取込の実ファイル検証（未解決課題#2）を完了。ユーザー試験: 実Excelファイルの提供と取込結果の確認を依頼。

## フェーズ7: 運営ページ プレゼンテーション

### 依存グラフ

```mermaid
graph TD
    T113["113: src/presentation/styles/admin.css"]
    T114["114: h（安全な要素生成・運営側）"]
    T115["115: parseAdminHash"]
    T116["116: 利用者向けメッセージ変換"]
    T117["117: describeLogin"]
    T118["118: 設定フォームの入力判定"]
    T119["119: buildTemplateCsv"]
    T120["120: buildPublicViewerUrl"]
    T121["121: renderQrCode（qrcode 動的import）"]
    T122["122: ヘッダー・タブ・本文・トースト"]
    T123["123: renderLogin（A-LOGIN）"]
    T124["124: renderProgress（A-PROGRESS）"]
    T125["125: renderEdit（A-EDIT）"]
    T126["126: renderImport（A-IMPORT）"]
    T127["127: renderSettings（A-SETTINGS）"]
    T128["128: renderShare（A-SHARE）"]
    T129["129: renderEvents（A-EVENTS）"]
    T130["130: renderDialog（DLG-1〜DLG-8）"]
    T131["131: bindAdminHandlers"]
    T132["132: admin/index.html（運営エントリ）"]
    T133["133: main（運営ページ コンポジションルート）"]
    T114 --> T121
    T114 --> T122
    T115 --> T122
    T113 --> T122
    T114 --> T123
    T117 --> T123
    T116 --> T123
    T113 --> T123
    T114 --> T124
    T116 --> T124
    T113 --> T124
    T114 --> T125
    T116 --> T125
    T113 --> T125
    T114 --> T126
    T116 --> T126
    T119 --> T126
    T113 --> T126
    T114 --> T127
    T118 --> T127
    T116 --> T127
    T113 --> T127
    T114 --> T128
    T121 --> T128
    T120 --> T128
    T113 --> T128
    T114 --> T129
    T116 --> T129
    T113 --> T129
    T114 --> T130
    T116 --> T130
    T113 --> T130
    T122 --> T131
    T123 --> T131
    T124 --> T131
    T125 --> T131
    T126 --> T131
    T127 --> T131
    T128 --> T131
    T129 --> T131
    T130 --> T131
    T131 --> T133
    T132 --> T133
```

（他フェーズのタスクへの依存は下表「依存先」列に記載。グラフはフェーズ内の依存のみ描画）

### 実行リンク

- **並列スタート**（フェーズ内の依存先なし。他フェーズの依存先が完了していれば同時に着手可能）: 113, 114, 115, 116, 117, 118, 119, 120, 132
- **リンク**（矢印の左が完了したら右を開始）: 114 → 121, 114 → 122, 115 → 122, 113 → 122, 114 → 123, 117 → 123, 116 → 123, 113 → 123, 114 → 124, 116 → 124, 113 → 124, 114 → 125, 116 → 125, 113 → 125, 114 → 126, 116 → 126, 119 → 126, 113 → 126, 114 → 127, 118 → 127, 116 → 127, 113 → 127, 114 → 128, 121 → 128, 120 → 128, 113 → 128, 114 → 129, 116 → 129, 113 → 129, 114 → 130, 116 → 130, 113 → 130, 122 → 131, 123 → 131, 124 → 131, 125 → 131, 126 → 131, 127 → 131, 128 → 131, 129 → 131, 130 → 131, 131 → 133, 132 → 133

### 依存エッジの根拠

各タスクの依存先と、依存の理由（依存先の種別ごとに1文）。理由が書けない依存は設定していない。DIPに従い、具象→具象の依存はテストに実物が必要な場合（ダミー禁止方針）に限り設定した。

| タスク | 依存先 | 理由 |
|---|---|---|
| 113 | 75 | 先行する表示部品・純粋関数を使う |
| 114 | 3, 4 | ビルド・型・テスト・静的解析の設定が先に必要 |
| 115 | 94 | アプリケーション層の型・ポート・サービスを使う |
| 116 | 13, 46, 89 | アプリケーション層の型・ポート・サービスを使う／ドメイン型を引数・戻り値・内部で参照する |
| 117 | 94 | アプリケーション層の型・ポート・サービスを使う |
| 118 | 112 | アプリケーション層の型・ポート・サービスを使う |
| 119 | 3, 4 | ビルド・型・テスト・静的解析の設定が先に必要 |
| 120 | 3, 4 | ビルド・型・テスト・静的解析の設定が先に必要 |
| 121 | 114 | 先行する表示部品・純粋関数を使う |
| 122 | 94, 98, 113, 114, 115 | 先行する表示部品・純粋関数を使う／アプリケーション層の型・ポート・サービスを使う |
| 123 | 113, 114, 116, 117 | 先行する表示部品・純粋関数を使う |
| 124 | 96, 111, 113, 114, 116 | 先行する表示部品・純粋関数を使う／アプリケーション層の型・ポート・サービスを使う |
| 125 | 96, 110, 113, 114, 116 | 先行する表示部品・純粋関数を使う／アプリケーション層の型・ポート・サービスを使う |
| 126 | 109, 113, 114, 116, 119 | 先行する表示部品・純粋関数を使う／アプリケーション層の型・ポート・サービスを使う |
| 127 | 112, 113, 114, 116, 118 | 先行する表示部品・純粋関数を使う／アプリケーション層の型・ポート・サービスを使う |
| 128 | 113, 114, 120, 121 | 先行する表示部品・純粋関数を使う |
| 129 | 112, 113, 114, 116 | 先行する表示部品・純粋関数を使う／アプリケーション層の型・ポート・サービスを使う |
| 130 | 113, 114, 116 | 先行する表示部品・純粋関数を使う |
| 131 | 94, 96, 98, 109, 110, 111, 112, 122, 123, 124, 125, 126, 127, 128, 129, 130 | 先行する表示部品・純粋関数を使う／アプリケーション層の型・ポート・サービスを使う |
| 132 | 2 | ビルド・型・テスト・静的解析の設定が先に必要 |
| 133 | 6, 7, 10, 12, 60, 63, 64, 65, 92, 93, 108, 131, 132 | 先行する表示部品・純粋関数を使う／アプリケーション層の型・ポート・サービスを使う／実Supabase接続の共通インフラを使う（ダミー禁止のため実物が先に必要）／ロガー・接続設定等の共通関数を使う／ビルド・型・テスト・静的解析の設定が先に必要 |

### 並列実行予測

依存先がすべて完了した時点で起動可能になるタスク群（全体のWave番号＝最長依存経路の深さ。フェーズ0・2は並行）:

| Wave | 起動可能タスク（このフェーズ内） | 並列度 |
|---|---|---|
| 3 | 114, 119, 120, 132 | 4 |
| 4 | 113, 121 | 2 |
| 5 | 128 | 1 |
| 12 | 116 | 1 |
| 13 | 130 | 1 |
| 15 | 115, 117 | 2 |
| 16 | 122, 123 | 2 |
| 17 | 118, 129 | 2 |
| 18 | 124, 125, 126, 127 | 4 |
| 19 | 131 | 1 |
| 20 | 133 | 1 |

### タスク詳細

| # | タスク | ステータス | 対象ファイル | テストファイル | 依存先 | 設計参照 |
|---|--------|-----------|-------------|--------------|--------|---------|
| 113 | src/presentation/styles/admin.css | ✅ done | `src/presentation/styles/admin.css` | （なし） | 75 | gui-design.md・mockups/admin.css |
| 114 | h（安全な要素生成・運営側） | ✅ done | `src/presentation/admin/dom.ts` | `tests/presentation/admin/dom.browser.test.ts` | 3, 4 | function-spec-admin-page.md 11. h |
| 115 | parseAdminHash | ✅ done | `src/presentation/admin/routing.ts` | `tests/presentation/admin/routing.test.ts` | 94 | function-spec-admin-page.md 2. parseAdminHash |
| 116 | 利用者向けメッセージ変換 | ✅ done | `src/presentation/admin/messages.ts` | `tests/presentation/admin/messages.test.ts` | 13, 46, 89 | function-spec-admin-page.md 4〜6 |
| 116.1 | └ messageOfOperationError | ✅ done | （同一ファイル） | （同一テストファイル） | 親の依存先 | function-spec-admin-page.md 4〜6 |
| 116.2 | └ messageOfIssue | ✅ done | （同一ファイル） | （同一テストファイル） | 116.1 | function-spec-admin-page.md 4〜6 |
| 116.3 | └ messageOfImportIssue | ✅ done | （同一ファイル） | （同一テストファイル） | 116.2 | function-spec-admin-page.md 4〜6 |
| 117 | describeLogin | ✅ done | `src/presentation/admin/login-state.ts` | `tests/presentation/admin/login-state.test.ts` | 94 | function-spec-admin-page.md 3. describeLogin |
| 118 | 設定フォームの入力判定 | ✅ done | `src/presentation/admin/settings-form.ts` | `tests/presentation/admin/settings-form.test.ts` | 112 | function-spec-admin-page.md 7・8 |
| 118.1 | └ isSettingsDirty | ✅ done | （同一ファイル） | （同一テストファイル） | 親の依存先 | function-spec-admin-page.md 7・8 |
| 118.2 | └ splitRosterText | ✅ done | （同一ファイル） | （同一テストファイル） | 118.1 | function-spec-admin-page.md 7・8 |
| 119 | buildTemplateCsv | ✅ done | `src/presentation/admin/template-csv.ts` | `tests/presentation/admin/template-csv.test.ts` | 3, 4 | function-spec-admin-page.md 9. buildTemplateCsv |
| 120 | buildPublicViewerUrl | ✅ done | `src/presentation/admin/share-url.ts` | `tests/presentation/admin/share-url.test.ts` | 3, 4 | function-spec-admin-page.md 10. buildPublicViewerUrl |
| 121 | renderQrCode（qrcode 動的import） | ✅ done | `src/presentation/admin/render-qr-code.ts` | `tests/presentation/admin/render-qr-code.browser.test.ts` | 114 | function-spec-admin-page.md 22. renderQrCode |
| 122 | ヘッダー・タブ・本文・トースト | ✅ done | `src/presentation/admin/render-admin-app.ts` | `tests/presentation/admin/render-admin-app.browser.test.ts` | 94, 98, 113, 114, 115 | function-spec-admin-page.md 12〜21 |
| 122.1 | └ renderAdminApp | ✅ done | （同一ファイル） | （同一テストファイル） | 親の依存先 | function-spec-admin-page.md 12〜21 |
| 122.2 | └ renderUndoToast | ✅ done | （同一ファイル） | （同一テストファイル） | 122.1 | function-spec-admin-page.md 12〜21 |
| 123 | renderLogin（A-LOGIN） | ✅ done | `src/presentation/admin/render-login.ts` | `tests/presentation/admin/render-login.browser.test.ts` | 113, 114, 116, 117 | function-spec-admin-page.md 12〜21 |
| 124 | renderProgress（A-PROGRESS） | ✅ done | `src/presentation/admin/render-progress.ts` | `tests/presentation/admin/render-progress.browser.test.ts` | 96, 111, 113, 114, 116 | function-spec-admin-page.md 12〜21 |
| 125 | renderEdit（A-EDIT） | ✅ done | `src/presentation/admin/render-edit.ts` | `tests/presentation/admin/render-edit.browser.test.ts` | 96, 110, 113, 114, 116 | function-spec-admin-page.md 12〜21 |
| 126 | renderImport（A-IMPORT） | ✅ done | `src/presentation/admin/render-import.ts` | `tests/presentation/admin/render-import.browser.test.ts` | 109, 113, 114, 116, 119 | function-spec-admin-page.md 12〜21 |
| 127 | renderSettings（A-SETTINGS） | ✅ done | `src/presentation/admin/render-settings.ts` | `tests/presentation/admin/render-settings.browser.test.ts` | 112, 113, 114, 116, 118 | function-spec-admin-page.md 12〜21 |
| 128 | renderShare（A-SHARE） | ✅ done | `src/presentation/admin/render-share.ts` | `tests/presentation/admin/render-share.browser.test.ts` | 113, 114, 120, 121 | function-spec-admin-page.md 12〜21 |
| 129 | renderEvents（A-EVENTS） | ✅ done | `src/presentation/admin/render-events.ts` | `tests/presentation/admin/render-events.browser.test.ts` | 112, 113, 114, 116 | function-spec-admin-page.md 12〜21 |
| 130 | renderDialog（DLG-1〜DLG-8） | ✅ done | `src/presentation/admin/render-dialog.ts` | `tests/presentation/admin/render-dialog.browser.test.ts` | 113, 114, 116 | function-spec-admin-page.md 12〜21 |
| 131 | bindAdminHandlers | ⏸ 保留 | `src/presentation/admin/handlers.ts` | `tests/presentation/admin/handlers.browser.test.ts` | 94, 96, 98, 109, 110, 111, 112, 122, 123, 124, 125, 126, 127, 128, 129, 130 | function-spec-admin-page.md 23. bindAdminHandlers |
| 132 | admin/index.html（運営エントリ） | ✅ done | `admin/index.html` | （なし） | 2 | program-structure.md 1章 |
| 133 | main（運営ページ コンポジションルート） | ✅ done | `src/presentation/admin/main.ts` | （なし） | 6, 7, 10, 12, 60, 63, 64, 65, 92, 93, 108, 131, 132 | function-spec-admin-page.md 1. main |

### ユーザー試験マイルストーン

- 【ユーザー試験マイルストーン M2b/M3/M4】運営ページ: ログイン→取込→全コート確認→今ここ切替→画面上編集（名前変更・OPEN・休憩者割当・Undo）→設定変更→イベント管理→QR提示を実機確認し、閲覧ページへの反映（30秒以内）を確認する。

## フェーズ8: 公開・検査・運用（CI/CD・配信物検査・運用手順）

### 依存グラフ

```mermaid
graph TD
    T134["134: scripts/check-dist.mjs（配信物検査）"]
    T135["135: .github/workflows/deploy.yml"]
    T136["136: docs/operations-checklist.md（前日確認・停止対策の運用手順）"]
    T134 --> T135
```

（他フェーズのタスクへの依存は下表「依存先」列に記載。グラフはフェーズ内の依存のみ描画）

### 実行リンク

- **並列スタート**（フェーズ内の依存先なし。他フェーズの依存先が完了していれば同時に着手可能）: 134, 136
- **リンク**（矢印の左が完了したら右を開始）: 134 → 135

### 依存エッジの根拠

各タスクの依存先と、依存の理由（依存先の種別ごとに1文）。理由が書けない依存は設定していない。DIPに従い、具象→具象の依存はテストに実物が必要な場合（ダミー禁止方針）に限り設定した。

| タスク | 依存先 | 理由 |
|---|---|---|
| 134 | 2, 85, 133 | ビルド・型・テスト・静的解析の設定が先に必要／先行する表示部品・純粋関数を使う |
| 135 | 3, 4, 134 | 先行成果物を使う／ビルド・型・テスト・静的解析の設定が先に必要 |
| 136 | 85, 133 | 先行する表示部品・純粋関数を使う |

### 並列実行予測

依存先がすべて完了した時点で起動可能になるタスク群（全体のWave番号＝最長依存経路の深さ。フェーズ0・2は並行）:

| Wave | 起動可能タスク（このフェーズ内） | 並列度 |
|---|---|---|
| 21 | 134, 136 | 2 |
| 22 | 135 | 1 |

### タスク詳細

| # | タスク | ステータス | 対象ファイル | テストファイル | 依存先 | 設計参照 |
|---|--------|-----------|-------------|--------------|--------|---------|
| 134 | scripts/check-dist.mjs（配信物検査） | ✅ done | `scripts/check-dist.mjs` | （なし） | 2, 85, 133 | program-structure.md 9章 check-dist・infra-interface-design.md 2.7 |
| 135 | .github/workflows/deploy.yml | ✅ done | `.github/workflows/deploy.yml` | （なし） | 3, 4, 134 | program-structure.md 9章 |
| 136 | docs/operations-checklist.md（前日確認・停止対策の運用手順） | ✅ done | `docs/operations-checklist.md` | （なし） | 85, 133 | user-requirements.md UR-028・system-requirements.md 5.2 |

### ユーザー試験マイルストーン

- フェーズ8完了条件: `npm run build` → `npm run check:dist` が成功（陽性・陰性の両方）、deploy.yml の検査→ビルド→公開の順序と最小権限を確認。実公開（main への --no-ff マージ）はユーザーの承認後にオーケストレータが実施。

## 並列度メトリクス（全体）

- 全タスク数（親）: 136（実装単位 244）
- Wave数（最長依存経路の深さ）: 22
- 最大並列度: 27（Wave 3 の親タスク数）
- 平均並列度: 6.2
- クリティカルパス: 1 → 3 → 13 → 16 → 19 → 29 → 32 → 33 → 35 → 37 → 42 → 90 → 93 → 94 → 95 → 99 → 111 → 124 → 131 → 133 → 134 → 135（長さ 22）
- 並列化による短縮率: (1 - 22/136) × 100% = 84% 短縮（親タスク単位の理論値。実装実行は1サブタスクずつ逐次のため実効値は小さい）

### Wave別タスク数

| Wave | 親タスク数 |
|---|---|
| 1 | 3 |
| 2 | 6 |
| 3 | 27 |
| 4 | 8 |
| 5 | 13 |
| 6 | 14 |
| 7 | 7 |
| 8 | 3 |
| 9 | 1 |
| 10 | 4 |
| 11 | 4 |
| 12 | 7 |
| 13 | 5 |
| 14 | 3 |
| 15 | 4 |
| 16 | 10 |
| 17 | 6 |
| 18 | 5 |
| 19 | 2 |
| 20 | 1 |
| 21 | 2 |
| 22 | 1 |

## 網羅性チェック結果

- チェック回数: 2回（1回目: 設計書のクラス・関数一覧と照合して漏れ検出→追加、2回目: 追加後の再照合で漏れ0）
- 照合対象と結果:

| 設計書 | 設計書の定義数 | タスクリストでの反映 |
|---|---|---|
| object-design-shared-logic-domain.md | 値オブジェクト・エンティティ・集約・サービス・ポート・例外・結果型 全クラス（program-structure.md 3.2 の 38ファイル） | フェーズ1（タスク 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 43, 44, 45, 46, 47, 48, 49, 50, 51）に全件配置。Match(5)・MatchTable(12)・Event(9)・EventSnapshot(3)・NextMatchFinder(1)・RoundOverviewBuilder(2)・MatchTableImportValidator(1) の全publicメソッドをサブタスク化 |
| object-design-shared-logic-infrastructure.md | 6クラス（Factory・Event/MatchTable Repository・Notifier・Mapper・Translator） | フェーズ3に全件配置。全publicメソッド（create 1・loadCurrent/loadById/listSummaries 3・findByEventId 1・start/connectionState 2・toSnapshot/toMatchTable/toSummaries 3・translate 1）をサブタスク化 |
| object-design-viewer-page-application.md | ViewerSyncService(6)・ViewerHomeQuery(3)・ParticipantSelection(2)・ポート2 | フェーズ4に全件配置 |
| object-design-viewer-page-infrastructure.md | LocalStorageNameStore(2)・BrowserVisibilityNotifier(1) | フェーズ4に全件配置 |
| object-design-admin-page-application.md | AdminSession(10)・AuthorizedCommandExecutor(1)・AdminWorkspace(6)・MatchTableImportService(2)・MatchTableEditService(4)・RoundSwitchService(3)・EventAdminService(7)・UndoRegistry(4)・Undo操作3クラス・AdminOperationError・ポート3 | フェーズ5・6に全件配置 |
| object-design-admin-page-infrastructure.md | SupabaseAdminCommandGateway(10)・AdminRpcPayloadSerializer(3)・AdminRpcResultMapper(1)・SessionStorageAdminPinStore(3)・SheetJsMatchTableFileParser(1)・ImportTextDecoder(1)・ImportHeaderResolver(1) | フェーズ5・6に全件配置 |
| function-spec-shared-logic.md | 6関数（formatClock・formatLogLine・redactSecrets・resolveLogLevel・createLogger・readConnectionConfig） | フェーズ1に全件配置 |
| function-spec-viewer-page.md | 17関数 | フェーズ4に全件配置（main・parseHash・view-text 5・h・renderApp 系3・render* 4・bindHandlers 系2） |
| function-spec-admin-page.md | 23関数 | フェーズ7に全件配置（main・parseAdminHash・describeLogin・messageOf* 3・settings-form 2・buildTemplateCsv・buildPublicViewerUrl・h・renderAdminApp 系2・render* 7・renderQrCode・renderDialog・bindAdminHandlers） |
| function-spec-supabase-schema-and-rpc.md | SQL関数15（private 4・get_snapshot 1・運営RPC 10） | フェーズ2に全件配置（マイグレーション6本・pgTAP 6本・config.toml） |
| program-structure.md 7・9・10章 | 設定ファイル・scripts/check-dist.mjs・deploy.yml・.env.example・supabase構成 | フェーズ0・2・8に配置 |
| user-requirements.md UR-028 | 前日確認の運用情報 | フェーズ8 ops-checklist（タスク 136） |

- 設計書の総定義数: クラス・型ファイル（ドメイン38・共通インフラ6・viewer 7・admin 16＋運営インフラ7）／関数（shared 6・viewer 17・admin 23）／SQL関数 15
- タスクリストの親タスク数: 136（サブタスク 155）
- 最終結果: 漏れなし

### 網羅性チェックで検出して追加したタスク（1回目の漏れ）

- 試験データ（fixtures 5件）・テスト補助ビルダー（tests/support）・`.env.example`・`src/vite-env.d.ts`・`src/types/vendor-sheetjs.d.ts`・`scripts/check-dist.mjs`・`deploy.yml`・運用手順書を、初回の分解で見落としていたため追加した。

## 備考

- 本リストは Python 版テンプレートの「`__init__`」を「コンストラクタ」に読み替えている。
- 「README.md」は実装WFフェーズ6（ドキュメント生成）の成果物のためタスクに含めない。`mockups/` の扱いは実装WFフェーズ3で判断する。
- `vendor/sheetjs/` は実装WFフェーズ2（本準備）で取り込み済みのためタスクに含めない。


## 実装中の状態メモ（2026-12-01）
- ステータス `⏸ 保留`: 実装・テスト実装・設計準拠レビュー・コード品質レビューは完了しているが、DB接続を伴う試験（pgTAP・統合試験）の実行が社内プロキシのTLS不可により保留のタスク。pending-issues.md PENDING-001 の解消後に run_test を実行して ✅ done にする。後続タスクは、保留タスクの成果物（コード）を使って進めてよい（実行確認が済むまで実装WFの最終チェックには進めない）。
- フェーズ6（タスク102〜112）完了（2026-12-03）: 102〜108 は ✅ done。109〜112 は実装・テスト実装・設計準拠レビュー・コード品質レビューは完了し、統合試験（*.integration.test.ts 計48件）の run_test のみ ⏸ 保留（PENDING-001）。DB・サーバー応答を要しない部分は実ブラウザ試験（*.browser.test.ts）で合格済み。SheetJsMatchTableFileParser の読込方式は運用ルール#9のとおり決定済み。次はフェーズ7（運営ページ プレゼンテーション）から再開。
- フェーズ7（タスク113〜133）完了（2026-12-05）: 132・133 を含む20件が ✅ done、131（bindAdminHandlers）は run_test のみ ⏸ 保留（統合試験 handlers.integration.browser.test.ts 16件。PENDING-001）。運営ページの画面・操作は DB に接続しない範囲を実ブラウザ試験（unit 121件・browser 489件）で合格済み。ユーザー確認待ち: 運営ページの動作確認（manual-test-plan.md MT-017〜MT-019。マイルストーン M2b/M3/M4）。次はフェーズ8（公開・検査・運用）から再開。
- フェーズ8（タスク134〜136）完了（2026-12-05）: check-dist（検出ロジック＋CLI＋単体試験21件）・deploy.yml（verify／browser-test／deploy、SHA固定、最小権限）・docs/operations-checklist.md を実装。**タスクリストの全フェーズ（0〜8）完了（DB/統合試験は保留、ユーザー確認待ち）。** 次は fs-impl-phase4 の後処理と fs-impl-phase5-final-check。実公開（main への --no-ff マージ）・GitHub 側の設定（Secrets・Pages Source）・Actions の実行確認はユーザーの作業（docs/operations-checklist.md 1章）。
