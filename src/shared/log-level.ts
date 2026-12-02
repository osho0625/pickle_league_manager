/** ログレベル。重みが大きいほど重大。 */
export type LogLevel = 'DEBUG' | 'INFO' | 'WARNING' | 'ERROR';

/** ログレベルの重み。しきい値以上の重みのログだけを出力する。 */
export const LOG_LEVEL_WEIGHT: Readonly<Record<LogLevel, number>> = {
  DEBUG: 10,
  INFO: 20,
  WARNING: 30,
  ERROR: 40,
};

/** 未指定・不正値のときの既定レベル（本番で DEBUG を出さないため INFO）。 */
export const DEFAULT_LOG_LEVEL: LogLevel = 'INFO';

/**
 * 環境変数の文字列からログレベルを決める。
 *
 * 大文字小文字を区別せず、前後の空白は無視する。`WARN` は `WARNING` として扱う。
 * @param raw 環境変数 VITE_LOG_LEVEL の値（未設定なら undefined）
 * @returns 一致したレベル。未指定・不正値は INFO
 */
export function resolveLogLevel(raw: string | undefined): LogLevel {
  if (raw === undefined) {
    return DEFAULT_LOG_LEVEL;
  }
  const normalized = raw.trim().toUpperCase();
  if (normalized === 'DEBUG' || normalized === 'INFO' || normalized === 'ERROR') {
    return normalized;
  }
  if (normalized === 'WARNING' || normalized === 'WARN') {
    return 'WARNING';
  }
  return DEFAULT_LOG_LEVEL;
}
