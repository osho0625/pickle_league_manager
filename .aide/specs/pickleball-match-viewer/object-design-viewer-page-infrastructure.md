# インフラ層オブジェクト設計（閲覧固有）: viewer-page

> 本書は設計WFフェーズ8の内側処理3（object-designer-prompt.md, mode: phase8_infrastructure, 対象成果物: viewer-page）の手順をオーケストレータが代行して作成した。
> 配置先（確定はphase10）: `src/infrastructure/viewer/`（チーム対応で `src/infrastructure/supabase/` の `SupabaseTeamReader`・`SupabasePracticeViewReader` も閲覧が使う。変更WF 202612071524-team-mode-redesign で反映）。依存先: アプリケーション層のポート（object-design-viewer-page-application.md）、ドメイン層（`PlayerName`・`TeamId`）。
> 準拠するプラットフォーム規定構成: Vite（TypeScript, vanilla-ts）。ブラウザ標準API（`localStorage`・`document.visibilitychange`）のみを使い、外部ライブラリは使わない。

## 設計方針

- 責務: アプリケーション層が定義したポートのブラウザ実装。ブラウザ保存領域・ブラウザイベントに直接触れるのはこの層だけ。
- 例外を外へ出さない（ポートの契約）。ブラウザの制限（プライベートモード・容量超過・保存無効）は戻り値（null/false）で表す。
- Supabase接続は共通インフラ層（object-design-shared-logic-infrastructure.md）が担当し、本層は関与しない。チームの範囲のデータ読み取り（`get_team`・`get_snapshot`・`get_practice_view`）も共通インフラ層（`SupabaseTeamReader`・`SupabaseEventRepository`・`SupabasePracticeViewReader`）が行い、本層は端末内保存・旧キー削除・画面復帰通知だけを持つ。
- 設計時の考慮事項: (1)仕様拡張: 保存先の変更（IndexedDB等）や複数名の保持は `ParticipantNameStore` の実装追加で対応できる。(2)GoF: ポートに対するAdapterの位置づけ。パターン適用の余地は小さい（YAGNI）。

## クラス一覧

| クラス | 責務（1文） | 実装するポート | 依存（コンストラクタ引数） |
|---|---|---|---|
| `LocalStorageNameStore` | 選択名を `{teamId, name}` として `localStorage` に読み書きし、保存領域が使えないとき・保存されたチームが違うときは未選択として振る舞う | `ParticipantNameStore` | `storage: Storage \| null`（`window.localStorage` を `main` が渡す。取得時に例外が出る環境では `main` が null を渡す）、`logger: Logger` |
| `LocalStorageTeamStore` | 公開ページが覚えているチームIDを `localStorage` に読み書きする（`src/infrastructure/viewer/local-storage-team-store.ts`） | `TeamStore` | `storage: Storage \| null`、`logger: Logger` |
| `LegacyStorageCleaner`（閲覧版。`src/infrastructure/viewer/legacy-storage-cleaner.ts`） | 起動時に旧キー `pickle.viewer.selectedName.v1` を削除する（運営版とは別ファイル。閲覧バンドルに運営のコードを入れない） | なし（`main` が起動時に1回呼ぶ） | `storage: Storage \| null`、`logger: Logger` |
| `BrowserVisibilityNotifier` | ページが非表示から表示に戻ったことを通知する | `VisibilityNotifier` | `target: Document`（`document` を `main` が渡す）、`logger: Logger` |

## `LocalStorageNameStore`

- 役割: UR-004（選択名は端末内のみ、サーバーへ書かない）の実装。
- 設定値: キー名 `pickle.viewer.selectedName.v2`（版数付き。値は `{teamId, name}` の JSON。形式変更時に旧値を無視できる）。旧キー `v1`（名前だけ）は `LegacyStorageCleaner`（閲覧版）が起動時に削除する。
- パブリックメソッド:

| メソッド | 引数 | 戻り値 | 処理概要 | 副作用 | 例外 |
|---|---|---|---|---|---|
| `load` | `(teamId: TeamId)` | `PlayerName \| null` | `storage` が null ならnull。`getItem(key)` の JSON を読み、保存された `teamId` が引数と違えばnull（別チームの名前を返さない。AC-127）。名前は `PlayerName.parse` で検証し、不正（空・長すぎ・禁止文字）・JSON が壊れているときはnull。取得で例外（`SecurityError` 等）が出たらnull | なし（読み取り） | なし（内部で捕捉。WARNINGログ） |
| `save` | `(teamId: TeamId, name: PlayerName)` | `boolean` | `setItem(key, JSON({teamId, name}))`。成功でtrue。`storage` がnull・`QuotaExceededError`・`SecurityError` はfalse | `localStorage` 書き込み | なし（捕捉してfalse。WARNINGログ） |
| `clear` | `()` | `void` | `removeItem(key)`。保存領域が使えなくても何もしない（チームが変わったとき・練習の名簿にいない名前を外すときの消去用） | `localStorage` 削除 | なし（捕捉。WARNINGログ） |

- 個人名の取り扱い: 保存値は参加者自身が選んだ表示名のみ。ログには名前を出さない（WARNINGログは理由の種別のみ）。
- テスト観点: 実ブラウザ（ヘッドレスブラウザ）で、保存→再読込→復元、保存値が不正な文字列のときnull、`storage=null`（保存無効環境）でfalse/nullを検証する。`Storage` は実ブラウザの実体を使う（ダミー不使用）。

## `LocalStorageTeamStore`

- 役割: 公開ページを開いたとき、URL に `?team=` が無くても前回のチームを開けるようにする（AC-016・AC-018）。チームの存在確認と削除済みの記憶の消去は `TeamResolver`（アプリケーション層）が行う。
- 設定値: キー名 `pickle.viewer.team.v1`。値はチームIDの文字列。
- パブリックメソッド（`TeamStore`）: `load(): TeamId \| null`（`TeamId.tryCreate` を通らない値は破棄してnull）、`save(id: TeamId): boolean`、`clear(): void`。例外を送出しない。保存領域が使えないときは未保存として振る舞う（WARNINGログ）。
- テスト観点: 実ブラウザで保存→再読込→復元、不正な文字列（大文字・記号・長すぎる値）はnullで破棄、`storage=null`。

## `LegacyStorageCleaner`（閲覧版）

- 役割: チーム対応前の端末内データを読まずに消す（AC-134）。旧キー `pickle.viewer.selectedName.v1` を `removeItem` する。`main` が `TeamResolver.resolve` より前に1回呼ぶ（D-T06）。
- `clean(): void`: 例外を送出しない（保存領域が使えなくても何もしない。WARNINGログ）。運営版（`src/infrastructure/admin/legacy-storage-cleaner.ts`）は別ファイルで、練習の旧キー（`pickle.practice.` 接頭辞）と sessionStorage の旧PINを消す。

## `BrowserVisibilityNotifier`

- 役割: スマホで画面を閉じて戻った・タブを切り替えて戻った際の即時再取得の契機（UR-006・UC-008）。
- パブリックメソッド:

| メソッド | 引数 | 戻り値 | 処理概要 | 副作用 | 例外 |
|---|---|---|---|---|---|
| `start` | `(onVisible: () => void)` | `Unsubscribe` | `document` の `visibilitychange` を購読し、`document.visibilityState === 'visible'` になったときに `onVisible` を呼ぶ。`onVisible` の例外は捕捉してERRORログ（他の購読者に影響させない）。戻り値の関数でリスナーを解除（二重解除は無害） | イベントリスナー登録 | なし |

- テスト観点: 実ブラウザで可視状態を切り替えて呼び出し回数を検証する（ブラウザの自動操作で `visibilitychange` を発生させる）。

## 技術的実装情報

| カテゴリ | 内容 |
|---|---|
| 外部ライブラリ | なし（ブラウザ標準API: Web Storage、Page Visibility） |
| エラーハンドリング方針 | 想定内の失敗（保存不可・容量超過）はfalse/nullで表現し、WARNINGログのみ。呼び出し元の処理を止めない |
| 設定値・定数 | `pickle.viewer.selectedName.v2`（選択名。`{teamId, name}`）、`pickle.viewer.team.v1`（覚えているチームID）、削除対象の旧キー `pickle.viewer.selectedName.v1`（localStorageキー） |
| 技術調査結果 | 該当なし（標準APIのみ。iOS Safari の「サイト越えトラッキング防止」で7日間操作が無いとlocalStorageが消える場合がある点は一般知識のため未確認。消えた場合は未選択に戻るだけで業務影響は小さい。実機確認は実装WFで任意） |
| 参考ドキュメント | MDN: Web Storage API（https://developer.mozilla.org/docs/Web/API/Web_Storage_API ）、Page Visibility API（https://developer.mozilla.org/docs/Web/API/Page_Visibility_API ）。この環境での再確認は実施していない（未確認） |

## 依存関係とレイヤー規則

- 依存先: アプリケーション層のポート定義、ドメイン層（`PlayerName`・`TeamId`）、共通関数（`Logger`）。
- 依存元: 閲覧ページの `main` のみ（具象クラスを組み立てる）。
- 禁止: アプリケーション層・プレゼンテーション層の具象への依存、admin-page 側コード・SheetJS・qrcodeへの依存。

## 品質基準チェック

| 基準 | 結果 |
|---|---|
| S | 選択名の保存・チームの記憶・旧キーの削除・画面復帰通知を別クラスに分離 |
| O | 保存先・通知源の追加は実装クラスの追加で対応 |
| L | 契約（例外を出さずnull/falseで表す）を厳守 |
| I | ポートは最小（1〜2メソッド） |
| D | ポートに実装を提供する側。具象は `main` で注入 |
| テスタビリティ | ブラウザ標準APIの実体（実ブラウザ）で試験。判断（検証）は `PlayerName.parse` に委譲され、保存の接続処理と分離 |
