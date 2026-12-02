import type { Event } from '@/domain/event/event';
import { normalizeText } from '@/domain/common/text-rules';

/** A-SETTINGS の欄の現在値（すべて文字列）と名簿の入力。 */
export interface SettingsFormValues {
  readonly eventName: string;
  readonly team1Name: string;
  readonly team2Name: string;
  readonly startTime: string;
  readonly matchMinutes: string;
  readonly courtCount: string;
  readonly team1Roster: string;
  readonly team2Roster: string;
}

const LINE_BREAK = /\r\n|\n|\r/;

/** 名簿のテキストを、正規化した名前の行（空行を除く）にして比較用の文字列にする。 */
function normalizedRoster(text: string): string {
  return splitRosterText(text)
    .map((line) => normalizeText(line))
    .filter((line) => line !== '')
    .join('\n');
}

/** 保存済みのイベントを、欄の値の形（文字列）にする。 */
export function settingsValuesOf(event: Event): SettingsFormValues {
  return {
    eventName: event.name.value,
    team1Name: event.teamNames.team1.value,
    team2Name: event.teamNames.team2.value,
    startTime: event.settings.startTime.format(),
    matchMinutes: String(event.settings.matchMinutes),
    courtCount: String(event.settings.courtCount),
    team1Roster: event.roster.team1.map((name) => name.value).join('\n'),
    team2Roster: event.roster.team2.map((name) => name.value).join('\n'),
  };
}

/**
 * A-SETTINGS の入力が保存済みの値から変わっているかを判定する（DLG-8）。
 * 前後の空白・全角半角の違い（NFKC）・名簿の空行だけの違いは変更とみなさない。
 * @param draft 欄の現在値
 * @param saved 保存済みのイベント
 * @returns 変更があれば true
 */
export function isSettingsDirty(draft: SettingsFormValues, saved: Event): boolean {
  const base = settingsValuesOf(saved);
  const fields = ['eventName', 'team1Name', 'team2Name', 'startTime', 'matchMinutes', 'courtCount'] as const;
  if (fields.some((field) => normalizeText(draft[field]) !== normalizeText(base[field]))) {
    return true;
  }
  return normalizedRoster(draft.team1Roster) !== normalizedRoster(base.team1Roster) || normalizedRoster(draft.team2Roster) !== normalizedRoster(base.team2Roster);
}

/**
 * 名簿のテキストエリア（1行1名）を行の配列にする。空行は除く（検証・正規化は `Roster.parse` の責務）。
 * @param text テキストエリアの値
 * @returns 行の配列
 */
export function splitRosterText(text: string): string[] {
  return text.split(LINE_BREAK).filter((line) => line.trim() !== '');
}
