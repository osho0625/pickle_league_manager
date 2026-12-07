import type { Gender } from '@/domain/practice/gender';
import { h } from '@/presentation/admin/dom';
import { describeGender } from '@/presentation/admin/practice-messages';
const GENDERS: readonly Gender[] = ['MALE', 'FEMALE', 'UNSET'];
/** 性別ボタンの入力先（追加フォームか、修正中の行か）。 */
export type GenderField = 'add' | 'edit';
/**
 * 性別の3択ボタン（男・女・未設定。`<select>` は使わない）を作る。
 * 選択中は `aria-pressed="true"` とチェック記号で示す（色だけに頼らない。AC-061〜063）。
 * 押下は `data-action="practice-gender"` として親の振り分けが受ける。
 * @param selected 選択中の性別
 * @param field 入力先
 */
export function renderGenderButtons(selected: Gender, field: GenderField): HTMLElement {
  const buttons = GENDERS.map((gender) => {
    const on = gender === selected;
    return h('button', {
      class: on ? 'chip selected' : 'chip',
      text: on ? `✓ ${describeGender(gender)}` : describeGender(gender),
      attrs: { type: 'button', 'data-action': 'practice-gender', 'data-field': field, 'data-gender': gender, 'aria-pressed': String(on) },
    });
  });
  return h('div', { class: 'gender-buttons', attrs: { role: 'group', 'aria-label': '性別', 'data-gender-field': field } }, buttons);
}