/** 数値を2桁のゼロ埋め文字列にする。 */
function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

/**
 * `Date` を端末のローカル時刻で `HH:MM`（または `HH:MM:SS`）に整形する（24時間表記）。
 * @param date 整形する日時
 * @param withSeconds true なら秒まで出力する
 * @returns 整形した時刻文字列
 * @throws {RangeError} 無効な日時（NaN）のとき
 */
export function formatClock(date: Date, withSeconds = false): string {
  if (Number.isNaN(date.getTime())) {
    throw new RangeError('無効な日時のため時刻を整形できません');
  }
  const hourAndMinute = `${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
  return withSeconds ? `${hourAndMinute}:${pad2(date.getSeconds())}` : hourAndMinute;
}
