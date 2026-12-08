# 差分設計: 練習の画面（下部タブバー・名簿・対戦設定・結果入力・保存状態・成績）

> メインファイル: [delta-design.md](./delta-design.md) の「修正対象の差分設計」「新規追加の設計」より分割。対応要求: REQ-C-005〜014（AC-020〜069）。画面の仕様は delta-gui-design.md（G-4〜G-9）、型の詳細は delta-object-design.md（O-4-3〜O-4-5・O-4-9）。ドメイン・同期・RPC は変更しない。

## 新規

### N-1. `src/presentation/admin/icon-button.ts`
delta-object-design.md O-4-3 のとおり。`renderIconButton({ icon, label, id, action, data, expanded? })`: `<button type="button" class="icon-btn" id aria-label data-action data-* [aria-expanded]>` の中に `aria-hidden="true" focusable="false"` のインラインSVG（`viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"`）。絵（歯車・鉛筆・ゴミ箱）は線だけの単純な図形（`path`・`circle`・`line`）で作り、`innerHTML` は使わない。SVG 要素は `createElementNS` で作る（`dom.ts` の `h` は HTML 要素を作る関数のため、SVG は このファイル内の小さな補助関数で作り、できた `SVGElement` を `h('button', props, [svg])` の子として渡す。`h` の `children` は `readonly Node[]` なので型が合う。`dom.ts` は変更しない）。`attrs` の名前は `on` で始まる属性を `h` が拒否するため使わない。

### N-2. `src/presentation/admin/render-practice-controls.ts`
`render-practice-settings.ts` から `renderSwitch`・`renderMemberButtons`・`ALLOWED_TEXT`・`FORBIDDEN_TEXT` をそのまま移す（シグネチャ・DOM・属性は変更しない）。

### N-3. `src/presentation/admin/render-practice-member-setting.ts`
`render-practice-settings.ts` の `renderMemberSetting` を移して `renderMemberSetting({ member, setting, others, error })` とする（O-4-5）。見出し `<h3 class="card-title">〈名前〉さんの設定</h3>`・対称性の注記（`SYMMETRY_NOTE`）・「ペアの種類」3スイッチ・「この人とはペアにしない」「この人とは対戦させない」「この人とは必ずペアにする」の各ボタン列・「固定ペアを解除」は現在と同じ。変更点: ①`others` は名簿の全員（本人を除く。AC-078）②`PARTNER_ABSENT_NOTE`（相手は不参加のため…）を出さない（AC-045）③`error` があれば `<p class="err small" id="practice-settings-error" role="alert">` を見出しの直後に出す（AC-040）。

## 変更 1: `src/presentation/admin/render-practice.ts`

### before
`VIEWS`（名簿・試合・対戦設定・成績）・`renderTabs(current)`（`.practice-tabs` の `chip` ボタン列）・`renderStandingsPanel`（表＋注記＋「練習の記録をすべて消す」）・`renderBody`（roster: `{roster, ui}`、settings: `{rules, roster, settings, ui}`）・`renderPractice`（`renderSaveStatus({ syncState, loadStatus, clearFailed })`・スケルトン時は `[skeleton, status]`・通常時は `[renderTabs, panel, status]`）。

### after
- `VIEWS`・`renderTabs` を削除（下部タブバーは render-admin-app.ts が `renderBottomTabBar(PRACTICE_TAB_ITEMS, …)` で出す）。
- `renderStandingsPanel(model)`: `[renderStandings(...), <p class="sub small">注記</p>]`（全消去ボタンを削除。`h('div', { class: 'practice-standings-panel' }, …)` のまま）。
- `renderBody`: `roster` → `renderRoster({ roster: record.roster, settings: record.settings, ui })`、`settings` → `renderSettings({ rules: record.matchups })`。
- `renderPractice`: `const status = renderSaveStatus({ syncState: model.syncState, loadStatus: model.loadStatus })`（`HTMLElement | null`）。スケルトン時 `[skeleton, ...(status === null ? [] : [status])]`、通常時 `[panel, ...(status === null ? [] : [status])]`。`panel` は従来の `div.practice-panel#practice-panel`（`role="tabpanel"`・`aria-labelledby="practice-tab-<view>"`。下部タブバーの練習項目が `id="practice-tab-<view>"` を持つ）。
- `PracticeRenderInput` は変更なし。

### 変更理由
REQ-C-005（AC-023）・REQ-C-013・014。切替ボタン列と全消去ボタンを廃止し、保存状態バーを空にできるようにする。

## 変更 2: `src/presentation/admin/render-tab-bars.ts`（新規）の練習項目の補足
`PRACTICE_TAB_ITEMS` の `action` 項目は `domId`（`practice-tab-play`・`practice-tab-roster`・`practice-tab-settings`・`practice-tab-standings`）と `controls`（`practice-panel`）を持ち、`renderBottomTabBar` は `id`・`aria-controls` に反映する（現在の `.practice-tabs` のボタンと同じ id を引き継ぎ、`aria-labelledby` が成立する）。`BottomTabItem` の `action` 型に `readonly domId?: string; readonly controls?: string` を持つ（delta-object-design.md O-4-2 の型への追加）。

## 変更 3: `src/presentation/admin/render-practice-roster.ts`

### before
`RosterRenderInput = { roster, ui }`。`renderMemberRow(member)`: `li.practice-member` に `[renderParticipationToggle, span.practice-name, span.badge, button.btn.secondary「修正」, button.btn.secondary「削除」]`。`renderBulk(empty)`（「全員を参加」「全員を不参加」）。`renderRoster`: `[追加フォーム, CSV取込, renderBulk, 人数, ul.practice-member-list]`。

### after
- `RosterRenderInput = { roster, settings: MemberSettingsBook, ui }`。
- `renderMemberRow(member, input)`: `li.practice-member-item` の中に `div.practice-member`（行）と、その人の⚙が開いているとき（`ui.settingsMemberId === member.id.value`）だけ `renderMemberSetting({ member, setting: settings.get(member.id), others: roster.members のうち本人以外, error: ui.settingsError })`。行の中身: `[renderParticipationToggle(member), span.practice-member__text[span.practice-name, span.badge], ⚙, ✐, ゴミ箱]`。3つは `renderIconButton`:
  | icon | id | action | data | label | expanded |
  |---|---|---|---|---|---|
  | gear | `practice-member-gear-<id>` | `practice-settings-open` | `data-member` | `<名前>の対戦設定` | `ui.settingsMemberId === id` |
  | pencil | `practice-member-edit-<id>`（現行の id を維持） | `practice-member-edit-start` | `data-member` | `<名前>を修正` | なし |
  | trash | `practice-member-remove-<id>`（同） | `practice-member-remove` | `data-member` | `<名前>を名簿から削除`（現行の文言を維持） | なし |
- 修正中の行（`renderEditRow`）は変更しない（`li.practice-member.editing`）。
- `renderBulk` を削除。`renderRoster` は `[追加フォーム, CSV取込, 人数, ul.practice-member-list]`。
- `PracticeMember` の性別バッジ（`describeGender`）は残す（AC-032 の行の幅は CSS で調整）。

### 変更理由
REQ-C-006〜008・010（AC-026〜041・047・048・078）。

## 変更 4: `src/presentation/admin/participation-toggle.ts`

### before
`<button class="toggle|toggle on" text="✓ 参加"|"不参加" role="switch" aria-checked aria-label="<名前>の参加" id data-action data-member>`。

### after
同じ属性（`type`・`role="switch"`・`aria-checked`・`aria-label`・`id="practice-participation-<id>"`・`data-action="practice-participation"`・`data-member`）。`text` を持たず、子として `span.toggle__track[aria-hidden="true"]` の中に `span.toggle__thumb`（参加のときだけ文字「✓」）を入れる。クラスは `toggle`（参加のとき `toggle on`）。`renderParticipationToggle(member)` のシグネチャは変更なし。

### 変更理由
REQ-C-006（AC-026〜028）。文字の入れ替えをやめ、つまみの位置と ✓ で状態を示す。

## 変更 5: `src/presentation/admin/render-practice-settings.ts`

### before
`SettingsRenderInput = { rules, roster, settings, ui }`。`renderSwitch`・`renderMatchups`・`renderMemberButtons`・`renderMemberSetting`・`renderMembers`（人を選ぶ列＋開いた人の設定）・`KEPT_NOTE`・`PARTNER_ABSENT_NOTE`・`ERROR_ID`。`renderSettings` は `[エラー, renderMatchups, renderMembers, KEPT_NOTE]`。

### after
`SettingsRenderInput = { rules: MatchupRules }`。`renderMatchups`（`renderSwitch` は render-practice-controls.ts から import）だけを残し、`renderSettings` は `<section class="practice-settings">` の中に `renderMatchups(input.rules)` だけを置く。`renderMembers`・`renderMemberSetting`・`renderMemberButtons`・`KEPT_NOTE`・`PARTNER_ABSENT_NOTE`・`ERROR_ID` と、不要になる import（`MemberId`・`MemberSetting`・`MemberSettingsBook`・`PAIR_KINDS`・`PracticeMember`・`PracticeRoster`・`describePairKind`・`messageOfPracticeError`・`PracticeUiState`）を削除する。`PRIORITY_NOTE` は残す。

### 変更理由
REQ-C-009（AC-042〜045）。

## 変更 6: `src/presentation/admin/render-practice-round.ts`

### before
`renderSide(input, match, side)`（ペアの名前＋ドラムロール）・`matchStatusText`・`renderMatch`: `div.card.practice-match.court-card` に `[div.practice-match-head[court-badge, badge(結果状態), 「結果を消す」], renderSide(A), p.practice-vs, renderSide(B)]`。

### after
- 定数 `RECORDED_TEXT`・`NO_RESULT_TEXT`・`DRAW_TEXT` と `matchStatusText` を削除。「結果を消す」ボタンの生成を削除。
- `renderPair(input, pair)`: 各人を `renderName` で作り、`div.practice-pair`（縦に2行。区切りの「・」を出さない。入れ替え中は各 `renderName` が `name-button` になる）。`renderSide` は廃止し、次の2関数に分ける: `renderPairBlock(input, match, side)` → `div.practice-side[data-side][aria-label=pairLabel]` の中に `renderPair`、`renderDrum(input, match, side)` → `createDrumRoll({ label: 'ペア<side>の得点', value, reducedMotion, onCommit })`（`match.id` が null のときは何も出さない。現行と同じ）で `roll.element.dataset['side'] = side`。
- `renderMatch`: `div.card.practice-match.court-card[data-match-court]` に `[div.practice-match-head[span.court-badge], div.practice-score-row[renderPairBlock(A), renderDrum(A)?, p.practice-vs「vs」, renderDrum(B)?, renderPairBlock(B)]]`。`div.practice-score-row` は CSS グリッドで5つの部品を1行に並べる（delta-design-styles.md S-5）。
- `renderRoundCard`・`RoundCardInput`・`ScoreCommit` の型は変更なし。休みの人・最新ラウンドの操作（作り直し・入れ替え・取消）は変更なし。

### 変更理由
REQ-C-011・012（AC-049〜059）。ドラムロールの内部（`drum-roll.ts`）は触れない（AC-054）。

## 変更 7: `src/presentation/admin/render-save-status.ts`・`practice-messages.ts`

### before
`renderSaveStatus(input): HTMLElement`。`SaveStatusInput = { syncState, loadStatus, clearFailed? }`。成功時も `div.save-status[role=status]`（「保存しました」「送信しています…」「読み込んでいます…」）を返す。`SAVE_TEXT = { saved, sending, loading, loadFailed, awaitingLogin, clearFailed }`。

### after
- `renderSaveStatus(input): HTMLElement | null`。`SaveStatusInput = { syncState, loadStatus }`。順序: ①`loadStatus === 'Failed'` → 読み込み失敗の `role="alert"` バー（現行と同じ）②`syncState.kind === 'Rejected'` → 拒否のバー（現行と同じ）③`Pending` → `status(messageOfPending(count), [再送する])`（現行と同じ）④`AwaitingLogin` → `status(SAVE_TEXT.awaitingLogin)`（現行と同じ）⑤`Sending`・`Saved` → `null`（`loadStatus` が `Loading` のときも null）。`clearFailed` の分岐を削除。
- `SAVE_TEXT = { loadFailed, awaitingLogin }`（`saved`・`sending`・`loading`・`clearFailed` を削除。`messageOfPending`・`messageOfRejected` は変更なし）。

### 変更理由
REQ-C-013（AC-060〜064）。**設計判断 D-S1**: 「送信しています…」「読み込んでいます…」も成功の途中の状態なので出さない（要件は「うまくいっているときは何も出さない」。approach.md の「差分設計で確認する」への回答）。再送の途中でバーが消え、失敗すれば未送信に戻って再表示される。

## 変更 8: `src/presentation/admin/practice-ui-state.ts`

### before
`PracticeView = 'roster' | 'play' | 'settings' | 'standings'`。`clearConfirmOpen`・`clearBusy`・`clearFailed`。`createPracticeUiState()` の `view: 'play'`。

### after
```ts
/** 練習の下部タブバーの並び（左から）。型・並び・記憶の検証・画面の項目の一覧の唯一の定義。 */
export const PRACTICE_VIEWS = ['play', 'roster', 'settings', 'standings'] as const;
export type PracticeView = (typeof PRACTICE_VIEWS)[number];
```
`clearConfirmOpen`・`clearBusy`・`clearFailed` を削除（型・初期値）。`settingsMemberId` のコメントを「名簿の⚙で個人設定を開いている人（なければ null）」に変える。初期値 `view: 'play'` は変更なし。

### 変更理由
REQ-C-005（並び 試合→名簿→対戦設定→成績。AC-020）・REQ-C-014。

## 変更 9: `src/presentation/admin/handler-practice.ts`

### before
`VIEWS`（配列）・`switchView`（view を更新し、成績なら取得開始、それ以外は停止）・`dispatchRoster`（`practice-participation-all/none`）・`dispatchPlay`（`practice-clear-result`）・`dispatchSettings`（`practice-settings-open` は `data-other`）・`closeClearConfirm`・`confirmClear`・`dispatchStatus`（`practice-clear-open/cancel/confirm`）・`runAsync`（`clearBusy = false`）。

### after
- `PRACTICE_VIEWS` を import（`VIEWS` を削除）。`practice-view`: `view` を検証し `ctx.ui.practice.view = view; ctx.rerender();`（成績の取得の開始・停止は `syncStandingsRefresh` が描き直しの中で行う）。`switchView` を削除。
- `export function syncStandingsRefresh(ctx: ActionContext, route: AdminRoute): void`: `route === 'practice' && ctx.ui.practice.view === 'standings'` のときだけ、タイマーが動いていなければ `startStandingsRefresh(ctx)`（開いたとき1回取得＋30秒ごと）。そうでなければ `stopStandingsRefresh()`。`stopStandingsRefresh`・`STANDINGS_REFRESH_MS` は従来どおり export。
- `dispatchRoster` から `practice-participation-all/none` を、`dispatchPlay` から `practice-clear-result` を、`dispatchStatus` から `practice-clear-open/cancel/confirm` を削除。`closeClearConfirm`・`confirmClear` を削除。`runAsync` の `clearBusy = false` を削除。
- `dispatchSettings` の `practice-settings-open`: `memberIdOf(element.dataset['member'])`（`data-other` から変更）。
- 不要になる import（`setAllParticipation`・`clearResult`）を削除。

### 変更理由
REQ-C-005・007〜010・012・014。成績の定期取得を、下部画面の切替・上部タブの切替・ログアウトのどれでも止まるようにする（1か所の同期で判定。影響分析の「`stopStandingsRefresh` の呼び出し漏れ」への回答）。

## 変更 10: `src/presentation/admin/handler-practice-roster.ts`・`handler-practice-play.ts`

### before
roster: `setAllParticipation(ctx, participating)`。`removeMember(ctx, id)` は編集中の人なら編集を閉じる。play: `clearResult(ctx, matchId)`。

### after
- roster: `setAllParticipation` を削除。`removeMember` は、削除した人の⚙のパネルが開いていれば閉じる（`practice.settingsMemberId === id.value` なら null にし、`settingsError` も null）。
- play: `clearResult` を削除。`commitScore`・`startRound`・`redoRound`・`startSwap`・`pickSwap`・`cancelSwap` は変更なし。
- `handler-practice-settings.ts` は変更なし（`openMemberSettings` は ID だけを受け取る。名簿の全員の ID を受け付ける）。

### 変更理由
REQ-C-010・012（AC-047・056）。名簿から外れた人の設定パネルを残さない。

## 追補: 名簿から削除した人の表示と結果入力の補足 （設計同期。Step11 動作確認 NG の差し戻し D-044〜D-046 と、ウェーブ実装中の設計との差。詳細は design-sync-log.md の DS 番号）

### 変更 6 の追補: render-practice-round.ts
- 名前の表示は 名簿 → formerNames（名前の控え）→「（削除した人）」の順（DS-1・DS-4）。`RoundCardInput` に任意の `formerNames` を足し、render-practice-play.ts が `record.formerNames` を渡す。ID（UUID・合成 ID）は画面に出さない。
- 「（削除した人）」は控えが無い場合（旧キャッシュなど）の代替表示として残す（D-044。`displayName(roster, id)`）。入れ替えモードの名前ボタン・休みの表示も同じ関数を通る。
- 内部補助 `present`（null 除去）を追加（DS-15）。
- AC-052「名前のところだけが最大2行まで折り返す」: 名前を省略しないことを優先する。長い名前（幅 360px で約5文字超）は3行以上になりうる（DS-9。delta-design-ac-decisions.md D-C1 のとおり。PENDING で要件との差を管理）。
- 公開ページ（src/presentation/viewer）は get_practice_view の名前（控え）をそのまま使い、名簿との突き合わせで例外にならないため変更しない。
