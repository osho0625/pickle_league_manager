/** 数値を指定の桁数でゼロ埋めした文字列にする。 */
function pad(value: number, width: number): string {
  return String(value).padStart(width, '0');
}
/**
 * `Date` を端末の現地の日付で `YYYY-MM-DD` に整形する（年は4桁・月日は2桁のゼロ埋め。AC-106）。
 * @param date 整形する日時
 * @returns 現地の日付の文字列
 * @throws {RangeError} 無効な日時（NaN）のとき
 */
export function formatLocalDate(date: Date): string {
  if (Number.isNaN(date.getTime())) {
    throw new RangeError('無効な日時のため日付を整形できません');
  }
  return `${pad(date.getFullYear(), 4)}-${pad(date.getMonth() + 1, 2)}-${pad(date.getDate(), 2)}`;
}
