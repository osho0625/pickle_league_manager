import type { PracticeRecordWorkspace } from '@/application/admin/practice/practice-record-workspace';
import type { PracticeApplyResult } from '@/application/admin/practice/practice-record-workspace-model';
import { MemberId } from '@/domain/practice/member-id';
import type { ActionContext } from '@/presentation/admin/handler-support';
import { defaultCourtCount, MAX_COURTS } from '@/presentation/admin/render-practice-play';
/** 入れ替えの途中の状態を戻す。 */
function resetSwap(ctx: ActionContext): void {
  ctx.ui.practice.swapMode = false;
  ctx.ui.practice.swapFirst = null;
}
/** ラウンドの作成・作り直しの結果を画面の状態に反映する。 */
function reflectRoundResult(ctx: ActionContext, result: PracticeApplyResult): void {
  ctx.ui.practice.roundError = result.ok ? null : result.error;
  if (result.ok) {
    resetSwap(ctx);
  }
  ctx.rerender();
}
/** コート数の入力欄の値（空なら参加者数からの既定）。整数でなければ NaN。 */
function courtCountOf(ctx: ActionContext): number {
  const raw = ctx.ui.practice.courtCountInput.trim();
  if (raw === '') {
    return defaultCourtCount(ctx.services.practice.workspace.model().record.roster.participants().length);
  }
  return /^\d+$/.test(raw) ? Number(raw) : Number.NaN;
}
/** コート数の範囲（1〜25）の検査。範囲外は失敗を画面の状態に入れて再描画し、false を返す。 */
function courtCountValid(ctx: ActionContext, count: number): boolean {
  if (Number.isInteger(count) && count >= 1 && count <= MAX_COURTS) {
    return true;
  }
  ctx.ui.practice.roundError = { code: 'COURT_COUNT_INVALID' };
  ctx.rerender();
  return false;
}
/** 次の試合を組む（人数不足・コート数の誤りは理由を出す。AC-049・053・119）。 */
export function startRound(ctx: ActionContext): void {
  const count = courtCountOf(ctx);
  if (courtCountValid(ctx, count)) {
    reflectRoundResult(ctx, ctx.services.practice.rounds.createNextRound(count));
  }
}
/** 最新のラウンドを作り直す（そのラウンドの結果は消える）。 */
export function redoRound(ctx: ActionContext): void {
  const count = courtCountOf(ctx);
  if (courtCountValid(ctx, count)) {
    reflectRoundResult(ctx, ctx.services.practice.rounds.redoLatest(count));
  }
}
/** 入れ替えを始める（名前がボタンになる）。 */
export function startSwap(ctx: ActionContext): void {
  ctx.ui.practice.swapMode = true;
  ctx.ui.practice.swapFirst = null;
  ctx.ui.practice.roundError = null;
  ctx.rerender();
}
/**
 * 入れ替えで名前を選ぶ。1人目は覚え、同じ人をもう一度押すと1人目を取り消す。2人目で入れ替えを確定して終える。
 * 入れ替えできない組は理由を出し、1人目を選び直せる。
 */
export function pickSwap(ctx: ActionContext, id: MemberId): void {
  const practice = ctx.ui.practice;
  if (!practice.swapMode) {
    return;
  }
  const first = practice.swapFirst;
  if (first === null) {
    practice.swapFirst = id.value;
    practice.roundError = null;
  } else if (first === id.value) {
    practice.swapFirst = null;
  } else {
    const firstId = MemberId.of(first);
    const result = ctx.services.practice.workspace.apply((record) => {
      const swapped = record.swapInLatestRound(firstId, id);
      const round = swapped.ok ? swapped.value.rounds[swapped.value.rounds.length - 1] : undefined;
      if (!swapped.ok) {
        return swapped;
      }
      return round === undefined ? { ok: false, error: { code: 'NO_ROUND' } } : { ok: true, value: { record: swapped.value, operation: { kind: 'saveRound', round } } };
    });
    practice.roundError = result.ok ? null : result.error;
    practice.swapFirst = null;
    if (result.ok) {
      resetSwap(ctx);
    }
  }
  ctx.rerender();
}
/** 入れ替えを取り消す。 */
export function cancelSwap(ctx: ActionContext): void {
  resetSwap(ctx);
  ctx.rerender();
}
/**
 * ドラムロールの確定を結果として保存する（AC-066〜069）。もう一方が未入力なら 0 として扱う。
 * 点数は 0〜30（範囲外はドラムロールが選べないが、念のためドメインが拒否する）。
 * @param workspace 練習の作業場
 * @param matchId 試合の ID
 * @param side 確定した側
 * @param value 確定した値
 */
export function commitScore(workspace: PracticeRecordWorkspace, matchId: string, side: 'A' | 'B', value: number): PracticeApplyResult {
  return workspace.apply((record) => {
    const match = record.rounds.flatMap((round) => round.matches).find((candidate) => candidate.id === matchId);
    if (match === undefined) {
      return { ok: false, error: { code: 'MATCH_NOT_FOUND' } };
    }
    const other = side === 'A' ? match.result.b : match.result.a;
    const next = record.recordResult(matchId, side === 'A' ? value : (other ?? 0), side === 'B' ? value : (other ?? 0));
    return next.ok ? { ok: true, value: { record: next.value, operation: { kind: 'setResult', matchId } } } : next;
  });
}
/** 試合の結果を消す（両方のドラムロールは 0 の未操作に戻る。AC-105）。 */
export function clearResult(ctx: ActionContext, matchId: string): void {
  const result = ctx.services.practice.workspace.apply((record) => {
    const next = record.clearResult(matchId);
    return next.ok ? { ok: true, value: { record: next.value, operation: { kind: 'clearResult', matchId } } } : next;
  });
  ctx.ui.practice.roundError = result.ok ? null : result.error;
  ctx.rerender();
}