# 差分設計: 運営ヘッダーのパドルのアイコン（部品の複製・ヘッダーの寸法）

> メインファイル: [delta-design.md](./delta-design.md) の「新規追加の設計」「修正対象の差分設計」より分割。対応する要求: REQ-C-005（AC-032〜AC-039）。公開ページのパドル（`presentation/viewer/` の `paddle-icon.ts`・`paddle-tap-counter.ts`・`paddle-icon.svg`）は変更しない（AC-038）。

## 設計判断

| ID | 決めた内容 | 理由・代わりの案 |
|---|---|---|
| DD-PD-1 | 運営ページ側（`presentation/admin/`）に同じ部品を**複製**する: `paddle-icon.svg`（同一内容）・`paddle-tap-counter.ts`（同じ振る舞い）・`paddle-icon.ts`（`renderPaddleIcon`・`bindPaddle`） | 公開ページの部品は運営ページから import できない（ESLint の禁止と `program-structure.md` 5.3: 3ページは互いに import しない）。開発者ページの `render-qr-code.ts` が公開側と同名の重複を持つ前例（5.2）がある。共通フォルダを新設すると import 規則・バンドル分離の検査・公開ページの試験にも手が入り、公開済みの画面を触るリスクが増える（approach.md 6）。代わりの案: 共通フォルダ（却下。3つ以上のページで要るようになったら再検討） |
| DD-PD-2 | **同一性の担保**: 公開側と運営側のパドルが同じ絵・同じ振る舞いであることを試験で固定する。SVG は、2つのファイルの内容が一致することを（ファイル読み込みで）検査する。タップの数え方は、同じ入力の表（1〜9回目は false・10回目で true・5秒を過ぎたら数え直し・成功後は数え直し）を両方の部品に与えて同じ結果になることを検査する（試験は `tests/` に置く。確認済みの事実: `eslint.config.js` の `no-restricted-imports` は `files` が `src/**` の指定だけで、`tests/` には適用されない。したがって試験が公開側と運営側の両方を import してよい。`src/presentation/admin/**` から公開側 `presentation/viewer/` への import が禁止であることも、同じ設定で確認した） | 複製の弱点（片方だけが変わる）を、機械的に検出する |
| DD-PD-3 | **移動先の URL は引数で受ける**（`bindPaddle(root, { devUrl })`。必須）。公開側の既定値（`import.meta.env.BASE_URL`）は持たない。`main.ts` が `${import.meta.env.BASE_URL}dev/` を組み立てて渡す | 「環境変数を読むのは `main.ts` だけ」の既存規則（`program-structure.md` 7.2）に合わせる。引数で受ければ、試験で任意の URL・遷移関数を渡せる |
| DD-PD-4 | 押下の処理は、`bindPaddle` が `#app`（`root`）でクリックを委譲して受ける（運営の画面は `replaceChildren` で作り直されるため、要素に直接つけない）。運営の `data-action` の振り分け（`handler-dispatch.ts`）は `paddle-tap` を知らない（未知の `data-action` は無視される既存の規約）。**運営の `bindAdminHandlers` には手を入れない** | 既存のハンドラの責務を増やさない。1〜9回目は何も起きない（AC-034: 色・枠・通知・移動・保存なし）。10回目で `navigate(devUrl)` だけ |
| DD-PD-5 | 運営のログイン状態（鍵）は、開発者ページへ移るときに消さない・変えない（I-11）。ただの画面遷移（`window.location.assign`） | 公開ページ側の移動と同じ扱い。開発者ページでは別に開発者 PIN を求められる（AC-037） |
| DD-PD-6 | パドルは、ログイン後のヘッダー（練習・交流戦の両方）の**先頭**に置く。ログイン画面（ヘッダーなし）には置かない（I-10・AC-038） | 質問23。モード未確定の画面（ヘッダーあり）にも出る（ヘッダーは同じ部品） |
| DD-PD-7 | **ヘッダーの寸法（幅 320px）を設計で確定する**（下の表）。幅 360px 以下では、ヘッダーの左右の余白を 4px・8px に、部品の間隔を 4px に、切替ボタンの左右の余白を 8px に詰める。幅 361px 以上は現在の値（余白 12px・間隔 8px・切替の余白 10px）のまま | C-4: パドル48pxが増えると、320px でチーム名に使える幅が約85pxから約29pxに減る。詰めると約61px（全角3〜4文字＋「…」）。「KPC」などの短い名前は全文が見える。長い名前は末尾を「…」で省略し、全文を `title`・`aria-label` に持たせる（UR-056。AC-036） |

### 幅 320px のヘッダーの寸法（計算。全角の文字幅は 1文字＝文字サイズ 15px とする）

| 項目 | 現在（3部品） | 変更後・幅 361px 以上（4部品） | 変更後・幅 360px 以下（4部品） |
|---|---|---|---|
| ヘッダーの左右の余白（幅 320px の内側 = 320−余白） | 12 + 12（内側296） | 12 + 12（内側296） | 4 + 8（内側308） |
| 部品の間隔（3か所） | 8×2（2か所） | 8×3 | 4×3 |
| パドル | — | 48（タップ領域 48×48） | 48 |
| 切替「練習」（選択中は「✓ 」が付く） | 20＋30＋4（枠）＝54（選択中は約74） | 同左 | 16＋30＋4＝50（選択中は約70） |
| 切替「交流戦」 | 20＋45＋4＝69 | 同左 | 16＋45＋4＝65 |
| 切替の2つの間隔 | 4 | 4 | 4 |
| ログアウト | 48 | 48 | 48 |
| 幅 320px でチーム名に残る幅 | 296−(74+4+69)−48−16＝約85（「練習」選択中） | 296−48−147−48−24＝約29 | 308−12−48−(70+4+65)−48＝約61 |
| 幅 360px | 約125 | 約69（詰めない場合） | 約101 |

- **高さ**: パドル・切替・ログアウトは高さ 48px、ヘッダーの上下の余白 6px＋6px、下の線 2px で約 62px。64px 以下（AC-036）。
- **タップ領域**: パドル 48×48、切替 各 48px 以上、ログアウト 48×48（AC-033・036）。
- **メディアクエリは viewport の幅で決まる**（列の幅ではない）。幅 360px 以下の寸法の試験は、`setViewport(幅)` で viewport も合わせてから測る（既存の `admin-layout.browser.test.ts` の `setViewport`・`columnWidth` と同じ方式）。`mountHeader(幅, …)` だけで列の幅を変えても、詰めた寸法は効かない。
- **試験は幾何的な不変条件で検査する**（前の変更WFのレビューで出た「CI のフォントで幅が縮む」への対応）: 部品が重ならない・ヘッダーの内側に収まる・各部品の幅と高さが 48px 以上・ヘッダーの高さ 64px 以下・ページの横スクロールがない・パドルが先頭（左端）でログアウトが右端。チーム名の幅は絶対値で厳密に比べず、**下限 40px**（計算値 61px に対して余裕 21px）だけを検査する。省略の検査（`text-overflow: ellipsis`・`white-space: nowrap`・長い名前で `scrollWidth > clientWidth`）には、文字幅の違う環境でも必ずあふれる長さの名前（60文字）を使う（既存の `LONG_TEAM_NAME`）。

## 1. 新規: `src/presentation/admin/paddle-tap-counter.ts`
- **after**: `export class PaddleTapCounter { tap(nowMs: number): boolean }`（公開側と同じ。最初のタップから5秒以内の10回目で true。5秒を過ぎたらそのタップを最初として数え直す。成功後は数え直す。定数 `REQUIRED_TAPS = 10`・`WINDOW_MS = 5000`）。公開側のコードを写し、コメントに「公開ページの `PaddleTapCounter` と同じ振る舞い（ページ間で import しないための複製）」と書く。

## 2. 新規: `src/presentation/admin/paddle-icon.svg`
- 公開側（`src/presentation/viewer/paddle-icon.svg`）と**同一内容**のファイルを置く（バイト単位で一致）。

## 3. 新規: `src/presentation/admin/paddle-icon.ts`
- **after**: `export const PADDLE_ACTION = 'paddle-tap'`、`export function renderPaddleIcon(): HTMLElement`（`<button class="paddle-icon" type="button" aria-label="ピックルボール" data-action="paddle-tap">` ＋ インラインの SVG。運営の `h`（`@/presentation/admin/dom`）を使う）、`export function bindPaddle(root: HTMLElement, options: { readonly devUrl: string; readonly navigate?: (url: string) => void; readonly nowMs?: () => number }): () => void`（登録を解除する関数を返す）。
- SVG は `import paddleSvg from '@/presentation/admin/paddle-icon.svg?raw'` で読み、`DOMParser` で要素にする（公開側と同じ方式。固定の同梱資産のため信頼できる）。

## 4. 既存変更: `src/presentation/admin/render-admin-app.ts` の `header(ctx)`
- **before**: 部品は `[team-name（空なら作らない）, renderModeToggle(mode), logout]` の3つ。コメント「チーム名・練習/交流戦の切替・ログアウトのアイコンの3部品だけを、この順に並べる（AC-043）」。
- **after**: `[renderPaddleIcon(), team-name（空なら作らない）, renderModeToggle(mode), logout]` の4部品。コメントを「パドル・チーム名・切替・ログアウトの4部品」に更新。
- **理由**: DD-PD-6。UR-056 の「3部品だけ」を「パドル（隠しの入口）＋3部品」に改める（要件の改訂。delta-user-requirements.md）。

## 5. 既存変更: `src/presentation/styles/admin.css`（ヘッダー・パドル）
- **after**:
  - `.admin-header .paddle-icon { flex: none; min-width: 48px; min-height: 48px; padding: 0; border: 0; background: transparent; color: var(--text); display: inline-flex; align-items: center; justify-content: center; cursor: default; -webkit-tap-highlight-color: transparent; }`、`.admin-header .paddle-icon:focus, .admin-header .paddle-icon:active { outline: none; }`、`.admin-header .paddle-icon svg { width: 28px; height: 28px; }`（公開側 `viewer.css` の `.common-header .paddle-icon` と同じ見た目。タップしても見た目が変わらない）。
  - `@media (max-width: 360px) { .admin-header { gap: 4px; padding-left: 4px; padding-right: 8px; } .mode-toggle { gap: 4px; } .mode-toggle-option { padding: 0 8px; } }`。
- **理由**: DD-PD-7。コントラスト（AC-039）: パドルの線は `var(--text)`（白背景で 4.5:1 以上。既存のトークン）。操作部品の境界は持たない（透明）が、視覚的な反応を設けない仕様（AC-034）のため、公開ページと同じ扱い。
- **同一ファイルの変更**はログインの選択欄（[delta-design-login-screen.md](./delta-design-login-screen.md) 6）と合わせて1つの親タスク（D-020）にまとめる。

## 6. 受入基準との対応
AC-032＝§4／AC-033＝§3・§5／AC-034＝DD-PD-4／AC-035＝§1（`PaddleTapCounter`）／AC-036＝DD-PD-7／AC-037＝DD-PD-5／AC-038＝DD-PD-6・DD-PD-1／AC-039＝§5。

