import { describe, expect, it } from 'vitest';
import { DevOperationError } from '@/application/dev/dev-operation-error';
import { DevSession } from '@/application/dev/dev-session';
import type { DevGateway, DevResult } from '@/application/dev/ports/dev-gateway';
import { TeamAdminService } from '@/application/dev/team-admin-service';
import { DisplayMode } from '@/domain/team/display-mode';
import { TeamDisplayName } from '@/domain/team/team-display-name';
import { TeamId } from '@/domain/team/team-id';

const DEV_PIN = 'unit-dev-pin-value';
const OPERATOR_PIN = 'unit-operator-pin-1';

interface Harness {
  readonly service: TeamAdminService;
  readonly calls: string[];
  setNext(result: DevResult<unknown>): void;
}

async function setup(): Promise<Harness> {
  const calls: string[] = [];
  let next: DevResult<unknown> = { ok: true, value: undefined };
  const respond = <T>(label: string, pin: string): Promise<DevResult<T>> => {
    calls.push(`${label}:${pin}`);
    return Promise.resolve(next as DevResult<T>);
  };
  const gateway: DevGateway = {
    login: () => Promise.resolve({ ok: true, value: undefined }),
    listTeams: (pin) => respond('list', pin),
    createTeam: (pin, id, name, newPin) => respond(`create:${id.value}:${name.value}:${newPin}`, pin),
    renameTeam: (pin, id, name) => respond(`rename:${id.value}:${name.value}`, pin),
    resetOperatorPin: (pin, id, newPin) => respond(`reset:${id.value}:${newPin}`, pin),
    deleteTeam: (pin, id, confirm) => respond(`delete:${id.value}:${confirm}`, pin),
  };
  const session = new DevSession(gateway);
  await session.login(DEV_PIN);
  return {
    service: new TeamAdminService(session, gateway, 'https://example.com/app/'),
    calls,
    setNext: (result) => {
      next = result;
    },
  };
}

async function kindOf(action: Promise<unknown>): Promise<string> {
  try {
    await action;
    return 'none';
  } catch (error) {
    return error instanceof DevOperationError ? error.kind : 'other';
  }
}

describe('TeamAdminService.list', () => {
  it('list_returnsEntriesFromGatewayWithHeldPin', async () => {
    const h = await setup();
    const entry = { id: TeamId.create('team-a'), displayName: TeamDisplayName.create('A'), mode: DisplayMode.fromServer('practice') };
    h.setNext({ ok: true, value: [entry] });
    expect(await h.service.list()).toEqual([entry]);
    expect(h.calls).toEqual([`list:${DEV_PIN}`]);
  });

  it('list_whenLocked_throwsDevLockedWithSeconds', async () => {
    const h = await setup();
    h.setNext({ ok: false, code: 'DEV_LOCKED', retryAfterSeconds: 30 });
    await expect(h.service.list()).rejects.toMatchObject({ kind: 'DevLocked', retryAfterSeconds: 30 });
  });
});

describe('TeamAdminService.create', () => {
  it('create_withValidInput_sendsValidatedValues', async () => {
    const h = await setup();
    await h.service.create('team-a', '  Aチーム ', OPERATOR_PIN);
    expect(h.calls).toEqual([`create:team-a:Aチーム:${OPERATOR_PIN}:${DEV_PIN}`]);
  });

  it.each([
    ['ab', 'A', OPERATOR_PIN, 'Validation'],
    ['Team-A', 'A', OPERATOR_PIN, 'Validation'],
    ['admin', 'A', OPERATOR_PIN, 'TeamIdReserved'],
    ['team-a', '', OPERATOR_PIN, 'Validation'],
    ['team-a', 'A', 'short', 'Validation'],
  ])('create_withInvalid(%s,%s)_doesNotSendAndThrows%s', async (id, name, pin, kind) => {
    const h = await setup();
    expect(await kindOf(h.service.create(id, name, pin))).toBe(kind);
    expect(h.calls).toEqual([]);
  });

  it('create_whenServerSaysTaken_throwsTeamIdTaken', async () => {
    const h = await setup();
    h.setNext({ ok: false, code: 'TEAM_ID_TAKEN' });
    expect(await kindOf(h.service.create('team-a', 'A', OPERATOR_PIN))).toBe('TeamIdTaken');
  });
});

describe('TeamAdminService.rename・resetPin', () => {
  it('rename_withValidInput_sends', async () => {
    const h = await setup();
    await h.service.rename('team-a', '新A');
    expect(h.calls).toEqual([`rename:team-a:新A:${DEV_PIN}`]);
  });

  it('rename_withEmptyName_doesNotSend', async () => {
    const h = await setup();
    expect(await kindOf(h.service.rename('team-a', ' '))).toBe('Validation');
    expect(h.calls).toEqual([]);
  });

  it('resetPin_withShortPin_doesNotSend', async () => {
    const h = await setup();
    expect(await kindOf(h.service.resetPin('team-a', 'short'))).toBe('Validation');
    expect(h.calls).toEqual([]);
  });

  it('resetPin_withValidPin_sends', async () => {
    const h = await setup();
    await h.service.resetPin('team-a', OPERATOR_PIN);
    expect(h.calls).toHaveLength(1);
  });

  it('resetPin_whenTeamMissing_throwsTeamNotFound', async () => {
    const h = await setup();
    h.setNext({ ok: false, code: 'TEAM_NOT_FOUND' });
    expect(await kindOf(h.service.resetPin('team-a', OPERATOR_PIN))).toBe('TeamNotFound');
  });
});

describe('TeamAdminService.remove', () => {
  it('remove_withMatchingConfirm_sends', async () => {
    const h = await setup();
    await h.service.remove('team-a', 'team-a');
    expect(h.calls).toHaveLength(1);
  });

  it('remove_withMismatchingConfirm_doesNotSendAndThrowsConfirmMismatch', async () => {
    const h = await setup();
    expect(await kindOf(h.service.remove('team-a', 'team-b'))).toBe('ConfirmMismatch');
    expect(h.calls).toEqual([]);
  });

  it('remove_whenServerFails_mapsServiceUnavailable', async () => {
    const h = await setup();
    h.setNext({ ok: false, code: 'SERVICE_UNAVAILABLE' });
    expect(await kindOf(h.service.remove('team-a', 'team-a'))).toBe('ServiceUnavailable');
  });
});

describe('TeamAdminService.publicUrl', () => {
  it('publicUrl_buildsShareLink', async () => {
    const h = await setup();
    expect(h.service.publicUrl('team-a')).toBe('https://example.com/app/?team=team-a');
  });

  it('publicUrl_withInvalidId_throwsValidation', async () => {
    const h = await setup();
    expect(() => h.service.publicUrl('A B')).toThrow(DevOperationError);
  });
});