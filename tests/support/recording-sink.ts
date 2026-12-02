import type { LogSink } from '@/shared/logger';

/** 出力された行を覚えておくログの出力先（ログ内容の検証用。通信や保存の代替ではない）。 */
export class RecordingSink implements LogSink {
  readonly lines: string[] = [];

  debug(line: string): void {
    this.lines.push(line);
  }

  info(line: string): void {
    this.lines.push(line);
  }

  warn(line: string): void {
    this.lines.push(line);
  }

  error(line: string): void {
    this.lines.push(line);
  }

  /** 指定した文字列を含む行があるか。 */
  includes(text: string): boolean {
    return this.lines.some((line) => line.includes(text));
  }
}
