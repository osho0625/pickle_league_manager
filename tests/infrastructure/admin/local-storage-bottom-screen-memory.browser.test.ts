import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { BOTTOM_SCREEN_STORAGE_KEY, LocalStorageBottomScreenMemory } from '@/infrastructure/admin/local-storage-bottom-screen-memory';
import { createLogger } from '@/shared/logger';
import { RecordingSink } from '../../support/recording-sink';

/** 下部画面の記憶（localStorage）を、実ブラウザの localStorage で確かめる（AC-014・AC-075・AC-077）。 */
function newMemory(storage: Storage | null = window.localStorage): { memory: LocalStorageBottomScreenMemory; sink: RecordingSink } {
  const sink = new RecordingSink();
  return { memory: new LocalStorageBottomScreenMemory(storage, createLogger('test/bottom-screen-memory', { level: 'DEBUG', sink })), sink };
}

/** 読み書きが例外になる保存領域（容量超過・保存無効の再現）。 */
function failingStorage(): Storage {
  return {
    get length(): number {
      return 0;
    },
    clear: () => undefined,
    getItem: () => {
      throw new DOMException('denied', 'SecurityError');
    },
    key: () => null,
    removeItem: () => undefined,
    setItem: () => {
      throw new DOMException('full', 'QuotaExceededError');
    },
  };
}

/** 読み出しはできるが書き込みだけが容量超過になる保存領域。 */
function fullStorage(): Storage {
  return { ...failingStorage(), getItem: () => null };
}

function raw(): string | null {
  return window.localStorage.getItem(BOTTOM_SCREEN_STORAGE_KEY);
}

beforeEach(() => {
  window.localStorage.removeItem(BOTTOM_SCREEN_STORAGE_KEY);
});
afterEach(() => {
  window.localStorage.removeItem(BOTTOM_SCREEN_STORAGE_KEY);
});

describe('LocalStorageBottomScreenMemory', () => {
  it('key_isVersioned', () => {
    expect(BOTTOM_SCREEN_STORAGE_KEY).toBe('pickle.admin.bottomScreen.v1');
  });

  it('load_whenNothingSaved_returnsNull_AC075', () => {
    expect(newMemory().memory.load('bay-team', 'match')).toBeNull();
    expect(newMemory().memory.load('bay-team', 'practice')).toBeNull();
  });

  it('saveThenLoad_roundTrips', () => {
    const { memory } = newMemory();
    memory.save('bay-team', 'match', 'progress');
    expect(memory.load('bay-team', 'match')).toBe('progress');
    expect(JSON.parse(raw() ?? 'null')).toEqual({ 'bay-team': { match: 'progress' } });
  });

  it('save_keepsTabsAndTeamsIndependent_AC014', () => {
    const { memory } = newMemory();
    memory.save('bay-team', 'match', 'progress');
    memory.save('bay-team', 'practice', 'roster');
    memory.save('other-team', 'match', 'edit');
    expect(memory.load('bay-team', 'match')).toBe('progress');
    expect(memory.load('bay-team', 'practice')).toBe('roster');
    expect(memory.load('other-team', 'match')).toBe('edit');
    expect(memory.load('other-team', 'practice')).toBeNull();
    memory.save('bay-team', 'match', 'edit');
    expect(memory.load('bay-team', 'match')).toBe('edit');
    expect(memory.load('bay-team', 'practice')).toBe('roster');
    expect(memory.load('other-team', 'match')).toBe('edit');
  });

  it('load_readsValueWrittenByAnotherInstance_sameDevice_AC077', () => {
    newMemory().memory.save('bay-team', 'practice', 'roster');
    expect(newMemory().memory.load('bay-team', 'practice')).toBe('roster');
  });

  it('load_doesNotSeeValueOfAnotherDevice_AC077', () => {
    const device = new Map<string, string>();
    const otherDevice: Storage = {
      ...failingStorage(),
      getItem: (key: string) => device.get(key) ?? null,
      setItem: (key: string, value: string) => {
        device.set(key, value);
      },
    };
    newMemory(otherDevice).memory.save('bay-team', 'match', 'progress');
    expect(newMemory().memory.load('bay-team', 'match')).toBeNull();
    expect(raw()).toBeNull();
  });

  it.each([
    ['JSONでない', 'not json'],
    ['配列', '[]'],
    ['null', 'null'],
    ['数値', '1'],
    ['チームの値が文字列', JSON.stringify({ 'bay-team': 'progress' })],
    ['チームの値が配列', JSON.stringify({ 'bay-team': ['progress'] })],
    ['画面名が数値', JSON.stringify({ 'bay-team': { match: 1 } })],
    ['画面名が空', JSON.stringify({ 'bay-team': { match: '' } })],
    ['画面名が長すぎる（21文字）', JSON.stringify({ 'bay-team': { match: 'a'.repeat(21) } })],
  ])('load_withBrokenContent_%s_returnsNull', (_label, content) => {
    window.localStorage.setItem(BOTTOM_SCREEN_STORAGE_KEY, content);
    expect(newMemory().memory.load('bay-team', 'match')).toBeNull();
    expect(raw()).toBe(content);
  });

  it('load_acceptsMaximumLengthScreenName_boundary', () => {
    const name = 'a'.repeat(20);
    window.localStorage.setItem(BOTTOM_SCREEN_STORAGE_KEY, JSON.stringify({ 'bay-team': { match: name } }));
    expect(newMemory().memory.load('bay-team', 'match')).toBe(name);
  });

  it('load_withOneBrokenTab_stillReadsOtherTab', () => {
    window.localStorage.setItem(BOTTOM_SCREEN_STORAGE_KEY, JSON.stringify({ 'bay-team': { match: 3, practice: 'roster' } }));
    const { memory } = newMemory();
    expect(memory.load('bay-team', 'match')).toBeNull();
    expect(memory.load('bay-team', 'practice')).toBe('roster');
  });

  it('save_overBrokenContent_overwritesWithValidShape', () => {
    window.localStorage.setItem(BOTTOM_SCREEN_STORAGE_KEY, 'not json');
    const { memory } = newMemory();
    memory.save('bay-team', 'match', 'progress');
    expect(JSON.parse(raw() ?? 'null')).toEqual({ 'bay-team': { match: 'progress' } });
  });

  it('save_dropsBrokenPartsOfOtherTeamsButKeepsValidOnes', () => {
    window.localStorage.setItem(
      BOTTOM_SCREEN_STORAGE_KEY,
      JSON.stringify({ 'other-team': { match: 'edit', practice: 7 }, 'bad-team': 'x' }),
    );
    newMemory().memory.save('bay-team', 'match', 'progress');
    expect(JSON.parse(raw() ?? 'null')).toEqual({ 'other-team': { match: 'edit' }, 'bad-team': {}, 'bay-team': { match: 'progress' } });
  });

  it.each([
    ['長すぎる（21文字）', 'a'.repeat(21)],
    ['空', ''],
  ])('save_withInvalidScreenName_%s_doesNothing', (_label, screen) => {
    const { memory } = newMemory();
    memory.save('bay-team', 'match', 'progress');
    memory.save('bay-team', 'match', screen);
    expect(memory.load('bay-team', 'match')).toBe('progress');
  });

  it('save_acceptsMaximumLengthScreenName_boundary', () => {
    const name = 'a'.repeat(20);
    const { memory } = newMemory();
    memory.save('bay-team', 'practice', name);
    expect(memory.load('bay-team', 'practice')).toBe(name);
  });

  it('save_withPrototypeLikeTeamId_isStoredAsPlainKey', () => {
    const { memory } = newMemory();
    memory.save('__proto__', 'match', 'progress');
    expect(memory.load('__proto__', 'match')).toBe('progress');
    expect(memory.load('other-team', 'match')).toBeNull();
  });

  it('withoutStorage_neverThrows', () => {
    const { memory } = newMemory(null);
    expect(memory.load('bay-team', 'match')).toBeNull();
    expect(() => memory.save('bay-team', 'match', 'progress')).not.toThrow();
    expect(memory.load('bay-team', 'match')).toBeNull();
    expect(raw()).toBeNull();
  });

  it('withFailingStorage_neverThrowsAndLogsReasonKind', () => {
    const { memory, sink } = newMemory(failingStorage());
    expect(memory.load('bay-team', 'match')).toBeNull();
    expect(() => memory.save('bay-team', 'match', 'progress')).not.toThrow();
    const logs = sink.lines.join('\n');
    expect(logs).toContain('SecurityError');
    expect(logs).toContain('QuotaExceededError');
  });

  it('save_whenQuotaExceeded_neverThrowsAndLogsKind', () => {
    const { memory, sink } = newMemory(fullStorage());
    expect(() => memory.save('bay-team', 'match', 'progress')).not.toThrow();
    expect(sink.lines.join('\n')).toContain('QuotaExceededError');
  });

  it('logs_doNotContainSavedValues', () => {
    window.localStorage.setItem(BOTTOM_SCREEN_STORAGE_KEY, 'secret-screen-not-json');
    const { memory, sink } = newMemory();
    memory.load('bay-team', 'match');
    expect(sink.lines.join('\n')).not.toContain('secret-screen');
  });
});
