import type { MatchupRules } from '@/domain/practice/matchup-rules';
import { MATCHUP_KINDS } from '@/domain/practice/matchup-kind';
import type { MemberId } from '@/domain/practice/member-id';
import type { MemberSetting, MemberSettingsBook } from '@/domain/practice/member-settings';
import { PAIR_KINDS } from '@/domain/practice/pair-kind';
import type { PracticeMember } from '@/domain/practice/practice-member';
import type { PracticeRoster } from '@/domain/practice/practice-roster';
import { h } from '@/presentation/admin/dom';
import { describeMatchup, describePairKind, messageOfPracticeError } from '@/presentation/admin/practice-messages';
import type { PracticeUiState } from '@/presentation/admin/practice-ui-state';
/** 設定の画面に渡す値。 */
export interface SettingsRenderInput {
  readonly rules: MatchupRules;
  readonly roster: PracticeRoster;
  readonly settings: MemberSettingsBook;
  readonly ui: PracticeUiState;
}
const ALLOWED_TEXT = '○ 許可';
const FORBIDDEN_TEXT = '× 禁止';
const PRIORITY_NOTE = '条件を満たせないときは、人ごとの設定より先に、ここを破ります。';
const SYMMETRY_NOTE = '指定は相手側にも同じ扱いで効きます。';
const KEPT_NOTE = '不参加の人の設定は残っています。参加にすると再び効きます';
const PARTNER_ABSENT_NOTE = '相手は不参加のため、この条件は今は使われません';
const ERROR_ID = 'practice-settings-error';
/** 許可・禁止を文字と記号で示すスイッチ（色だけに頼らない）。 */
function renderSwitch(options: { id: string; action: string; label: string; on: boolean; data: Readonly<Record<string, string>> }): HTMLElement {
  return h('button', {
    class: 'btn secondary practice-switch',
    text: `${options.label}: ${options.on ? ALLOWED_TEXT : FORBIDDEN_TEXT}`,
    attrs: { type: 'button', id: options.id, 'data-action': options.action, 'aria-pressed': String(options.on), ...options.data },
  });
}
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
/** 人を選ぶボタンの列。`pressed` は選択中の判定、`action` と `extra` は属性。 */
function renderMemberButtons(options: {
  members: readonly PracticeMember[];
  idPrefix: string;
  action: string;
  extra: Readonly<Record<string, string>>;
  pressed: (id: MemberId) => boolean;
}): HTMLElement {
  const buttons = options.members.map((member) =>
    h('button', {
      class: 'name-button',
      text: member.name.value,
      attrs: {
        type: 'button',
        id: `${options.idPrefix}-${member.id.value}`,
        'data-action': options.action,
        'data-other': String(member.id.value),
        'aria-pressed': String(options.pressed(member.id)),
        ...options.extra,
      },
    }),
  );
  return h('div', { class: 'choice-list practice-member-buttons' }, buttons);
}
/** 開いた人の設定。 */
function renderMemberSetting(member: PracticeMember, setting: MemberSetting, others: readonly PracticeMember[]): HTMLElement {
  const own = String(member.id.value);
  const has = (list: readonly MemberId[], id: MemberId): boolean => list.some((item) => item.equals(id));
  const pairKinds = PAIR_KINDS.map((kind) =>
    renderSwitch({
      id: `practice-pairkind-${own}-${kind}`,
      action: 'practice-pair-kind',
      label: describePairKind(kind),
      on: setting.allowedPairKinds.includes(kind),
      data: { 'data-member': own, 'data-kind': kind },
    }),
  );
  const fixed = setting.fixedPartner;
  const clear =
    fixed === null
      ? []
      : [h('button', { class: 'btn secondary', text: '固定ペアを解除', attrs: { type: 'button', id: `practice-fixed-clear-${own}`, 'data-action': 'practice-fixed-clear', 'data-member': own } })];
  return h('div', { class: 'practice-member-setting' }, [
    h('h3', { class: 'card-title', text: `${member.name.value}さんの設定` }),
    h('p', { class: 'sub small', text: SYMMETRY_NOTE }),
    h('h4', { text: 'ペアの種類' }),
    ...pairKinds,
    h('h4', { text: 'この人とはペアにしない' }),
    renderMemberButtons({ members: others, idPrefix: `practice-avoid-pair-${own}`, action: 'practice-avoid-pair', extra: { 'data-member': own }, pressed: (id) => has(setting.avoidPair, id) }),
    h('h4', { text: 'この人とは対戦させない' }),
    renderMemberButtons({ members: others, idPrefix: `practice-avoid-opponent-${own}`, action: 'practice-avoid-opponent', extra: { 'data-member': own }, pressed: (id) => has(setting.avoidOpponent, id) }),
    h('h4', { text: 'この人とは必ずペアにする' }),
    renderMemberButtons({ members: others, idPrefix: `practice-fixed-${own}`, action: 'practice-fixed-partner', extra: { 'data-member': own }, pressed: (id) => fixed !== null && fixed.equals(id) }),
    ...clear,
    ...(fixed !== null && !others.some((other) => other.id.equals(fixed)) ? [h('p', { class: 'sub small', text: PARTNER_ABSENT_NOTE, attrs: { role: 'status' } })] : []),
  ]);
}
/** 人ごとの設定（人の選択と、開いた人の設定）。 */
function renderMembers(input: SettingsRenderInput): HTMLElement {
  const members = input.roster.participants();
  const selectedId = input.ui.settingsMemberId;
  const selected = members.find((member) => member.id.value === selectedId);
  const picker = renderMemberButtons({
    members,
    idPrefix: 'practice-settings-member',
    action: 'practice-settings-open',
    extra: {},
    pressed: (id) => id.value === selectedId,
  });
  const parts: HTMLElement[] = [h('h3', { class: 'card-title', text: '人ごとの設定' }), picker];
  if (members.length === 0) {
    parts.push(h('p', { class: 'practice-empty', text: '参加の人がいません。名簿の画面で参加にしてください', attrs: { role: 'status' } }));
  }
  if (selected !== undefined) {
    const others = members.filter((member) => member.id.value !== selected.id.value);
    parts.push(renderMemberSetting(selected, input.settings.get(selected.id), others));
  }
  return h('div', { class: 'practice-members-settings' }, parts);
}
/**
 * 設定の画面を作る（対戦種類6つのスイッチ・人ごとの設定。AC-024・028〜032）。矛盾の拒否理由は `role="alert"` で出す（AC-086）。
 * 名前は `textContent` で入れる。
 * @param input 対戦のルール・名簿・人ごとの設定・画面の状態
 * @returns 設定の要素
 */
export function renderSettings(input: SettingsRenderInput): HTMLElement {
  const error = input.ui.settingsError;
  const parts: HTMLElement[] = [];
  if (error !== null) {
    parts.push(h('p', { class: 'err small', text: messageOfPracticeError(error), attrs: { id: ERROR_ID, role: 'alert' } }));
  }
  parts.push(renderMatchups(input.rules), renderMembers(input), h('p', { class: 'sub small', text: KEPT_NOTE }));
  return h('section', { class: 'practice-settings' }, parts);
}
