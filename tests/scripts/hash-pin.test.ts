import bcrypt from 'bcryptjs';
import { describe, expect, it } from 'vitest';
import { buildSetDevPinSql, buildSetTeamPinSql, hashPin, pinIssue } from '../../scripts/lib/hash-pin.mjs';
import { buildSql } from '../../scripts/print-set-dev-pin-sql.mjs';

// 試験用の架空の PIN（実運用の値ではない）。
const TEST_PIN = 'test-pin-for-unit-only';

describe('pinIssue', () => {
  it('pinIssue_with8Chars_returnsNull', () => {
    expect(pinIssue('a'.repeat(8))).toBeNull();
  });

  it('pinIssue_with64Chars_returnsNull', () => {
    expect(pinIssue('a'.repeat(64))).toBeNull();
  });

  it('pinIssue_with7Chars_returnsTooShort', () => {
    expect(pinIssue('a'.repeat(7))).toBe('TOO_SHORT');
  });

  it('pinIssue_with65Chars_returnsTooLong', () => {
    expect(pinIssue('a'.repeat(65))).toBe('TOO_LONG');
  });

  it('pinIssue_withControlChar_returnsControlChar', () => {
    expect(pinIssue(`abcdefg\nh`)).toBe('CONTROL_CHAR');
  });

  it.each([undefined, null, '', 123])('pinIssue_withMissing(%s)_returnsMissing', (value) => {
    expect(pinIssue(value)).toBe('MISSING');
  });
});

describe('hashPin', () => {
  it('hashPin_withValidPin_returnsBcrypt2aCost10Hash', () => {
    const hash = hashPin(TEST_PIN);
    expect(hash).toMatch(/^\$2a\$10\$[./A-Za-z0-9]{53}$/);
    expect(bcrypt.compareSync(TEST_PIN, hash)).toBe(true);
    expect(bcrypt.compareSync('wrong-pin-value', hash)).toBe(false);
  });

  it('hashPin_calledTwice_returnsDifferentHashesBySalt', () => {
    expect(hashPin(TEST_PIN)).not.toBe(hashPin(TEST_PIN));
  });

  it('hashPin_withInvalidPin_throwsWithoutPinValue', () => {
    const bad = 'short';
    expect(() => hashPin(bad)).toThrow(/TOO_SHORT/);
    try {
      hashPin(bad);
    } catch (error) {
      expect((error as Error).message).not.toContain(bad);
    }
  });
});

describe('buildSetDevPinSql / buildSetTeamPinSql', () => {
  const hash = hashPin(TEST_PIN);

  it('buildSetDevPinSql_returnsOneLineSelect', () => {
    expect(buildSetDevPinSql(hash)).toBe(`select private.set_dev_pin_hash('${hash}');`);
  });

  it('buildSetTeamPinSql_withValidTeamId_returnsOneLineSelect', () => {
    expect(buildSetTeamPinSql('kpc-yokohama', hash)).toBe(`select private.set_team_pin_hash('kpc-yokohama', '${hash}');`);
  });

  it.each(["x'; drop table teams;--", 'AB', 'a', '-abc', ''])('buildSetTeamPinSql_withInvalidTeamId(%s)_throws', (teamId) => {
    expect(() => buildSetTeamPinSql(teamId, hash)).toThrow();
  });

  it("buildSetDevPinSql_withNonHash_throws", () => {
    expect(() => buildSetDevPinSql("x'); drop table t;--")).toThrow();
  });
});

describe('buildSql', () => {
  it('buildSql_withoutOperator_usesDevPinValue', () => {
    const sql = buildSql([], { DEV_PIN_VALUE: TEST_PIN });
    expect(sql).toMatch(/^select private\.set_dev_pin_hash\('\$2a\$10\$[./A-Za-z0-9]{53}'\);$/);
    expect(sql).not.toContain(TEST_PIN);
  });

  it('buildSql_withOperator_usesAdminPinValueAndIgnoresDevPin', () => {
    const sql = buildSql(['--operator', 'kpc-yokohama'], { ADMIN_PIN_VALUE: TEST_PIN });
    expect(sql).toMatch(/^select private\.set_team_pin_hash\('kpc-yokohama', '\$2a\$10\$/);
    expect(() => buildSql(['--operator', 'kpc-yokohama'], { DEV_PIN_VALUE: TEST_PIN })).toThrow(/ADMIN_PIN_VALUE/);
  });

  it('buildSql_withMissingEnv_throwsWithoutValue', () => {
    expect(() => buildSql([], {})).toThrow(/DEV_PIN_VALUE/);
  });

  it('buildSql_withOperatorWithoutTeamId_throws', () => {
    expect(() => buildSql(['--operator'], { ADMIN_PIN_VALUE: TEST_PIN })).toThrow(/チームID/);
  });
});
