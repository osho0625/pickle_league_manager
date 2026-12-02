import { formatLogLine, redactSecrets } from '@/shared/log-format';
import { LOG_LEVEL_WEIGHT, resolveLogLevel, type LogLevel } from '@/shared/log-level';

/** ログの出力先。既定は console。 */
export interface LogSink {
  debug(line: string): void;
  info(line: string): void;
  warn(line: string): void;
  error(line: string): void;
}

/** モジュール名を固定したロガー。 */
export interface Logger {
  debug(message: string): void;
  info(message: string): void;
  warning(message: string): void;
  error(message: string, cause?: unknown): void;
}

/** ロガー生成のオプション。 */
export interface LoggerOptions {
  /** 出力しきい値。既定は環境変数 VITE_LOG_LEVEL から決める。 */
  readonly level?: LogLevel;
  /** 出力先。既定は console。 */
  readonly sink?: LogSink;
  /** 現在時刻の取得。既定は `new Date()`。 */
  readonly now?: () => Date;
}

/** 原因の例外からメッセージ文字列を取り出す。 */
function describeCause(cause: unknown): string {
  return cause instanceof Error ? cause.message : String(cause);
}

/**
 * モジュール名付きのロガーを生成し、しきい値未満の出力を捨てる。
 *
 * 出力先の例外は呼び出し元へ伝えない（ログの失敗で業務処理を止めないため）。
 * @param module モジュール名（例: admin/upload）
 * @param options しきい値・出力先・時計
 * @returns ロガー
 */
export function createLogger(module: string, options: LoggerOptions = {}): Logger {
  const threshold = options.level ?? resolveLogLevel(import.meta.env.VITE_LOG_LEVEL);
  const sink: LogSink = options.sink ?? console;
  const now = options.now ?? (() => new Date());

  const emit = (level: LogLevel, write: (line: string) => void, message: string): void => {
    if (LOG_LEVEL_WEIGHT[level] < LOG_LEVEL_WEIGHT[threshold]) {
      return;
    }
    try {
      write(formatLogLine(now(), level, module, message));
    } catch {
      // 出力先の失敗は握りつぶす。ログ出力の不具合で本来の処理を止めないための設計（function-spec-shared-logic.md）。
    }
  };

  return {
    debug: (message) => emit('DEBUG', (line) => sink.debug(line), message),
    info: (message) => emit('INFO', (line) => sink.info(line), message),
    warning: (message) => emit('WARNING', (line) => sink.warn(line), message),
    error: (message, cause) => {
      let text = message;
      if (cause !== undefined) {
        text += ` (原因: ${redactSecrets(describeCause(cause))})`;
        if (threshold === 'DEBUG' && cause instanceof Error && cause.stack !== undefined) {
          text += `\n${redactSecrets(cause.stack)}`;
        }
      }
      emit('ERROR', (line) => sink.error(line), text);
    },
  };
}
