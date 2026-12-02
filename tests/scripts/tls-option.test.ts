import { describe, expect, it } from 'vitest';
import { tlsOption } from '../../scripts/lib/tls-option.mjs';

const REMOTE = 'postgresql://user:secret@db.example.test:5432/postgres';

describe('tlsOption', () => {
  it('リモートは証明書検証ありで接続する', () => {
    expect(tlsOption(REMOTE, {})).toEqual({ rejectUnauthorized: true });
  });

  it('SUPABASE_TEST_DB_TLS_NO_VERIFY=1 のときだけ証明書検証を外す', () => {
    expect(tlsOption(REMOTE, { SUPABASE_TEST_DB_TLS_NO_VERIFY: '1' })).toEqual({ rejectUnauthorized: false });
    expect(tlsOption(REMOTE, { SUPABASE_TEST_DB_TLS_NO_VERIFY: '0' })).toEqual({ rejectUnauthorized: true });
    expect(tlsOption(REMOTE, { SUPABASE_TEST_DB_TLS_NO_VERIFY: 'true' })).toEqual({ rejectUnauthorized: true });
  });

  it('localhost と 127.0.0.1 は TLS を使わない', () => {
    expect(tlsOption('postgresql://postgres:postgres@localhost:54322/postgres', {})).toBe(false);
    expect(tlsOption('postgresql://postgres:postgres@127.0.0.1:54322/postgres', {})).toBe(false);
  });

  it('接続文字列が不正なら例外にする（黙って検証を外さない）', () => {
    expect(() => tlsOption('not a url', {})).toThrow();
  });
});
