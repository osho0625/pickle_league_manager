import type { SchedulePreview } from '@/application/admin/event-admin-service';
import type { ValidationIssue } from '@/domain/common/validation-issue';
import { h } from '@/presentation/admin/dom';
import { messageOfIssue } from '@/presentation/admin/messages';
import type { SettingsFormValues } from '@/presentation/admin/settings-form';

/** A-SETTINGS の描画に必要な値。 */
export interface SettingsProps {
  readonly draft: SettingsFormValues;
  /** 欄ごとの指摘（キーは欄の識別子）。 */
  readonly issues: Readonly<Record<string, readonly ValidationIssue[]>>;
  /** 入力値から計算した各ラウンドの時刻プレビュー。 */
  readonly preview: SchedulePreview;
  /** 入力を始めてから、他の運営者が設定を変更したか。 */
  readonly remoteChanged: boolean;
  /** 保存中か。 */
  readonly busy: boolean;
  /** 保存完了の表示（「保存しました」）。なければ空文字。 */
  readonly statusText: string;
}

interface FieldSpec {
  readonly name: keyof SettingsFormValues;
  readonly label: string;
  readonly attrs: Readonly<Record<string, string>>;
}

const FIELDS: readonly FieldSpec[] = [
  { name: 'eventName', label: 'イベント名', attrs: { type: 'text', autocomplete: 'off' } },
  { name: 'team1Name', label: 'チーム1の名前', attrs: { type: 'text', autocomplete: 'off' } },
  { name: 'team2Name', label: 'チーム2の名前', attrs: { type: 'text', autocomplete: 'off' } },
  { name: 'startTime', label: '開始時刻', attrs: { type: 'time' } },
  { name: 'matchMinutes', label: '1試合の長さ（分）', attrs: { type: 'number', min: '1', max: '60', inputmode: 'numeric' } },
  { name: 'courtCount', label: 'コート数（1〜6）', attrs: { type: 'number', min: '1', max: '6', inputmode: 'numeric' } },
];

function errorsOf(issues: Readonly<Record<string, readonly ValidationIssue[]>>, field: string, label: string): string[] {
  return (issues[field] ?? []).map((issue) => messageOfIssue(issue, label));
}

function errorList(field: string, messages: readonly string[]): HTMLElement {
  return h(
    'ul',
    { class: 'field-errors err', attrs: { id: `err-${field}`, role: messages.length === 0 ? 'presentation' : 'alert' } },
    messages.map((message) => h('li', { text: message })),
  );
}

function fieldRow(spec: FieldSpec, props: SettingsProps): HTMLElement {
  const messages = errorsOf(props.issues, spec.name, spec.label);
  const input = h('input', {
    attrs: { ...spec.attrs, id: `field-${spec.name}`, 'data-input': spec.name, 'aria-describedby': `err-${spec.name}`, 'aria-invalid': String(messages.length > 0) },
  }) as HTMLInputElement;
  input.value = props.draft[spec.name];
  return h('div', { class: 'field' }, [h('label', { text: spec.label, attrs: { for: `field-${spec.name}` } }), input, errorList(spec.name, messages)]);
}

function previewLine(preview: SchedulePreview): HTMLElement {
  const text = 'times' in preview ? preview.times.map((time, index) => `R${index + 1} ${time}`).join(' / ') : '開始時刻と1試合の長さを正しく入力すると表示されます';
  return h('p', { class: 'schedule-preview sub', text: `時刻プレビュー: ${text}`, attrs: { 'aria-live': 'polite' } });
}

function noticeElements(props: SettingsProps): HTMLElement[] {
  const notices: HTMLElement[] = [];
  if (props.remoteChanged) {
    notices.push(h('p', { class: 'banner', text: '他の運営者が設定を変更しました。保存すると上書きされます', attrs: { role: 'status' } }));
  }
  return notices;
}

function hasIssues(props: SettingsProps): boolean {
  return Object.values(props.issues).some((list) => list.length > 0);
}

/**
 * A-SETTINGS（設定入力・時刻プレビュー・保存）を描く（gui-design.md 2.11）。
 * 欄ごとのエラーは欄の直下に赤字で出し、エラーがある間と保存中は保存ボタンを無効にする。
 * 欄の値は入力のたびにハンドラが保持するため、再描画しても入力は消えない。
 * @param props 欄の値・指摘・時刻プレビュー・通知
 * @returns 本文の要素。入力は `data-input`（欄の識別子）、保存は `data-form="settings"` で受ける
 */
export function renderSettings(props: SettingsProps): HTMLElement {
  const submit = h('button', { class: 'btn save-button', text: props.busy ? '保存中…' : '保存', attrs: { type: 'submit' } }) as HTMLButtonElement;
  submit.disabled = props.busy || hasIssues(props);
  return h('main', { class: 'admin-main' }, [
    h('form', { class: 'settings-form', attrs: { 'data-form': 'settings', novalidate: '' } }, [
      ...noticeElements(props),
      ...FIELDS.map((spec) => fieldRow(spec, props)),
      previewLine(props.preview),
      h('div', { class: 'sticky-actions' }, [submit, h('p', { class: 'ok small center', text: props.statusText, attrs: { role: 'status' } })]),
    ]),
  ]);
}
