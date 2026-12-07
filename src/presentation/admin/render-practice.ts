import type { PracticeWorkspaceModel } from '@/application/admin/practice/practice-workspace-model';
import type { PracticeSession } from '@/domain/practice/practice-session';
import { PracticeStandings } from '@/domain/practice/practice-standings';
import { h } from '@/presentation/admin/dom';
import { messageOfSaveFailure } from '@/presentation/admin/practice-messages';
import type { PracticeUiState, PracticeView } from '@/presentation/admin/practice-ui-state';
import { renderPlay } from '@/presentation/admin/render-practice-play';
import { renderRoster } from '@/presentation/admin/render-practice-roster';
import { renderSessions } from '@/presentation/admin/render-practice-sessions';
import { renderSettings } from '@/presentation/admin/render-practice-settings';
import { renderStandings } from '@/presentation/admin/render-practice-standings';
/** 練習の画面の本文に渡す値。 */
export interface PracticeRenderInput {
  readonly model: PracticeWorkspaceModel;
  readonly ui: PracticeUiState;
  /** ログイン済みか（未ログインでも練習は使える。表示の違いは呼び出し側のヘッダーが持つ）。 */
  readonly loggedIn: boolean;
}
/** 切り替えの並びと表示名。 */
const VIEWS: ReadonlyArray<{ readonly view: PracticeView; readonly text: string }> = [
  { view: 'play', text: '試合' },
  { view: 'roster', text: '名簿' },
  { view: 'settings', text: '設定' },
  { view: 'standings', text: '成績' },
  { view: 'sessions', text: '練習会' },
];
const SAVED_TEXT = '端末に保存しました';
const SKELETON_TEXT = '練習会を準備しています…';
const STANDINGS_NOTE = '点数が未入力の試合は含みません。並びは勝数・得失点差・名前の順です。';
/** 端末への保存の状態の表示。保存できなかったときは `role="alert"`（AC-098）。 */
function renderSaveStatus(model: PracticeWorkspaceModel): HTMLElement {
  if (model.saveStatus === 'Failed' || !model.storageAvailable) {
    const reason = model.saveStatus === 'Failed' ? model.saveFailure : 'UNAVAILABLE';
    return h('p', { class: 'notice error', text: messageOfSaveFailure(reason), attrs: { id: 'practice-save-status', role: 'alert' } });
  }
  return h('p', { class: 'sub small', text: model.saveStatus === 'Saved' ? SAVED_TEXT : '', attrs: { id: 'practice-save-status', role: 'status' } });
}
/** 練習会の見出し（名前と日付）と保存の状態。 */
function renderHeading(session: PracticeSession, model: PracticeWorkspaceModel): HTMLElement {
  return h('div', { class: 'practice-heading' }, [
    h('h2', { class: 'card-title', text: `${session.name.value} ${session.date.value}` }),
    renderSaveStatus(model),
  ]);
}
/** 切り替えのボタン列（`role="tablist"`）。 */
function renderTabs(current: PracticeView): HTMLElement {
  const tabs = VIEWS.map(({ view, text }) =>
    h('button', {
      class: 'chip',
      text,
      attrs: {
        type: 'button',
        role: 'tab',
        id: `practice-tab-${view}`,
        'aria-selected': String(view === current),
        'aria-controls': 'practice-panel',
        'data-action': 'practice-view',
        'data-view': view,
      },
    }),
  );
  return h('div', { class: 'practice-tabs', attrs: { role: 'tablist', 'aria-label': '練習の画面' } }, tabs);
}
/** 切り替えに応じた本文。 */
function renderBody(session: PracticeSession, model: PracticeWorkspaceModel, ui: PracticeUiState): HTMLElement {
  switch (ui.view) {
    case 'play':
      return renderPlay({ session, ui });
    case 'roster':
      return renderRoster({ roster: session.roster, ui });
    case 'settings':
      return renderSettings({ rules: session.matchupRules, roster: session.roster, settings: session.settings, ui });
    case 'standings':
      return h('div', { class: 'practice-standings-panel' }, [
        renderStandings({ rows: PracticeStandings.of(session.scoredRecords()).rows }),
        h('p', { class: 'sub small', text: STANDINGS_NOTE }),
      ]);
    case 'sessions':
      return renderSessions({ model, ui });
  }
}
/**
 * 練習の画面の本文全体を作る（練習会の見出し・保存状態・5つの切り替え・本文。AC-098）。
 * 練習会がまだ開かれていないとき（`model.session === null`）はスケルトンを出す。ログイン前でも描ける。
 * @param input 作業場の状態・画面の状態・ログイン済みか
 * @returns 練習の画面の要素
 */
export function renderPractice(input: PracticeRenderInput): HTMLElement {
  const { model, ui, loggedIn } = input;
  const attrs = { 'data-logged-in': String(loggedIn) };
  const { session } = model;
  if (session === null) {
    return h('section', { class: 'practice', attrs: { ...attrs, 'aria-busy': 'true' } }, [
      h('p', { class: 'practice-skeleton', text: SKELETON_TEXT, attrs: { role: 'status' } }),
    ]);
  }
  const panel = h('div', { class: 'practice-panel', attrs: { id: 'practice-panel', role: 'tabpanel', 'aria-labelledby': `practice-tab-${ui.view}` } }, [
    renderBody(session, model, ui),
  ]);
  return h('section', { class: 'practice', attrs }, [renderHeading(session, model), renderTabs(ui.view), panel]);
}
