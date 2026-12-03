import type { Event } from '@/domain/event/event';
import { normalizeText } from '@/domain/common/text-rules';

/** A-SETTINGS の欄の現在値（すべて文字列）。 */
export interface SettingsFormValues {
  readonly eventName: string;
  readonly team1Name: string;
  readonly team2Name: string;
  readonly startTime: string;
  readonly matchMinutes: string;
  readonly courtCount: string;
}

/** 変更の有無を比べる欄。 */
const COMPARED_FIELDS = ['eventName', 'team1Name', 'team2Name', 'startTime', 'matchMinutes', 'courtCount'] as const;

/** 保存済みのイベントを、欄の値の形（文字列）にする。 */
export function settingsValuesOf(event: Event): SettingsFormValues {
  return {
    eventName: event.name.value,
    team1Name: event.teamNames.team1.value,
    team2Name: event.teamNames.team2.value,
    startTime: event.settings.startTime.format(),
    matchMinutes: String(event.settings.matchMinutes),
    courtCount: String(event.settings.courtCount),
  };
}

/**
 * A-SETTINGS の入力が保存済みの値から変わっているかを判定する（DLG-8）。
 * 前後の空白・全角半角の違い（NFKC）は変更とみなさない。
 * @param draft 欄の現在値
 * @param saved 保存済みのイベント
 * @returns 変更があれば true
 */
export function isSettingsDirty(draft: SettingsFormValues, saved: Event): boolean {
  const base = settingsValuesOf(saved);
  return COMPARED_FIELDS.some((field) => normalizeText(draft[field]) !== normalizeText(base[field]));
}
