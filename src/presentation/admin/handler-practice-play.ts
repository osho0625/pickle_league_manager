import type { PracticeOpResult } from '@/application/admin/practice/practice-workspace-model';
import { MemberId } from '@/domain/practice/member-id';
import { PracticeSession } from '@/domain/practice/practice-session';
import type { ActionContext } from '@/presentation/admin/handler-support';
/** 点数ボタンの増減として受け付ける値（画面の属性が書き換えられても、これ以外は無視する）。 */
const SCORE_DELTAS: readonly number[] = [-5, -1, 1, 5];
/** 属性の文字列を整数にする（空・小数・文字は null）。 */
function integerOf(raw: string | undefined): number | null {
  if (raw === undefined || !/^-?\d+$/.test(raw)) {
    return null;
  }
  return Number(raw);
}
/** 入れ替えの途中の状態を戻す。 */
function resetSwap(ctx: ActionContext): void {
  ctx.ui.practice.swapMode = false;
  ctx.ui.practice.swapFirst = null;
}
/** ラウンドの作成・作り直しの結果を画面の状態に反映する（失敗は理由を出し、成功は理由を消して入れ替えを終える）。 */
function reflectRoundResult(ctx: ActionContext, result: PracticeOpResult): void {
  ctx.ui.practice.roundError = result.ok ? null : result.error;
  if (result.ok) {
    resetSwap(ctx);
  }
  ctx.rerender();
}
/**
 * 参加者の選択を切り替える（参加者なら外し、参加者でなければ加える。AC-016・017）。
 * 作成済みのラウンドと点数は変えない。
 * @param id 切り替える人
 */
export function toggleParticipant(ctx: ActionContext, id: MemberId): void {
  const workspace = ctx.services.practice.workspace;
  const result = workspace.update((session) => (session.isParticipant(id) ? session.removeParticipant(id) : session.addParticipant(id)));
  ctx.ui.practice.roundError = result.ok ? null : result.error;
  ctx.rerender();
}
/** 名簿の全員を参加者にする。 */
export function selectAllParticipants(ctx: ActionContext): void {
  const result = ctx.services.practice.workspace.update((session) => session.withParticipants(session.roster.active().map((member) => member.id)));
  ctx.ui.practice.roundError = result.ok ? null : result.error;
  ctx.rerender();
}
/** 参加者の選択を全部外す。 */
export function clearParticipants(ctx: ActionContext): void {
  const result = ctx.services.practice.workspace.update((session) => session.withParticipants([]));
  ctx.ui.practice.roundError = result.ok ? null : result.error;
  ctx.rerender();
}
/**
 * コート数の入力欄の値を練習会に反映する（1〜25の整数。AC-011）。範囲外・文字は理由を出し、入力は残す。
 */
export function setCourtCount(ctx: ActionContext): void {
  const practice = ctx.ui.practice;
  const raw = practice.courtCountInput.trim();
  const count = /^\d+$/.test(raw) ? Number(raw) : Number.NaN;
  const result = ctx.services.practice.workspace.update((session) => session.withCourtCount(count));
  practice.roundError = result.ok ? null : result.error;
  if (result.ok) {
    practice.courtCountInput = '';
  }
  ctx.rerender();
}
/** 最初の、または次のラウンドを作る（人数不足などの失敗は理由を出す。AC-078）。 */
export function startRound(ctx: ActionContext): void {
  reflectRoundResult(ctx, ctx.services.practice.rounds.createNextRound());
}
/** 最新のラウンドを作り直す（最新のラウンドの点数は消える。AC-089・092）。 */
export function redoRound(ctx: ActionContext): void {
  reflectRoundResult(ctx, ctx.services.practice.rounds.redoLatest());
}
/** 入れ替えを始める（名前がボタンになる）。 */
export function startSwap(ctx: ActionContext): void {
  ctx.ui.practice.swapMode = true;
  ctx.ui.practice.swapFirst = null;
  ctx.ui.practice.roundError = null;
  ctx.rerender();
}
/**
 * 入れ替えで名前を選ぶ。1人目は覚え、同じ人をもう一度押すと1人目を取り消す。2人目で入れ替えを確定して終える（AC-037・038）。
 * 入れ替えできない組（休みどうしなど）は理由を出し、1人目を選び直せる。
 * @param id 選んだ人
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
    const result = ctx.services.practice.workspace.update((session) => session.swapInLatestRound(MemberId.of(first), id));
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
 * 点数ボタンのタップを記録する（AC-040・093〜095）。要素の `data-round`・`data-court`・`data-side`・`data-delta` を検査し、
 * 画面の属性が書き換えられていても（`data-delta="100"`・文字・範囲外など）状態を変えない。範囲外へ出る増減はドメインが丸める。
 * @param element 押されたボタン
 */
export function recordScore(ctx: ActionContext, element: HTMLElement): void {
  const round = integerOf(element.dataset['round']);
  const court = integerOf(element.dataset['court']);
  const delta = integerOf(element.dataset['delta']);
  const side = element.dataset['side'];
  const valid =
    round !== null && round >= 1 && round <= PracticeSession.MAX_ROUNDS && court !== null && court >= 1 && court <= PracticeSession.MAX_COURT_COUNT &&
    delta !== null && SCORE_DELTAS.includes(delta) && (side === 'A' || side === 'B');
  if (!valid) {
    return;
  }
  const result = ctx.services.practice.workspace.update((session) => session.recordScore(round, court, side, delta));
  ctx.ui.practice.roundError = result.ok ? null : result.error;
  ctx.rerender();
}
