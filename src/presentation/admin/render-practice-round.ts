import type { MemberId } from '@/domain/practice/member-id';
import type { PracticeMatch } from '@/domain/practice/practice-match';
import type { PracticeRoster } from '@/domain/practice/practice-roster';
import type { PracticeRound } from '@/domain/practice/practice-round';
import { h } from '@/presentation/admin/dom';
import { createDrumRoll } from '@/presentation/admin/drum-roll';
/** ドラムロールの確定を受ける関数。 */
export type ScoreCommit = (matchId: string, side: 'A' | 'B', value: number) => void;
/** ラウンドの表示に渡す値。 */
export interface RoundCardInput {
  readonly round: PracticeRound;
  /** 名前の表示に使う名簿。 */
  readonly roster: PracticeRoster;
  /** 最新のラウンドか（最新だけに作り直し・入れ替えを出す）。 */
  readonly isLatest: boolean;
  /** 入れ替えの途中か。 */
  readonly swapMode: boolean;
  /** 入れ替えの1人目（未選択は null）。 */
  readonly swapFirst: string | null;
  /** ドラムロールの確定（結果の保存）。 */
  readonly onScore: ScoreCommit;
  /** 動きを減らす設定。 */
  readonly reducedMotion: boolean;
}
const PAIR_SEPARATOR = '・';
const VS_TEXT = 'vs';
const RECORDED_TEXT = '結果あり';
const NO_RESULT_TEXT = '結果なし';
const DRAW_TEXT = '引き分け';
const SWAP_HINT_FIRST = '入れ替える1人目を選んでください';
const SWAP_HINT_SECOND = '2人目を選んでください';
/** ペアの読み上げ名（例: 「山口・田中」）。 */
function pairLabel(roster: PracticeRoster, pair: readonly MemberId[]): string {
  return pair.map((id) => roster.nameOf(id)).join(PAIR_SEPARATOR);
}
/** 名前の表示。入れ替えの途中は名前をボタンにし、1人目は `aria-pressed="true"`。 */
function renderName(input: RoundCardInput, id: MemberId): HTMLElement {
  const name = input.roster.nameOf(id);
  if (!(input.isLatest && input.swapMode)) {
    return h('span', { class: 'practice-name', text: name });
  }
  return h('button', {
    class: 'name-button',
    text: name,
    attrs: {
      type: 'button',
      id: `practice-swap-r${input.round.number}-m${id.value}`,
      'data-action': 'practice-swap-pick',
      'data-member': id.value,
      'aria-pressed': String(input.swapFirst === id.value),
    },
  });
}
/** ペア（2人の名前）。 */
function renderPair(input: RoundCardInput, pair: readonly MemberId[]): HTMLElement {
  const names = pair.flatMap((id, index) => (index === 0 ? [renderName(input, id)] : [h('span', { text: PAIR_SEPARATOR }), renderName(input, id)]));
  return h('div', { class: 'practice-pair' }, names);
}
/** 1ペア分: 名前とドラムロール。 */
function renderSide(input: RoundCardInput, match: PracticeMatch, side: 'A' | 'B'): HTMLElement {
  const pair = side === 'A' ? match.pairA : match.pairB;
  const value = side === 'A' ? match.result.a : match.result.b;
  const parts: HTMLElement[] = [renderPair(input, pair)];
  const matchId = match.id;
  if (matchId !== null) {
    const roll = createDrumRoll({
      label: `ペア${side}の得点`,
      value,
      reducedMotion: input.reducedMotion,
      onCommit: (committed) => input.onScore(matchId, side, committed),
    });
    roll.element.dataset['side'] = side;
    parts.push(roll.element);
  }
  return h('div', { class: 'practice-side', attrs: { 'aria-label': pairLabel(input.roster, pair), 'data-side': side } }, parts);
}
/** 試合の状態の文字（結果なし・結果あり・引き分け）。 */
function matchStatusText(match: PracticeMatch): string {
  if (!match.result.isScored()) {
    return NO_RESULT_TEXT;
  }
  return match.result.winner() === 'DRAW' ? `${RECORDED_TEXT}・${DRAW_TEXT}` : RECORDED_TEXT;
}
/** 1コート分のカード。 */
function renderMatch(input: RoundCardInput, match: PracticeMatch): HTMLElement {
  const head = [h('span', { class: 'court-badge', text: String(match.courtNumber) }), h('span', { class: 'badge', text: matchStatusText(match) })];
  if (match.result.isScored() && match.id !== null) {
    head.push(
      h('button', {
        class: 'btn secondary',
        text: '結果を消す',
        attrs: { type: 'button', id: `practice-clear-result-${match.id}`, 'data-action': 'practice-clear-result', 'data-match': match.id },
      }),
    );
  }
  return h('div', { class: 'card practice-match court-card', attrs: { 'data-match-court': String(match.courtNumber) } }, [
    h('div', { class: 'practice-match-head' }, head),
    renderSide(input, match, 'A'),
    h('p', { class: 'practice-vs', text: VS_TEXT }),
    renderSide(input, match, 'B'),
  ]);
}
/** 休みの人。いなければ null。 */
function renderResting(input: RoundCardInput): HTMLElement | null {
  if (input.round.resting.length === 0) {
    return null;
  }
  const names = input.round.resting.flatMap((id, index) => (index === 0 ? [renderName(input, id)] : [h('span', { text: '、' }), renderName(input, id)]));
  return h('p', { class: 'practice-resting' }, [h('span', { class: 'badge rest', text: '休み' }), ...names]);
}
/** 最新のラウンドの操作（作り直し・入れ替え・取消）。 */
function renderOperations(input: RoundCardInput): HTMLElement {
  if (input.swapMode) {
    const hint = input.swapFirst === null ? SWAP_HINT_FIRST : SWAP_HINT_SECOND;
    return h('div', { class: 'practice-round-ops' }, [
      h('p', { class: 'sub small', text: hint, attrs: { role: 'status' } }),
      h('button', { class: 'btn secondary', text: '取消', attrs: { type: 'button', id: 'practice-swap-cancel', 'data-action': 'practice-swap-cancel' } }),
    ]);
  }
  return h('div', { class: 'practice-round-ops' }, [
    h('button', { class: 'btn secondary', text: '作り直し', attrs: { type: 'button', id: 'practice-redo', 'data-action': 'practice-redo' } }),
    h('button', { class: 'btn secondary', text: '入れ替え', attrs: { type: 'button', id: 'practice-swap-start', 'data-action': 'practice-swap-start' } }),
  ]);
}
function renderBody(input: RoundCardInput): HTMLElement[] {
  const parts: HTMLElement[] = input.round.matches.map((match) => renderMatch(input, match));
  const resting = renderResting(input);
  if (resting !== null) {
    parts.push(resting);
  }
  return parts;
}
/**
 * 1ラウンド分の表示を作る。最新のラウンドは常に展開し、作り直し・入れ替えを出す。
 * 過去のラウンドは閉じた `<details>` に入れ、作り直し・入れ替えは出さない（ドラムロールは出す。点数だけ後から直せる）。
 * 名前は `textContent` で入れる。
 */
export function renderRoundCard(input: RoundCardInput): HTMLElement {
  const title = `ラウンド ${input.round.number}`;
  const attrs = { 'data-round-number': String(input.round.number) };
  if (input.isLatest) {
    return h('section', { class: 'practice-round latest', attrs }, [h('h3', { class: 'card-title', text: title }), renderOperations(input), ...renderBody(input)]);
  }
  return h('details', { class: 'practice-round past', attrs }, [h('summary', { text: title }), ...renderBody(input)]);
}