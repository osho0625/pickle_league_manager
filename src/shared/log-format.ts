import type { LogLevel } from '@/shared/log-level';

/** 伏字に置き換えた後の表記。 */
const REDACTED = '[REDACTED]';

/** 日時が不正なときに使う代替のタイムスタンプ（ログ出力で例外を出さないため）。 */
const INVALID_TIMESTAMP = '0000-00-00T00:00:00.000Z';

/** Supabase の秘密キー（sb_secret_ で始まる文字列）。 */
const SECRET_KEY_PATTERN = /sb_secret_[A-Za-z0-9_-]+/g;

/** JWT 形式（eyJ で始まり、ピリオドで3分割される文字列）。 */
const JWT_PATTERN = /eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g;

/**
 * 文字列中の秘密情報らしき文字列（秘密キー・JWT）を伏字にする。
 *
 * 公開物・コンソールに秘密情報が出ないようにする最後の防御。
 * PIN は形式が決まっていないため検出できない。呼び出し側がログに渡さないこと。
 * @param text 対象の文字列
 * @returns 秘密情報を `[REDACTED]` に置き換えた文字列
 */
export function redactSecrets(text: string): string {
  return text.replace(SECRET_KEY_PATTERN, REDACTED).replace(JWT_PATTERN, REDACTED);
}

/**
 * ログ1行を `[ISO8601タイムスタンプ] [レベル] モジュール名: メッセージ` に整形する。
 *
 * メッセージは整形前に伏字化する。タイムスタンプが無効な日時でも例外を出さない。
 * @param timestamp ログの時刻
 * @param level ログレベル
 * @param module モジュール名（例: admin/upload）
 * @param message メッセージ
 * @returns 整形済みの1行
 */
export function formatLogLine(timestamp: Date, level: LogLevel, module: string, message: string): string {
  const time = Number.isNaN(timestamp.getTime()) ? INVALID_TIMESTAMP : timestamp.toISOString();
  return `[${time}] [${level}] ${module}: ${redactSecrets(message)}`;
}
