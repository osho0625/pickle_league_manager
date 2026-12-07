import type { GatewayErrorCode, GatewayResult } from '@/application/admin/ports/admin-command-gateway';
import type { ValidationIssue, ValidationIssueCode, ValidationIssueParams } from '@/domain/common/validation-issue';

/** 既知のRPC失敗コード。`Record` にして、`GatewayErrorCode` に値が増えたとき型検査で漏れに気づけるようにする。 */
const KNOWN_CODES: Readonly<Record<GatewayErrorCode, true>> = {
  PIN_INVALID: true,
  TOKEN_INVALID: true,
  LOCKED: true,
  PIN_NOT_SET: true,
  VALIDATION: true,
  NOT_FOUND: true,
  SLOT_NOT_OPEN: true,
  NOT_REST_PLAYER: true,
  COURT_IN_USE: true,
  ROUND_OUT_OF_RANGE: true,
  NAME_ALREADY_IN_ROUND: true,
  NAME_ABSENT_IN_ROUND: true,
  ROSTER_FULL: true,
  DUPLICATE: true,
  RESULT_OUT_OF_RANGE: true,
  COMMUNICATION: true,
  TIMEOUT: true,
  SERVICE_UNAVAILABLE: true,
  UNEXPECTED: true,
};

/** 既知の検証指摘コード。 */
const KNOWN_ISSUE_CODES: Readonly<Record<ValidationIssueCode, true>> = {
  REQUIRED: true,
  TOO_LONG: true,
  OUT_OF_RANGE: true,
  INVALID_CHAR: true,
  RESERVED_WORD: true,
  DUPLICATE: true,
  INVALID_FORMAT: true,
};

/** 想定外の形の戻りを表す失敗。 */
const UNEXPECTED_FAILURE: GatewayResult<never> = { ok: false, code: 'UNEXPECTED' };

/** RPCの戻り（jsonb）のオブジェクト。 */
export type RpcEnvelope = Readonly<Record<string, unknown>>;

function isObject(value: unknown): value is RpcEnvelope {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isKnownCode(value: unknown): value is GatewayErrorCode {
  return typeof value === 'string' && Object.hasOwn(KNOWN_CODES, value);
}

function isKnownIssueCode(value: unknown): value is ValidationIssueCode {
  return typeof value === 'string' && Object.hasOwn(KNOWN_ISSUE_CODES, value);
}

/** 文字列・数値だけの `params` を取り出す。それ以外の値は捨てる。 */
function readParams(value: unknown): ValidationIssueParams | undefined {
  if (!isObject(value)) {
    return undefined;
  }
  const entries = Object.entries(value).filter(
    (entry): entry is [string, string | number] => typeof entry[1] === 'string' || typeof entry[1] === 'number',
  );
  return Object.fromEntries(entries);
}

/** サーバーの `issues` から、形の正しい要素だけを検証指摘にする。 */
function readIssues(value: unknown): ValidationIssue[] | undefined {
  if (!Array.isArray(value)) {
    return undefined;
  }
  const issues: ValidationIssue[] = [];
  for (const item of value as unknown[]) {
    if (isObject(item) && typeof item['field'] === 'string' && isKnownIssueCode(item['code'])) {
      const params = readParams(item['params']);
      issues.push({ field: item['field'], code: item['code'], ...(params === undefined ? {} : { params }) });
    }
  }
  return issues;
}

/** 名前変更の拒否（重複・欠席）の付加情報（`name` の文字列と `rounds` の整数の配列）。形が違えば undefined。 */
function readConflict(code: GatewayErrorCode, envelope: RpcEnvelope): { name: string; rounds: number[] } | undefined {
  const name = envelope['name'];
  const rounds = envelope['rounds'];
  const isNameConflict = code === 'NAME_ALREADY_IN_ROUND' || code === 'NAME_ABSENT_IN_ROUND';
  if (!isNameConflict || typeof name !== 'string' || !Array.isArray(rounds)) {
    return undefined;
  }
  const values = rounds as unknown[];
  return values.every((round): round is number => typeof round === 'number' && Number.isInteger(round))
    ? { name, rounds: [...values] as number[] }
    : undefined;
}

/** 失敗エンベロープを `GatewayResult` の失敗にする。 */
function toFailure(envelope: RpcEnvelope): GatewayResult<never> {
  if (!isKnownCode(envelope['code'])) {
    return UNEXPECTED_FAILURE;
  }
  const remaining = envelope['remaining_attempts'];
  const retryAfter = envelope['retry_after_seconds'];
  const issues = readIssues(envelope['issues']);
  const conflict = readConflict(envelope['code'], envelope);
  return {
    ok: false,
    code: envelope['code'],
    ...(typeof remaining === 'number' && Number.isInteger(remaining) ? { remainingAttempts: remaining } : {}),
    ...(typeof retryAfter === 'number' && Number.isInteger(retryAfter) ? { retryAfterSeconds: retryAfter } : {}),
    ...(issues === undefined ? {} : { issues }),
    ...(conflict === undefined ? {} : { conflict }),
  };
}

/**
 * 運営RPCの戻り（jsonb）を `GatewayResult` に変換・検証する（純粋）。
 * 想定外の形はすべて `UNEXPECTED` にし、PIN・内部の値を結果に含めない。
 */
export class AdminRpcResultMapper {
  /**
   * RPCの戻りを結果にする。
   * @param data RPCの戻り（`{ok: true, ...}` または `{ok: false, code, ...}`）
   * @param pick 成功エンベロープから値を取り出す関数（形が違えば例外を投げてよい。`UNEXPECTED` にする）
   */
  toResult<T>(data: unknown, pick: (envelope: RpcEnvelope) => T): GatewayResult<T> {
    if (!isObject(data)) {
      return UNEXPECTED_FAILURE;
    }
    if (data['ok'] === true) {
      try {
        return { ok: true, value: pick(data) };
      } catch {
        // 設計（AdminRpcResultMapper）: 想定外の形はすべて UNEXPECTED の結果にする。結果のコードは呼び出し側（実行器）がログに残す。
        return UNEXPECTED_FAILURE;
      }
    }
    if (data['ok'] === false) {
      return toFailure(data);
    }
    return UNEXPECTED_FAILURE;
  }
}
