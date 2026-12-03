import type { SupabaseClient } from '@supabase/supabase-js';

/** 運営RPCの戻り（エンベロープ）。 */
interface Envelope {
  readonly ok: boolean;
  readonly code?: string;
  readonly roster_count?: number;
}
/** 取込（新RPC）で名簿を指定するときの形（取込の Undo の復元と同じ。欠席者は名前と開始ラウンド）。 */
export interface ImportRosterSpec {
  readonly members: readonly string[];
  readonly absent: readonly { readonly name: string; readonly from_round: number }[];
}

/** 統合試験で試験用DBへ試験用データを入れる（運営RPCを公開キー＋試験用PINで直接呼ぶ。本番では使わない）。 */
export class IntegrationSeeder {
  constructor(
    private readonly client: SupabaseClient,
    private readonly pin: string,
  ) {}

  /** 運営RPCを呼び、期待された成功でなければ例外にする（PINは含めない）。 */
  private async call(name: string, args: Record<string, unknown>): Promise<Envelope> {
    const { data, error } = await this.client.rpc(name, { p_pin: this.pin, ...args });
    if (error !== null) {
      throw new Error(`試験データの準備に失敗しました: ${name} (${error.code})`);
    }
    const envelope = data as Envelope;
    if (!envelope.ok) {
      throw new Error(`試験データの準備に失敗しました: ${name} (${envelope.code ?? '不明'})`);
    }
    return envelope;
  }

  /** イベントを作る（同じ ID の再実行は作成済みとして成功する）。 */
  async createEvent(eventId: string, name: string): Promise<void> {
    await this.call('admin_create_event', { p_event_id: eventId, p_name: name });
  }

  /** 現在イベントにする。 */
  async setCurrentEvent(eventId: string): Promise<void> {
    await this.call('admin_set_current_event', { p_event_id: eventId });
  }

  /** 設定を保存する。 */
  async updateSettings(
    eventId: string,
    settings: { name: string; team1: string; team2: string; startTime: string; matchMinutes: number; courtCount: number },
  ): Promise<void> {
    await this.call('admin_update_event_settings', {
      p_event_id: eventId,
      p_name: settings.name,
      p_team1_name: settings.team1,
      p_team2_name: settings.team2,
      p_start_time: settings.startTime,
      p_match_minutes: settings.matchMinutes,
      p_court_count: settings.courtCount,
    });
  }

  /** 名簿を置き換える。 */
  async replaceRoster(eventId: string, team1: readonly string[], team2: readonly string[]): Promise<void> {
    await this.call('admin_replace_roster', { p_event_id: eventId, p_team1: team1, p_team2: team2 });
  }

  /** 試合表を置き換える。 */
  async replaceMatchTable(
    eventId: string,
    matches: readonly { round: number; court: string; slots: readonly (string | null)[] }[],
  ): Promise<void> {
    await this.call('admin_replace_match_table', { p_event_id: eventId, p_matches: matches });
  }

  /**
   * 試合表を新RPC `admin_import_match_table` で取り込む。名簿を指定しなければ、試合表の登場順で名簿が作られる（欠席者なし）。
   * 旧RPC（`replaceRoster`・`replaceMatchTable`）は残る限りそのまま使える。
   * @returns DB が保存した名簿の人数（`roster_count`）
   */
  async importMatchTable(
    eventId: string,
    matches: readonly { round: number; court: string; slots: readonly (string | null)[] }[],
    roster?: ImportRosterSpec,
  ): Promise<number> {
    const args: Record<string, unknown> = { p_event_id: eventId, p_matches: matches };
    if (roster !== undefined) {
      args['p_roster'] = roster;
    }
    const envelope = await this.call('admin_import_match_table', args);
    if (envelope.roster_count === undefined) {
      throw new Error('試験データの準備に失敗しました: admin_import_match_table (roster_count がありません)');
    }
    return envelope.roster_count;
  }
  /** 現在ラウンドを設定する。 */
  async setCurrentRound(eventId: string, round: number): Promise<void> {
    await this.call('admin_set_current_round', { p_event_id: eventId, p_round: round });
  }
}
