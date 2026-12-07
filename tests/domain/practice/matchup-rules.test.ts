import { describe, expect, it } from 'vitest';
import { MATCHUP_KINDS } from '@/domain/practice/matchup-kind';
import { MatchupRules } from '@/domain/practice/matchup-rules';

describe('MatchupRules.allAllowed / isAllowed', () => {
  it('allAllowed_allowsEverySixKinds', () => {
    const rules = MatchupRules.allAllowed();
    expect(MATCHUP_KINDS.map((kind) => rules.isAllowed(kind))).toEqual([true, true, true, true, true, true]);
  });
});

describe('MatchupRules.with', () => {
  it('with_false_disallowsOnlyThatKindAndKeepsOriginal', () => {
    const original = MatchupRules.allAllowed();
    const next = original.with('MM_FF', false);
    expect(next).not.toBe(original);
    expect(next.isAllowed('MM_FF')).toBe(false);
    expect(next.isAllowed('MM_MM')).toBe(true);
    expect(original.isAllowed('MM_FF')).toBe(true);
  });

  it('with_trueAfterFalse_allowsAgain', () => {
    expect(MatchupRules.allAllowed().with('FF_MX', false).with('FF_MX', true).isAllowed('FF_MX')).toBe(true);
  });
});

describe('MatchupRules.restore / toRecord', () => {
  it('toRecord_thenRestore_roundTrips', () => {
    const rules = MatchupRules.allAllowed().with('MX_MX', false).with('MM_MX', false);
    const restored = MatchupRules.restore(rules.toRecord());
    expect(restored.toRecord()).toEqual(rules.toRecord());
    expect(restored.isAllowed('MX_MX')).toBe(false);
    expect(restored.isAllowed('FF_FF')).toBe(true);
  });

  it('toRecord_hasAllSixKeys', () => {
    expect(Object.keys(MatchupRules.allAllowed().toRecord()).sort()).toEqual([...MATCHUP_KINDS].sort());
  });

  it('toRecord_returnsCopyThatDoesNotAffectRules', () => {
    const rules = MatchupRules.allAllowed();
    const record = rules.toRecord() as Record<string, boolean>;
    record['MM_MM'] = false;
    expect(rules.isAllowed('MM_MM')).toBe(true);
  });

  it('restore_doesNotKeepReferenceToInput', () => {
    const input = MatchupRules.allAllowed().toRecord() as Record<string, boolean>;
    const rules = MatchupRules.restore(input as ReturnType<MatchupRules['toRecord']>);
    input['FF_FF'] = false;
    expect(rules.isAllowed('FF_FF')).toBe(true);
  });
});