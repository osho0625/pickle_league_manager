import type { MemberId } from '@/domain/practice/member-id';
import { REMOVED_MEMBER_NAME } from '@/domain/practice/practice-record';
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
  /** 名簿から削除した人の名前の控え（ID.value → 名前。記録の `formerNames`）。省略時は控えなし。 */
  readonly formerNames?: ReadonlyMap<string, string>;
  /** 最新のラウンドか（最新だけ名前をボタンにする）。 */
  readonly isLatest: boolean;
  /** 入れ替えの1人目（未選択は null）。 */
  readonly swapFirst: string | null;
}

/** `renderDrum` の入力（一時停止中のコード用）。 */
export interface DrumInput {
  /** ドラムロールの確定（結果の保存）。 */
  readonly onScore: ScoreCommit;
  /** 動きを減らす設定。 */
  readonly reducedMotion: boolean;
}

/** `renderOperations` の入力（一時停止中のコード用）。 */
export interface OperationsInput {
  /** 入れ替えの途中か。 */
  readonly swapMode: boolean;
  /** 入れ替えの1人目（未選択は null）。 */
  readonly swapFirst: string | null;
}

const PAIR_SEPARATOR = '・';
const VS_TEXT = 'vs';
const SWAP_HINT_FIRST = '入れ替える1人目を選んでください';
const SWAP_HINT_SECOND = '2人目を選んでください';

/** 名簿にいればその名前、いなければ（削除済みなら）名前の控え、控えも無ければ「（削除した人）」（ID は出さない）。例外は投げない。 */
function displayName(input: Pick<RoundCardInput, 'roster' | 'formerNames'>, id: MemberId): string {
  return input.roster.find(id)?.name.value ?? input.formerNames?.get(id.value) ?? REMOVED_MEMBER_NAME;
}

/** ペアの読み上げ名（例: 「山口・田中」）。 */
function pairLabel(input: RoundCardInput, pair: readonly MemberId[]): string {
  return pair.map((id) => displayName(input, id)).join(PAIR_SEPARATOR);
}

/** 名前の表示。最新のラウンドは常にボタン（1人目は `aria-pressed="true"`）、過去のラウンドは文字だけ。 */
function renderName(input: RoundCardInput, id: MemberId): HTMLElement {
  const name = displayName(input, id);
  if (!input.isLatest) {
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

/** ペア（2人の名前。縦に2行。区切りの文字は出さない）。 */
function renderPair(input: RoundCardInput, pair: readonly MemberId[]): HTMLElement {
  return h('div', { class: 'practice-pair' }, pair.map((id) => renderName(input, id)));
}

/** 1ペア分の名前（ペアの読み上げ名つき）。 */
function renderPairBlock(input: RoundCardInput, match: PracticeMatch, side: 'A' | 'B'): HTMLElement {
  const pair = side === 'A' ? match.pairA : match.pairB;
  return h('div', { class: 'practice-side', attrs: { 'aria-label': pairLabel(input, pair), 'data-side': side } }, [renderPair(input, pair)]);
}

/**
 * 1ペア分のドラムロール。試合の ID が無いときは null。
 * 一時停止中（画面から呼ばない）。再表示するときは `renderMatch`・`renderRoundCard` から呼ぶ。
 */
export function renderDrum(input: DrumInput, match: PracticeMatch, side: 'A' | 'B'): HTMLElement | null {
  const matchId = match.id;
  if (matchId === null) {
    return null;
  }
  const roll = createDrumRoll({
    label: `ペア${side}の得点`,
    value: side === 'A' ? match.result.a : match.result.b,
    reducedMotion: input.reducedMotion,
    onCommit: (committed) => input.onScore(matchId, side, committed),
  });
  roll.element.dataset['side'] = side;
  return roll.element;
}

/** 1コート分のカード。組み合わせだけ（ペアA・vs・ペアBの縦並び）。結果は出さない。 */
function renderMatch(input: RoundCardInput, match: PracticeMatch): HTMLElement {
  const pairs = [renderPairBlock(input, match, 'A'), h('p', { class: 'practice-vs', text: VS_TEXT }), renderPairBlock(input, match, 'B')];
  return h('div', { class: 'card practice-match court-card', attrs: { 'data-match-court': String(match.courtNumber) } }, [
    h('div', { class: 'practice-match-head' }, [h('span', { class: 'court-badge', text: String(match.courtNumber) })]),
    h('div', { class: 'practice-pairs' }, pairs),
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

/**
 * 最新のラウンドの操作（作り直し・入れ替え・取消）。
 * 一時停止中（画面から呼ばない）。再表示するときは `renderRoundCard` から呼ぶ。
 */
export function renderOperations(input: OperationsInput): HTMLElement {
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
 * 1ラウンド分の表示を作る。最新のラウンドは常に展開し、名前をボタンにする（タップで選択・入れ替え）。
 * 過去のラウンドは閉じた `<details>` に入れ、名前は文字だけ。結果（点数）・操作ボタンは出さない。
 * 名前は `textContent` で入れる。
 */
export function renderRoundCard(input: RoundCardInput): HTMLElement {
  const title = `ラウンド ${input.round.number}`;
  const attrs = { 'data-round-number': String(input.round.number) };
  if (input.isLatest) {
    return h('section', { class: 'practice-round latest', attrs }, [h('h3', { class: 'card-title', text: title }), ...renderBody(input)]);
  }
  return h('details', { class: 'practice-round past', attrs }, [h('summary', { text: title }), ...renderBody(input)]);
}
