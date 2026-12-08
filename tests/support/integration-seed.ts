import type { SupabaseClient } from '@supabase/supabase-js';
import { SupabaseClientFactory } from '@/infrastructure/supabase/supabase-client-factory';
import type { IntegrationEnvironment } from './integration-environment';
import { IntegrationSeeder } from './integration-seeder';

/**
 * 統合試験の共通の準備（試験データの内容・投入）。Node と実ブラウザのどちらの統合試験からも使えるよう、
 * 環境変数の読み取り（Node 専用）はここに含めない。
 */

/** 試験用DBに登録済みのチーム（CI は統合試験の globalSetup が作る。運営PINは両チーム共通で SUPABASE_TEST_ADMIN_PIN）。 */
export const TEST_TEAM_ID = 'integration-test';
/** 2チーム分離の試験で使う、もう1つの登録済みチーム。 */
export const TEST_TEAM_B_ID = 'integration-test-b';
/**
 * 共有の試験用チーム（TEST_TEAM_ID）に影響しないよう、ロック・現在イベント・モード・PIN・Realtime の通知数のように
 * チーム全体の状態を変える試験は、用途別の専用チームを使う（統合試験のファイルは並列に動き、同じチームを共有すると干渉するため）。
 * どれも CI は統合試験の globalSetup が作る（運営PINは TEST_TEAM_ID と共通）。
 */
export const INTEGRATION_DEDICATED_TEAMS = {
  /** 誤PINを5回続けてロックさせる試験（admin-session）。 */
  lock: 'integration-test-lock',
  /** 通知の件数を数える試験（Realtime）。 */
  notify: 'integration-test-notify',
  /** 編集対象・現在イベントを確かめる試験（AdminWorkspace）。 */
  workspace: 'integration-test-wksp',
  /** チーム分離の試験（A・B）。 */
  isolationA: 'integration-test-iso-a',
  isolationB: 'integration-test-iso-b',
  /** モード切替の試験（A・B）。 */
  modeA: 'integration-test-mode-a',
  modeB: 'integration-test-mode-b',
  /** トークン失効の試験（A・B。B は運営PINを一時的に再設定する）。 */
  tokenA: 'integration-test-token-a',
  tokenB: 'integration-test-token-b',
  /** 閲覧の同期（ViewerSyncService）・閲覧ページの試験。現在イベントを切り替える。 */
  viewerSync: 'integration-test-viewer-sync',
  viewerHandlers: 'integration-test-viewer-ui',
  /** 運営ページの操作の試験（ログイン・現在イベント・版数を使う。他のファイルと共有しない）。 */
  adminUi: 'integration-test-admin-ui',
  /** 練習の自動保存の試験。 */
  practice: 'integration-test-practice',
} as const;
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
  /** このコンテキストが運営として操作するチームのID。 */
  readonly teamId: string;
  readonly seeder: IntegrationSeeder;
}

/** 接続情報から、公開キーのクライアントと試験データ投入口を作る。 */
export function createContext(environment: IntegrationEnvironment, teamId: string = TEST_TEAM_ID): IntegrationContext {
  const client = SupabaseClientFactory.create({ url: environment.url, publishableKey: environment.publishableKey });
  return { environment, client, teamId, seeder: new IntegrationSeeder(client, teamId, environment.adminPin) };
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
  if (withMatches) {
    // 名簿は試合表と一緒にしか置き換えられない。team1 の後に team2 を並べた名簿で取り込む
    await seeder.importMatchTable(eventId, SEEDED_MATCHES, { members: [...SEEDED_ROSTER.team1, ...SEEDED_ROSTER.team2], absent: [] });
    await seeder.setCurrentRound(eventId, 2);
  }
  return eventId;
}
