import { describe, expect, it } from 'vitest';
import {
  CourtInUseError,
  DomainError,
  DomainValidationError,
  NotRestPlayerError,
  RoundOutOfRangeError,
  SlotNotFoundError,
  SlotNotOpenError,
} from '@/domain/errors/domain-errors';
import { SlotPosition } from '@/domain/match-table/slot-position';
import { SlotRef } from '@/domain/match-table/slot-ref';
import { PlayerName } from '@/domain/names/player-name';
import { CourtId } from '@/domain/schedule/court-id';
import { RoundNumber } from '@/domain/schedule/round-number';

const REF = SlotRef.of(RoundNumber.of(3), CourtId.of('B'), SlotPosition.PAIR2_FIRST);

describe('DomainError', () => {
  it('constructor_withCodeAndMessage_setsCodeMessageAndName', () => {
    const error = new DomainError('SOME_CODE', 'メッセージ');
    expect(error).toBeInstanceOf(Error);
    expect(error.code).toBe('SOME_CODE');
    expect(error.message).toBe('メッセージ');
    expect(error.name).toBe('DomainError');
  });

  it('constructor_withCauseOption_keepsCause', () => {
    const cause = new Error('原因');
    expect(new DomainError('C', 'm', { cause }).cause).toBe(cause);
  });
});

describe('DomainValidationError', () => {
  it('constructor_withIssues_keepsIssuesAndCode', () => {
    const issues = [
      { field: 'playerName', code: 'TOO_LONG', params: { max: 20 } },
      { field: 'courtCount', code: 'OUT_OF_RANGE' },
    ] as const;
    const error = new DomainValidationError(issues);
    expect(error).toBeInstanceOf(DomainError);
    expect(error.code).toBe('VALIDATION');
    expect(error.issues).toEqual(issues);
    expect(error.name).toBe('DomainValidationError');
    expect(error.message).toContain('playerName:TOO_LONG');
    expect(error.message).toContain('courtCount:OUT_OF_RANGE');
  });
});

describe('SlotNotFoundError', () => {
  it('constructor_withRef_keepsRefAndDescribesPosition', () => {
    const error = new SlotNotFoundError(REF);
    expect(error).toBeInstanceOf(DomainError);
    expect(error.code).toBe('SLOT_NOT_FOUND');
    expect(error.ref).toBe(REF);
    expect(error.message).toContain('ラウンド3');
    expect(error.message).toContain('コートB');
  });
});

describe('SlotNotOpenError', () => {
  it('constructor_withRef_keepsRef', () => {
    const error = new SlotNotOpenError(REF);
    expect(error).toBeInstanceOf(DomainError);
    expect(error.code).toBe('SLOT_NOT_OPEN');
    expect(error.ref).toBe(REF);
  });
});

describe('NotRestPlayerError', () => {
  it('constructor_withRefAndName_keepsBothAndNamesPlayerInMessage', () => {
    const player = PlayerName.of('山田');
    const error = new NotRestPlayerError(REF, player);
    expect(error).toBeInstanceOf(DomainError);
    expect(error.code).toBe('NOT_REST_PLAYER');
    expect(error.ref).toBe(REF);
    expect(error.playerName).toBe(player);
    expect(error.name).toBe('NotRestPlayerError');
    expect(error.message).toContain('山田');
  });
});

describe('CourtInUseError', () => {
  it('constructor_withHighestUsedCourt_keepsCourtAndNamesItInMessage', () => {
    const court = CourtId.of('D');
    const error = new CourtInUseError(court);
    expect(error).toBeInstanceOf(DomainError);
    expect(error.code).toBe('COURT_IN_USE');
    expect(error.highestUsedCourt).toBe(court);
    expect(error.message).toContain('コートD');
  });
});

describe('RoundOutOfRangeError', () => {
  it('constructor_withTargetAndRoundCount_keepsBoth', () => {
    const error = new RoundOutOfRangeError(15, 14);
    expect(error).toBeInstanceOf(DomainError);
    expect(error.code).toBe('ROUND_OUT_OF_RANGE');
    expect(error.target).toBe(15);
    expect(error.roundCount).toBe(14);
    expect(error.message).toContain('15');
    expect(error.message).toContain('14');
  });

  it('constructor_withNullRoundCount_omitsUpperBoundFromMessage', () => {
    const error = new RoundOutOfRangeError(-1, null);
    expect(error.roundCount).toBeNull();
    expect(error.message).not.toContain('最終ラウンド');
  });
});
