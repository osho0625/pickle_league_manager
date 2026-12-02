import { describe, expect, it } from 'vitest';
import { DomainValidationError } from '@/domain/errors/domain-errors';
import { Roster } from '@/domain/event/roster';
import { PlayerName } from '@/domain/names/player-name';
import { buildRoster, name } from '../../support/domain-builders';

function fail(result: ReturnType<typeof Roster.parse>) {
  if (result.ok) {
    throw new Error('成功してしまいました');
  }
  return result.error;
}

describe('Roster.parse', () => {
  it('parse_withNamesInBothTeams_keepsOrderPerTeam', () => {
    const result = Roster.parse(['山田', '佐藤'], ['田中']);
    expect(result.ok && result.value.team1.map((n) => n.value)).toEqual(['山田', '佐藤']);
    expect(result.ok && result.value.team2.map((n) => n.value)).toEqual(['田中']);
  });

  it('parse_withBlankLines_ignoresThem', () => {
    const result = Roster.parse(['山田', '', '  ', '佐藤'], ['', '田中']);
    expect(result.ok && result.value.size()).toBe(3);
  });

  it('parse_withNormalizableNames_storesNormalizedValues', () => {
    const result = Roster.parse(['　Ｔａｒｏ　'], []);
    expect(result.ok && result.value.team1[0]?.value).toBe('Taro');
  });

  it('parse_withEmptyInputs_returnsEmptyRoster', () => {
    const result = Roster.parse([], ['', ' ']);
    expect(result.ok && result.value.isEmpty()).toBe(true);
  });

  it('parse_withDuplicateInSameTeam_returnsDuplicateIssueWithLineNumber', () => {
    expect(fail(Roster.parse(['山田', '佐藤', '山田'], []))).toEqual([
      { field: 'team1', code: 'DUPLICATE', params: { line: 3, name: '山田' } },
    ]);
  });

  it('parse_withDuplicateAcrossTeams_returnsDuplicateIssueOnLaterTeam', () => {
    expect(fail(Roster.parse(['山田'], ['佐藤', 'ヤマダ', '山田']))).toEqual([
      { field: 'team2', code: 'DUPLICATE', params: { line: 3, name: '山田' } },
    ]);
  });

  it('parse_withNormalizedDuplicate_detectsDuplicate', () => {
    expect(fail(Roster.parse(['ＡＢ'], ['AB'])).map((issue) => issue.code)).toEqual(['DUPLICATE']);
  });

  it('parse_withInvalidName_returnsPlayerNameIssueWithTeamAndLine', () => {
    expect(fail(Roster.parse(['山田', '佐藤・鈴木'], ['OPEN']))).toEqual([
      { field: 'team1', code: 'INVALID_CHAR', params: { line: 2 } },
      { field: 'team2', code: 'RESERVED_WORD', params: { line: 1 } },
    ]);
  });

  it('parse_withTooLongName_keepsTooLongParamsAndAddsLine', () => {
    expect(fail(Roster.parse(['あ'.repeat(21)], []))).toEqual([
      { field: 'team1', code: 'TOO_LONG', params: { max: 20, actual: 21, line: 1 } },
    ]);
  });

  it('parse_withFiftyPlayersInTeam_succeeds', () => {
    const lines = Array.from({ length: 50 }, (_, i) => `選手${i}`);
    expect(Roster.parse(lines, []).ok).toBe(true);
  });

  it('parse_withFiftyOnePlayersInTeam_returnsTooLongOnFiftyFirstLine', () => {
    const lines = Array.from({ length: 51 }, (_, i) => `選手${i}`);
    expect(fail(Roster.parse([], lines))).toEqual([{ field: 'team2', code: 'TOO_LONG', params: { max: 50, line: 51 } }]);
  });

  it('parse_withSeveralProblems_returnsAllIssuesAtOnce', () => {
    const issues = fail(Roster.parse(['山田', '山田', 'a<b'], ['山田']));
    expect(issues.map((issue) => `${issue.field}:${issue.code}`)).toEqual(['team1:INVALID_CHAR', 'team1:DUPLICATE', 'team2:DUPLICATE']);
  });
});

describe('Roster.of', () => {
  it('of_withUniqueNames_keepsBothTeams', () => {
    const roster = buildRoster(['山田'], ['田中', '伊藤']);
    expect(roster.team1).toHaveLength(1);
    expect(roster.team2).toHaveLength(2);
  });

  it('of_withDuplicateAcrossTeams_throwsDomainValidationError', () => {
    expect(() => buildRoster(['山田'], ['山田'])).toThrow(DomainValidationError);
  });

  it('of_withFiftyOnePlayers_throwsDomainValidationError', () => {
    const names = Array.from({ length: 51 }, (_, i) => PlayerName.of(`選手${i}`));
    expect(() => Roster.of(names, [])).toThrow(DomainValidationError);
  });
});

describe('Roster accessors', () => {
  const roster = buildRoster(['山田', '佐藤'], ['田中']);

  it('allNames_withTwoTeams_returnsTeamOneThenTeamTwo', () => {
    expect(roster.allNames().map((n) => n.value)).toEqual(['山田', '佐藤', '田中']);
  });

  it('contains_withMemberAndNonMember_returnsTrueAndFalse', () => {
    expect(roster.contains(name('田中'))).toBe(true);
    expect(roster.contains(name('鈴木'))).toBe(false);
  });

  it('teamOf_withMembersAndNonMember_returnsTeamNumberOrNull', () => {
    expect(roster.teamOf(name('山田'))).toBe(1);
    expect(roster.teamOf(name('田中'))).toBe(2);
    expect(roster.teamOf(name('鈴木'))).toBeNull();
  });

  it('isEmpty_withEmptyAndNonEmpty_returnsBooleans', () => {
    expect(Roster.EMPTY.isEmpty()).toBe(true);
    expect(roster.isEmpty()).toBe(false);
  });

  it('size_withMembers_returnsTotalCount', () => {
    expect(roster.size()).toBe(3);
    expect(Roster.EMPTY.size()).toBe(0);
  });
});
