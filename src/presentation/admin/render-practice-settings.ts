import type { MatchupRules } from '@/domain/practice/matchup-rules';
import { MATCHUP_KINDS } from '@/domain/practice/matchup-kind';
import { h } from '@/presentation/admin/dom';
import { describeMatchup } from '@/presentation/admin/practice-messages';
import { renderSwitch } from '@/presentation/admin/render-practice-controls';
/** 対戦設定の画面に渡す値（試合全体のルールだけ。人ごとの設定は名簿の⚙で開く）。 */
export interface SettingsRenderInput {
  readonly rules: MatchupRules;
}
const PRIORITY_NOTE = '条件を満たせないときは、人ごとの設定より先に、ここを破ります。';
/** 試合全体の対戦種類6つ。 */
function renderMatchups(rules: MatchupRules): HTMLElement {
  const switches = MATCHUP_KINDS.map((kind) =>
    renderSwitch({ id: `practice-switch-${kind}`, action: 'practice-matchup', label: describeMatchup(kind), on: rules.isAllowed(kind), data: { 'data-kind': kind } }),
  );
  return h('div', { class: 'practice-matchups' }, [
    h('h3', { class: 'card-title', text: '対戦の種類' }),
    h('p', { class: 'sub small', text: PRIORITY_NOTE }),
    ...switches,
  ]);
}
/**
 * 対戦設定の画面を作る（対戦種類6つのスイッチだけ。AC-042〜045）。
 * @param input 対戦のルール
 * @returns 対戦設定の要素
 */
export function renderSettings(input: SettingsRenderInput): HTMLElement {
  return h('section', { class: 'practice-settings' }, [renderMatchups(input.rules)]);
}
