import { describe, expect, it } from 'vitest';
import { TeamResolver } from '@/application/viewer/team-resolver';
import type { TeamStore } from '@/application/viewer/ports/team-store';
import { DataAccessError } from '@/domain/errors/data-access-error';
import type { TeamReader, TeamSummary } from '@/domain/ports/team-reader';
import { TeamId } from '@/domain/team/team-id';
import { createLogger } from '@/shared/logger';
/** 試験用の TeamStore（端末の記憶の実装そのもの。外部通信の代替ではない）。 */
class MemoryTeamStore implements TeamStore {
  constructor(private value: TeamId | null = null) {}
  load(): TeamId | null {
    return this.value;
  }
  save(id: TeamId): boolean {
    this.value = id;
    return true;
  }
  clear(): void {
    this.value = null;
  }
}
/** 試験用の TeamReader（登録したチームだけを返す。呼ばれたIDを記録する）。 */
class FakeTeamReader implements TeamReader {
  readonly asked: string[] = [];
  failure: DataAccessError | null = null;
  constructor(private readonly teams: readonly TeamSummary[]) {}
  find(id: TeamId): Promise<TeamSummary | null> {
    this.asked.push(id.value);
    if (this.failure !== null) {
      return Promise.reject(this.failure);
    }
    return Promise.resolve(this.teams.find((t) => t.id.equals(id)) ?? null);
  }
}
function summary(id: string): TeamSummary {
  return {
    id: TeamId.create(id),
    displayName: id,
    mode: 'match',
    currentEventId: null,
    revision: 1,
    practiceRevision: 1,
  };
}
const logger = createLogger('test/team-resolver', { level: 'ERROR' });
function setup(opts: { remembered?: string; teams?: string[] } = {}) {
  const store = new MemoryTeamStore(opts.remembered === undefined ? null : TeamId.create(opts.remembered));
  const reader = new FakeTeamReader((opts.teams ?? ['team-a', 'team-b']).map(summary));
  return { store, reader, resolver: new TeamResolver(reader, store, logger) };
}
describe('TeamResolver.resolve', () => {
  it('resolve_withExistingUrlTeam_returnsResolvedAndRemembers', async () => {
    const { resolver, store } = setup();
    const r = await resolver.resolve('team-a');
    expect(r.kind).toBe('Resolved');
    expect(store.load()?.value).toBe('team-a');
  });
  it('resolve_urlOverridesMemory', async () => {
    const { resolver, store } = setup({ remembered: 'team-a' });
    const r = await resolver.resolve('team-b');
    expect(r.kind === 'Resolved' && r.team.id.value).toBe('team-b');
    expect(store.load()?.value).toBe('team-b');
  });
  it.each(['ab', 'Team-A', 'dev', 'a/b', '-abc'])('resolve_withInvalidUrlTeam_%s_returnsNotFoundWithoutQuery', async (bad) => {
    const { resolver, reader } = setup({ remembered: 'team-a' });
    expect(await resolver.resolve(bad)).toEqual({
      kind: 'NotFound',
      source: 'url',
    });
    expect(reader.asked).toEqual([]);
  });
  it('resolve_withMissingUrlTeam_returnsNotFoundAndKeepsMemory', async () => {
    const { resolver, store } = setup({ remembered: 'team-a' });
    expect(await resolver.resolve('team-zzz')).toEqual({
      kind: 'NotFound',
      source: 'url',
    });
    expect(store.load()?.value).toBe('team-a');
  });
  it('resolve_withRememberedTeam_returnsResolved', async () => {
    const { resolver } = setup({ remembered: 'team-b' });
    const r = await resolver.resolve(null);
    expect(r.kind === 'Resolved' && r.team.id.value).toBe('team-b');
  });
  it('resolve_withDeletedRememberedTeam_returnsNotFoundMemoryAndClears', async () => {
    const { resolver, store } = setup({ remembered: 'team-gone' });
    expect(await resolver.resolve(null)).toEqual({
      kind: 'NotFound',
      source: 'memory',
    });
    expect(store.load()).toBeNull();
  });
  it('resolve_withNothing_returnsNotSpecified', async () => {
    const { resolver, reader } = setup();
    expect(await resolver.resolve(null)).toEqual({ kind: 'NotSpecified' });
    expect(await resolver.resolve('')).toEqual({ kind: 'NotSpecified' });
    expect(reader.asked).toEqual([]);
  });
  it('resolve_whenReaderFails_returnsCommunicationErrorAndKeepsMemory', async () => {
    const { resolver, reader, store } = setup({ remembered: 'team-a' });
    reader.failure = new DataAccessError('Communication', 'x');
    expect(await resolver.resolve(null)).toEqual({
      kind: 'CommunicationError',
    });
    expect(store.load()?.value).toBe('team-a');
  });
  it('resolve_whenReaderThrowsUnexpected_rethrows', async () => {
    const { resolver, reader } = setup();
    reader.find = () => Promise.reject(new Error('bug'));
    await expect(resolver.resolve('team-a')).rejects.toThrow('bug');
  });
});
