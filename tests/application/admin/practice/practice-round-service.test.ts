import { describe, expect, it } from 'vitest';
import { PracticeRoundService } from '@/application/admin/practice/practice-round-service';
import { PracticeWorkspace } from '@/application/admin/practice/practice-workspace';
import { PairingPlanner } from '@/domain/practice/pairing-planner';
import { PracticeSessionId } from '@/domain/practice/practice-session-id';
import { createLogger } from '@/shared/logger';
import { InMemoryPracticeSessionStore } from '../../../support/in-memory-practice-session-store';
import { buildSession } from '../../../support/practice-builders';
import { SeededPairingRandom } from '../../../support/seeded-pairing-random';
import { memberIdOf, memberNumberOf } from '../../../support/member-ids';

const ID = '11111111-1111-4111-8111-111111111111';
const NOW = new Date('2026-12-05T12:00:00Z');

function kit(session = buildSession({ id: ID, members: 8, courtCount: 2 })) {
  const store = new InMemoryPracticeSessionStore();
  const workspace = new PracticeWorkspace(
    store,
    { newSessionId: () => ID, today: () => '2026-12-05', now: () => NOW },
    createLogger('test/practice-round', { level: 'ERROR', sink: { debug: () => undefined, info: () => undefined, warn: () => undefined, error: () => undefined } }),
  );
  workspace.start();
  workspace.importRemote(session);
  return { store, workspace, service: new PracticeRoundService(workspace, new PairingPlanner(new SeededPairingRandom(4))) };
}

describe('PracticeRoundService.createNextRound', () => {
  it('createNextRound_withEightParticipants_makesFirstRoundWithTwoMatches_AC012', () => {
    const { service, workspace } = kit();
    expect(service.createNextRound()).toEqual({ ok: true });
    const rounds = workspace.model().session?.rounds ?? [];
    expect(rounds).toHaveLength(1);
    expect(rounds[0]?.number).toBe(1);
    expect(rounds[0]?.matches).toHaveLength(2);
  });

  it('createNextRound_calledAgain_appendsNextRoundWithNumberIncremented_AC015', () => {
    const { service, workspace } = kit();
    service.createNextRound();
    service.createNextRound();
    expect(workspace.model().session?.rounds.map((r) => r.number)).toEqual([1, 2]);
  });

  it('createNextRound_withFewerThanFourParticipants_failsAndMakesNoRound_AC078', () => {
    const { service, workspace } = kit(buildSession({ id: ID, members: 3 }));
    expect(service.createNextRound()).toEqual({ ok: false, error: { code: 'NOT_ENOUGH_PARTICIPANTS', params: { participantCount: 3 } } });
    expect(workspace.model().session?.rounds).toEqual([]);
  });

  it('createNextRound_withThreeCourtsButTenPlayers_usesTwoCourts_AC077', () => {
    const { service, workspace } = kit(buildSession({ id: ID, members: 10, courtCount: 3 }));
    service.createNextRound();
    const round = workspace.model().session?.rounds[0];
    expect(round?.matches).toHaveLength(2);
    expect(round?.resting).toHaveLength(2);
  });

  it('createNextRound_whenSucceeded_savesToTheDevice_AC039', () => {
    const { service, store } = kit();
    service.createNextRound();
    const stored = store.load(PracticeSessionId.of(ID));
    expect(stored.ok && stored.session.rounds).toHaveLength(1);
  });

  it('createNextRound_atRoundLimit_returnsRoundLimitAndKeepsRounds', () => {
    const { service, workspace } = kit(buildSession({ id: ID, members: 4, rounds: 100 }));
    expect(service.createNextRound()).toEqual({ ok: false, error: { code: 'ROUND_LIMIT' } });
    expect(workspace.model().session?.rounds).toHaveLength(100);
  });

  it('createNextRound_withoutOpenSession_returnsSessionNotFound', () => {
    const store = new InMemoryPracticeSessionStore();
    const workspace = new PracticeWorkspace(store, { newSessionId: () => ID, today: () => '2026-12-05', now: () => NOW }, createLogger('x', { level: 'ERROR' }));
    const service = new PracticeRoundService(workspace, new PairingPlanner(new SeededPairingRandom(1)));
    expect(service.createNextRound()).toEqual({ ok: false, error: { code: 'SESSION_NOT_FOUND' } });
  });
});

describe('PracticeRoundService.redoLatest', () => {
  it('redoLatest_afterRound_replacesLatestRoundWithDifferentLineupAndClearsScores_AC036_AC092', () => {
    const { service, workspace } = kit();
    service.createNextRound();
    workspace.update((s) => s.recordScore(1, 1, 'A', 11));
    const before = workspace.model().session?.rounds[0];
    expect(before?.matches[0]?.score.a?.value).toBe(11);
    expect(service.redoLatest()).toEqual({ ok: true });
    const after = workspace.model().session?.rounds[0];
    expect(after?.matches.every((match) => !match.score.hasAny())).toBe(true);
    const sameLineups = after?.matches.every((match, i) => before?.matches[i]?.sameLineupAs(match)) ?? true;
    expect(sameLineups).toBe(false);
    expect(workspace.model().session?.rounds).toHaveLength(1);
  });

  it('redoLatest_keepsEarlierRoundsAndTheirScores', () => {
    const { service, workspace } = kit();
    service.createNextRound();
    workspace.update((s) => s.recordScore(1, 1, 'A', 5));
    service.createNextRound();
    service.redoLatest();
    const rounds = workspace.model().session?.rounds ?? [];
    expect(rounds).toHaveLength(2);
    expect(rounds[0]?.matches[0]?.score.a?.value).toBe(5);
  });

  it('redoLatest_whenSucceeded_savesToTheDevice_AC039', () => {
    const { service, store, workspace } = kit();
    service.createNextRound();
    service.redoLatest();
    const stored = store.load(PracticeSessionId.of(ID));
    expect(stored.ok && stored.session.rounds[0]?.matches.map((m) => m.members().map(memberNumberOf))).toEqual(
      workspace.model().session?.rounds[0]?.matches.map((m) => m.members().map(memberNumberOf)),
    );
  });

  it('redoLatest_withoutRounds_returnsNoRound', () => {
    expect(kit().service.redoLatest()).toEqual({ ok: false, error: { code: 'NO_ROUND' } });
  });

  it('redoLatest_keepsSameParticipantsAsLatestRound', () => {
    const { service, workspace } = kit(buildSession({ id: ID, members: 9, courtCount: 2 }));
    service.createNextRound();
    workspace.update((s) => s.removeParticipant(memberIdOf(9)));
    service.redoLatest();
    const round = workspace.model().session?.rounds[0];
    expect(round?.participants).toHaveLength(9);
    expect([...(round?.playing() ?? []), ...(round?.resting ?? [])].map(memberNumberOf).sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
  });
});
