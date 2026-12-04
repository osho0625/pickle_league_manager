import type { HomeRoundCard, HomeView } from '@/application/viewer/viewer-home-query';
import { h } from '@/presentation/viewer/dom';
import { renderRoundNav } from '@/presentation/viewer/render-round-nav';
import {
  describeNextMatch,
  describeRoundEntry,
  VIEWER_MESSAGES as M,
  type MatchLines,
  type NextMatchDescription,
  type UpcomingLine,
} from '@/presentation/viewer/view-text';

/** V-HOME の描画オプション。 */
export interface HomeRenderOptions {
  /** 選択名を端末内に保存できなかったとき true（「この端末では選択を保存できません」を出す）。 */
  readonly saveFailed: boolean;
}

const NAME_SEPARATOR = '・';

/** 「山田・OPEN」のような名前の並びを、OPEN だけ強調して並べる。 */
function nameNodes(text: string): Node[] {
  const nodes: Node[] = [];
  text.split(NAME_SEPARATOR).forEach((part, index) => {
    if (index > 0) {
      nodes.push(document.createTextNode(NAME_SEPARATOR));
    }
    nodes.push(part === M.open ? h('span', { class: 'open', text: part }) : document.createTextNode(part));
  });
  return nodes;
}

/** 「ラベル: 値」の1行。 */
function detailLine(label: string, value: Node[]): HTMLElement {
  return h('p', {}, [document.createTextNode(`${label}: `), h('b', {}, value)]);
}

/** 試合1つ分の内容（ラウンド・時刻・コート・パートナー・相手）。休憩はラウンドと時刻だけ。 */
function matchBody(lines: MatchLines): Node[] {
  const head = h('p', { class: 'match-time' }, [document.createTextNode(`${lines.round}　${lines.time}`)]);
  if (lines.court === null || lines.partner === null || lines.opponents === null) {
    return [head];
  }
  head.append(document.createTextNode(`　${M.court} `), h('span', { class: 'court-badge', text: lines.court }));
  return [head, detailLine(M.partner, nameNodes(lines.partner)), detailLine(M.opponents, nameNodes(lines.opponents))];
}

/** バッジ。休憩と欠席は同じ見た目（`rest`）で文字だけ変える。 */
function badge(kind: 'now' | 'rest', text: string): HTMLElement {
  return h('span', { class: `badge ${kind}`, text });
}

/** カードの付加情報。 */
interface CardOptions {
  readonly accent?: boolean;
  readonly badge?: HTMLElement;
  /** 追加のクラス名。 */
  readonly className?: string;
  /** `data-round` に入れるラウンド番号。 */
  readonly round?: number;
}

/** タイトル行つきのカード。 */
function card(title: string, body: Node[], options: CardOptions = {}): HTMLElement {
  const heading = h('h3', { class: 'card-title' }, [h('span', { text: title }), ...(options.badge === undefined ? [] : [options.badge])]);
  const classes = ['card', ...(options.accent === true ? ['accent'] : []), ...(options.className === undefined ? [] : [options.className])];
  const attrs: Record<string, string> = options.round === undefined ? {} : { 'data-round': String(options.round) };
  return h('section', { class: classes.join(' '), attrs }, [heading, ...body]);
}

/** ラウンドカードの題。基準を表示中は「次の試合」か「現在ラウンド」、別のラウンドでは「ラウンドの予定」。 */
function roundCardTitle(roundCard: HomeRoundCard): string {
  if (!roundCard.navigation.isBase) {
    return M.roundPlanTitle;
  }
  return roundCard.baseKind === 'NextMatch' ? M.nextMatch : M.nowLabel;
}

/** ラウンドカード（基準または固定表示のラウンド1つ分の予定と、前後・戻る）。休憩・欠席のラウンドはバッジを付ける。 */
function roundCardElement(roundCard: HomeRoundCard): HTMLElement {
  const { lines, badgeText } = describeRoundEntry(roundCard.entry);
  const backLabel = roundCard.baseKind === 'NextMatch' ? M.backToNextMatch : M.backToCurrentRound;
  return card(roundCardTitle(roundCard), [...matchBody(lines), renderRoundNav(roundCard.navigation, backLabel)], {
    ...(badgeText === null ? {} : { badge: badge('rest', badgeText) }),
    className: 'round-card',
    round: roundCard.navigation.displayRound,
  });
}

/** 選択した名前の判定結果に応じたカード群。 */
function resultCards(description: NextMatchDescription): HTMLElement[] {
  const { card: kind, lines } = description;
  const cards: HTMLElement[] = [];
  if (kind === 'now' && lines !== null) {
    cards.push(card(M.nowMatch, matchBody(lines), { accent: true, badge: badge('now', M.nowLabel) }));
  } else if (kind === 'rest' && lines !== null) {
    cards.push(card(M.restNow, matchBody(lines), { badge: badge('rest', M.restBadge) }));
  } else if (kind === 'absent' && lines !== null) {
    cards.push(card(M.absentNow, matchBody(lines), { badge: badge('rest', M.absentBadge) }));
  } else if (kind === 'finished') {
    cards.push(h('p', { class: 'card', text: M.finished, attrs: { role: 'status' } }));
  } else if (kind === 'notInTable') {
    cards.push(h('p', { class: 'warn', text: M.notInTable, attrs: { role: 'status' } }));
  }
  return cards;
}

function upcomingItem(line: UpcomingLine): HTMLElement {
  const item = h('li', { text: line.label });
  if (line.kind === 'Rest') {
    item.append(document.createTextNode(' '), badge('rest', M.restBadge));
  } else if (line.kind === 'Absent') {
    item.append(document.createTextNode(' '), badge('rest', M.absentBadge));
  }
  return item;
}

function upcomingCard(upcoming: readonly UpcomingLine[]): HTMLElement[] {
  return upcoming.length === 0 ? [] : [card(M.upcoming, [h('ul', { class: 'upcoming' }, upcoming.map(upcomingItem))])];
}

function openPickerButton(text: string, secondary: boolean): HTMLElement {
  return h('button', {
    class: secondary ? 'btn secondary' : 'btn',
    text,
    attrs: { type: 'button', id: 'open-picker', 'data-action': 'open-picker' },
  });
}

function viewRoundLink(): HTMLElement {
  return h('p', {}, [h('a', { text: M.viewRound, attrs: { href: '#/round' } })]);
}

/**
 * V-HOME（自分の試合）を描く。名前未選択なら名前選択の入口、選択済みなら今の試合・休憩・ラウンドカード（次の試合）・この後の予定。
 * 操作は `data-action` 属性だけを付け、実際の処理は `bindHandlers` のクリック委譲が行う。
 * @param view 表示用データ
 * @param options 描画オプション
 * @returns 本文の要素（DOMへは挿入しない）
 */
export function renderHome(view: HomeView, options: HomeRenderOptions): HTMLElement {
  const { selection } = view;
  if (selection.kind === 'NoSelection') {
    return h('div', {}, [
      card(M.selectPrompt, [openPickerButton(M.selectButton, false), viewRoundLink()]),
      ...(view.hasMatchTable ? [] : [h('p', { class: 'warn', text: M.noMatchTable, attrs: { role: 'status' } })]),
    ]);
  }
  const nameRow = h('h2', { class: 'selected-name' }, [
    h('span', { text: `${selection.name.value} ${M.nameSuffix}` }),
    openPickerButton(M.changeName, true),
  ]);
  const notice = options.saveFailed ? [h('p', { class: 'warn', text: M.saveFailed, attrs: { role: 'status' } })] : [];
  if (!view.hasMatchTable) {
    return h('div', {}, [nameRow, ...notice, h('p', { class: 'warn', text: M.noMatchTable, attrs: { role: 'status' } }), viewRoundLink()]);
  }
  const description = describeNextMatch(selection.result);
  const roundCard = selection.roundCard === null ? [] : [roundCardElement(selection.roundCard)];
  return h('div', {}, [nameRow, ...notice, ...resultCards(description), ...roundCard, ...upcomingCard(description.upcoming), viewRoundLink()]);
}
