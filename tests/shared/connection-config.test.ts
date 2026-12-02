import { describe, expect, it } from 'vitest';
import { ConfigurationError, readConnectionConfig } from '@/shared/connection-config';

const URL_VALUE = 'https://example-project.supabase.co';
const KEY_VALUE = 'sb_publishable_dummyvalue123';

function messageOf(action: () => unknown): string {
  try {
    action();
  } catch (error) {
    if (error instanceof ConfigurationError) {
      return error.message;
    }
    throw error;
  }
  throw new Error('例外が送出されませんでした');
}

describe('readConnectionConfig', () => {
  it('readConnectionConfig_withBothVariables_returnsConfig', () => {
    const config = readConnectionConfig({ VITE_SUPABASE_URL: URL_VALUE, VITE_SUPABASE_PUBLISHABLE_KEY: KEY_VALUE });
    expect(config).toEqual({ url: URL_VALUE, publishableKey: KEY_VALUE });
  });

  it('readConnectionConfig_withSurroundingSpaces_trimsValues', () => {
    const config = readConnectionConfig({
      VITE_SUPABASE_URL: `  ${URL_VALUE}\n`,
      VITE_SUPABASE_PUBLISHABLE_KEY: ` ${KEY_VALUE} `,
    });
    expect(config).toEqual({ url: URL_VALUE, publishableKey: KEY_VALUE });
  });

  it('readConnectionConfig_withMissingUrl_throwsConfigurationErrorNamingUrlOnly', () => {
    const message = messageOf(() => readConnectionConfig({ VITE_SUPABASE_PUBLISHABLE_KEY: KEY_VALUE }));
    expect(message).toBe('設定が不足しています: VITE_SUPABASE_URL');
  });

  it('readConnectionConfig_withMissingKey_throwsConfigurationErrorNamingKeyOnly', () => {
    const message = messageOf(() => readConnectionConfig({ VITE_SUPABASE_URL: URL_VALUE }));
    expect(message).toBe('設定が不足しています: VITE_SUPABASE_PUBLISHABLE_KEY');
  });

  it('readConnectionConfig_withBothMissing_listsBothVariableNames', () => {
    const message = messageOf(() => readConnectionConfig({}));
    expect(message).toBe('設定が不足しています: VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY');
  });

  it('readConnectionConfig_withWhitespaceOnlyValues_treatsAsMissing', () => {
    const message = messageOf(() => readConnectionConfig({ VITE_SUPABASE_URL: '   ', VITE_SUPABASE_PUBLISHABLE_KEY: '\t' }));
    expect(message).toContain('VITE_SUPABASE_URL');
    expect(message).toContain('VITE_SUPABASE_PUBLISHABLE_KEY');
  });

  it('readConnectionConfig_withEmptyUrlAndPresentKey_doesNotLeakKeyValueInMessage', () => {
    const message = messageOf(() => readConnectionConfig({ VITE_SUPABASE_URL: '', VITE_SUPABASE_PUBLISHABLE_KEY: KEY_VALUE }));
    expect(message).not.toContain(KEY_VALUE);
  });
});

describe('ConfigurationError', () => {
  it('constructor_withMessage_setsNameAndMessageAndIsError', () => {
    const error = new ConfigurationError('設定が不足しています: X');
    expect(error).toBeInstanceOf(Error);
    expect(error.name).toBe('ConfigurationError');
    expect(error.message).toBe('設定が不足しています: X');
  });
});
