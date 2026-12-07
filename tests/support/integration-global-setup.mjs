import pg from 'pg';
import { loadEnv } from 'vite';
/**
 * 統合試験（integration・integration-browser）の開始前に、ローカルの使い捨て Supabase へ試験用チームを登録する（T-135）。
 * CI の db-test ジョブ（supabase start）だけで動く。次のどれかに当てはまれば何もしない（本番・共有の試験用DBには書かない）。
 * - SUPABASE_TEST_DB_URL が未設定（試験用チームは手元の試験用DBに手動で登録済みの前提）
 * - 接続先のホストが 127.0.0.1・localhost ではない
 * 登録するもの: チーム integration-test・integration-test-b と用途別の専用チーム（運営PINは SUPABASE_TEST_ADMIN_PIN。全チーム共通）、
 * SUPABASE_TEST_DEV_PIN が設定されていれば開発者PINのハッシュ。PIN・接続文字列は出力しない。繰り返し実行しても同じ状態になる。
 */
const TEAMS = [
  { id: 'integration-test', displayName: '統合試験A' },
  { id: 'integration-test-b', displayName: '統合試験B' },
  // 用途別の専用チーム（tests/support/integration-seed.ts の INTEGRATION_DEDICATED_TEAMS と同じID）。
  // チーム全体の状態（ロック・現在イベント・モード・PIN・通知）を変える試験が、並列の他の試験に干渉しないようにする。
  { id: 'integration-test-lock', displayName: '統合試験 ロック' },
  { id: 'integration-test-notify', displayName: '統合試験 通知' },
  { id: 'integration-test-wksp', displayName: '統合試験 編集対象' },
  { id: 'integration-test-iso-a', displayName: '統合試験 分離A' },
  { id: 'integration-test-iso-b', displayName: '統合試験 分離B' },
  { id: 'integration-test-mode-a', displayName: '統合試験 モードA' },
  { id: 'integration-test-mode-b', displayName: '統合試験 モードB' },
  { id: 'integration-test-token-a', displayName: '統合試験 トークンA' },
  { id: 'integration-test-token-b', displayName: '統合試験 トークンB' },
  { id: 'integration-test-viewer-sync', displayName: '統合試験 閲覧同期' },
  { id: 'integration-test-viewer-ui', displayName: '統合試験 閲覧画面' },
  { id: 'integration-test-admin-ui', displayName: '統合試験 運営画面' },
  { id: 'integration-test-practice', displayName: '統合試験 練習' },
];
const LOCAL_HOSTS = new Set(['127.0.0.1', 'localhost']);
export default async function setup() {
  const fileValues = loadEnv('test', process.cwd(), 'SUPABASE_TEST_');
  const read = (name) => (process.env[name] ?? fileValues[name] ?? '').trim();
  const dbUrl = read('SUPABASE_TEST_DB_URL');
  if (dbUrl === '') {
    return;
  }
  if (!LOCAL_HOSTS.has(new URL(dbUrl).hostname)) {
    console.warn('統合試験の準備: 接続先がローカルではないため、試験用チームの自動登録を行いません');
    return;
  }
  const adminPin = read('SUPABASE_TEST_ADMIN_PIN');
  if (adminPin === '') {
    throw new Error('統合試験に必要な設定が不足しています: SUPABASE_TEST_ADMIN_PIN');
  }
  const client = new pg.Client({ connectionString: dbUrl });
  await client.connect();
  try {
    await client.query('begin');
    for (const team of TEAMS) {
      await client.query('insert into public.teams (id, display_name) values ($1, $2) on conflict (id) do nothing', [team.id, team.displayName]);
      await client.query(
        'insert into public.app_state (team_id) select $1::text where not exists (select 1 from public.app_state a where a.team_id = $1::text)',
        [team.id],
      );
      // 失敗回数・ロックも初期化される
      await client.query('select private.set_team_pin($1, $2)', [team.id, adminPin]);
    }
    const devPin = read('SUPABASE_TEST_DEV_PIN');
    if (devPin !== '') {
      await client.query("select private.set_dev_pin_hash(extensions.crypt($1, extensions.gen_salt('bf', 10)))", [devPin]);
    }
    await client.query('commit');
  } catch (error) {
    await client.query('rollback');
    throw error;
  } finally {
    await client.end();
  }
}
