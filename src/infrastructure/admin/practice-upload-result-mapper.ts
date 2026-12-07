import type { PracticeUploadErrorCode, PracticeUploadFailure, PracticeUploadResult } from '@/application/admin/ports/practice-upload-gateway';

/** 応答の `code` のうち、サーバーが返す既知の失敗（通信系・想定外はクライアント側で決める）。 */
const KNOWN_CODES: ReadonlySet<string> = new Set<PracticeUploadErrorCode>(['PIN_INVALID', 'LOCKED', 'PIN_NOT_SET', 'VALIDATION', 'LIMIT_EXCEEDED']);

const UNEXPECTED: PracticeUploadFailure = { ok: false, code: 'UNEXPECTED' };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** 0以上の整数ならその値、そうでなければ undefined。 */
function count(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 ? value : undefined;
}

/** 失敗の応答を読む。既知のコード以外は `UNEXPECTED`。 */
function failureOf(raw: Record<string, unknown>): PracticeUploadFailure {
  const code = raw['code'];
  if (typeof code !== 'string' || !KNOWN_CODES.has(code)) {
    return UNEXPECTED;
  }
  const remainingAttempts = count(raw['remaining_attempts']);
  const retryAfterSeconds = count(raw['retry_after_seconds']);
  return {
    ok: false,
    code: code as PracticeUploadErrorCode,
    ...(remainingAttempts === undefined ? {} : { remainingAttempts }),
    ...(retryAfterSeconds === undefined ? {} : { retryAfterSeconds }),
  };
}

/** 成功の応答から、指定の論理値の欄を読む。 */
function successOf<K extends string>(raw: Record<string, unknown>, key: K): PracticeUploadResult<Record<K, boolean>> {
  const flag = raw[key];
  return typeof flag === 'boolean' ? { ok: true, value: { [key]: flag } as Record<K, boolean> } : UNEXPECTED;
}

/**
 * アップロード・削除のRPC応答を `PracticeUploadResult` に変換する（純粋）。
 * 既存の `AdminRpcResultMapper` は失敗コードを網羅する型で作られているため、練習用は別のマッパーにして既存を変更しない。
 */
export class PracticeUploadResultMapper {
  /** `{ ok: true, created: boolean }` または失敗の応答を読む。形の不正は `UNEXPECTED`。 */
  toUploadResult(data: unknown): PracticeUploadResult<{ readonly created: boolean }> {
    return this.read(data, 'created');
  }

  /** `{ ok: true, deleted: boolean }` または失敗の応答を読む。形の不正は `UNEXPECTED`。 */
  toRemoveResult(data: unknown): PracticeUploadResult<{ readonly deleted: boolean }> {
    return this.read(data, 'deleted');
  }

  private read<K extends string>(data: unknown, key: K): PracticeUploadResult<Record<K, boolean>> {
    if (!isRecord(data)) {
      return UNEXPECTED;
    }
    if (data['ok'] === true) {
      return successOf(data, key);
    }
    return data['ok'] === false ? failureOf(data) : UNEXPECTED;
  }
}
