import { afterEach, describe, expect, it } from 'vitest';
import { ViewerHomeQuery } from '@/application/viewer/viewer-home-query';
import { NextMatchFinder } from '@/domain/query/next-match-finder';
import { RoundOverviewBuilder } from '@/domain/query/round-overview-builder';
import { renderHome } from '@/presentation/viewer/render-home';
import type { Roster } from '@/domain/event/roster';
import { buildRoster, buildSnapshot, name, SAMPLE_ROSTER_NAMES, type MatchSpec } from '../../support/domain-builders';
import { cleanupDom, contrastRatio, hasNoHorizontalOverflow, heightOf, mountRoot, must } from '../../support/browser-dom';

afterEach(cleanupDom);

const query = new ViewerHomeQuery(new NextMatchFinder(), new RoundOverviewBuilder());

/** 選択名・現在ラウンドから V-HOME を描いて、描画先に載せる。 */
function draw(options: {
  selected?: string | null;
  currentRound?: number;
  specs?: readonly MatchSpec[] | null;
  roster?: Roster;
  saveFailed?: boolean;
  width?: number;
  pinnedRound?: number | null;
}): HTMLElement {
  const snapshot = buildSnapshot({
    currentRound: options.specs === null ? 0 : (options.currentRound ?? 1),
    ...(options.specs === undefined ? {} : { specs: options.specs }),
    ...(options.roster === undefined ? {} : { roster: options.roster }),
  });
  const selected = options.selected === undefined || options.selected === null ? null : name(options.selected);
  const root = mountRoot(options.width);
  root.append(renderHome(query.buildHome(snapshot, selected, options.pinnedRound ?? null), { saveFailed: options.saveFailed ?? false }));
  return root;
}

const roundCardOf = (root: HTMLElement): HTMLElement => must(root, 'section.round-card');
/** ラウンドカードの縦並びの行（`.match-line`）の文字。 */
const lineTexts = (root: HTMLElement): string[] => [...roundCardOf(root).querySelectorAll('.match-line')].map((line) => line.textContent ?? '');

describe('renderHome: 名前未選択', () => {
  it('renderHome_withoutSelection_showsPromptAndPickerButtonWithoutRoundLink', () => {
    const root = draw({ selected: null });
    expect(root.textContent).toContain('自分の名前を選んでください');
    const button = must<HTMLButtonElement>(root, '#open-picker');
    expect(button.textContent).toBe('名前を選ぶ');
    expect(button.dataset['action']).toBe('open-picker');
    expect(root.querySelector('a')).toBeNull();
    expect(root.querySelector("a[href='#/round']")).toBeNull();
    expect(root.textContent).not.toContain('現在ラウンドを見る');
    expect(root.textContent).not.toContain('全コート');
  });

  it('renderHome_pickerButton_isPrimaryFullWidthAtLeast56px', () => {
    const root = draw({ selected: null });
    const button = must(root, '#open-picker');
    expect(heightOf(button)).toBeGreaterThanOrEqual(56);
    expect(button.getBoundingClientRect().width).toBeGreaterThan(260);
  });

  it('renderHome_withoutSelection_doesNotShowAnyMatchCard', () => {
    const root = draw({ selected: null });
    expect(root.querySelector('.match-time')).toBeNull();
    expect(root.querySelector('.round-card')).toBeNull();
  });
});

describe('renderHome: 自分の試合の1枚カード（題なし・縦3行）', () => {
  it('renderHome_whenWaiting_showsFirstPlayingRoundAsOneCardWithoutTitle', () => {
    const root = draw({ selected: '山田', currentRound: 0 });
    const card = roundCardOf(root);
    expect(card.dataset['round']).toBe('1');
    expect(root.querySelectorAll('section.round-card')).toHaveLength(1);
    expect(root.querySelector('.card-title')).not.toBeNull();
    expect(card.querySelector('.card-title')).toBeNull();
    expect(must(card, '.match-time').textContent).toMatch(/^R1　\d{2}:\d{2}$/);
  });

  it('renderHome_whenWaitingAndFirstMatchIsLater_showsThatRound', () => {
    const root = draw({ selected: '中村', currentRound: 0 });
    expect(roundCardOf(root).dataset['round']).toBe('1');
    const specs: readonly MatchSpec[] = [
      [1, 'A', ['山田', '佐藤'], ['鈴木', '高橋']],
      [2, 'A', ['山田', '鈴木'], ['田中', '高橋']],
    ];
    expect(roundCardOf(draw({ selected: '田中', currentRound: 0, specs })).dataset['round']).toBe('2');
  });

  it('renderHome_whenPlaying_showsThreeLinesWithCourtPairAndOpponents', () => {
    const root = draw({ selected: '山田', currentRound: 1 });
    expect(lineTexts(root)).toEqual(['Aコート', 'ペア：佐藤', '相手：鈴木・高橋']);
    expect(must(roundCardOf(root), '.match-line .court-badge').textContent).toBe('A');
    expect(roundCardOf(root).querySelectorAll('p.match-line')).toHaveLength(3);
  });

  it('renderHome_whenPlaying_hasNoTitleNoBadgeNoLinkAndNoOldWords', () => {
    const root = draw({ selected: '山田', currentRound: 1 });
    const card = roundCardOf(root);
    expect(card.querySelector('h3')).toBeNull();
    expect(card.querySelector('.badge')).toBeNull();
    expect(root.querySelector("a[href='#/round']")).toBeNull();
    for (const word of ['次の試合', '今の試合', '今は休憩', '今は欠席', 'ラウンドの予定', 'パートナー', '名前を変更', '現在ラウンドを見る', '今ここ']) {
      expect(root.textContent).not.toContain(word);
    }
  });

  it('renderHome_whenCurrentRoundIsRest_showsOneCardWithRestBadgeAndNoThreeLines', () => {
    const root = draw({ selected: '中村', currentRound: 2 });
    const card = roundCardOf(root);
    expect(card.dataset['round']).toBe('2');
    expect(must(card, '.badge.rest').textContent).toBe('休憩');
    expect(card.querySelector('.court-badge')).toBeNull();
    expect(lineTexts(root)).toEqual(['休憩']);
    expect(must(card, '.match-time').textContent).toMatch(/^R2　\d{2}:\d{2}$/);
  });

  it('renderHome_whenFinished_showsFinishedMessageAndCurrentRoundCard', () => {
    const specs: readonly MatchSpec[] = [
      [1, 'A', ['山田', '佐藤'], ['鈴木', '高橋']],
      [2, 'A', ['山田', '鈴木'], ['田中', '渡辺']],
    ];
    const root = draw({ selected: '佐藤', currentRound: 2, specs });
    expect(must(root, '[role="status"]').textContent).toBe('今日の試合は終了しました');
    expect(roundCardOf(root).dataset['round']).toBe('2');
    expect(must(roundCardOf(root), '.badge.rest').textContent).toBe('休憩');
    expect(root.querySelectorAll('section.round-card')).toHaveLength(1);
  });

  it('renderHome_whenNameNotInTable_showsWarningMessageOnly', () => {
    const root = draw({ selected: '小林', currentRound: 1 });
    const warning = must(root, '.warn[role="status"]');
    expect(warning.textContent).toBe('このイベントの試合表に名前がありません（欠席または未登録）');
    expect(root.querySelector('.match-time')).toBeNull();
    expect(root.querySelector('.round-card')).toBeNull();
    expect(root.querySelector('.upcoming')).toBeNull();
  });

  it('renderHome_withOpenPartner_showsOPENWithWarningStyle', () => {
    const root = draw({ selected: '伊藤', currentRound: 2 });
    expect(lineTexts(root)).toEqual(['Bコート', 'ペア：OPEN', '相手：佐藤・高橋']);
    const open = must(root, '.open');
    expect(open.textContent).toBe('OPEN');
    // 白テーマでは、色だけに頼らず「太い破線の枠＋薄い警告色の面＋文字 OPEN」で示す（delta-design-white-theme.md 変更対象3）。
    const style = getComputedStyle(open);
    expect(style.borderTopWidth).toBe('3px');
    expect(style.borderTopStyle).toBe('dashed');
    expect(style.backgroundColor).toBe('rgb(255, 241, 204)');
  });

  it('renderHome_withOpenOpponent_showsOPENBetweenNames', () => {
    const root = draw({ selected: '佐藤', currentRound: 2 });
    expect(lineTexts(root)).toEqual(['Bコート', 'ペア：高橋', '相手：伊藤・OPEN']);
    expect(root.querySelectorAll('.open')).toHaveLength(1);
  });

  it('renderHome_roundCard_hasAccentStyle', () => {
    const root = draw({ selected: '山田', currentRound: 1 });
    expect(roundCardOf(root).classList.contains('accent')).toBe(true);
  });
});

const upcomingItems = (root: HTMLElement): string[] => [...root.querySelectorAll('.upcoming li')].map((item) => item.textContent ?? '');

describe('renderHome: カード末尾の前後切替（AC-001〜AC-007・AC-012）', () => {
  const nav = (root: HTMLElement): HTMLElement => must(roundCardOf(root), '.round-nav-block');
  const specs4: readonly MatchSpec[] = [
    [1, 'A', ['山田', '佐藤'], ['鈴木', '高橋']],
    [2, 'A', ['山田', '鈴木'], ['田中', '高橋']],
    [3, 'A', ['山田', '鈴木'], ['佐藤', '高橋']],
    [4, 'A', ['山田', '鈴木'], ['佐藤', '高橋']],
  ];

  it('renderHome_withSelection_putsNavigationAtEndOfTheSingleCard', () => {
    const root = draw({ selected: '中村', currentRound: 2 });
    const card = roundCardOf(root);
    expect(root.querySelectorAll('section.round-card')).toHaveLength(1);
    expect(card.lastElementChild).toBe(nav(root));
    expect(card.querySelector('.card-title')).toBeNull();
    expect(must(card, '#round-nav-prev').textContent).toBe('← 前');
    expect(must(card, '#round-nav-next').textContent).toBe('次 →');
    const position = must(card, '.round-nav-position');
    expect(position.textContent).toBe('ラウンド 2 / 3');
    expect(must(position, '.visually-hidden').textContent).toBe('ラウンド ');
    expect(root.querySelectorAll('#round-nav-prev')).toHaveLength(1);
  });

  it('renderHome_atFirstRound_disablesPreviousWithAriaDisabledOnly', () => {
    const root = draw({ selected: '山田', currentRound: 1 });
    const prev = must<HTMLButtonElement>(root, '#round-nav-prev');
    expect(prev.getAttribute('aria-disabled')).toBe('true');
    expect(prev.hasAttribute('disabled')).toBe(false);
    expect(prev.dataset['action']).toBeUndefined();
    const next = must<HTMLButtonElement>(root, '#round-nav-next');
    expect(next.getAttribute('aria-disabled')).toBeNull();
    expect(next.dataset['action']).toBe('show-round');
    expect(next.dataset['round']).toBe('2');
  });

  it('renderHome_atLastRound_disablesNextWithAriaDisabledOnly', () => {
    const root = draw({ selected: '山田', currentRound: 3 });
    const next = must<HTMLButtonElement>(root, '#round-nav-next');
    expect(next.getAttribute('aria-disabled')).toBe('true');
    expect(next.hasAttribute('disabled')).toBe(false);
    expect(must(root, '#round-nav-prev').dataset['round']).toBe('2');
    expect(must(root, '.round-nav-position').textContent).toBe('ラウンド 3 / 3');
  });

  it('renderHome_atBase_hasNoBackButton', () => {
    expect(draw({ selected: '山田', currentRound: 2 }).querySelector('#round-nav-back')).toBeNull();
    expect(draw({ selected: '山田', currentRound: 0 }).querySelector('#round-nav-back')).toBeNull();
  });

  it('renderHome_whenPinnedAwayFromCurrentRound_showsPinnedRoundAndBackToCurrentRound', () => {
    const root = draw({ selected: '山田', currentRound: 2, pinnedRound: 3 });
    expect(roundCardOf(root).dataset['round']).toBe('3');
    expect(must(roundCardOf(root), '.match-time').textContent).toMatch(/^R3　/);
    expect(must(root, '.round-nav-position').textContent).toBe('ラウンド 3 / 3');
    const back = must<HTMLButtonElement>(root, '#round-nav-back');
    expect(back.textContent).toBe('現在のラウンドに戻る');
    expect(back.dataset['action']).toBe('show-round');
    expect(back.dataset['round']).toBe('2');
    expect(back.dataset['pin']).toBe('');
  });

  it('renderHome_whenNotStartedAndPinnedAwayFromFirstMatch_showsBackToFirstMatch', () => {
    const root = draw({ selected: '田中', currentRound: 0, specs: specs4, pinnedRound: 1 });
    expect(roundCardOf(root).dataset['round']).toBe('1');
    const back = must(root, '#round-nav-back');
    expect(back.textContent).toBe('最初の試合に戻る');
    expect((back as HTMLButtonElement).dataset['round']).toBe('2');
  });

  it('renderHome_whenNotStartedAndFirstMatchIsLater_allowsMovingToEarlierRestRound', () => {
    const root = draw({ selected: '田中', currentRound: 0, specs: specs4 });
    expect(roundCardOf(root).dataset['round']).toBe('2');
    expect(must(root, '#round-nav-prev').dataset['round']).toBe('1');
    expect(must(root, '.round-nav-position').textContent).toBe('ラウンド 2 / 4');
  });

  it('renderHome_navigatingToRestAndAbsentRounds_stillShowsNavigation', () => {
    const rest = draw({ selected: '田中', currentRound: 2, specs: specs4, pinnedRound: 1 });
    expect(must(roundCardOf(rest), '.badge.rest').textContent).toBe('休憩');
    expect(must(rest, '#round-nav-next').dataset['round']).toBe('2');
    const roster = buildRoster(SAMPLE_ROSTER_NAMES, [['田中', 3]]);
    const absent = draw({ selected: '田中', currentRound: 2, specs: specs4, roster, pinnedRound: 4 });
    expect(must(roundCardOf(absent), '.badge.rest').textContent).toBe('欠席');
    expect(absent.querySelector('#round-nav-prev')).not.toBeNull();
    expect(must(absent, '#round-nav-next').getAttribute('aria-disabled')).toBe('true');
  });

  it('renderHome_restAndAbsentBaseRounds_alsoShowNavigation', () => {
    const rest = draw({ selected: '中村', currentRound: 2 });
    expect(lineTexts(rest)).toEqual(['休憩']);
    expect(rest.querySelector('#round-nav-prev')).not.toBeNull();
    const roster = buildRoster(SAMPLE_ROSTER_NAMES, [['佐藤', 2]]);
    const absent = draw({ selected: '佐藤', currentRound: 2, specs: specs4, roster });
    expect(lineTexts(absent)).toEqual(['欠席']);
    expect(absent.querySelector('#round-nav-next')).not.toBeNull();
  });

  it('renderHome_withoutSelectionOrNameOrMatchTable_hasNoNavigation', () => {
    for (const root of [
      draw({ selected: null }),
      draw({ selected: '小林', currentRound: 1 }),
      draw({ selected: '山田', specs: null }),
    ]) {
      expect(root.querySelector('.round-nav')).toBeNull();
      expect(root.querySelector('#round-nav-prev')).toBeNull();
      expect(root.querySelector('#round-nav-back')).toBeNull();
    }
  });
});

describe('renderHome: この後の予定（基準ラウンドより後だけ）', () => {
  it('renderHome_upcoming_listsRoundsAfterBaseWithRestBadges', () => {
    const root = draw({ selected: '中村', currentRound: 1 });
    const items = upcomingItems(root);
    expect(items).toHaveLength(2);
    expect(items[0]).toMatch(/^R2 \d{2}:\d{2} 休憩$/);
    expect(items[1]).toMatch(/^R3 \d{2}:\d{2} コートA$/);
    expect(root.querySelectorAll('.upcoming .badge.rest')).toHaveLength(1);
  });

  it('renderHome_upcoming_excludesBaseRoundWhenPlayingRestingAndWaiting', () => {
    expect(upcomingItems(draw({ selected: '山田', currentRound: 1 })).map((text) => text.slice(0, 2))).toEqual(['R2', 'R3']);
    expect(upcomingItems(draw({ selected: '中村', currentRound: 2 })).map((text) => text.slice(0, 2))).toEqual(['R3']);
    expect(upcomingItems(draw({ selected: '山田', currentRound: 0 })).map((text) => text.slice(0, 2))).toEqual(['R2', 'R3']);
  });

  it('renderHome_upcoming_whenNotStartedAndFirstMatchIsLater_omitsEarlierRestRounds', () => {
    const specs: readonly MatchSpec[] = [
      [1, 'A', ['山田', '佐藤'], ['鈴木', '高橋']],
      [2, 'A', ['山田', '鈴木'], ['田中', '高橋']],
      [3, 'A', ['山田', '鈴木'], ['佐藤', '高橋']],
    ];
    const root = draw({ selected: '田中', currentRound: 0, specs });
    expect(roundCardOf(root).dataset['round']).toBe('2');
    expect(upcomingItems(root).map((text) => text.slice(0, 2))).toEqual(['R3']);
  });

  it('renderHome_upcoming_atLastRoundOrFinished_hidesTheCardEntirely', () => {
    const last = draw({ selected: '山田', currentRound: 3 });
    expect(last.querySelector('.upcoming')).toBeNull();
    expect(last.querySelectorAll('section.card')).toHaveLength(1);
    const specs: readonly MatchSpec[] = [
      [1, 'A', ['山田', '佐藤'], ['鈴木', '高橋']],
      [2, 'A', ['山田', '鈴木'], ['田中', '渡辺']],
    ];
    const finished = draw({ selected: '佐藤', currentRound: 2, specs });
    expect(finished.querySelector('.upcoming')).toBeNull();
    expect(finished.textContent).not.toContain('この後の予定');
  });

  it('renderHome_upcoming_whilePinnedElsewhere_staysUnchanged', () => {
    const free = upcomingItems(draw({ selected: '山田', currentRound: 1 }));
    const pinned = upcomingItems(draw({ selected: '山田', currentRound: 1, pinnedRound: 3 }));
    expect(pinned).toEqual(free);
    expect(pinned.map((text) => text.slice(0, 2))).toEqual(['R2', 'R3']);
  });
});

describe('renderHome: 選択名のボタンと保存失敗', () => {
  it('renderHome_withSelection_showsNameButtonWithViewingText', () => {
    const root = draw({ selected: '山田' });
    const button = must<HTMLButtonElement>(root, '#open-picker');
    expect(button.textContent).toBe('山田 さんの試合を表示中');
    expect(button.dataset['action']).toBe('open-picker');
    expect(button.classList.contains('selected-name-button')).toBe(true);
    expect(heightOf(button)).toBeGreaterThanOrEqual(48);
    expect(root.querySelectorAll('#open-picker')).toHaveLength(1);
    expect(root.querySelector('.selected-name')).toBeNull();
    expect(root.querySelector('h2')).toBeNull();
  });

  it('renderHome_nameButton_isFirstChildAndSecondaryStyle', () => {
    const root = draw({ selected: '山田' });
    expect(root.firstElementChild?.firstElementChild?.id).toBe('open-picker');
    expect(must(root, '#open-picker').classList.contains('secondary')).toBe(true);
  });

  it('renderHome_whenSaveFailed_showsNotice', () => {
    const root = draw({ selected: '山田', saveFailed: true });
    expect(must(root, '.warn[role="status"]').textContent).toBe('この端末では選択を保存できません');
  });

  it('renderHome_whenSaved_showsNoNotice', () => {
    expect(draw({ selected: '山田', saveFailed: false }).textContent).not.toContain('保存できません');
  });
});

describe('renderHome: 試合表が未登録', () => {
  it('renderHome_withoutMatchTable_showsNoMatchTableMessageInsteadOfNotInTable', () => {
    const root = draw({ selected: '山田', specs: null });
    expect(root.textContent).toContain('試合表はまだ登録されていません');
    expect(root.textContent).not.toContain('このイベントの試合表に名前がありません');
    expect(root.querySelector('a')).toBeNull();
    expect(must(root, '#open-picker').textContent).toBe('山田 さんの試合を表示中');
  });

  it('renderHome_withoutSelectionAndWithoutMatchTable_showsMessageAndPickerButton', () => {
    const root = draw({ selected: null, specs: null });
    expect(root.textContent).toContain('試合表はまだ登録されていません');
    expect(root.querySelector('#open-picker')).not.toBeNull();
    expect(root.querySelector('a')).toBeNull();
  });
});

describe('renderHome: 安全性・レイアウト・コントラスト', () => {
  it('renderHome_withMarkupInNames_rendersAsTextWithoutCreatingElements', () => {
    // 名称型は < > を禁止するため、HTMLエンティティ文字列（innerHTMLなら別の文字に化ける値）で textContent 描画を確認する
    const specs: readonly MatchSpec[] = [[1, 'A', ['&lt;svg onload=1&gt;', '佐藤'], ['&lt;img src=x&gt;', '高橋']]];
    const root = draw({ selected: '佐藤', currentRound: 1, specs });
    expect(root.querySelector('svg')).toBeNull();
    expect(root.querySelector('img')).toBeNull();
    expect(root.textContent).toContain('ペア：&lt;svg onload=1&gt;');
    expect(root.textContent).toContain('相手：&lt;img src=x&gt;・高橋');
  });

  it.each([320, 360])('renderHome_at%dpx_hasNoHorizontalScroll', (width) => {
    const root = draw({ selected: '山田', currentRound: 1, width });
    expect(hasNoHorizontalOverflow(root)).toBe(true);
  });

  it.each([320, 360])('renderHome_withLongNamesAndOpenAt%dpx_wrapsWithoutHorizontalScroll', (width) => {
    const longName = '山田花子山田花子山田花子山田花子山田花子';
    const otherLongName = '佐藤太郎佐藤太郎佐藤太郎佐藤太郎佐藤太郎';
    const specs: readonly MatchSpec[] = [[1, 'A', [longName, 'OPEN'], [otherLongName, '高橋']]];
    const root = draw({ selected: longName, currentRound: 1, specs, width, roster: buildRoster([longName, '高橋', otherLongName]) });
    expect(hasNoHorizontalOverflow(root)).toBe(true);
    expect(must(root, '#open-picker').textContent).toBe(`${longName} さんの試合を表示中`);
    expect(lineTexts(root)[1]).toContain('OPEN');
  });

  it('renderHome_matchTime_isLargeAndBold', () => {
    const root = draw({ selected: '山田', currentRound: 1 });
    const style = getComputedStyle(must(root, '.match-time'));
    expect(parseFloat(style.fontSize)).toBeGreaterThanOrEqual(24);
    expect(Number(style.fontWeight)).toBeGreaterThanOrEqual(700);
  });

  it('renderHome_matchLines_areBlockLevelWithAtLeast16pxFontAndHighContrast', () => {
    const root = draw({ selected: '山田', currentRound: 1 });
    const lines = [...roundCardOf(root).querySelectorAll('.match-line')];
    expect(lines).toHaveLength(3);
    const tops = lines.map((line) => line.getBoundingClientRect().top);
    expect(new Set(tops).size).toBe(3);
    for (const line of lines) {
      const style = getComputedStyle(line);
      expect(style.display).toBe('block');
      expect(parseFloat(style.fontSize)).toBeGreaterThanOrEqual(16);
      expect(contrastRatio(style.color, getComputedStyle(document.body).backgroundColor)).toBeGreaterThanOrEqual(7);
    }
  });

  it('renderHome_openLabel_hasContrastAgainstCardOfAtLeast4_5', () => {
    const root = draw({ selected: '伊藤', currentRound: 2 });
    const card = getComputedStyle(must(root, 'section.card'));
    expect(contrastRatio(getComputedStyle(must(root, '.open')).color, card.backgroundColor)).toBeGreaterThanOrEqual(4.5);
  });
});
describe('renderHome: 欠席者（欠席開始以降は「欠席」。「休憩」と表示しない）', () => {
  /** 4ラウンド。田中は R2 だけ出場（R1 は休憩）、佐藤は R1・R3・R4 に出場する。 */
  const specs: readonly MatchSpec[] = [
    [1, 'A', ['山田', '佐藤'], ['鈴木', '高橋']],
    [2, 'A', ['山田', '鈴木'], ['田中', '高橋']],
    [3, 'A', ['山田', '鈴木'], ['佐藤', '高橋']],
    [4, 'A', ['山田', '鈴木'], ['佐藤', '高橋']],
  ];
  const absentFrom3 = buildRoster(SAMPLE_ROSTER_NAMES, [['田中', 3]]);

  it('renderHome_withAbsentPlayerAtAbsentRound_showsFinishedAndAbsentBadgesWithoutRest', () => {
    const root = draw({ selected: '田中', currentRound: 3, specs, roster: absentFrom3 });
    expect(must(root, '[role="status"]').textContent).toBe('今日の試合は終了しました');
    expect(roundCardOf(root).dataset['round']).toBe('3');
    expect(must(roundCardOf(root), '.badge.rest').textContent).toBe('欠席');
    const items = [...root.querySelectorAll('.upcoming li')].map((item) => item.textContent ?? '');
    expect(items).toHaveLength(1);
    expect(items[0]).toMatch(/^R4 \d{2}:\d{2} 欠席$/);
    expect(root.querySelectorAll('.upcoming .badge.rest')).toHaveLength(1);
    expect(root.textContent).not.toContain('休憩');
  });

  it('renderHome_withAbsentPlayerBeforeStart_showsFirstPlayingRoundAndKeepsUpcomingBadges', () => {
    const root = draw({ selected: '田中', currentRound: 0, specs, roster: absentFrom3 });
    const items = [...root.querySelectorAll('.upcoming li')].map((item) => item.textContent ?? '');
    expect(items.map((text) => text.replace(/\d{2}:\d{2}/, 'HH:MM'))).toEqual(['R3 HH:MM 欠席', 'R4 HH:MM 欠席']);
    expect(roundCardOf(root).dataset['round']).toBe('2');
    expect(lineTexts(root)).toEqual(['Aコート', 'ペア：高橋', '相手：山田・鈴木']);
  });

  it('renderHome_withAbsentCurrentRoundAndLaterMatch_showsAbsentBadgeInRoundCard', () => {
    const roster = buildRoster(SAMPLE_ROSTER_NAMES, [['佐藤', 2]]);
    const root = draw({ selected: '佐藤', currentRound: 2, specs, roster });
    expect(roundCardOf(root).dataset['round']).toBe('2');
    expect(must(roundCardOf(root), '.badge.rest').textContent).toBe('欠席');
    expect(lineTexts(root)).toEqual(['欠席']);
    expect(root.textContent).not.toContain('今は休憩');
    expect(root.textContent).not.toContain('今は欠席');
  });

  it('renderHome_withRestPlayerWithoutAbsentRecord_showsRestBadgeNotAbsent', () => {
    const root = draw({ selected: '田中', currentRound: 1, specs, roster: buildRoster(SAMPLE_ROSTER_NAMES) });
    expect(must(roundCardOf(root), '.badge.rest').textContent).toBe('休憩');
    expect(root.textContent).not.toContain('欠席');
  });

  it('renderHome_withAllRoundsAbsent_showsNotInTableMessage', () => {
    const roster = buildRoster(SAMPLE_ROSTER_NAMES, [['中村', 1]]);
    const root = draw({ selected: '中村', currentRound: 2, specs, roster });
    expect(must(root, '.warn[role="status"]').textContent).toBe('このイベントの試合表に名前がありません（欠席または未登録）');
    expect(root.querySelector('.upcoming')).toBeNull();
  });

  it.each([320, 360])('renderHome_withAbsentPlayerAt%dpx_hasNoHorizontalScroll', (width) => {
    const root = draw({ selected: '田中', currentRound: 3, specs, roster: absentFrom3, width });
    expect(hasNoHorizontalOverflow(root)).toBe(true);
  });
});
