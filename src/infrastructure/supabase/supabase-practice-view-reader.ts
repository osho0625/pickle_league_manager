import type { SupabaseClient } from '@supabase/supabase-js';
import { DataAccessError } from '@/domain/errors/data-access-error';
import type {
  PracticeView,
  PracticeViewMatch,
  PracticeViewMember,
  PracticeViewReader,
  PracticeViewRound,
} from '@/domain/ports/practice-view-reader';
import { PlayDate } from '@/domain/practice/play-date';
import type { TeamId } from '@/domain/team/team-id';
import { asArray, asInteger, asRecord, asString, FormatError } from './json-reader';
import { genderOfCode, matchNamesOfRow, matchResultOfRow, standingOfRow } from './practice-row-mapper';
import { executeReadQuery } from './read-query';
import type { SupabaseErrorTranslator } from './supabase-error-translator';

const VIEW_RPC = 'get_practice_view';

function toMember(item: unknown, path: string): PracticeViewMember {
  const row = asRecord(item, path);
  return {
    name: asString(row['name'], `${path}.name`),
    gender: genderOfCode(row['gender']),
    participating: row['participating'] === true,
  };
}

function toMatch(item: unknown, path: string): PracticeViewMatch {
  const row = asRecord(item, path);
  return {
    court: asInteger(row['court'], `${path}.court`),
    names: matchNamesOfRow(row, path),
    result: matchResultOfRow(row, path),
  };
}

function toRound(item: unknown, path: string): PracticeViewRound {
  const row = asRecord(item, path);
  return {
    roundNumber: asInteger(row['round_no'], `${path}.round_no`),
    courtCount: asInteger(row['court_count'], `${path}.court_count`),
    restNames: asArray(row['rest_names'], `${path}.rest_names`).map((n, i) => asString(n, `${path}.rest_names[${i}]`)),
    matches: asArray(row['matches'], `${path}.matches`).map((m, i) => toMatch(m, `${path}.matches[${i}]`)),
  };
}

/**
 * `get_practice_view` の応答を `PracticeView` に写す。
 * @throws {FormatError} 形式不正（`ok` が真でない応答を含む）
 */
export function toPracticeView(data: unknown): PracticeView {
  const root = asRecord(data, VIEW_RPC);
  if (root['ok'] !== true) {
    throw new FormatError(`${VIEW_RPC} が成功を返しませんでした`);
  }
  const today = PlayDate.parse(asString(root['today'], 'today'));
  if (!today.ok) {
    throw new FormatError('today が日付として読めません');
  }
  const current = root['current_round'];
  return {
    today: today.value,
    members: asArray(root['members'], 'members').map((m, i) => toMember(m, `members[${i}]`)),
    currentRound: current === null || current === undefined ? null : toRound(current, 'current_round'),
    todayRounds: asArray(root['today_rounds'], 'today_rounds').map((r, i) => toRound(r, `today_rounds[${i}]`)),
    standings: asArray(root['standings'], 'standings').map((s, i) => standingOfRow(asRecord(s, `standings[${i}]`), `standings[${i}]`)),
  };
}

/** `PracticeViewReader` の Supabase 実装。`get_practice_view` を1回呼ぶ。 */
export class SupabasePracticeViewReader implements PracticeViewReader {
  constructor(
    private readonly client: SupabaseClient,
    private readonly translator: SupabaseErrorTranslator,
    private readonly options: { readonly requestTimeoutMs: number },
  ) {}

  /**
   * チームの公開用の練習データを読む。
   * @throws {DataAccessError} 通信・タイムアウト・停止・形式不正
   */
  async read(team: TeamId): Promise<PracticeView> {
    const data = await executeReadQuery(this.translator, VIEW_RPC, this.options.requestTimeoutMs, (signal) =>
      this.client.rpc(VIEW_RPC, { p_team_id: team.value }).abortSignal(signal),
    );
    try {
      return toPracticeView(data);
    } catch (cause) {
      if (cause instanceof FormatError) {
        throw new DataAccessError('Unexpected', `${VIEW_RPC} の応答の形式が正しくありません`, cause);
      }
      throw cause;
    }
  }
}