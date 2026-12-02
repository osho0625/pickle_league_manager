import { describe, expect, it } from 'vitest';
import { DomainValidationError } from '@/domain/errors/domain-errors';
import { EventId } from '@/domain/names/event-id';

const UUID = '3f2b8c1e-9a4d-4e6f-8b7a-1c2d3e4f5a6b';

function issuesOf(action: () => unknown): readonly { field: string; code: string }[] {
  try {
    action();
  } catch (error) {
    if (error instanceof DomainValidationError) {
      return error.issues;
    }
    throw error;
  }
  throw new Error('例外が送出されませんでした');
}

describe('EventId', () => {
  it('of_withLowerCaseUuid_keepsValue', () => {
    expect(EventId.of(UUID).value).toBe(UUID);
  });

  it.each([
    ['空文字', ''],
    ['短い文字列', 'abc'],
    ['大文字のUUID', UUID.toUpperCase()],
    ['ハイフンなし32桁', UUID.replaceAll('-', '')],
    ['35文字', UUID.slice(1)],
    ['37文字', `${UUID}0`],
    ['16進でない文字', UUID.replace('3f2b', 'zzzz')],
    ['前後に空白', ` ${UUID} `],
  ])('of_with%s_throwsInvalidFormat', (_label, raw) => {
    expect(issuesOf(() => EventId.of(raw))).toEqual([{ field: 'eventId', code: 'INVALID_FORMAT' }]);
  });

  it('equals_withSameValue_returnsTrue', () => {
    expect(EventId.of(UUID).equals(EventId.of(UUID))).toBe(true);
  });

  it('equals_withDifferentValue_returnsFalse', () => {
    const other = '00000000-0000-4000-8000-000000000000';
    expect(EventId.of(UUID).equals(EventId.of(other))).toBe(false);
  });
});
