import type { DevTeamEntry } from '@/application/dev/ports/dev-gateway';
import { h } from '@/presentation/dev/dom';
import { EMPTY_TEAMS_TEXT, LIST_FAILED_TEXT } from '@/presentation/dev/messages';
import { BACK_LINK_TEXT } from '@/presentation/dev/render-login';

/** D-TEAMS の描画に必要な値。一覧にモードは出さない（`dev_list_teams` の戻りに mode がないため）。 */
export interface DevTeamsProps {
  readonly teams: readonly DevTeamEntry[];
  readonly listFailed: boolean;
  readonly notice: string | null;
}

/** 行の操作ボタンの定義（`data-action` と文言）。 */
const ROW_ACTIONS: readonly { readonly action: string; readonly text: string; readonly danger: boolean }[] = [
  { action: 'show-qr', text: 'QR', danger: false },
  { action: 'rename', text: '表示名を変更', danger: false },
  { action: 'reset-pin', text: '運営PINを再設定', danger: false },
  { action: 'delete', text: '削除', danger: true },
];

function renderRow(team: DevTeamEntry): HTMLElement {
  const buttons = ROW_ACTIONS.map((spec) =>
    h('button', {
      class: spec.danger ? 'btn secondary danger' : 'btn secondary',
      text: spec.text,
      attrs: { type: 'button', 'data-action': spec.action, 'data-team-id': team.id.value },
    }),
  );
  return h('li', { class: 'team-row', attrs: { 'data-team-id': team.id.value } }, [
    h('div', { class: 'team-info' }, [
      h('span', { class: 'team-name', text: team.displayName.value }),
      h('code', { class: 'team-id', text: team.id.value }),
    ]),
    h('div', { class: 'team-actions' }, buttons),
  ]);
}

/**
 * D-TEAMS（チーム一覧と操作）を描く。
 * @param props 一覧・取得失敗・成功通知
 * @returns 本文の要素（DOM へは挿入しない）
 */
export function renderDevTeams(props: DevTeamsProps): HTMLElement {
  const notice = h('p', { class: 'notice', text: props.notice ?? '', attrs: { role: 'status' } });
  notice.hidden = props.notice === null;
  const body: HTMLElement[] = [];
  if (props.listFailed) {
    body.push(h('p', { class: 'login-message err', text: LIST_FAILED_TEXT, attrs: { role: 'alert' } }));
  } else if (props.teams.length === 0) {
    body.push(h('p', { class: 'sub', text: EMPTY_TEAMS_TEXT }));
  } else {
    body.push(h('ul', { class: 'team-list' }, props.teams.map(renderRow)));
  }
  return h('main', { class: 'dev-main' }, [
    h('p', { class: 'sub small' }, [h('a', { text: BACK_LINK_TEXT, attrs: { href: '../' } })]),
    h('h1', { text: 'チーム' }),
    h('div', { class: 'team-toolbar' }, [
      h('button', { class: 'btn', text: 'チームを作成', attrs: { type: 'button', 'data-action': 'create' } }),
      h('button', { class: 'btn secondary', text: '更新', attrs: { type: 'button', 'data-action': 'reload' } }),
    ]),
    notice,
    ...body,
  ]);
}
