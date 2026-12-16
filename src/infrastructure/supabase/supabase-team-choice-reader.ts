import type { SupabaseClient } from '@supabase/supabase-js';
import { DataAccessError } from '@/domain/errors/data-access-error';
import type { TeamChoiceReader } from '@/domain/ports/team-choice-reader';
import { Team } from '@/domain/team/team';
import { TeamDisplayName } from '@/domain/team/team-display-name';
import { TeamDisplayNameError } from '@/domain/team/team-errors';
import { TeamId } from '@/domain/team/team-id';
import { asArray, asRecord, asString, FormatError } from './json-reader';
import { executeReadQuery } from './read-query';
import type { SupabaseErrorTranslator } from './supabase-error-translator';

const TEAM_CHOICES_RPC = 'list_team_choices';

/** 要素1件をチームに写す。値は例外のメッセージに入れない（項目の位置だけ）。 */
function toTeamChoice(item: unknown, index: number): Team {
  const row = asRecord(item, `list_team_choices.teams[${index}]`);
  const id = TeamId.tryCreate(asString(row['id'], 'team.id'));
  if (id === null) {
    throw new FormatError('team.id の形式が正しくありません');
  }
  const rawName = asString(row['display_name'], 'team.display_name');
  try {
    return Team.of(id, TeamDisplayName.create(rawName));
  } catch (cause) {
    if (cause instanceof TeamDisplayNameError) {
      throw new FormatError('team.display_name の形式が正しくありません');
    }
    throw cause;
  }
}

/**
 * `list_team_choices` の応答を、チームの配列（サーバーの並びのまま）に写す。
 * 1件でも不正なら全体を失敗にする（部分的な一覧は誤った選択につながるため）。
 * @param data RPC の応答（`{ ok: true, teams: [...] }`）
 * @returns チームの配列。0件は空の配列
 * @throws {FormatError} `ok` が true でない・`teams` が配列でない・要素の形式不正
 */
export function toTeamChoices(data: unknown): readonly Team[] {
  const root = asRecord(data, 'list_team_choices');
  if (root['ok'] !== true) {
    throw new FormatError('list_team_choices.ok が true ではありません');
  }
  return asArray(root['teams'], 'list_team_choices.teams').map((item, index) => toTeamChoice(item, index));
}

/** `TeamChoiceReader` の Supabase 実装。`list_team_choices`（SECURITY DEFINER）を1回呼ぶ。 */
export class SupabaseTeamChoiceReader implements TeamChoiceReader {
  constructor(
    private readonly client: SupabaseClient,
    private readonly translator: SupabaseErrorTranslator,
    private readonly options: { readonly requestTimeoutMs: number },
  ) {}

  /**
   * チームの一覧を読む。
   * @returns 作成日時の古い順（同じなら ID の昇順）のチーム。なければ空の配列
   * @throws {DataAccessError} 通信・タイムアウト・停止・形式不正
   */
  async list(): Promise<readonly Team[]> {
    const data = await executeReadQuery(this.translator, TEAM_CHOICES_RPC, this.options.requestTimeoutMs, (signal) =>
      this.client.rpc(TEAM_CHOICES_RPC).abortSignal(signal),
    );
    try {
      return toTeamChoices(data);
    } catch (cause) {
      if (cause instanceof FormatError) {
        throw new DataAccessError('Unexpected', 'list_team_choices の応答の形式が正しくありません', cause);
      }
      throw cause;
    }
  }
}
