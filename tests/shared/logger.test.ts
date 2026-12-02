import { describe, expect, it } from 'vitest';
import { createLogger, type LogSink } from '@/shared/logger';
import { resolveLogLevel } from '@/shared/log-level';

interface Recorded {
  readonly method: 'debug' | 'info' | 'warn' | 'error';
  readonly line: string;
}

/** 出力された行を記録する出力先の実体（LogSink を満たす本物のオブジェクト）。 */
class RecordingSink implements LogSink {
  readonly records: Recorded[] = [];
  debug(line: string): void {
    this.records.push({ method: 'debug', line });
  }
  info(line: string): void {
    this.records.push({ method: 'info', line });
  }
  warn(line: string): void {
    this.records.push({ method: 'warn', line });
  }
  error(line: string): void {
    this.records.push({ method: 'error', line });
  }
}

const FIXED_NOW = (): Date => new Date('2026-11-30T14:20:00.000Z');
const PREFIX = '[2026-11-30T14:20:00.000Z]';

function logAll(level: 'DEBUG' | 'INFO' | 'WARNING' | 'ERROR'): RecordingSink {
  const sink = new RecordingSink();
  const logger = createLogger('test/module', { level, sink, now: FIXED_NOW });
  logger.debug('d');
  logger.info('i');
  logger.warning('w');
  logger.error('e');
  return sink;
}

describe('createLogger', () => {
  it('createLogger_withInfoThreshold_dropsDebugAndOutputsOthers', () => {
    const sink = logAll('INFO');
    expect(sink.records.map((r) => r.method)).toEqual(['info', 'warn', 'error']);
  });

  it('createLogger_withDebugThreshold_outputsAllLevels', () => {
    const sink = logAll('DEBUG');
    expect(sink.records.map((r) => r.method)).toEqual(['debug', 'info', 'warn', 'error']);
  });

  it('createLogger_withWarningThreshold_outputsOnlyWarningAndError', () => {
    const sink = logAll('WARNING');
    expect(sink.records).toEqual([
      { method: 'warn', line: `${PREFIX} [WARNING] test/module: w` },
      { method: 'error', line: `${PREFIX} [ERROR] test/module: e` },
    ]);
  });

  it('createLogger_withErrorThreshold_outputsOnlyError', () => {
    const sink = logAll('ERROR');
    expect(sink.records).toEqual([{ method: 'error', line: `${PREFIX} [ERROR] test/module: e` }]);
  });

  it('createLogger_withoutLevelOption_followsEnvironmentLogLevel', () => {
    const sink = new RecordingSink();
    createLogger('m', { sink, now: FIXED_NOW }).debug('d');
    const expectsDebug = resolveLogLevel(import.meta.env.VITE_LOG_LEVEL) === 'DEBUG';
    expect(sink.records).toHaveLength(expectsDebug ? 1 : 0);
  });

  it('createLogger_withoutLevelOptionAndEnvironment_doesNotOutputDebugByDefault', () => {
    // 本番相当（VITE_LOG_LEVEL 未指定 → INFO）では DEBUG を出さないことを、解決関数の既定値で確認する。
    expect(resolveLogLevel(undefined)).toBe('INFO');
  });

  it('createLogger_withErrorAndCause_appendsCauseMessage', () => {
    const sink = new RecordingSink();
    createLogger('m', { level: 'INFO', sink, now: FIXED_NOW }).error('保存に失敗', new Error('timeout'));
    expect(sink.records).toEqual([{ method: 'error', line: `${PREFIX} [ERROR] m: 保存に失敗 (原因: timeout)` }]);
  });

  it('createLogger_withNonErrorCause_appendsStringifiedCause', () => {
    const sink = new RecordingSink();
    createLogger('m', { level: 'INFO', sink, now: FIXED_NOW }).error('失敗', 'plain text cause');
    expect(sink.records[0]?.line).toBe(`${PREFIX} [ERROR] m: 失敗 (原因: plain text cause)`);
  });

  it('createLogger_withSecretInCause_redactsCause', () => {
    const sink = new RecordingSink();
    createLogger('m', { level: 'INFO', sink, now: FIXED_NOW }).error('失敗', new Error('bad sb_secret_ABC123'));
    expect(sink.records[0]?.line).toBe(`${PREFIX} [ERROR] m: 失敗 (原因: bad [REDACTED])`);
  });

  it('createLogger_withErrorCauseAtInfo_doesNotIncludeStack', () => {
    const sink = new RecordingSink();
    createLogger('m', { level: 'INFO', sink, now: FIXED_NOW }).error('失敗', new Error('boom'));
    expect(sink.records[0]?.line).not.toContain('\n');
  });

  it('createLogger_withErrorCauseAtDebug_includesStack', () => {
    const sink = new RecordingSink();
    const cause = new Error('boom');
    createLogger('m', { level: 'DEBUG', sink, now: FIXED_NOW }).error('失敗', cause);
    const line = sink.records[0]?.line ?? '';
    expect(line).toContain('\n');
    expect(line).toContain('Error: boom');
  });

  it('createLogger_withoutCause_outputsMessageOnly', () => {
    const sink = new RecordingSink();
    createLogger('m', { level: 'INFO', sink, now: FIXED_NOW }).error('失敗');
    expect(sink.records[0]?.line).toBe(`${PREFIX} [ERROR] m: 失敗`);
  });

  it('createLogger_withSinkThatThrows_doesNotPropagateException', () => {
    const throwingSink: LogSink = {
      debug: () => {
        throw new Error('sink failure');
      },
      info: () => {
        throw new Error('sink failure');
      },
      warn: () => {
        throw new Error('sink failure');
      },
      error: () => {
        throw new Error('sink failure');
      },
    };
    const logger = createLogger('m', { level: 'DEBUG', sink: throwingSink, now: FIXED_NOW });
    expect(() => {
      logger.debug('a');
      logger.info('b');
      logger.warning('c');
      logger.error('d', new Error('x'));
    }).not.toThrow();
  });

  it('createLogger_withoutSinkOption_writesToConsole', () => {
    const lines: string[] = [];
    const original = console.info;
    console.info = (line: string): void => {
      lines.push(line);
    };
    try {
      createLogger('m', { level: 'INFO', now: FIXED_NOW }).info('hello');
    } finally {
      console.info = original;
    }
    expect(lines).toEqual([`${PREFIX} [INFO] m: hello`]);
  });
});
