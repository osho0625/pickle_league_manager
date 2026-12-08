import type { PracticeViewerModel } from '@/application/viewer/practice/practice-viewer-model';
import { h } from '@/presentation/viewer/dom';
import { PRACTICE_VIEWER_MESSAGES as MESSAGES } from '@/presentation/viewer/practice-view-text';
import { renderPracticeToday } from '@/presentation/viewer/render-practice-today';
import { renderStandingsTable } from '@/presentation/viewer/render-practice-standings';
import { PRACTICE_HASHES, type ViewerRoute } from '@/presentation/viewer/routing';

const SELECTED_MARK = '✓ ';

/** 今日の試合／通算成績の切り替え。タブ（`role="tab"`）ではなく、押した状態を `aria-current` で示すリンク。 */
function viewToggle(route: ViewerRoute): HTMLElement {
  const link = (target: 'today' | 'total', text: string): HTMLElement =>
    h('a', { class: 'btn practice-toggle', text, attrs: { href: PRACTICE_HASHES[target], id: `practice-show-${target}`, 'aria-current': String(route === target) } });
  return h('nav', { class: 'practice-toggles', attrs: { 'aria-label': MESSAGES.viewToggleLabel } }, [
    link('today', MESSAGES.showToday),
    link('total', MESSAGES.showTotal),
  ]);
}

function selectButton(model: PracticeViewerModel): HTMLElement {
  const me = model.selected;
  const text = me === null ? MESSAGES.selectButton : `${me.value}さん　${MESSAGES.changeName}`;
  return h('button', { class: 'btn', text, attrs: { type: 'button', id: 'open-picker', 'data-action': 'open-picker' } });
}

/** 通算成績の表と注記。 */
function renderTotal(model: PracticeViewerModel): HTMLElement {
  return h('div', { class: 'practice-total' }, [
    renderStandingsTable(model.standings, MESSAGES.tabTotal),
    h('p', { class: 'sub small practice-total-note', text: MESSAGES.totalNote }),
  ]);
}

/**
 * 練習モードの本文（切り替え・名前選択のボタン・今日の試合または通算成績）を作る。
 * 練習の更新ボタン・練習日の一覧・日別は持たない（自動更新のみ）。
 * @param model 練習の表示データ
 * @param route `today` または `total`（それ以外は `today` として描く）
 * @returns `<main>` 要素（DOMへは挿入しない）
 */
export function renderPracticeMain(model: PracticeViewerModel, route: ViewerRoute): HTMLElement {
  const total = route === 'total';
  return h('main', { class: 'viewer-main practice-main', attrs: { id: 'viewer-main' } }, [
    viewToggle(total ? 'total' : 'today'),
    selectButton(model),
    total ? renderTotal(model) : renderPracticeToday(model),
  ]);
}

/**
 * 名前選択のシート（`<dialog>`）。名簿の全員を出し、不参加の人には「（不参加）」を付ける。表示（`showModal`）は呼び出し側が行う。
 * @param model 練習の表示データ
 */
export function renderPracticePicker(model: PracticeViewerModel): HTMLElement {
  const header = h('div', { class: 'sheet-header' }, [
    h('h2', { text: MESSAGES.selectPrompt, attrs: { id: 'picker-title' } }),
    h('button', { class: 'btn secondary', text: '閉じる', attrs: { type: 'button', id: 'close-picker', 'data-action': 'close-picker' } }),
  ]);
  if (model.members.length === 0) {
    return h('dialog', { class: 'sheet', attrs: { id: 'picker', 'aria-labelledby': 'picker-title' } }, [
      header,
      h('p', { text: MESSAGES.rosterEmpty, attrs: { role: 'status' } }),
    ]);
  }
  const items = model.members.map((member, index) =>
    h('li', {}, [
      h('button', {
        class: 'name-button',
        text: `${member.isSelected ? SELECTED_MARK : ''}${member.name}${member.participating ? '' : MESSAGES.notParticipatingBadge}`,
        attrs: {
          type: 'button',
          id: `name-${index}`,
          'data-action': 'pick-name',
          'data-name': member.name,
          'data-participating': String(member.participating),
          'aria-pressed': String(member.isSelected),
        },
      }),
    ]),
  );
  return h('dialog', { class: 'sheet', attrs: { id: 'picker', 'aria-labelledby': 'picker-title' } }, [header, h('ul', { class: 'name-grid' }, items)]);
}
