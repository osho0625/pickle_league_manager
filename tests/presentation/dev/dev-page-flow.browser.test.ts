import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { bindPaddle, renderPaddleIcon } from '@/presentation/viewer/paddle-icon';

/**
 * 開発者ページへの一連の流れ（AC-081〜084・115・117）。パドルを10回タップ → dev/ へ移動 → 開発者ページが開く → PINでログイン。
 * Supabase は fetch を差し替えたフェイク。ページ移動は実際には行わず、移動先 URL を記録して開発者ページを直接起動する。
 */
const DEV_PIN = 'test-dev-pin-value';
let bootCount = 0;
let rpcNames: string[];

function installFakeFetch(): void {
  rpcNames = [];
  vi.stubGlobal(
    'fetch',
    vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      const url = new URL(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url);
      const name = url.pathname.split('/').pop() ?? '';
      rpcNames.push(name);
      const body = typeof init?.body === 'string' ? (JSON.parse(init.body) as Record<string, unknown>) : {};
      let payload: unknown = { ok: false, code: 'UNEXPECTED' };
      if (name === 'dev_login') {
        payload = body['p_pin'] === DEV_PIN ? { ok: true } : { ok: false, code: 'DEV_PIN_INVALID' };
      } else if (name === 'dev_list_teams') {
        payload = { ok: true, teams: [{ id: 'alpha', display_name: '朝練', mode: 'practice' }] };
      }
      return Promise.resolve(new Response(JSON.stringify(payload), { status: 200, headers: { 'Content-Type': 'application/json' } }));
    }),
  );
}

async function openDevPage(): Promise<HTMLElement> {
  document.body.replaceChildren();
  const root = document.createElement('div');
  root.id = 'app';
  document.body.append(root);
  bootCount += 1;
  await import(/* @vite-ignore */ `/src/presentation/dev/main.ts?flow=${bootCount}`);
  return root;
}

async function settle(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 50));
}

beforeEach(() => {
  vi.stubEnv('VITE_SUPABASE_URL', 'https://fake-project.supabase.test');
  vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', 'sb_publishable_fake_key_for_test');
  installFakeFetch();
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});

describe('パドル10回タップ → 開発者ページ → ログイン', () => {
  function mountViewerWithPaddle(): { urls: string[]; tap: () => void } {
    const root = document.createElement('div');
    document.body.append(root);
    root.append(renderPaddleIcon());
    const urls: string[] = [];
    const clock = { now: 1_000 };
    bindPaddle(root, { navigate: (url) => urls.push(url), nowMs: () => clock.now, devUrl: '/pickle_league_manager/dev/' });
    const button = root.querySelector<HTMLButtonElement>('button')!;
    return {
      urls,
      tap: () => {
        clock.now += 300;
        button.click();
      },
    };
  }

  it('tenTapsThenLogin_withValidPin_reachesTeamListWithoutPinLeftInStorage', async () => {
    const viewer = mountViewerWithPaddle();
    for (let i = 0; i < 9; i += 1) {
      viewer.tap();
    }
    expect(viewer.urls).toEqual([]);
    viewer.tap();
    expect(viewer.urls).toHaveLength(1);
    expect(viewer.urls[0]).toMatch(/\/dev\/$/);

    const root = await openDevPage();
    expect(root.querySelector('form[data-form="login"]')).not.toBeNull();
    const input = root.querySelector<HTMLInputElement>('#dev-pin-input')!;
    expect(input.type).toBe('password');
    input.value = DEV_PIN;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    root.querySelector<HTMLFormElement>('form[data-form="login"]')!.requestSubmit();
    await settle();

    expect(root.querySelectorAll('li.team-row')).toHaveLength(1);
    expect(rpcNames).toEqual(['dev_login', 'dev_list_teams']);
    expect(JSON.stringify({ ...localStorage })).not.toContain(DEV_PIN);
    expect(JSON.stringify({ ...sessionStorage })).not.toContain(DEV_PIN);
  });

  it('nineTaps_only_doesNotNavigate', () => {
    const viewer = mountViewerWithPaddle();
    for (let i = 0; i < 9; i += 1) {
      viewer.tap();
    }
    expect(viewer.urls).toEqual([]);
  });

  it('login_withWrongPin_staysOnLoginAndShowsError', async () => {
    const root = await openDevPage();
    const input = root.querySelector<HTMLInputElement>('#dev-pin-input')!;
    input.value = 'another-wrong-pin';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    root.querySelector<HTMLFormElement>('form[data-form="login"]')!.requestSubmit();
    await settle();
    expect(root.querySelector('#dev-login-message')?.textContent).toBe('開発者PINが正しくありません');
    expect(root.querySelector('li.team-row')).toBeNull();
  });
});
