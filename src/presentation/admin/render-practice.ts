import type { PracticeRecordWorkspaceModel } from '@/application/admin/practice/practice-record-workspace-model';
import { h } from '@/presentation/admin/dom';
import type { PracticeUiState } from '@/presentation/admin/practice-ui-state';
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
const SKELETON_TEXT = '練習の記録を読み込んでいます…';
const STANDINGS_NOTE = '結果が入っている試合だけを数えています。並びは勝数・得失点差・名前の順です。';
/** 成績の画面（表・注記）。 */
function renderStandingsPanel(model: PracticeRecordWorkspaceModel): HTMLElement {
  return h('div', { class: 'practice-standings-panel' }, [
    renderStandings({ rows: model.progress.standings }),
    h('p', { class: 'sub small', text: STANDINGS_NOTE }),
  ]);
}
/** 切り替えに応じた本文。 */
function renderBody(input: PracticeRenderInput): HTMLElement {
  const { model, ui } = input;
  const { record } = model;
  switch (ui.view) {
    case 'roster':
      return renderRoster({ roster: record.roster, settings: record.settings, ui });
    case 'play':
      return renderPlay({ record, today: input.today, ui, onScore: input.onScore, reducedMotion: input.reducedMotion });
    case 'settings':
      return renderSettings({ rules: record.matchups });
    case 'standings':
      return renderStandingsPanel(model);
  }
}
/**
 * 練習の画面の本文全体を作る（本文・画面下部の保存状態バー。AC-023・064）。
 * 切替ボタン列は持たない（下部タブバーは render-admin-app が出す）。
 * サーバーの状態を読み込むまで（`loadStatus` が Idle・Loading）スケルトンを出す。保存状態バーは出すものがなければ要素を作らない。
 * @param input 作業場の状態・画面の状態
 */
export function renderPractice(input: PracticeRenderInput): HTMLElement {
  const { model, ui } = input;
  const status = renderSaveStatus({ syncState: model.syncState, loadStatus: model.loadStatus });
  const tail = status === null ? [] : [status];
  if (model.loadStatus === 'Idle' || model.loadStatus === 'Loading') {
    return h('section', { class: 'practice', attrs: { 'aria-busy': 'true' } }, [h('p', { class: 'practice-skeleton', text: SKELETON_TEXT, attrs: { role: 'status' } }), ...tail]);
  }
  const panel = h('div', { class: 'practice-panel', attrs: { id: 'practice-panel', role: 'tabpanel', 'aria-labelledby': `practice-tab-${ui.view}` } }, [renderBody(input)]);
  return h('section', { class: 'practice' }, [panel, ...tail]);
}
