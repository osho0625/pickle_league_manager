import type { PracticeViewerModel } from '@/application/viewer/practice/practice-viewer-model';
import { h } from '@/presentation/viewer/dom';
import { PRACTICE_VIEWER_MESSAGES as MESSAGES } from '@/presentation/viewer/practice-view-text';
import { renderPracticeDetail } from '@/presentation/viewer/render-practice-detail';
import { renderPracticeList } from '@/presentation/viewer/render-practice-list';
import { renderStandingsTable } from '@/presentation/viewer/render-practice-standings';
import { formatClock } from '@/shared/format-clock';

/** 練習タブの中の切り替え（練習日の一覧／通算成績）。 */
export type PracticeTabView = 'list' | 'total';

/** 練習タブの描画に渡す値。 */
export interface PracticeScreenInput {
  readonly model: PracticeViewerModel;
  readonly view: PracticeTabView;
  /** 現在時刻（日付の年の表示判断に使う）。 */
  readonly now: Date;
}

const VIEWS: readonly { readonly view: PracticeTabView; readonly text: string }[] = [
  { view: 'list', text: MESSAGES.tabSessions },
  { view: 'total', text: MESSAGES.tabTotal },
];

function refreshButton(text: string, className: string): HTMLElement {
  return h('button', { class: className, text, attrs: { type: 'button', id: 'practice-refresh', 'data-action': 'practice-refresh' } });
}

function header(): HTMLElement {
  return h('header', { class: 'viewer-header practice-header' }, [h('h1', { class: 'practice-title', text: MESSAGES.title }), refreshButton(MESSAGES.refresh, 'btn practice-refresh')]);
}

/** 練習日／通算成績の切り替え。タブ（`role="tablist"`）と入れ子にしないため、押した状態は `aria-pressed` で示す。 */
function viewToggle(current: PracticeTabView): HTMLElement {
  const buttons = VIEWS.map(({ view, text }) =>
    h('button', {
      class: 'btn practice-toggle',
      text,
      attrs: { type: 'button', id: `practice-show-${view}`, 'data-action': 'practice-show', 'data-view': view, 'aria-pressed': String(current === view) },
    }),
  );
  return h('div', { class: 'practice-toggles', attrs: { role: 'group', 'aria-label': '表示の切り替え' } }, buttons);
}

/** 通算成績の表と、名前の合算のしかたの注記（AC-063）。 */
function renderTotal(model: PracticeViewerModel): HTMLElement {
  return h('div', { class: 'practice-total' }, [
    renderStandingsTable(model.standings, MESSAGES.tabTotal),
    h('p', { class: 'sub small practice-total-note', text: MESSAGES.totalNote }),
  ]);
}

function bodyOf(input: PracticeScreenInput): HTMLElement[] {
  const { model } = input;
  if (model.detail.kind !== 'None') {
    return [renderPracticeDetail(model.detail, input.now)];
  }
  switch (model.status) {
    case 'Idle':
    case 'Loading':
      return [h('div', { class: 'skeleton' }), h('p', { class: 'sub small', text: MESSAGES.loading, attrs: { role: 'status' } })];
    case 'Failed':
      return [h('p', { class: 'notice error', text: MESSAGES.loadFailed, attrs: { role: 'alert' } }), refreshButton(MESSAGES.reload, 'btn')];
    case 'Loaded':
      return [viewToggle(input.view), input.view === 'list' ? renderPracticeList(model.sessions, input.now) : renderTotal(model)];
  }
}

function footer(loadedAt: Date | null): HTMLElement {
  return h('footer', { class: 'viewer-footer' }, [h('span', { text: loadedAt === null ? '' : `最終取得 ${formatClock(loadedAt, true)}` })]);
}

/**
 * 「練習」タブの画面全体（ヘッダー・タブ・本文・フッター）を作る。交流戦の状態（現在ラウンド・チーム名）は使わない。
 * 閲覧ページには練習会の作成・変更・削除の操作を出さない（AC-060）。
 * @param input 表示データ・一覧／通算の切り替え・現在時刻
 * @param tabs 呼び出し元が作ったタブバー（練習タブを選択状態にしたもの）
 */
export function renderPracticeScreen(input: PracticeScreenInput, tabs: HTMLElement): HTMLElement[] {
  const main = h('main', { class: 'viewer-main practice-main', attrs: { id: 'viewer-main', role: 'tabpanel' } }, bodyOf(input));
  return [header(), tabs, main, footer(input.model.loadedAt)];
}
