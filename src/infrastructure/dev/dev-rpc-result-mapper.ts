import type { DevErrorCode, DevResult } from '@/application/dev/ports/dev-gateway';
/** 既知のRPC失敗コード。`Record` にして、`DevErrorCode` に値が増えたとき型検査で漏れに気づけるようにする。 */
const KNOWN_CODES: Readonly<Record<DevErrorCode, true>> = {
  DEV_PIN_INVALID: true,
  DEV_LOCKED: true,
  DEV_PIN_NOT_SET: true,
  TEAM_ID_TAKEN: true,
  TEAM_ID_RESERVED: true,
  TEAM_NOT_FOUND: true,
  CONFIRM_MISMATCH: true,
  VALIDATION: true,
  COMMUNICATION: true,
  TIMEOUT: true,
  SERVICE_UNAVAILABLE: true,
  UNEXPECTED: true,
};
/** 想定外の形の戻りを表す失敗。 */
const UNEXPECTED_FAILURE: DevResult<never> = { ok: false, code: 'UNEXPECTED' };
/** RPCの戻り（jsonb）のオブジェクト。 */
export type DevRpcEnvelope = Readonly<Record<string, unknown>>;
function isObject(value: unknown): value is DevRpcEnvelope {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
function isKnownCode(value: unknown): value is DevErrorCode {
  return typeof value === 'string' && Object.hasOwn(KNOWN_CODES, value);
}
/**
 * 開発者RPCの戻り（jsonb）を `DevResult` に変換・検証する（純粋）。
 * 想定外の形はすべて `UNEXPECTED` にし、PIN・内部の値を結果に含めない。
 */
export class DevRpcResultMapper {
  /**
   * RPCの戻りを結果にする。
   * @param data RPCの戻り（`{ok: true, ...}` または `{ok: false, code, ...}`）
   * @param pick 成功エンベロープから値を取り出す関数（形が違えば例外を投げてよい。`UNEXPECTED` にする）
   */
  toResult<T>(data: unknown, pick: (envelope: DevRpcEnvelope) => T): DevResult<T> {
    if (!isObject(data)) {
      return UNEXPECTED_FAILURE;
    }
    if (data['ok'] === true) {
      try {
        return { ok: true, value: pick(data) };
      } catch {
        // 想定外の形はすべて UNEXPECTED の結果にする（値・PINを含めない）。
        return UNEXPECTED_FAILURE;
      }
    }
    if (data['ok'] === false && isKnownCode(data['code'])) {
      const retryAfter = data['retry_after_seconds'];
      return {
        ok: false,
        code: data['code'],
        ...(typeof retryAfter === 'number' && Number.isInteger(retryAfter) ? { retryAfterSeconds: retryAfter } : {}),
      };
    }
    return UNEXPECTED_FAILURE;
  }
}
