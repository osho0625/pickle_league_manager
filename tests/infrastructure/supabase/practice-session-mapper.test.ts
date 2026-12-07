import { describe, expect, it } from 'vitest';
import { DataAccessError } from '@/domain/errors/data-access-error';
import { PracticeSessionJson } from '@/domain/practice/practice-session-json';
import { PracticeSessionMapper } from '@/infrastructure/supabase/practice-session-mapper';
import { createLogger } from '@/shared/logger';
import { buildSession } from '../../support/practice-builders';
import { RecordingSink } from '../../support/recording-sink';

const ID = '11111111-1111-4111-8111-111111111111';
const SECRET = 'SECRET-NAME-VALUE';

function kit() {
  const sink = new RecordingSink();
  return { sink, mapper: new PracticeSessionMapper(createLogger('test/practice-mapper', { level: 'DEBUG', sink })) };
}

const summaryRow = (overrides: Record<string, unknown> = {}) => ({
  id: ID,
  name: '土曜練習',
  date: '2026-12-05',
  member_count: 8,
  round_count: 3,
  scored_match_count: 5,
  updated_at: '2026-12-05T10:00:00.000Z',
  ...overrides,
});

function unexpected(action: () => unknown): DataAccessError {
  try {
    action();
  } catch (error) {
    expect(error).toBeInstanceOf(DataAccessError);
    expect((error as DataAccessError).kind).toBe('Unexpected');
    return error as DataAccessError;
  }
  throw new Error('例外が送出されませんでした');
}

describe('PracticeSessionMapper.toSummaries', () => {
  it('toSummaries_withValidRows_returnsSummaries', () => {
    const [first] = kit().mapper.toSummaries({ api_version: 1, sessions: [summaryRow()] });
    expect(first).toMatchObject({ memberCount: 8, roundCount: 3, scoredMatchCount: 5 });
    expect(first?.id.value).toBe(ID);
    expect(first?.name.value).toBe('土曜練習');
    expect(first?.date.value).toBe('2026-12-05');
    expect(first?.updatedAt).toEqual(new Date('2026-12-05T10:00:00.000Z'));
  });

  it('toSummaries_withEmptyList_returnsEmpty', () => {
    expect(kit().mapper.toSummaries({ api_version: 1, sessions: [] })).toEqual([]);
  });

  it.each([
    ['apiVersion2', { api_version: 2, sessions: [] }],
    ['apiVersionMissing', { sessions: [] }],
    ['notObject', 'text'],
    ['sessionsNotArray', { api_version: 1, sessions: {} }],
    ['rowNotObject', { api_version: 1, sessions: [1] }],
    ['idInvalid', { api_version: 1, sessions: [summaryRow({ id: 'abc' })] }],
    ['nameEmpty', { api_version: 1, sessions: [summaryRow({ name: '' })] }],
    ['dateInvalid', { api_version: 1, sessions: [summaryRow({ date: '2026-13-01' })] }],
    ['countNegative', { api_version: 1, sessions: [summaryRow({ member_count: -1 })] }],
    ['countNotInteger', { api_version: 1, sessions: [summaryRow({ round_count: 1.5 })] }],
    ['updatedAtInvalid', { api_version: 1, sessions: [summaryRow({ updated_at: 'yesterday' })] }],
  ])('toSummaries_with%s_throwsUnexpectedDataAccessError', (_label, data) => {
    unexpected(() => kit().mapper.toSummaries(data));
  });

  it('toSummaries_whenValueIsInvalid_doesNotPutTheValueInTheMessage', () => {
    const error = unexpected(() => kit().mapper.toSummaries({ api_version: 1, sessions: [summaryRow({ name: SECRET, date: SECRET })] }));
    expect(error.message).not.toContain(SECRET);
    expect(String((error.cause as Error | undefined)?.message ?? '')).not.toContain(SECRET);
  });
});

describe('PracticeSessionMapper.toSession', () => {
  const payloadOf = (id = ID) => PracticeSessionJson.toJson(buildSession({ id, members: 6, rounds: 1, scored: true }));

  it('toSession_withPayload_restoresSession', () => {
    const session = kit().mapper.toSession({ api_version: 1, session: { id: ID, name: '練習', date: '2026-12-05', updated_at: '2026-12-05T10:00:00Z', payload: payloadOf() } });
    expect(session?.id.value).toBe(ID);
    expect(session?.rounds).toHaveLength(1);
    expect(session?.roster.activeCount()).toBe(6);
  });

  it('toSession_withNullSession_returnsNull', () => {
    expect(kit().mapper.toSession({ api_version: 1, session: null })).toBeNull();
  });

  it('toSession_withApiVersionMismatch_throwsUnexpected', () => {
    unexpected(() => kit().mapper.toSession({ api_version: 3, session: null }));
  });

  it('toSession_withPayloadThatCannotBeRestored_throwsUnexpectedWithoutValues', () => {
    const payload = { ...payloadOf(), schemaVersion: 2 };
    const error = unexpected(() => kit().mapper.toSession({ api_version: 1, session: { id: ID, payload } }));
    expect(String((error.cause as Error).message)).toContain('VERSION');
    expect(String((error.cause as Error).message)).not.toContain('P1');
  });

  it('toSession_withIdDifferentFromPayload_throwsUnexpected', () => {
    unexpected(() => kit().mapper.toSession({ api_version: 1, session: { id: '22222222-2222-4222-8222-222222222222', payload: payloadOf() } }));
  });

  it('toSession_withMissingPayloadOrId_throwsUnexpected', () => {
    unexpected(() => kit().mapper.toSession({ api_version: 1, session: { id: ID } }));
    unexpected(() => kit().mapper.toSession({ api_version: 1, session: { payload: payloadOf() } }));
  });
});

describe('PracticeSessionMapper.toRecords', () => {
  it('toRecords_withValidRows_returnsRecords', () => {
    const records = kit().mapper.toRecords({ api_version: 1, records: [['山口', '田中', '佐藤', '鈴木', 11, 7], ['A', 'B', 'C', 'D', 0, 99]] });
    expect(records).toEqual([
      { names: ['山口', '田中', '佐藤', '鈴木'], scoreA: 11, scoreB: 7 },
      { names: ['A', 'B', 'C', 'D'], scoreA: 0, scoreB: 99 },
    ]);
  });

  it('toRecords_withBadRows_dropsOnlyThoseRowsAndLogsTheCount', () => {
    const { mapper, sink } = kit();
    const good = ['山口', '田中', '佐藤', '鈴木', 11, 7];
    const records = mapper.toRecords({
      api_version: 1,
      records: [good, ['a', 'b', 'c', 'd', 100, 1], ['a', 'b', 'c', 'd', 1, -1], ['a', 'b', 'c', 'd', 1.5, 1], ['a', 'b', 'c', '', 1, 1], ['a', 'b', 'c', 1, 1, 1], ['a', 'b'], 'x', null],
    });
    expect(records).toHaveLength(1);
    expect(sink.lines.some((line) => line.includes('8 件'))).toBe(true);
    expect(sink.includes('山口')).toBe(false);
  });

  it('toRecords_withAllRowsValid_doesNotLog', () => {
    const { mapper, sink } = kit();
    mapper.toRecords({ api_version: 1, records: [] });
    expect(sink.lines).toEqual([]);
  });

  it.each([
    ['apiVersion0', { api_version: 0, records: [] }],
    ['recordsMissing', { api_version: 1 }],
    ['notObject', null],
  ])('toRecords_with%s_throwsUnexpected', (_label, data) => {
    unexpected(() => kit().mapper.toRecords(data));
  });
});
