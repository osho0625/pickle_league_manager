import { describe, expect, it } from 'vitest';
import { redactConnection } from '../../scripts/lib/redact-connection.mjs';

// テスト用の架空の接続文字列（実在の資格情報ではない）。
const URL_WITH_PASSWORD = 'postgresql://user.ref:p%40ss%2Fword@db.example.test:5432/postgres';

describe('redactConnection', () => {
  it('パスワード（URLエンコード済み）を *** にする', () => {
    const text = 'password p%40ss%2Fword is wrong';
    expect(redactConnection(text, URL_WITH_PASSWORD)).toBe('password *** is wrong');
  });

  it('パスワード（デコード後の生の文字列）も *** にする', () => {
    const text = 'password p@ss/word is wrong';
    expect(redactConnection(text, URL_WITH_PASSWORD)).toBe('password *** is wrong');
  });

  it('文中の接続文字列そのものを postgresql://*** にする', () => {
    const text = `connect failed: ${URL_WITH_PASSWORD} (timeout)`;
    expect(redactConnection(text, URL_WITH_PASSWORD)).toBe('connect failed: postgresql://*** (timeout)');
  });

  it('接続文字列が解釈できなくても、URL 形式の文字列は伏字にする', () => {
    const result = redactConnection('failed postgres://a:b@host/db', 'not a url');
    expect(result).toBe('failed postgresql://***');
  });

  it('パスワードが空の接続文字列では本文を変えない', () => {
    const text = 'nothing secret here';
    expect(redactConnection(text, 'postgresql://user@localhost:5432/postgres')).toBe(text);
  });
});
