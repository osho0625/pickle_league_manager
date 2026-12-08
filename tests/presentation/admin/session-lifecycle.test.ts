import { describe, expect, it } from 'vitest';
import type { AdminSessionModel } from '@/application/admin/admin-session-model';
import type { PracticeStateCache } from '@/application/admin/ports/practice-state-cache';
import { TeamId } from '@/domain/team/team-id';
import { applyDeviceCopyPolicy, deviceCopyToClear } from '@/presentation/admin/device-copy-policy';
import { createSessionLifecycle } from '@/presentation/admin/session-lifecycle';

const LOGGED_OUT: AdminSessionModel = { state: 'LoggedOut', lockedUntil: null, notice: null };
const TOKEN_REJECTED: AdminSessionModel = { state: 'LoggedOut', lockedUntil: null, notice: 'TokenRejected' };
const VERIFYING: AdminSessionModel = { state: 'Verifying', lockedUntil: null, notice: null };
const LOCKED: AdminSessionModel = { state: 'Locked', lockedUntil: new Date(0), notice: null };
const LOGGED_IN: AdminSessionModel = { state: 'LoggedIn', lockedUntil: null, notice: null };

describe('deviceCopyToClear', () => {
  const ctx = (lastTeamId: string | null, wasLoggedIn: boolean, currentTeamId: string | null) => ({ lastTeamId, wasLoggedIn, currentTeamId });
  it('運営のログアウト（ログイン済みから LoggedOut・通知なし）は、最後のチームの写しを消す', () => {
    expect(deviceCopyToClear(ctx('team-a', true, null), LOGGED_OUT)).toBe('team-a');
  });
  it('トークン無効・ロック・ログイン確認中では消さない', () => {
    expect(deviceCopyToClear(ctx('team-a', true, null), TOKEN_REJECTED)).toBeNull();
    expect(deviceCopyToClear(ctx('team-a', false, null), LOCKED)).toBeNull();
    expect(deviceCopyToClear(ctx('team-a', false, null), VERIFYING)).toBeNull();
  });
  it('ログイン済みでなかった LoggedOut（ログイン失敗など）では消さない', () => {
    expect(deviceCopyToClear(ctx('team-a', false, null), LOGGED_OUT)).toBeNull();
  });
  it('別のチームでログインしたら前のチームの写しを消し、同じチームの再ログインでは消さない', () => {
    expect(deviceCopyToClear(ctx('team-a', false, 'team-b'), LOGGED_IN)).toBe('team-a');
    expect(deviceCopyToClear(ctx('team-a', false, 'team-a'), LOGGED_IN)).toBeNull();
  });
  it('最後のチームがなければ消さない', () => {
    expect(deviceCopyToClear(ctx(null, true, 'team-b'), LOGGED_IN)).toBeNull();
    expect(deviceCopyToClear(ctx(null, true, null), LOGGED_OUT)).toBeNull();
  });
  it('applyDeviceCopyPolicy は決めたチームだけ cache.clear する', () => {
    const cleared: string[] = [];
    const cache = { clear: (teamId: string) => void cleared.push(teamId) } as unknown as PracticeStateCache;
    expect(applyDeviceCopyPolicy(cache, ctx('team-a', true, null), LOGGED_OUT)).toBe('team-a');
    expect(applyDeviceCopyPolicy(cache, ctx('team-a', true, null), TOKEN_REJECTED)).toBeNull();
    expect(cleared).toEqual(['team-a']);
  });
});

describe('createSessionLifecycle', () => {
  function setup() {
    const log: string[] = [];
    let team: TeamId | null = null;
    const listener = createSessionLifecycle({
      currentTeam: () => team,
      undo: { clear: () => void log.push('undo.clear') },
      mode: { reset: () => void log.push('mode.reset') },
      workspace: { start: (t) => void log.push(`workspace.start:${t.value}`), stop: () => void log.push('workspace.stop') },
      practiceSync: { dispose: () => void log.push('sync.dispose'), restore: (id) => void log.push(`sync.restore:${id}`) },
      practiceWorkspace: {
        start: () => {
          log.push('practice.start');
          return Promise.resolve();
        },
      },
      cache: { clear: (id) => void log.push(`cache.clear:${id}`), load: () => null, save: () => undefined },
      onTeamLoggedIn: (t) => void log.push(`onTeamLoggedIn:${t.value}`),
    });
    return {
      log,
      loginAs: (id: string) => {
        team = TeamId.create(id);
        listener(LOGGED_IN);
      },
      emit: (model: AdminSessionModel) => {
        listener(model);
      },
    };
  }
  const cacheClears = (log: readonly string[]) => log.filter((entry) => entry.startsWith('cache.clear'));

  it('ログイン済みになったら購読を始め、同じチームの通知では繰り返さない', () => {
    const s = setup();
    s.loginAs('team-a');
    s.emit(LOGGED_IN);
    expect(s.log).toEqual(['workspace.start:team-a', 'sync.restore:team-a', 'practice.start', 'onTeamLoggedIn:team-a']);
  });
  it('運営のログアウトで購読を止め、写しを消す', () => {
    const s = setup();
    s.loginAs('team-a');
    s.log.length = 0;
    s.emit(LOGGED_OUT);
    expect(s.log).toEqual(['undo.clear', 'mode.reset', 'workspace.stop', 'sync.dispose', 'cache.clear:team-a']);
  });
  it('トークン無効では mode.reset を呼び、購読を止めるが写しは消さない（下部画面の記憶にも触れない）', () => {
    const s = setup();
    s.loginAs('team-a');
    s.log.length = 0;
    s.emit(TOKEN_REJECTED);
    expect(s.log).toContain('mode.reset');
    expect(s.log).toContain('sync.dispose');
    expect(cacheClears(s.log)).toEqual([]);
  });
  it('ロック・ログイン確認中でも写しは消さない', () => {
    const s = setup();
    s.loginAs('team-a');
    s.log.length = 0;
    s.emit(LOCKED);
    s.emit(VERIFYING);
    expect(cacheClears(s.log)).toEqual([]);
  });
  it('A がトークン無効で落ちたあと B でログインすると、A の写しを消す（Verifying を経由しても）', () => {
    const s = setup();
    s.loginAs('team-a');
    s.emit(TOKEN_REJECTED);
    s.emit(VERIFYING);
    s.log.length = 0;
    s.loginAs('team-b');
    expect(cacheClears(s.log)).toEqual(['cache.clear:team-a']);
    expect(s.log).toContain('sync.restore:team-b');
  });
  it('A がログアウトしたあと A で再ログインしても、新たに写しを消さない', () => {
    const s = setup();
    s.loginAs('team-a');
    s.emit(LOGGED_OUT);
    s.log.length = 0;
    s.loginAs('team-a');
    expect(cacheClears(s.log)).toEqual([]);
  });
  it('ロック後に別チームでログインしても前チームの写しを消す', () => {
    const s = setup();
    s.loginAs('team-a');
    s.emit(LOCKED);
    s.log.length = 0;
    s.loginAs('team-b');
    expect(cacheClears(s.log)).toEqual(['cache.clear:team-a']);
  });
});
