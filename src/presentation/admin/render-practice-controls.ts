import type { MemberId } from '@/domain/practice/member-id';
import type { PracticeMember } from '@/domain/practice/practice-member';
import { h } from '@/presentation/admin/dom';

/** 許可の表示（文字と記号。色だけに頼らない）。 */
export const ALLOWED_TEXT = '○ 許可';
/** 禁止の表示（文字と記号。色だけに頼らない）。 */
export const FORBIDDEN_TEXT = '× 禁止';

/**
 * 許可・禁止を文字と記号で示すスイッチ。押下は `data-action`、状態は `aria-pressed`。
 * @param options id・`data-action`・ラベル・許可か・追加の `data-*`
 */
export function renderSwitch(options: { id: string; action: string; label: string; on: boolean; data: Readonly<Record<string, string>> }): HTMLElement {
  return h('button', {
    class: 'btn secondary practice-switch',
    text: `${options.label}: ${options.on ? ALLOWED_TEXT : FORBIDDEN_TEXT}`,
    attrs: { type: 'button', id: options.id, 'data-action': options.action, 'aria-pressed': String(options.on), ...options.data },
  });
}

/**
 * 人を選ぶボタンの列。名前は `textContent` で入れる。
 * @param options 並べる人・id の接頭辞・`data-action`・追加の `data-*`・選択中の判定
 */
export function renderMemberButtons(options: {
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
