import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  BackupConfigError,
  countLines,
  isUnderTemp,
  PRIVATE_TABLES,
  quoteIdent,
  readBackupConfig,
  REST_TABLES,
} from '../../scripts/lib/prod-backup.mjs';

const TEMP = tmpdir();
const NOW = new Date('2026-12-10T01:02:03.456Z');
// 値は試験用の架空のもの（本番の値ではない）。
const BASE_ENV = {
  PROD_DB_URL: 'postgresql://user:dummy-pass@db.example.invalid:5432/postgres',
  SUPABASE_URL: 'https://example.invalid',
  SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_dummy',
};

describe('isUnderTemp', () => {
  it('isUnderTemp_withChildOfTemp_returnsTrue', () => {
    expect(isUnderTemp(join(TEMP, 'pp-prod-backup-x'), TEMP)).toBe(true);
  });
  it.each([[TEMP], [resolve(TEMP, '..')], [resolve('dist')], [join(TEMP, '..', 'other')]])('isUnderTemp_with%s_returnsFalse', (target) => {
    expect(isUnderTemp(target, TEMP)).toBe(false);
  });
});

describe('readBackupConfig', () => {
  it('readBackupConfig_withValidEnv_returnsTimestampedDirUnderTemp', () => {
    const config = readBackupConfig(BASE_ENV, TEMP, NOW);
    expect(config.outDir).toBe(resolve(TEMP, 'pp-prod-backup-20261210-010203'));
    expect(config.dbUrl).toBe(BASE_ENV.PROD_DB_URL);
  });
  it('readBackupConfig_withMissingVariables_namesThemWithoutValues', () => {
    const env = { ...BASE_ENV, PROD_DB_URL: '' };
    expect(() => readBackupConfig(env, TEMP, NOW)).toThrow('PROD_DB_URL');
    expect(() => readBackupConfig({}, TEMP, NOW)).toThrow(BackupConfigError);
  });
  it('readBackupConfig_withInvalidDbUrl_failsWithoutEchoingTheValue', () => {
    const env = { ...BASE_ENV, PROD_DB_URL: 'not-a-url-with-secret-xyz' };
    try {
      readBackupConfig(env, TEMP, NOW);
      throw new Error('例外が送出されませんでした');
    } catch (error) {
      expect(error).toBeInstanceOf(BackupConfigError);
      expect((error as Error).message).not.toContain('secret-xyz');
    }
  });
  it('readBackupConfig_withHttpUrl_isRejected', () => {
    expect(() => readBackupConfig({ ...BASE_ENV, SUPABASE_URL: 'http://example.invalid' }, TEMP, NOW)).toThrow(BackupConfigError);
  });
  it('readBackupConfig_withSecretKey_isRejected', () => {
    expect(() => readBackupConfig({ ...BASE_ENV, SUPABASE_PUBLISHABLE_KEY: 'sb_secret_dummy' }, TEMP, NOW)).toThrow('秘密キー');
    const payload = Buffer.from(JSON.stringify({ role: 'service_role' })).toString('base64url');
    expect(() => readBackupConfig({ ...BASE_ENV, SUPABASE_PUBLISHABLE_KEY: `a.${payload}.c` }, TEMP, NOW)).toThrow('秘密キー');
  });
  it('readBackupConfig_withOutDirOutsideTemp_isRejected', () => {
    expect(() => readBackupConfig({ ...BASE_ENV, BACKUP_OUT_DIR: resolve('backup-out') }, TEMP, NOW)).toThrow('一時フォルダ');
  });
  it('readBackupConfig_withOutDirUnderTemp_usesIt', () => {
    const dir = join(TEMP, 'custom-backup');
    expect(readBackupConfig({ ...BASE_ENV, BACKUP_OUT_DIR: dir }, TEMP, NOW).outDir).toBe(dir);
  });
});

describe('補助関数と定数', () => {
  it('quoteIdent_withQuote_escapesIt', () => {
    expect(quoteIdent('a"b')).toBe('"a""b"');
  });
  it('countLines_withTables_returnsOnlyCounts', () => {
    expect(countLines({ events: [{ secret: 'x' }, {}], matches: [] })).toEqual(['events: 2件', 'matches: 0件']);
  });
  it('tables_include_practiceSessionsAndAdminPinHash', () => {
    expect(REST_TABLES).toEqual(['events', 'roster_members', 'matches', 'app_state', 'practice_sessions']);
    expect(PRIVATE_TABLES).toEqual(['admin_pin']);
  });
});

describe('scripts/backup-prod-json.mjs', () => {
  it('main_withoutEnvironment_exitsWith1AndNamesMissingVariables', () => {
    const env = { PATH: process.env['PATH'] ?? '', SystemRoot: process.env['SystemRoot'] ?? '' };
    const run = spawnSync(process.execPath, ['scripts/backup-prod-json.mjs'], { env, encoding: 'utf8' });
    expect(run.status).toBe(1);
    expect(run.stderr).toContain('PROD_DB_URL');
  });
  it('main_withDbUrlOutsideTempOutDir_exitsWith1BeforeConnecting', () => {
    const env = { ...BASE_ENV, BACKUP_OUT_DIR: resolve('backup-out'), PATH: process.env['PATH'] ?? '', SystemRoot: process.env['SystemRoot'] ?? '' };
    const run = spawnSync(process.execPath, ['scripts/backup-prod-json.mjs'], { env, encoding: 'utf8' });
    expect(run.status).toBe(1);
    expect(run.stderr).toContain('一時フォルダ');
    expect(run.stdout + run.stderr).not.toContain('dummy-pass');
  });
});