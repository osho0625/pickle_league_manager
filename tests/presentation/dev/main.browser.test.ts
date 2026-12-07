import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * 開発者ページの起動（main.ts）の試験。Supabase は fetch を差し替えたフェイクで、実際の通信は行わない。
 * main.ts は import しただけで起動するため、試験ごとにモジュールを読み直す。
 */
const FAKE_URL = 'https://fake-project.supabase.test';
const FAKE_KEY = 'sb_publishable_fake_key_for_test';
const DEV_PIN = 'test-dev-pin-value';

interface RecordedCall {
  readonly path: string;
  readonly body: Record<string, unknown>;
}

let calls: RecordedCall[];
let bootCount = 0;

/** PostgREST の RPC（`/rest/v1/rpc/<name>`）に対するフェイクの応答を返す fetch。 */
function installFakeFetch(handlers: Readonly<Record<string, (args: Record<string, unknown>) => unknown>>): void {
  calls = [];
  vi.stubGlobal(
    'fetch',
    vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      const url = new URL(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url);
      const name = url.pathname.split('/').pop() ?? '';
      const body = typeof init?.body === 'string' ? (JSON.parse(init.body) as Record<string, unknown>) : {};
      calls.push({ path: url.pathname, body });
      const handler = handlers[name];
      const payload = handler === undefined ? { ok: false, code: 'UNEXPECTED' } : handler(body);
      return Promise.resolve(new Response(JSON.stringify(payload), { status: 200, headers: { 'Content-Type': 'application/json' } }));
    }),
  );
}

async function boot(): Promise<HTMLElement> {
  document.body.replaceChildren();
  const root = document.createElement('div');
  root.id = 'app';
  document.body.append(root);
  // main.ts は import で起動するため、クエリ付きで別モジュールとして毎回読み込む
  bootCount += 1;
  await import(/* @vite-ignore */ `/src/presentation/dev/main.ts?boot=${bootCount}`);
  return root;
}

async function settle(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 50));
}

function typeInto(root: HTMLElement, id: string, value: string): void {
  const input = root.querySelector<HTMLInputElement>(`#${id}`)!;
  input.value = value;
  input.dispatchEvent(new Event('input', { bubbles: true }));
}

beforeEach(() => {
  vi.stubEnv('VITE_SUPABASE_URL', FAKE_URL);
  vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', FAKE_KEY);
  localStorage.clear();
  sessionStorage.clear();
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});

describe('開発者ページの起動（main.ts）', () => {
  it('boot_withConfig_showsLoginScreenWithoutAnyRequest', async () => {
    installFakeFetch({});
    const root = await boot();
    expect(root.querySelector('form[data-form="login"]')).not.toBeNull();
    expect(root.querySelector<HTMLInputElement>('#dev-pin-input')?.type).toBe('password');
    expect(calls).toHaveLength(0);
  });

  it('boot_withoutConfig_showsConfigErrorInsteadOfLogin', async () => {
    installFakeFetch({});
    vi.stubEnv('VITE_SUPABASE_URL', '');
    const root = await boot();
    expect(root.textContent).toContain('接続設定を読み込めませんでした');
    expect(root.querySelector('form[data-form="login"]')).toBeNull();
    expect(calls).toHaveLength(0);
  });

  it('login_withValidPin_listsTeamsFromFakeServerAndKeepsPinOutOfWebStorageAndDom', async () => {
    installFakeFetch({
      dev_login: (args) => (args['p_pin'] === DEV_PIN ? { ok: true } : { ok: false, code: 'DEV_PIN_INVALID' }),
      dev_list_teams: () => ({ ok: true, teams: [{ id: 'alpha', display_name: '朝練', mode: 'match' }] }),
    });
    const root = await boot();
    typeInto(root, 'dev-pin-input', DEV_PIN);
    root.querySelector<HTMLFormElement>('form[data-form="login"]')!.requestSubmit();
    await settle();
    expect(root.querySelectorAll('li.team-row')).toHaveLength(1);
    expect(root.textContent).toContain('朝練');
    expect(calls.map((call) => call.path.split('/').pop())).toEqual(['dev_login', 'dev_list_teams']);
    expect(JSON.stringify({ ...localStorage })).not.toContain(DEV_PIN);
    expect(JSON.stringify({ ...sessionStorage })).not.toContain(DEV_PIN);
    expect(root.innerHTML).not.toContain(DEV_PIN);
  });

  it('login_withWrongPin_showsErrorAndStaysOnLogin', async () => {
    installFakeFetch({ dev_login: () => ({ ok: false, code: 'DEV_PIN_INVALID' }) });
    const root = await boot();
    typeInto(root, 'dev-pin-input', 'wrong-pin-value');
    root.querySelector<HTMLFormElement>('form[data-form="login"]')!.requestSubmit();
    await settle();
    expect(root.querySelector('#dev-login-message')?.textContent).toBe('開発者PINが正しくありません');
    expect(root.querySelector('li.team-row')).toBeNull();
    expect(calls.map((call) => call.path.split('/').pop())).toEqual(['dev_login']);
  });
});
