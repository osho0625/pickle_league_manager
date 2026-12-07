import { describe, expect, it } from 'vitest';
import { compareSummaries, isSummary, summarizeSnapshot } from '../../scripts/lib/prod-snapshot.mjs';
const SNAPSHOT = {
  event: { id: 'e1', name: 'テスト', round_count: 2, court_count: 2, current_round: 1, revision: 9 },
  roster: { members: ['a', 'b', 'c'] },
  matches: [
    { round: 1, court: 'A', slots: ['a', 'b', 'c', null] },
    { round: 2, court: 'A', slots: ['a', 'c', 'b', 'a'] },
  ],
};
describe('summarizeSnapshot', () => {
  it('旧・新スキーマ共通の項目だけを要約する（revision など移行で変わる項目は含めない）', () => {
    const summary = summarizeSnapshot(SNAPSHOT);
    expect(summary).toMatchObject({ eventId: 'e1', eventName: 'テスト', roundCount: 2, courtCount: 2, currentRound: 1, rosterCount: 3 });
    expect(summary.matches).toHaveLength(2);
    expect(JSON.stringify(summary)).not.toContain('revision');
    expect(isSummary(summary)).toBe(true);
  });
  it('形が違えば TypeError', () => {
    expect(() => summarizeSnapshot(null)).toThrow(TypeError);
    expect(() => summarizeSnapshot({ ...SNAPSHOT, event: null })).toThrow(TypeError);
    expect(() => summarizeSnapshot({ ...SNAPSHOT, matches: 'x' })).toThrow(TypeError);
  });
  it('isSummary は形の違う値を拒否する', () => {
    expect(isSummary(null)).toBe(false);
    expect(isSummary({ eventId: 'e' })).toBe(false);
  });
});
describe('compareSummaries', () => {
  const before = summarizeSnapshot(SNAPSHOT);
  it('同じなら空、違う項目の名前だけを返す（値は返さない）', () => {
    expect(compareSummaries(before, summarizeSnapshot(SNAPSHOT))).toEqual([]);
    const changed = summarizeSnapshot({ ...SNAPSHOT, event: { ...SNAPSHOT.event, current_round: 2 }, matches: [{ round: 1, court: 'A', slots: ['x', 'b', 'c', null] }] });
    expect(compareSummaries(before, changed)).toEqual(['currentRound', 'matches']);
  });
});