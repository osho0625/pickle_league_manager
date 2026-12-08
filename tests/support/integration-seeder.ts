import type { SupabaseClient } from '@supabase/supabase-js';
/** 運営RPCの戻り（エンベロープ）。 */
interface Envelope {
  readonly ok: boolean;
  readonly code?: string;
  readonly roster_count?: number;
  readonly token?: string;
  readonly mode?: string;
}
/** 取込（新RPC）で名簿を指定するときの形（取込の Undo の復元と同じ。欠席者は名前と開始ラウンド）。 */
export interface ImportRosterSpec {
  readonly members: readonly string[];
  readonly absent: readonly { readonly name: string; readonly from_round: number }[];
}
/** 試合表の1コート分（スロットは null が OPEN）。 */
export interface SeedMatch {
  readonly round: number;
  readonly court: string;
  readonly slots: readonly (string | null)[];
}
/**
 * 統合試験で試験用DBへ試験用データを入れる。チームIDと運営PINで `team_login` してトークンを得て、運営RPCを公開キーで直接呼ぶ
 * （本番では使わない）。トークンはこの実体のメモリにだけ持ち、無効（TOKEN_INVALID）と返されたら一度だけ取り直す。
 */
export class IntegrationSeeder {
  private token: string | null = null;
  /** 名簿だけを差し替えるために、イベントごとに最後に取り込んだ試合表を覚える。 */
  private readonly tables = new Map<string, readonly SeedMatch[]>();
  constructor(
    private readonly client: SupabaseClient,
    private readonly teamId: string,
    private readonly pin: string,
  ) {}
  /** 現在のトークンを返す（なければログインして得る）。 */
  async currentToken(): Promise<string> {
    if (this.token === null) {
      const { data, error } = await this.client.rpc('team_login', { p_team_id: this.teamId, p_pin: this.pin });
      if (error !== null) {
        throw new Error(`試験データの準備に失敗しました: team_login (${error.code})`);
      }
      const envelope = data as Envelope;
      if (!envelope.ok || envelope.token === undefined) {
        throw new Error(`試験データの準備に失敗しました: team_login (${envelope.code ?? '不明'})。試験用チーム ${this.teamId} が登録されているか確認してください`);
      }
      this.token = envelope.token;
    }
    return this.token;
  }
  /** 運営RPCを呼び、期待された成功でなければ例外にする（PIN・トークンは含めない）。 */
  private async call(name: string, args: Record<string, unknown>): Promise<Envelope> {
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const { data, error } = await this.client.rpc(name, { p_token: await this.currentToken(), ...args });
      if (error !== null) {
        throw new Error(`試験データの準備に失敗しました: ${name} (${error.code})`);
      }
      const envelope = data as Envelope;
      if (envelope.ok) {
        return envelope;
      }
      if (envelope.code === 'TOKEN_INVALID' && attempt === 0) {
        this.token = null;
        continue;
      }
      throw new Error(`試験データの準備に失敗しました: ${name} (${envelope.code ?? '不明'})`);
    }
    throw new Error(`試験データの準備に失敗しました: ${name}`);
  }
  /** イベントを作る（同じ ID の再実行は作成済みとして成功する）。 */
  async createEvent(eventId: string, name: string): Promise<void> {
    await this.call('admin_create_event', { p_event_id: eventId, p_name: name });
  }
  /** 現在イベントにする。 */
  async setCurrentEvent(eventId: string): Promise<void> {
    await this.call('admin_set_current_event', { p_event_id: eventId });
  }
  /** チームの表示モード（練習・交流戦）を切り替える。 */
  async setMode(mode: 'practice' | 'match'): Promise<void> {
    await this.call('admin_set_mode', { p_mode: mode });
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
  /**
   * 名簿を置き換える。名簿は試合表と一緒にしか置き換えられないため、このイベントに最後に取り込んだ試合表を使い直す
   * （取り込んでいなければ例外）。名簿は team1 の後に team2 を並べた順で入る。
   */
  async replaceRoster(eventId: string, team1: readonly string[], team2: readonly string[]): Promise<void> {
    const matches = this.tables.get(eventId);
    if (matches === undefined) {
      throw new Error('試験データの準備に失敗しました: 名簿の置換には先に試合表の取込が必要です');
    }
    await this.importMatchTable(eventId, matches, { members: [...team1, ...team2], absent: [] });
  }
  /** 試合表を置き換える（名簿は試合表の登場順で作り直される）。 */
  async replaceMatchTable(eventId: string, matches: readonly SeedMatch[]): Promise<void> {
    await this.importMatchTable(eventId, matches);
  }
  /**
   * 試合表を `admin_import_match_table` で取り込む。名簿を指定しなければ、試合表の登場順で名簿が作られる（欠席者なし）。
   * @returns DB が保存した名簿の人数（`roster_count`）
   */
  async importMatchTable(eventId: string, matches: readonly SeedMatch[], roster?: ImportRosterSpec): Promise<number> {
    const args: Record<string, unknown> = { p_event_id: eventId, p_matches: matches };
    if (roster !== undefined) {
      args['p_roster'] = roster;
    }
    const envelope = await this.call('admin_import_match_table', args);
    if (envelope.roster_count === undefined) {
      throw new Error('試験データの準備に失敗しました: admin_import_match_table (roster_count がありません)');
    }
    this.tables.set(eventId, matches);
    return envelope.roster_count;
  }
  /** 現在ラウンドを設定する。 */
  async setCurrentRound(eventId: string, round: number): Promise<void> {
    await this.call('admin_set_current_round', { p_event_id: eventId, p_round: round });
  }
}
