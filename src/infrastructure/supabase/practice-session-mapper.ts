import { DataAccessError } from '@/domain/errors/data-access-error';
import { DomainValidationError } from '@/domain/errors/domain-errors';
import { PracticeDate } from '@/domain/practice/practice-date';
import type { PracticeSession } from '@/domain/practice/practice-session';
import { PracticeSessionId } from '@/domain/practice/practice-session-id';
import { PracticeSessionJson } from '@/domain/practice/practice-session-json';
import { PracticeSessionName } from '@/domain/practice/practice-session-name';
import type { PracticeSessionSummary } from '@/domain/practice/practice-session-summary';
import type { ScoredMatchRecord } from '@/domain/practice/scored-match-record';
import { FormatError, asArray, asDate, asInteger, asRecord, asString } from './json-reader';
import type { JsonRecord } from './json-reader';
import type { Logger } from '@/shared/logger';

const SUPPORTED_API_VERSION = 1;
const FORMAT_ERROR_MESSAGE = '練習会の応答の形式が正しくありません';
const RECORD_LENGTH = 6;
const NAME_COUNT = 4;
const MAX_SCORE = 99;

/** 変換中の例外を、原因付きの `DataAccessError(Unexpected)` にそろえる（メッセージに値を含めない）。 */
function toDataAccessError(cause: unknown): DataAccessError {
  return cause instanceof DataAccessError ? cause : new DataAccessError('Unexpected', FORMAT_ERROR_MESSAGE, cause);
}

/** 契約の外枠（`api_version`）を確認し、トップレベルのオブジェクトを返す。 */
function readRoot(data: unknown): JsonRecord {
  const root = asRecord(data, '応答');
  if (asInteger(root['api_version'], 'api_version') !== SUPPORTED_API_VERSION) {
    throw new FormatError(`api_version が想定（${SUPPORTED_API_VERSION}）と異なります`);
  }
  return root;
}

/** ドメインの値の検証で出る例外を `FormatError`（位置だけ）にする。 */
function parsed<T>(path: string, build: () => T): T {
  try {
    return build();
  } catch (error) {
    if (error instanceof DomainValidationError) {
      throw new FormatError(`${path} の値が正しくありません`);
    }
    throw error;
  }
}

function summaryOf(value: unknown, index: number): PracticeSessionSummary {
  const path = `sessions[${index}]`;
  const raw = asRecord(value, path);
  const count = (key: string): number => {
    const n = asInteger(raw[key], `${path}.${key}`);
    if (n < 0) {
      throw new FormatError(`${path}.${key} が負の数です`);
    }
    return n;
  };
  const name = PracticeSessionName.parse(asString(raw['name'], `${path}.name`));
  const date = PracticeDate.parse(asString(raw['date'], `${path}.date`));
  if (!name.ok || !date.ok) {
    throw new FormatError(`${path} の名前または日付が正しくありません`);
  }
  return {
    id: parsed(`${path}.id`, () => PracticeSessionId.of(asString(raw['id'], `${path}.id`))),
    name: name.value,
    date: date.value,
    memberCount: count('member_count'),
    roundCount: count('round_count'),
    scoredMatchCount: count('scored_match_count'),
    updatedAt: asDate(raw['updated_at'], `${path}.updated_at`),
  };
}

/** 通算成績の1行。読めない行は null。 */
function recordOf(value: unknown): ScoredMatchRecord | null {
  if (!Array.isArray(value) || value.length !== RECORD_LENGTH) {
    return null;
  }
  const names = value.slice(0, NAME_COUNT);
  const [scoreA, scoreB] = value.slice(NAME_COUNT) as unknown[];
  const isScore = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= MAX_SCORE;
  if (!names.every((n) => typeof n === 'string' && n !== '') || !isScore(scoreA) || !isScore(scoreB)) {
    return null;
  }
  return { names: names as unknown as ScoredMatchRecord['names'], scoreA, scoreB };
}

/**
 * アップロード済みの練習会の応答（RPC の JSON）をドメインの型に変換する。純粋（ログ出力を除く）。
 * 形式不正は `DataAccessError(Unexpected)`（原因は位置だけ。値は含めない）。
 */
export class PracticeSessionMapper {
  constructor(private readonly logger: Logger) {}

  /**
   * `{ api_version: 1, sessions: [...] }` を練習会の一覧にする。
   * @throws {DataAccessError} 形式不正・版数の不一致（kind: Unexpected）
   */
  toSummaries(data: unknown): PracticeSessionSummary[] {
    try {
      return asArray(readRoot(data)['sessions'], 'sessions').map((item, index) => summaryOf(item, index));
    } catch (error) {
      throw toDataAccessError(error);
    }
  }

  /**
   * `{ api_version: 1, session: null | {...} }` を練習会にする。無ければ null。
   * @throws {DataAccessError} 形式不正・保存形式として復元できない・ID の不一致（kind: Unexpected）
   */
  toSession(data: unknown): PracticeSession | null {
    try {
      const session = readRoot(data)['session'];
      if (session === null) {
        return null;
      }
      const raw = asRecord(session, 'session');
      const restored = PracticeSessionJson.fromJson(raw['payload']);
      if (!restored.ok) {
        throw new FormatError(`session.payload を復元できません（${restored.error.path}: ${restored.error.code}）`);
      }
      if (restored.value.id.value !== asString(raw['id'], 'session.id')) {
        throw new FormatError('session.id と payload の ID が一致しません');
      }
      return restored.value;
    } catch (error) {
      throw toDataAccessError(error);
    }
  }

  /**
   * `{ api_version: 1, records: [[a1, a2, b1, b2, scoreA, scoreB], ...] }` を通算成績の元データにする。
   * 範囲外・形式不正の行は、読み込み全体を失敗にせずその行だけ捨てる（捨てた件数はログに出す）。
   * @throws {DataAccessError} 外枠の形式不正・版数の不一致（kind: Unexpected）
   */
  toRecords(data: unknown): ScoredMatchRecord[] {
    let rows: readonly unknown[];
    try {
      rows = asArray(readRoot(data)['records'], 'records');
    } catch (error) {
      throw toDataAccessError(error);
    }
    const records = rows.map(recordOf).filter((record): record is ScoredMatchRecord => record !== null);
    if (records.length !== rows.length) {
      this.logger.warning(`通算成績の元データのうち ${rows.length - records.length} 件を、形式が正しくないため捨てました`);
    }
    return records;
  }
}
