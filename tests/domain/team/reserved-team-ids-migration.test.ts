import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ReservedTeamIds } from '@/domain/team/reserved-team-ids';

const MIGRATION_PATH = 'supabase/migrations/20261210100000_team_mode.sql';

/** マイグレーションの teams.id の CHECK にある予約語の一覧（マーカーの間の引用符つき語）を取り出す。 */
function extractReservedWords(sql: string): string[] {
  const match = /--\s*reserved-team-ids:begin([\s\S]*?)--\s*reserved-team-ids:end/.exec(sql);
  if (match === null) {
    throw new Error('予約語のマーカーがマイグレーションに見つかりません');
  }
  return [...(match[1] ?? '').matchAll(/'([^']+)'/g)].map((m) => m[1] ?? '');
}

describe('予約語の一致（DB の CHECK と ReservedTeamIds）', () => {
  const words = extractReservedWords(readFileSync(MIGRATION_PATH, 'utf8'));

  it('migration_hasThirtyFourUniqueReservedWords', () => {
    expect(words).toHaveLength(34);
    expect(new Set(words).size).toBe(34);
  });

  it('migration_reservedWordsEqualDomainList_asSets', () => {
    expect(new Set(words)).toEqual(new Set(ReservedTeamIds.LIST));
  });

  it('migration_reservedWordsAreAllDetectedByDomain', () => {
    for (const word of words) {
      expect(ReservedTeamIds.isReserved(word)).toBe(true);
    }
  });
});
