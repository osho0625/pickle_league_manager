import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { PlayerName } from '@/domain/names/player-name';
import { LocalStorageNameStore, SELECTED_NAME_STORAGE_KEY } from '@/infrastructure/viewer/local-storage-name-store';
import { createLogger, type LogSink } from '@/shared/logger';
import { clearStorageFiller, fillStorageToQuota } from '../../support/storage-quota';

/** 出力された行を覚えておくログの出力先（ログ内容の検証用。通信や保存の代替ではない）。 */
class RecordingSink implements LogSink {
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
}

let sink = new RecordingSink();

function newStore(storage: Storage | null = window.localStorage): LocalStorageNameStore {
  return new LocalStorageNameStore(storage, createLogger('test/local-storage-name-store', { level: 'DEBUG', sink }));
}

beforeEach(() => {
  sink = new RecordingSink();
  window.localStorage.removeItem(SELECTED_NAME_STORAGE_KEY);
});

afterEach(() => {
  clearStorageFiller();
  window.localStorage.removeItem(SELECTED_NAME_STORAGE_KEY);
});

describe('LocalStorageNameStore.load', () => {
  it('load_afterSave_restoresSameName', () => {
    newStore().save(PlayerName.of('山田 太郎'));
    expect(newStore().load()?.value).toBe('山田 太郎');
  });

  it('load_whenNothingSaved_returnsNull', () => {
    expect(newStore().load()).toBeNull();
  });

  it('load_withNullStorage_returnsNull', () => {
    expect(newStore(null).load()).toBeNull();
  });

  it.each([
    ['空文字', ''],
    ['空白のみ', '   '],
    ['21文字（上限超過）', 'あ'.repeat(21)],
    ['区切り文字を含む', '山田/太郎'],
    ['予約語 OPEN', 'OPEN'],
  ])('load_withInvalidStoredValue_%s_returnsNull', (_label, stored) => {
    window.localStorage.setItem(SELECTED_NAME_STORAGE_KEY, stored);
    expect(newStore().load()).toBeNull();
  });

  it('load_withInvalidStoredValue_warnsWithoutLeakingValue', () => {
    window.localStorage.setItem(SELECTED_NAME_STORAGE_KEY, '山田/太郎');
    newStore().load();
    expect(sink.lines.some((line) => line.includes('[WARNING]'))).toBe(true);
    expect(sink.lines.some((line) => line.includes('山田'))).toBe(false);
  });

  it('load_withMaxLengthName_returnsName', () => {
    const name = 'あ'.repeat(20);
    window.localStorage.setItem(SELECTED_NAME_STORAGE_KEY, name);
    expect(newStore().load()?.value).toBe(name);
  });
});

describe('LocalStorageNameStore.save', () => {
  it('save_withName_returnsTrueAndWritesUnderVersionedKey', () => {
    expect(newStore().save(PlayerName.of('田中'))).toBe(true);
    expect(window.localStorage.getItem('pickle.viewer.selectedName.v1')).toBe('田中');
  });

  it('save_calledTwice_overwritesWithLatestName', () => {
    const store = newStore();
    store.save(PlayerName.of('田中'));
    store.save(PlayerName.of('佐藤'));
    expect(store.load()?.value).toBe('佐藤');
  });

  it('save_withNullStorage_returnsFalse', () => {
    expect(newStore(null).save(PlayerName.of('田中'))).toBe(false);
  });

  it('save_whenStorageIsFull_returnsFalseWithoutThrowing', () => {
    fillStorageToQuota();
    let saved: boolean | undefined;
    expect(() => {
      saved = newStore().save(PlayerName.of('田中'));
    }).not.toThrow();
    expect(saved).toBe(false);
    expect(sink.lines.some((line) => line.includes('[WARNING]'))).toBe(true);
    expect(sink.lines.some((line) => line.includes('田中'))).toBe(false);
  });
});
