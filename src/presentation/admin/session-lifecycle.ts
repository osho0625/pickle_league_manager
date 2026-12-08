import type { AdminSessionListener } from '@/application/admin/admin-session-model';
import type { AdminWorkspace } from '@/application/admin/admin-workspace';
import type { ModeService } from '@/application/admin/mode-service';
import type { PracticeStateCache } from '@/application/admin/ports/practice-state-cache';
import type { PracticeRecordWorkspace } from '@/application/admin/practice/practice-record-workspace';
import type { PracticeSyncService } from '@/application/admin/practice/practice-sync-service';
import type { UndoRegistry } from '@/application/admin/undo/undo-registry';
import type { TeamId } from '@/domain/team/team-id';
import { applyDeviceCopyPolicy } from '@/presentation/admin/device-copy-policy';

/** 認証状態の変化に応じて動かす部品（試験では差し替える）。 */
export interface SessionLifecycleDeps {
  /** ログイン中のチーム（未ログインは null）。 */
  readonly currentTeam: () => TeamId | null;
  readonly undo: Pick<UndoRegistry, 'clear'>;
  readonly mode: Pick<ModeService, 'restore'>;
  readonly workspace: Pick<AdminWorkspace, 'start' | 'stop'>;
  readonly practiceSync: Pick<PracticeSyncService, 'dispose' | 'restore'>;
  readonly practiceWorkspace: Pick<PracticeRecordWorkspace, 'start'>;
  readonly cache: PracticeStateCache;
  /** チームでログインした直後（最後のチームの記録・モードの復元など、画面側の後処理）。 */
  readonly onTeamLoggedIn: (team: TeamId) => void;
}

/**
 * 認証状態の購読処理を作る。
 * ログアウト・トークン無効では、取り消し・モード・ワークスペースの購読を破棄する（AC-027・AC-136）。
 * 別のチームでログインしたときは、前のチームの取り消しと端末の写しを残さない。
 * 未送信キューは端末に残る（回線監視と再送タイマーを止めるだけ。送信のたびに保存済み）。
 */
export function createSessionLifecycle(deps: SessionLifecycleDeps): AdminSessionListener {
  let loggedInTeamId: string | null = null;
  // ログアウト・トークン無効・ログイン確認中を経ても null に戻さない（別チームのログインで前チームの写しを消すため）。
  let lastTeamId: string | null = null;
  return (model) => {
    if (model.state !== 'LoggedIn') {
      deps.undo.clear();
      deps.mode.restore('unselected');
      const wasLoggedIn = loggedInTeamId !== null;
      if (wasLoggedIn) {
        deps.workspace.stop();
        deps.practiceSync.dispose();
      }
      applyDeviceCopyPolicy(deps.cache, { lastTeamId, wasLoggedIn, currentTeamId: null }, model);
      loggedInTeamId = null;
      return;
    }
    const team = deps.currentTeam();
    const teamId = team?.value ?? null;
    if (team === null || teamId === null || teamId === loggedInTeamId) {
      return;
    }
    if (loggedInTeamId !== null) {
      deps.undo.clear();
    }
    applyDeviceCopyPolicy(deps.cache, { lastTeamId, wasLoggedIn: loggedInTeamId !== null, currentTeamId: teamId }, model);
    deps.workspace.start(team);
    deps.practiceSync.restore(teamId);
    void deps.practiceWorkspace.start();
    loggedInTeamId = teamId;
    lastTeamId = teamId;
    deps.onTeamLoggedIn(team);
  };
}
