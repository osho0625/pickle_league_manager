import { describe, expect, it } from 'vitest';
import { CourtInUseError, DomainValidationError, RoundOutOfRangeError } from '@/domain/errors/domain-errors';
import { Roster } from '@/domain/event/roster';
import { EventName } from '@/domain/names/event-name';
import { TeamName } from '@/domain/names/team-name';
import { TeamNames } from '@/domain/names/team-names';
import { CourtId } from '@/domain/schedule/court-id';
import { CurrentRound } from '@/domain/schedule/current-round';
import { EventSettings } from '@/domain/schedule/event-settings';
import { TimeOfDay } from '@/domain/schedule/time-of-day';
import { buildEvent, buildRoster, name } from '../../support/domain-builders';

describe('Event.restore', () => {
  it('restore_withValidProps_exposesEveryProperty', () => {
    const updatedAt = new Date('2026-11-30T10:00:00.000Z');
    const matchTableUpdatedAt = new Date('2026-11-30T10:05:00.000Z');
    const event = buildEvent({ revision: 7, updatedAt, matchTableUpdatedAt });
    expect(event.id.value).toBe('11111111-1111-4111-8111-111111111111');
    expect(event.name.value).toBe('交流戦');
    expect(event.teamNames.label()).toBe('赤 VS 白');
    expect(event.settings).toBe(EventSettings.DEFAULT);
    expect(event.roster.isEmpty()).toBe(true);
    expect(event.currentRound).toBe(CurrentRound.NOT_STARTED);
    expect(event.revision).toBe(7);
    expect(event.updatedAt).toBe(updatedAt);
    expect(event.matchTableUpdatedAt).toBe(matchTableUpdatedAt);
  });

  it('restore_withNullMatchTableUpdatedAt_keepsNull', () => {
    expect(buildEvent({ matchTableUpdatedAt: null }).matchTableUpdatedAt).toBeNull();
  });

  it.each([-1, 1.5, Number.NaN])('restore_withInvalidRevision%s_throwsDomainValidationError', (revision) => {
    expect(() => buildEvent({ revision })).toThrow(expect.objectContaining({ issues: [expect.objectContaining({ field: 'revision' })] }));
  });

  it('restore_withRevisionZero_succeeds', () => {
    expect(buildEvent({ revision: 0 }).revision).toBe(0);
  });

  it('restore_withInvalidDates_reportsEachField', () => {
    const invalid = new Date(Number.NaN);
    expect(() => buildEvent({ updatedAt: invalid, matchTableUpdatedAt: invalid })).toThrow(DomainValidationError);
    expect(() => buildEvent({ updatedAt: invalid })).toThrow(
      expect.objectContaining({ issues: [{ field: 'updatedAt', code: 'INVALID_FORMAT' }] }),
    );
    expect(() => buildEvent({ matchTableUpdatedAt: invalid })).toThrow(
      expect.objectContaining({ issues: [{ field: 'matchTableUpdatedAt', code: 'INVALID_FORMAT' }] }),
    );
  });
});

describe('Event.rename / changeTeamNames / replaceRoster', () => {
  it('rename_withNewName_changesNameOnly', () => {
    const base = buildEvent({ revision: 3 });
    const renamed = base.rename(EventName.of('新しい名前'));
    expect(renamed.name.value).toBe('新しい名前');
    expect(base.name.value).toBe('交流戦');
    expect(renamed.revision).toBe(3);
    expect(renamed.updatedAt).toBe(base.updatedAt);
  });

  it('changeTeamNames_withNewNames_changesTeamNamesOnly', () => {
    const changed = buildEvent().changeTeamNames(TeamNames.of(TeamName.of('青'), TeamName.of('黄')));
    expect(changed.teamNames.label()).toBe('青 VS 黄');
    expect(changed.name.value).toBe('交流戦');
  });

  it('replaceRoster_withNewRoster_replacesRosterAndIsMemberReflectsIt', () => {
    const base = buildEvent({ roster: buildRoster(['山田']) });
    const replaced = base.replaceRoster(buildRoster(['佐藤']));
    expect(replaced.roster.size()).toBe(1);
    expect(replaced.isRosterMember(name('山田'))).toBe(false);
    expect(replaced.isRosterMember(name('佐藤'))).toBe(true);
    expect(base.isRosterMember(name('山田'))).toBe(true);
  });

  it('replaceRoster_withAbsentEntries_keepsThemAndTreatsAbsentMembersAsRosterMembers', () => {
    const replaced = buildEvent().replaceRoster(buildRoster(['山田', '佐藤'], [['佐藤', 2]]));
    expect(replaced.roster.size()).toBe(2);
    expect(replaced.roster.absent).toHaveLength(1);
    expect(replaced.isRosterMember(name('佐藤'))).toBe(true);
  });

  it('replaceRoster_withEmptyRoster_isAllowed', () => {
    expect(buildEvent({ roster: buildRoster(['山田']) }).replaceRoster(Roster.EMPTY).roster.isEmpty()).toBe(true);
  });
});

describe('Event.changeSettings', () => {
  const settings = (courts: number): EventSettings => EventSettings.of(TimeOfDay.of(9, 0), 10, courts);

  it('changeSettings_withNoUsedCourt_acceptsAnyCourtCount', () => {
    expect(buildEvent().changeSettings(settings(1), null).settings.courtCount).toBe(1);
  });

  it('changeSettings_withCourtCountEqualToHighestUsed_isAccepted', () => {
    expect(buildEvent().changeSettings(settings(2), CourtId.of('B')).settings.courtCount).toBe(2);
  });

  it('changeSettings_withCourtCountAboveHighestUsed_isAccepted', () => {
    expect(buildEvent().changeSettings(settings(6), CourtId.of('B')).settings.courtCount).toBe(6);
  });

  it('changeSettings_withCourtCountBelowHighestUsed_throwsCourtInUse', () => {
    expect(() => buildEvent().changeSettings(settings(1), CourtId.of('B'))).toThrow(CourtInUseError);
    expect(() => buildEvent().changeSettings(settings(1), CourtId.of('B'))).toThrow(
      expect.objectContaining({ highestUsedCourt: CourtId.of('B') }),
    );
  });

  it('changeSettings_withValidChange_changesOtherSettingsToo', () => {
    const changed = buildEvent().changeSettings(settings(2), null);
    expect(changed.settings.startTime.format()).toBe('09:00');
    expect(changed.settings.matchMinutes).toBe(10);
  });
});

describe('Event.switchRound', () => {
  const event = buildEvent();

  it.each([0, 1, 14])('switchRound_withTarget%iOfFourteen_setsCurrentRound', (n) => {
    expect(event.switchRound(CurrentRound.of(n, 14), 14).currentRound.toInt()).toBe(n);
  });

  it('switchRound_withTargetAboveRoundCount_throwsRoundOutOfRange', () => {
    const above = CurrentRound.of(5, 5);
    expect(() => event.switchRound(above, 4)).toThrow(RoundOutOfRangeError);
    expect(() => event.switchRound(above, 4)).toThrow(expect.objectContaining({ target: 5, roundCount: 4 }));
  });

  it('switchRound_toNotStarted_isAllowedEvenWithEmptyTable', () => {
    expect(buildEvent({ currentRound: CurrentRound.of(0, 0) }).switchRound(CurrentRound.NOT_STARTED, 0).currentRound.isNotStarted()).toBe(true);
  });
});

describe('Event.nextRound / previousRound', () => {
  it('nextRound_fromNotStarted_goesToRoundOne', () => {
    expect(buildEvent().nextRound(14).currentRound.toInt()).toBe(1);
  });

  it('nextRound_fromLastRound_throwsRoundOutOfRange', () => {
    const last = buildEvent({ currentRound: CurrentRound.of(14, 14) });
    expect(() => last.nextRound(14)).toThrow(RoundOutOfRangeError);
  });

  it('previousRound_fromRoundTwo_goesToRoundOne', () => {
    expect(buildEvent({ currentRound: CurrentRound.of(2, 14) }).previousRound().currentRound.toInt()).toBe(1);
  });

  it('previousRound_fromNotStarted_throwsRoundOutOfRange', () => {
    expect(() => buildEvent().previousRound()).toThrow(RoundOutOfRangeError);
  });

  it('nextRound_always_doesNotChangeRevisionOrOriginal', () => {
    const base = buildEvent({ revision: 9 });
    const moved = base.nextRound(14);
    expect(moved.revision).toBe(9);
    expect(base.currentRound.toInt()).toBe(0);
  });
});
