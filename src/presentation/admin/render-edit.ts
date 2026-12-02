import type { EventSnapshot } from '@/domain/event/event-snapshot';
import type { Slot } from '@/domain/match-table/slot';
import type { SlotRef } from '@/domain/match-table/slot-ref';
import type { MatchOverview, RoundOverview } from '@/domain/query/round-overview';
import { h } from '@/presentation/admin/dom';

/** A-EDIT の描画に必要な値。 */
export interface EditProps {
  readonly snapshot: EventSnapshot;
  /** 編集対象のラウンド（1以上、ラウンド数以下）。 */
  readonly selectedRound: number;
  /** 現在のラウンドの組み合わせ（`RoundOverviewBuilder` の結果）。試合表なしは null。 */
  readonly overview: RoundOverview | null;
  /** 保存中の枠（半透明にして操作できなくする）。なければ null。 */
  readonly busyRef: SlotRef | null;
  /** 保存状態の表示（「保存中…」「保存しました 19:45」）。なければ空文字。 */
  readonly statusText: string;
}

const POSITION_LABELS = ['ペア1', 'ペア1', 'ペア2', 'ペア2'] as const;

function isBusy(busyRef: SlotRef | null, round: number, court: string, position: number): boolean {
  return busyRef !== null && busyRef.round.value === round && busyRef.court.letter === court && busyRef.position.index === position;
}

function slotButton(slot: Slot, round: number, match: MatchOverview, position: number, busyRef: SlotRef | null): HTMLElement {
  const name = slot.name();
  const busy = isBusy(busyRef, round, match.court.letter, position);
  const attrs: Record<string, string> = {
    type: 'button',
    'data-action': name === null ? 'assign-slot' : 'slot-menu',
    'data-round': String(round),
    'data-court': match.court.letter,
    'data-position': String(position),
    'aria-label': `コート${match.court.letter} ${POSITION_LABELS[position]} ${name === null ? 'OPEN（休憩者を割り当てる）' : name.value}`,
  };
  if (busy) {
    attrs['aria-busy'] = 'true';
  }
  const button = h('button', {
    class: `chip slot${name === null ? ' open' : ''}${busy ? ' saving' : ''}`,
    text: name === null ? 'OPEN ＋割当' : name.value,
    attrs,
  }) as HTMLButtonElement;
  button.disabled = busyRef !== null;
  return button;
}

function courtCard(match: MatchOverview, round: number, busyRef: SlotRef | null): HTMLElement {
  const pair = (slots: readonly [Slot, Slot], first: number): HTMLElement =>
    h('div', { class: 'slots' }, [slotButton(slots[0], round, match, first, busyRef), slotButton(slots[1], round, match, first + 1, busyRef)]);
  return h('section', { class: 'card court-card' }, [
    h('h3', {}, [h('span', { class: 'court-badge', text: match.court.letter }), document.createTextNode(` コート${match.court.letter}`)]),
    pair(match.pair1, 0),
    h('p', { class: 'vs center', text: 'VS' }),
    pair(match.pair2, 2),
  ]);
}

function roundChips(roundCount: number, selected: number, currentRound: number): HTMLElement {
  const chips = Array.from({ length: roundCount }, (_, index) => {
    const round = index + 1;
    return h('button', {
      class: round === selected ? 'chip on' : 'chip',
      text: round === currentRound ? `R${round}●` : `R${round}`,
      attrs: { type: 'button', 'data-action': 'select-edit-round', 'data-round': String(round), 'aria-pressed': String(round === selected) },
    });
  });
  return h('div', { class: 'chips scroll-x', attrs: { role: 'group', 'aria-label': '編集するラウンド' } }, chips);
}

/**
 * A-EDIT（ラウンドチップ・コートカード・名前枠・OPEN枠・休憩者行）を描く（gui-design.md 2.9）。
 * 名前枠は操作メニュー（`slot-menu`）、OPEN枠は休憩者の割当（`assign-slot`）を `data-action` で受ける。
 * 試合表が未取込のときは取込タブへ案内する。
 * @param props スナップショット・編集中のラウンド・保存中の枠・保存状態の表示
 * @returns 本文の要素
 */
export function renderEdit(props: EditProps): HTMLElement {
  const roundCount = props.snapshot.roundCount();
  if (roundCount === 0 || props.overview === null) {
    return h('main', { class: 'admin-main' }, [
      h('section', { class: 'card' }, [
        h('p', { class: 'warn', text: '試合表がありません。取込タブから登録してください', attrs: { role: 'status' } }),
        h('a', { class: 'btn secondary link-button', text: '取込タブへ', attrs: { href: '#/import' } }),
      ]),
    ]);
  }
  const { overview } = props;
  return h('main', { class: 'admin-main' }, [
    roundChips(roundCount, props.selectedRound, props.snapshot.event.currentRound.toInt()),
    h('p', { class: 'save-status sub small', text: props.statusText, attrs: { role: 'status' } }),
    h('h2', { class: 'round-title', text: `R${overview.round.value}　${overview.startTime.format()}` }),
    ...overview.matches.map((match) => courtCard(match, overview.round.value, props.busyRef)),
    h('p', { class: 'rest-line' }, [
      h('span', { class: 'badge rest', text: '休憩' }),
      document.createTextNode(` ${overview.restPlayers.length === 0 ? 'なし' : overview.restPlayers.map((name) => name.value).join('、')}`),
    ]),
  ]);
}
