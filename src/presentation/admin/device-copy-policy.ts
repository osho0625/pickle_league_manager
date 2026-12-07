import type { AdminSessionModel } from '@/application/admin/admin-session-model';
import type { PracticeStateCache } from '@/application/admin/ports/practice-state-cache';

/** 写しを消すかの判断に必要な、直前までの状況。 */
export interface DeviceCopyContext {
  /** 最後にログインしていたチーム（ログアウト・トークン無効・ログイン確認中でも null に戻さない）。 */
  readonly lastTeamId: string | null;
  /** 直前までログイン済みだったか。 */
  readonly wasLoggedIn: boolean;
  /** 変化後にログインしているチーム（未ログインは null）。 */
  readonly currentTeamId: string | null;
}

/**
 * 認証状態が変わったとき、端末の写し（名簿の名前・成績）を消すべきチームを返す。消さないなら null。
 * 消す場合は次の 2 つ。共有端末に名簿を残さないため。
 * - 運営が自分でログアウトした（ログイン済みから LoggedOut になり、トークン無効の通知なし）
 * - 前回と別のチームでログインした（途中でトークン無効・ロック・ログイン確認中を経ていても）
 * トークン無効・ロックだけでは消さない（再ログイン後の初回表示用に残す）。同じチームへの再ログインでも消さない。
 */
export function deviceCopyToClear(context: DeviceCopyContext, model: AdminSessionModel): string | null {
  const { lastTeamId } = context;
  if (lastTeamId === null) {
    return null;
  }
  if (model.state === 'LoggedOut') {
    return context.wasLoggedIn && model.notice === null ? lastTeamId : null;
  }
  if (model.state === 'LoggedIn' && context.currentTeamId !== null && context.currentTeamId !== lastTeamId) {
    return lastTeamId;
  }
  return null;
}

/**
 * `deviceCopyToClear` で決めたチームの写しを消す。
 * @returns 消したチームのID。消さなかったときは null
 */
export function applyDeviceCopyPolicy(cache: PracticeStateCache, context: DeviceCopyContext, model: AdminSessionModel): string | null {
  const teamId = deviceCopyToClear(context, model);
  if (teamId !== null) {
    cache.clear(teamId);
  }
  return teamId;
}
