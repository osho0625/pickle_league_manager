import { describe, expect, it } from 'vitest';
import { DevSession } from '@/application/dev/dev-session';
import type { DevGateway, DevResult } from '@/application/dev/ports/dev-gateway';

const TEST_PIN = 'test-dev-pin-for-unit';

function gatewayReturning(result: DevResult<void>): { gateway: DevGateway; calls: string[] } {
  const calls: string[] = [];
  const unused = (): never => {
    throw new Error('unused');
  };
  const gateway: DevGateway = {
    login: (pin) => {
      calls.push(pin);
      return Promise.resolve(result);
    },
    listTeams: unused,
    createTeam: unused,
    renameTeam: unused,
    resetOperatorPin: unused,
    deleteTeam: unused,
  };
  return { gateway, calls };
}

describe('DevSession.login', () => {
  it('login_whenAccepted_returnsSuccessAndHoldsPin', async () => {
    const { gateway, calls } = gatewayReturning({ ok: true, value: undefined });
    const session = new DevSession(gateway);
    expect(await session.login(TEST_PIN)).toEqual({ kind: 'Success' });
    expect(calls).toEqual([TEST_PIN]);
    expect(session.isLoggedIn()).toBe(true);
    expect(session.pin()).toBe(TEST_PIN);
  });

  it('login_whenRejected_returnsRejectedAndDoesNotHoldPin', async () => {
    const session = new DevSession(gatewayReturning({ ok: false, code: 'DEV_PIN_INVALID' }).gateway);
    expect(await session.login(TEST_PIN)).toEqual({ kind: 'Rejected' });
    expect(session.isLoggedIn()).toBe(false);
    expect(() => session.pin()).toThrow();
  });

  it('login_whenLocked_returnsSecondsFromServer', async () => {
    const session = new DevSession(gatewayReturning({ ok: false, code: 'DEV_LOCKED', retryAfterSeconds: 42 }).gateway);
    expect(await session.login(TEST_PIN)).toEqual({ kind: 'Locked', retryAfterSeconds: 42 });
  });

  it('login_whenLockedWithoutSeconds_usesDefault60', async () => {
    const session = new DevSession(gatewayReturning({ ok: false, code: 'DEV_LOCKED' }).gateway);
    expect(await session.login(TEST_PIN)).toEqual({ kind: 'Locked', retryAfterSeconds: 60 });
  });

  it('login_whenPinNotSet_returnsNotSet', async () => {
    const session = new DevSession(gatewayReturning({ ok: false, code: 'DEV_PIN_NOT_SET' }).gateway);
    expect(await session.login(TEST_PIN)).toEqual({ kind: 'NotSet' });
  });

  it.each(['COMMUNICATION', 'TIMEOUT', 'SERVICE_UNAVAILABLE', 'UNEXPECTED'] as const)(
    'login_when%s_returnsCommunicationError',
    async (code) => {
      const session = new DevSession(gatewayReturning({ ok: false, code }).gateway);
      expect(await session.login(TEST_PIN)).toEqual({ kind: 'CommunicationError' });
    },
  );

  it('login_whenFailsAfterSuccess_dropsPreviouslyHeldPin', async () => {
    let accept = true;
    const unused = (): never => {
      throw new Error('unused');
    };
    const gateway: DevGateway = {
      login: () => Promise.resolve(accept ? { ok: true, value: undefined } : { ok: false, code: 'DEV_PIN_INVALID' }),
      listTeams: unused,
      createTeam: unused,
      renameTeam: unused,
      resetOperatorPin: unused,
      deleteTeam: unused,
    };
    const session = new DevSession(gateway);
    await session.login(TEST_PIN);
    accept = false;
    await session.login('other-pin-for-unit');
    expect(session.isLoggedIn()).toBe(false);
  });
});

describe('DevSession.logout', () => {
  it('logout_discardsHeldPin', async () => {
    const session = new DevSession(gatewayReturning({ ok: true, value: undefined }).gateway);
    await session.login(TEST_PIN);
    session.logout();
    expect(session.isLoggedIn()).toBe(false);
    expect(() => session.pin()).toThrow();
  });

  it('pin_beforeLogin_throwsWithoutRevealingAnything', () => {
    const session = new DevSession(gatewayReturning({ ok: true, value: undefined }).gateway);
    expect(() => session.pin()).toThrow(/ログイン/);
  });
});