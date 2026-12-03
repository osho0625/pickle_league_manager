import type { EventSnapshot } from '@/domain/event/event-snapshot';
import type { RoundOverview } from '@/domain/query/round-overview';
import type { Slot } from '@/domain/match-table/slot';
import { h } from '@/presentation/admin/dom';

/** A-PROGRESS の描画に必要な値。 */
export interface ProgressProps {
  readonly snapshot: EventSnapshot;
  /** 現在ラウンドの組み合わせ。未開始・試合表なしは null。 */
  readonly overview: RoundOverview | null;
  /** 保存中か（切替ボタンを無効にする）。 */
  readonly busy: boolean;
}

const NOT_STARTED_LABEL = '未開始';

/** 枠1つを表示用の要素にする（OPEN は警告色の枠と文字で示す）。 */
function slotElement(slot: Slot): Node {
  const name = slot.name();
  return name === null ? h('span', { class: 'open', text: 'OPEN' }) : document.createTextNode(name.value);
}

/** ペア（2枠）を「名前・名前」の要素にする。 */
export function pairElement(slots: readonly [Slot, Slot]): HTMLElement {
  return h('span', { class: 'pair' }, [slotElement(slots[0]), document.createTextNode('・'), slotElement(slots[1])]);
}

/**
 * 1ラウンド分の組み合わせ（コート行と休憩者行）を、読み取り専用で描く。A-PROGRESS と A-EVENTS（過去イベントの閲覧）で使う。
 * @param overview ラウンドの概要
 * @returns コート行・休憩者行を含む要素
 */
export function renderOverviewBody(overview: RoundOverview): HTMLElement {
  const rows = overview.matches.map((match) =>
    h('div', { class: 'court-row' }, [
      h('span', { class: 'court-badge', text: match.court.letter }),
      h('div', { class: 'pairs' }, [pairElement(match.pair1), h('span', { class: 'vs', text: 'VS' }), pairElement(match.pair2)]),
    ]),
  );
  const rest = h('p', { class: 'rest-line' }, [
    h('span', { class: 'badge rest', text: '休憩' }),
    document.createTextNode(` ${overview.restPlayers.length === 0 ? 'なし' : overview.restPlayers.map((name) => name.value).join('、')}`),
  ]);
  return h('div', { class: 'overview-body' }, [...rows, rest]);
}

function currentCard(props: ProgressProps): HTMLElement {
  const { event } = props.snapshot;
  const roundCount = props.snapshot.roundCount();
  const round = event.currentRound;
  const hasTable = roundCount > 0;
  const roundLabel = round.isNotStarted() ? NOT_STARTED_LABEL : `R${round.toInt()}`;
  const timeLabel = props.overview === null ? '' : props.overview.startTime.format();
  const previous = h('button', { class: 'btn secondary', text: '◀ 前へ', attrs: { type: 'button', 'data-action': 'previous-round' } }) as HTMLButtonElement;
  const next = h('button', { class: 'btn', text: '次へ ▶', attrs: { type: 'button', 'data-action': 'next-round' } }) as HTMLButtonElement;
  previous.disabled = props.busy || !hasTable || !round.canGoPrevious();
  next.disabled = props.busy || !hasTable || !round.canGoNext(roundCount);
  const output = h('output', { class: round.isNotStarted() ? 'big not-started' : 'big', text: roundLabel, attrs: { 'aria-live': 'polite' } });
  return h('section', { class: 'card accent current-card' }, [
    h('p', { class: 'sub center', text: '現在ラウンド' }),
    output,
    h('p', { class: 'bigt', text: timeLabel }),
    h('div', { class: 'two' }, [previous, next]),
    h('p', { class: 'sub small center', text: props.busy ? '保存中…' : '', attrs: { role: 'status' } }),
  ]);
}

function chipsCard(props: ProgressProps): HTMLElement {
  const roundCount = props.snapshot.roundCount();
  const current = props.snapshot.event.currentRound.toInt();
  const chip = (value: number, label: string): HTMLElement => {
    const element = h('button', {
      class: value === current ? 'chip on' : 'chip',
      text: value === current ? `${label}●` : label,
      attrs: { type: 'button', 'data-action': 'jump-round', 'data-round': String(value), 'aria-pressed': String(value === current) },
    }) as HTMLButtonElement;
    element.disabled = props.busy;
    return element;
  };
  const chips = [chip(0, NOT_STARTED_LABEL), ...Array.from({ length: roundCount }, (_, index) => chip(index + 1, String(index + 1)))];
  return h('section', { class: 'card' }, [h('h3', { text: 'ラウンドを直接選ぶ' }), h('div', { class: 'chips' }, chips)]);
}

function overviewCard(props: ProgressProps): HTMLElement {
  const heading = h('h3', { text: 'このラウンドの組み合わせ（読み取り）' });
  if (props.overview === null) {
    return h('section', { class: 'card' }, [heading, h('p', { class: 'sub', text: '「次へ」でR1を開始すると、組み合わせが表示されます' })]);
  }
  return h('section', { class: 'card' }, [heading, renderOverviewBody(props.overview)]);
}

/**
 * A-PROGRESS（現在ラウンド・前へ/次へ・ラウンドチップ・組み合わせ）を描く（gui-design.md 2.8）。
 * 端のボタンは `disabled`、保存中は全ボタンを無効にして「保存中…」を出す。試合表がないときは取込を案内する。
 * @param props スナップショット・現在ラウンドの組み合わせ・保存中か
 * @returns 本文の要素。操作は `data-action`（`previous-round`・`next-round`・`jump-round`）で受ける
 */
export function renderProgress(props: ProgressProps): HTMLElement {
  if (props.snapshot.roundCount() === 0) {
    return h('main', { class: 'admin-main' }, [
      h('section', { class: 'card' }, [
        h('p', { class: 'warn', text: '試合表がありません。取込タブから登録してください', attrs: { role: 'status' } }),
        h('a', { class: 'btn secondary link-button', text: '取込タブへ', attrs: { href: '#/import' } }),
      ]),
    ]);
  }
  return h('main', { class: 'admin-main' }, [currentCard(props), chipsCard(props), overviewCard(props)]);
}
