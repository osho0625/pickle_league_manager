import { afterEach, describe, expect, it } from 'vitest';
import { AdminOperationError } from '@/application/admin/admin-operation-error';
import { MatchTableEditService } from '@/application/admin/match-table-edit-service';
import { EventSnapshot } from '@/domain/event/event-snapshot';
import { RoundNumber } from '@/domain/schedule/round-number';
import { createServiceKit, disposeServiceKits, type ServiceKit } from '../../support/admin-service-kit';
import { buildEvent, buildRoster, buildSnapshot, name, ref, SAMPLE_ROSTER_NAMES } from '../../support/domain-builders';

/**
 * 枠の編集サービスの、サーバーの応答を要しない部分（入力検証・ドメイン検証・休憩者候補・RPCを出さない冪等操作）を実ブラウザで確かめる。
 * ゲートウェイは接続できないホストを向き、RPCに至る操作は実の通信失敗（Communication）になる。
 * 保存成功・警告・取り消しの登録は *.integration.test.ts（試験用Supabase）で確かめる。
 */
const NOW = new Date('2026-12-03T10:00:00.000Z');

/** 変更なしの編集結果（7項目。名前変更の4項目を含む）。 */
const NO_CHANGE_OUTCOME = {
  warnings: [],
  undoAvailable: false,
  openedSlotCount: 0,
  renamedSlotCount: 0,
  rosterAdded: false,
  rosterRemoved: false,
  absenceRecorded: false,
};

/** 標準の名簿に91名を足した、ちょうど100名の名簿。 */
function fullRoster(absent: readonly (readonly [string, number])[] = []) {
  const fillers = Array.from({ length: 100 - SAMPLE_ROSTER_NAMES.length }, (_unused, index) => `選手${index + 1}`);
  return buildRoster([...SAMPLE_ROSTER_NAMES, ...fillers], absent);
}

function newService(kit: ServiceKit): MatchTableEditService {
  return new MatchTableEditService(kit.gateway, kit.executor, kit.undo, kit.logger, () => NOW);
}

async function errorOf(run: Promise<unknown>): Promise<AdminOperationError> {
  try {
    await run;
  } catch (error) {
    expect(error).toBeInstanceOf(AdminOperationError);
    return error as AdminOperationError;
  }
  throw new Error('例外が送出されませんでした');
}

function syncErrorOf(run: () => unknown): AdminOperationError {
  try {
    run();
  } catch (error) {
    expect(error).toBeInstanceOf(AdminOperationError);
    return error as AdminOperationError;
  }
  throw new Error('例外が送出されませんでした');
}

function rpcWasAttempted(kit: ServiceKit): boolean {
  return kit.sink.includes('admin_') || kit.sink.includes('運営操作に失敗しました');
}

afterEach(async () => {
  await disposeServiceKits();
});

describe('MatchTableEditService.renameSlot', () => {
  it.each([
    ['empty', ''],
    ['spaces only', '   '],
    ['reserved word OPEN', 'open'],
    ['separator character', '山田・佐藤'],
    ['too long', 'あ'.repeat(21)],
  ])('renameSlot_invalidName_%s_throwsValidationWithoutRpc', async (_label, input) => {
    const kit = createServiceKit('test/edit-service');
    const error = await errorOf(newService(kit).renameSlot(buildSnapshot(), ref(1, 'A', 0), input));
    expect(error.kind).toBe('Validation');
    expect(error.issues?.[0]?.field).toBe('playerName');
    expect(rpcWasAttempted(kit)).toBe(false);
  });

  it('renameSlot_withoutMatchTable_throwsConflictNotFound', async () => {
    const kit = createServiceKit('test/edit-service');
    const error = await errorOf(newService(kit).renameSlot(buildSnapshot({ specs: null }), ref(1, 'A', 0), '山田'));
    expect(error).toMatchObject({ kind: 'Conflict', code: 'NOT_FOUND' });
  });

  it('renameSlot_nonexistentSlot_throwsConflictNotFoundWithoutRpc', async () => {
    const kit = createServiceKit('test/edit-service');
    const error = await errorOf(newService(kit).renameSlot(buildSnapshot(), ref(9, 'A', 0), '山田'));
    expect(error).toMatchObject({ kind: 'Conflict', code: 'NOT_FOUND' });
    expect(rpcWasAttempted(kit)).toBe(false);
  });

  it('renameSlot_validInput_reachesGatewayAndFailsWithCommunicationAndNoUndo', async () => {
    const kit = createServiceKit('test/edit-service');
    const error = await errorOf(newService(kit).renameSlot(buildSnapshot(), ref(3, 'A', 0), '小林'));
    expect(error.kind).toBe('Communication');
    expect(kit.undo.pending(NOW)).toBeNull();
  }, 30_000);

  it('renameSlot_whenLoggedOut_throwsNotLoggedIn', async () => {
    const kit = createServiceKit('test/edit-service', false);
    const error = await errorOf(newService(kit).renameSlot(buildSnapshot(), ref(3, 'A', 0), '小林'));
    expect(error.kind).toBe('NotLoggedIn');
  });
});

describe('MatchTableEditService.openSlot', () => {
  it('openSlot_alreadyOpenSlot_doesNothingWithoutRpcAndWithoutUndo', async () => {
    const kit = createServiceKit('test/edit-service');
    const outcome = await newService(kit).openSlot(buildSnapshot(), ref(2, 'B', 3));
    expect(outcome).toEqual(NO_CHANGE_OUTCOME);
    expect(rpcWasAttempted(kit)).toBe(false);
    expect(kit.undo.pending(NOW)).toBeNull();
  });

  it('openSlot_namedSlot_reachesGatewayAndFailsWithCommunicationAndRegistersNoUndo', async () => {
    const kit = createServiceKit('test/edit-service');
    const error = await errorOf(newService(kit).openSlot(buildSnapshot(), ref(1, 'A', 0)));
    expect(error.kind).toBe('Communication');
    expect(kit.undo.pending(NOW)).toBeNull();
  }, 30_000);

  it('openSlot_nonexistentSlot_throwsConflictNotFound', async () => {
    const kit = createServiceKit('test/edit-service');
    const error = await errorOf(newService(kit).openSlot(buildSnapshot(), ref(1, 'F', 0)));
    expect(error).toMatchObject({ kind: 'Conflict', code: 'NOT_FOUND' });
  });

  it('openSlot_withoutMatchTable_throwsConflictNotFound', async () => {
    const kit = createServiceKit('test/edit-service');
    const error = await errorOf(newService(kit).openSlot(buildSnapshot({ specs: null }), ref(1, 'A', 0)));
    expect(error).toMatchObject({ kind: 'Conflict', code: 'NOT_FOUND' });
  });
});

describe('MatchTableEditService.assignRestPlayer', () => {
  it('assignRestPlayer_slotNotOpen_throwsConflictSlotNotOpenWithoutRpc', async () => {
    const kit = createServiceKit('test/edit-service');
    const error = await errorOf(newService(kit).assignRestPlayer(buildSnapshot(), ref(1, 'A', 0), name('小林')));
    expect(error).toMatchObject({ kind: 'Conflict', code: 'SLOT_NOT_OPEN' });
    expect(rpcWasAttempted(kit)).toBe(false);
  });

  it('assignRestPlayer_playerPlayingInThatRound_throwsConflictNotRestPlayer', async () => {
    const kit = createServiceKit('test/edit-service');
    const error = await errorOf(newService(kit).assignRestPlayer(buildSnapshot(), ref(2, 'B', 3), name('山田')));
    expect(error).toMatchObject({ kind: 'Conflict', code: 'NOT_REST_PLAYER' });
  });

  it('assignRestPlayer_nonexistentSlot_throwsConflictNotFound', async () => {
    const kit = createServiceKit('test/edit-service');
    const error = await errorOf(newService(kit).assignRestPlayer(buildSnapshot(), ref(9, 'A', 0), name('小林')));
    expect(error).toMatchObject({ kind: 'Conflict', code: 'NOT_FOUND' });
  });

  it('assignRestPlayer_validRestPlayer_reachesGatewayAndFailsWithCommunication', async () => {
    const kit = createServiceKit('test/edit-service');
    const error = await errorOf(newService(kit).assignRestPlayer(buildSnapshot(), ref(2, 'B', 3), name('小林')));
    expect(error.kind).toBe('Communication');
  }, 30_000);

  it('assignRestPlayer_whenLoggedOut_throwsNotLoggedIn', async () => {
    const kit = createServiceKit('test/edit-service', false);
    const error = await errorOf(newService(kit).assignRestPlayer(buildSnapshot(), ref(2, 'B', 3), name('小林')));
    expect(error.kind).toBe('NotLoggedIn');
  });
});

describe('MatchTableEditService.restPlayersOf', () => {
  it('restPlayersOf_round2_returnsRosterMembersNotPlayingInRosterOrder', () => {
    const kit = createServiceKit('test/edit-service');
    const names = newService(kit).restPlayersOf(buildSnapshot(), RoundNumber.of(2)).map((player) => player.value);
    expect(names).toEqual(['中村', '小林']);
  });

  it('restPlayersOf_round1_returnsOnlyThePlayerNotInTheTable', () => {
    const kit = createServiceKit('test/edit-service');
    expect(newService(kit).restPlayersOf(buildSnapshot(), RoundNumber.of(1)).map((player) => player.value)).toEqual(['小林']);
  });

  it('restPlayersOf_everyoneIsPlaying_returnsEmptyArray', () => {
    const kit = createServiceKit('test/edit-service');
    const roster = buildRoster(['山田', '佐藤', '鈴木', '高橋', '田中', '伊藤', '渡辺', '中村']);
    expect(newService(kit).restPlayersOf(buildSnapshot({ roster }), RoundNumber.of(1))).toEqual([]);
  });

  it('restPlayersOf_withoutMatchTable_returnsWholeRoster', () => {
    const kit = createServiceKit('test/edit-service');
    expect(newService(kit).restPlayersOf(buildSnapshot({ specs: null }), RoundNumber.of(1))).toHaveLength(9);
  });

  it.each([
    [1, ['中村', '小林']],
    [2, ['佐藤', '高橋', '伊藤', '中村']],
    [3, ['鈴木', '高橋', '田中', '渡辺']],
  ])('restPlayersOf_absentFromRound2_round%d_excludesAbsentPlayerFromThatRound', (round, expected) => {
    const kit = createServiceKit('test/edit-service');
    const roster = buildRoster(['山田', '佐藤', '鈴木', '高橋', '田中', '伊藤', '渡辺', '中村', '小林'], [['小林', 2]]);
    const snapshot = buildSnapshot({ roster, specs: [[1, 'A', ['山田', '佐藤'], ['鈴木', '高橋']], [1, 'B', ['田中', '伊藤'], ['渡辺', 'OPEN']], [2, 'A', ['山田', '鈴木'], ['田中', '渡辺']], [3, 'A', ['山田', '伊藤'], ['佐藤', '中村']]] });
    expect(newService(kit).restPlayersOf(snapshot, RoundNumber.of(round)).map((player) => player.value)).toEqual(expected);
  });

  it('restPlayersOf_emptyRosterAndNoTable_returnsEmptyArray', () => {
    const kit = createServiceKit('test/edit-service');
    const empty = EventSnapshot.of(buildEvent(), null);
    expect(newService(kit).restPlayersOf(empty, RoundNumber.of(1))).toEqual([]);
  });
});

describe('MatchTableEditService.planRename', () => {
  it('planRename_sameNameAsBefore_returnsUnchanged', () => {
    const kit = createServiceKit('test/edit-service');
    expect(newService(kit).planRename(buildSnapshot(), ref(1, 'A', 0), '山田')).toEqual({ kind: 'unchanged' });
  });

  it('planRename_fullWidthSameName_returnsUnchangedAfterNormalization', () => {
    const kit = createServiceKit('test/edit-service');
    expect(newService(kit).planRename(buildSnapshot(), ref(1, 'A', 0), ' 山田 ')).toEqual({ kind: 'unchanged' });
  });

  it('planRename_nameAppearsInThreeSlots_returnsChooseWithCountsIncludingOrigin', () => {
    const kit = createServiceKit('test/edit-service');
    // 山田は R1A0・R2A0・R3A0。R2 からなら N=2、すべてなら M=3（起点を含む）。
    expect(newService(kit).planRename(buildSnapshot(), ref(2, 'A', 0), '小林')).toEqual({
      kind: 'choose',
      originalName: '山田',
      newName: '小林',
      fromRoundCount: 2,
      allCount: 3,
    });
  });

  it('planRename_originInLastRound_countsOnlyThatRoundForFromRound', () => {
    const kit = createServiceKit('test/edit-service');
    expect(newService(kit).planRename(buildSnapshot(), ref(3, 'A', 0), '小林')).toMatchObject({ kind: 'choose', fromRoundCount: 1, allCount: 3 });
  });

  it('planRename_nameAppearsOnlyOnce_returnsDirect', () => {
    const kit = createServiceKit('test/edit-service');
    const snapshot = buildSnapshot({ specs: [[1, 'A', ['山田', '佐藤'], ['鈴木', '高橋']]] });
    expect(newService(kit).planRename(snapshot, ref(1, 'A', 0), '小林')).toEqual({ kind: 'direct' });
  });

  it('planRename_originIsOpen_returnsDirect', () => {
    const kit = createServiceKit('test/edit-service');
    expect(newService(kit).planRename(buildSnapshot(), ref(2, 'B', 3), '小林')).toEqual({ kind: 'direct' });
  });

  it('planRename_invalidName_throwsValidationWithoutRpc', () => {
    const kit = createServiceKit('test/edit-service');
    expect(syncErrorOf(() => newService(kit).planRename(buildSnapshot(), ref(1, 'A', 0), 'open')).kind).toBe('Validation');
    expect(rpcWasAttempted(kit)).toBe(false);
  });

  it('planRename_withoutMatchTable_throwsConflictNotFound', () => {
    const kit = createServiceKit('test/edit-service');
    expect(syncErrorOf(() => newService(kit).planRename(buildSnapshot({ specs: null }), ref(1, 'A', 0), '小林'))).toMatchObject({
      kind: 'Conflict',
      code: 'NOT_FOUND',
    });
  });

  it('planRename_nonexistentSlot_throwsConflictNotFound', () => {
    const kit = createServiceKit('test/edit-service');
    expect(syncErrorOf(() => newService(kit).planRename(buildSnapshot(), ref(9, 'A', 0), '小林'))).toMatchObject({
      kind: 'Conflict',
      code: 'NOT_FOUND',
    });
  });
});

describe('MatchTableEditService.renameSlot（範囲指定）', () => {
  it.each([['SLOT'], ['FROM_ROUND'], ['ALL']] as const)('renameSlot_sameNameWithScope%s_returnsNoChangeWithoutRpcAndUndo', async (scope) => {
    const kit = createServiceKit('test/edit-service');
    const outcome = await newService(kit).renameSlot(buildSnapshot(), ref(2, 'A', 0), '山田', scope);
    expect(outcome).toEqual(NO_CHANGE_OUTCOME);
    expect(rpcWasAttempted(kit)).toBe(false);
    expect(kit.undo.pending(NOW)).toBeNull();
  });

  it('renameSlot_fromRoundToNameAlreadyInThoseRounds_throwsConflictWithRoundsWithoutRpc', async () => {
    const kit = createServiceKit('test/edit-service');
    // R2 以降の山田（R2A0・R3A0）を田中へ。田中は R2A2・R3B1 にいる。
    const error = await errorOf(newService(kit).renameSlot(buildSnapshot(), ref(2, 'A', 0), '田中', 'FROM_ROUND'));
    expect(error).toMatchObject({ kind: 'Conflict', code: 'NAME_ALREADY_IN_ROUND', conflict: { name: '田中', rounds: [2, 3] } });
    expect(rpcWasAttempted(kit)).toBe(false);
  });

  it('renameSlot_allToNameInOneRound_reportsOnlyThatRound', async () => {
    const kit = createServiceKit('test/edit-service');
    // すべての中村（R1B3・R3A3）を小林でなく渡辺へ。渡辺は R1B2・R3B3 にいる。
    const error = await errorOf(newService(kit).renameSlot(buildSnapshot(), ref(1, 'B', 3), '渡辺', 'ALL'));
    expect(error).toMatchObject({ code: 'NAME_ALREADY_IN_ROUND', conflict: { name: '渡辺', rounds: [1, 3] } });
  });

  it('renameSlot_fromRoundToAbsentName_throwsConflictAbsentWithRoundsWithoutRpc', async () => {
    const kit = createServiceKit('test/edit-service');
    const roster = buildRoster(SAMPLE_ROSTER_NAMES, [['小林', 3]]);
    const error = await errorOf(newService(kit).renameSlot(buildSnapshot({ roster }), ref(2, 'A', 0), '小林', 'FROM_ROUND'));
    expect(error).toMatchObject({ kind: 'Conflict', code: 'NAME_ABSENT_IN_ROUND', conflict: { name: '小林', rounds: [3] } });
    expect(rpcWasAttempted(kit)).toBe(false);
  });

  it('renameSlot_slotToNewNameWhenRosterIsFull_throwsConflictRosterFullWithoutConflictDetail', async () => {
    const kit = createServiceKit('test/edit-service');
    const error = await errorOf(newService(kit).renameSlot(buildSnapshot({ roster: fullRoster() }), ref(1, 'A', 0), '新人', 'SLOT'));
    expect(error).toMatchObject({ kind: 'Conflict', code: 'ROSTER_FULL' });
    expect(error.conflict).toBeUndefined();
    expect(rpcWasAttempted(kit)).toBe(false);
  });

  it('renameSlot_allWhenRosterIsFullButOldNameLeaves_reachesGatewayAndFailsWithCommunication', async () => {
    const kit = createServiceKit('test/edit-service');
    const error = await errorOf(newService(kit).renameSlot(buildSnapshot({ roster: fullRoster() }), ref(1, 'A', 0), '新人', 'ALL'));
    expect(error.kind).toBe('Communication');
    expect(kit.undo.pending(NOW)).toBeNull();
  }, 30_000);

  it('renameSlot_slotToNameAlreadyInSameRound_isNotRejectedAndReachesGateway', async () => {
    const kit = createServiceKit('test/edit-service');
    const error = await errorOf(newService(kit).renameSlot(buildSnapshot(), ref(1, 'A', 0), '田中', 'SLOT'));
    expect(error.kind).toBe('Communication');
  }, 30_000);

  it.each([['FROM_ROUND'], ['ALL']] as const)('renameSlot_validScope%s_reachesGatewayAndFailsWithCommunicationAndNoUndo', async (scope) => {
    const kit = createServiceKit('test/edit-service');
    const error = await errorOf(newService(kit).renameSlot(buildSnapshot(), ref(2, 'A', 0), '小林', scope));
    expect(error.kind).toBe('Communication');
    expect(kit.undo.pending(NOW)).toBeNull();
  }, 30_000);

  it('renameSlot_fromRoundOnOpenOrigin_isTreatedAsSlotAndNotRejected', async () => {
    const kit = createServiceKit('test/edit-service');
    // 起点が OPEN なら範囲は「この枠だけ」になり、同じラウンドの重複（山田は R2A0）で拒否しない。
    const error = await errorOf(newService(kit).renameSlot(buildSnapshot(), ref(2, 'B', 3), '山田', 'FROM_ROUND'));
    expect(error.kind).toBe('Communication');
  }, 30_000);
});
