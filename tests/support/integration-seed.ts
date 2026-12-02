import type { SupabaseClient } from '@supabase/supabase-js';
import { SupabaseClientFactory } from '@/infrastructure/supabase/supabase-client-factory';
import type { IntegrationEnvironment } from './integration-environment';
import { IntegrationSeeder } from './integration-seeder';

/**
 * 統合試験の共通の準備（試験データの内容・投入）。Node と実ブラウザのどちらの統合試験からも使えるよう、
 * 環境変数の読み取り（Node 専用）はここに含めない。
 */

/** 統合試験が作るイベントの内容（試験の期待値にも使う）。 */
export const SEEDED_ROSTER = {
  team1: ['山田', '佐藤', '鈴木', '高橋'],
  team2: ['田中', '伊藤', '渡辺', '中村', '小林'],
} as const;

/** 試合表（ラウンド2のコートBの4枠目が OPEN）。 */
export const SEEDED_MATCHES = [
  { round: 1, court: 'A', slots: ['山田', '佐藤', '鈴木', '高橋'] },
  { round: 1, court: 'B', slots: ['田中', '伊藤', '渡辺', '中村'] },
  { round: 2, court: 'A', slots: ['山田', '鈴木', '田中', '渡辺'] },
  { round: 2, court: 'B', slots: ['佐藤', '高橋', '伊藤', null] },
  { round: 3, court: 'A', slots: ['山田', '伊藤', '佐藤', '中村'] },
  { round: 3, court: 'B', slots: ['鈴木', '田中', '高橋', '渡辺'] },
] as const;

/** 統合試験の共通の準備: 環境・クライアント・試験データ投入。 */
export interface IntegrationContext {
  readonly environment: IntegrationEnvironment;
  readonly client: SupabaseClient;
  readonly seeder: IntegrationSeeder;
}

/** 接続情報から、公開キーのクライアントと試験データ投入口を作る。 */
export function createContext(environment: IntegrationEnvironment): IntegrationContext {
  const client = SupabaseClientFactory.create({ url: environment.url, publishableKey: environment.publishableKey });
  return { environment, client, seeder: new IntegrationSeeder(client, environment.adminPin) };
}

/**
 * 試験用のイベント（設定・名簿・試合表・現在ラウンド2）を作る。同じ試験を繰り返しても衝突しないよう、毎回新しい ID を使う。
 * @param withMatches false なら試合表を入れない
 * @returns 作ったイベントの ID
 */
export async function seedEvent(context: IntegrationContext, name: string, withMatches: boolean): Promise<string> {
  const eventId = crypto.randomUUID();
  const { seeder } = context;
  await seeder.createEvent(eventId, name);
  await seeder.updateSettings(eventId, { name, team1: 'BAY', team2: 'KPC', startTime: '19:25', matchMinutes: 8, courtCount: 2 });
  await seeder.replaceRoster(eventId, SEEDED_ROSTER.team1, SEEDED_ROSTER.team2);
  if (withMatches) {
    await seeder.replaceMatchTable(eventId, SEEDED_MATCHES);
    await seeder.setCurrentRound(eventId, 2);
  }
  return eventId;
}
