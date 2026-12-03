# 対応方針書

## 方針概要

- **対応方針**: 両方（追加で対応する部分と、既存を変更して対応する部分がある）
  - 追加で対応: DB の新規マイグレーション（新列・新RPC）、名簿の抽出（新クラス）、OPEN伝播の計画（新クラス）、行列表の描画（新モジュール）、新ゲートウェイ操作、新しい Undo 操作、本番の動作確認スクリプト
  - 既存変更で対応: 名簿の型（チーム別から1つの一覧へ）と、それに追従する全層、白テーマの配色、「今ここ」の文言、名簿入力欄・名簿警告の削除
- **OCP検討結果**: 既存変更が必要（追加のみでは対処できない部分がある）。ただし拡張ポイントが無いことが原因ではなく、仕様そのもの（名簿の定義、OPEN化の意味）が変わるための変更である。新しい振る舞い（名簿抽出・OPEN伝播・行列表）は新規クラス・新規モジュール・新RPCの追加で実現し、既存の条件分岐は増やさない
- **リファクタリング推奨**: なし（根拠は末尾の「リファクタリング検討結果」）
- **前提となるユーザー判断**:
  - 変更要求の確認事項 Q1〜Q5、未確定事項 U-1〜U-8（change-requirements.md。すべて確定済み）
  - 影響分析の承認（Step5）と同時に、ユーザーは「今回に限り、DBテスト（ローカル Supabase の test:db / test:integration）を通さずに本番へ適用して公開する」と判断した。この逸脱は「DB変更と適用手順」と「リスク」に明記する

## 未決事項の決定（影響分析の持ち越し分）

### (a) 取込の Undo は名簿も含めて復元する（推奨どおり）
- **方針**: 試合表の取込を取り消すと、試合表だけでなく、取込前の名簿（名前一覧と欠席者）も取込前の状態に戻す
- **理由**: 名簿は試合表から自動作成されるため、試合表だけ戻すと、名簿に「戻した試合表に出てこない名前」が残り、休憩者の算出（名簿 − 出場者）が狂う。取込前の名簿は手入力で保存された既存イベントの名簿である場合もあり、再抽出では同じにならない
- **実現方法**: 取込用の新RPCに、名簿を明示指定する任意の引数（省略時は試合表から自動作成）を設ける。Undo は「取込前の試合表」と「取込前の名簿・欠席者」を渡して、1回の呼び出し（同一トランザクション）で戻す

### (b) 名簿の上限人数: 100名（名簿全体）。既存の制約・列は変えない
- **現状**: `roster_members` は `team in (1,2)`・`position 0〜49`・名前は名簿全体で一意。チーム別に最大50名ずつで、合計100名まで入る
- **方針**: 1つの一覧の上限を **100名** とする。保存は既存の列のまま、先頭の50名を `team=1`（position 0〜49）、51人目以降を `team=2`（position 0〜49）に入れる。`team` は「保存上の区画」であり、画面・判定ではチームとして扱わない
- **理由**: 既存の CHECK 制約・主キー・一意制約を一切変えずに済む（追加のみ互換）。100名はイベントの規模（コート6面・4枠で、1ラウンドの出場は最大24名）に対して十分で、試合表の最大の登場人数（30ラウンド×24枠＝720枠）でも実在の名前は通常100名を超えない
- **超過時**: 取込時に100名を超える場合は、試合表を変更せず、取込を拒否する（検証エラー「名簿の上限（100名）を超えています」）。サーバー側の新RPCと、クライアントの取込前検証の両方で行う
- **旧フロント互換**: `get_snapshot` の `roster.team1`・`roster.team2` は従来どおり返す（team1＝先頭50名、team2＝残り）。旧フロントは両方を結合して使うため、動作は壊れない

### (c) 欠席者の保持方式: `roster_members` に NULL 可の列 `absent_from_round` を追加する
| 比較観点 | 案A: `roster_members` に NULL 可の列を追加 | 案B: 欠席者用の新テーブル |
|---|---|---|
| 追加のみ互換 | 可（NULL 可の列。既存行・既存RPCに影響しない） | 可 |
| RLS | 既存の `roster_members_select_all` ポリシーと表単位の SELECT 権限がそのまま列にも及ぶ。ポリシーの追加は不要 | 新テーブルに RLS 有効化・ポリシー・権限の付与が必要（設定漏れが公開範囲の事故になる） |
| Realtime | `roster_members` は購読対象外。変更は `touch_event`（revision の増加）で通知される。変更なし | 同じ。新テーブルも購読対象外にする必要がある |
| `get_snapshot` への影響 | `roster` に追加フィールド `absent` を足すだけ（同一テーブルの読み取り） | 別テーブルの結合・集約が増える |
| 整合性 | 欠席者は必ず名簿の一員（外部キー不要で、同じ行の属性） | 名簿との整合（名簿に無い欠席者）を別途守る必要がある |
| 取込・名簿置換との相性 | 名簿の再作成で欠席状態も一緒に消える（取込でリセットされる動作と一致） | 名簿を作り直すたびに別テーブルも消す処理が要る |
- **決定**: 案A。列は `absent_from_round smallint`（NULL＝欠席でない。値は 1〜30 の CHECK）。意味は「そのラウンド以降は欠席」。OPEN にしたラウンド n に対して `least(既存値, n)` を保持する
- **休憩者・割当候補への反映**: ラウンド r の休憩者の算出で、`absent_from_round <= r` の人を除く（それより前のラウンドでは、その人はふつうの休憩者でありうる）。OPEN枠の割当候補も同じ算出を使う
- **`get_snapshot`**: `roster` に `members`（1つの一覧、保存順）と `absent`（`[{name, from_round}]`）を追加する。`team1`・`team2` は残す。`api_version` は 1 のまま

## 白テーマの具体色（REQ-C-001）

- **方針**: `base.css` の `:root` の配色変数を白背景向けに再定義し、`color-scheme: light` を明示する。固定色（base.css 149行の `#222b36`、viewer.css・admin.css の `rgb(0 0 0 / 70%)` の背景幕、admin.css 446行の `#0c2a3a`）は変数に置き換える。`index.html`・`admin/index.html` の `<meta name="color-scheme">` も `light` にする。OSがダークモードでも暗くならない（AC-005）
- **コントラスト比の計算**: WCAG 2.x の相対輝度の式で、実際に計算した値（小数第2位を四捨五入）。通常文字は 4.5:1 以上、UI部品の境界・状態を示す記号は 3:1 以上を満たす色だけを採用した

### 配色表
| 変数 | 値 | 用途 |
|---|---|---|
| `--bg` | `#FFFFFF` | ページ背景（AC-001） |
| `--surface` | `#F3F5F8` | カード・表の面 |
| `--text` | `#111827` | 本文・名前・時刻 |
| `--sub` | `#4B5563` | 補助文字 |
| `--line` | `#78828F` | 枠・表の罫線（部品の境界） |
| `--ctl` | `#5F6B7A` | 入力欄・ボタン・チップの枠 |
| `--accent` | `#1D4ED8` | アクセント（主ボタン・リンク・現在ラウンドの枠）。旧 `#C6F432` は白背景で不足のため廃止 |
| `--accent-surface` | `#DCE8FF` | 現在ラウンドの行の背景・選択状態の面 |
| `--highlight` | `#FFE680` | 自分の名前のハイライト背景（太字・下線を併用） |
| `--warn` / `--warn-surface` | `#8A4B00` / `#FFF1CC` | OPEN・警告 |
| `--err` / `--err-surface` | `#B91C1C` / `#FDE2E2` | エラー |
| `--danger` | `#B91C1C` | 破壊的操作ボタンの背景（白文字） |
| `--ok` / `--ok-surface` | `#166534` / `#DCF5E3` | 成功 |
| `--info` / `--info-surface` | `#0369A1` / `#DDF1FB` | 情報 |
| `--team1` / `--team2` | `#0369A1` / `#7E22CE` | チーム名の文字色（イベント名の表示のみ） |

### コントラスト比（計算値）
| 組み合わせ（文字または部品 / 背景） | 比 | 基準 | 判定 |
|---|---|---|---|
| 本文 `--text` / `--bg` | 17.74:1 | 通常文字 4.5 以上（本文は 7 を目標） | 合格 |
| 本文 `--text` / `--surface` | 16.24:1 | 同上 | 合格 |
| 補助文字 `--sub` / `--bg` | 7.56:1 | 4.5 以上 | 合格 |
| 補助文字 `--sub` / `--surface` | 6.92:1 | 4.5 以上 | 合格 |
| アクセント `--accent` / `--bg` | 6.70:1 | 文字・部品 | 合格 |
| アクセント `--accent` / `--surface` | 6.14:1 | 同上 | 合格 |
| 主ボタンの白文字 / `--accent` | 6.70:1 | 4.5 以上 | 合格 |
| 現在ラウンド行: `--text` / `--accent-surface` | 14.39:1 | 4.5 以上 | 合格 |
| 現在ラウンド行: `--accent`（枠・記号）/ `--accent-surface` | 5.43:1 | 部品 3 以上 | 合格 |
| 現在ラウンド行: `--accent`（枠）/ `--bg` | 6.70:1 | 部品 3 以上 | 合格 |
| 自分の名前: `--text` / `--highlight` | 14.26:1 | 4.5 以上 | 合格 |
| 自分の名前: `--sub` / `--highlight` | 6.08:1 | 4.5 以上 | 合格 |
| OPEN: `--warn` / `--warn-surface` | 6.06:1 | 4.5 以上 | 合格 |
| 警告: `--warn` / `--bg` | 6.80:1 | 4.5 以上 | 合格 |
| 警告: `--warn` / `--surface` | 6.23:1 | 4.5 以上 | 合格 |
| エラー: `--err` / `--bg` | 6.47:1 | 4.5 以上 | 合格 |
| エラー: `--err` / `--surface` | 5.92:1 | 4.5 以上 | 合格 |
| エラー: `--err` / `--err-surface` | 5.28:1 | 4.5 以上 | 合格 |
| 破壊的ボタンの白文字 / `--danger` | 6.47:1 | 4.5 以上 | 合格 |
| 成功: `--ok` / `--bg` | 7.13:1 | 4.5 以上 | 合格 |
| 成功: `--ok` / `--surface` | 6.53:1 | 4.5 以上 | 合格 |
| 成功: `--ok` / `--ok-surface` | 6.18:1 | 4.5 以上 | 合格 |
| 情報: `--info` / `--bg` | 5.93:1 | 4.5 以上 | 合格 |
| 情報: `--info` / `--surface` | 5.43:1 | 4.5 以上 | 合格 |
| 情報: `--info` / `--info-surface` | 5.10:1 | 4.5 以上 | 合格 |
| チーム1名 `--team1` / `--bg` | 5.93:1 | 4.5 以上 | 合格 |
| チーム2名 `--team2` / `--bg` | 6.98:1 | 4.5 以上 | 合格 |
| チーム2名 `--team2` / `--surface` | 6.39:1 | 4.5 以上 | 合格 |
| 部品の枠 `--ctl` / `--bg` | 5.43:1 | 部品 3 以上 | 合格 |
| 部品の枠 `--ctl` / `--surface` | 4.97:1 | 部品 3 以上 | 合格 |
| 罫線・枠 `--line` / `--bg` | 3.90:1 | 部品 3 以上 | 合格 |
| 罫線・枠 `--line` / `--surface` | 3.57:1 | 部品 3 以上 | 合格 |
| 罫線 `--line` / `--accent-surface` | 3.16:1 | 部品 3 以上 | 合格 |
| 罫線 `--line` / `--highlight` | 3.13:1 | 部品 3 以上 | 合格 |
| QRコード（黒 `#000000` 地に白 `#FFFFFF`） | 21.00:1 | 既存の色を維持 | 合格（AC-007。実機のカメラ読み取りは実装WFで確認） |

- 計算の途中で、`--line` を `#8A94A3`（`--surface` 上で 2.81:1 のため不合格）から `#78828F` に、`--ok` を `#15803D`（`--ok-surface` 上で 4.35:1 のため不合格）から `#166534` に変更した。上表は変更後の値である
- 状態を色だけで示さない（既存ルール）: OPEN は「OPEN」の文字と太い破線の枠、警告は「▲」、エラーは「✕」、成功は「✓」、現在ラウンドは左の太い実線（4px）と「▶」と `aria-current`、自分の名前は太字と下線を、色に併用する
- 実装WFでの記録: gui-design.md 4.2 の表を上の値に更新し、実測値の確認に、色の組み合わせからコントラスト比を計算する試験（単体試験）を追加する（AC-008）。iOS Safari・Android Chrome の幅360pxでの全画面の確認結果は manual-test-plan.md に追加する

## 「今ここ」の置換文言（両ページの全箇所。読み上げ用の名前を含む）

画面に出る・読み上げられる文字列だけが対象。設計書・コード内の用語（コメント含む）としての「今ここ（現在ラウンド）」は変えない。

| # | 場所 | 現行 | 置換後 |
|---|---|---|---|
| 1 | 閲覧: ヘッダーのバナー（`render-app.ts` の `nowText`、`now-banner`） | 今ここ: R3　19:41 / 今ここ: 未開始 | `R3　19:41` / `未開始`（先頭の語を付けない）。支援技術向けには、見えない文字（視覚的に隠した `現在ラウンド `）を前置する。`aria-label` は使わない |
| 2 | 閲覧: V-HOME「今の試合」カードのバッジ（`render-home.ts` 67行、`nowLabel`） | 今ここ | 現在ラウンド |
| 3 | 閲覧: V-ALL のラウンド見出しのバッジ（`render-all.ts` 68行） | 今ここ（バッジ） | バッジを廃止し、行の左の太い枠・「▶」記号・`aria-current="true"` で示す（文字ラベルなし） |
| 4 | 閲覧: V-ALL の移動ボタン（`view-text.ts` の `moveToCurrent`） | 今ここへ移動 ↑ | 現在ラウンドへ移動 ↑ |
| 5 | 閲覧: `view-text.ts` の `nowLabel` の値 | 今ここ | 現在ラウンド（#2 で使用） |
| 6 | 運営: ステータス行（`render-admin-app.ts` 53行） | 今ここ: -- | 現在ラウンド: -- |
| 7 | 運営: ステータス行（同 58行） | 今ここ: {R番号} ・ {更新時刻} | 現在ラウンド: {R番号} ・ {更新時刻} |
| 8 | 運営: 進行画面の見出し（`render-progress.ts` 60行） | 今ここ | 現在ラウンド（R番号と開始時刻の大表示は変えない） |
| 9 | 運営: 直接切替の確認ダイアログ（`render-dialog.ts` 93行） | 今ここをR7に切り替えます。全員の画面が変わります | 現在ラウンドをR7に切り替えます。全員の画面が変わります |
| 10 | `aria-label`・`title` | 「今ここ」を含むものは現状なし（src を全件検索して確認済み） | 新規の `aria-label` にも「今ここ」を使わない |

- 確認方法: 全画面を描画して、表示テキストと全属性（`aria-label`・`title`・`alt`）に「今ここ」が無いことを試験する（AC-001・002）。モック（mockups/）の13箇所も同じ文言に直す
- コメントのみの箇所（viewer-home-query.ts 10行・current-round.ts 6行・viewer/handlers.ts 56・84行・render-all.ts 64・78行）は用語として残す。画面には出ない

## V-ALL の行列表示の構成（REQ-C-003。閲覧ページの全コート一覧のみ。運営の A-EDIT・進行画面は現行のまま）

- **構造**: HTML の表（`table`）で、見出し行（`thead`）と本体（`tbody`）を持つ。`render-all.ts` の `roundCard`・`courtRow`・`restLine` を、表を組み立てる新しい描画（`render-all-table.ts` を新規追加し、`render-all.ts` から呼ぶ）に置き換える。表示データ（`AllView`・`RoundOverview`）は変えない
- **行・列**:
  - 行＝ラウンド。1行目は見出し行で、左端「ラウンド」、続けてコート記号 A〜F（イベントのコート数分）、右端「休憩」
  - 各行の左端のセル（`th scope="row"`）に「R番号」と開始時刻（例: R3 / 19:41）を2段で表示する
  - 各マス（ラウンド×コート）に「ペア1 対 ペア2」（例: 山田・田中 対 佐藤・鈴木）。ペアごとに折り返さない単位（`white-space: nowrap`）にして、列幅の中で「ペア1」「対」「ペア2」の単位で改行する。OPEN の枠は「OPEN」の文字と太い破線の枠（`--warn` 色）で示す
  - 各行の右端に休憩者（読点区切り）。いない行は空欄にせず「休憩者なし」（`--sub` 色）を表示する
- **ラウンド列の固定と横スクロール**:
  - 表を、横にスクロールできる領域（`role="region"`・`aria-label="全コート一覧"`・`tabindex="0"`）で包む。領域は縦にも自分でスクロールする（高さは、画面の高さからヘッダー・タブ・フッター分を引いた値）。ページ全体は横にずれない（AC-004）
  - ラウンド列（左端のセル）と見出し行は `position: sticky` で固定する（左端は `left: 0`、見出し行は `top: 0`）。固定セルは不透明な背景（`--surface`）で、スクロールした内容が透けない
  - 列の最小幅はコート列で約 11em、休憩列で約 9em とし、幅360px では A 列の途中まで見える（右に続きがあると分かる）
  - 領域内スクロールの採用理由: 見出し行（コート記号）を縦スクロール中も見えるようにするには、縦横とも同じスクロール領域に入れる必要がある（横スクロール領域だけだと、ページの縦スクロールに対して見出し行を固定できない）。画面内に縦スクロールが二重にならないよう、V-ALL を開いている間はページ本体の縦スクロールを出さず、領域だけをスクロールさせる。iOS Safari・Android Chrome の幅360pxで実機確認する（実装WF。問題があれば、領域を横スクロールのみに戻して見出し行の固定をやめる代替を、ユーザーに相談する）
- **現在ラウンドの行**: `data-current="true"`・`aria-current="true"`、背景 `--accent-surface`、左に4px の `--accent` 色の実線、行頭に「▶」（読み上げ対象外）。ラベル文字は付けない（REQ-C-002）
- **現在ラウンド行への自動スクロール**: 画面を開いたとき、領域の縦位置を現在ラウンドの行（見出し行の高さ分を引いた位置）に合わせる。未開始なら先頭。ユーザーが領域を手動でスクロール中は、現在ラウンドが変わっても動かさない（`decideAutoScroll` の規則は変えない）。手動スクロールの検知と、移動ボタンの表示判定（現在ラウンドの行が領域の外にあるときだけ表示）の対象を、ページ（`window`）から領域に変える（`handlers.ts`）
- **自分の名前のハイライト**: V-HOME で選んだ名前は、表のマスと休憩列のどちらでも、`--highlight` の背景・太字・下線で強調する（既存の `data-self` の属性を維持）
- **件数**: 最大30ラウンド×6コートを描画できる（約180マス）。再描画のたびに表全体を作り直す現行方式を維持する
- **「未登録」表示**: 試合表が無いときは従来の「試合表はまだ登録されていません」

## OPEN伝播の規則（REQ-C-005）

1. **起点**: 運営が A-EDIT で、ラウンド n の「名前の入っている枠」を「消して OPEN にする」と、その枠の名前 N を起点とする。名前の変更（別の名前へ置き換える）と、OPEN枠への休憩者の割当は、従来どおり1枠だけを変更し、伝播しない（AC-005・008）
2. **範囲**: ラウンド n 以降（n を含む）の全ラウンド・全コートで、その時点で N と同じ名前が入っている枠だけを OPEN にする（U-7）。すでに別の人を割り当て済みの枠、すでに OPEN の枠は変えない。ラウンド n より前（終わったラウンド）は変えない（AC-002）。N が休憩で出ていないラウンドは、何も起きず、エラーにもならない（AC-004）
3. **原子性**: 範囲内のすべての枠の OPEN 化と、N の欠席者の記録（`absent_from_round`）を、DB 側の1回の呼び出し（新RPC `admin_open_slot_from_round`）で同一トランザクションとして行う。途中まで反映された状態は、運営・閲覧のどちらにも見えない（AC-003）
4. **欠席者の扱い（U-3）**: N のラウンド n 以降は欠席者として記録する。欠席者は、そのラウンド以降の休憩者の一覧にも、OPEN枠への割当候補にも出さない（AC-007）。専用の欠席取消の操作は設けない
5. **Undo**: 新RPCが、変更した枠の一覧（ラウンド・コート・位置）と、変更前の `absent_from_round`（無ければ null）を返す。運営の Undo は、それを新RPC `admin_restore_open_slots` に渡して、枠の名前と欠席者の記録を、1回の呼び出しで元に戻す（AC-006）。復元は、枠がまだ OPEN のときだけ名前を戻し、他の操作で埋まっていた枠は変えずに件数を報告する（既存の Undo と同じ「衝突したら上書きしない」方針）
6. **ドメイン側**: 新規の `OpenPropagationPlan`（`src/domain/match-table/`）が、試合表と起点の枠から「OPEN になる枠の一覧」を計算する。トースト・確認の表示（「◯件のラウンドで OPEN にしました」）と、試験の期待値に使う。保存の正はDBの新RPCの結果とする（計画と結果が食い違えば、DB の結果を表示する）
7. **運営への案内**: A-EDIT の OPEN 化の操作説明と、操作後のトーストに「以降のラウンドの同じ名前も OPEN になります」を表示する

## 名簿の自動作成の規則（REQ-C-004）

- **抽出元と規則**: 取り込んだ試合表の全枠から、OPEN ではない名前を重複なしで集め、初めて登場した順（ラウンド・コート・位置の順）に1つの一覧にする。同じ名前かどうかの判定は、既存の名簿の一意制約（完全一致）と同じにする
- **誰が作るか**: 新RPC `admin_import_match_table` が、試合表の置換と名簿の再作成を同一トランザクションで行う（名簿は試合表の枠から DB 側で作る。クライアントは名簿を送らない）。これにより、名簿と試合表がずれる状態をなくす。クライアントの `RosterExtractor`（新規）は、取込前の画面の件数表示（「出場者◯名」）と、100名上限の事前検証にだけ使い、DB の結果と同じになることを統合試験で確認する
- **名前の分け方（AC-007）**: ペアのセルを区切り文字（「・」「/」「／」「,」「、」）で分ける処理は、既存の取込パーサーのまま変えない。DB と `RosterExtractor` は、分けた後の枠（OPEN は null）だけを入力にするため、OPEN の文字列が名簿に入ることはない
- **運営の画面編集との関係（AC-004）**: 名簿を書き換えるのは取込（`admin_import_match_table`）と Undo の復元だけである。名前の変更・OPEN 化・休憩者の割当は、名簿の行を削除も追加もしない（OPEN 化は `absent_from_round` を設定するだけ）。このため、名前を消されて欠席扱いになった人も名簿に残り、V-PICK で選べて、「試合表に名前がありません（欠席または未登録）」の判定は従来どおり働く
- **取込時の効果**: 再取込のたびに名簿は作り直され、欠席者の記録も消える。試合表に一度も登場しない人（全ラウンド休憩）は名簿に載らない（U-6）
- **名簿の入力欄**: A-SETTINGS から廃止する。UR-027 の注記（表示名を使うよう促す）は、A-IMPORT に移す（U-4）
- **取込検証**: `NAME_NOT_IN_ROSTER`・`ROSTER_EMPTY_SKIPPED` の警告を廃止する（AC-006）。列の欠け・コート数の超過の検出は変えない。100名超過の検証エラー（`ROSTER_TOO_LARGE`）を追加する
- **既存イベント（U-5）**: 手入力で保存済みの名簿は、再取込までそのまま使う。保存済みの team1・team2 は、画面・判定ではチームを区別せず、team1 の後ろに team2 をつなげた1つの一覧として扱う
- **V-PICK**: チーム見出しをやめ、1つの一覧にする。名簿が空のときの案内は現行どおり

## DB の変更と適用手順

### 変更の内容（追加のみ。既存6本のマイグレーションは編集しない）
新規マイグレーションを2本追加する（ファイル名は既存の最後 `20261201100500` より後の日時。例: `20261203100000_roster_absent_column.sql`・`20261203100100_rpc_import_and_open_propagation.sql`）。

| 区分 | 内容 | 互換 |
|---|---|---|
| 列の追加 | `roster_members.absent_from_round smallint`（NULL 可・既定 NULL・CHECK 1〜30） | 既存行・既存RPC・旧フロントに影響なし |
| `get_snapshot` の再定義 | 同じ名前・同じ引数で、`roster` に `members`・`absent` を追加。`team1`・`team2`・`matches`・`event` の既存フィールドはそのまま。`api_version` は 1 のまま | フィールド追加のみ（infra-interface-design.md 2.3） |
| 新RPC `admin_import_match_table(p_pin, p_event_id, p_matches, p_roster default null)` | 試合表の検証・置換（既存 `admin_replace_match_table` と同じ検証）と、名簿の作成を同一トランザクションで行う。`p_roster` が null なら試合表から作成、指定があれば（Undo 用）その名簿・欠席者を復元する。名簿が100名を超えるときは、試合表を変更せず VALIDATION を返す | 新名で並置 |
| 新RPC `admin_open_slot_from_round(p_pin, p_event_id, p_round, p_court, p_position)` | 起点の枠の名前 N を読み、ラウンド p_round 以降の N の枠をすべて OPEN にし、N の `absent_from_round` を `least(既存値, p_round)` にする。戻り値に、変更した枠の一覧と、変更前の `absent_from_round` を含める。起点がすでに OPEN なら変更なしで成功 | 新名で並置 |
| 新RPC `admin_restore_open_slots(p_pin, p_event_id, p_name, p_slots, p_previous_absent_from_round)` | Undo 用。まだ OPEN の枠にだけ名前を戻し、欠席者の記録を変更前の値に戻す。戻した件数と戻せなかった件数を返す | 新名で並置 |
| 既存RPC `admin_assign_rest_player` の再定義 | 同じ名前・同じ引数・同じ戻りの形のまま、割当先が「欠席者（`absent_from_round` が割当ラウンド以下の人）」なら `NOT_REST_PLAYER` を返すようにする | 欠席者という新しい状態にだけ効く制限。新しい状態を作らない旧フロントの動作は変わらない |
| 権限 | 新RPCは PUBLIC から外し、anon・authenticated にだけ実行権限を付与する（既存と同じ）。各RPCの先頭で PIN を検証する | 既存の方式 |
- 既存RPC（`admin_replace_roster`・`admin_replace_match_table`・`admin_open_slot`・`admin_rename_slot`）は残す。`get_snapshot` の既存フィールドも残す
- 新フロントは、取込は `admin_import_match_table`、OPEN 化は `admin_open_slot_from_round` を使う。名簿の保存（`admin_replace_roster`）は呼ばなくなる
- ダウンマイグレーションは作らない（破壊的変更を含まないため、新しい列と関数を残して使わないことがロールバックになる）

### 試験（作成とレビューまで行う。実行はしない）
- pgTAP: 新規ファイル `07_rpc_roster_import_and_open_propagation.test.sql` を追加し、新RPCの許可・拒否（PIN 無効・範囲外・存在しないイベント・100名超過）、原子性（途中で失敗したら試合表・名簿とも変わらない）、冪等性、伝播の範囲（n 以降・同名のみ・別の人を割当済みの枠は変えない）、Undo の復元、`get_snapshot` の新旧フィールドを検証する。既存の 01（権限）・03（`get_snapshot`）・04（`admin_replace_roster`）・05・06 も、新しい列・関数の分を更新する
- 統合試験: ゲートウェイ・取込・編集・Undo の統合試験を、新RPCに合わせて更新・追加する
- 作成した試験は、構文・型・内容のレビュー（`npm run lint`・型検査・ブラウザ試験・単体試験は実行する。DB 接続を要する試験だけ実行しない）まで行う

### 適用手順（ユーザー判断により、ローカル Supabase での `npm run test:db`・`npm run test:integration` を通さずに本番へ適用する）
1. 本番適用の前に、取込前の安全策として、本番DBの現状のデータを `supabase db dump --data-only` で保存する（保存先は運用者の手元）
2. **DB先**: 新規マイグレーション2本を本番へ `supabase db push` で適用する（運営の手動操作）
3. **適用直後の本番の動作確認**（下記）を行う。問題があれば、フロントを公開しない
4. 確認が済んだら、フロントを `main` へマージして配信する（DB先→フロントの順を守る。docs/operations-checklist.md 4章）
5. 公開後、本番で manual-test-plan.md の新しい項目（白テーマ・行列表・名簿自動作成・OPEN伝播）を確認する

### 適用直後の本番の動作確認（代替の安全策 iii）
- 本番の現在イベント（`app_state.current_event_id`）を変えず、実際のイベントに触れないよう、**試験用の新しいイベント**だけを使う
- 確認用スクリプト `scripts/smoke-prod-rpc.mjs`（新規。環境変数 `SUPABASE_URL`・`SUPABASE_PUBLISHABLE_KEY`・`ADMIN_PIN` を使い、PIN・キーをファイルや出力に残さない）が、次を1回ずつ実行して結果を表示する:
  1. `admin_create_event`（名前に「【試験・削除可】」を含む新しい UUID）
  2. `admin_import_match_table`（3ラウンド×2コートの試験用試合表）→ `get_snapshot(p_event_id)` で `roster.members` が期待どおり（重複なし・OPEN なし）であること
  3. `admin_open_slot_from_round`（ラウンド2の1人）→ ラウンド2・3の同名の枠だけが OPEN で、ラウンド1は変わらず、`roster.absent` に記録されること
  4. `admin_assign_rest_player`（欠席者を割り当てようとして `NOT_REST_PLAYER` になること）
  5. `admin_restore_open_slots`（元に戻ること）
  6. `admin_import_match_table` に `p_roster` を指定した復元（名簿が元に戻ること）
- 結果の確認後、**そのイベントを削除する**。削除用のRPCは無いため、運営者が Supabase ダッシュボードの SQL Editor で `delete from public.events where id = '<試験用のUUID>';` を実行する（`matches`・`roster_members` は外部キーで一緒に消える）。削除前に、`app_state.current_event_id` が試験用イベントでないことを確認する
- 誤PINを使わない（PIN のロックを避けるため、確認は正しい PIN で1回ずつ実行する）。統合試験は本番では実行しない（PENDING-001 の既存方針を維持する）

### 問題が起きたときに旧フロントへ戻す手順（代替の安全策 iv）
1. 新フロントの `main` へのマージを取り消し（revert）、直前の公開版を GitHub Pages に再配信する（`.github/workflows/deploy.yml`。DB は変更しない）
2. 旧フロントは、旧RPC（`admin_replace_match_table`・`admin_open_slot`・`admin_replace_roster`）と、`get_snapshot` の `roster.team1`・`roster.team2` だけを使うため、新しい列・新RPCが DB に残っていても動く
3. 新フロントで作られたデータ（名簿の先頭50名を team1、残りを team2 に保存した状態・欠席者の記録）は、旧フロントでも読める。旧フロントでは欠席者が休憩者の一覧に出る可能性があるが、表示だけの影響である。名簿の分け方が気になる場合は、旧フロントの設定画面で名簿を保存し直す
4. DB 側の新しい列・関数は、旧フロントへ戻しても削除しない（削除は次のリリースで、新フロントを再公開しない判断をしたときに別途行う）

## リスク

| # | リスク | 影響 | 対策・扱い |
|---|---|---|---|
| R1 | **設計方針からの逸脱**: DBテスト（pgTAP・統合試験・同時実行確認）を通さずに本番へ適用する（ユーザー判断。リスク受容） | 新RPCの不具合を、適用前に検出できない。本番のデータ（試合表・名簿）が壊れる可能性 | 上記の代替の安全策（i〜iv）を実施する。適用前に本番のデータを `db dump` で保存する。試験用イベントでの1回ずつの実行で、新RPCの基本動作を確認してから公開する。PENDING-001 の対象に、新マイグレーションの pgTAP と統合試験を追加し、後日、ローカル Supabase で実行する |
| R2 | 代替の動作確認は1回ずつの実行であり、原子性（途中失敗でも全体が戻る）・同時実行・権限の拒否系は確かめられない | 競合・失敗時の挙動の不具合に気づけない | pgTAP・統合試験は作成し、後日実行する（PENDING-001）。それまで、取込・OPEN 化は運営が1台で操作する運用とし、操作の直後に画面で結果を確認する |
| R3 | 既存RPC `admin_assign_rest_player` を同名で再定義する | 再定義の誤りで既存の割当が壊れる | 変更は欠席者の判定1か所のみ。既存の pgTAP（05）の期待値を変えずに通ることを、後日の実行で確認する。本番の動作確認でも割当の成功・拒否を1回ずつ確認する |
| R4 | 名簿の抽出は DB 側とクライアント側の2か所に存在する（件数表示・100名の事前検証） | 画面の件数と保存結果がずれる | クライアント側は表示と事前検証のみ。保存の正は DB。統合試験で結果の一致を確認する |
| R5 | 白背景は暗い体育館でまぶしい（ユーザー要望。ダーク固定からの変更） | 現地で読みにくい・まぶしい | 文字のコントラスト比を 4.5:1 以上（本文は 7:1 以上）で確保。実機で確認する（AC-008） |
| R6 | 領域内の縦横スクロールと固定列・固定見出しは、iOS Safari で挙動が機種により異なる | 固定列がずれる・スクロールが引っかかる | iOS Safari・Android Chrome の幅360pxで実機確認する。問題があれば見出し行の固定をやめる案をユーザーに相談する |
| R7 | 欠席者の名前を、名前の変更（rename）で別の枠に入れると、欠席者のまま試合に出る状態になる | 欠席者の記録と試合表が食い違う | 名前の変更時、入れる名前が欠席者のときは警告を出す（OPEN 化の Undo か、取込のやり直しで解消できる）。専用の欠席取消の操作は設けない（U-3） |
| R8 | 名簿が100名を超える試合表は取り込めなくなる | 大規模イベントで取込が拒否される | 取込前の検証で分かりやすい文言で拒否する。上限の引き上げは、次のマイグレーションで追加できる（新しい列の追加なしで team の区画を増やせないため、必要になった時点で別途検討する） |
| R9 | 旧フロントのタブが残っていると、取込・名簿保存が旧RPCで行われ、欠席者が休憩者に出る | 表示のずれ | 旧RPCは残す。配信後は再読み込みを案内する |

## 関連箇所

### 変更対象
| ファイル | クラス/メソッド | 変更内容 |
|---|---|---|
| src/domain/event/roster.ts | `Roster`（`parse`・`of`・`team1`・`team2`・チーム判定） | チーム別を廃止し、1つの一覧と欠席者の記録を持つ型に変更 |
| src/domain/event/event.ts | `Event.replaceRoster`・`isRosterMember` | 名簿の型変更に追従 |
| src/domain/event/event-snapshot.ts | `EventSnapshot.restPlayersOf` | 欠席者を除外 |
| src/domain/match-table/match-table.ts | `restPlayersOf`・`assignRestPlayer`・`namesNotIn` | 名簿引数の型変更。欠席者の除外 |
| src/domain/match-table-import/match-table-import-validator.ts・import-issue.ts・match-table-import-report.ts | `validate`・`collectWarnings`・`ImportIssueCode` | 名簿引数と名簿照合の警告（`NAME_NOT_IN_ROSTER`・`ROSTER_EMPTY_SKIPPED`）を廃止。100名超過のエラーを追加 |
| src/application/admin/event-admin-service.ts | `saveRoster`・`RosterDraft`・`SaveRosterOutcome` | 名簿の保存を廃止 |
| src/application/admin/match-table-import-service.ts | `analyze`・`commit` | 取込で名簿を自動作成（新RPC） |
| src/application/admin/match-table-edit-service.ts | `openSlot`・`findRenameWarnings`・`assignRestPlayer` | OPEN 化を新RPC経由の伝播に。欠席者の警告・除外 |
| src/application/admin/ports/admin-command-gateway.ts | `replaceRoster`・`openSlot` | 取込・OPEN伝播・復元のメソッドを追加。名簿保存は旧フロント互換のため削除または未使用 |
| src/application/admin/undo/restore-slot-name-operation.ts・restore-match-table-operation.ts | 復元操作 | OPEN伝播分の一括復元は新しい復元操作（新規追加）で行い、取込の復元で名簿も戻す |
| src/application/viewer/viewer-home-query.ts | `buildPicker`・`PickerView`・`PickerTeam` | チーム別をやめて1つの一覧 |
| src/infrastructure/supabase/snapshot-mapper.ts | `toRoster` | `roster.members`・`roster.absent` を読む。無いとき（旧形）は team1＋team2 をつなぐ |
| src/infrastructure/admin/admin-rpc-payload-serializer.ts・admin-rpc-result-mapper.ts・supabase-admin-command-gateway.ts | 新RPCの引数・戻りの変換と呼び出し | 新RPCに対応 |
| src/presentation/viewer/render-all.ts・view-text.ts・render-app.ts・render-home.ts・render-picker.ts・handlers.ts | 全コート一覧・文言・名前選択・スクロール | 行列表への置換、「今ここ」の置換、チーム見出し廃止、領域内のスクロール判定 |
| src/presentation/admin/render-admin-app.ts・render-progress.ts・render-dialog.ts・render-settings.ts・render-import.ts・render-edit.ts・settings-form.ts・handler-forms.ts・handler-actions.ts・handlers.ts・ui-state.ts・messages.ts | 運営画面 | 「今ここ」の置換、名簿欄・名簿警告の削除、取込画面の注記、OPEN 化の案内文、候補の欠席者除外 |
| src/presentation/styles/base.css・viewer.css・admin.css | 配色変数・固定色・行列表 | 白テーマ（配色表）、行列表のスタイル |
| index.html・admin/index.html | `<meta name="color-scheme">` | `light` に変更 |
| supabase/tests/database/01・03・04・05・06 | pgTAP | 新しい列・関数・`get_snapshot` に合わせて更新 |
| docs/operations-checklist.md | マイグレーション数・適用順序 | 6本→8本、適用と動作確認の手順を追記 |
| 設計書（gui-design.md・infra-interface-design.md・function-spec-*・object-design-*・ubiquitous-language.md・user-requirements.md・usecases 配下 ほか、影響分析の表に記載の38ファイル） | 各所 | 実装WFの設計同期で更新（本フェーズでは変更しない） |
| mockups/ | 白テーマ・行列表・文言 | 実装WFのモック確認で再作成 |
| 既存の試験（影響分析に記載の43ファイル） | 期待値 | 名簿の型・文言・新RPCに合わせて更新 |

### 新規追加
| ファイル | クラス/メソッド | 追加内容 |
|---|---|---|
| supabase/migrations/20261203100000_roster_absent_column.sql（名前は仮） | 列・`get_snapshot` | `absent_from_round` 列、`get_snapshot` の再定義 |
| supabase/migrations/20261203100100_rpc_import_and_open_propagation.sql（名前は仮） | 新RPC3本・`admin_assign_rest_player` の再定義 | `admin_import_match_table`・`admin_open_slot_from_round`・`admin_restore_open_slots` |
| supabase/tests/database/07_rpc_roster_import_and_open_propagation.test.sql | pgTAP | 新RPCの試験（作成・レビューまで） |
| scripts/smoke-prod-rpc.mjs | 本番の動作確認 | 試験用イベントで新RPCを1回ずつ実行して結果を表示 |
| src/domain/event/roster-extractor.ts | `RosterExtractor` | 試合表から名簿の候補（重複なし・OPEN を除く・登場順・100名上限）を作る |
| src/domain/match-table/open-propagation-plan.ts | `OpenPropagationPlan` | 起点の枠から OPEN になる枠の一覧を計算 |
| src/domain/event/absent-entry.ts（名前は仮） | `AbsentEntry` | 欠席者（名前と開始ラウンド） |
| src/application/admin/undo/restore-open-slots-operation.ts | `RestoreOpenSlotsOperation` | OPEN伝播の一括復元 |
| src/presentation/viewer/render-all-table.ts | `renderAllTable` | 行列表の描画 |
| src/presentation/styles/ （既存 viewer.css 内） | 行列表のスタイル | sticky 列・領域内スクロール |
| tests/ 配下の新規ファイル | 試験 | `RosterExtractor`・`OpenPropagationPlan`・行列表・「今ここ」が無いこと・コントラスト比の計算・新ゲートウェイ操作 |
| .aide/specs/pickleball-match-viewer/testing/manual-test-plan.md | 確認項目 | 白テーマ・行列表・名簿自動作成・OPEN伝播の実機確認項目（MT-020 以降） |

## 変更方針の詳細

### 1. 白テーマ（REQ-C-001）
- **方針**: 配色変数の再定義と `color-scheme: light` の明示。固定色の変数化。配色表とコントラスト比は上記の値
- **理由**: 既存のCSSは配色を変数で一元管理しているため、変数の置換と数か所の固定色の置換で全画面を白にできる（画面構成・文字サイズ・タップ領域は変えない。AC-006）

### 2. 「今ここ」の文言（REQ-C-002）
- **方針**: 上記の置換表のとおり。現在ラウンドの強調は色・太い枠・「▶」・`aria-current` で行う
- **理由**: ユーザーの指示は文字の削除。強調の機能と自動スクロールは残す（Q4）

### 3. 全コート一覧の行列表示（REQ-C-003）
- **方針**: 上記の構成のとおり。`render-all-table.ts` を新設し、`render-all.ts` から呼ぶ。`AllView` のデータは変えない
- **理由**: 表示データを変えず、描画だけを置き換えることで、既存の組み合わせ・休憩者の算出に影響を出さない（AC-007）。新規モジュールの追加で対応でき、既存の分岐は増えない

### 4. 名簿の自動作成（REQ-C-004）
- **方針**: 上記の規則のとおり。名簿の型を1つの一覧と欠席者の記録にし、取込は新RPCで試合表と名簿を同時に保存する
- **理由**: 現行の2回のRPC呼び出し（試合表→名簿）では、2回の間の失敗で試合表と名簿がずれるため。DB側でまとめて保存する

### 5. OPENの自動伝播（REQ-C-005）
- **方針**: 上記の規則のとおり。新RPC `admin_open_slot_from_round` と `admin_restore_open_slots` で、伝播と Undo を原子的に行う
- **理由**: 現行の `admin_open_slot` をラウンドごとに繰り返すと、途中の失敗で一部のラウンドだけ OPEN になる（AC-003 に反する）

### 6. 設計書・試験・運用文書
- **方針**: 設計書の更新は実装WFの設計同期（フェーズ7）で行う。gui-design.md 4.6 の「スクロールは縦のみ」に、全コート一覧の領域内スクロールの例外を追加する。operations-checklist.md に適用順序と本番の動作確認の手順を追記する
- **理由**: 設計書と実装の食い違いを残さないため

### 注記の記載

対応方針で示す変更箇所は、１次検討結果である。その後の影響範囲調査等により、
その範囲が変更することは当然許容される

## リファクタリング検討結果
- **検討結果**: 不要
- **理由**:
  - 新しい振る舞い（名簿の抽出、OPEN の伝播、行列表の描画、新しい Undo 操作、新RPC）は、新規クラス・新規モジュール・新規関数の追加で実現でき、既存クラスの条件分岐を増やさない（OCP を満たす）
  - 既存を変更する部分（`Roster` の型、名簿を引数に持つメソッド）は、拡張ポイントが無いためではなく、名簿の定義そのものが変わる（チーム別→1つの一覧）ための変更である。同様の変更が今後も続くと予測できる根拠は無い
  - 配色は既に CSS 変数に集約されており、今回の白テーマ化は変数の置換で済む。将来テーマを増やす場合の拡張ポイントはすでにある
  - 整理のための追加工数をかけても、今回の変更のリスクは下がらない。ユーザーからリファクタリングの要望も出ていない

## PENDING-001 への追記方針

- 実装WFで新マイグレーションを作成した時点で、`.aide/specs/pickleball-match-viewer/pending-issues.md` の PENDING-001 の対象に、次の新しい試験を追加する（既存の「対象1〜3」の項目に追記する。既存エントリの他の内容は変えない）:
  - 対象1（pgTAP）: 新規 `07_rpc_roster_import_and_open_propagation.test.sql`、および更新した 01・03・04・05・06
  - 対象3（統合試験）: 新RPC（`admin_import_match_table`・`admin_open_slot_from_round`・`admin_restore_open_slots`）に対応する、ゲートウェイ・取込・編集・Undo の統合試験
  - 追加の確認: 本番で実行した動作確認（`scripts/smoke-prod-rpc.mjs`）は代替であり、PENDING-001 の解消条件（ローカル Supabase での成功）を満たさない
- 本変更では、ユーザー判断により「DBテストを通さずに本番へ適用」するため、上記は後日、Docker が使える PC のローカル Supabase で実行する。実行して失敗した場合は、本番のデータ・RPC を直す修正を、新しい変更ワークフローで行う
