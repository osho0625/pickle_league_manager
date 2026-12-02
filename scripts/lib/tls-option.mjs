/**
 * 試験用DBへの接続のTLS設定を決める。
 * ローカルは無効、リモートは証明書検証あり。
 * 検証できない環境（社内プロキシ等）だけ SUPABASE_TEST_DB_TLS_NO_VERIFY=1 で検証を外せる
 * （試験用DBに対してのみ使う逃げ道。本番には使わない）。
 * @param {string} connectionString 接続文字列
 * @param {Record<string, string | undefined>} env 環境変数
 * @returns {false | { rejectUnauthorized: boolean }}
 */
export function tlsOption(connectionString, env) {
  const host = new URL(connectionString).hostname;
  if (host === 'localhost' || host === '127.0.0.1') return false;
  return { rejectUnauthorized: env.SUPABASE_TEST_DB_TLS_NO_VERIFY !== '1' };
}
