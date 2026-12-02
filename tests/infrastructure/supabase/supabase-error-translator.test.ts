import { describe, expect, it } from 'vitest';
import { DataAccessError } from '@/domain/errors/data-access-error';
import { SupabaseErrorTranslator } from '@/infrastructure/supabase/supabase-error-translator';

const translator = new SupabaseErrorTranslator();

/** postgrest-js が返す失敗の形（message・code・hint・status）。 */
function postgrestFailure(fields: { message?: string; code?: string; hint?: string; status?: number }): object {
  return { message: fields.message ?? '', code: fields.code ?? '', hint: fields.hint ?? '', details: '', ...fields };
}

describe('SupabaseErrorTranslator.translate', () => {
  it('translate_withAbortError_returnsTimeout', () => {
    const cause = new DOMException('The operation was aborted.', 'AbortError');
    const result = translator.translate(cause, 'get_snapshot');
    expect(result).toBeInstanceOf(DataAccessError);
    expect(result.kind).toBe('Timeout');
  });

  it('translate_withTimeoutError_returnsTimeout', () => {
    const cause = new DOMException('The operation timed out.', 'TimeoutError');
    expect(translator.translate(cause, 'get_snapshot').kind).toBe('Timeout');
  });

  it('translate_withAbortMessageFromPostgrest_returnsTimeout', () => {
    const cause = postgrestFailure({ message: 'AbortError: This operation was aborted', status: 0 });
    expect(translator.translate(cause, 'get_snapshot').kind).toBe('Timeout');
  });

  it('translate_withAbortHintFromPostgrest_returnsTimeout', () => {
    const cause = postgrestFailure({ hint: 'Request was aborted (timeout or manual cancellation)', status: 0 });
    expect(translator.translate(cause, 'events').kind).toBe('Timeout');
  });

  it.each([502, 503, 504])('translate_withHttpStatus%i_returnsServiceUnavailable', (status) => {
    const cause = postgrestFailure({ message: 'Bad gateway', status });
    expect(translator.translate(cause, 'get_snapshot').kind).toBe('ServiceUnavailable');
  });

  it('translate_withSchemaCacheNotReadyCode_returnsServiceUnavailable', () => {
    const cause = postgrestFailure({ code: 'PGRST002', message: 'Could not query the database for the schema cache', status: 503 });
    expect(translator.translate(cause, 'get_snapshot').kind).toBe('ServiceUnavailable');
  });

  it('translate_withSchemaCacheCodeWithoutStatus_returnsServiceUnavailable', () => {
    expect(translator.translate(postgrestFailure({ code: 'PGRST002' }), 'get_snapshot').kind).toBe('ServiceUnavailable');
  });

  it('translate_withFailedToFetchTypeError_returnsCommunication', () => {
    expect(translator.translate(new TypeError('Failed to fetch'), 'get_snapshot').kind).toBe('Communication');
  });

  it.each(['TypeError: Failed to fetch', 'TypeError: Load failed', 'TypeError: NetworkError when attempting to fetch resource.', 'TypeError: fetch failed'])(
    'translate_withNetworkMessage_returnsCommunication(%s)',
    (message) => {
      expect(translator.translate(postgrestFailure({ message }), 'get_snapshot').kind).toBe('Communication');
    },
  );

  it('translate_withStatusZero_returnsCommunication', () => {
    expect(translator.translate(postgrestFailure({ message: 'something', status: 0 }), 'get_snapshot').kind).toBe('Communication');
  });

  it.each([400, 401, 403, 404, 500])('translate_withHttpStatus%i_returnsUnexpected', (status) => {
    expect(translator.translate(postgrestFailure({ message: 'bad', status }), 'get_snapshot').kind).toBe('Unexpected');
  });

  it('translate_withFunctionNotFoundCode_returnsUnexpected', () => {
    const cause = postgrestFailure({ code: 'PGRST202', message: 'Could not find the function', status: 404 });
    expect(translator.translate(cause, 'get_snapshot').kind).toBe('Unexpected');
  });

  it.each([undefined, null, 'text', 42, {}])('translate_withNonErrorValue_returnsUnexpected(%s)', (cause) => {
    expect(translator.translate(cause, 'get_snapshot').kind).toBe('Unexpected');
  });

  it('translate_withAnyFailure_keepsOriginalCause', () => {
    const cause = postgrestFailure({ message: 'x', status: 500 });
    expect(translator.translate(cause, 'get_snapshot').cause).toBe(cause);
  });

  it.each([
    ['Timeout', new DOMException('aborted', 'AbortError')],
    ['ServiceUnavailable', postgrestFailure({ status: 503 })],
    ['Communication', new TypeError('Failed to fetch')],
    ['Unexpected', postgrestFailure({ message: 'duplicate key value violates unique constraint "events_pkey"', status: 409 })],
  ] as const)('translate_with%sCause_returnsGenericJapaneseMessageWithoutInternalDetail', (_kind, cause) => {
    const message = translator.translate(cause, 'get_snapshot').message;
    expect(message).toMatch(/[ぁ-んァ-ヶ]/);
    expect(message).not.toMatch(/duplicate key|events_pkey|PGRST|AbortError|TypeError|503|409|stack/i);
  });

  it('translate_withDifferentKinds_returnsDifferentMessages', () => {
    const messages = new Set([
      translator.translate(new DOMException('a', 'AbortError'), 'x').message,
      translator.translate(postgrestFailure({ status: 503 }), 'x').message,
      translator.translate(new TypeError('Failed to fetch'), 'x').message,
      translator.translate({}, 'x').message,
    ]);
    expect(messages.size).toBe(4);
  });

  it('translate_withTimeoutAndServiceUnavailableFacts_prefersTimeout', () => {
    const cause = postgrestFailure({ message: 'AbortError: aborted', status: 503 });
    expect(translator.translate(cause, 'x').kind).toBe('Timeout');
  });
});
