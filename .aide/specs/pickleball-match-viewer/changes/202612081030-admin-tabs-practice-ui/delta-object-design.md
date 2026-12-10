# 差分設計（オブジェクト設計）: 運営ページの上部タブ化と練習の画面の整理

> 変更WF 202612081030-admin-tabs-practice-ui / object-design (aide-powers skill) の delta モード。対象: application/admin・infrastructure/admin・presentation/admin。ドメイン層（src/domain/**）は変更しない。既存の object-design-admin-page-application.md・object-design-admin-page-infrastructure.md は変更しない（反映は Step12）。
> SOLID・テスタビリティの確認結果は末尾の O-9 に記載。

## O-1. 新規ポート BottomScreenMemory（application 層）

### after（新規）
- ファイル: `src/application/admin/ports/bottom-screen-memory.ts`
- 役割: 「練習」「交流戦」それぞれで最後に開いていた下部画面の名前を、チームごとに端末へ保存・読み出す窓口。入力: チームID・タブ・画面名。出力: 画面名または null。責務外: 画面名が正しいかの判定（画面側が許可リストで判定する。application 層は presentation の型を知らない）。
```ts
/** 記憶の対象のタブ（`DisplayMode` の選べる値と同じ綴り）。 */
export type MemoryTab = 'practice' | 'match';

/** タブごとの下部画面の記憶（端末だけ。チームごと）。全メソッドは例外を送出しない。 */
export interface BottomScreenMemory {
  /** 記憶した画面名を返す。未保存・保存領域なし・壊れた内容は null。 */
  load(teamId: string, tab: MemoryTab): string | null;
  /** 画面名を保存する。保存できなくても何もしない（記憶なしとして動く）。 */
  save(teamId: string, tab: MemoryTab, screen: string): void;
}
```
- 不変条件: `save` した値は、同じ端末で同じ `teamId`・`tab` の次の `load` が返す（保存領域が使える間）。別チーム・別タブの値は影響しない（AC-014・AC-077）。
- テスト観点: 保存→読み出し／チームごとに独立／タブごとに独立／未保存は null／別端末は引き継がない（端末の保存領域にだけ持つことの確認は実ブラウザの localStorage で行う）。

### 変更理由
REQ-C-003。サーバーのテーブル・RPC・公開ページに手を入れずに、端末だけの記憶を持つため（C-7）。既存の `AdminTokenStore`・`PracticeStateCache` と同じ「ポート＋localStorage 実装」の作法に揃える（DIP・OCP: 保存先の差し替えは実装の追加で行える）。

## O-2. 新規 LocalStorageBottomScreenMemory（infrastructure 層）

### after（新規）
- ファイル: `src/infrastructure/admin/local-storage-bottom-screen-memory.ts`
- 型: `class LocalStorageBottomScreenMemory implements BottomScreenMemory`。コンストラクタ: `(storage: Storage | null, logger: Logger)`（`LocalStorageAdminTokenStore` と同じ。保存領域が使えない環境では呼び出し側が null を渡す）。
- 定数: `export const BOTTOM_SCREEN_STORAGE_KEY = 'pickle.admin.bottomScreen.v1'`（版数付き）。保存形式は JSON `{ "<teamId>": { "practice"?: "<画面名>", "match"?: "<画面名>" } }`。**入力途中の文字・スクロール位置は保存しない**（画面名だけ。REQ-C-003 の範囲）。PIN・トークンは保存しない。
- `load(teamId, tab)`: 保存領域なし・未保存・読み取り失敗・JSON が壊れている・形が違う（オブジェクトでない・値が文字列でない・文字数が20を超える）ときは null。壊れた内容は削除しない（他チームの記憶を巻き込まないため。次の `save` で正しい形に上書きされる）。ログには理由の種別だけを出す。
- `save(teamId, tab, screen)`: 読み出して該当の位置だけを書き換えて書き戻す（他チーム・他タブの値は保つ）。画面名が20文字を超えるときは何もしない。容量超過・保存無効は握りつぶしてログ（警告）に種別だけ出す。
- 内部状態: 読み出した内容は変えずに毎回 `storage.getItem` から読む（別タブの変更に追従。件数は端末のチーム数だけで小さい）。キャッシュは持たない（YAGNI。描き直しごとの呼び出しは、画面側が「値が変わったときだけ `save`」とするため頻度が低く、`load` も1回の描き直しで1〜2回）。
- テスト観点（実ブラウザの `localStorage`。`local-storage-admin-token-store.browser.test.ts` と同じ流儀）: 保存→読み出し／チーム別・タブ別の独立／未保存は null／壊れた JSON・型違い・長すぎる値は null／`storage === null` で例外を出さない／書き込みの失敗（容量超過を起こせる環境でなければ、`Storage` を `setItem` が例外を投げる実装に差し替えた本物の `Storage` 互換オブジェクト）で `save` が例外を出さない。

### 変更理由
O-1 の端末内実装。保存領域が使えないときも運営操作に影響しない（記憶なしとして動く）既存の作法を踏襲する。

## O-3. ModeService の変更（application 層）

### before（`src/application/admin/mode-service.ts`）
- `select(mode)`: サーバーへ保存し、**成功したときだけ**現在のモードを更新する。失敗は結果で返す。
- `restore(mode, displayName)`: サーバーが返したモードで置き換える。ログアウトも `restore('unselected')` で戻す。
- `restoreFromServer(reader, teamId): Promise<boolean>`: モードを置き換えたとき true。取得に失敗したときは未選択のまま（モード選択画面へ）。

### after（public メソッド一覧）
| メソッド | シグネチャ | 変更 | 責務（役割定義との対応） |
|---|---|---|---|
| `current` | `(): DisplayMode` | なし | 現在のモード（画面の上部タブの選択） |
| `restore` | `(mode: DisplayMode, displayName?: string): void` | 意味を明確化 | サーバーが返したモード（ログイン応答）で置き換える。保存待ちの選択・取得失敗の印を捨てる。世代を進める |
| `reset` | `(): void` | **新規** | ログアウト・トークン無効で未確定（`unselected`・表示名なし）に戻す。保存待ちの選択・取得失敗の印を捨て、世代を進める。従来の `restore('unselected')` の呼び出しをこれに置き換える |
| `teamName` | `(): string` | なし | — |
| `loadFailed` | `(): boolean` | **新規** | 再読み込み時のモード取得に失敗し、まだモードが決まっていないか（画面が「タブで選んでください」を出す判定） |
| `restoreFromServer` | `(reader: TeamReader, teamId: TeamId): Promise<RestoreResult>` | **戻り値の型を変更** | 再読み込み時にサーバーのモードと表示名を取得する（下記） |
| `select` | `(mode: SelectableMode): Promise<ModeOutcome>` | **意味を変更** | 画面のモードを**先に**切り替え（同期。戻り値の Promise を待たなくてよい）、サーバーへ保存する。失敗しても画面のモードは戻さない |
| `selectInitial` | `(): Promise<ModeOutcome \| null>` | **新規** | モードが未選択のときだけ「練習」を選ぶ（初回ログイン。AC-016）。すでに選ばれていれば何もせず null |
| `flush` | `(): Promise<ModeOutcome>` | **新規** | 保存できていない選択があれば、もう一度保存する（通信回復後の反映。AC-076）。なければ成功を返す |
| `hasUnsynced` | `(): boolean` | **新規** | 保存できていない選択があるか |
```ts
/** `restoreFromServer` の結果。 */
export type RestoreResult =
  | 'Restored'            // サーバーのモード（練習・交流戦）で置き換えた
  | 'ConfirmedUnselected' // サーバーが「未選択」と確認できた（初回の自動選択の条件）
  | 'Unchanged'           // 取得中にログアウト・再ログイン・自分での選択があったため置き換えなかった／チームが見つからない
  | 'Failed';             // 取得に失敗した（自動選択しない）
```
- `ModeOutcome`（`{ ok: true; mode } | { ok: false; error }`）の形は変えない。意味: `ok: true`＝サーバーへ保存できた。`ok: false`＝画面のモードは切り替わっているが保存できていない（`error` は種別が分かる `AdminOperationError`）。
- 内部状態の追加: `desired: SelectableMode | null`（保存が必要な最新の選択。保存できたら null）、`inflight: Promise<ModeOutcome> | null`（実行中の保存）、`failedToLoad: boolean`。
- `select(mode)` の処理: ①`this.mode = mode; this.desired = mode; this.failedToLoad = false;`（ここまで同期。`async` 関数にせず、`flush()` の Promise を返す普通の関数にして、呼び出した瞬間に `current()` が変わることを保証する。`selectInitial` も同様に、未選択のときは同期部分で `select('practice')` を呼ぶ）②`flush()` を返す。
- 世代（`generation`）の扱い: `restore`・`reset` は `generation` を進めるとともに、**`desired = null`・`inflight = null` にして実行中の保存を切り離す**。`drain()` は開始時の世代を覚え、`await` から戻るたびに世代が変わっていないかを確かめる。変わっていたら、共有の状態（`desired`・`inflight`・`mode`）に一切触れずに `{ ok: false, … }`（結果は呼び出し元が使わない）で終わる（再ログイン直後に始めた新しい `select` の保存を、切り離された古い保存が中断したり、古い結果で上書きしたりしないため）。
- `flush()` の処理: 実行中の保存があればその Promise を返す。保存待ちがなければ `{ ok: true, mode }` を返す。そうでなければ `inflight = drain()` を作る。**`inflight = null` は `drain()` の中で、最後の `desired === null` の判定と同じ同期の区間（`await` を挟まない）に行う**（成功で抜けるときも、失敗で返るときも。判定から null にするまでの間に別の `select` が `flush` を呼んで、終わりかけの保存の結果を受け取ってしまう隙間を作らないため）。
- `drain()`: `while (desired !== null)`: `target = desired` → `executor.run(token => gateway.setMode(token, target))`。成功し、かつ世代が変わっておらず `desired === target` なら `desired = null`（保存中に別のタブが押されて `desired` が変わっていたら、そのまま次の周回で最新を保存する）。失敗は `AdminOperationError`（種別だけをログ。値は出さない）にして `{ ok: false, error }` で返す（`desired` は残す）。世代が変わっていたら（ログアウト・再ログイン）保存を打ち切り、結果は破棄する。
- `restoreFromServer` の処理（世代の判定は従来どおり）: 取得できたら表示名を更新。`team === null` → `Unchanged`。`this.mode !== 'unselected'`（画面側で選択済み）または `desired !== null` → `Unchanged`。`team.mode === 'unselected'` → `ConfirmedUnselected`。それ以外 → `this.mode = team.mode` で `Restored`。取得に失敗したら、世代が同じで `this.mode === 'unselected'` のときだけ `failedToLoad = true` にして `Failed`（自動選択はしない）。`failedToLoad` は、`restore`・`reset`・`select` で false に戻る。
- 事前条件・事後条件: `selectInitial` の事前条件は「サーバーのモードが未選択と確認できていること」（呼び出し元の責任: ログイン応答が `unselected`、または `restoreFromServer` が `ConfirmedUnselected`）。`restoreFromServer` が `Failed` のときは呼ばない（本番の交流戦を上書きしないため）。
- エラーハンドリング: 例外を送出しない（従来どおり）。`TokenRejected`・`NotLoggedIn` は実行器がセッションへ反映し、`session-lifecycle` が `reset()` を呼ぶため、この保存待ちは世代で破棄される。それ以外（`Communication`・`ServiceUnavailable` など）は保存待ちとして残し、`flush` で再試行する。
- テスト観点（`tests/application/admin/mode-service.browser.test.ts`。実サービス寄り: `AdminCommandGateway` はテスト用の本物の実装クラス〔`setMode` を成功・失敗・遅延させられる〕を渡し、スタブの代替は設けない）: ①`select` は保存の完了を待たずに `current()` が変わる ②保存失敗でも `current()` は戻らず `hasUnsynced()` が true ③`flush` で再保存し成功すると `hasUnsynced()` が false ④保存中に別のタブを選ぶと最後の選択だけが保存される ⑤`reset`・`restore` で保存待ちが消え、遅れて終わった保存が結果を反映しない ⑥`selectInitial` は未選択のときだけ練習を選び、選択済みなら null ⑦`restoreFromServer` の4結果 ⑧取得失敗のとき `loadFailed()` が true で `selectInitial` を呼ばない限りモードは `unselected` のまま ⑨トークン無効のとき例外を出さず `ok:false`。

### 変更理由
REQ-C-001・002・004・AC-076。モードを上部タブと同じ1つの値にし、通信できなくても画面は切り替わり、サーバーへの反映は通信回復後に行うため。初回のモード確認に失敗したときに自動選択すると、本番の `kpc-yokohama`（交流戦）を練習で上書きするおそれがあるため、確認できたときだけ自動選択する（approach.md の方針）。SOLID: ModeService は「現在のモードの保持とサーバーへの保存」の1責務のまま（画面の移動・記憶は持たない。S）。保存先は既存の `AdminCommandGateway` に依存し続ける（D）。

### インターフェース影響（呼び出し元は Grep 済み。詳細は delta-design.md「インターフェース影響サマリ」）
`select`: handler-actions.ts（`selectMode` を廃止し、新規 handler-tabs.ts の `switchTab` が呼ぶ）／`restore('unselected')`: session-lifecycle.ts・handler-actions.ts（`performLogout`）→ `reset()` へ／`restoreFromServer` の戻り値: main.ts／`SessionLifecycleDeps.mode`: `Pick<ModeService, 'restore'>` → `Pick<ModeService, 'reset'>`／`AdminServices.mode`（handler-support.ts）は型が `ModeService` のまま（公開メソッドの追加のみ）。

## O-4. 画面側の新規モジュール（presentation 層）

### O-4-1. screen-memory.ts（記憶の橋渡し）
- ファイル: `src/presentation/admin/screen-memory.ts`（新規。関数だけ。クラス化しない: 状態を持たない変換と呼び出しの組み合わせで、拡張点がない。YAGNI）
- 役割: ポート `BottomScreenMemory` が返す画面名（文字列）を、画面側の許可リストで検査して型にする。許可されない値は「記憶なし」として既定に戻す（localStorage が書き換えられても無視。システム要件の入力検証）。
```ts
import type { BottomScreenMemory } from '@/application/admin/ports/bottom-screen-memory';
import type { DisplayMode } from '@/domain/team/display-mode';
import { ADMIN_TAB_ROUTES, type AdminRoute, type MatchScreenRoute } from '@/presentation/admin/routing';
import { PRACTICE_VIEWS, type PracticeView } from '@/presentation/admin/practice-ui-state';

/** 交流戦の記憶した下部画面。なければ・許可外なら 'progress'（AC-075）。 */
export function rememberedMatchScreen(memory: BottomScreenMemory, teamId: string | null): MatchScreenRoute;
/** 練習の記憶した下部画面。なければ・許可外なら 'play'（AC-075）。 */
export function rememberedPracticeView(memory: BottomScreenMemory, teamId: string | null): PracticeView;
/**
 * 現在の下部画面を記憶する。モードが練習なら route が 'practice' のときに `practiceView` を、交流戦なら route が5タブのどれかのときにその route を保存する。
 * 直前に保存した値と同じなら書かない。モードが未確定（unselected）・route が events・login のときは何もしない。
 */
export function rememberScreens(memory: BottomScreenMemory, teamId: string | null, mode: DisplayMode, route: AdminRoute, practiceView: PracticeView): void;
```
- 内部状態: **持たない**（モジュール大域の可変状態は試験を互いに汚染するため）。`rememberScreens` は、保存する前に `memory.load(teamId, tab)` で読み、画面名が違うときだけ `memory.save` を呼ぶ（描き直しごとに書き込まない。読み出しは localStorage の小さな JSON の解析1回）。`teamId === null`（未ログイン）は何もしない。
- テスト観点: 許可外の値は既定／既定は progress・play／保存は変わったときだけ（書き込み回数を実ブラウザの localStorage の setItem 呼び出しを数える本物の `Storage` 互換オブジェクトで確認）／モード未確定・events では書かない。

### O-4-2. render-tab-bars.ts（上部タブと下部タブバー）
- ファイル: `src/presentation/admin/render-tab-bars.ts`（新規。関数だけ）
```ts
/** 上部タブ（練習・交流戦）。mode が 'unselected' のときはどちらも未選択。 */
export function renderTopTabs(mode: DisplayMode): HTMLElement;
/** 下部タブバーの1項目。`link` は交流戦（ハッシュ移動）、`action` は練習（`data-action` で状態を切り替える）。 */
export type BottomTabItem =
  | { readonly id: string; readonly icon: string; readonly text: string; readonly kind: 'link'; readonly href: string }
  | { readonly id: string; readonly icon: string; readonly text: string; readonly kind: 'action'; readonly action: string; readonly data: Readonly<Record<string, string>>; readonly domId?: string; readonly controls?: string };
/** 下部タブバー。交流戦と練習で同じ関数・同じ見た目（項目の一覧と ariaLabel だけを変える。AC-021）。 */
export function renderBottomTabBar(items: readonly BottomTabItem[], currentId: string, ariaLabel: string): HTMLElement;
/** 交流戦の5項目（進行・編集・取込・設定・共有）。 */
export const MATCH_TAB_ITEMS: readonly BottomTabItem[];
/** 練習の4項目（試合・名簿・対戦設定・成績）。 */
export const PRACTICE_TAB_ITEMS: readonly BottomTabItem[];
```
- `renderTopTabs`: `<nav class="top-tabs" role="tablist" aria-label="表示の切替">` に `<button type="button" class="top-tab" role="tab" aria-selected data-action="switch-tab" data-mode>`×2。選択中は `.on`。
- `renderBottomTabBar`: `<nav class="tabbar" role="tablist" aria-label>`。`link` は従来どおり `<a role="tab" href aria-selected>`、`action` は `<button type="button" role="tab" aria-selected data-action data-*>`。各項目は `<b aria-hidden>` のアイコン＋文字。選択中は `.on`。
- `PRACTICE_TAB_ITEMS` は `PRACTICE_VIEWS`（practice-ui-state.ts。並びの唯一の定義）を `map` して作り、各画面のアイコンと文字は `Record<PracticeView, { icon: string; text: string }>`（網羅を型で保証）から引く（並び・要素の二重定義を避ける。画面を足すときは `PRACTICE_VIEWS` と `Record` の2か所を直せば型エラーで漏れに気づける）。`MATCH_TAB_ITEMS` も同様に `ADMIN_TAB_ROUTES` から `Record<MatchScreenRoute, …>` で作る。
- 既存の `render-admin-app.ts` の `TAB_LABELS`・`tabBar` を、この関数と定数へ移す（render-admin-app.ts を肥大化させない。S）。
- テスト観点: AC-001〜003・020〜023（役割・属性・並び・選択表示）。

### O-4-3. icon-button.ts（アイコンボタン）
- ファイル: `src/presentation/admin/icon-button.ts`（新規）
```ts
export type IconKind = 'gear' | 'pencil' | 'trash';
/** 見える文字を持たないアイコンボタン。`label` は `aria-label`。絵は aria-hidden のインラインSVG（viewBox 0 0 24 24。stroke=currentColor・fill=none・線幅2）。 */
export function renderIconButton(options: { readonly icon: IconKind; readonly label: string; readonly id: string; readonly action: string; readonly data: Readonly<Record<string, string>>; readonly expanded?: boolean }): HTMLElement;
```
- SVG は `document.createElementNS('http://www.w3.org/2000/svg', …)` で作る（`innerHTML` を使わない。CSP・XSS 対策）。`expanded` が指定されたときだけ `aria-expanded` を付ける。
- テスト観点: 3種の `aria-label`・見える文字がない・`aria-hidden` の svg・`data-*` の伝達・`expanded`。

### O-4-4. render-practice-controls.ts（練習の共通部品）
- ファイル: `src/presentation/admin/render-practice-controls.ts`（新規）。現在 `render-practice-settings.ts` にある `renderSwitch`・`renderMemberButtons` を**そのまま移す**（名簿の⚙のパネルと対戦設定の両方が使うため、循環 import を避ける。シグネチャは変えない）。
- 公開: `renderSwitch(options: { id; action; label; on; data }): HTMLElement`／`renderMemberButtons(options: { members; idPrefix; action; extra; pressed }): HTMLElement`。定数 `ALLOWED_TEXT`・`FORBIDDEN_TEXT` も一緒に移す。

### O-4-5. render-practice-member-setting.ts（名簿の⚙のパネル）
- ファイル: `src/presentation/admin/render-practice-member-setting.ts`（新規）。現在 `render-practice-settings.ts` にある `renderMemberSetting` を移して公開し、次の点を変える。
```ts
export function renderMemberSetting(options: { member: PracticeMember; setting: MemberSetting; others: readonly PracticeMember[]; error: PracticeError | null }): HTMLElement;
```
- before: `renderMemberSetting(member, setting, others)`（`others` は参加の人だけ。固定ペアの相手が不参加のとき注記 `PARTNER_ABSENT_NOTE`）。
- after: `others` は呼び出し側が「名簿の全員から本人を除いた」リストを渡す（AC-078）。`PARTNER_ABSENT_NOTE` を出さない（AC-045・C-8）。`error` があればパネルの冒頭に `<p class="err small" id="practice-settings-error" role="alert">` を出す（矛盾の理由。AC-040）。
- 変更理由: 個人設定の置き場所を名簿の⚙へ移すだけで、設定の値・保存・組み合わせへの反映は変えない（AC-039）。

### O-4-6. handler-tabs.ts（上部タブの操作）
- ファイル: `src/presentation/admin/handler-tabs.ts`（新規）。handlers.ts・handler-actions.ts の肥大化を避けるため、タブの操作とモードの保存の再試行を1か所にまとめる（S）。
```ts
/** 上部タブの操作（`data-action="switch-tab"`）。rawMode が練習・交流戦以外なら何もしない。 */
export function switchTab(ctx: ActionContext, rawMode: string | undefined): void;
/** ログイン直後・初回の自動選択のあとに、画面の移動先のハッシュを決める（モードに対応するタブの、記憶した下部画面）。 */
export function entryHash(ctx: ActionContext): string;
/** 保存できていないモードがあれば保存し直す（`online`・15秒ごと）。 */
export function retryModeSync(ctx: ActionContext): void;
/** モードの保存結果を通知欄に出す（成功は何も出さない。TokenRejected・NotLoggedIn はログイン画面へ戻るため出さない）。 */
export function reportModeOutcome(ctx: ActionContext, outcome: ModeOutcome): void;
```
- `switchTab` の処理: ①rawMode を検査（不正なら何もしない）②設定タブに未保存の変更があり（`ui.settings !== null` かつ `isSettingsDirty`）、いまのモードが交流戦で、別のモードへ移るなら、モードを変えずに DLG-8（`dialogContext = { kind: 'unsaved', destination, mode }`）を開いて終わる（確認で破棄したときだけ、`confirmDialog` が `switchTab` を呼び直す）③現在と同じモードなら、イベント管理（`#/events`）など別の画面にいるときだけ、そのタブの記憶した下部画面へ移る④違うなら `services.mode.select(mode)` を呼ぶ（画面のモードはここで切り替わる）→ `ctx.navigate(hashOf(mode))`（練習は `#/practice`、交流戦は `#/<記憶した画面>`）→ 戻り値の Promise の結果を `reportModeOutcome` へ渡す。
- `retryModeSync`: `services.mode.hasUnsynced()` が true のときだけ `services.mode.flush()` を呼ぶ。失敗時の通知は出さない（`switchTab` の失敗通知が済んでいるため、繰り返し出さない）。
- テスト観点: AC-003・006・007（保存の呼び出しが1回）・009（下部画面の切替ではモードを保存しない）・011・014・076（保存に失敗してもタブは切り替わり、通知が出る）、未保存の設定での確認（モードも画面も変わらない／破棄で切り替わる）、同じタブの再押しは保存しない、不正な `data-mode` は無視、保存失敗の通知が、タブ切替で起きる `hashchange`（`ui.notice = null` にする）で消されない（通知は保存の結果が返ったあとに出る。順序の確認）。

### O-4-7. routing.ts の変更
#### before
```ts
export type AdminRoute = 'login' | 'mode' | 'progress' | 'edit' | 'import' | 'settings' | 'share' | 'events' | 'practice';
export const ADMIN_TAB_ROUTES = ['progress','edit','import','settings','share'] as const;
export type RouteEntry = 'FreshLogin' | 'Restored';
export function parseAdminHash(hash: string, isLoggedIn: boolean, entry: RouteEntry = 'Restored', mode: DisplayMode = 'match'): AdminRoute;
// FreshLogin または mode が unselected の空・不明なハッシュ → 'mode'。それ以外 → 練習なら 'practice'、交流戦なら 'progress'
```
#### after
```ts
export type AdminRoute = 'login' | 'progress' | 'edit' | 'import' | 'settings' | 'share' | 'events' | 'practice';
export const ADMIN_TAB_ROUTES = ['progress','edit','import','settings','share'] as const;
export type MatchScreenRoute = (typeof ADMIN_TAB_ROUTES)[number];
/** ハッシュ文字列（`#/…`）を作る。 */
export function hashOfRoute(route: AdminRoute): string;
/** ハッシュが既知の画面を指しているか（反対側の画面を指すハッシュの書き換え判定に使う）。 */
export function isKnownAdminHash(hash: string): boolean;
export function parseAdminHash(hash: string, isLoggedIn: boolean, mode: DisplayMode, matchScreen: MatchScreenRoute = 'progress'): AdminRoute;
```
- `RouteEntry`・`'mode'` ルート・`#/mode` の対応を削除する。
- `parseAdminHash` の規則（上から順に最初に合うもの）:
  1. 未認証 → `login`。
  2. モードが未確定（`unselected`）→ ハッシュが既知ならその画面、なければ `progress`（本文はモードが決まるまで読み込み中を出すので、この値は描画に使われない。記憶の保存にも使われない）。
  3. モードが練習 → 常に `practice`（`#/practice` 以外のハッシュは反対側として `practice` に直す。`#/events` も含む）。
  4. モードが交流戦 → ハッシュが5タブまたは `#/events` ならその画面。`#/practice`・空・不明（旧 `#/mode`・`#/login` を含む）は `matchScreen`。
- 変更理由: モードを上部タブと同じ1つの値にし、ハッシュとモードの食い違いをモード側へ寄せる（approach.md「ハッシュとモードの食い違い」）。入口を `FreshLogin` で分ける規則は、ログイン直後に明示的に移動先を決める（`entryHash`）ため不要になる。後方互換: 旧ブックマーク `#/mode`・`#/practice` は壊れずモード側の画面を開く。
- テスト観点（`tests/presentation/admin/routing.test.ts`）: 上記4規則×ハッシュ（5タブ・events・practice・空・不明・旧 mode）×モード（practice・match・unselected）の表、未認証、`hashOfRoute`・`isKnownAdminHash`。

### O-4-8. handlers.ts・handler-actions.ts・handler-dispatch.ts・handler-support.ts の変更（概要）
- `AdminServices`（handler-support.ts）に `readonly screenMemory: BottomScreenMemory` を追加する（main.ts で組み立てる）。`DialogContext` の `unsaved` に `readonly mode?: SelectableMode` を足す（ui-state.ts）。
- handlers.ts:
  - `currentRoute()`: `parseAdminHash(location.hash, loggedIn, services.mode.current(), rememberedMatchScreen(services.screenMemory, teamId))`（`'Restored'` 引数を削除）。
  - `refresh()` に次を追加（`pressing` の判定の後。順序固定）: ①未ログインなら `restoredFor = null`・`ui.practice.view = 'play'` に戻す ②ログイン中で `restoredFor !== teamId` のとき、`ui.practice.view = rememberedPracticeView(...)` を1回だけ復元し `restoredFor = teamId` ③`route` を決め、モードが確定していて `isKnownAdminHash(location.hash)` かつ `location.hash !== hashOfRoute(route)` なら `history.replaceState(null, '', hashOfRoute(route))`（履歴を増やさない） ④`rememberScreens(...)` ⑤`syncStandingsRefresh(actionContext, route)`（成績画面を表示している間だけ取得を動かし、それ以外は止める。handler-practice.ts に追加）⑥従来の `lastTabHash` 更新・`syncSettingsDraft`・`ctx.render(route)`。
  - `onCancel`: 全消去の確認の分岐を削除し `closeDialog` のみ。
  - 15秒ごとのモード保存の再試行（`onTick` で15回に1回 `retryModeSync`）と、`window` の `online` イベントでの `retryModeSync`・登録解除を追加する。`onHashChange` の設定タブ未保存の確認は変更しない（ハッシュ移動はモードを変えないため）。
- handler-actions.ts: `login` — 成功時 `services.mode.restore(outcome.mode, outcome.displayName)` の後、`ui.modeError = null` を削除し、`void services.mode.selectInitial()`（未選択のときだけ練習を選ぶ。通知は `reportModeOutcome`）→ `ctx.navigate(entryHash(ctx))`。`selectMode` を削除（`switchTab` に置き換え）。`performLogout`: `services.mode.reset()` に置き換え、`ui.modeSaving`・`ui.modeError`・`ui.practice.clearConfirmOpen` の代入を削除（`stopStandingsRefresh()` は残す）。
- handler-dispatch.ts: `case 'select-mode'` を `case 'switch-tab': switchTab(ctx, element.dataset['mode'])` に置き換える。`confirmDialog` の `DLG-8`: `dialogContext.mode` があれば `ui.settings = null; closeDialog(ctx); switchTab(ctx, dialogContext.mode)`、なければ従来どおり `navigate`。
- 既存の `handler-forms.ts`（`AdminRoute` 型の import）は型が1要素減るだけで、変更なし（確認）。`handler-support.ts` の `ActionContext` は変更なし。

### O-4-9. 練習の画面の変更（概要。詳細は delta-design-practice-ui.md）
- practice-ui-state.ts: `PracticeView` の並びを `'play' | 'roster' | 'settings' | 'standings'` にし、`PRACTICE_VIEWS` 定数（並びと検証の唯一の定義）を追加。`clearConfirmOpen`・`clearBusy`・`clearFailed` を削除。`settingsMemberId` の意味を「名簿の⚙で開いている人」に改める。
- ui-state.ts: `modeSaving`・`modeError` を削除（通知は `ui.notice` に統一）。
- 描画関数のシグネチャ: `renderPractice` は変更なし（内部で切替ボタン列と全消去ボタンを廃止）／`renderRoster({ roster, settings, ui })`（`settings: MemberSettingsBook` を追加）／`renderSettings({ rules })`（`roster`・`settings`・`ui` を削除）／`renderSaveStatus(input): HTMLElement | null`（`clearFailed` を削除）／`renderRoundCard`・`renderParticipationToggle` は引数の変更なし（DOM を変更）。

### O-4-10. main.ts の変更
- `new LocalStorageBottomScreenMemory(resolveLocalStorage(), logger)` を組み立て `services.screenMemory` に渡す。
- `onTeamLoggedIn`: `restoreFromServer` の結果が `'ConfirmedUnselected'` なら `mode.selectInitial()` を呼ぶ（通知は出さない。保存失敗は `retryModeSync` が再試行する）。`'Restored'`・`'ConfirmedUnselected'`・`'Failed'`、または表示名が変わったとき、`hashchange` を発火して描き直す（従来の判定を、真偽値から結果の種別に変える）。
- `render` に `modeLoadFailed: mode.loadFailed()` を渡す。
- session-lifecycle.ts: `mode: Pick<ModeService, 'reset'>`、ログアウト・トークン無効で `deps.mode.reset()`（`restore('unselected')` から置き換え）。下部画面の記憶は端末に残す（消さない。AC-013）。

## O-9. SOLID・テスタビリティの確認
| 観点 | 確認結果 |
|---|---|
| S | ModeService（モードの保持と保存）・BottomScreenMemory（端末の記憶）・screen-memory.ts（許可リストの検査）・handler-tabs.ts（タブ操作）・render-tab-bars.ts（タブの描画）をそれぞれ1責務に分けた |
| O | 練習と交流戦の下部タブバーは項目の一覧を渡す形に統一（新しい種類のタブバーは一覧の追加だけ）。記憶の保存先はポートの実装を足して差し替えられる |
| L | `LocalStorageBottomScreenMemory` は `BottomScreenMemory` の契約（例外を送出しない・同一キーの保存→読み出し）を満たす |
| I | `SessionLifecycleDeps.mode` は `Pick<ModeService, 'reset'>` と必要な1メソッドだけに絞る |
| D | application 層は presentation の型（画面名）を知らず、文字列だけを受け渡す。presentation は具象ではなくポートに依存し、組み立ては main.ts だけ |
| テスタビリティ | スタブ・ダミー実装を使わない。localStorage は実ブラウザ、モードの保存はテスト用の本物の実装クラス（設定可能なゲートウェイ）、描画は実 DOM で確認する。モードの保存の世代・並行は ModeService 単体で判断を外部アクセスから分離している |
| 依存方向（eslint の import 規則） | presentation → application のポート、infrastructure → application のポート。domain の変更なし。循環なし（render-practice-controls.ts を共通部品にして render-practice-settings.ts と render-practice-roster.ts の相互参照を避ける） |

## O-10. 設計同期の追補 （設計同期。Step11 動作確認 NG の差し戻し D-044〜D-046 と、ウェーブ実装中の設計との差。詳細は design-sync-log.md の DS 番号）

### O-10-1. 名前の控え formerNames と displayNameOf（DS-1。D-045）
- `src/domain/practice/practice-record.ts`: `formerNames`（MemberId.value → 名前）を追加。`restore` の引数は省略可。`removeMember` は、ラウンド（試合・休み）にいた人の名前を控えに入れる。
- `displayNameOf(id)`: 名簿 → 控え → 定数 `REMOVED_MEMBER_NAME`（「（削除した人）」）の順で名前を返す。例外を投げない。`scoredRecords`（成績）と saveRound の名前は displayNameOf を使い、UUID の文字列は出さない。
- 控えは端末キャッシュ（envelope）に追加保存しない。読み込み時に practice-state-mapper が再構成する。
- 理由: サーバーの practice_matches（p1a〜p2b）・practice_rounds.rest_names は名前の控えだけを持ち ID を持たない（名簿から削除しても名前は残る）。クライアントにも同じ控えが必要で、nameOf（名簿にいない ID で例外）では画面が壊れた（PRR-11）。

### O-10-2. 合成 ID（DS-2。D-045）
- `src/infrastructure/admin/practice-state-mapper.ts`: 試合・休みの名前が名簿にいないとき、名前から決まる合成 ID を割り当てる。形式は uuid（8-4-4-4-12）で先頭 8 桁が `ffffffff`。FNV-1a の 2 本で名前から計算し、同じ名前なら毎回同じ ID。割り当てた ID と名前は formerNames に入れる。
- 名簿に同名の人がいれば名簿の ID を優先する（再読み込み後は名簿優先）。合成 ID はサーバーに送らない（saveRound は名前だけを送る）。

### O-10-3. 作り直しで削除した人を外す（DS-3。D-045）
- `PracticeRecord.replaceLatestRound` は、削除した人（名簿にいない人）を参加者から外して作り直す。人数が 4 未満なら NOT_ENOUGH_PARTICIPANTS。
- `pairing-context.ts` の `forRedo`: 名簿にいない人を参加者・newcomers から外す。直前の配置に削除した人がいるときは previous=null（直前配置を避ける・再現する対象にしない）。
- `practice-change-replayer.ts`: saveRound の名前 → ID の引きに控えも使う（名簿が優先）。restore に formerNames を引き継ぐ。「入れ替え」は削除した人も ID を持つので、休みの人と入れ替えて試合から外せる（変更なし）。

### O-10-4. ModeService.flush の未選択時の mode（DS-7）と打ち切り時の結果（DS-10）
- `flush` が「保存待ちなし」で ok:true を返すときの mode は SelectableMode が必要なため、current が match 以外なら 'practice' を返す。未選択でも保存待ちが無いので、呼び出し元は mode を使わない（値に意味はない）。
- 打ち切られた保存の結果は `AdminOperationError('Unexpected')` の ok:false。inflight・desired には触れない（再ログイン後の新しい select を壊さない）。

### O-10-5. 下部画面の記憶（DS-11・DS-12）
- 画面名は 1〜20 文字。空文字も不正（設計は上限だけを書いていた）。
- `save` は、他チームの壊れた部分を sanitize し、形が正しい画面名だけ残す。壊れた JSON は `load` でログに警告（形式違いの種別のみ）を出し、削除しない。
- 試験用に `clearBottomScreenMemory()` を export し、`createHandlerKit` の開始時にも呼ぶ（試験間の持ち越し防止）。

### O-4-6 の追補: handler-tabs の通知と再押し（DS-6・DS-13）
- `reportModeOutcome` は通知を `setTimeout(0)` で次のタスクへ遅らせて出す。hashchange（ui.notice=null）より後に通知するため。待つ間にログアウトしていたら出さない。通知文: Communication は info「通信できないため、参加者の画面への切り替えは通信が戻ってから反映されます」、それ以外（relogin 系を除く）は error で messageOfOperationError の文言。
- 未保存設定の判定は `ctx.snapshot()`（ui.settings !== null かつ isSettingsDirty）。同じタブの再押しは、交流戦では location.hash が #/events のときだけ記憶した画面へ移り、練習は何もしない。entryHash は練習なら #/practice、それ以外は交流戦の記憶した画面（なければ #/progress）。
- 内部補助 `present`（null 除去。render-practice-round.ts）を追加した（非公開。DS-15）。
