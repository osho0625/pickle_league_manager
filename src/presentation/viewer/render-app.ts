import type { ParticipantSelection } from '@/application/viewer/participant-selection';
import type { PracticeViewerModel } from '@/application/viewer/practice/practice-viewer-model';
import type { PinnedRounds } from '@/application/viewer/round-navigation';
import type { CurrentRoundView, HeaderInfo, ViewerHomeQuery } from '@/application/viewer/viewer-home-query';
import type { SyncModel, SyncStatus } from '@/application/viewer/viewer-sync-service';
import type { EventSnapshot } from '@/domain/event/event-snapshot';
import type { PlayerName } from '@/domain/names/player-name';
import { h } from '@/presentation/viewer/dom';
import { renderHome } from '@/presentation/viewer/render-home';
import { renderPickerSheet } from '@/presentation/viewer/render-picker';
import { renderPracticeScreen, type PracticeTabView } from '@/presentation/viewer/render-practice';
import { renderRound } from '@/presentation/viewer/render-round';
import { renderStateScreen } from '@/presentation/viewer/render-state';
import type { ViewerRoute } from '@/presentation/viewer/routing';
import { footerTexts, VIEWER_MESSAGES as M } from '@/presentation/viewer/view-text';
import { formatClock } from '@/shared/format-clock';
import { createLogger } from '@/shared/logger';

/** `renderApp` に渡す、描画に必要な部品と画面の状態。 */
export interface RenderDeps {
  readonly query: ViewerHomeQuery;
  readonly selection: ParticipantSelection;
  readonly route: ViewerRoute;
  readonly pickerOpen: boolean;
  /** 選択名を端末内に保存できなかったか。 */
  readonly saveFailed: boolean;
  /** 読み込みが2秒以上かかっているか。 */
  readonly loadingSlow: boolean;
  /** 画面ごとの固定表示（前後のラウンドを見ているとき）。固定なしは `NO_PINNED_ROUNDS`。 */
  readonly pinned: PinnedRounds;
  /** 「練習」タブの表示データ（交流戦の同期状態とは独立）。 */
  readonly practice: PracticeViewerModel;
  /** 練習タブの中の切り替え（練習日の一覧／通算成績）。 */
  readonly practiceView: PracticeTabView;
}

const logger = createLogger('presentation/viewer-render-app');
const OPEN_PICKER_ID = 'open-picker';
const SYNC_LABELS: Partial<Record<SyncStatus, string>> = {
  Live: '●リアルタイム',
  Polling: '●30秒ごと',
  Stale: '▲更新できません',
};

/** バナーの子要素。隠した「現在ラウンド 」に続けて、見える部分「R3　19:41」または「未開始」を並べる。 */
function nowContent(currentRound: CurrentRoundView): Node[] {
  const detail = currentRound.kind === 'NotStarted' ? M.notStarted : `R${currentRound.round.value}　${currentRound.startTime.format()}`;
  return [h('span', { class: 'visually-hidden', text: M.nowBannerLabel }), document.createTextNode(detail)];
}

function headerElement(info: HeaderInfo, status: SyncStatus): HTMLElement {
  const teams = h('span', {}, [
    h('span', { class: 'team1', text: info.team1Name }),
    document.createTextNode(' VS '),
    h('span', { class: 'team2', text: info.team2Name }),
  ]);
  const indicator = h('span', { class: 'sync-indicator', text: SYNC_LABELS[status] ?? '' });
  return h('header', { class: 'viewer-header' }, [
    h('div', { class: 'viewer-teams' }, [teams, indicator]),
    h('span', { class: 'now-banner' }, nowContent(info.currentRound)),
  ]);
}

function tabs(route: ViewerRoute): HTMLElement {
  const tab = (target: ViewerRoute, text: string, href: string): HTMLElement =>
    h('a', { class: 'tab', text, attrs: { role: 'tab', href, 'aria-selected': String(route === target) } });
  return h('nav', { class: 'tabs', attrs: { role: 'tablist', 'aria-label': '表示の切り替え' } }, [
    tab('home', M.tabHome, '#/'),
    tab('round', M.tabRound, '#/round'),
    tab('practice', M.tabPractice, '#/practice'),
  ]);
}

function footerElement(model: SyncModel, matchTableUpdatedAt: Date | null): HTMLElement {
  const texts = footerTexts(model, matchTableUpdatedAt);
  const parts = [texts.updated, texts.checked, ...(texts.mode === null ? [] : [texts.mode])];
  return h('footer', { class: 'viewer-footer' }, [h('span', { text: parts.join(' ／ ') })]);
}

function loadingScreen(slow: boolean): HTMLElement {
  const notes = [h('p', { class: 'sub small', text: M.loading, attrs: { role: 'status' } })];
  if (slow) {
    notes.push(h('p', { class: 'sub small', text: M.loadingSlow, attrs: { role: 'status' } }));
  }
  return h('main', { class: 'viewer-main' }, [h('div', { class: 'skeleton' }), h('div', { class: 'skeleton', attrs: { style: 'width:70%' } }), ...notes]);
}

/** 取得済みのスナップショットから、ヘッダー・バナー・タブ・本文・フッターを組み立てる。 */
function contentScreen(snapshot: EventSnapshot, model: SyncModel, deps: RenderDeps): HTMLElement[] {
  const selected = deps.selection.current();
  const { info, body } = bodyOf(snapshot, selected, deps);
  const banner = model.status === 'Stale' ? [renderStaleBanner(model.lastFetchedAt)] : [];
  const main = h('main', { class: 'viewer-main', attrs: { id: 'viewer-main', role: 'tabpanel' } }, [...banner, body]);
  return [headerElement(info, model.status), tabs(deps.route), main, footerElement(model, info.matchTableUpdatedAt)];
}

/** 画面（自分の試合・現在ラウンド）ごとに、表示用データと本文を作る。固定表示は画面ごとのものを使う。 */
function bodyOf(snapshot: EventSnapshot, selected: PlayerName | null, deps: RenderDeps): { info: HeaderInfo; body: HTMLElement } {
  if (deps.route === 'home') {
    const view = deps.query.buildHome(snapshot, selected, deps.pinned.home);
    return { info: view, body: renderHome(view, { saveFailed: deps.saveFailed }) };
  }
  const view = deps.query.buildRound(snapshot, deps.pinned.round);
  return { info: view, body: renderRound(view, selected) };
}

/** 同期状態に応じた画面の部品を作る。 */
function buildScreen(model: SyncModel, deps: RenderDeps): HTMLElement[] {
  // 練習タブは同期状態（取得失敗・読み込み中・イベント未選択）によらず描く（交流戦の取得状態に左右されない）。
  if (deps.route === 'practice') {
    return renderPracticeScreen({ model: deps.practice, view: deps.practiceView, now: new Date() }, tabs(deps.route));
  }
  if (model.status === 'Failed') {
    return [renderStateScreen(model.failure ?? 'FetchFailed')];
  }
  if (model.status === 'Loading' || model.snapshot === null) {
    return [loadingScreen(deps.loadingSlow)];
  }
  return contentScreen(model.snapshot, model, deps);
}

/** 描画前に開いていたシートと、フォーカスしていた要素の ID を覚えておく。 */
function captureFocus(root: HTMLElement): { focusId: string; pickerWasOpen: boolean } {
  const active = document.activeElement;
  const focusId = active instanceof HTMLElement && root.contains(active) ? active.id : '';
  return { focusId, pickerWasOpen: root.querySelector('dialog[open]') !== null };
}

/** 描画後に、フォーカスを元の要素へ戻す。シートを閉じたときは開いたボタンへ戻す（呼び出し元へ戻す）。 */
function restoreFocus(root: HTMLElement, previous: { focusId: string; pickerWasOpen: boolean }, pickerOpen: boolean): void {
  const find = (id: string): HTMLElement | null => (id === '' ? null : root.querySelector<HTMLElement>(`#${CSS.escape(id)}`));
  const target = find(previous.focusId) ?? (previous.pickerWasOpen && !pickerOpen ? find(OPEN_PICKER_ID) : null);
  target?.focus({ preventScroll: true });
}

/**
 * `SyncModel` から画面全体（ヘッダー・バナー・タブ・本文・フッター）を描き直す。
 * フォーカスとスクロール位置は維持する。描画中の例外はログに残し、V-STATE（取得失敗）で代替表示する（画面を真っ白にしない）。
 * @param root 描画先（`#app`）
 * @param model 同期状態
 * @param deps 描画に必要な部品と画面の状態
 */
export function renderApp(root: HTMLElement, model: SyncModel, deps: RenderDeps): void {
  const previous = captureFocus(root);
  const scrollY = window.scrollY;
  try {
    root.replaceChildren(...buildScreen(model, deps));
    if (deps.pickerOpen && deps.route !== 'practice' && model.snapshot !== null && model.status !== 'Failed') {
      const dialog = renderPickerSheet(deps.query.buildPicker(model.snapshot, deps.selection.current()));
      root.append(dialog);
      (dialog as HTMLDialogElement).showModal();
    }
  } catch (cause) {
    logger.error('画面の描画に失敗しました', cause);
    root.replaceChildren(renderStateScreen('FetchFailed'));
    return;
  }
  restoreFocus(root, previous, deps.pickerOpen);
  window.scrollTo(0, scrollY);
}

/**
 * 取得済みで更新に失敗しているときの警告バナーを描く。
 * @param lastFetchedAt 最後に取得できた時刻。まだ無ければ null
 * @returns バナーの要素（DOMへは挿入しない）
 */
export function renderStaleBanner(lastFetchedAt: Date | null): HTMLElement {
  const time = lastFetchedAt === null ? '--:--:--' : formatClock(lastFetchedAt, true);
  return h('div', {
    class: 'banner',
    text: `最新の情報を取得できていません（最終取得 ${time}）。自動で再試行しています`,
    attrs: { role: 'status' },
  });
}

/**
 * 設定不備などで起動できないときの、全画面メッセージを描く。接続情報（キー・URL）の値は表示しない。
 * @param root 描画先（`#app`）
 * @param kind `config`＝接続設定の不備、`unexpected`＝想定外のエラー
 */
export function renderConfigError(root: HTMLElement, kind: 'config' | 'unexpected'): void {
  const message = kind === 'config' ? M.configError : M.unexpectedError;
  root.replaceChildren(h('main', { class: 'state-screen' }, [h('section', { class: 'card', attrs: { role: 'alert' } }, [h('h2', { text: message })])]));
}
