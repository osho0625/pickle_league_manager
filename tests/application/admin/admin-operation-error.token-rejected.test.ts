import { describe, expect, it } from 'vitest';
import { AdminOperationError } from '@/application/admin/admin-operation-error';

describe('AdminOperationError TokenRejected', () => {
  it('constructor_withTokenRejected_hasKindAndGenericMessage', () => {
    const error = new AdminOperationError('TokenRejected', { code: 'VALIDATION' });
    expect(error.kind).toBe('TokenRejected');
    expect(error.message).toContain('ログイン');
    expect(error.message).not.toMatch(/token|トークン/i);
  });

  it('constructor_withTokenRejected_differsFromPinRejectedMessage', () => {
    expect(new AdminOperationError('TokenRejected').message).not.toBe(new AdminOperationError('PinRejected').message);
  });
});