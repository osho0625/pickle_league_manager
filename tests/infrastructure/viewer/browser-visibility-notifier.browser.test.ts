import { describe, expect, it } from 'vitest';
import { BrowserVisibilityNotifier } from '@/infrastructure/viewer/browser-visibility-notifier';
import { createLogger, type LogSink } from '@/shared/logger';

/** 出力された行を覚えておくログの出力先（ログ内容の検証用）。 */
class RecordingSink implements LogSink {
  readonly errors: string[] = [];

  debug(): void {}

  info(): void {}

  warn(): void {}

  error(line: string): void {
    this.errors.push(line);
  }
}

function newNotifier(target: Document, sink = new RecordingSink()): BrowserVisibilityNotifier {
  return new BrowserVisibilityNotifier(target, createLogger('test/browser-visibility-notifier', { level: 'DEBUG', sink }));
}

/** ブラウジングコンテキストを持たない文書。実ブラウザでは常に hidden になる。 */
function createHiddenDocument(): Document {
  return document.implementation.createHTMLDocument('hidden');
}

function fireVisibilityChange(target: Document): void {
  target.dispatchEvent(new Event('visibilitychange'));
}

describe('BrowserVisibilityNotifier.start', () => {
  it('start_whenDocumentIsVisible_callsOnVisibleOncePerEvent', () => {
    expect(document.visibilityState).toBe('visible');
    let calls = 0;
    const stop = newNotifier(document).start(() => {
      calls += 1;
    });
    fireVisibilityChange(document);
    fireVisibilityChange(document);
    stop();
    expect(calls).toBe(2);
  });

  it('start_whenDocumentIsHidden_doesNotCallOnVisible', () => {
    const hidden = createHiddenDocument();
    expect(hidden.visibilityState).toBe('hidden');
    let calls = 0;
    const stop = newNotifier(hidden).start(() => {
      calls += 1;
    });
    fireVisibilityChange(hidden);
    stop();
    expect(calls).toBe(0);
  });

  it('start_afterUnsubscribe_stopsCalling', () => {
    let calls = 0;
    const stop = newNotifier(document).start(() => {
      calls += 1;
    });
    stop();
    fireVisibilityChange(document);
    expect(calls).toBe(0);
  });

  it('start_unsubscribeCalledTwice_isHarmless', () => {
    const stop = newNotifier(document).start(() => {});
    stop();
    expect(() => stop()).not.toThrow();
  });

  it('start_whenOnVisibleThrows_logsErrorAndKeepsListening', () => {
    const sink = new RecordingSink();
    let calls = 0;
    const stop = newNotifier(document, sink).start(() => {
      calls += 1;
      throw new Error('onVisible の失敗（試験用）');
    });
    expect(() => fireVisibilityChange(document)).not.toThrow();
    fireVisibilityChange(document);
    stop();
    expect(calls).toBe(2);
    expect(sink.errors).toHaveLength(2);
    expect(sink.errors[0]).toContain('[ERROR]');
  });

  it('start_withTwoSubscribers_notifiesBothAndUnsubscribesIndependently', () => {
    let first = 0;
    let second = 0;
    const notifier = newNotifier(document);
    const stopFirst = notifier.start(() => {
      first += 1;
    });
    const stopSecond = notifier.start(() => {
      second += 1;
    });
    fireVisibilityChange(document);
    stopFirst();
    fireVisibilityChange(document);
    stopSecond();
    expect([first, second]).toEqual([1, 2]);
  });
});
