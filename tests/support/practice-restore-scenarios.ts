import { describe, expect, it } from 'vitest';
import { LocalStoragePracticeQueueStore } from '@/infrastructure/admin/local-storage-practice-queue-store';
import { boot, enterScore, FakeServer, scoreOf, seedRound, settle } from './practice-restore-kit';
import type { KitStorage } from './practice-restore-kit';

/**
 * 練習の記録の復元の場面（TP-022〜024 と写しの回帰）を、保存領域を差し替えて実行する。
 * unit は MemoryStorage、browser は実 localStorage を渡す。
 * @param title describe の題
 * @param newStorage 試験ごとの空の保存領域
 */
export function defineRestoreScenarios(title: string, newStorage: () => KitStorage): void {
  describe(title, () => {
    it('TP-022: 通信不可のまま再読み込みしても、入れた結果と未送信件数が残り、回復後に送られてもサーバーと一致する', async () => {
      const server = new FakeServer();
      const matchId = await seedRound(server, newStorage());
      const storage = newStorage();
      const first = boot(server, storage);
      first.sync.restore('team-1');
      await first.workspace.start();
      server.online = false;
      enterScore(first.workspace, matchId, 11, 5);
      await first.sync.idle();
      // 再読み込み（通信不可のまま）: 新しいインスタンス・同じ保存領域
      const second = boot(server, storage);
      second.sync.restore('team-1');
      await second.workspace.start();
      expect(second.workspace.model().loadStatus).toBe('Ready');
      expect(scoreOf(second.workspace, matchId)).toBe(11);
      expect(second.workspace.model().syncState).toEqual({ kind: 'Pending', count: 1 });
      await second.sync.idle();
      server.online = true;
      second.backOnline();
      await second.sync.idle();
      expect(second.sync.pendingChanges()).toEqual([]);
      expect(server.scoreOf(matchId)).toBe(11);
      expect(scoreOf(second.workspace, matchId)).toBe(11);
    });

    it('TP-023: 端末を開き直しても（保存領域の引き継ぎ）、未送信の結果が表示に残り、送信後も一致する', async () => {
      const server = new FakeServer();
      const matchId = await seedRound(server, newStorage());
      const storage = newStorage();
      const first = boot(server, storage);
      first.sync.restore('team-1');
      await first.workspace.start();
      server.online = false;
      enterScore(first.workspace, matchId, 11, 3);
      await first.sync.idle();
      const reopened = boot(server, storage);
      reopened.sync.restore('team-1');
      await reopened.workspace.start();
      expect(scoreOf(reopened.workspace, matchId)).toBe(11);
      expect(reopened.workspace.model().syncState.kind).toBe('Pending');
      await reopened.sync.idle();
      server.online = true;
      reopened.backOnline();
      await reopened.sync.idle();
      await reopened.workspace.refreshProgress(true);
      expect(reopened.workspace.model().syncState).toEqual({ kind: 'Saved' });
      expect(scoreOf(reopened.workspace, matchId)).toBe(11);
      expect(server.scoreOf(matchId)).toBe(11);
    });

    it('TP-024: ログイン無効→再ログインで、未送信の結果が残り、送信が再開されてサーバーと一致する', async () => {
      const server = new FakeServer();
      const matchId = await seedRound(server, newStorage());
      const kit = boot(server, newStorage());
      kit.sync.restore('team-1');
      await kit.workspace.start();
      server.tokenValid = false;
      enterScore(kit.workspace, matchId, 11, 2);
      await kit.sync.idle();
      expect(kit.workspace.model().syncState).toEqual({ kind: 'AwaitingLogin', count: 1 });
      // 再ログイン: トークンが有効に戻り、ログイン直後の初期化（dispose → restore → start）が走る
      server.tokenValid = true;
      kit.session.loggedIn = true;
      kit.sync.dispose();
      kit.sync.restore('team-1');
      await kit.workspace.start();
      expect(scoreOf(kit.workspace, matchId)).toBe(11);
      await kit.sync.idle();
      await kit.workspace.refreshProgress(true);
      expect(server.scoreOf(matchId)).toBe(11);
      expect(kit.workspace.model().syncState).toEqual({ kind: 'Saved' });
      expect(scoreOf(kit.workspace, matchId)).toBe(11);
    });

    /** 未送信の結果1件を端末に残した状態から、開き直しの start() の読み取りが送信確定前の状態を返す競合を作る。 */
    async function raceReopen(keepReadGate: boolean, relogin: boolean) {
      const server = new FakeServer();
      const matchId = await seedRound(server, newStorage());
      const storage = newStorage();
      const first = boot(server, storage);
      first.sync.restore('team-1');
      await first.workspace.start();
      if (relogin) {
        server.tokenValid = false;
      } else {
        server.online = false;
      }
      enterScore(first.workspace, matchId, 11, 3);
      await first.sync.idle();
      server.online = true;
      server.tokenValid = true;
      const kit = boot(server, storage);
      let releaseWrite: () => void = () => undefined;
      let releaseRead: () => void = () => undefined;
      server.writeGate = new Promise<void>((resolve) => {
        releaseWrite = resolve;
      });
      server.readGate = new Promise<void>((resolve) => {
        releaseRead = resolve;
      });
      kit.sync.restore('team-1');
      const starting = kit.workspace.start();
      await settle();
      // start の読み取りは送信の確定前の状態で返答済み（遅れて届く）。この後に送信が確定する。
      if (!keepReadGate) {
        server.readGate = null;
      }
      server.writeGate = null;
      releaseWrite();
      await kit.sync.idle();
      await settle();
      return {
        kit,
        server,
        matchId,
        finishStart: async () => {
          releaseRead();
          await starting;
          await settle();
        },
      };
    }

    it('T-148: 開き直しで、キューの送信が start の読み取り中に確定しても、画面の結果は入力値のまま', async () => {
      const { kit, server, matchId, finishStart } = await raceReopen(true, false);
      await finishStart();
      expect(server.scoreOf(matchId)).toBe(11);
      expect(kit.workspace.model().loadStatus).toBe('Ready');
      expect(kit.workspace.model().syncState).toEqual({ kind: 'Saved' });
      expect(scoreOf(kit.workspace, matchId)).toBe(11);
    });

    it('T-148: refreshProgress が先に完了しても、遅れて戻った start の古い結果で上書きされない', async () => {
      const { kit, matchId, finishStart } = await raceReopen(false, false);
      expect(scoreOf(kit.workspace, matchId)).toBe(11);
      await finishStart();
      expect(kit.workspace.model().loadStatus).toBe('Ready');
      expect(scoreOf(kit.workspace, matchId)).toBe(11);
      expect(kit.workspace.model().syncState).toEqual({ kind: 'Saved' });
    });

    it('T-148: 再ログイン直後（ログイン待ちのキューの再送）でも、読み取り中に送信が確定して画面の結果は入力値のまま', async () => {
      const { kit, server, matchId, finishStart } = await raceReopen(true, true);
      await finishStart();
      expect(server.scoreOf(matchId)).toBe(11);
      expect(scoreOf(kit.workspace, matchId)).toBe(11);
      expect(kit.workspace.model().syncState).toEqual({ kind: 'Saved' });
    });

    /** 結果 11 を未送信で端末に残し、新しい起動で start と送信を同時に走らせる準備をする（書き込みは writeGate で保留）。 */
    async function reopenWithQueuedScore() {
      const server = new FakeServer();
      const matchId = await seedRound(server, newStorage());
      const storage = newStorage();
      const first = boot(server, storage);
      first.sync.restore('team-1');
      await first.workspace.start();
      server.online = false;
      enterScore(first.workspace, matchId, 11, 3);
      await first.sync.idle();
      server.online = true;
      const kit = boot(server, storage);
      let releaseWrite: () => void = () => undefined;
      server.writeGate = new Promise<void>((resolve) => {
        releaseWrite = resolve;
      });
      return { server, matchId, kit, releaseWrite: () => releaseWrite() };
    }

    it('T-148: 重ね直した結果が、別端末が後から変えたサーバーの最終状態と食い違っても、再取得で収束する', async () => {
      const { server, matchId, kit, releaseWrite } = await reopenWithQueuedScore();
      let releaseLate: () => void = () => undefined;
      server.lateReadGate = new Promise<void>((resolve) => {
        releaseLate = resolve;
      });
      kit.sync.restore('team-1');
      const starting = kit.workspace.start();
      await settle();
      // 端末1の 11 が確定（Saved で refreshProgress も始まる）→ 別端末が 7 に変更 → その後に両方の読み取りが 7 を返す
      server.writeGate = null;
      releaseWrite();
      await kit.sync.idle();
      await settle();
      expect(server.scoreOf(matchId)).toBe(11);
      server.setScoreDirect(matchId, 7, 5);
      server.lateReadGate = null;
      releaseLate();
      await starting;
      await settle();
      await settle();
      expect(server.scoreOf(matchId)).toBe(7);
      expect(kit.workspace.model().syncState).toEqual({ kind: 'Saved' });
      expect(scoreOf(kit.workspace, matchId)).toBe(7);
    });

    it('T-148: 後から始めた読み取りが記録を採用済みなら、遅れて失敗した start は記録を空に戻さない', async () => {
      const { server, matchId, kit, releaseWrite } = await reopenWithQueuedScore();
      let releaseRead: () => void = () => undefined;
      server.readGate = new Promise<void>((resolve) => {
        releaseRead = resolve;
      });
      // start の読み取りは通信失敗で返答済み（遅れて届く）
      server.readsFail = true;
      kit.cache.clear('team-1');
      kit.sync.restore('team-1');
      const starting = kit.workspace.start();
      await settle();
      server.readsFail = false;
      server.readGate = null;
      server.writeGate = null;
      releaseWrite();
      await kit.sync.idle();
      await settle();
      expect(scoreOf(kit.workspace, matchId)).toBe(11);
      // 再取得が保存した写しを消し、遅れて届く失敗が写しで代わらず、start の読み込み失敗になるようにする
      kit.cache.clear('team-1');
      releaseRead();
      await starting;
      await settle();
      expect(kit.workspace.model().loadStatus).toBe('Ready');
      expect(kit.workspace.model().record.roster.members).toHaveLength(8);
      expect(scoreOf(kit.workspace, matchId)).toBe(11);
    });

    it('送信成功（Saved）の直後に読み取りが通信失敗しても、入れた結果は古い写しに巻き戻らない', async () => {
      const server = new FakeServer();
      const matchId = await seedRound(server, newStorage());
      const kit = boot(server, newStorage());
      kit.sync.restore('team-1');
      await kit.workspace.start();
      expect(scoreOf(kit.workspace, matchId)).toBeNull();
      server.readsFail = true;
      enterScore(kit.workspace, matchId, 11, 4);
      await kit.sync.idle();
      await settle();
      await kit.workspace.refreshProgress(true);
      await kit.workspace.refreshProgress();
      expect(kit.workspace.model().syncState).toEqual({ kind: 'Saved' });
      expect(server.scoreOf(matchId)).toBe(11);
      expect(scoreOf(kit.workspace, matchId)).toBe(11);
    });

    it('読み取り中にチームが切り替わっても、他チームの写しは保存されず、切替先の通信不可で表示されない', async () => {
      const server = new FakeServer();
      const storage = newStorage();
      const kit = boot(server, storage, { team: 'team-A', loggedIn: true });
      let release: () => void = () => undefined;
      server.readGate = new Promise<void>((resolve) => {
        release = resolve;
      });
      const reading = kit.workspace.start();
      kit.session.team = 'team-B';
      release();
      await reading;
      server.readGate = null;
      expect(kit.cache.load('team-A')).toBeNull();
      expect(kit.cache.load('team-B')).toBeNull();
      server.readsFail = true;
      await kit.workspace.start();
      expect(kit.workspace.model().loadStatus).toBe('Failed');
      expect(kit.workspace.model().record.roster.members).toHaveLength(0);
    });

    it('A の読み取り中に B へ切り替わり、B の読み込みが済んだあとに A の結果が届いても、B の記録は変わらない', async () => {
      const server = new FakeServer();
      const kit = boot(server, newStorage(), { team: 'team-A', loggedIn: true });
      let release: () => void = () => undefined;
      server.readGate = new Promise<void>((resolve) => {
        release = resolve;
      });
      const readingA = kit.workspace.start();
      kit.session.team = 'team-B';
      server.readGate = null;
      await kit.workspace.start();
      expect(kit.workspace.model().loadStatus).toBe('Ready');
      expect(kit.workspace.model().record.roster.members).toHaveLength(8);
      release();
      await readingA;
      expect(kit.workspace.model().loadStatus).toBe('Ready');
      expect(kit.workspace.model().record.roster.members).toHaveLength(8);
    });

    it('読み取りの途中で手元の入力が進んだら、古い読み取り結果で入れた結果を消さない', async () => {
      const server = new FakeServer();
      const matchId = await seedRound(server, newStorage());
      const kit = boot(server, newStorage());
      kit.sync.restore('team-1');
      await kit.workspace.start();
      let release: () => void = () => undefined;
      server.readGate = new Promise<void>((resolve) => {
        release = resolve;
      });
      const refreshing = kit.workspace.refreshProgress(true);
      server.readGate = null;
      enterScore(kit.workspace, matchId, 11, 6);
      await kit.sync.idle();
      await settle();
      release();
      await refreshing;
      await settle();
      expect(scoreOf(kit.workspace, matchId)).toBe(11);
    });

    it('A の送信中に B へ切り替わり、A の送信がログイン無効で終わっても、B はログイン待ちにならず A のキューは残る', async () => {
      const server = new FakeServer();
      const matchId = await seedRound(server, newStorage());
      const storage = newStorage();
      const kit = boot(server, storage, { team: 'team-A', loggedIn: true });
      kit.sync.restore('team-A');
      await kit.workspace.start();
      let release: () => void = () => undefined;
      server.writeGate = new Promise<void>((resolve) => {
        release = resolve;
      });
      enterScore(kit.workspace, matchId, 11, 1);
      kit.session.team = 'team-B';
      kit.sync.restore('team-B');
      server.writeGate = null;
      server.tokenValid = false;
      release();
      await kit.sync.idle();
      expect(kit.sync.syncState()).toEqual({ kind: 'Saved' });
      expect(new LocalStoragePracticeQueueStore(storage as Storage).load('team-A')).toHaveLength(1);
    });

    it('A の送信中に B へ切り替わり、A の変更が拒否されても、B に A の拒否は出ない', async () => {
      const server = new FakeServer();
      const matchId = await seedRound(server, newStorage());
      const kit = boot(server, newStorage(), { team: 'team-A', loggedIn: true });
      kit.sync.restore('team-A');
      await kit.workspace.start();
      let release: () => void = () => undefined;
      server.writeGate = new Promise<void>((resolve) => {
        release = resolve;
      });
      enterScore(kit.workspace, matchId, 11, 1);
      kit.session.team = 'team-B';
      kit.sync.restore('team-B');
      server.writeGate = null;
      server.rejectWrites = true;
      release();
      await kit.sync.idle();
      expect(kit.sync.syncState()).toEqual({ kind: 'Saved' });
      expect(kit.sync.rejected()).toEqual([]);
    });

    it('A の送信が成功したあとに B へ切り替わっていても、A のキーの保存済みキューから外れ、B のキューは変わらない', async () => {
      const server = new FakeServer();
      const matchId = await seedRound(server, newStorage());
      const storage = newStorage();
      const kit = boot(server, storage, { team: 'team-A', loggedIn: true });
      kit.sync.restore('team-A');
      await kit.workspace.start();
      let release: () => void = () => undefined;
      server.writeGate = new Promise<void>((resolve) => {
        release = resolve;
      });
      enterScore(kit.workspace, matchId, 11, 1);
      const store = new LocalStoragePracticeQueueStore(storage as Storage);
      expect(store.load('team-A')).toHaveLength(1);
      kit.session.team = 'team-B';
      kit.sync.restore('team-B');
      server.writeGate = null;
      release();
      await kit.sync.idle();
      expect(server.scoreOf(matchId)).toBe(11);
      expect(store.load('team-A')).toEqual([]);
      expect(kit.sync.pendingChanges()).toEqual([]);
      expect(kit.sync.syncState()).toEqual({ kind: 'Saved' });
    });

    it('A の送信中に B へ切り替わったあと、B の変更は A の送信が終わってから送られる', async () => {
      const server = new FakeServer();
      const matchId = await seedRound(server, newStorage());
      const kit = boot(server, newStorage(), { team: 'team-A', loggedIn: true });
      kit.sync.restore('team-A');
      await kit.workspace.start();
      let release: () => void = () => undefined;
      server.writeGate = new Promise<void>((resolve) => {
        release = resolve;
      });
      enterScore(kit.workspace, matchId, 11, 1);
      kit.session.team = 'team-B';
      kit.sync.restore('team-B');
      enterScore(kit.workspace, matchId, 11, 2);
      server.writeGate = null;
      release();
      await kit.sync.idle();
      await settle();
      await kit.sync.idle();
      expect(kit.sync.pendingChanges()).toEqual([]);
      expect(kit.sync.syncState()).toEqual({ kind: 'Saved' });
    });

    it('読み込みに失敗しても、未送信の変更があれば空の記録に重ねて表示する（読み込み状態は Failed のまま）', async () => {
      const server = new FakeServer();
      const kit = boot(server, newStorage());
      kit.sync.restore('team-1');
      kit.cache.clear('team-1');
      server.online = false;
      const id = '00000000-0000-4000-8000-0000000000aa';
      kit.sync.enqueue([{ id: 'u', rpc: 'upsertMember', args: { memberId: id, name: '新人', gender: 'FEMALE', participating: true, position: 0 }, targetKey: `member:${id}`, queuedAt: '' }]);
      await kit.sync.idle();
      await kit.workspace.start();
      expect(kit.workspace.model().loadStatus).toBe('Failed');
      expect(kit.workspace.model().record.roster.members.map((m) => m.name.value)).toEqual(['新人']);
    });

    it('A からログインし直した B の読み取りが失敗しても、A の名簿は表示されない', async () => {
      const server = new FakeServer();
      const kit = boot(server, newStorage(), { team: 'team-A', loggedIn: true });
      await kit.workspace.start();
      expect(kit.workspace.model().record.roster.members).toHaveLength(8);
      kit.session.team = 'team-B';
      server.readsFail = true;
      await kit.workspace.start();
      expect(kit.workspace.model().loadStatus).toBe('Failed');
      expect(kit.workspace.model().record.roster.members).toHaveLength(0);
    });

    it('ログアウトで写しを消すと、通信不可で開き直しても前の名簿は出ない（トークン無効の場合は写しが残る）', async () => {
      const { applyDeviceCopyPolicy } = await import('@/presentation/admin/device-copy-policy');
      const server = new FakeServer();
      const storage = newStorage();
      const first = boot(server, storage);
      await first.workspace.start();
      expect(first.cache.load('team-1')).not.toBeNull();
      const lost = { state: 'LoggedOut', lockedUntil: null, notice: 'TokenRejected' } as const;
      const context = { lastTeamId: 'team-1', wasLoggedIn: true, currentTeamId: null };
      expect(applyDeviceCopyPolicy(first.cache, context, lost)).toBeNull();
      expect(first.cache.load('team-1')).not.toBeNull();
      expect(applyDeviceCopyPolicy(first.cache, context, { state: 'LoggedOut', lockedUntil: null, notice: null })).toBe('team-1');
      server.readsFail = true;
      const reopened = boot(server, storage);
      await reopened.workspace.start();
      expect(reopened.workspace.model().loadStatus).toBe('Failed');
      expect(reopened.workspace.model().record.roster.members).toHaveLength(0);
    });
  });
}
