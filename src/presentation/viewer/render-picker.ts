import type { PickerTeam, PickerView } from '@/application/viewer/viewer-home-query';
import { h } from '@/presentation/viewer/dom';
import { VIEWER_MESSAGES as M } from '@/presentation/viewer/view-text';

const SELECTED_MARK = '✓ ';
const TEAM_CLASSES = ['team1', 'team2'] as const;

/** 名前ボタン1つ。選択中の名前はチェックマークと `aria-pressed` で示す（色だけに頼らない）。 */
function nameButton(entry: PickerTeam['names'][number], buttonId: string): HTMLElement {
  return h('li', {}, [
    h('button', {
      class: 'name-button',
      text: `${entry.isSelected ? SELECTED_MARK : ''}${entry.name.value}`,
      attrs: {
        type: 'button',
        id: buttonId,
        'data-action': 'pick-name',
        'data-name': entry.name.value,
        'aria-pressed': String(entry.isSelected),
      },
    }),
  ]);
}

/** チームごとの見出しと名前の一覧。名前が1人もいないチームは出さない。 */
function teamSection(team: PickerTeam, teamIndex: number, firstId: number): Node[] {
  if (team.names.length === 0) {
    return [];
  }
  const heading = h('h3', { class: `team-heading ${TEAM_CLASSES[teamIndex] ?? 'team1'}`, text: team.teamName });
  const grid = h('ul', { class: 'name-grid' }, team.names.map((entry, index) => nameButton(entry, `name-${firstId + index}`)));
  return [heading, grid];
}

/**
 * V-PICK（名前選択のボトムシート）を描く。`<dialog>` を返し、表示（`showModal`）は呼び出し側が行う
 * （フォーカスの閉じ込め・Escape は `<dialog>` の標準動作を使う）。
 * 名前を選んでもサーバーへは何も書かない（UR-004）。操作は `data-action` 属性で示し、処理は `bindHandlers` が行う。
 * @param view 表示用データ
 * @returns `<dialog>` 要素（DOMへは挿入しない）
 */
export function renderPickerSheet(view: PickerView): HTMLElement {
  const header = h('div', { class: 'sheet-header' }, [
    h('h2', { text: M.selectPrompt, attrs: { id: 'picker-title' } }),
    h('button', { class: 'btn secondary', text: M.closeSheet, attrs: { type: 'button', id: 'close-picker', 'data-action': 'close-picker' } }),
  ]);
  if (view.rosterEmpty) {
    return h('dialog', { class: 'sheet', attrs: { id: 'picker', 'aria-labelledby': 'picker-title' } }, [
      header,
      h('p', { text: M.rosterEmpty, attrs: { role: 'status' } }),
    ]);
  }
  let nextId = 0;
  const sections = view.teams.flatMap((team, teamIndex) => {
    const nodes = teamSection(team, teamIndex, nextId);
    nextId += team.names.length;
    return nodes;
  });
  return h('dialog', { class: 'sheet', attrs: { id: 'picker', 'aria-labelledby': 'picker-title' } }, [header, ...sections]);
}
