import { describe, expect, it } from 'vitest';
import { DEFAULT_LOG_LEVEL, LOG_LEVEL_WEIGHT, resolveLogLevel } from '@/shared/log-level';

describe('resolveLogLevel', () => {
  it.each([
    ['DEBUG', 'DEBUG'],
    ['INFO', 'INFO'],
    ['WARNING', 'WARNING'],
    ['ERROR', 'ERROR'],
  ] as const)('resolveLogLevel_withUpperCase%s_returnsSameLevel', (raw, expected) => {
    expect(resolveLogLevel(raw)).toBe(expected);
  });

  it('resolveLogLevel_withLowerCaseAndMixedCase_ignoresCase', () => {
    expect(resolveLogLevel('debug')).toBe('DEBUG');
    expect(resolveLogLevel('Error')).toBe('ERROR');
    expect(resolveLogLevel('wArNiNg')).toBe('WARNING');
  });

  it('resolveLogLevel_withWarn_returnsWarning', () => {
    expect(resolveLogLevel('WARN')).toBe('WARNING');
    expect(resolveLogLevel('warn')).toBe('WARNING');
  });

  it('resolveLogLevel_withSurroundingSpaces_trimsAndResolves', () => {
    expect(resolveLogLevel('  debug ')).toBe('DEBUG');
  });

  it('resolveLogLevel_withUndefined_returnsInfo', () => {
    expect(resolveLogLevel(undefined)).toBe('INFO');
  });

  it('resolveLogLevel_withEmptyString_returnsInfo', () => {
    expect(resolveLogLevel('')).toBe('INFO');
    expect(resolveLogLevel('   ')).toBe('INFO');
  });

  it('resolveLogLevel_withInvalidValue_returnsInfo', () => {
    expect(resolveLogLevel('VERBOSE')).toBe('INFO');
    expect(resolveLogLevel('3')).toBe('INFO');
  });

  it('resolveLogLevel_withProductionDefault_doesNotEnableDebug', () => {
    expect(DEFAULT_LOG_LEVEL).toBe('INFO');
    expect(LOG_LEVEL_WEIGHT[DEFAULT_LOG_LEVEL]).toBeGreaterThan(LOG_LEVEL_WEIGHT.DEBUG);
  });
});

describe('LOG_LEVEL_WEIGHT', () => {
  it('weight_ofEachLevel_matchesDesign', () => {
    expect(LOG_LEVEL_WEIGHT).toEqual({ DEBUG: 10, INFO: 20, WARNING: 30, ERROR: 40 });
  });
});
