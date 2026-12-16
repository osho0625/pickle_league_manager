import { describe, expect, it } from 'vitest';
import { DataAccessError } from '@/domain/errors/data-access-error';
import { FormatError } from '@/infrastructure/supabase/json-reader';
import { SupabaseClientFactory } from '@/infrastructure/supabase/supabase-client-factory';
import { SupabaseErrorTranslator } from '@/infrastructure/supabase/supabase-error-translator';
import { SupabaseTeamChoiceReader, toTeamChoices } from '@/infrastructure/supabase/supabase-team-choice-reader';

const TEAM_A = { id: 'bay-team', display_name: 'BAYチーム' };
const TEAM_B = { id: 'kpc-yokohama', display_name: 'KPC' };

describe('toTeamChoices', () => {
  it('toTeamChoices_withTwoTeams_keepsOrderAndMapsFields', () => {
    const teams = toTeamChoices({ ok: true, teams: [TEAM_A, TEAM_B] });
    expect(teams.map((team) => team.id.value)).toEqual(['bay-team', 'kpc-yokohama']);
    expect(teams.map((team) => team.displayName.value)).toEqual(['BAYチーム', 'KPC']);
  });

  it('toTeamChoices_withEmptyTeams_returnsEmptyArray', () => {
    expect(toTeamChoices({ ok: true, teams: [] })).toEqual([]);
  });

  it('toTeamChoices_withSameDisplayNameDifferentIds_keepsBoth', () => {
    const teams = toTeamChoices({ ok: true, teams: [TEAM_A, { id: 'bay-team-2', display_name: 'BAYチーム' }] });
    expect(teams).toHaveLength(2);
  });

  it('toTeamChoices_withTwentyCharacterName_isAccepted', () => {
    const name = 'あ'.repeat(20);
    expect(toTeamChoices({ ok: true, teams: [{ id: 'bay-team', display_name: name }] })[0]?.displayName.value).toBe(name);
  });

  it.each<[string, unknown]>([
    ['okがfalse', { ok: false, teams: [] }],
    ['okが欠落', { teams: [] }],
    ['teamsが欠落', { ok: true }],
    ['teamsが配列でない', { ok: true, teams: {} }],
    ['teamsがnull', { ok: true, teams: null }],
    ['応答がnull', null],
    ['応答が配列', []],
    ['要素が配列', { ok: true, teams: [[]] }],
    ['要素がnull', { ok: true, teams: [null] }],
    ['idが形式外（大文字）', { ok: true, teams: [{ id: 'BAY-team', display_name: 'A' }] }],
    ['idが短い', { ok: true, teams: [{ id: 'ab', display_name: 'A' }] }],
    ['idが非文字列', { ok: true, teams: [{ id: 1, display_name: 'A' }] }],
    ['idが欠落', { ok: true, teams: [{ display_name: 'A' }] }],
    ['display_nameが空', { ok: true, teams: [{ id: 'bay-team', display_name: '' }] }],
    ['display_nameが空白のみ', { ok: true, teams: [{ id: 'bay-team', display_name: '   ' }] }],
    ['display_nameが21文字', { ok: true, teams: [{ id: 'bay-team', display_name: 'あ'.repeat(21) }] }],
    ['display_nameが非文字列', { ok: true, teams: [{ id: 'bay-team', display_name: 5 }] }],
    ['display_nameが欠落', { ok: true, teams: [{ id: 'bay-team' }] }],
  ])('toTeamChoices_with%s_throwsFormatError', (_label, data) => {
    expect(() => toTeamChoices(data)).toThrow(FormatError);
  });

  it('toTeamChoices_withOneInvalidElement_failsWholeList', () => {
    expect(() => toTeamChoices({ ok: true, teams: [TEAM_A, { id: 'bay-team-2', display_name: '' }] })).toThrow(FormatError);
  });

  it('toTeamChoices_withInvalidElement_doesNotLeakValuesInMessage', () => {
    try {
      toTeamChoices({ ok: true, teams: [{ id: 'SECRET-ID', display_name: 'x' }] });
    } catch (error) {
      expect((error as Error).message).not.toContain('SECRET-ID');
      return;
    }
    throw new Error('例外が送出されませんでした');
  });
});

describe('SupabaseTeamChoiceReader', () => {
  it('list_whenHostUnreachable_throwsDataAccessError', async () => {
    // 接続を受け付けないホスト（実の通信失敗。Supabase には接続しない）。成功系は統合試験で確かめる。
    const client = SupabaseClientFactory.create({
      url: 'https://127.0.0.1:1',
      publishableKey: 'sb_publishable_unreachable_host_for_tests',
    });
    const reader = new SupabaseTeamChoiceReader(client, new SupabaseErrorTranslator(), { requestTimeoutMs: 5_000 });
    await expect(reader.list()).rejects.toBeInstanceOf(DataAccessError);
    await client.removeAllChannels();
  });
});
