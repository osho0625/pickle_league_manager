# インフラ層オブジェクト設計（閲覧固有）: viewer-page

> 本書は設計WFフェーズ8の内側処理3（object-designer-prompt.md, mode: phase8_infrastructure, 対象成果物: viewer-page）の手順をオーケストレータが代行して作成した。
> 配置先（確定はphase10）: `src/infrastructure/viewer/`。依存先: アプリケーション層のポート（object-design-viewer-page-application.md）、ドメイン層（`PlayerName`）。
> 準拠するプラットフォーム規定構成: Vite（TypeScript, vanilla-ts）。ブラウザ標準API（`localStorage`・`document.visibilitychange`）のみを使い、外部ライブラリは使わない。

## 設計方針

- 責務: アプリケーション層が定義したポートのブラウザ実装。ブラウザ保存領域・ブラウザイベントに直接触れるのはこの層だけ。
- 例外を外へ出さない（ポートの契約）。ブラウザの制限（プライベートモード・容量超過・保存無効）は戻り値（null/false）で表す。
- Supabase接続は共通インフラ層（object-design-shared-logic-infrastructure.md）が担当し、本層は関与しない。
- 設計時の考慮事項: (1)仕様拡張: 保存先の変更（IndexedDB等）や複数名の保持は `ParticipantNameStore` の実装追加で対応できる。(2)GoF: ポートに対するAdapterの位置づけ。パターン適用の余地は小さい（YAGNI）。

## クラス一覧

| クラス | 責務（1文） | 実装するポート | 依存（コンストラクタ引数） |
|---|---|---|---|
| `LocalStorageNameStore` | 選択名を `localStorage` に読み書きし、保存領域が使えないときは未選択として振る舞う | `ParticipantNameStore` | `storage: Storage \| null`（`window.localStorage` を `main` が渡す。取得時に例外が出る環境では `main` が null を渡す）、`logger: Logger` |
| `BrowserVisibilityNotifier` | ページが非表示から表示に戻ったことを通知する | `VisibilityNotifier` | `target: Document`（`document` を `main` が渡す）、`logger: Logger` |

## `LocalStorageNameStore`

- 役割: UR-004（選択名は端末内のみ、サーバーへ書かない）の実装。
- 設定値: キー名 `pickle.viewer.selectedName.v1`（版数付き。形式変更時に旧値を無視できる）。
- パブリックメソッド:

| メソッド | 引数 | 戻り値 | 処理概要 | 副作用 | 例外 |
|---|---|---|---|---|---|
| `load` | `()` | `PlayerName \| null` | `storage` が null ならnull。`getItem(key)` の値を `PlayerName.parse` で検証し、不正（空・長すぎ・禁止文字）ならnull。取得で例外（`SecurityError` 等）が出たらnull | なし（読み取り） | なし（内部で捕捉。WARNINGログ） |
| `save` | `(name: PlayerName)` | `boolean` | `setItem(key, name.value)`。成功でtrue。`storage` がnull・`QuotaExceededError`・`SecurityError` はfalse | `localStorage` 書き込み | なし（捕捉してfalse。WARNINGログ） |

- 個人名の取り扱い: 保存値は参加者自身が選んだ表示名のみ。ログには名前を出さない（WARNINGログは理由の種別のみ）。
- テスト観点: 実ブラウザ（ヘッドレスブラウザ）で、保存→再読込→復元、保存値が不正な文字列のときnull、`storage=null`（保存無効環境）でfalse/nullを検証する。`Storage` は実ブラウザの実体を使う（ダミー不使用）。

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
| 設定値・定数 | `pickle.viewer.selectedName.v1`（localStorageキー） |
| 技術調査結果 | 該当なし（標準APIのみ。iOS Safari の「サイト越えトラッキング防止」で7日間操作が無いとlocalStorageが消える場合がある点は一般知識のため未確認。消えた場合は未選択に戻るだけで業務影響は小さい。実機確認は実装WFで任意） |
| 参考ドキュメント | MDN: Web Storage API（https://developer.mozilla.org/docs/Web/API/Web_Storage_API ）、Page Visibility API（https://developer.mozilla.org/docs/Web/API/Page_Visibility_API ）。この環境での再確認は実施していない（未確認） |

## 依存関係とレイヤー規則

- 依存先: アプリケーション層のポート定義、ドメイン層（`PlayerName`）、共通関数（`Logger`）。
- 依存元: 閲覧ページの `main` のみ（具象クラスを組み立てる）。
- 禁止: アプリケーション層・プレゼンテーション層の具象への依存、admin-page 側コード・SheetJS・qrcodeへの依存。

## 品質基準チェック

| 基準 | 結果 |
|---|---|
| S | 保存と画面復帰通知を別クラスに分離 |
| O | 保存先・通知源の追加は実装クラスの追加で対応 |
| L | 契約（例外を出さずnull/falseで表す）を厳守 |
| I | ポートは最小（1〜2メソッド） |
| D | ポートに実装を提供する側。具象は `main` で注入 |
| テスタビリティ | ブラウザ標準APIの実体（実ブラウザ）で試験。判断（検証）は `PlayerName.parse` に委譲され、保存の接続処理と分離 |
