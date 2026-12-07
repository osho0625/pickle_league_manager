import { describe, expect, it } from 'vitest';
import { DomainError } from '@/domain/errors/domain-errors';
import { TeamDisplayNameError, TeamIdError } from '@/domain/team/team-errors';

describe('TeamIdError', () => {
  it('constructor_keepsReasonAndDoesNotRetainInput', () => {
    const error = new TeamIdError('RESERVED');
    expect(error).toBeInstanceOf(DomainError);
    expect(error.code).toBe('TEAM_ID_INVALID');
    expect(error.reason).toBe('RESERVED');
    expect(error.message).toContain('RESERVED');
  });
});

describe('TeamDisplayNameError', () => {
  it('constructor_keepsReason', () => {
    const error = new TeamDisplayNameError('TOO_LONG');
    expect(error).toBeInstanceOf(DomainError);
    expect(error.code).toBe('TEAM_DISPLAY_NAME_INVALID');
    expect(error.reason).toBe('TOO_LONG');
  });
});
