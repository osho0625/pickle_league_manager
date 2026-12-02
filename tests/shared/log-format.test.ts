import { describe, expect, it } from 'vitest';
import { formatLogLine, redactSecrets } from '@/shared/log-format';

const SECRET_KEY = 'sb_secret_AbC123_xyz-9';
const JWT = 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0In0.c2lnbmF0dXJl';

describe('formatLogLine', () => {
  it('formatLogLine_withInfoMessage_matchesDesignExample', () => {
    const line = formatLogLine(new Date('2026-11-30T14:20:00.000Z'), 'INFO', 'admin/upload', '試合表の取込を開始');
    expect(line).toBe('[2026-11-30T14:20:00.000Z] [INFO] admin/upload: 試合表の取込を開始');
  });

  it.each(['DEBUG', 'INFO', 'WARNING', 'ERROR'] as const)('formatLogLine_with%sLevel_embedsLevelInBrackets', (level) => {
    const line = formatLogLine(new Date('2026-01-02T03:04:05.006Z'), level, 'm', 'x');
    expect(line).toBe(`[2026-01-02T03:04:05.006Z] [${level}] m: x`);
  });

  it('formatLogLine_withSecretKeyInMessage_redactsMessage', () => {
    const line = formatLogLine(new Date('2026-11-30T14:20:00.000Z'), 'ERROR', 'infra/client', `key=${SECRET_KEY}`);
    expect(line).toBe('[2026-11-30T14:20:00.000Z] [ERROR] infra/client: key=[REDACTED]');
    expect(line).not.toContain(SECRET_KEY);
  });

  it('formatLogLine_withInvalidDate_usesFallbackTimestampWithoutThrowing', () => {
    const line = formatLogLine(new Date(Number.NaN), 'WARNING', 'm', 'msg');
    expect(line).toBe('[0000-00-00T00:00:00.000Z] [WARNING] m: msg');
  });

  it('formatLogLine_withEmptyMessage_keepsTrailingSeparator', () => {
    const line = formatLogLine(new Date('2026-11-30T00:00:00.000Z'), 'INFO', 'm', '');
    expect(line).toBe('[2026-11-30T00:00:00.000Z] [INFO] m: ');
  });
});

describe('redactSecrets', () => {
  it('redactSecrets_withSecretKey_replacesWithMarker', () => {
    expect(redactSecrets(`token ${SECRET_KEY} end`)).toBe('token [REDACTED] end');
  });

  it('redactSecrets_withJwt_replacesWithMarker', () => {
    expect(redactSecrets(`Bearer ${JWT}`)).toBe('Bearer [REDACTED]');
  });

  it('redactSecrets_withPlainText_returnsUnchanged', () => {
    const text = '通常の文章です sb_publishable_abc eyJ だけ';
    expect(redactSecrets(text)).toBe(text);
  });

  it('redactSecrets_withMultipleOccurrences_replacesAll', () => {
    const text = `${SECRET_KEY} / ${JWT} / ${SECRET_KEY}`;
    expect(redactSecrets(text)).toBe('[REDACTED] / [REDACTED] / [REDACTED]');
  });

  it('redactSecrets_withEmptyString_returnsEmptyString', () => {
    expect(redactSecrets('')).toBe('');
  });

  it('redactSecrets_withJwtMissingThirdSegment_keepsText', () => {
    const text = 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0In0';
    expect(redactSecrets(text)).toBe(text);
  });
});
