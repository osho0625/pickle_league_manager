import { describe, expect, it } from 'vitest';
import { SlotNotFoundError } from '@/domain/errors/domain-errors';
import { Roster } from '@/domain/event/roster';
import { RenamePlan, type RenameRejection, type RenameScope } from '@/domain/match-table/rename-plan';
import type { SlotRef } from '@/domain/match-table/slot-ref';
import { SAMPLE_ROSTER_NAMES, buildMatchTable, buildRoster, name, ref, type AbsentSpec } from '../../support/domain-builders';

/**
 * 共通ケース表（C1〜C18）。supabase/tests/database/08_rpc_rename_member.test.sql と同じケース番号・同じ期待値で検証する
 * （RenamePlan と RPC の規則の乖離を防ぐ）。試合表は SAMPLE_SPECS:
 *   R1A 山田,佐藤|鈴木,高橋  R1B 田中,伊藤|渡辺,中村  R2A 山田,鈴木|田中,渡辺  R2B 佐藤,高橋|伊藤,OPEN
 *   R3A 山田,伊藤|佐藤,中村  R3B 鈴木,田中|高橋,渡辺。名簿は 山田,佐藤,鈴木,高橋,田中,伊藤,渡辺,中村,小林。
 */
const table = buildMatchTable();

const refOf = (label: string): SlotRef => ref(Number(label[0]), label[1] ?? 'A', Number(label[2]));
const labelOf = (slot: SlotRef): string => `${slot.round.value}${slot.court.letter}${slot.position.index}`;
const labels = (slots: readonly SlotRef[]): string[] => slots.map(labelOf);
const filler = (count: number): string[] => Array.from({ length: count }, (_, i) => `補欠${i + 1}`);
const rosterOf = (extra = 0, absent: readonly AbsentSpec[] = []): Roster => buildRoster([...SAMPLE_ROSTER_NAMES, ...filler(extra)], absent);

interface Expected {
  readonly slots: readonly string[];
  readonly adds?: boolean;
  readonly removes?: boolean;
  readonly records?: boolean;
  readonly absentFromRound?: number | null;
  readonly rejection?: { kind: 'NAME_ALREADY_IN_ROUND' | 'NAME_ABSENT_IN_ROUND'; rounds: readonly number[] } | { kind: 'ROSTER_FULL' } | null;
  readonly scope?: RenameScope;
}

interface Case {
  readonly id: string;
  readonly title: string;
  readonly origin: string;
  readonly newName: string;
  readonly scope: RenameScope;
  readonly roster: Roster;
  readonly expected: Expected;
}

const CASES: readonly Case[] = [
  { id: 'C1', title: 'SLOT・新しい名前が名簿にある → 名簿に追加しない', origin: '2A0', newName: '小林', scope: 'SLOT', roster: rosterOf(), expected: { slots: ['2A0'] } },
  { id: 'C1b', title: 'SLOT・新しい名前が対象のラウンドで欠席でも拒否しない', origin: '2A0', newName: '小林', scope: 'SLOT', roster: rosterOf(0, [['小林', 2]]), expected: { slots: ['2A0'] } },
  { id: 'C2', title: 'SLOT・新しい名前が名簿に無い → 名簿に追加する', origin: '1A0', newName: '新人', scope: 'SLOT', roster: rosterOf(), expected: { slots: ['1A0'], adds: true } },
  {
    id: 'C3',
    title: 'FROM_ROUND → 起点以降の枠・欠席の記録・名簿への追加',
    origin: '2A0',
    newName: '新人',
    scope: 'FROM_ROUND',
    roster: rosterOf(),
    expected: { slots: ['2A0', '3A0'], adds: true, records: true, absentFromRound: 2 },
  },
  {
    id: 'C4',
    title: 'ALL → すべての枠・旧名を名簿から外す・新しい名前を追加',
    origin: '1A0',
    newName: '新人',
    scope: 'ALL',
    roster: rosterOf(),
    expected: { slots: ['1A0', '2A0', '3A0'], adds: true, removes: true },
  },
  { id: 'C4b', title: 'ALL・起点が別の名前（伊藤）', origin: '1B1', newName: '新人', scope: 'ALL', roster: rosterOf(), expected: { slots: ['1B1', '2B2', '3A1'], adds: true, removes: true } },
  {
    id: 'C5',
    title: 'FROM_ROUND・新しい名前が対象のラウンドの別の枠にいる（R1〜R3）',
    origin: '1A0',
    newName: '田中',
    scope: 'FROM_ROUND',
    roster: rosterOf(),
    expected: { slots: ['1A0', '2A0', '3A0'], rejection: { kind: 'NAME_ALREADY_IN_ROUND', rounds: [1, 2, 3] } },
  },
  {
    id: 'C6',
    title: 'FROM_ROUND・起点が R2 なら対象のラウンドは R2・R3',
    origin: '2A0',
    newName: '田中',
    scope: 'FROM_ROUND',
    roster: rosterOf(),
    expected: { slots: ['2A0', '3A0'], rejection: { kind: 'NAME_ALREADY_IN_ROUND', rounds: [2, 3] } },
  },
  {
    id: 'C7',
    title: 'ALL・新しい名前が R1・R3 の別の枠にいる（R2 にはいない）',
    origin: '1A0',
    newName: '中村',
    scope: 'ALL',
    roster: rosterOf(),
    expected: { slots: ['1A0', '2A0', '3A0'], rejection: { kind: 'NAME_ALREADY_IN_ROUND', rounds: [1, 3] } },
  },
  {
    id: 'C8',
    title: 'FROM_ROUND・欠席の開始が R3 → R3 だけが欠席',
    origin: '2A0',
    newName: '小林',
    scope: 'FROM_ROUND',
    roster: rosterOf(0, [['小林', 3]]),
    expected: { slots: ['2A0', '3A0'], rejection: { kind: 'NAME_ABSENT_IN_ROUND', rounds: [3] } },
  },
  {
    id: 'C9',
    title: 'FROM_ROUND・欠席の開始がちょうど起点のラウンド → R2・R3',
    origin: '2A0',
    newName: '小林',
    scope: 'FROM_ROUND',
    roster: rosterOf(0, [['小林', 2]]),
    expected: { slots: ['2A0', '3A0'], rejection: { kind: 'NAME_ABSENT_IN_ROUND', rounds: [2, 3] } },
  },
  {
    id: 'C10',
    title: 'FROM_ROUND・欠席の開始が対象のラウンドより後（R4）→ 拒否しない',
    origin: '2A0',
    newName: '小林',
    scope: 'FROM_ROUND',
    roster: rosterOf(0, [['小林', 4]]),
    expected: { slots: ['2A0', '3A0'], records: true, absentFromRound: 2 },
  },
  { id: 'C11', title: 'SLOT・同じラウンドに同名がいても拒否しない（警告のみ）', origin: '1A0', newName: '田中', scope: 'SLOT', roster: rosterOf(), expected: { slots: ['1A0'] } },
  {
    id: 'C12',
    title: '名簿100名・新しい名前が名簿に無い → SLOT でも ROSTER_FULL',
    origin: '1A0',
    newName: '新人',
    scope: 'SLOT',
    roster: rosterOf(91),
    expected: { slots: ['1A0'], adds: true, rejection: { kind: 'ROSTER_FULL' } },
  },
  { id: 'C12b', title: '名簿100名でも新しい名前が名簿にあれば拒否しない', origin: '1A0', newName: '小林', scope: 'SLOT', roster: rosterOf(91), expected: { slots: ['1A0'] } },
  {
    id: 'C13',
    title: '名簿100名・ALL で旧名を外して新しい名前を加える → 100名に収まり成功',
    origin: '1A0',
    newName: '新人',
    scope: 'ALL',
    roster: rosterOf(91),
    expected: { slots: ['1A0', '2A0', '3A0'], adds: true, removes: true },
  },
  { id: 'C14', title: '名簿99名 → 追加できる', origin: '1A0', newName: '新人', scope: 'SLOT', roster: rosterOf(90), expected: { slots: ['1A0'], adds: true } },
  {
    id: 'C15',
    title: '名簿が空 → 追加・除外・欠席の記録をしない',
    origin: '2A0',
    newName: '新人',
    scope: 'FROM_ROUND',
    roster: Roster.EMPTY,
    expected: { slots: ['2A0', '3A0'] },
  },
  { id: 'C16', title: '起点が OPEN → 有効な範囲は SLOT', origin: '2B3', newName: '小林', scope: 'ALL', roster: rosterOf(), expected: { slots: ['2B3'], scope: 'SLOT' } },
  {
    id: 'C18',
    title: 'FROM_ROUND・同じ試合内の別の枠にいても拒否する（R2 の 鈴木）',
    origin: '2A0',
    newName: '鈴木',
    scope: 'FROM_ROUND',
    roster: rosterOf(),
    expected: { slots: ['2A0', '3A0'], rejection: { kind: 'NAME_ALREADY_IN_ROUND', rounds: [2, 3] } },
  },
];

function rejectionOf(plan: RenamePlan): Expected['rejection'] {
  const rejection: RenameRejection | null = plan.rejection;
  if (rejection === null) {
    return null;
  }
  return rejection.kind === 'ROSTER_FULL' ? { kind: 'ROSTER_FULL' } : { kind: rejection.kind, rounds: rejection.rounds.map((round) => round.value) };
}

describe('RenamePlan.of: 共通ケース表（pgTAP 08 と同じ番号・同じ期待値）', () => {
  it.each(CASES)('$id: $title', ({ origin, newName, scope, roster, expected }) => {
    const plan = RenamePlan.of(table, roster, refOf(origin), name(newName), scope);
    expect(labels(plan.slots)).toEqual(expected.slots);
    expect(rejectionOf(plan)).toEqual(expected.rejection ?? null);
    if (expected.rejection === undefined || expected.rejection === null) {
      // 拒否のときは保存しないため、名簿・欠席の計画は参考値（RPC は何も書かない）。保存できるときだけ検証する。
      expect(plan.rosterAdds).toBe(expected.adds ?? false);
      expect(plan.rosterRemovesOriginal).toBe(expected.removes ?? false);
      expect(plan.recordsAbsence).toBe(expected.records ?? false);
      expect(plan.absentFromRound?.value ?? null).toBe(expected.absentFromRound ?? null);
    }
    expect(plan.scope).toBe(expected.scope ?? scope);
    expect(plan.isNoChange()).toBe(false);
  });
});

describe('RenamePlan.of: 変更なし（C17）', () => {
  it.each<RenameScope>(['SLOT', 'FROM_ROUND', 'ALL'])('C17: 新しい名前＝旧名・%s → 変更なし・枠なし・名簿に触れない', (scope) => {
    const plan = RenamePlan.of(table, rosterOf(), refOf('1A0'), name('山田'), scope);
    expect(plan.isNoChange()).toBe(true);
    expect(plan.slots).toEqual([]);
    expect(plan.originalName?.value).toBe('山田');
    expect([plan.rosterAdds, plan.rosterRemovesOriginal, plan.recordsAbsence, plan.absentFromRound, plan.rejection]).toEqual([false, false, false, null, null]);
  });

  it('of_noChangeEvenWhenNewNameWouldBeRejected_isStillNoChange', () => {
    // 名簿が100名でも、変更なしは拒否にならない。
    expect(RenamePlan.of(table, rosterOf(91), refOf('1A0'), name('山田'), 'ALL').rejection).toBeNull();
  });
});

describe('RenamePlan.of: 元の名前・枠の並び・拒否の優先順位', () => {
  it('of_withNamedOrigin_keepsOriginalName', () => {
    expect(RenamePlan.of(table, rosterOf(), refOf('2A0'), name('新人'), 'SLOT').originalName?.value).toBe('山田');
  });

  it('of_withOpenOrigin_hasNullOriginalNameAndNoRosterRemovalOrAbsence', () => {
    const plan = RenamePlan.of(table, rosterOf(), refOf('2B3'), name('新人'), 'FROM_ROUND');
    expect(plan.originalName).toBeNull();
    expect([plan.rosterRemovesOriginal, plan.recordsAbsence]).toEqual([false, false]);
    expect(plan.rosterAdds).toBe(true);
  });

  it('of_whenNameAlreadyInRoundAndAbsent_reportsAlreadyInRoundFirst', () => {
    const plan = RenamePlan.of(table, rosterOf(0, [['田中', 1]]), refOf('2A0'), name('田中'), 'FROM_ROUND');
    expect(plan.rejection?.kind).toBe('NAME_ALREADY_IN_ROUND');
  });

  it('of_whenCollisionAndRosterFull_reportsCollisionFirst', () => {
    // 名簿100名・新しい名前が名簿に無い・同じラウンドに新しい名前の枠がある（別の枠に追加）。
    const crowded = buildMatchTable([[1, 'A', ['山田', '新人'], ['鈴木', '高橋']], [2, 'A', ['山田', '佐藤'], ['鈴木', '高橋']]]);
    const plan = RenamePlan.of(crowded, rosterOf(91), refOf('1A0'), name('新人'), 'FROM_ROUND');
    expect(plan.rejection?.kind).toBe('NAME_ALREADY_IN_ROUND');
  });

  it('of_withSameNameTwiceInOneMatch_includesBothPositionsInAscendingOrder', () => {
    const doubled = buildMatchTable([[1, 'A', ['山田', '佐藤'], ['山田', '高橋']]]);
    const plan = RenamePlan.of(doubled, rosterOf(), refOf('1A0'), name('新人'), 'ALL');
    expect(labels(plan.slots)).toEqual(['1A0', '1A2']);
  });

  it('of_withMissingOrigin_throwsSlotNotFound', () => {
    expect(() => RenamePlan.of(table, rosterOf(), ref(9, 'A', 0), name('新人'), 'SLOT')).toThrow(SlotNotFoundError);
  });

  it('of_whenRosterFullBoundary_100AfterChangeIsAllowedAnd101IsRejected', () => {
    // 100名ちょうどになるのは許可（C14 の99名）、101名になるのは拒否（C12）。除外ありは C13。
    expect(RenamePlan.of(table, rosterOf(90), refOf('1A0'), name('新人'), 'SLOT').rejection).toBeNull();
    expect(RenamePlan.of(table, rosterOf(91), refOf('1A0'), name('新人'), 'SLOT').rejection).toEqual({ kind: 'ROSTER_FULL' });
  });
});

describe('RenamePlan.countsOf', () => {
  it.each([
    ['1A0', { fromRoundCount: 3, allCount: 3 }],
    ['2A0', { fromRoundCount: 2, allCount: 3 }],
    ['3A0', { fromRoundCount: 1, allCount: 3 }],
    ['1B1', { fromRoundCount: 3, allCount: 3 }],
  ])('countsOf_origin%s_returnsCountsIncludingOrigin', (origin, counts) => {
    expect(RenamePlan.countsOf(table, refOf(origin))).toEqual(counts);
  });

  it('countsOf_withNameOnlyOnce_returnsOneAndOne', () => {
    const single = buildMatchTable([[1, 'A', ['山田', '佐藤'], ['鈴木', '高橋']], [2, 'A', ['田中', '佐藤'], ['鈴木', '高橋']]]);
    expect(RenamePlan.countsOf(single, refOf('1A0'))).toEqual({ fromRoundCount: 1, allCount: 1 });
  });

  it('countsOf_withOtherNamesAround_countsOnlyTheOriginalName', () => {
    // 2A1 の鈴木は R2・R3 の2枠（起点を含む）、全体で3枠。別の名前（山田）の枠は数えない。
    expect(RenamePlan.countsOf(table, refOf('2A1'))).toEqual({ fromRoundCount: 2, allCount: 3 });
  });

  it('countsOf_withOpenOrigin_returnsNull', () => {
    expect(RenamePlan.countsOf(table, refOf('2B3'))).toBeNull();
  });

  it('countsOf_withMissingOrigin_throwsSlotNotFound', () => {
    expect(() => RenamePlan.countsOf(table, ref(9, 'A', 0))).toThrow(SlotNotFoundError);
  });
});
