# 影響範囲分析

> 変更WF「チーム対応と運営・公開ページの作り直し」（changes_dir: 202612071524-team-mode-redesign）のフェーズ1 Step4。change-impact-analyzer-prompt.md（軽量版）に従い、change-requirements.md（REQ-C-001〜018、AC-001〜AC-143）を入力にして作成した。ここでは影響範囲だけを整理し、対応方針（approach.md）と before→after のコード設計は扱わない。
> 設計書は doc-index.md から辿り、必要な範囲を読んだ。読み込みは範囲読み・検索読み（全行ではない。範囲は本書末尾「分析の根拠と読んだ範囲」に記載）。

## 変更種別
両方（追加＋変更）

- 追加: チーム・チーム別の運営トークン・開発者ページ・チーム別の練習データ（サーバー保存）・モード選択・ドラムロール・参加/不参加トグル。
- 変更: 全 DB テーブルと運営 RPC のチーム対応（確定: `admin_*` 10本のトークン化、旧4本と練習会2本の削除）、運営のログイン方式、公開ページの入口（タブ廃止・チーム決定）、練習のデータモデル（練習会の廃止）、運営ページの画面構成。
- 廃止: 練習会（タブ・名前・一覧・読み込み・削除）、アップロード、端末の localStorage への練習データ保存、sessionStorage への運営PIN保持、運営PINの操作ごとの送信、`practice_sessions` テーブルと関連 RPC 5本。

## アクター視点の影響

### 影響を受けるユースケース
usecase-list.md（UC45件）と user-requirements.md（UR-001〜UR-051）から、変更要求に関係するものを挙げる。

| UC | 影響 | 内容 |
|---|---|---|
| UC-001〜UC-009 | 変更（小） | 公開ページの表示は、チームの範囲で動く。チームが決まらない・存在しない・削除された場合の画面（AC-013〜AC-015・AC-126・AC-142）が加わる。UC-002（前回の名前のまま開く）は、チームが変わると名前が消える（AC-127）。UC-004（名前が試合表に無い）は練習側にも同様の表示が必要（AC-139）。 |
| UC-010・UC-028 | 変更 | QR・URL が `?team=<チームID>` 付きになる（AC-011・AC-012・AC-094・AC-095）。配布済みの古い QR は、チームの記憶がない端末ではエラーになる（AC-015）。 |
| UC-011 運営PINでログイン | 変更（大） | チームIDとPINでログインし、トークンを端末に保存する。ログインしたままになる（AC-023〜AC-025・AC-113）。 |
| UC-012 PINを間違えた | 変更 | 失敗回数・ロックがチームごとになる（AC-112）。開発者PINは別の規則（AC-115）。 |
| UC-013 ログアウト | 変更 | 端末のトークンを消す。他端末のトークンは残る（AC-027）。 |
| UC-031 PINが無効と判定された | 変更 | 「トークンが無効」（PIN再設定・チーム削除）のときにログイン画面へ戻る（AC-029・AC-041）。 |
| UC-014〜UC-023・UC-025〜UC-027・UC-030・UC-032〜UC-035 | 変更（中） | 交流戦の運営操作は、チームの範囲で、トークンで認可される。PIN入力が消える（AC-026・AC-101）。手順と結果は維持（AC-100）。現在のイベントがチームごとになる（AC-005）。 |
| UC-035 リロードしても失われない | 変更 | 運営ログインはトークンで保持。練習の未送信分は端末に一時保存して再送（AC-038〜AC-040）。 |
| UC-038 運営以外は書き換えられない・UC-039 秘密情報を含めない | 変更 | チームをまたぐ操作の拒否（AC-096）、運営トークンによる開発者操作の拒否（AC-093）、トークン・開発者PINを公開物・ログに含めない（AC-085・AC-098）。 |
| UC-040 練習の名簿 | 変更 | 参加/不参加トグル、性別のボタン入力、CSV取込の人も不参加から（AC-048・AC-061・AC-120・AC-135）。 |
| UC-041 ペア決め | 変更 | 参加の人だけで組む、「次の試合を組む」ボタン、固定ペアの相手が不参加の扱い（AC-049・AC-119・AC-137）。設定画面は「対戦設定」に改名（AC-055）。 |
| UC-042 点数と成績 | 変更（大） | ドラムロール入力、結果なしの試合は成績に数えない、結果を消す（AC-066〜AC-072・AC-105）。 |
| UC-043 端末に保存 | 廃止・置換 | サーバーへの自動保存＋未送信の一時保存に置き換える（AC-036〜AC-042・AC-134）。 |
| UC-044 アップロード・読み込み・削除 | 廃止 | アップロード・練習会の読み込み・削除の画面と操作をなくす（AC-043）。 |
| UC-045 練習の組み合わせ・結果・通算成績 | 変更 | 練習日の一覧をやめ、「今日の試合」と通算成績にする（AC-075〜AC-080・AC-131・AC-132・AC-139〜AC-141）。 |
| （新規） | 追加 | チーム管理（作成・一覧・表示名・PIN再設定・削除・QR）、開発者ログインと入口（パドルのアイコン10回タップ）、運営のモード選択、公開ページの「まだ公開されていません」。新しい UC として設計フェーズ（変更WFのフェーズ2）で追加する想定。 |

関連する UR: 変更は UR-014・021・023・025・044〜051、維持は UR-001〜UR-013・UR-015〜UR-020・UR-022・UR-024・UR-026〜UR-043（チームの範囲で動く）、注記は UR-004・018・030・031（change-requirements.md「関連する既存要件」のとおり）。

### 影響を受けるアクター
| アクター | 影響 |
|---|---|
| 参加者（公開ページの閲覧者） | チームごとのURL・端末の記憶、タブの廃止、練習は「今日の試合」と通算成績、パドルのアイコン。 |
| 運営者 | チームIDとPINでログイン（PIN入力は初回のみ）、モード選択、練習は全面的な操作変更（トグル・性別ボタン・ドラムロール・対戦設定・自動保存）。 |
| 開発者（新規） | 開発者PINでログインし、チームを作成・管理する。公開ページのパドルのアイコンが入口。 |

## プログラム構成視点の影響

program-structure.md（現行の構成）、実際のファイル一覧（src 約190ファイル・tests 211ファイル・supabase マイグレーション10本・pgTAP 9ファイル・scripts）、マイグレーション SQL、scripts/lib/dist-check.mjs、vite.config.ts、deploy.yml を読み、import と参照数を検索で確認した。

### 変更対象ファイル

#### A. データベース（supabase/）
| ファイル | 変更種別 | 変更概要 |
|---|---|---|
| supabase/migrations/（新規マイグレーション。既存は編集しない規約） | 追加 | 下記「データベース変更の詳細」。**確定: 1本 `20261210100000_team_mode.sql`**（Step6 で更新）。 |
| supabase/tests/database/01〜09 の pgTAP 全9ファイル | 変更 | 全 admin_* RPC の第1引数が PIN からトークンへ変わる。RLS・権限試験（01）、PINロック試験（02）、読み取り（03）、運営RPC（04〜09）すべてが更新対象。チーム分離・トークン・開発者RPCの試験を追加。 |
| supabase/config.toml | 確認 | `api.schemas` に private を含めない点は維持。変更は想定しない。 |

#### B. ドメイン層（src/domain/）
| ファイル | 変更種別 | 変更概要 |
|---|---|---|
| src/domain/team/（新規） | 追加 | チームID（3〜30文字・英小文字数字ハイフン・先頭末尾ハイフン不可・予約語）・チーム表示名（1〜20文字）の値オブジェクト（AC-001・AC-106〜AC-110）。 |
| src/domain/practice/practice-session.ts（19.6KB）・practice-session-id.ts・practice-session-name.ts・practice-session-summary.ts・practice-session-json.ts・practice-session-json-reader.ts | 変更・廃止 | 「練習会」の集約・識別子・名前・一覧・JSON が廃止または大幅に再設計される。練習の記録は「チームごとの1つの連続した記録」になる（REQ-C-008）。 |
| src/domain/practice/practice-member.ts・practice-roster.ts | 変更 | 参加/不参加の状態（AC-120・AC-121）を持つ。 |
| src/domain/practice/practice-round.ts・practice-match.ts | 変更 | 試合に日付（JST）を持つ（AC-046）。ラウンド番号を日ごとに1から数える（AC-141）。 |
| src/domain/practice/match-score.ts・scored-match-record.ts・practice-standings.ts | 変更 | 結果あり/なしの区別（0対0を「結果あり」で記録できる。AC-069〜AC-072）。点数の範囲 0〜30（AC-103）。結果なしを成績に数えない。 |
| src/domain/practice/member-settings.ts・pairing-context.ts・pairing-planner.ts・pairing-evaluator.ts・pairing-search.ts | 変更（小〜中） | 参加の人だけを対象にする（AC-049）。固定ペアの相手が不参加のときの扱い（AC-137）。不参加の人の設定を残す（AC-122）。ペア決めのアルゴリズム自体は維持（AC-118）。 |
| src/domain/practice/practice-date.ts | 変更（確認） | JST の日付で「今日」を区切る（AC-131）。現行の日付の扱いとの整合を確認。 |
| src/domain/ports/practice-session-repository.ts・event-repository.ts・event-change-notifier.ts・match-table-repository.ts | 変更 | チームを引数に取る。練習の読み取りポートは「練習の記録」の読み取りに作り直す。 |
| src/domain/errors/domain-errors.ts・data-access-error.ts | 変更 | チームが見つからない・トークン無効・チームID重複などの失敗種別の追加。 |
| src/domain/event/・match-table/・query/・schedule/・names/ | 変更なし（確認） | 交流戦のドメインはチームの外側（リポジトリ・ポート）で分離するため、ドメイン内部の変更は想定しない。ただし `Event` がチームを知る必要があるかは設計で決める。 |

#### C. アプリケーション層（src/application/）
| ファイル | 変更種別 | 変更概要 |
|---|---|---|
| admin-session.ts・admin-session-model.ts・ports/admin-pin-store.ts | 変更・置換 | PIN保持（sessionStorage）から、トークン保持（localStorage）へ。ログイン・ログアウト・無効トークンの扱い（AC-023〜AC-029）。 |
| authorized-command-executor.ts | 変更 | 「PIN付きで実行し、失敗でログイン画面へ戻す」処理が、「トークン付き」になる。参照元は12ファイル（admin の全サービス・Undo 4種・practice-remote-service）。 |
| ports/admin-command-gateway.ts（8.4KB）| 変更 | 全コマンドの認可引数が PIN→トークン。チームを引数に持つか、トークンから決まるかは設計で決める。参照元は14ファイル。 |
| event-admin-service.ts・match-table-edit-service.ts・match-table-import-service.ts・round-switch-service.ts・admin-workspace*.ts・undo/restore-*.ts（4種） | 変更（小〜中） | ゲートウェイの署名変更に追従。ワークスペースがチームを持つ。 |
| 新規: チーム管理サービス・開発者セッション | 追加 | チーム作成・一覧・表示名変更・PIN再設定・削除（ID入力確認）・QR用URL（AC-086〜AC-092・AC-133）。 |
| 新規: 運営のモード（練習／交流戦）の保持・チームごとの前回モード | 追加 | AC-031〜AC-035・AC-125。 |
| practice/practice-workspace.ts・practice-workspace-model.ts・ports/practice-session-store.ts | 変更・置換 | 端末の複数練習会ストアから、サーバー保存＋未送信キュー（端末の一時保存）へ。 |
| practice/practice-remote-service.ts・ports/practice-upload-gateway.ts | 廃止・置換 | アップロード・一覧・読み込み・削除がなくなる。自動保存・再送・同期のサービスに置き換える。 |
| practice/practice-round-service.ts・practice-roster-import-service.ts・practice-services.ts | 変更 | 「次の試合を組む」、参加者だけで組む、日ごとのラウンド番号、CSV取込は不参加から。 |
| viewer/viewer-sync-service.ts（11.6KB）・viewer-home-query.ts | 変更 | チームを指定した取得・購読。表示する内容（練習／交流戦）を運営の選択に従わせる。 |
| viewer/participant-selection.ts・ports/participant-name-store.ts | 変更 | 選んだ名前がチームごとに管理される（チームが変わると消える。AC-127）。 |
| viewer/practice/practice-viewer-service.ts・practice-viewer-model.ts | 変更 | 練習日の一覧をやめ、「今日の試合」・通算成績・不参加の表示に。 |
| 新規: 公開ページのチーム決定（URL→記憶→エラー） | 追加 | AC-011〜AC-018・AC-126・AC-142。 |

#### D. インフラ層（src/infrastructure/）
| ファイル | 変更種別 | 変更概要 |
|---|---|---|
| admin/supabase-admin-command-gateway.ts（15.8KB）・admin-rpc-payload-serializer.ts・admin-rpc-result-mapper.ts | 変更（大） | 全 RPC 呼び出しが `p_token` に変わる。失敗コードに TOKEN_INVALID 等が加わる。 |
| admin/session-storage-admin-pin-store.ts | 廃止・置換 | localStorage のトークンストアに置換（PIN は保存しない。AC-024）。 |
| admin/local-storage-practice-session-store.ts・practice-store-index.ts | 廃止・置換 | 練習会ストアを廃止。旧キー（`pickle.practice.index.v1` と練習会ごとのキー）は起動時に削除（AC-134）。未送信キュー用の新しい端末内ストアを追加。 |
| admin/supabase-practice-upload-gateway.ts・practice-upload-result-mapper.ts | 廃止・置換 | 自動保存ゲートウェイ（練習のコマンドRPC）に置換。 |
| supabase/supabase-event-repository.ts・supabase-match-table-repository.ts・read-query.ts・snapshot-mapper.ts・supabase-error-translator.ts | 変更 | `get_snapshot` にチームを渡す。チーム不在エラーの翻訳。 |
| supabase/supabase-practice-session-repository.ts・practice-session-mapper.ts | 変更・置換 | 練習の記録の読み取りに作り直す。 |
| supabase/supabase-event-change-notifier.ts（6.2KB） | 変更 | Realtime の購読をチームで絞る。練習の更新通知（または30秒以内のポーリング）を追加。 |
| supabase/supabase-client-factory.ts・shared/connection-config.ts | 確認 | 秘密キー拒否の検査は維持。 |
| viewer/local-storage-name-store.ts | 変更 | 選んだ名前のキーがチームを含む、またはチームが変わると消える。新規に「覚えているチームID」の保存を追加。 |
| 新規: 開発者向けRPCゲートウェイ・QRコード生成の利用 | 追加 | 開発者ページ用。 |

#### E. プレゼンテーション層（src/presentation/）
| ファイル | 変更種別 | 変更概要 |
|---|---|---|
| admin/ 全体（約45ファイル・約290KB）のうち、login-state.ts・render-login.ts・main.ts・routing.ts・render-admin-app.ts・handlers.ts・handler-dispatch.ts・handler-actions.ts・handler-support.ts・messages.ts・ui-state.ts・render-share.ts・share-url.ts | 変更（大） | チームID入力付きログイン、モード選択画面（新規）、モード切替、ログアウト、共有画面のチーム別URL・QR、メッセージ。 |
| admin/handler-practice*.ts・render-practice*.ts・practice-ui-state.ts・practice-messages.ts（約20ファイル） | 変更（大） | 練習会タブ・一覧・アップロードの撤去（render-practice-sessions.ts・handler-practice-remote.ts 廃止）、名簿のトグル、性別ボタン、「対戦設定」改名、「次の試合を組む」、ドラムロール、結果を消す、未送信の表示、記録の全消去ボタン。 |
| admin/ 新規: ドラムロール部品・モード選択・未送信表示 | 追加 | ドラムロール（スワイプ・ホイール・ドラッグ・支援技術への対応。0〜30）は新しい対話部品。 |
| viewer/render-app.ts（10KB）・handlers.ts・routing.ts・main.ts・render-state.ts・dom.ts・view-text.ts | 変更（大） | 交流戦／練習のタブ廃止、チーム決定とエラー画面、「まだ公開されていません」、パドルのアイコン（全画面の左上）と10回タップ検出（5秒以内）、開発者ページへの遷移リンク。 |
| viewer/render-practice*.ts・handler-practice.ts・practice-view-text.ts（約8ファイル） | 変更・廃止 | render-practice-list.ts（練習日の一覧）・render-practice-detail.ts は廃止または「今日の試合」に統合。通算成績は維持。 |
| styles/viewer.css・admin.css・base.css | 変更 | モード選択・ドラムロール・トグル・性別ボタン・パドルのアイコン・開発者ページ。コントラスト基準（UR-033・AC-099）を満たす。 |
| 新規: dev/ 開発者ページ（ログイン・チーム一覧・作成・表示名変更・PIN再設定・削除確認・QR表示） | 追加 | 配置方式は下記「論点」参照。 |
| index.html・admin/index.html・（新規）dev/index.html | 変更・追加 | 開発者ページを新しい HTML エントリとする場合は vite.config.ts の `rollupOptions.input` に追加。 |

#### F. 設定・スクリプト・CI
| ファイル | 変更種別 | 変更概要 |
|---|---|---|
| scripts/lib/dist-check.mjs・scripts/check-dist.mjs・tests/scripts/check-dist.test.ts・dist-check.test.ts | 変更 | 検査対象のエントリに開発者ページを追加。閲覧ページのバンドル分離（運営コード・SheetJS・qrcode・`admin_*` RPC名を含めない）に、開発者コード・開発者RPC名を加える。禁止パターンに新しい秘密情報の語（開発者PINのハッシュ関連名・トークン関連名）を追加。 |
| vite.config.ts | 変更 | 入力エントリの追加（開発者ページを別 HTML とする場合）。 |
| .github/workflows/deploy.yml | 確認・小変更 | 手順は同じ（lint・型・単体・ビルド・check:dist・実ブラウザ試験）。check:dist の対象が増える。DB の資格情報は渡さない方針を維持。 |
| scripts/smoke-prod-rpc.mjs（20KB）・verify-db-concurrency.mjs・run-db-tests.mjs | 変更 | 本番スモーク・競合検証・DB試験の呼び出しが PIN→トークン・チーム指定に変わる。 |
| package.json | 確認 | 新しい依存は想定しない（qrcode は既存。ドラムロールは自作）。 |
| docs/operations-checklist.md・README.md・.env.example | 変更 | 公開手順（DB→フロントの順、開発者PINの初期値投入、QR再配布）の追記。値は書かない。 |

### データベース変更の詳細（supabase/migrations への追加分）

現在の構成（検索・読み取りで確認）: `public.events`（id・name・team1_name・team2_name・開始時刻・コート数・current_round・round_count・revision…）、`roster_members`・`matches`（`event_id` で events に従属、on delete cascade）、`app_state`（`id boolean` 主キーで常に1行・`current_event_id`・`revision`）、`private.admin_pin`（`id boolean`・`pin_hash`・`failed_count`・`locked_until`、常に1行）、`practice_sessions`（本番0件）。RLS は 4+1 テーブルとも「anon・authenticated に SELECT を許可、書き込みは SECURITY DEFINER の RPC のみ」。Realtime の対象は `events`・`app_state`。

| 項目 | 影響 |
|---|---|
| チームの導入 | 新テーブル `public.teams`（チームID・表示名）。`events` に `team_id`（外部キー）。`roster_members`・`matches` は `events` 経由でチームに属す（AC-003 は events の `team_id` が not null であれば満たされる）。 |
| 既存データの移行（REQ-C-002） | `kpc-yokohama`・「KPC」のチームを作り、既存の events すべての `team_id` をこのチームにする。移行は、列を null 許容で追加→更新→not null 化、の順で1つのマイグレーションに閉じる。移行の前後でラウンド数・コート数・名簿人数・現在ラウンド・全試合の4名前が一致することを pgTAP とスモークで確かめる（AC-007）。 |
| `app_state` のチーム別化（AC-005） | 「常に1行」の構造（`id boolean` 主キー）を、チームごとに1行（`team_id` 主キー）へ作り替える。現在のイベントに加えて、運営が最後に選んだモード（練習／交流戦／未選択。AC-123・AC-124）を持つ。Realtime の通知対象なので、列の追加・主キーの変更が購読側（イベントのフィルタ）に影響する。 |
| 運営PINのチーム別化（AC-112） | `private.admin_pin`（1行）を、チームごとの行（`team_id` 主キー・`pin_hash`・`failed_count`・`locked_until`）に作り替える。既存の1行のハッシュを `kpc-yokohama` の行へ移す（PINの平文は扱わない。AC-008）。`private.check_pin`・`private.set_admin_pin` はチームを引数に取る形に置き換える。失敗ロックはチームごとに数える。 |
| 開発者PIN（AC-084・AC-085・AC-115） | `private` スキーマに開発者PINのハッシュ用の表（1行）と、検証・失敗ロック（5回で10分）の関数を追加する。マイグレーションに値を書かない。本番への初期値の投入は、リリース時に別の手順（既存の `private.set_admin_pin` と同じく、開発者が SQL Editor で、PINを入力する関数を実行する）で行う。pgTAP とローカル試験には、試験用の値を試験側のコードで投入する（リポジトリに載せる値は試験用の値に限る）。 |
| トークン（REQ-C-005） | `private` に運営トークンの表（トークンのハッシュ・チームID・発行日時）を追加する。トークンの平文はクライアントにだけ渡し、DB にはハッシュだけを持つ（読み取られても使えない）。ログイン RPC（トークン発行）、ログアウト RPC（そのトークンの失効）、PIN再設定とチーム削除での全トークン失効（AC-029）。有効期限は設けない（AC-113）。 |
| 既存の運営RPC 17本の扱い（**Step6 で更新: 確定した扱いは末尾「フェーズ2 Step6 影響範囲再精査」の表を参照。`admin_replace_roster`・`admin_replace_match_table`・`admin_rename_slot`・`admin_open_slot` の4本と練習会の2本は削除、`admin_verify_pin` は `team_login` に置換、残る `admin_*` 10本は `p_token` 化、`admin_set_mode` を新規追加**。以下は Phase 1 時点の記述） | admin_verify_pin・create_event・set_current_event・update_event_settings・replace_roster・set_current_round・replace_match_table・rename_slot・open_slot・assign_rest_player・import_match_table・open_slot_from_round・restore_open_slots・rename_member・restore_rename_member は第1引数 `p_pin text`。他に admin_upload_practice_session・admin_delete_practice_session がある（この2本は廃止）。残る15本は、`p_pin` を `p_token` に置き換え、トークンが属するチームの events だけを操作できるようにする（`event_id` がそのチームのものか検査。AC-096）。`admin_verify_pin` はログイン（トークン発行）に置き換わる。既存の署名を変更するため、旧署名の関数は削除して作り直す。「DB が先、フロントが後」の適用順では、旧フロントがその間 RPC を呼べなくなる。切り替え中の停止時間と、イベント当日を避ける公開の時期が運用上の論点になる。 |
| 読み取りRPC | `get_snapshot(p_event_id)` に `p_team_id` を加える（現在のイベントをチーム別に決める。event がそのチームに属さないときは拒否）。`list_practice_sessions`・`get_practice_session`・`get_practice_records` は、練習の記録の読み取りRPCに作り直す。チームの存在・表示名・選択中のモードを返す読み取りRPCを追加する（AC-011〜AC-014・AC-124・AC-142）。 |
| 練習のデータ（REQ-C-007〜008） | `practice_sessions`（練習会ごとの JSON 1行）は役目を終える。チームごとの名簿（参加/不参加・対戦設定を含む）・試合（日付・ラウンド・コート・ペア・点数・結果の有無）・試合全体の対戦種類設定を保存する新しいテーブルを作る。形（行に分けるか JSON にまとめるか）は設計で決める。「試合ごとに後から保存した内容が残る」（AC-128）、1万試合の上限と古い試合の自動削除（AC-129・AC-138）、日ごとのラウンド番号（AC-141）、記録の全消去（AC-130）を満たす形にする。`practice_sessions` は本番0件のため、移行は不要。マイグレーションが「行があれば失敗する」保護を持つかは設計で決める。ダウンマイグレーションは作らない規約。 |
| 練習の書き込みRPC | 名簿・参加/不参加・対戦設定・ラウンド・結果の自動保存のためのトークン付きRPC。操作のたびに呼ばれるため、呼び出し頻度（30秒の公開反映・オフライン再送時のまとめ送り）と、トランザクションの粒度を設計で決める。 |
| チーム管理RPC | create_team・list_teams・rename_team・reset_team_pin・delete_team（開発者PIN付き。AC-086〜AC-093・AC-133）。チーム削除は events の cascade で交流戦データ、練習のテーブルの cascade で練習データ、トークン・PIN の行を消す。チームIDの予約語の一覧は設計で決める（Q-34）。 |
| RLS・権限 | 新しい公開テーブルにも「SELECT のみ許可」を維持するか、練習の記録を RPC 経由の読み取りに限るかを設計で決める。Realtime（postgres_changes）は SELECT のポリシーを必要とするため、events・app_state は SELECT 許可を維持する。private の表は anon・authenticated から API 非公開のまま（AC-097）。 |
| Realtime とポーリング | チームごとの購読（チャンネルの絞り込み）が必要。練習の更新を通知する仕組み（app_state の版数など）か、30秒以内のポーリングで足りるかを設計で決める（AC-037）。 |

### 依存関係（変更対象を参照しているファイル）
検索（SimpleMatch）で数えた参照元。シグネチャ変更の波及は、ゲートウェイ・実行器・練習の記録型に集中する。

| 変更対象 | 参照しているファイル | 影響の可能性 |
|---|---|---|
| `AdminPinStore`（ポート） | src: admin-session.ts・session-storage-admin-pin-store.ts・presentation/admin/main.ts ほか計4。tests: 7 | 高 |
| `AdminCommandGateway`（全コマンドの認可引数） | src: 14（admin 各サービス・Undo 4種・supabase-admin-command-gateway.ts・supabase-practice-upload-gateway.ts・main.ts ほか）。tests: 4 ＋ 統合試験 | 高 |
| `AuthorizedCommandExecutor` | src: 12（全 admin サービス・Undo 4種・practice-remote-service.ts・admin-session.ts・main.ts）。tests: 7 | 高 |
| `PracticeUploadGateway`・`PracticeRemoteService` | src: 4（廃止）。tests: 9 | 高（廃止に伴う削除） |
| `PracticeSessionStore`（端末ストア） | src: 4（廃止・置換）。tests: 10 | 高 |
| `PracticeSessionRepository`（読み取りポート） | src: 6（practice-viewer-service.ts・practice-remote-service.ts・supabase 実装・両 main.ts）。tests: 13 | 高 |
| `PracticeSessionSummary` | src: 16（一覧・名簿・UI 状態・描画）。tests: 2 | 高（概念の廃止） |
| `PracticeSessionId` | src: 18。tests: 21 | 高（概念の廃止または置換） |
| `PracticeSessionName` | src: 8。tests: 7 | 中（廃止） |
| `PracticeSessionJson`（JSON の読み書き） | src: 5。tests: 7 | 中（再設計） |
| `EventRepository`（チームの引数） | src: 10。tests: 7 | 中 |
| `EventChangeNotifier`（購読の絞り込み） | src: 6。tests: 7 | 中 |
| `LocalStorageNameStore`（キー・チーム対応） | src: 2。tests: 6 | 中 |
| `SupabaseClientFactory`・接続設定 | src: 4。tests: 11 | 低（変更なしの確認） |
| RPC 名（`admin_verify_pin` ほか）・`get_snapshot` | src: supabase-admin-command-gateway.ts・read-query.ts・snapshot-mapper.ts・supabase-error-translator.ts・supabase-event-repository.ts・supabase-match-table-repository.ts。scripts: smoke-prod-rpc.mjs。tests: 約4 ＋ pgTAP 9 | 高 |

シグネチャ変更の波及（変更要件のスコープ外のファイルを含む）:
- ゲートウェイの各コマンドの引数（PIN→トークン、チーム）は、Undo の4つの復元操作と admin の各サービスの呼び出し元に波及する（上表のとおり）。
- `get_snapshot` の戻り値の形（`roster`・`events`・現在のイベント）はチーム対応で変わらない見込みだが、`snapshot-mapper.ts` と `tests/fixtures/get-snapshot.json` の確認が必要。
- 練習の記録の型の変更は、ペア決めのドメイン（`PairingPlanner` が受け取る `PracticeRoster`・`PracticeRound`）に及ぶ。tests/domain/practice/ の約35ファイルのうち、ペア決めの探索・評価の試験は維持される見込み。集約・JSON・名前・ID の試験は大幅な更新または廃止。

### 既存試験への影響（概算）
- 単体・ブラウザ・統合の試験は tests 以下に 211 ファイル、pgTAP は 9 ファイル。
- 全面的な更新が必要: pgTAP 9 ファイル、tests/application/admin（約30）、tests/presentation/admin（約45）、tests/infrastructure/admin（約12）、tests/support の統合試験の準備コード（integration-seed・integration-seeder・admin-integration・practice-builders 系）。
- 部分的な更新: tests/presentation/viewer（約17）、tests/application/viewer（約6）、tests/infrastructure/supabase（約12）、tests/domain/practice（約15）、tests/scripts の check-dist・dist-check、tests/presentation/all-screens-theme.browser.test.ts・practice-flow.browser.test.ts、contrast.test.ts（新しい画面の配色）。
- 変更なし（見込み）: tests/domain の交流戦・名前・日程・クエリ、ペア決めの探索・評価・乱数、shared・format 系。
- 合計で概算 約130〜150ファイルが更新・削除・新規の対象になる（粗い見積り。設計フェーズで一覧化する）。
- 新規に必要な試験: チーム分離（2チーム）、トークンの発行・失効・チーム越え拒否、開発者RPC（運営トークンでの拒否）、ドラムロール、トグル、未送信キュー、旧 localStorage の削除、パドル10回タップ（5秒）、チーム決定の各分岐、`check:dist` の新しい検査。

## 主な論点（approach.md で扱う項目）

1. **全テーブルへのチームの導入**: `team_id` の付け方（events だけか、各テーブルにも持つか）と移行の順序、Realtime のフィルタ列。
2. **app_state のチーム別化**: 主キーの付け替えに伴う Realtime の購読とRLSの再設定。
3. **PIN のチーム別化と開発者PIN**: 失敗ロックのチーム別化（運営は5回で60秒、開発者は5回で10分）。開発者PINの本番への初期値投入は、マイグレーションに値を書かず、リリース時の別手順にする。
4. **トークン方式**: 発行・失効・全 RPC の PIN 引数からトークン引数への移行、旧 RPC を残さず置き換える場合の公開時の停止と順序。ローカル保存のトークンが流出した場合の影響（有効期限なし。AC-113）を、PIN再設定とログアウトでの失効で抑える。
5. **公開ページの読み取りRPC**: チームの指定、存在確認、モードの返却、練習の読み取り。
6. **Realtime／ポーリング**: チームごとの購読、練習の更新の反映（30秒以内）。
7. **練習のデータのサーバー保存**: `practice_sessions` の作り直し、自動保存の粒度、オフライン時の端末への一時保存と再送、後勝ち（AC-128）、1万試合の上限。
8. **運営ページの画面構成の大幅な変更**: ログイン→モード選択→（練習｜交流戦）、練習の画面（名簿・参加/不参加・対戦設定・試合・結果）、ドラムロール。
9. **公開ページのタブ廃止と開発者ページの追加**: 開発者ページの配置は、別の HTML エントリ（`dev/index.html` など）か、閲覧ページ内の別ルートか。現行の `check:dist` は、閲覧ページのバンドルに運営コード・SheetJS・qrcode・運営RPC名（`admin_*`）を含めることを禁止している。開発者ページはチーム作成のRPCと QR の表示（qrcode）を必要とするため、閲覧ページ内に置くとこの分離の規則と衝突する。別エントリにして、閲覧ページからは10回タップで遷移するリンクだけを持たせる構成が、規則を保つ。決定は approach.md で行う。
10. **`check:dist` と CI**: 新しい禁止パターンの追加、新しいエントリの検査、開発者PINの平文の混入を検出する方法（値をリポジトリに置かずに検査する手段は設計で決める）。
11. **既存試験の大量の更新**: 上記のとおり。更新の順序（DB→ドメイン→アプリケーション→インフラ→画面）を段階分けの方針に反映する。

## 分析時点の注意事項
- Phase 1 の分析は軽量版の結果である。差分設計完了後の再精査は末尾の「フェーズ2 Step6 影響範囲再精査」に記載した。
- 公開（本番適用）の順序は、旧署名の RPC を置き換えるため、従来の「DB が先、フロントが後」の追加だけの適用と異なる（旧フロントが動かなくなる時間が生じる）。設計・実装で手順を決める。
- 本番への開発者PINの初期値は、設計書・コード・Git のいずれにも書かない。投入手順だけを文書化する。
- 練習の画面の仕様（トグル・性別ボタン・ドラムロール・対戦設定）は、既存の gui-design.md の A-PRACTICE・A-PDLG・V-PRACTICE の全面改訂が必要。

## 起因元ドキュメントフォルダ
- パス: .aide/specs/pickleball-match-viewer/changes/202612051511-practice-pairing/
- コミットハッシュ: d6918a4
- コミットメッセージ1行目: feat: 運営ページに練習用のペア決めを、閲覧ページに練習タブを追加（日付 2026-12-07。`Docs:` フッターに上記パスあり）
- 検証結果: 関連あり（部分的）。このコミットが、練習の集約・端末保存・アップロード・練習タブ・マイグレーション10本目（`practice_sessions`）を導入した。今回の変更は、それらの保存方式・画面を置き換える。ペア決めのドメイン（アルゴリズム・優先順位）は維持する。ほかに、運営のログイン・PIN周り（`admin-session.ts`・マイグレーション3本目）は 202612021415 以前の初期実装（`Docs:` フッターなし）に起因し、公開ページの画面は 202612021415-ui-roster-open-propagation・202612041255-viewer-round-navigation に起因する。複数の起因元にまたがるため、主な起因元として 202612051511-practice-pairing を記載した。
- 検証の方法: `git blame` の代わりに、変更対象の主要ファイルに `git log -n 3 -- <file>` を実行して `Docs:` フッターを取得し、コミットメッセージの内容（変更理由・対応内容）を読んで照合した。差分（`git show`）の全文照合と、起因元フォルダ内のドキュメントの Read は行っていない（時間制約。違反申告対象）。

## 分析の根拠と読んだ範囲
- 全行読んだもの: change-requirements.md、スキルとプロンプトの各 md、マイグレーション `20261201100000_create_tables.sql`・`20261201100500_realtime_publication.sql`、`20261201100200_private_pin_functions.sql` の PIN 関数部（55行目以降）、`20261205200000_practice_sessions.sql` の先頭55行、doc-index.md の先頭120行。
- 範囲読み・検索読み（全行ではない）: プロジェクトのファイル一覧、各マイグレーションの `create`・`grant`・`revoke` 行、vite.config.ts・package.json・deploy.yml（全体）、scripts/check-dist.mjs の先頭40行、scripts/lib/dist-check.mjs の規則行、src/tests の参照数の検索。
- 読んでいないもの: program-structure.md（約118KB）・gui-design.md（約116KB）・infra-interface-design.md・layered-architecture.md・object-design-*.md・function-spec-*.md・user-requirements.md・usecases/ 配下（変更要件の「関連する既存要件」とファイル一覧・doc-index の要約で代替）。
- 影響を受ける設計書（フェーズ2の差分設計の対象見込み）: user-requirements.md・system-requirements.md・gui-design.md・usecases/（新規UCを含む）・layered-architecture.md・ubiquitous-language.md・object-design-*.md（admin・viewer・shared-logic の各層）・function-spec-*.md（4種）・infra-interface-design.md・program-structure.md・program-design-index.md・dev-environment.md（開発者PINの試験用の値の扱い・試験手順）・development-plan.md・system-architecture.md・testing/manual-test-plan.md。

completeness_check: PASS
- アクター視点の影響（関連ユースケース・アクター）: 記載あり
- プログラム構成視点の影響（関連ファイル・依存関係・シグネチャ変更箇所）: 記載あり
- 起因元ドキュメントフォルダ（パス・コミットハッシュ・コミットメッセージ・検証結果）: 記載あり

## フェーズ2 Step6 影響範囲再精査（差分設計 QA APPROVED〔4回目〕後の更新版）

> 入力: delta-design.md（索引）、分割10件（team-auth・db-migration・practice-v2・presentation-admin・presentation-viewer・dev-page・drum-roll・existing-changes・tests・release）、delta 7本の索引・見出し・AC 対応表・RPC 表。src・tests・scripts・supabase・.github を検索（単語境界つきの識別子検索。Temp の s6-sym.mjs）。Phase 1 の表は上の各節に残し、本節は変更点と追加分だけを書く。

### Phase 1 からの変更点
| 項目 | Phase 1 | 差分設計後（確定） |
|---|---|---|
| マイグレーション | 11本目以降に複数本 | **1本 `20261210100000_team_mode.sql`**（節 A〜K。全体が1トランザクション。`begin;`〜`commit;`）。空でない `practice_sessions`・`private.admin_pin` の行数の前提検査と、移行前後の件数比較をファイル内に持つ |
| 運営 RPC | 17本のうち15本を `p_token` 化、`admin_verify_pin` はログインに置換、2本廃止 | 現行の運営系 RPC は17本（`admin_verify_pin`＋交流戦14本＋練習2本）。**確定**: `admin_verify_pin`→`team_login`（＋`team_logout`・`check_team_pin`）、**`admin_replace_roster`・`admin_replace_match_table`・`admin_rename_slot`・`admin_open_slot` の4本は削除**（フロントから呼ばれない旧 RPC。署名を作り直さない）、練習会の2本（`admin_upload_practice_session`・`admin_delete_practice_session`）も削除、残る `admin_*` 10本は第1引数を `p_pin`→`p_token` に、`admin_set_mode` を新規追加（`admin_*` は計11本）。W 番号は W1〜W29（W5・W7・W8・W9 は欠番。W19〜W29 が練習の書き込み11本） |
| 読み取り RPC | `get_snapshot` に `p_team_id` を追加。練習の読み取りを作り直す | `get_snapshot(p_team_id, p_event_id)`、`get_team(p_team_id)`（SECURITY DEFINER。`teams` を anon に直接 SELECT させない）、`get_practice_view`、運営用 `practice_get_state`。旧 `list_practice_sessions`・`get_practice_session`・`get_practice_records` は削除 |
| 開発者 | 開発者 PIN のハッシュ・検証関数 | `private.set_dev_pin_hash(p_hash text)`（bcrypt `$2a$` のハッシュだけを受ける。平文を受ける関数は作らない）、`dev_*`（D1〜D6）。ログイン失敗の応答は残り回数を含めない |
| 練習のデータ | 新テーブルの形は設計で決める | 行単位の `practice_members`・`practice_settings`・`practice_rounds`・`practice_matches`（`team_id` を `teams(id) on delete cascade`）。クライアントに `PracticeRetention` は作らない（1万試合の保持はサーバーだけ） |
| 運営の認可 | トークン方式 | `team_login` が発行、DB は SHA-256 のハッシュだけ。`AdminSession`・`AuthorizedCommandExecutor`・`AdminCommandGateway`・`AdminTokenStore` の4点に集約。`AdminLogin`・`AdminToken` は `application/admin/ports/admin-login.ts` |
| 公開側の更新 | Realtime またはポーリング | `app_state` の版数の Realtime 通知＋15秒ポーリング（失敗時の上限30秒） |
| CI | 変更小 | `db-test` ジョブを追加（`supabase start`→`db reset`→pgtap 拡張→pgTAP→統合試験→移行リハーサル）。`deploy.yml` に `workflow_dispatch` を追加し、`deploy` は `db-test` の成功を待つ。本番の資格情報は CI に渡さない |
| 新規スクリプト | — | `print-set-dev-pin-sql.mjs`（`--operator` で運営 PIN 用）、`check-secret-leak.mjs`（CI 対象外）、`rehearse-migration.mjs`。環境変数名は `DEV_PIN_VALUE`・`ADMIN_PIN_VALUE` |
| `check:dist` | エントリ追加・禁止語追加 | 3エントリ分離（閲覧・運営・開発者）、`*.map` なし・`build.sourcemap` 無効、閲覧が許可する RPC 名（`get_team`・`get_practice_view`・`get_snapshot`）以外の `practice_*`・`dev_*`・`admin_*`・`team_*` を禁止する照合試験 |

### シグネチャ変更の全件追跡（src・tests・scripts・supabase・.github を検索）
件数は「そのファイル内に識別子がある」ファイル数（単語境界つき）。Phase 1 の数え方（部分一致）とは異なる箇所がある。

| 変更するシンボル | 変更内容 | src | tests | scripts／supabase／.github | 呼び出し元（主なファイル） | Phase 1 に無かった追加 |
|---|---|---|---|---|---|---|
| `AdminCommandGateway` | 第1引数 `pin`→`token`、`verifyPin`・`renameSlot` 削除、`login`・`logout`・`setMode` 追加 | 12 | 1 | 0 | admin-session.ts・event-admin-service.ts・match-table-edit-service.ts・match-table-import-service.ts・round-switch-service.ts・undo/restore-*（4）・practice-upload-gateway.ts・supabase-admin-command-gateway.ts | tests の呼び出しは `tests/infrastructure/admin/supabase-admin-command-gateway.*.test.ts` に集中（ほかは `tests/support` の偽物・統合試験の準備経由） |
| `AdminPinStore`→`AdminTokenStore` | 保持物が PIN→トークン、sessionStorage→localStorage | 3 | 0 | 0 | admin-session.ts・session-storage-admin-pin-store.ts・admin-pin-store.ts | `main.ts` 側の組み立ては識別子の直接参照が無い（admin/main.ts は `AdminSession` 経由）。実装時に再確認 |
| `AuthorizedCommandExecutor` | PIN→トークン、失効時の後始末 | 12 | 7 | 0 | admin の全サービス・undo 4種・practice-remote-service.ts（廃止） | — |
| `AdminSession`（`verifyPin`→`login(teamId, pin)`・`requirePin`→トークン） | 公開メソッドの置換 | 7 | 8 | 0 | handler・main・render-login 周辺 | `tests/application/admin/authorized-command-executor.integration.test.ts` ほか |
| `EventRepository` | 先頭に `TeamId` | 8 | 0（偽物は tests/support 経由） | 0 | admin-workspace.ts・admin-workspace-fetch.ts・event-admin-service.ts・match-table-import-service.ts・viewer-sync-service.ts・supabase-event-repository.ts | **`src/domain/ports/practice-session-repository.ts`** が `EventRepository` を参照（廃止対象に付随） |
| `MatchTableRepository` | `findByEventId(team, eventId)` | 2 | 0 | 0 | match-table-repository.ts・supabase-match-table-repository.ts | — |
| `EventChangeNotifier` | `start(team, listener)` | 4 | 0 | 0 | admin-workspace.ts・viewer-sync-service.ts・supabase 実装 | — |
| `ParticipantNameStore`／`LocalStorageNameStore` | `teamId` 付き | 2 | 6 | 0 | local-storage-name-store.ts・participant-selection 周辺 | — |
| RPC `get_snapshot` | `p_team_id` 追加 | 5 | 4 | scripts 1・supabase 8 | read-query.ts・snapshot-mapper.ts・supabase-error-translator.ts・supabase-event-repository.ts・supabase-match-table-repository.ts | **`tests/infrastructure/supabase/supabase-client-factory.integration.test.ts`**・**`scripts/smoke-prod-rpc.mjs`**・pgTAP 03・07・08 |
| RPC `p_pin`（引数名） | `p_token`／開発者は `p_pin` | 2 | 4 | scripts 1・supabase 5 | supabase-admin-command-gateway.ts・supabase-practice-upload-gateway.ts（廃止） | **`tests/support/integration-seeder.ts`**・`tests/infrastructure/admin/admin-rpc-payload-serializer.test.ts`・`admin-rpc-result-mapper.test.ts`・`scripts/smoke-prod-rpc.mjs` |
| `verifyPin`／`admin_verify_pin` | 削除（`team_login`） | 3 | 6 | supabase 3 | admin-session.ts・admin-command-gateway.ts・supabase-admin-command-gateway.ts | **`tests/scripts/check-dist.test.ts`・`dist-check.test.ts`**（禁止／許可名の一覧に旧名がある）・pgTAP 04・09 |
| `renameSlot`／`admin_rename_slot`（ゲートウェイ・RPC のみ削除） | ゲートウェイのメソッドと RPC W8 を削除 | 7 | 11 | supabase 5 | supabase-admin-command-gateway.ts・admin-command-gateway.ts | presentation の `handler-actions.ts`・`handler-dispatch.ts`・`handler-rename.ts` と `MatchTableEditService.renameSlot` は**ドメインの `MatchTable.renameSlot`**（ゲートウェイは呼ばない）なので**変更なし**。tests 11 のうちゲートウェイを触るのは `supabase-admin-command-gateway.*.test.ts`・`restore-*-operation.integration.test.ts` |
| `PracticeSessionRepository`・`PracticeSessionStore`・`PracticeUploadGateway`・`PracticeRemoteService` | 廃止 | 4／3／3／3 | 1／1／1／3 | 0 | practice-viewer-service.ts・practice-workspace.ts・practice-remote-service.ts・各 main.ts | — |
| `PracticeSession`（ほか Id・Name・Summary・Json） | 廃止・再設計 | 23（Id 18・Summary 16・Name 8） | 17（Id 21・Name 5・Summary 2） | 0 | domain/practice・application/admin/practice・presentation/admin（render-practice*・handler-practice*） | — |
| `practice_sessions`・旧読み取り RPC | テーブルと RPC の削除 | 1 | 1 | supabase 3 | supabase-practice-session-repository.ts | pgTAP 01（権限）・09（旧 practice RPC の試験。削除または置換） |
| localStorage／sessionStorage のキー | 旧キー（`pickle.practice.*`）を起動時に削除、`pickle.admin.*` を置換、`pickle.admin.lastTeamId.v1` 新設 | src 6／2（pickle.practice 1・pickle.admin 2） | 10／13 | 0 | local-storage-practice-session-store.ts・practice-store-index.ts・session-storage-admin-pin-store.ts | tests の sessionStorage 13 ファイル（PIN 保持の前提の試験）が更新対象 |
| 練習の書き込み先 | 新 `practice_*` 11本＋`get_practice_view`＋`practice_get_state` | — | — | — | 新規 | `scripts/run-db-tests.mjs`（pgTAP の一覧は `db-test` で確定）・`scripts/verify-db-concurrency.mjs`（`admin_*` の PIN 引数を呼ぶ。**Phase 1 の表にはあるが、トークン発行手順の追加が必要**） |

追加で見つかった呼び出し元・波及先（Phase 1 の依存関係表に無かったもの）:
1. `src/domain/ports/practice-session-repository.ts` が `EventRepository` を参照している（廃止のポートに付随して消える）。
2. `tests/support/integration-seeder.ts`（`p_pin` を直接呼ぶ。トークン方式の準備に作り直し）、`tests/scripts/smoke-prod-rpc.test.ts`（`scripts/smoke-prod-rpc.mjs` の環境変数名の変更に追従）。
3. `tests/scripts/check-dist.test.ts`・`dist-check.test.ts` の旧 RPC 名（`admin_verify_pin` ほか）の一覧。
4. `tests/infrastructure/supabase/supabase-client-factory.integration.test.ts`（`get_snapshot` の呼び出し）。
5. `scripts/verify-db-concurrency.mjs`・`scripts/run-db-tests.mjs`。
6. pgTAP 01〜09 の全9本（01 は権限一覧、02 は PIN ロック、04・06・08 は旧署名の呼び出し、09 は `practice_sessions`）。
7. `.github/workflows/deploy.yml`（`workflow_dispatch`・`db-test`）。
8. 参照数の数え方: Phase 1 は部分一致、本節は単語境界つき。数字の差（例: `AdminCommandGateway` の tests 4→1）は数え方の違いで、波及先の欠落ではない。ゲートウェイを偽物で受ける試験は `tests/support` 経由のため、識別子の直接参照が少ない。

### 既存要件・システム要件との矛盾確認
- user-requirements.md（既存要件）: 矛盾なし。差分設計は change-requirements.md の AC-001〜AC-144 に全件対応しており（delta-design.md の対応表）、既存要件の置換（練習会の廃止・端末保存の廃止・PIN の送信方式）は、`delta-user-requirements.md` が before→after で明示している（UR-014・021・023・025・044〜051 の変更、UR-004・018・030・031 は注記）。
- system-requirements.md（非機能要件）: 影響あり（矛盾ではなく更新）。可用性（切替で旧フロントが一時停止。配信完了＋最大約10分）、セキュリティ（トークン・開発者 PIN・失敗ロック。匿名による失敗ロックの誘発は仕様として受容、存在しないチームへの `team_login` の bcrypt による CPU 消費は受容）、保守性（`db-test` による DB 試験の自動化。追補2の「pgTAP は CI で実行しない」を更新）。`delta-system-requirements.md` に反映済み。
- 矛盾は検出されなかったため、ユーザーへの確認事項はなし。

### テスト対象機能
#### 新規テスト（直接変更・追加する機能。18件）
| # | 機能 | 主な試験 |
|---|---|---|
| N1 | チームの値オブジェクト（`TeamId`・`TeamDisplayName`・`ReservedTeamIds`） | 単体。予約語の DB（CHECK）とクライアントの集合一致 |
| N2 | ログイン・トークン（`team_login`・`team_logout`・`check_team_pin`・失効・チーム別失敗ロック） | pgTAP・統合・単体 |
| N3 | `AdminSession`・`AuthorizedCommandExecutor`・`AdminTokenStore`・`LegacyStorageCleaner`・別チームログイン時の破棄 | 単体・ブラウザ |
| N4 | `get_team`・公開ページのチーム決定（`TeamResolver`・`TeamStore`・エラー／未公開画面） | pgTAP・単体・ブラウザ |
| N5 | 開発者 RPC `dev_*`（D1〜D6）・`DevSession`・開発者ページ（`dev/index.html`） | pgTAP 12・単体・ブラウザ・`check:dist` |
| N6 | `admin_set_mode`・モード選択・前回モード | pgTAP・単体・ブラウザ |
| N7 | 練習ドメイン v2（`PracticeRecord`・参加／不参加・結果なし／あり・日ごとのラウンド番号・`PracticeChangeFactory`） | 単体 |
| N8 | `practice_*` 11本＋`get_practice_view`＋`practice_get_state`（冪等・`applied:false`・入力検証・ロック順序） | pgTAP 13・統合 |
| N9 | 未送信キュー（`PracticeSyncService`・`PracticeQueueStore`・畳み込み規則・送信中の項目・Rejected・再送） | 単体 |
| N10 | ドラムロール（`DrumRollModel`・`DrumRoll`。0〜30・ホイール・ドラッグ・支援技術） | 単体・ブラウザ |
| N11 | パドルのアイコン（10回タップ・5秒。`PaddleTapCounter`） | 単体・ブラウザ |
| N12 | 公開の練習（「今日の試合」・通算成績・不参加の表示・15秒ポーリング） | 単体・ブラウザ |
| N13 | 切替マイグレーション（前提検査・件数一致・ハッシュ移送・`mode='match'`）と `rehearse-migration.mjs` | pgTAP 10・リハーサル（`db-test`） |
| N14 | CI（`db-test`・`workflow_dispatch`）・`check:dist`（3エントリ・`*.map`・RPC 名の照合）・`check-secret-leak.mjs` | `tests/scripts`・CI |
| N15 | 旧 localStorage キーの起動時削除（AC-134） | 単体・ブラウザ |
| N16 | チーム別の共有 URL・QR（`ShareLinkBuilder`・`render-share.ts`） | 単体 |
| N17 | 名簿の改名の伝播・削除のスナップショット（`practice_upsert_member`） | pgTAP 13 |
| N18 | チーム越えの拒否（全 `admin_*`・`practice_*` をループで検証） | pgTAP |

#### リグレッションテスト（影響を受ける既存機能。15件）
| # | 機能 | 理由・方針 |
|---|---|---|
| R1 | 交流戦の運営操作（イベント作成・現在のイベント・設定・ラウンド切替・取込・休み・改名と復元） | 認可がトークンになるだけで、手順・結果は維持（AC-100）。既存の試験を第1引数の変更に追従 |
| R2 | Undo 4種（`restore-*-operation`） | `AdminCommandGateway` のシグネチャ変更の波及 |
| R3 | `get_snapshot` と閲覧の交流戦表示 | `p_team_id` 追加。`tests/fixtures/get-snapshot.json`・`snapshot-mapper` の確認 |
| R4 | Realtime 購読（`EventChangeNotifier`・`ViewerSyncService`） | チーム別購読・`app_state` の主キー変更 |
| R5 | ペア決め（`PairingPlanner`・評価・探索・乱数。AC-118） | 入力の差し替え（`PairingContextBuilder`）のみ。アルゴリズムは維持 |
| R6 | 名簿 CSV 取込・性別の入力 | 不参加から追加・ボタン入力への変更 |
| R7 | 運営・閲覧の全画面のテーマ・コントラスト（`all-screens-theme.browser.test.ts`・`contrast.test.ts`） | 新画面の配色（AC-099） |
| R8 | `check:dist`（既存規則）と禁止語の検査 | 3エントリへの拡張、禁止語の追加 |
| R9 | `smoke-prod-rpc.mjs`・`tests/scripts/smoke-prod-rpc.test.ts` | 旧 RPC 名・環境変数名・チーム指定への追従 |
| R10 | `verify-db-concurrency.mjs`・`run-db-tests.mjs` | 署名変更・pgTAP 一覧の変更 |
| R11 | pgTAP 01〜09 | 全 `admin_*` の署名変更。旧 `practice_sessions` の試験は削除または置換 |
| R12 | 選んだ名前の保存（`LocalStorageNameStore`・`ParticipantSelection`） | チームごとの管理（AC-127） |
| R13 | JST の日付の扱い（`practice-date.ts`・`PlayDate`） | 「今日」の区切り（AC-131）・`play_date` の許容範囲（今日から7日前まで・未来は1日まで） |
| R14 | 交流戦のドメイン（`Event`・`MatchTable`・`RenamePlan`・名前・日程・クエリ） | 変更なしの確認（チームはリポジトリの外側） |
| R15 | 公開ページの交流戦の画面（`render-home` ほか）と URL・ルーティング | タブ廃止・チーム決定による変化。表示内容は維持（AC-102） |

テスト対象機能の合計: 新規 18 件・リグレッション 15 件（計 33 件）。

### 説明対象アクター
- 運営者: ログイン（チームID＋PIN、以降は PIN 入力なし）、モード選択、練習の操作の全面変更（トグル・性別ボタン・ドラムロール・対戦設定・自動保存）。説明が必要。
- 参加者（閲覧者）: チームごとの URL・QR、タブの廃止、練習は「今日の試合」と通算成績、パドルのアイコン。説明が必要。
- 開発者（新規）: 開発者ページ（パドルのアイコン10回タップ）、チームの作成・管理、強い PIN（12文字以上のランダム）の推奨。説明が必要。
- 切替当日の関係者: 切替後は端末を更新する案内、停止時間の周知（`delta-design-release.md`）。

### 読んだ範囲と制約（R-7 に関する申告）
- 全行読んだもの: `change-impact-reviewer-prompt.md`、本ファイル（Phase 1 版）、`delta-design.md`（索引）、Temp の s5a・s5b・s5c の各指示。
- 範囲読み・検索読み: 分割10件と delta 7本は、本節の作成時点では見出し・RPC 表・該当行の検索（修正対象の MINOR の編集時に読んだ範囲を含む）で、全行は読んでいない。`user-requirements.md`・`system-requirements.md`・`doc-index.md` は本作業では開いておらず、矛盾確認は `delta-user-requirements.md`・`delta-system-requirements.md` の記述（Step1 で整合済み）と change-requirements.md の対応表に依存している。src の識別子検索は単語境界つき。`src/` と `tests/` の個別の実装本体は読んでいない。
- 時間制約（45分）による。
