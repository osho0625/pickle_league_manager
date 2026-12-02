/** JSON のオブジェクト。 */
export type JsonRecord = Readonly<Record<string, unknown>>;

/**
 * 応答の形式不正を表す内部エラー。メッセージには項目の位置だけを書き、値は含めない。
 * 変換処理（SnapshotMapper）が捕捉して `DataAccessError(Unexpected)` の原因にする。
 */
export class FormatError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'FormatError';
  }
}

/** オブジェクト（配列・null を除く）として読む。 */
export function asRecord(value: unknown, path: string): JsonRecord {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new FormatError(`${path} がオブジェクトではありません`);
  }
  return value as JsonRecord;
}

/** 配列として読む。 */
export function asArray(value: unknown, path: string): readonly unknown[] {
  if (!Array.isArray(value)) {
    throw new FormatError(`${path} が配列ではありません`);
  }
  return value as readonly unknown[];
}

/** 文字列として読む。 */
export function asString(value: unknown, path: string): string {
  if (typeof value !== 'string') {
    throw new FormatError(`${path} が文字列ではありません`);
  }
  return value;
}

/** 文字列または null として読む。 */
export function asNullableString(value: unknown, path: string): string | null {
  return value === null ? null : asString(value, path);
}

/** 整数として読む（小数・NaN・文字列は不可）。 */
export function asInteger(value: unknown, path: string): number {
  if (typeof value !== 'number' || !Number.isInteger(value)) {
    throw new FormatError(`${path} が整数ではありません`);
  }
  return value;
}

/** ISO 8601 の日時文字列を Date として読む。 */
export function asDate(value: unknown, path: string): Date {
  const date = new Date(asString(value, path));
  if (Number.isNaN(date.getTime())) {
    throw new FormatError(`${path} が日時として読めません`);
  }
  return date;
}

/** ISO 8601 の日時文字列、または null として読む。 */
export function asNullableDate(value: unknown, path: string): Date | null {
  return value === null ? null : asDate(value, path);
}
