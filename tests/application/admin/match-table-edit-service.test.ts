import { describe, expect, it } from 'vitest';
import { findRenameWarnings } from '@/application/admin/match-table-edit-service';
import { Roster } from '@/domain/event/roster';
import { buildMatchTable, buildRoster, name, ref, sampleRoster } from '../../support/domain-builders';

/** 名前変更後の試合表を作る（実の MatchTable.renameSlot を使う）。 */
function renamed(round: number, court: string, position: number, newName: string) {
  const slotRef = ref(round, court, position);
  const parsed = name(newName);
  return { table: buildMatchTable().renameSlot(slotRef, parsed), slotRef, parsed };
}

describe('findRenameWarnings', () => {
  it('findRenameWarnings_rosterMemberNotDuplicated_returnsNoWarnings', () => {
    // ラウンド3コートA の位置0（山田）を小林に変更。小林は名簿にいて、ラウンド3に他にいない。
    const { table, slotRef, parsed } = renamed(3, 'A', 0, '小林');
    expect(findRenameWarnings(table, sampleRoster(), slotRef, parsed)).toEqual([]);
  });

  it('findRenameWarnings_nameNotInRoster_returnsNotInRoster', () => {
    const { table, slotRef, parsed } = renamed(3, 'A', 0, '新人');
    expect(findRenameWarnings(table, sampleRoster(), slotRef, parsed)).toEqual(['NOT_IN_ROSTER']);
  });

  it('findRenameWarnings_nameAlreadyPlayingInSameRound_returnsDuplicateInRound', () => {
    // ラウンド1コートA の位置0（山田）を田中に変更。田中はラウンド1コートBにもいる。
    const { table, slotRef, parsed } = renamed(1, 'A', 0, '田中');
    expect(findRenameWarnings(table, sampleRoster(), slotRef, parsed)).toEqual(['DUPLICATE_IN_ROUND']);
  });

  it('findRenameWarnings_sameNameInTwoSlotsOfSameMatch_returnsDuplicateInRound', () => {
    // ラウンド1コートA の位置1（佐藤）を山田に変更。同じ試合内の2枠が山田になる。
    const { table, slotRef, parsed } = renamed(1, 'A', 1, '山田');
    expect(findRenameWarnings(table, sampleRoster(), slotRef, parsed)).toEqual(['DUPLICATE_IN_ROUND']);
  });

  it('findRenameWarnings_notInRosterAndDuplicated_returnsBothInOrder', () => {
    const { table, slotRef, parsed } = renamed(1, 'A', 0, '新人');
    const twice = table.renameSlot(ref(1, 'B', 0), parsed);
    expect(findRenameWarnings(twice, sampleRoster(), slotRef, parsed)).toEqual(['NOT_IN_ROSTER', 'DUPLICATE_IN_ROUND']);
  });

  it('findRenameWarnings_sameNameInDifferentRound_isNotDuplicate', () => {
    // 小林は試合表のどのラウンドにも登場しないため、ラウンド2に入れても他のラウンドとは重複にならない。
    const { table, slotRef, parsed } = renamed(2, 'A', 0, '小林');
    expect(findRenameWarnings(table, sampleRoster(), slotRef, parsed)).toEqual([]);
  });

  it('findRenameWarnings_emptyRoster_skipsRosterCheck', () => {
    const { table, slotRef, parsed } = renamed(3, 'A', 0, '新人');
    expect(findRenameWarnings(table, Roster.EMPTY, slotRef, parsed)).toEqual([]);
  });

  it('findRenameWarnings_absentPlayerAtThatRound_returnsAbsentPlayer', () => {
    const { table, slotRef, parsed } = renamed(3, 'A', 0, '小林');
    const roster = buildRoster(['山田', '佐藤', '鈴木', '高橋', '田中', '伊藤', '渡辺', '中村', '小林'], [['小林', 3]]);
    expect(findRenameWarnings(table, roster, slotRef, parsed)).toEqual(['ABSENT_PLAYER']);
  });

  it.each([
    [2, 3, ['ABSENT_PLAYER']],
    [3, 3, ['ABSENT_PLAYER']],
    [3, 2, []],
  ])('findRenameWarnings_absentFromRound%dAndRenameAtRound%d_returnsExpected', (fromRound, renameRound, expected) => {
    const { table, slotRef, parsed } = renamed(renameRound, 'A', 0, '小林');
    const roster = buildRoster(['山田', '佐藤', '鈴木', '高橋', '田中', '伊藤', '渡辺', '中村', '小林'], [['小林', fromRound]]);
    expect(findRenameWarnings(table, roster, slotRef, parsed)).toEqual(expected);
  });

  it('findRenameWarnings_absentAndDuplicatedInSameRound_returnsAbsentThenDuplicate', () => {
    const { table, slotRef, parsed } = renamed(1, 'A', 0, '田中');
    const roster = buildRoster(['山田', '佐藤', '鈴木', '高橋', '田中', '伊藤', '渡辺', '中村'], [['田中', 1]]);
    expect(findRenameWarnings(table, roster, slotRef, parsed)).toEqual(['ABSENT_PLAYER', 'DUPLICATE_IN_ROUND']);
  });

  it('findRenameWarnings_notInRosterNameWithAbsentRecordsOfOthers_returnsOnlyNotInRoster', () => {
    const { table, slotRef, parsed } = renamed(3, 'A', 0, '新人');
    const roster = buildRoster(['山田', '佐藤', '鈴木', '高橋', '田中', '伊藤', '渡辺', '中村'], [['田中', 1]]);
    expect(findRenameWarnings(table, roster, slotRef, parsed)).toEqual(['NOT_IN_ROSTER']);
  });
  it('findRenameWarnings_renamingToSameNameAsBefore_returnsNoWarnings', () => {
    const { table, slotRef, parsed } = renamed(3, 'A', 0, '山田');
    expect(findRenameWarnings(table, buildRoster(['山田', '佐藤', '鈴木', '高橋', '田中', '伊藤', '渡辺', '中村']), slotRef, parsed)).toEqual([]);
  });
});
