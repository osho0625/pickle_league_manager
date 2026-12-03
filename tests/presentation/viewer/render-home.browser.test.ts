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
}): HTMLElement {
  const snapshot = buildSnapshot({
    currentRound: options.specs === null ? 0 : (options.currentRound ?? 1),
    ...(options.specs === undefined ? {} : { specs: options.specs }),
    ...(options.roster === undefined ? {} : { roster: options.roster }),
  });
  const selected = options.selected === undefined || options.selected === null ? null : name(options.selected);
  const root = mountRoot(options.width);
  root.append(renderHome(query.buildHome(snapshot, selected), { saveFailed: options.saveFailed ?? false }));
  return root;
}

const cardTitles = (root: HTMLElement): string[] => [...root.querySelectorAll('.card-title')].map((title) => title.firstElementChild?.textContent ?? '');

describe('renderHome: 名前未選択', () => {
  it('renderHome_withoutSelection_showsPromptAndPickerButtonAndAllLink', () => {
    const root = draw({ selected: null });
    expect(root.textContent).toContain('自分の名前を選んでください');
    const button = must<HTMLButtonElement>(root, '#open-picker');
    expect(button.textContent).toBe('名前を選ぶ');
    expect(button.dataset['action']).toBe('open-picker');
    expect(must<HTMLAnchorElement>(root, 'a').getAttribute('href')).toBe('#/all');
    expect(must(root, 'a').textContent).toBe('全コートを見る →');
  });

  it('renderHome_pickerButton_isPrimaryFullWidthAtLeast56px', () => {
    const root = draw({ selected: null });
    const button = must(root, '#open-picker');
    expect(heightOf(button)).toBeGreaterThanOrEqual(56);
    expect(button.getBoundingClientRect().width).toBeGreaterThan(260);
  });

  it('renderHome_withoutSelection_doesNotShowAnyMatchCard', () => {
    expect(draw({ selected: null }).querySelector('.match-time')).toBeNull();
  });
});

describe('renderHome: 次の試合・今の試合・休憩', () => {
  it('renderHome_whenWaiting_showsNextMatchCardWithDetails', () => {
    const root = draw({ selected: '山田', currentRound: 0 });
    expect(cardTitles(root)).toEqual(['次の試合', 'この後の予定']);
    expect(must(root, '.match-time').textContent).toMatch(/^R1　\d{2}:\d{2}　コート A$/);
    expect(root.textContent).toContain('パートナー: 佐藤');
    expect(root.textContent).toContain('相手: 鈴木・高橋');
  });

  it('renderHome_whenPlaying_showsNowCardWithBadgeThenNextCard', () => {
    const root = draw({ selected: '山田', currentRound: 1 });
    expect(cardTitles(root)).toEqual(['今の試合', '次の試合', 'この後の予定']);
    expect(must(root, '.badge.now').textContent).toBe('現在ラウンド');
    expect(root.textContent).not.toContain('今ここ');
    expect(root.querySelectorAll('.court-badge')).toHaveLength(2);
    expect(must(root, 'section.card.accent .card-title').textContent).toContain('今の試合');
  });

  it('renderHome_whenResting_showsRestCardWithBadgeAndNextMatch', () => {
    const root = draw({ selected: '中村', currentRound: 2 });
    expect(cardTitles(root)).toEqual(['今は休憩', '次の試合', 'この後の予定']);
    expect(must(root, '.badge.rest').textContent).toBe('休憩');
    expect(root.textContent).toContain('パートナー: 佐藤');
  });

  it('renderHome_whenFinished_showsFinishedMessage', () => {
    const specs: readonly MatchSpec[] = [
      [1, 'A', ['山田', '佐藤'], ['鈴木', '高橋']],
      [2, 'A', ['山田', '鈴木'], ['田中', '渡辺']],
    ];
    const root = draw({ selected: '佐藤', currentRound: 2, specs });
    expect(must(root, '[role="status"]').textContent).toBe('今日の試合は終了しました');
    expect(root.querySelector('.match-time')).toBeNull();
  });

  it('renderHome_whenNameNotInTable_showsWarningMessageOnly', () => {
    const root = draw({ selected: '小林', currentRound: 1 });
    const warning = must(root, '.warn[role="status"]');
    expect(warning.textContent).toBe('このイベントの試合表に名前がありません（欠席または未登録）');
    expect(root.querySelector('.match-time')).toBeNull();
    expect(root.querySelector('.upcoming')).toBeNull();
  });

  it('renderHome_withOpenPartner_showsOPENWithWarningStyle', () => {
    const root = draw({ selected: '伊藤', currentRound: 2 });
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
    expect(root.textContent).toContain('相手: 伊藤・OPEN');
    expect(root.querySelectorAll('.open')).toHaveLength(1);
  });
});

describe('renderHome: この後の予定', () => {
  it('renderHome_upcoming_listsRoundsInOrderWithRestBadges', () => {
    const root = draw({ selected: '中村', currentRound: 1 });
    const items = [...root.querySelectorAll('.upcoming li')].map((item) => item.textContent ?? '');
    expect(items).toHaveLength(3);
    expect(items[0]).toMatch(/^R1 \d{2}:\d{2} コートB$/);
    expect(items[1]).toMatch(/^R2 \d{2}:\d{2} 休憩$/);
    expect(items[2]).toMatch(/^R3 \d{2}:\d{2} コートA$/);
    expect(root.querySelectorAll('.upcoming .badge.rest')).toHaveLength(1);
  });
});

describe('renderHome: 選択名の表示と保存失敗', () => {
  it('renderHome_withSelection_showsNameAndChangeButton', () => {
    const root = draw({ selected: '山田' });
    expect(must(root, 'h2').textContent).toContain('山田 さん');
    const change = must<HTMLButtonElement>(root, '#open-picker');
    expect(change.textContent).toBe('名前を変更');
    expect(change.dataset['action']).toBe('open-picker');
    expect(heightOf(change)).toBeGreaterThanOrEqual(48);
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
  });

  it('renderHome_withoutSelectionAndWithoutMatchTable_showsMessageAndPickerButton', () => {
    const root = draw({ selected: null, specs: null });
    expect(root.textContent).toContain('試合表はまだ登録されていません');
    expect(root.querySelector('#open-picker')).not.toBeNull();
  });
});

describe('renderHome: 安全性・レイアウト・コントラスト', () => {
  it('renderHome_withMarkupInNames_rendersAsTextWithoutCreatingElements', () => {
    // 名称型は < > を禁止するため、HTMLエンティティ文字列（innerHTMLなら別の文字に化ける値）で textContent 描画を確認する
    const specs: readonly MatchSpec[] = [[1, 'A', ['&lt;svg onload=1&gt;', '佐藤'], ['&lt;img src=x&gt;', '高橋']]];
    const root = draw({ selected: '佐藤', currentRound: 1, specs });
    expect(root.querySelector('svg')).toBeNull();
    expect(root.querySelector('img')).toBeNull();
    expect(root.textContent).toContain('パートナー: &lt;svg onload=1&gt;');
    expect(root.textContent).toContain('相手: &lt;img src=x&gt;・高橋');
  });

  it.each([320, 360])('renderHome_at%dpx_hasNoHorizontalScroll', (width) => {
    const root = draw({ selected: '山田', currentRound: 1, width });
    expect(hasNoHorizontalOverflow(root)).toBe(true);
  });

  it('renderHome_matchTime_isLargeAndBold', () => {
    const root = draw({ selected: '山田', currentRound: 1 });
    const style = getComputedStyle(must(root, '.match-time'));
    expect(parseFloat(style.fontSize)).toBeGreaterThanOrEqual(24);
    expect(Number(style.fontWeight)).toBeGreaterThanOrEqual(700);
  });

  it('renderHome_bodyText_hasAtLeast16pxFontAndHighContrast', () => {
    const root = draw({ selected: '山田', currentRound: 1 });
    const detail = must(root, 'section p:nth-of-type(2)');
    const style = getComputedStyle(detail);
    expect(parseFloat(style.fontSize)).toBeGreaterThanOrEqual(16);
    expect(contrastRatio(style.color, getComputedStyle(document.body).backgroundColor)).toBeGreaterThanOrEqual(7);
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
    const items = [...root.querySelectorAll('.upcoming li')].map((item) => item.textContent ?? '');
    expect(items).toHaveLength(2);
    expect(items[0]).toMatch(/^R3 \d{2}:\d{2} 欠席$/);
    expect(items[1]).toMatch(/^R4 \d{2}:\d{2} 欠席$/);
    expect(root.querySelectorAll('.upcoming .badge.rest')).toHaveLength(2);
    expect(root.textContent).not.toContain('休憩');
  });

  it('renderHome_withAbsentPlayerBeforeStart_keepsRestBeforeAbsentStartAndShowsAbsentAfter', () => {
    const root = draw({ selected: '田中', currentRound: 0, specs, roster: absentFrom3 });
    const items = [...root.querySelectorAll('.upcoming li')].map((item) => item.textContent ?? '');
    expect(items.map((text) => text.replace(/\d{2}:\d{2}/, 'HH:MM'))).toEqual([
      'R1 HH:MM 休憩',
      'R2 HH:MM コートA',
      'R3 HH:MM 欠席',
      'R4 HH:MM 欠席',
    ]);
    expect(cardTitles(root)).toEqual(['次の試合', 'この後の予定']);
  });

  it('renderHome_withAbsentCurrentRoundAndLaterMatch_showsAbsentCardWithBadgeAndNextMatch', () => {
    const roster = buildRoster(SAMPLE_ROSTER_NAMES, [['佐藤', 2]]);
    const root = draw({ selected: '佐藤', currentRound: 2, specs, roster });
    expect(cardTitles(root)).toEqual(['今は欠席', '次の試合', 'この後の予定']);
    expect(must(root, '.badge.rest').textContent).toBe('欠席');
    expect(root.textContent).not.toContain('今は休憩');
  });

  it('renderHome_withRestPlayerWithoutAbsentRecord_showsRestBadgeNotAbsent', () => {
    const root = draw({ selected: '田中', currentRound: 1, specs, roster: buildRoster(SAMPLE_ROSTER_NAMES) });
    expect(cardTitles(root)).toEqual(['今は休憩', '次の試合', 'この後の予定']);
    expect(must(root, '.badge.rest').textContent).toBe('休憩');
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
