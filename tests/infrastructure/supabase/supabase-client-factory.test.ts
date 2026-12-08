import { describe, expect, it } from 'vitest';
import { ConfigurationError } from '@/shared/connection-config';
import { SupabaseClientFactory } from '@/infrastructure/supabase/supabase-client-factory';

const URL_VALUE = 'https://example-project.supabase.co';
const PUBLISHABLE_KEY = 'sb_publishable_dummy_key_for_unit_test_only';

/** 指定した role を持つ JWT 形式のキー（署名は検証対象外のため固定文字列）。 */
function jwtWithRole(role: string): string {
  const encode = (value: object): string => btoa(JSON.stringify(value)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({ iss: 'supabase', role })}.signature-part`;
}

function configErrorOf(config: { url: string; publishableKey: string }): ConfigurationError {
  try {
    SupabaseClientFactory.create(config);
  } catch (error) {
    if (error instanceof ConfigurationError) {
      return error;
    }
    throw error;
  }
  throw new Error('例外が送出されませんでした');
}

describe('SupabaseClientFactory.create', () => {
  it('create_withHttpsUrlAndPublishableKey_returnsClient', () => {
    const client = SupabaseClientFactory.create({ url: URL_VALUE, publishableKey: PUBLISHABLE_KEY });
    expect(typeof client.rpc).toBe('function');
    expect(typeof client.from).toBe('function');
    expect(typeof client.channel).toBe('function');
  });

  it('publishableKey_isDummyWithoutDigits_AC080', () => {
    expect(/\d/.test(PUBLISHABLE_KEY)).toBe(false);
    expect(PUBLISHABLE_KEY.startsWith('sb_publishable_')).toBe(true);
  });
  it('create_withPublishableKey_doesNotKeepAnySession', async () => {
    const client = SupabaseClientFactory.create({ url: URL_VALUE, publishableKey: PUBLISHABLE_KEY });
    const { data } = await client.auth.getSession();
    expect(data.session).toBeNull();
  });

  it('create_withLegacyAnonJwt_returnsClient', () => {
    const client = SupabaseClientFactory.create({ url: URL_VALUE, publishableKey: jwtWithRole('anon') });
    expect(typeof client.rpc).toBe('function');
  });

  it('create_withHttpUrl_throwsConfigurationErrorNamingUrlVariable', () => {
    const error = configErrorOf({ url: 'http://example-project.supabase.co', publishableKey: PUBLISHABLE_KEY });
    expect(error.message).toContain('VITE_SUPABASE_URL');
  });

  it.each(['http://127.0.0.1:54321', 'http://localhost:54321', 'http://127.0.0.1', 'http://localhost/'])('create_withLoopbackHttpUrl(%s)_returnsClient', (url) => {
    const client = SupabaseClientFactory.create({ url, publishableKey: PUBLISHABLE_KEY });
    expect(typeof client.rpc).toBe('function');
  });

  it.each(['http://example.com', 'http://127.0.0.1.example.com', 'http://localhost.evil.test:54321', 'http://127.0.0.10:54321'])('create_withNonLoopbackHttpUrl(%s)_throwsConfigurationError', (url) => {
    const error = configErrorOf({ url, publishableKey: PUBLISHABLE_KEY });
    expect(error.message).toContain('VITE_SUPABASE_URL');
  });

  it('create_withUrlWithoutScheme_throwsConfigurationError', () => {
    expect(() => SupabaseClientFactory.create({ url: 'example-project.supabase.co', publishableKey: PUBLISHABLE_KEY })).toThrow(ConfigurationError);
  });

  it('create_withEmptyUrl_throwsConfigurationError', () => {
    expect(() => SupabaseClientFactory.create({ url: '', publishableKey: PUBLISHABLE_KEY })).toThrow(ConfigurationError);
  });

  it('create_withSecretKey_throwsConfigurationErrorWithoutKeyValue', () => {
    const secret = 'sb_secret_ZzYyXxWw9876543210';
    const error = configErrorOf({ url: URL_VALUE, publishableKey: secret });
    expect(error.message).toContain('VITE_SUPABASE_PUBLISHABLE_KEY');
    expect(error.message).not.toContain(secret);
    expect(error.message).not.toContain('ZzYyXxWw');
  });

  it('create_withServiceRoleJwt_throwsConfigurationErrorWithoutKeyValue', () => {
    const key = jwtWithRole('service_role');
    const error = configErrorOf({ url: URL_VALUE, publishableKey: key });
    expect(error.message).toContain('service_role');
    expect(error.message).not.toContain(key);
  });

  it('create_withJwtOfOtherRole_throwsConfigurationError', () => {
    expect(() => SupabaseClientFactory.create({ url: URL_VALUE, publishableKey: jwtWithRole('authenticated') })).toThrow(ConfigurationError);
  });

  it.each(['', 'not-a-key', 'sb_publishable', 'a.b.c', 'eyJhbGciOiJIUzI1NiJ9.%%%.sig'])('create_withUnrecognizedKey(%s)_throwsConfigurationError', (key) => {
    expect(() => SupabaseClientFactory.create({ url: URL_VALUE, publishableKey: key })).toThrow(ConfigurationError);
  });

  it('create_withMinimalPublishablePrefixOnly_returnsClient', () => {
    const client = SupabaseClientFactory.create({ url: URL_VALUE, publishableKey: 'sb_publishable_' });
    expect(typeof client.rpc).toBe('function');
  });
});
