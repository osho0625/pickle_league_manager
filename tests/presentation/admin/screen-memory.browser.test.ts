import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { BottomScreenMemory } from '@/application/admin/ports/bottom-screen-memory';
import { BOTTOM_SCREEN_STORAGE_KEY, LocalStorageBottomScreenMemory } from '@/infrastructure/admin/local-storage-bottom-screen-memory';
import { rememberedMatchScreen, rememberedPracticeView, rememberScreens } from '@/presentation/admin/screen-memory';
import { createLogger } from '@/shared/logger';

const TEAM = 'team-a';
const OTHER_TEAM = 'team-b';

/** 実の localStorage に書き、`setItem` の呼び出しだけを数える Storage 互換の入れ物。 */
class CountingStorage implements Storage {
  setItemCount = 0;
  get length(): number {
    return window.localStorage.length;
  }
  clear(): void {
    window.localStorage.clear();
  }
  getItem(key: string): string | null {
    return window.localStorage.getItem(key);
  }
  key(index: number): string | null {
    return window.localStorage.key(index);
  }
  removeItem(key: string): void {
    window.localStorage.removeItem(key);
  }
  setItem(key: string, value: string): void {
    this.setItemCount += 1;
    window.localStorage.setItem(key, value);
  }
  [name: string]: unknown;
}

function memoryOn(storage: Storage | null): BottomScreenMemory {
  return new LocalStorageBottomScreenMemory(storage, createLogger('test/screen-memory'));
}

beforeEach(() => {
  window.localStorage.removeItem(BOTTOM_SCREEN_STORAGE_KEY);
});
afterEach(() => {
  window.localStorage.removeItem(BOTTOM_SCREEN_STORAGE_KEY);
});

describe('rememberedMatchScreen（D-028-1）', () => {
  it('noMemory_returnsProgress_AC075', () => {
    expect(rememberedMatchScreen(memoryOn(window.localStorage), TEAM)).toBe('progress');
  });

  it.each(['progress', 'edit', 'import', 'settings', 'share'] as const)('savedScreen_%s_isReturned', (screen) => {
    const memory = memoryOn(window.localStorage);
    memory.save(TEAM, 'match', screen);
    expect(rememberedMatchScreen(memory, TEAM)).toBe(screen);
  });

  it.each(['events', 'practice', 'login', 'toString', '__proto__', 'unknown'])('disallowedValue_%s_fallsBackToProgress_AC075', (value) => {
    const memory = memoryOn(window.localStorage);
    memory.save(TEAM, 'match', value);
    expect(rememberedMatchScreen(memory, TEAM)).toBe('progress');
  });

  it('nullTeam_returnsProgressWithoutReading', () => {
    const memory = memoryOn(window.localStorage);
    memory.save(TEAM, 'match', 'edit');
    expect(rememberedMatchScreen(memory, null)).toBe('progress');
  });

  it('isPerTeam', () => {
    const memory = memoryOn(window.localStorage);
    memory.save(TEAM, 'match', 'edit');
    expect(rememberedMatchScreen(memory, OTHER_TEAM)).toBe('progress');
  });

  it('storageUnavailable_returnsProgress', () => {
    expect(rememberedMatchScreen(memoryOn(null), TEAM)).toBe('progress');
  });
});

describe('rememberedPracticeView（D-028-2）', () => {
  it('noMemory_returnsPlay_AC075', () => {
    expect(rememberedPracticeView(memoryOn(window.localStorage), TEAM)).toBe('play');
  });

  it.each(['play', 'roster', 'settings', 'share'] as const)('savedView_%s_isReturned', (view) => {
    const memory = memoryOn(window.localStorage);
    memory.save(TEAM, 'practice', view);
    expect(rememberedPracticeView(memory, TEAM)).toBe(view);
  });

  it.each(['standings', 'progress', 'practice', 'toString', 'unknown'])('disallowedValue_%s_fallsBackToPlay_AC020_AC075', (value) => {
    const memory = memoryOn(window.localStorage);
    memory.save(TEAM, 'practice', value);
    expect(rememberedPracticeView(memory, TEAM)).toBe('play');
  });

  it('practiceShare_afterReloadAndRelogin_opensShare_AC030', () => {
    // 練習で QR を開いたことを記憶 → 端末の保存（localStorage）を読む新しい記憶（再読み込み・再ログイン相当）でも share で開く。
    rememberScreens(memoryOn(window.localStorage), TEAM, 'practice', 'practice', 'share');
    expect(memoryOn(window.localStorage).load(TEAM, 'practice')).toBe('share');
    expect(rememberedPracticeView(memoryOn(window.localStorage), TEAM)).toBe('share');
    expect(rememberedPracticeView(memoryOn(window.localStorage), OTHER_TEAM)).toBe('play');
  });

  it.each(['standings', 'Share', ' share', 'qr', '__proto__'])('practiceTamperedValue_%s_opensPlay_AC030', (value) => {
    const memory = memoryOn(window.localStorage);
    memory.save(TEAM, 'practice', value);
    expect(rememberedPracticeView(memory, TEAM)).toBe('play');
  });

  it('matchShare_rememberedBeforeThisChange_stillOpensShare_AC023', () => {
    const memory = memoryOn(window.localStorage);
    memory.save(TEAM, 'match', 'share');
    expect(rememberedMatchScreen(memory, TEAM)).toBe('share');
  });

  it('rememberedStandings_isRewrittenToPlayOnTheNextRemember_AC020', () => {
    const memory = memoryOn(window.localStorage);
    memory.save(TEAM, 'practice', 'standings');
    const view = rememberedPracticeView(memory, TEAM);
    expect(view).toBe('play');
    rememberScreens(memory, TEAM, 'practice', 'practice', view);
    expect(memory.load(TEAM, 'practice')).toBe('play');
  });

  it('nullTeam_returnsPlay', () => {
    const memory = memoryOn(window.localStorage);
    memory.save(TEAM, 'practice', 'roster');
    expect(rememberedPracticeView(memory, null)).toBe('play');
  });

  it('isPerTeamAndPerTab', () => {
    const memory = memoryOn(window.localStorage);
    memory.save(TEAM, 'practice', 'roster');
    memory.save(TEAM, 'match', 'edit');
    expect(rememberedPracticeView(memory, OTHER_TEAM)).toBe('play');
    expect(rememberedPracticeView(memory, TEAM)).toBe('roster');
    expect(rememberedMatchScreen(memory, TEAM)).toBe('edit');
  });
});

describe('rememberScreens（D-028-3）', () => {
  it('practiceModeOnPractice_savesPracticeView', () => {
    const memory = memoryOn(window.localStorage);
    rememberScreens(memory, TEAM, 'practice', 'practice', 'standings');
    expect(memory.load(TEAM, 'practice')).toBe('standings');
    expect(memory.load(TEAM, 'match')).toBeNull();
  });

  it.each(['progress', 'edit', 'import', 'settings', 'share'] as const)('matchModeOnTab_%s_savesRoute', (route) => {
    const memory = memoryOn(window.localStorage);
    rememberScreens(memory, TEAM, 'match', route, 'roster');
    expect(memory.load(TEAM, 'match')).toBe(route);
    expect(memory.load(TEAM, 'practice')).toBeNull();
  });

  it('unselectedMode_writesNothing', () => {
    const storage = new CountingStorage();
    rememberScreens(memoryOn(storage), TEAM, 'unselected', 'progress', 'play');
    rememberScreens(memoryOn(storage), TEAM, 'unselected', 'practice', 'play');
    expect(storage.setItemCount).toBe(0);
  });

  it.each(['events', 'login'] as const)('matchModeOnRoute_%s_writesNothing', (route) => {
    const storage = new CountingStorage();
    rememberScreens(memoryOn(storage), TEAM, 'match', route, 'play');
    expect(storage.setItemCount).toBe(0);
  });

  it.each(['progress', 'events', 'login'] as const)('practiceModeOnRoute_%s_writesNothing', (route) => {
    const storage = new CountingStorage();
    rememberScreens(memoryOn(storage), TEAM, 'practice', route, 'roster');
    expect(storage.setItemCount).toBe(0);
  });

  it('nullTeam_writesNothing', () => {
    const storage = new CountingStorage();
    rememberScreens(memoryOn(storage), null, 'practice', 'practice', 'roster');
    expect(storage.setItemCount).toBe(0);
  });

  it('sameValue_isWrittenOnlyOnce_changeIsWrittenAgain', () => {
    const storage = new CountingStorage();
    const memory = memoryOn(storage);
    rememberScreens(memory, TEAM, 'practice', 'practice', 'roster');
    rememberScreens(memory, TEAM, 'practice', 'practice', 'roster');
    rememberScreens(memory, TEAM, 'practice', 'practice', 'roster');
    expect(storage.setItemCount).toBe(1);
    rememberScreens(memory, TEAM, 'practice', 'practice', 'settings');
    expect(storage.setItemCount).toBe(2);
    rememberScreens(memory, TEAM, 'match', 'edit', 'settings');
    rememberScreens(memory, TEAM, 'match', 'edit', 'settings');
    expect(storage.setItemCount).toBe(3);
  });

  it('isPerTeam_andKeepsOtherTeamAndTab', () => {
    const memory = memoryOn(window.localStorage);
    rememberScreens(memory, TEAM, 'practice', 'practice', 'roster');
    rememberScreens(memory, OTHER_TEAM, 'practice', 'practice', 'standings');
    rememberScreens(memory, TEAM, 'match', 'share', 'roster');
    expect(memory.load(TEAM, 'practice')).toBe('roster');
    expect(memory.load(OTHER_TEAM, 'practice')).toBe('standings');
    expect(memory.load(TEAM, 'match')).toBe('share');
  });

  it('holdsNoStateBetweenCalls_freshMemoryOverwritesSameValue', () => {
    const first = new CountingStorage();
    rememberScreens(memoryOn(first), TEAM, 'practice', 'practice', 'roster');
    window.localStorage.removeItem(BOTTOM_SCREEN_STORAGE_KEY);
    const second = new CountingStorage();
    rememberScreens(memoryOn(second), TEAM, 'practice', 'practice', 'roster');
    expect(second.setItemCount).toBe(1);
  });

  it('storageUnavailable_doesNotThrow', () => {
    expect(() => rememberScreens(memoryOn(null), TEAM, 'practice', 'practice', 'roster')).not.toThrow();
  });
});
