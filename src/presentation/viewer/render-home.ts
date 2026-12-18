import type { HomeRoundCard, HomeView } from '@/application/viewer/viewer-home-query';
import { h } from '@/presentation/viewer/dom';
import { renderRoundNav } from '@/presentation/viewer/render-round-nav';
import {
  describeNextMatch,
  describeRoundEntry,
  VIEWER_MESSAGES as M,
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

/** バッジ。休憩と欠席は同じ見た目（`rest`）で文字だけ変える。 */
function badge(kind: 'now' | 'rest', text: string): HTMLElement {
  return h('span', { class: `badge ${kind}`, text });
}

/** タイトル行つきのカード（「この後の予定」・名前未選択の入口に使う）。 */
function card(title: string, body: Node[]): HTMLElement {
  return h('section', { class: 'card' }, [h('h3', { class: 'card-title' }, [h('span', { text: title })]), ...body]);
}

/** 縦並びの1行（`<p class="match-line">`）。 */
function matchLine(children: Node[], extraClass = ''): HTMLElement {
  return h('p', { class: extraClass === '' ? 'match-line' : `match-line ${extraClass}` }, children);
}

/** 試合の縦 3 行（「{コート}コート」「ペア：…」「相手：…」）。 */
function matchLines(court: string, partner: string, opponents: string): HTMLElement[] {
  return [
    matchLine([h('span', { class: 'court-badge', text: court }), document.createTextNode(M.court)], 'match-court'),
    matchLine([document.createTextNode(M.pairLabel), h('b', {}, nameNodes(partner))]),
    matchLine([document.createTextNode(M.opponentsLabel), h('b', {}, nameNodes(opponents))]),
  ];
}

/** 自分の試合のカード（題なし・表示ラウンド1枚）。休憩・欠席のラウンドは縦 3 行の代わりにバッジを出し、末尾にラウンド切替部品を置く。 */
function roundCardElement(roundCard: HomeRoundCard): HTMLElement {
  const { lines, badgeText } = describeRoundEntry(roundCard.entry);
  const head = h('p', { class: 'match-time', text: `${lines.round}　${lines.time}` });
  const body =
    lines.court !== null && lines.partner !== null && lines.opponents !== null
      ? matchLines(lines.court, lines.partner, lines.opponents)
      : [matchLine([badge('rest', badgeText ?? '')])];
  const backLabel = roundCard.baseKind === 'FirstMatch' ? M.homeBackToFirst : M.homeBackToCurrent;
  return h(
    'section',
    { class: 'card accent round-card', attrs: { 'data-round': String(roundCard.navigation.displayRound) } },
    [head, ...body, renderRoundNav(roundCard.navigation, backLabel)],
  );
}

/** 試合表の状態の知らせ（終了・名前なし）。それ以外は何も出さない。 */
function stateNotice(description: NextMatchDescription): HTMLElement[] {
  if (description.card === 'finished') {
    return [h('p', { class: 'card', text: M.finished, attrs: { role: 'status' } })];
  }
  if (description.card === 'notInTable') {
    return [h('p', { class: 'warn', text: M.notInTable, attrs: { role: 'status' } })];
  }
  return [];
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

/** 名前未選択のときの「名前を選ぶ」ボタン（名前選択シートを開く）。 */
function openPickerButton(text: string): HTMLElement {
  return h('button', {
    class: 'btn',
    text,
    attrs: { type: 'button', id: 'open-picker', 'data-action': 'open-picker' },
  });
}

/** 選択名のボタン（名前選択シートを開く）。文言は「{名前} さんの試合を表示中」。 */
function selectedNameButton(name: string): HTMLElement {
  return h('button', {
    class: 'btn secondary selected-name-button',
    text: `${name}${M.viewingSuffix}`,
    attrs: { type: 'button', id: 'open-picker', 'data-action': 'open-picker' },
  });
}

/**
 * V-HOME（自分の試合）を描く。名前未選択なら名前選択の入口、選択済みなら基準ラウンド 1 枚のカードとこの後の予定。
 * 操作は `data-action` 属性だけを付け、実際の処理は `bindHandlers` のクリック委譲が行う。
 * @param view 表示用データ
 * @param options 描画オプション
 * @returns 本文の要素（DOMへは挿入しない）
 */
export function renderHome(view: HomeView, options: HomeRenderOptions): HTMLElement {
  const { selection } = view;
  if (selection.kind === 'NoSelection') {
    return h('div', {}, [
      card(M.selectPrompt, [openPickerButton(M.selectButton)]),
      ...(view.hasMatchTable ? [] : [h('p', { class: 'warn', text: M.noMatchTable, attrs: { role: 'status' } })]),
    ]);
  }
  const nameButton = selectedNameButton(selection.name.value);
  const notice = options.saveFailed ? [h('p', { class: 'warn', text: M.saveFailed, attrs: { role: 'status' } })] : [];
  if (!view.hasMatchTable) {
    return h('div', {}, [nameButton, ...notice, h('p', { class: 'warn', text: M.noMatchTable, attrs: { role: 'status' } })]);
  }
  const description = describeNextMatch(selection.result);
  const roundCard = selection.roundCard === null ? [] : [roundCardElement(selection.roundCard)];
  return h('div', {}, [nameButton, ...notice, ...stateNotice(description), ...roundCard, ...upcomingCard(description.upcoming)]);
}
