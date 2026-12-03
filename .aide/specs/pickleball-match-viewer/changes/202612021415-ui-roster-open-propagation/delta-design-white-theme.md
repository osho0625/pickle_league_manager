# 差分設計: 白テーマ（REQ-C-001）

> メインファイル: [delta-design.md](./delta-design.md) の「修正対象の差分設計」より分割
> 対象: `src/presentation/styles/base.css`・`viewer.css`・`admin.css`、`index.html`、`admin/index.html`。画面構成・文字サイズ・タップ領域・操作手順は変えない（AC-006）。配色の値・コントラスト比の計算値は approach.md「白テーマの具体色」のとおり（delta-gui-design.md 4.2 に同じ表がある）。本書は、CSS・HTML の変更点を before → after で示す。実装コードは書かない。

## 変更対象1: `base.css` の `:root`（配色変数）

### before
```
--bg: #0b0f14   --surface: #151b23   --line: #3a4552   --ctl: #8a97a8
--text: #fff    --sub: #c9d1da       --accent: #c6f432 --warn: #ffb020
--err: #ff7a7a  --ok: #4ade80        --info: #5cc8ff   --team1: #5cc8ff
--team2: #e599f7 --danger: #ff4d4d   --highlight: #3b4a00 --warn-surface: #4a3500
color-scheme: dark;
```
### after
| 変数 | 値 | 備考 |
|---|---|---|
| `--bg` | `#ffffff` | 変更 |
| `--surface` | `#f3f5f8` | 変更 |
| `--line` | `#78828f` | 変更（装飾から部品の境界へ。3:1 以上） |
| `--ctl` | `#5f6b7a` | 変更 |
| `--text` | `#111827` | 変更 |
| `--sub` | `#4b5563` | 変更 |
| `--accent` | `#1d4ed8` | 変更（旧 `#c6f432` は白背景で不足のため廃止） |
| `--warn` | `#8a4b00` | 変更 |
| `--err` | `#b91c1c` | 変更 |
| `--ok` | `#166534` | 変更 |
| `--info` | `#0369a1` | 変更 |
| `--team1` / `--team2` | `#0369a1` / `#7e22ce` | 変更（チーム名の文字色。イベント名の表示のみ） |
| `--danger` | `#b91c1c` | 変更（背景に使い、文字は白） |
| `--highlight` | `#ffe680` | 変更（自分の名前の背景。太字・下線を併用） |
| `--warn-surface` | `#fff1cc` | 変更 |
| `--accent-surface` | `#dce8ff` | **新規**（現在ラウンドの行の背景・選択状態の面） |
| `--err-surface` | `#fde2e2` | **新規**（エラー表示の面） |
| `--ok-surface` | `#dcf5e3` | **新規**（成功表示の面） |
| `--info-surface` | `#ddf1fb` | **新規**（情報表示の面。前日確認ガイド等） |
| `--skeleton` | `#e5e9ef` | **新規**（読み込み中の帯。装飾のためコントラストの基準対象外） |
| `color-scheme` | `dark` | `light` |

### 変更理由
白背景で、通常文字 4.5:1 以上・部品の境界 3:1 以上（AC-002〜004）を満たす値に置き換える（計算値は delta-gui-design.md 4.2）。`--*-surface` を足すのは、警告・エラー・成功・情報の背景色が暗い色から薄い色に変わり、文字との組み合わせ（`--err`/`--err-surface` 等）を計算で確かめるため。変数の追加は、配色が既に変数に集約されているため、他の CSS の構造を変えずに済む（OCP）。後方互換: CSS 変数の追加のみ。削除する変数はない。

## 変更対象2: 固定色（変数化されていない色）の置換
| ファイル・箇所 | before | after | 変更理由 |
|---|---|---|---|
| `base.css` 149行 `.skeleton` の背景 | `#222b36` | `var(--skeleton)`（新規変数 `#e5e9ef`。`--bg` と `--surface` の上で見える明るい灰） | 読み込み中の帯が白背景で見えること。装飾のため、コントラストの基準対象外（点滅も `prefers-reduced-motion` で止まる既存動作を維持） |
| `viewer.css` 268行・`admin.css` 488行 `.sheet::backdrop` | `rgb(0 0 0 / 70%)` | `rgb(17 24 39 / 55%)`（`--text` 色の半透明） | 白背景でも、ボトムシート・ダイアログの背後が暗くなり、シートが浮いて見える（形で示す既存の考え方）。暗い幕は文字ではないため基準対象外 |
| `admin.css` 446行 情報枠の背景 | `#0c2a3a` | `var(--info-surface)` | 前日確認ガイド等の情報枠。`--info` の文字との比 5.10:1 |
| `admin.css` 428〜429行 QR 周囲 | `border: 12px solid #fff`・`background: #fff` | 変更なし | QR は黒 `#000000` の地に白 `#ffffff`（21:1）。白背景でも余白（白）が QR の周囲にあり読み取れる（AC-007。実機のカメラで確認する） |
- 固定色の置換後、`base.css`・`viewer.css`・`admin.css` に `#` の16進色や `rgb(`・`rgba(` が残るのは、`:root` の変数定義・上の表の置換先・QR 周囲の `#fff` のみとする（検索で確認する）。

## 変更対象3: 状態・部品ごとの色の使い方（CSS の規則の変更）
| 部品 | before | after | 変更理由 |
|---|---|---|---|
| `.btn`（主ボタン） | 背景 `--accent`（黄緑）・文字 `--bg`（濃い色） | 背景 `--accent`（青）・文字は白（`--bg`＝白を使うため、規則のプロパティ値は変えずに結果が白文字になる）。6.70:1 | 白文字を使うため `--bg` が白である前提に依存する。意図を明示するため、文字色は `--bg` のままとし、コメントで「白背景では白文字になる」と書く（実装WF） |
| `.btn.secondary`（`base.css` 104行） | 透明背景・文字 `--text`（白）・枠 `--accent` | **`background: var(--bg)`（白）に確定**（`transparent` にしない。白背景の上でも、`--surface` のカード・ダイアログの上でも、ボタンの面が白で一定になる）・文字 `--accent`・枠 `--accent` 2px。`--accent`/`--bg` 6.70:1 | 文字色 `--text` のままだと枠と文字の色が離れて見えるため、青の文字に統一する（コントラストは両方とも合格）。背景を明示するのは、`--surface` 上の `transparent` だと文字の背景が `--surface`（6.14:1）に変わり、組み合わせが表の値と食い違うため |
| 危険操作ボタン（`.btn.danger` 等） | 背景 `--danger`（明るい赤）・黒文字 | 背景 `--danger`（`#b91c1c`）・白文字（6.47:1） | 白背景のため暗い赤に変え、文字は白 |
| `.banner`（警告バナー） | 背景 `--warn-surface`（暗い茶）・枠と文字 `--warn`。**記号なし**（「▲」は `render-app.ts` 32行の同期表示の文字列 `▲更新できません` だけに含まれ、`.banner` 一般には付いていない） | 背景 `--warn-surface`（`#fff1cc`）・枠と文字 `--warn`（`#8a4b00`）。6.06:1。**`.banner::before { content: '▲ ' }`**（CSS で付ける。文字列は変えない） | 色だけで示さない（形・記号を併用）ための記号を、「既存のルール」ではなく**この変更で新たに規則化**する（判断済み）。CSS の `::before` なので描画関数・試験の文字列は変わらない（`::before` の内容は `textContent` に含まれない） |
| `.err`・`.warn`・`.sub`・`.ok`・`.notice.*` | 文字色 `--err`・`--warn`・`--sub`・`--ok`。**記号なし**（`✓` は `render-picker.ts` 5行の `SELECTED_MARK`（名前の選択中）だけ。「✕」はどこにも無い） | 同じ変数（値が変わる）。**`.err`・`.notice.error` に `::before { content: '✕ ' }`、`.ok`・`.notice.ok` に `::before { content: '✓ ' }`** を CSS で付ける（文字列は変えない）。`.warn` は `▲`（`.banner` と同じ。`.warn` を使う要素があれば） | 色だけで示さないための規則化（判断済み）。画面の文字列・既存の試験の期待値（`textContent`）は変わらない |
| `.notice`（`admin.css` 83〜101行） | 背景なし（地は `--bg`）。`.notice.ok`＝枠・文字 `--ok`、`.notice.error`＝枠・文字 `--err`、`.notice.info`＝**枠は既定の `--info`（`.notice` の `border: 2px solid var(--info)`）・文字 `--info`** | `.notice.ok { background: var(--ok-surface) }`、`.notice.error { background: var(--err-surface) }`、`.notice.info { background: var(--info-surface) }`。文字と背景の組み合わせ: `--ok`/`--ok-surface` 6.18:1、`--err`/`--err-surface` 5.28:1、`--info`/`--info-surface` 5.10:1（すべて 4.5:1 以上。新変数 `--ok-surface`・`--err-surface`・`--info-surface` を使う唯一の部品。**使い道の無い変数を作らない**ための規則） | `--*-surface` を `:root` に追加しただけでは使われないため、使う側の規則をここで定める |
| 主色の面に白文字を載せる部品（一覧） | `.now-banner`（`viewer.css` 38行: 背景 `--accent`・文字 `--bg`）、`.tab[aria-selected='true']`（67行）、`.badge.now`（`viewer.css` 111行・`admin.css` 131行）、`.chip.on`（`admin.css` 203行）、`.name-button[aria-pressed='true']`（`viewer.css` 310行・`admin.css` 514行）、`.tabbar a.on`（`admin.css` 79行）。いずれも背景 `--accent`・文字 `--bg`（ダークでは暗い文字） | **すべて背景 `--accent`（`#1d4ed8`）・文字 `--bg`（白）で統一**（規則の値は変えず、変数の値の置換で成立する）。比は 6.70:1。**`.now-banner` の配色は、この「accent 地＋白文字」に統一する**（delta-gui-design.md 2.1 の「バナーの面は `--surface`・文字は `--text`」の記述は、この決定に合わせて直す）。この6部品＋`.btn`（主ボタン）を `contrast.test.ts` の検査対象に含める（背景 `--accent`／文字 `--bg` の組み合わせ1つで全部品を代表するが、**CSS の規則から部品ごとの背景・文字色の変数を取り出して**検査する） | バナーなど「現在ラウンド」の強調が、画面ごとに配色の方針が違うことを避ける。6部品が同じ組み合わせであることを試験が保証する |
| 自分の名前が休憩セルに入る場合（V-ALL の休憩列・V-HOME の休憩バッジ） | 休憩者は `--info` 色（`.badge.rest`・`.rest-line`）。自分の名前は `.me` の背景 `--highlight` | `.me` の背景 `--highlight`（`#ffe680`）の上に `--info`（`#0369a1`）の文字が載る。**計算値 4.77:1**（WCAG の相対輝度。node で計算した。4.5:1 以上のため色の調整は不要）。現在ラウンドの行の休憩セル（背景 `--accent-surface`）の上の `--info` は 4.81:1 | 「自分の名前」が休憩セルに入る組み合わせ。計算値は下の「追加するコントラスト比」に記載し、`contrast.test.ts` の対象に追加する |
| 入力欄・チップ・タブの枠 | `--ctl` の枠 | 同じ変数（`#5f6b7a`。5.43:1） | 変数の値の置換 |
| 区切り線・カードの枠 | `--line`（装飾。操作部品には使わない） | `--line`（`#78828f`。3.90:1）。表の罫線にも使う | 表（V-ALL）の罫線が部品の境界として 3:1 以上になるよう、値を濃くした |
| フォーカス表示 | `:focus-visible { outline: 3px solid var(--accent) }` | 変更なし（`--accent` が `#1d4ed8` になる。白に対して 6.70:1） | 変更不要 |
| リンク（`a`） | 色 `--accent` | 変更なし（値が変わる。6.70:1） | 変更不要 |
| 現在ラウンドの強調（V-ALL の行・V-HOME のカード・A-PROGRESS） | `--accent` 色の枠・「今ここ」バッジ | 行の背景 `--accent-surface`・左に4pxの `--accent` 実線・行頭「▶」・`aria-current`。V-HOME の「今の試合」カードは `--accent` の枠＋バッジ「現在ラウンド」（delta-design-now-here-text.md） | REQ-C-002（文字の削除）と AC-004（色だけに依存しない） |
| 自分の名前（`.me`・`data-self`） | 背景 `--highlight`（暗い緑）・太字・下線 | 背景 `--highlight`（`#ffe680`）・太字・下線 | 変数の値の置換。文字 `--text` との比 14.26:1 |
| OPEN（`.open`） | 警告色の枠・文字「OPEN」 | 太い破線の枠（`--warn`）・文字「OPEN」・背景 `--warn-surface` | 変数の値の置換。破線で形でも区別する |

## 変更対象4: `index.html`・`admin/index.html`
| ファイル | before | after |
|---|---|---|
| `index.html` 6行 | `<meta name="color-scheme" content="dark" />` | `content="light"` |
| `admin/index.html` 6行 | 同上 | 同上（`light`） |
- 変更理由: AC-005（OSのダークモードでも暗くならない）。`:root` の `color-scheme: light` と合わせて、ブラウザの既定の部品（入力欄・スクロールバー）も明るくなる。

## 変更対象5: `base.css` 冒頭のコメント（2〜3行）
| before | after | 変更理由 |
|---|---|---|
| 「共通スタイル（閲覧・運営ページ共通）。gui-design.md 4章「共通UIルール」に従う。ダークテーマ固定（暗い体育館で読める高コントラスト）。モック（mockups/style.css）からコピーして整えた。」（2〜3行目に「ダークテーマ固定（暗い体育館で読める高コントラスト）」） | 「…gui-design.md 4章「共通UIルール」に従う。**白テーマ固定**（白背景に対する文字・部品・状態表示のコントラスト比を確保する。値の根拠は gui-design.md 4.2）。モック（mockups/style.css）からコピーして整えた。」 | コメントが実装と食い違わないようにする。`color-scheme: light`・`<meta name="color-scheme">` の変更と同時に直す（変更対象1・4） |

## 追加するコントラスト比（WCAG 2.x の相対輝度の式で、node で計算した値。小数第2位を四捨五入）
delta-gui-design.md 4.2 の表に、次の組み合わせを追加する。すべて通常文字 4.5:1 以上・部品 3:1 以上を満たすため、**色の調整は不要**（計算前の想定どおり）。
| 組み合わせ | 比 | 基準 | 判定 |
|---|---|---|---|
| 休憩者（`--info`）が自分の名前（`--highlight`）の上: `--info` / `--highlight` | **4.77:1** | 4.5 以上 | 合格 |
| 休憩者（`--info`）が現在ラウンドの行（`--accent-surface`）の上: `--info` / `--accent-surface` | 4.81:1 | 4.5 以上 | 合格 |
| 補助文字 `--sub` / `--accent-surface` | 6.13:1 | 4.5 以上 | 合格 |
| 警告 `--warn` / `--highlight`（OPEN の枠が自分の名前と重ならないが、念のため） | 5.47:1 | 4.5 以上 | 合格 |
| 主色の面の白文字（`.now-banner`・`.tab[aria-selected]`・`.badge.now`・`.chip.on`・`.name-button[aria-pressed]`・`.tabbar a.on`）: `--bg` / `--accent` | 6.70:1 | 4.5 以上 | 合格 |
| `.notice.ok`: `--ok` / `--ok-surface` | 6.18:1 | 4.5 以上 | 合格 |
| `.notice.error`: `--err` / `--err-surface` | 5.28:1 | 4.5 以上 | 合格 |
| `.notice.info`: `--info` / `--info-surface` | 5.10:1 | 4.5 以上 | 合格 |
| エラー・成功・情報の文字が自分の名前の背景（`--highlight`）の上に載る場合: `--err` / `--highlight` | 5.20:1 | 4.5 以上 | 合格 |
| `--ok` / `--highlight` | 5.73:1 | 4.5 以上 | 合格 |
- 計算の再現: `node` のスクリプトで、各色の `#RRGGBB` を sRGB の線形値に変換し、相対輝度 L = 0.2126R + 0.7152G + 0.0722B を求め、比 = (明るい方の L + 0.05) / (暗い方の L + 0.05) とした（`--info` / `--highlight`: 4.77）。`contrast.test.ts` は同じ式で `base.css` の `:root` から値を取り出して検査する。

## 変更しないこと
- 文字サイズ（本文18px・最小16px）・タップ領域（最小48×48px）・余白・レイアウト・画面遷移（AC-006）。
- ライト／ダークの切替機能は設けない（UIなしの既存方針）。
- QR コードの生成色（`dark: #000000`・`light: #ffffff`）。

## テスト観点（実装WFのテスト設計へ。AC-008）
- 色の組み合わせ（文字×背景）から WCAG 2.x のコントラスト比を計算する単体試験（`tests/presentation/styles/contrast.test.ts`。配色表の全組み合わせを、基準（通常文字 4.5・本文 7〔目標〕・部品 3）に対して検査し、実測値を記録する）。**検査対象に、上の「追加するコントラスト比」の組み合わせ（`--info`/`--highlight` ほか）と、主色の面に白文字を載せる6部品（`.now-banner`・`.tab[aria-selected]`・`.badge.now`・`.chip.on`・`.name-button[aria-pressed]`・`.tabbar a.on`）と `.btn`、`.notice.ok/.error/.info` の文字×背景を含める**。CSS の値と試験の期待値が食い違わないよう、試験は `base.css` の `:root` を読み込んで変数を取り出す。
- 実ブラウザ試験: `getComputedStyle(document.body).backgroundColor` が `rgb(255, 255, 255)`、`color-scheme` が `light` であること。全画面（閲覧 V-HOME・V-ALL・V-PICK・V-STATE、運営 A-LOGIN〜A-EVENTS・ダイアログ・トースト）の描画に、暗い背景（`#0b0f14` 等の旧値）が残らないこと。
- 手動試験（testing/manual-test-plan.md の新しい項目）: iOS Safari・Android Chrome の幅360pxで全画面、OSのダークモード設定で白のままであること、QR コードをスマホのカメラで読み取れること。

## 設計同期の記録（実装WF Step10・W2 で追記）

### 期待値を更新する既存の試験（固定の色を期待しているもの。D-060 の配色変更で値が変わる）
当初の設計に無かった。D-060（`base.css` の配色変数の置換）で、旧ダークテーマの計算済みスタイルを期待している既存の実ブラウザ試験が失敗したため、W2 で期待値を次のとおり更新した（`getComputedStyle` の値。値は `:root` の新しい変数の値）。残りの色の期待値は、各タスクの試験の更新時に同じ表で確認する。
| ファイル:行 | 対象の変数 | 旧の期待 | 新しい期待 |
|---|---|---|---|
| `tests/presentation/admin/render-dialog.browser.test.ts:64` | `--danger`（確定ボタンの背景） | `rgb(255, 77, 77)` | `rgb(185, 28, 28)` |
| `tests/presentation/admin/render-edit.browser.test.ts:74` | `--warn`（OPEN 枠の枠線） | `rgb(255, 176, 32)` | `rgb(138, 75, 0)` |
| `tests/presentation/admin/render-settings.browser.test.ts:100` | `--err`（欄ごとのエラー文字） | `rgb(255, 122, 122)` | `rgb(185, 28, 28)` |
| `tests/presentation/admin/render-share.browser.test.ts:47` | `--info`（`.note` の枠線） | `rgb(92, 200, 255)` | `rgb(3, 105, 161)` |
- `render-share.browser.test.ts:31・32`（QR の周囲 `rgb(255, 255, 255)`）は変更なし（設計どおり）。

### `base.css` の状態記号の補足（変更対象3の追記）
- 状態記号は、`.ok` が `admin.css` にしか無かったが、`.err`・`.warn`・`.banner` と同じく `base.css` に `::before`（`.ok::before`＝「✓ 」、`.err::before`＝「✕ 」、`.warn::before`・`.banner::before`＝「▲ 」）を置いた（`.notice.ok` は `ok` クラスも持つため、`.ok::before` が及ぶ）。`.notice.error`（クラス `error`）の「✕ 」と、`.notice.*` の背景は `admin.css`（D-062）に置く。
- 中身が無い要素に記号だけが出ないよう、`.warn:empty::before`・`.err:empty::before`・`.ok:empty::before` は `content: none` にする（空のエラー欄 `field-errors err`・ダイアログのエラー行・初期状態の保存結果欄が該当する）。
- 実装上の補足: `.app[data-view='all']` の高さの規則は `base.css` に置いた（72px の見積もりは実装WFでモック・実機に合わせる）。`.viewer-main`・`.all-view` への `flex` の指定は `viewer.css`（D-061）。

### 設計同期の記録（実装WF Step10・W7/W8 で追記）
- `viewer.css`（D-061）: 変更対象2・3のとおり。`.sheet::backdrop` を `rgb(17 24 39 / 55%)` にし、V-ALL 専用スタイルを廃止し、`.open` を「太い破線（3px）＋ `--warn-surface`」にした。16進色・`rgb(` が残るのは `.sheet::backdrop` の1か所だけ（変数定義は base.css）。
- `index.html`・`admin/index.html`（D-063・D-064）: `<meta name="color-scheme" content="light" />` に変更した（6行目。パスは Get-ChildItem で確認）。
- `mockups/style.css`・`mockups/admin.css`（D-070・D-071）: `mockups/style.css` の `:root` は `base.css` と同じ16進19色（node で完全一致を確認。変数名はモックの短い名前 `--t1`・`--t2` を維持）。`mockups/admin.css` は `.chip.open` と `.notice`（ok・error・info）を白テーマの面・記号に。QR 周囲の `#fff`・`#000` は変更なし。
- 期待値を更新した既存の試験: `render-home.browser.test.ts`（`.open` の枠 2px → 3px・dashed・背景色）。

### 設計同期の記録（実装WF Step10・W12 で追記）
- `tests/presentation/styles/contrast.test.ts`（D-065）: CSS を読み込めることを確認し、設計どおり実際の CSS を読む形にした。実行環境は単体試験（Node）で、`readFileSync` で `base.css`・`viewer.css`・`admin.css` を読み、`base.css` の `:root` から色を取り出す。部品ごとの背景・文字色は、CSS の規則（セレクタがその行の先頭にある `selector { … }`）から取り出して検査する（実ブラウザは使わない）。検査は85件: 配色変数21個の値、配色表（delta-gui-design.md 4.2）と追加分の組み合わせ40組（設計書の計算値と小数第2位まで一致し、基準以上）、主色の面の白文字（`.btn`・`.now-banner`・`.tab[aria-selected]`・`.badge.now`（viewer・admin）・`.chip.on`・`.name-button[aria-pressed]`（viewer・admin）・`.tabbar a.on`＝すべて 6.70:1）、`.btn.secondary`（6.70:1）・`.btn.danger`（6.47:1）、`.notice.ok/.error/.info`（6.18・5.28・5.10）、固定色の残り（`:root` の外の色の直書きは、`.qr-canvas` の `#fff` 2か所と `.sheet::backdrop` の `rgb(17 24 39 / 55%)` だけ）。実装した設計の計算値に食い違いは無かった。
- `tests/presentation/all-screens-theme.browser.test.ts`（D-066）: CSS を実ブラウザに読み込めることを確認し、代替案（色の検査を D-065 に寄せ、D-066 は「今ここ」の走査だけ）は採らなかった。設計どおり、`base.css`・`viewer.css`・`admin.css` をテストの中で import し、全画面を描いて検査する。閲覧は V-HOME（選択あり・なし・未開始）・V-ALL（現在ラウンド行あり・未開始）・V-PICK（シート表示）・V-STATE（3種類）・読み込み中・更新できないバナー・設定不備、運営は A-LOGIN・A-PROGRESS・A-EDIT・A-IMPORT（プレビュー・完了）・A-SETTINGS・A-SHARE・A-EVENTS・読み込み中・イベントなし・取得失敗・通信エラーの古い内容・通知3種・トースト・DLG-1〜8・設定不備。各画面で、(1) 文字（隠した文字を含む `textContent`・`innerText`）と全要素の全属性・入力欄の値に「今ここ」が無い (2) `document.body` の背景が `rgb(255, 255, 255)`、`color-scheme` が `light` (3) 全要素の computed な背景色・文字色に旧ダークテーマの値（`#0b0f14`・`#151b23`・`#222b36`・`#3b4a00`・`#4a3500`・`#0c2a3a`・`#c6f432` と旧い淡い文字色）が残らない。加えて、`index.html`・`admin/index.html` に `<meta name="color-scheme" content="light" />` があること（`?raw` で読み込み）と、走査自体が空振りしないことの自己確認を含む（49件）。
- 描画の確認の範囲: 閲覧と運営のスタイルシートを同じページに読み込むため、同名のクラス（`.badge.now` ほか）は後から読み込んだ規則が効く。この試験は色の旧値の残りと文字の走査が目的で、部品ごとの配色の正しさは D-065 が規則ごとに検査する。
