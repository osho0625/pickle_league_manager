import { DataAccessError, type DataAccessErrorKind } from '@/domain/errors/data-access-error';
import { createLogger } from '@/shared/logger';

/** 利用者へ見せる日本語の汎用文言。内部コード・スタック・SQLエラー文は含めない（system-requirements.md 6.4）。 */
const USER_MESSAGES: Readonly<Record<DataAccessErrorKind, string>> = {
  Communication: '通信に失敗しました。電波の良い場所で、もう一度お試しください。',
  Timeout: '応答に時間がかかっています。しばらくしてからもう一度お試しください。',
  ServiceUnavailable: 'サービスが一時的に利用できません。しばらくしてからもう一度お試しください。',
  Unexpected: '予期しないエラーが発生しました。',
};

/** サービス停止とみなす HTTP ステータス（infra-interface-design.md 1.3）。 */
const SERVICE_UNAVAILABLE_STATUSES: readonly number[] = [502, 503, 504];
/** PostgREST のスキーマキャッシュ未準備・DB接続不可のコード。 */
const SERVICE_UNAVAILABLE_CODES: readonly string[] = ['PGRST000', 'PGRST001', 'PGRST002'];
/** 関数が見つからない（DBのマイグレーション未適用の疑い）。 */
const RPC_NOT_FOUND_CODE = 'PGRST202';
/** fetch 失敗時にブラウザ・Node が出すメッセージの断片（Chrome・Firefox・Safari・Node）。 */
const NETWORK_FAILURE_PATTERN = /failed to fetch|networkerror|load failed|fetch failed|network request failed/i;
/** タイムアウト・中断を示す Error.name。 */
const TIMEOUT_NAMES: readonly string[] = ['AbortError', 'TimeoutError'];

const logger = createLogger('infrastructure/supabase-error-translator');

/** 分類に使う、失敗の読み取り結果。 */
interface FailureFacts {
  readonly name: string;
  readonly message: string;
  readonly code: string;
  readonly hint: string;
  readonly status: number | null;
}

/** 値が文字列ならそれを、そうでなければ空文字を返す。 */
function textOf(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

/** 失敗の原因（Error・PostgREST のエラー・`{status}` 付きのオブジェクト）から分類用の事実を取り出す。 */
function readFacts(cause: unknown): FailureFacts {
  if (typeof cause !== 'object' || cause === null) {
    return { name: '', message: textOf(cause), code: '', hint: '', status: null };
  }
  const record = cause as Record<string, unknown>;
  const status = typeof record['status'] === 'number' ? record['status'] : null;
  return {
    name: textOf(record['name']),
    message: textOf(record['message']),
    code: textOf(record['code']),
    hint: textOf(record['hint']),
    status,
  };
}

/** タイムアウト・中断か。postgrest-js は中断を `AbortError: ...` というメッセージのエラー値で返す。 */
function isTimeout(facts: FailureFacts): boolean {
  if (TIMEOUT_NAMES.includes(facts.name)) {
    return true;
  }
  if (TIMEOUT_NAMES.some((name) => facts.message.startsWith(`${name}:`))) {
    return true;
  }
  return facts.hint.toLowerCase().includes('aborted');
}

/** サービス停止（HTTP 502/503/504・スキーマキャッシュ未準備）か。 */
function isServiceUnavailable(facts: FailureFacts): boolean {
  return (
    (facts.status !== null && SERVICE_UNAVAILABLE_STATUSES.includes(facts.status)) ||
    SERVICE_UNAVAILABLE_CODES.includes(facts.code)
  );
}

/** ネットワーク失敗（ステータス0・fetch失敗のメッセージ）か。 */
function isCommunication(facts: FailureFacts): boolean {
  return facts.status === 0 || NETWORK_FAILURE_PATTERN.test(facts.message);
}

/** 失敗の種別を決める。順序が優先順位（タイムアウト → サービス停止 → 通信 → その他）。 */
function classify(facts: FailureFacts): DataAccessErrorKind {
  if (isTimeout(facts)) {
    return 'Timeout';
  }
  if (isServiceUnavailable(facts)) {
    return 'ServiceUnavailable';
  }
  if (isCommunication(facts)) {
    return 'Communication';
  }
  return 'Unexpected';
}

/**
 * supabase-js・fetch 由来の失敗を `DataAccessError` に分類する（純粋な分類。ログ出力のみ副作用）。
 * メッセージは日本語の汎用文言だけにし、詳細はログへ出す（キー・PIN は出さない）。
 */
export class SupabaseErrorTranslator {
  /**
   * 失敗の原因を分類する。
   * @param cause 失敗の原因。Error、または `message`・`code`・`hint`・`status` を持つオブジェクト（PostgREST のエラー）
   * @param context どの処理での失敗か（ログ用。例: `get_snapshot`）
   * @returns 種別付きの `DataAccessError`（原因は `cause` に保持）
   */
  translate(cause: unknown, context: string): DataAccessError {
    const facts = readFacts(cause);
    const kind = classify(facts);
    const detail = `${context}: 種別=${kind} 名前=${facts.name} コード=${facts.code} ステータス=${facts.status ?? '不明'}`;
    logger.error(facts.code === RPC_NOT_FOUND_CODE ? `${detail}（RPC未適用の可能性）` : detail);
    return new DataAccessError(kind, USER_MESSAGES[kind], cause);
  }
}
