import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { PlayerName } from '@/domain/names/player-name';
import { TeamId } from '@/domain/team/team-id';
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

const TEAM = TeamId.create('team-a');
const OTHER_TEAM = TeamId.create('team-b');
function stored(name: string, teamId = TEAM.value): string {
  return JSON.stringify({ teamId, name });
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
    newStore().save(TEAM, PlayerName.of('山田 太郎'));
    expect(newStore().load(TEAM)?.value).toBe('山田 太郎');
  });

  it('load_whenNothingSaved_returnsNull', () => {
    expect(newStore().load(TEAM)).toBeNull();
  });

  it('load_withNullStorage_returnsNull', () => {
    expect(newStore(null).load(TEAM)).toBeNull();
  });

  it.each([
    ['空文字', ''],
    ['空白のみ', '   '],
    ['21文字（上限超過）', 'あ'.repeat(21)],
    ['区切り文字を含む', '山田/太郎'],
    ['予約語 OPEN', 'OPEN'],
  ])('load_withInvalidStoredValue_%s_returnsNull', (_label, raw) => {
    window.localStorage.setItem(SELECTED_NAME_STORAGE_KEY, stored(raw));
    expect(newStore().load(TEAM)).toBeNull();
  });

  it('load_withInvalidStoredValue_warnsWithoutLeakingValue', () => {
    window.localStorage.setItem(SELECTED_NAME_STORAGE_KEY, stored('山田/太郎'));
    newStore().load(TEAM);
    expect(sink.lines.some((line) => line.includes('[WARNING]'))).toBe(true);
    expect(sink.lines.some((line) => line.includes('山田'))).toBe(false);
  });

  it('load_withMaxLengthName_returnsName', () => {
    const name = 'あ'.repeat(20);
    window.localStorage.setItem(SELECTED_NAME_STORAGE_KEY, stored(name));
    expect(newStore().load(TEAM)?.value).toBe(name);
  });
});

describe('LocalStorageNameStore（チーム別・形式）', () => {
  it('load_withOtherTeamSaved_returnsNull', () => {
    newStore().save(OTHER_TEAM, PlayerName.of('山田'));
    expect(newStore().load(TEAM)).toBeNull();
    expect(newStore().load(OTHER_TEAM)?.value).toBe('山田');
  });
  it('load_withNonJsonStoredValue_returnsNull', () => {
    window.localStorage.setItem(SELECTED_NAME_STORAGE_KEY, '山田');
    expect(newStore().load(TEAM)).toBeNull();
  });
  it('clear_afterSave_removesSelection', () => {
    const store = newStore();
    store.save(TEAM, PlayerName.of('山田'));
    store.clear();
    expect(store.load(TEAM)).toBeNull();
  });
  it('clear_withNullStorage_doesNotThrow', () => {
    expect(() => newStore(null).clear()).not.toThrow();
  });
});

describe('LocalStorageNameStore.save', () => {
  it('save_withName_returnsTrueAndWritesUnderVersionedKey', () => {
    expect(newStore().save(TEAM, PlayerName.of('田中'))).toBe(true);
    expect(window.localStorage.getItem('pickle.viewer.selectedName.v2')).toBe(stored('田中'));
  });

  it('save_calledTwice_overwritesWithLatestName', () => {
    const store = newStore();
    store.save(TEAM, PlayerName.of('田中'));
    store.save(TEAM, PlayerName.of('佐藤'));
    expect(store.load(TEAM)?.value).toBe('佐藤');
  });

  it('save_withNullStorage_returnsFalse', () => {
    expect(newStore(null).save(TEAM, PlayerName.of('田中'))).toBe(false);
  });

  it('save_whenStorageIsFull_returnsFalseWithoutThrowing', () => {
    fillStorageToQuota();
    let saved: boolean | undefined;
    expect(() => {
      saved = newStore().save(TEAM, PlayerName.of('田中'));
    }).not.toThrow();
    expect(saved).toBe(false);
    expect(sink.lines.some((line) => line.includes('[WARNING]'))).toBe(true);
    expect(sink.lines.some((line) => line.includes('田中'))).toBe(false);
  });
});
