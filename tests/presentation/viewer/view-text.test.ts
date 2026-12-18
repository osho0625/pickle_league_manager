import { describe, expect, it } from 'vitest';
import type { SyncModel, SyncStatus } from '@/application/viewer/viewer-sync-service';
import { Slot } from '@/domain/match-table/slot';
import type { EventSnapshot } from '@/domain/event/event-snapshot';
import { NextMatchFinder } from '@/domain/query/next-match-finder';
import { RoundNumber } from '@/domain/schedule/round-number';
import {
  describeFailure,
  describeNextMatch,
  describeRoundEntry,
  footerTexts,
  formatRoundPosition,
  slotText,
  VIEWER_MESSAGES,
} from '@/presentation/viewer/view-text';
import { buildRoster, buildSnapshot, name, SAMPLE_ROSTER_NAMES, type AbsentSpec, type MatchSpec } from '../../support/domain-builders';

const finder = new NextMatchFinder();

/** 試合表の開始時刻（HH:MM）。期待値を計算で求める。 */
function timeOf(snapshot: EventSnapshot, round: number): string {
  return snapshot.schedule().startTimeOf(RoundNumber.of(round)).format();
}

function modelOf(status: SyncStatus, lastFetchedAt: Date | null): SyncModel {
  return { status, snapshot: null, team: null, practice: null, lastFetchedAt, failure: null, consecutiveFailures: 0, connection: 'Connected' };
}

describe('VIEWER_MESSAGES', () => {
  it.each([
    ['viewSwitchLabel', '表示の切り替え'],
    ['viewHome', '自分の試合'],
    ['viewDraw', 'ドロー表'],
    ['viewingSuffix', ' さんの試合を表示中'],
    ['pairLabel', 'ペア：'],
    ['opponentsLabel', '相手：'],
  ] as const)('%s_always_hasViewSwitchAndMyMatchText', (key, expected) => {
    expect(VIEWER_MESSAGES[key]).toBe(expected);
  });

  it('viewingSuffix_always_startsWithSingleHalfWidthSpace', () => {
    expect(VIEWER_MESSAGES.viewingSuffix.startsWith(' ')).toBe(true);
    expect(VIEWER_MESSAGES.viewingSuffix.startsWith('  ')).toBe(false);
  });

  it('pairAndOpponentsLabels_always_endWithFullWidthColon', () => {
    expect(VIEWER_MESSAGES.pairLabel.endsWith('：')).toBe(true);
    expect(VIEWER_MESSAGES.opponentsLabel.endsWith('：')).toBe(true);
  });

  it.each([
    ['restPlayersLabel', '休憩'],
    ['roundNavLabel', 'ラウンドの切り替え'],
    ['previousRound', '前のラウンド'],
    ['nextRound', '次のラウンド'],
    ['previousRoundButton', '← 前'],
    ['nextRoundButton', '次 →'],
    ['roundPositionLabel', 'ラウンド '],
    ['backToCurrentRound', '現在ラウンドに戻る'],
    ['homeBackToCurrent', '現在のラウンドに戻る'],
    ['homeBackToFirst', '最初の試合に戻る'],
    ['notStartedNextRound', '未開始（次のラウンド）'],
    ['courtUnused', '—'],
  ] as const)('%s_always_hasRoundScreenText', (key, expected) => {
    expect(VIEWER_MESSAGES[key]).toBe(expected);
  });

  it('roundPositionLabel_always_endsWithSingleSpace', () => {
    expect(VIEWER_MESSAGES.roundPositionLabel.endsWith(' ')).toBe(true);
    expect(VIEWER_MESSAGES.roundPositionLabel.endsWith('  ')).toBe(false);
  });

  it.each([
    'tabAll',
    'viewAll',
    'moveToCurrent',
    'colRound',
    'colRest',
    'allRegionLabel',
    'nowLabel',
    'changeName',
    'nameSuffix',
    'viewRound',
    'nextMatch',
    'nowMatch',
    'restNow',
    'absentNow',
    'roundPlanTitle',
    'backToNextMatch',
    'partner',
    'opponents',
  ])('%s_always_isRemoved', (key) => {
    expect(Object.keys(VIEWER_MESSAGES)).not.toContain(key);
  });

  it('nowBannerLabel_always_endsWithSingleSpace', () => {
    expect(VIEWER_MESSAGES.nowBannerLabel).toBe('現在ラウンド ');
    expect(VIEWER_MESSAGES.nowBannerLabel.endsWith('  ')).toBe(false);
  });

  it.each([
    ['restNone', '休憩者なし'],
    ['vsText', 'vs'],
    ['roundTableCaption', 'コートごとの組み合わせ'],
    ['colCourt', 'コート'],
    ['colPair1First', 'ペア1の1人目'],
    ['colPair1Second', 'ペア1の2人目'],
    ['colPair2First', 'ペア2の1人目'],
    ['colPair2Second', 'ペア2の2人目'],
  ] as const)('%s_always_hasRoundTableText', (key, expected) => {
    expect(VIEWER_MESSAGES[key]).toBe(expected);
  });

  it.each([
    ['absentBadge', '欠席'],
  ] as const)('%s_always_hasAbsentText', (key, expected) => {
    expect(VIEWER_MESSAGES[key]).toBe(expected);
  });

  it('values_always_neverContainImaKoko', () => {
    const values = (value: unknown): string[] =>
      typeof value === 'string' ? [value] : Object.values(value as Record<string, unknown>).flatMap(values);
    expect(values(VIEWER_MESSAGES).filter((text) => text.includes('今ここ'))).toEqual([]);
  });
});

describe('describeFailure', () => {
  it.each([
    ['NoCurrentEvent', '現在表示できる交流戦がありません', '運営が交流戦を選択すると表示されます'],
    ['FetchFailed', '試合表を取得できませんでした', '電波の良い場所で再読み込みしてください'],
    ['ServiceSuspected', 'サービスが一時停止している可能性があります。', '運営にお知らせください'],
  ] as const)('describeFailure_with%s_returnsExactMessageAndReloadButton', (reason, title, detail) => {
    expect(describeFailure(reason)).toEqual({ title, detail, showReload: true });
  });
});

describe('footerTexts', () => {
  const updatedAt = new Date(2026, 10, 30, 19, 12, 59);
  const fetchedAt = new Date(2026, 10, 30, 19, 41, 8);

  it('footerTexts_withBothTimes_formatsUpdatedWithMinutesAndCheckedWithSeconds', () => {
    expect(footerTexts(modelOf('Live', fetchedAt), updatedAt)).toEqual({ updated: '試合表更新 19:12', checked: '確認 19:41:08', mode: null });
  });

  it('footerTexts_withoutTimes_showsPlaceholders', () => {
    expect(footerTexts(modelOf('Loading', null), null)).toEqual({ updated: '試合表更新 --:--', checked: '確認 --:--:--', mode: null });
  });

  it('footerTexts_whenPolling_addsAutoUpdateMode', () => {
    expect(footerTexts(modelOf('Polling', fetchedAt), updatedAt).mode).toBe('自動更新(30秒)');
  });

  it.each(['Loading', 'Live', 'Stale', 'Failed'] as const)('footerTexts_when%s_hasNoAutoUpdateMode', (status) => {
    expect(footerTexts(modelOf(status, fetchedAt), updatedAt).mode).toBeNull();
  });

  it('footerTexts_atMidnightBoundary_padsWithZeros', () => {
    const midnight = new Date(2026, 10, 30, 0, 5, 3);
    expect(footerTexts(modelOf('Live', midnight), midnight)).toMatchObject({ updated: '試合表更新 00:05', checked: '確認 00:05:03' });
  });
});

describe('slotText', () => {
  it('slotText_withNamedSlot_returnsName', () => {
    expect(slotText(Slot.named(name('山田')))).toBe('山田');
  });

  it('slotText_withOpenSlot_returnsOPEN', () => {
    expect(slotText(Slot.open())).toBe('OPEN');
  });
});

describe('describeNextMatch', () => {
  it('describeNextMatch_whenWaiting_returnsNextCardWithFirstMatch', () => {
    const snapshot = buildSnapshot({ currentRound: 0 });
    const description = describeNextMatch(finder.find(snapshot, name('山田')));
    expect(description.card).toBe('next');
    expect(description.lines).toEqual({ round: 'R1', time: timeOf(snapshot, 1), court: 'A', partner: '佐藤', opponents: '鈴木・高橋' });
    expect(description.next).toBeNull();
    expect(description.upcoming.map((line) => line.label)).toEqual([
      `R2 ${timeOf(snapshot, 2)} コートA`,
      `R3 ${timeOf(snapshot, 3)} コートA`,
    ]);
  });

  it('describeNextMatch_whenPlaying_returnsNowCardAndNextMatch', () => {
    const snapshot = buildSnapshot({ currentRound: 1 });
    const description = describeNextMatch(finder.find(snapshot, name('山田')));
    expect(description.card).toBe('now');
    expect(description.lines).toEqual({ round: 'R1', time: timeOf(snapshot, 1), court: 'A', partner: '佐藤', opponents: '鈴木・高橋' });
    expect(description.next).toEqual({ round: 'R2', time: timeOf(snapshot, 2), court: 'A', partner: '鈴木', opponents: '田中・渡辺' });
  });

  it('describeNextMatch_whenResting_returnsRestCardWithoutCourtAndNextMatch', () => {
    const snapshot = buildSnapshot({ currentRound: 2 });
    const description = describeNextMatch(finder.find(snapshot, name('中村')));
    expect(description.card).toBe('rest');
    expect(description.lines).toEqual({ round: 'R2', time: timeOf(snapshot, 2), court: null, partner: null, opponents: null });
    expect(description.next).toEqual({ round: 'R3', time: timeOf(snapshot, 3), court: 'A', partner: '佐藤', opponents: '山田・伊藤' });
    expect(description.upcoming).toEqual([{ label: `R3 ${timeOf(snapshot, 3)} コートA`, kind: 'Match' }]);
  });

  it('describeNextMatch_whenNoMoreMatches_returnsFinishedCard', () => {
    const specs: readonly MatchSpec[] = [
      [1, 'A', ['山田', '佐藤'], ['鈴木', '高橋']],
      [2, 'A', ['山田', '鈴木'], ['田中', '渡辺']],
    ];
    const description = describeNextMatch(finder.find(buildSnapshot({ currentRound: 2, specs }), name('佐藤')));
    expect(description).toMatchObject({ card: 'finished', lines: null, next: null });
  });

  it('describeNextMatch_whenNameNotInTable_returnsNotInTableCardWithoutUpcoming', () => {
    const description = describeNextMatch(finder.find(buildSnapshot({ currentRound: 1 }), name('小林')));
    expect(description).toEqual({ card: 'notInTable', lines: null, next: null, upcoming: [] });
  });

  it('describeNextMatch_withOpenPartner_showsOPENAsPartner', () => {
    const snapshot = buildSnapshot({ currentRound: 2 });
    const description = describeNextMatch(finder.find(snapshot, name('伊藤')));
    expect(description.card).toBe('now');
    expect(description.lines?.partner).toBe('OPEN');
    expect(description.lines?.court).toBe('B');
  });

  it('describeNextMatch_withOpenOpponent_showsOPENAmongOpponents', () => {
    const description = describeNextMatch(finder.find(buildSnapshot({ currentRound: 2 }), name('佐藤')));
    expect(description.lines?.opponents).toBe('伊藤・OPEN');
  });

  it('describeNextMatch_upcoming_neverContainsBaseRoundAndKeepsRestAndAbsentKinds', () => {
    const snapshot = absenceSnapshot(0, [['田中', 3]]);
    const result = finder.find(snapshot, name('田中'));
    const description = describeNextMatch(result);
    expect(result.base?.round.value).toBe(2);
    expect(description.upcoming.map((line) => line.label)).toEqual([`R3 ${timeOf(snapshot, 3)}`, `R4 ${timeOf(snapshot, 4)}`]);
    expect(description.upcoming.some((line) => line.label.startsWith('R2 '))).toBe(false);
  });

  it('describeNextMatch_withUpcomingBeyondBase_makesLinesFromGivenUpcomingOnly', () => {
    const snapshot = buildSnapshot({ currentRound: 1 });
    const result = finder.find(snapshot, name('山田'));
    const trimmed = { ...result, upcoming: result.upcoming.slice(1) };
    expect(describeNextMatch(trimmed).upcoming).toEqual(describeNextMatch(result).upcoming.slice(1));
  });

  it('describeNextMatch_withCustomMessages_usesCourtWordFromMessages', () => {
    const messages = { ...VIEWER_MESSAGES, court: 'Court ' };
    const description = describeNextMatch(finder.find(buildSnapshot({ currentRound: 0 }), name('山田')), messages);
    expect(description.upcoming[0]?.label).toMatch(/Court A$/);
  });
});

describe('describeRoundEntry', () => {
  it('describeRoundEntry_withMatch_returnsLinesWithoutBadge', () => {
    const snapshot = buildSnapshot({ currentRound: 1 });
    const entry = finder.scheduleOf(snapshot, name('山田'))[0];
    expect(entry).toBeDefined();
    expect(describeRoundEntry(entry!)).toEqual({
      lines: { round: 'R1', time: timeOf(snapshot, 1), court: 'A', partner: '佐藤', opponents: '鈴木・高橋' },
      badgeText: null,
    });
  });

  it('describeRoundEntry_withOpenPartner_showsOPEN', () => {
    const entry = finder.scheduleOf(buildSnapshot({ currentRound: 1 }), name('伊藤'))[1];
    expect(describeRoundEntry(entry!).lines).toMatchObject({ court: 'B', partner: 'OPEN' });
  });

  it('describeRoundEntry_withRest_returnsLinesWithoutCourtAndRestBadge', () => {
    const snapshot = buildSnapshot({ currentRound: 1 });
    const entry = finder.scheduleOf(snapshot, name('中村'))[1];
    expect(describeRoundEntry(entry!)).toEqual({
      lines: { round: 'R2', time: timeOf(snapshot, 2), court: null, partner: null, opponents: null },
      badgeText: '休憩',
    });
  });

  it('describeRoundEntry_withAbsent_returnsAbsentBadge', () => {
    const snapshot = absenceSnapshot(0, [['田中', 3]]);
    const entry = finder.scheduleOf(snapshot, name('田中'))[2];
    expect(describeRoundEntry(entry!)).toEqual({
      lines: { round: 'R3', time: timeOf(snapshot, 3), court: null, partner: null, opponents: null },
      badgeText: '欠席',
    });
  });

  it('describeRoundEntry_withCustomMessages_usesBadgeWordsFromMessages', () => {
    const messages = { ...VIEWER_MESSAGES, restBadge: 'Rest' };
    const entry = finder.scheduleOf(buildSnapshot({ currentRound: 1 }), name('中村'))[1];
    expect(describeRoundEntry(entry!, messages).badgeText).toBe('Rest');
  });
});

describe('formatRoundPosition', () => {
  it.each([
    [1, 14, '1 / 14'],
    [14, 14, '14 / 14'],
    [3, 3, '3 / 3'],
    [1, 1, '1 / 1'],
  ] as const)('formatRoundPosition_with%sOf%s_returns%s', (round, roundCount, expected) => {
    expect(formatRoundPosition(round, roundCount)).toBe(expected);
  });
});

/** 4ラウンドの試合表。田中は R2 だけ出場、佐藤は R1・R3・R4 に出場する。 */
const ABSENCE_SPECS: readonly MatchSpec[] = [
  [1, 'A', ['山田', '佐藤'], ['鈴木', '高橋']],
  [2, 'A', ['山田', '鈴木'], ['田中', '高橋']],
  [3, 'A', ['山田', '鈴木'], ['佐藤', '高橋']],
  [4, 'A', ['山田', '鈴木'], ['佐藤', '高橋']],
];

function absenceSnapshot(currentRound: number, absent: readonly AbsentSpec[]): EventSnapshot {
  return buildSnapshot({ specs: ABSENCE_SPECS, currentRound, roster: buildRoster(SAMPLE_ROSTER_NAMES, absent) });
}

describe('describeNextMatch: 欠席者（「休憩」と表示しない）', () => {
  it('describeNextMatch_whenAbsentFromRound3AndCurrentRound3_returnsFinishedCardWithAbsentLines', () => {
    const snapshot = absenceSnapshot(3, [['田中', 3]]);
    const description = describeNextMatch(finder.find(snapshot, name('田中')));
    expect(description).toMatchObject({ card: 'finished', lines: null, next: null });
    expect(description.upcoming).toEqual([{ label: `R4 ${timeOf(snapshot, 4)}`, kind: 'Absent' }]);
  });

  it('describeNextMatch_whenAbsentFromRound3_listsNoRestLineAfterAbsentStart', () => {
    const description = describeNextMatch(finder.find(absenceSnapshot(0, [['田中', 3]]), name('田中')));
    expect(description.upcoming.map((line) => line.kind)).toEqual(['Absent', 'Absent']);
  });

  it('describeNextMatch_whenCurrentRoundAbsentButLaterMatch_returnsAbsentCardWithoutCourtAndNextMatch', () => {
    const snapshot = absenceSnapshot(2, [['佐藤', 2]]);
    const description = describeNextMatch(finder.find(snapshot, name('佐藤')));
    expect(description.card).toBe('absent');
    expect(description.lines).toEqual({ round: 'R2', time: timeOf(snapshot, 2), court: null, partner: null, opponents: null });
    expect(description.next).toEqual({ round: 'R3', time: timeOf(snapshot, 3), court: 'A', partner: '高橋', opponents: '山田・鈴木' });
  });

  it('describeNextMatch_whenRestingWithoutAbsentRecord_keepsRestCard', () => {
    const description = describeNextMatch(finder.find(absenceSnapshot(1, []), name('田中')));
    expect(description.card).toBe('rest');
  });
});
