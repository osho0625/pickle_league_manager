import type { PracticeRecordWorkspaceModel } from '@/application/admin/practice/practice-record-workspace-model';
import { h } from '@/presentation/admin/dom';
import type { PracticeUiState, PracticeView } from '@/presentation/admin/practice-ui-state';
import { renderPlay } from '@/presentation/admin/render-practice-play';
import { renderRoster } from '@/presentation/admin/render-practice-roster';
import type { ScoreCommit } from '@/presentation/admin/render-practice-round';
import { renderSettings } from '@/presentation/admin/render-practice-settings';
import { renderStandings } from '@/presentation/admin/render-practice-standings';
import { renderSaveStatus } from '@/presentation/admin/render-save-status';
/** 練習の画面の本文に渡す値。 */
export interface PracticeRenderInput {
  readonly model: PracticeRecordWorkspaceModel;
  readonly ui: PracticeUiState;
  /** 今日（JST。`YYYY-MM-DD`）。 */
  readonly today: string;
  /** ドラムロールの確定（結果の保存）。 */
  readonly onScore: ScoreCommit;
  /** 動きを減らす設定。 */
  readonly reducedMotion: boolean;
}
/** 切り替えの並びと表示名。 */
const VIEWS: ReadonlyArray<{ readonly view: PracticeView; readonly text: string }> = [
  { view: 'roster', text: '名簿' },
  { view: 'play', text: '試合' },
  { view: 'settings', text: '対戦設定' },
  { view: 'standings', text: '成績' },
];
const SKELETON_TEXT = '練習の記録を読み込んでいます…';
const STANDINGS_NOTE = '結果が入っている試合だけを数えています。並びは勝数・得失点差・名前の順です。';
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
/** 成績の画面（表・注記・記録の全消去）。 */
function renderStandingsPanel(model: PracticeRecordWorkspaceModel): HTMLElement {
  return h('div', { class: 'practice-standings-panel' }, [
    renderStandings({ rows: model.progress.standings }),
    h('p', { class: 'sub small', text: STANDINGS_NOTE }),
    h('button', { class: 'btn danger', text: '練習の記録をすべて消す', attrs: { type: 'button', id: 'practice-clear-open', 'data-action': 'practice-clear-open' } }),
  ]);
}
/** 切り替えに応じた本文。 */
function renderBody(input: PracticeRenderInput): HTMLElement {
  const { model, ui } = input;
  const { record } = model;
  switch (ui.view) {
    case 'roster':
      return renderRoster({ roster: record.roster, ui });
    case 'play':
      return renderPlay({ record, today: input.today, ui, onScore: input.onScore, reducedMotion: input.reducedMotion });
    case 'settings':
      return renderSettings({ rules: record.matchups, roster: record.roster, settings: record.settings, ui });
    case 'standings':
      return renderStandingsPanel(model);
  }
}
/**
 * 練習の画面の本文全体を作る（4つの切り替え・本文・画面下部の保存状態バー。AC-044・055）。
 * サーバーの状態を読み込むまでは（`loadStatus` が Idle・Loading）スケルトンを出す。読み込みに失敗したときは保存状態バーに読み込み直しを出す。
 * @param input 作業場の状態・画面の状態
 */
export function renderPractice(input: PracticeRenderInput): HTMLElement {
  const { model, ui } = input;
  const status = renderSaveStatus({ syncState: model.syncState, loadStatus: model.loadStatus, clearFailed: ui.clearFailed });
  if (model.loadStatus === 'Idle' || model.loadStatus === 'Loading') {
    return h('section', { class: 'practice', attrs: { 'aria-busy': 'true' } }, [h('p', { class: 'practice-skeleton', text: SKELETON_TEXT, attrs: { role: 'status' } }), status]);
  }
  const panel = h('div', { class: 'practice-panel', attrs: { id: 'practice-panel', role: 'tabpanel', 'aria-labelledby': `practice-tab-${ui.view}` } }, [renderBody(input)]);
  return h('section', { class: 'practice' }, [renderTabs(ui.view), panel, status]);
}