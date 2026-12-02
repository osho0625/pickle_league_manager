import { describe, expect, it } from 'vitest';
import { DataAccessError } from '@/domain/errors/data-access-error';
import { executeReadQuery, type QueryResponse } from '@/infrastructure/supabase/read-query';
import { SupabaseErrorTranslator } from '@/infrastructure/supabase/supabase-error-translator';

/**
 * 問い合わせ関数（引数）が返す応答値を与えて、タイムアウト付き実行と失敗の分類を確かめる。
 * 通信は行わない（実サービスとの結合は *.integration.test.ts で確かめる）。
 * 中断の試験には、実物の AbortSignal を使い、信号が中断したら失敗する関数を渡す。
 */
const translator = new SupabaseErrorTranslator();
const LONG_TIMEOUT_MS = 10_000;

function succeeded(data: unknown): QueryResponse {
  return { data, error: null, status: 200 };
}

async function failureOf(run: Promise<unknown>): Promise<DataAccessError> {
  try {
    await run;
  } catch (error) {
    expect(error).toBeInstanceOf(DataAccessError);
    return error as DataAccessError;
  }
  throw new Error('例外が送出されませんでした');
}

describe('executeReadQuery', () => {
  it('executeReadQuery_withSuccessResponse_returnsData', async () => {
    const result = await executeReadQuery(translator, 'get_snapshot', LONG_TIMEOUT_MS, () => Promise.resolve(succeeded({ a: 1 })));
    expect(result).toEqual({ a: 1 });
  });

  it('executeReadQuery_withNullData_returnsNull', async () => {
    expect(await executeReadQuery(translator, 'x', LONG_TIMEOUT_MS, () => Promise.resolve(succeeded(null)))).toBeNull();
  });

  it('executeReadQuery_always_passesUnabortedSignalToQuery', async () => {
    let aborted: boolean | null = null;
    await executeReadQuery(translator, 'x', LONG_TIMEOUT_MS, (signal) => {
      aborted = signal.aborted;
      return Promise.resolve(succeeded(1));
    });
    expect(aborted).toBe(false);
  });

  it('executeReadQuery_withServerError_throwsClassifiedDataAccessError', async () => {
    const response: QueryResponse = { data: null, error: { message: 'Service Unavailable', code: '', hint: '', details: '' }, status: 503 };
    const error = await failureOf(executeReadQuery(translator, 'get_snapshot', LONG_TIMEOUT_MS, () => Promise.resolve(response)));
    expect(error.kind).toBe('ServiceUnavailable');
  });

  it('executeReadQuery_withNetworkFailureResponse_throwsCommunication', async () => {
    const response: QueryResponse = { data: null, error: { message: 'TypeError: Failed to fetch', code: '' }, status: 0 };
    const error = await failureOf(executeReadQuery(translator, 'get_snapshot', LONG_TIMEOUT_MS, () => Promise.resolve(response)));
    expect(error.kind).toBe('Communication');
  });

  it('executeReadQuery_withClientError_throwsUnexpected', async () => {
    const response: QueryResponse = { data: null, error: { message: 'bad request', code: '22P02' }, status: 400 };
    const error = await failureOf(executeReadQuery(translator, 'get_snapshot', LONG_TIMEOUT_MS, () => Promise.resolve(response)));
    expect(error.kind).toBe('Unexpected');
  });

  it('executeReadQuery_whenQueryThrowsError_throwsTranslatedDataAccessError', async () => {
    const error = await failureOf(
      executeReadQuery(translator, 'get_snapshot', LONG_TIMEOUT_MS, () => Promise.reject(new TypeError('Failed to fetch'))),
    );
    expect(error.kind).toBe('Communication');
  });

  it('executeReadQuery_whenQueryThrowsDataAccessError_rethrowsSameError', async () => {
    const original = new DataAccessError('Unexpected', 'x');
    const error = await failureOf(executeReadQuery(translator, 'x', LONG_TIMEOUT_MS, () => Promise.reject(original)));
    expect(error).toBe(original);
  });

  it('executeReadQuery_whenSignalTimesOut_throwsTimeout', async () => {
    const waitForAbort = (signal: AbortSignal): Promise<QueryResponse> =>
      new Promise((_resolve, reject) => {
        signal.addEventListener('abort', () => reject(signal.reason));
      });
    const error = await failureOf(executeReadQuery(translator, 'get_snapshot', 20, waitForAbort));
    expect(error.kind).toBe('Timeout');
  });

  it('executeReadQuery_withResponseWithinTimeout_doesNotTimeOut', async () => {
    const result = await executeReadQuery(translator, 'x', 1_000, () => new Promise((resolve) => setTimeout(() => resolve(succeeded('ok')), 10)));
    expect(result).toBe('ok');
  });
});
