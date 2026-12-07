import { describe, expect, it } from 'vitest';
import { ReservedTeamIds } from '@/domain/team/reserved-team-ids';

describe('ReservedTeamIds', () => {
  it('LIST_hasThirtyFourUniqueLowercaseWords', () => {
    expect(ReservedTeamIds.LIST).toHaveLength(34);
    expect(new Set(ReservedTeamIds.LIST).size).toBe(34);
    for (const word of ReservedTeamIds.LIST) {
      expect(word).toMatch(/^[a-z]+$/);
    }
  });

  it.each([...ReservedTeamIds.LIST])('isReserved_withReservedWord_returnsTrue(%s)', (word) => {
    expect(ReservedTeamIds.isReserved(word)).toBe(true);
  });

  it('isReserved_withWordContainingReserved_returnsFalse', () => {
    expect(ReservedTeamIds.isReserved('kpc-admin')).toBe(false);
    expect(ReservedTeamIds.isReserved('admin2')).toBe(false);
  });

  it('isReserved_withDifferentCase_returnsFalse', () => {
    expect(ReservedTeamIds.isReserved('Admin')).toBe(false);
  });

  it('isReserved_withEmptyString_returnsFalse', () => {
    expect(ReservedTeamIds.isReserved('')).toBe(false);
  });
});
