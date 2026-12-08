import type { PracticeChange, PracticeRpcName } from '@/application/admin/ports/practice-change';

/** 送信する RPC 名と引数。 */
export interface PracticeRpcCall {
  readonly fn: string;
  readonly params: Record<string, unknown>;
}

const GENDER_CODE: Readonly<Record<string, string>> = { MALE: 'M', FEMALE: 'F', UNSET: 'U' };

type Args = PracticeChange['args'];

function text(args: Args, key: string): string {
  const value = args[key];
  return typeof value === 'string' ? value : '';
}

function numberOrNull(args: Args, key: string): number | null {
  const value = args[key];
  return typeof value === 'number' ? value : null;
}

function list(args: Args, key: string): readonly unknown[] {
  const value = args[key];
  return Array.isArray(value) ? (value as unknown[]) : [];
}

function record(value: unknown): Args {
  return typeof value === 'object' && value !== null ? (value as Args) : {};
}

/** 名簿の1人（id・name・gender・position）。参加状態・設定は送らない（サーバーが保持する）。 */
function memberPayload(args: Args): Record<string, unknown> {
  return {
    id: text(args, 'memberId'),
    name: text(args, 'name'),
    gender: GENDER_CODE[text(args, 'gender')] ?? 'U',
    position: numberOrNull(args, 'position') ?? 0,
  };
}

function matchPayload(item: unknown): Record<string, unknown> {
  const match = record(item);
  return {
    id: text(match, 'id'),
    court: numberOrNull(match, 'court'),
    p1a: text(match, 'p1a'),
    p1b: text(match, 'p1b'),
    p2a: text(match, 'p2a'),
    p2b: text(match, 'p2b'),
    score1: numberOrNull(match, 'score1'),
    score2: numberOrNull(match, 'score2'),
  };
}

/**
 * 練習の変更（PracticeChange）を RPC 名と引数に直す（純粋）。
 * 畳み込み用の `roundKey` は送らない。引数名は `p_token`・`p_member_id` など（禁止語を含めない）。
 */
export class PracticeRpcSerializer {
  /**
   * @param rpc 変更の種類
   * @param token 運営トークン
   * @param args PracticeChange.args
   */
  serialize(rpc: PracticeRpcName, token: string, args: Args): PracticeRpcCall {
    const p_token = token;
    switch (rpc) {
      case 'upsertMember':
        return { fn: 'practice_upsert_member', params: { p_token, p_member: memberPayload(args) } };
      case 'importMembers':
        return { fn: 'practice_import_members', params: { p_token, p_members: list(args, 'members').map((m) => memberPayload(record(m))) } };
      case 'deleteMember':
        return { fn: 'practice_delete_member', params: { p_token, p_member_id: text(args, 'memberId') } };
      case 'setParticipation':
        return { fn: 'practice_set_participation', params: { p_token, p_member_id: text(args, 'memberId'), p_participating: args['participating'] === true } };
      case 'setAllParticipation':
        return { fn: 'practice_set_all_participation', params: { p_token, p_participating: args['participating'] === true } };
      case 'setMatchups':
        return { fn: 'practice_set_matchups', params: { p_token, p_matchups: { ...record(args['allowed']) } } };
      case 'setMemberSettings':
        return {
          fn: 'practice_set_member_settings',
          params: {
            p_token,
            p_member_id: text(args, 'memberId'),
            p_settings: {
              allowed_pair_kinds: list(args, 'allowedPairKinds'),
              avoid_partners: list(args, 'avoidPair'),
              avoid_opponents: list(args, 'avoidOpponent'),
              fixed_partner: typeof args['fixedPartner'] === 'string' ? args['fixedPartner'] : null,
            },
          },
        };
      case 'saveRound':
        return {
          fn: 'practice_save_round',
          params: {
            p_token,
            p_round: {
              play_date: text(args, 'playDate'),
              round_no: numberOrNull(args, 'roundNo'),
              court_count: numberOrNull(args, 'courtCount'),
              rest_names: list(args, 'restNames'),
              matches: list(args, 'matches').map(matchPayload),
            },
          },
        };
      case 'setResult':
        return {
          fn: 'practice_set_result',
          params: { p_token, p_match_id: text(args, 'matchId'), p_score1: numberOrNull(args, 'score1'), p_score2: numberOrNull(args, 'score2') },
        };
      case 'clearResult':
        return { fn: 'practice_clear_result', params: { p_token, p_match_id: text(args, 'matchId') } };
    }
  }
}
