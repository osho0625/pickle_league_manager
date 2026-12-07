import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { DevResult } from '@/application/dev/ports/dev-gateway';
import { TeamDisplayName } from '@/domain/team/team-display-name';
import { TeamId } from '@/domain/team/team-id';
import { DevRpcResultMapper } from '@/infrastructure/dev/dev-rpc-result-mapper';
import { DevRpcSerializer } from '@/infrastructure/dev/dev-rpc-serializer';
import { SupabaseDevGateway } from '@/infrastructure/dev/supabase-dev-gateway';
import { SupabaseErrorTranslator } from '@/infrastructure/supabase/supabase-error-translator';
import { createLogger } from '@/shared/logger';
import { createAdminStack } from '../../support/admin-integration';
import { createIntegrationContext } from '../../support/integration-fixture';
import { RecordingSink } from '../../support/recording-sink';

/**
 * 開発者ゲートウェイ（開発者RPC 6本）を、ローカルの使い捨て Supabase の実RPCで確かめる（CI の db-test で実行）。
 * 開発者PINは globalSetup が環境変数 SUPABASE_TEST_DEV_PIN から登録する。未設定なら全体を飛ばす。
 * 誤PINは2回だけ使う（5回失敗で10分ロックされるため。それぞれ直後の成功で回数は戻る）。
 */
const context = createIntegrationContext();
const DEV_PIN = context.environment.devPin ?? '';
const WRONG_PIN = 'wrong-dev-pin-for-integration-test';
const OPERATOR_PIN = 'operator-pin-for-dev-it-1';
const OPERATOR_PIN_RESET = 'operator-pin-for-dev-it-2';
const sink = new RecordingSink();
const gateway = new SupabaseDevGateway(
  context.client,
  new DevRpcSerializer(),
  new DevRpcResultMapper(),
  new SupabaseErrorTranslator(),
  createLogger('test/dev-integration', { level: 'DEBUG', sink }),
  { requestTimeoutMs: 15_000 },
);
const adminGateway = createAdminStack(context).gateway;
const suffix = crypto.randomUUID().replace(/-/g, '').slice(0, 8);
const teamId = TeamId.create(`dev-it-${suffix}`);
const teamName = TeamDisplayName.create('開発者試験');

function expectOk<T>(result: DevResult<T>): T {
  if (!result.ok) {
    throw new Error(`成功を期待しましたが失敗しました: ${result.code}`);
  }
  return result.value;
}

describe.skipIf(DEV_PIN === '')('SupabaseDevGateway（ローカルの試験用Supabase）', () => {
  beforeAll(async () => {
    expectOk(await gateway.createTeam(DEV_PIN, teamId, teamName, OPERATOR_PIN));
  }, 60_000);

  afterAll(async () => {
    await gateway.deleteTeam(DEV_PIN, teamId, teamId.value);
  }, 60_000);

  it('login_withCorrectPin_succeeds', async () => {
    expect(await gateway.login(DEV_PIN)).toEqual({ ok: true, value: undefined });
  });

  it('login_withWrongPin_returnsDevPinInvalidThenCorrectPinStillWorks', async () => {
    expect(await gateway.login(WRONG_PIN)).toEqual({ ok: false, code: 'DEV_PIN_INVALID' });
    expectOk(await gateway.login(DEV_PIN));
  });

  it('listTeams_afterCreate_includesTheTeamWithItsDisplayName', async () => {
    const teams = expectOk(await gateway.listTeams(DEV_PIN));
    const found = teams.find((entry) => entry.id.value === teamId.value);
    expect(found?.displayName.value).toBe('開発者試験');
  });

  it('listTeams_withWrongPin_returnsDevPinInvalid', async () => {
    expect(await gateway.listTeams(WRONG_PIN)).toEqual({ ok: false, code: 'DEV_PIN_INVALID' });
    expectOk(await gateway.login(DEV_PIN));
  });

  it('createTeam_withSameId_returnsTeamIdTaken', async () => {
    expect(await gateway.createTeam(DEV_PIN, teamId, teamName, OPERATOR_PIN)).toEqual({ ok: false, code: 'TEAM_ID_TAKEN' });
  });

  it('createTeam_withShortOperatorPin_returnsValidationAndCreatesNothing', async () => {
    const id = TeamId.create(`dev-it-s${suffix}`);
    expect(await gateway.createTeam(DEV_PIN, id, teamName, 'short')).toEqual({ ok: false, code: 'VALIDATION' });
    const teams = expectOk(await gateway.listTeams(DEV_PIN));
    expect(teams.some((entry) => entry.id.value === id.value)).toBe(false);
  });

  it('createTeam_thenOperatorLogin_acceptsTheRegisteredOperatorPin', async () => {
    const result = await adminGateway.login(teamId.value, OPERATOR_PIN);
    expect(result.ok).toBe(true);
    if (result.ok) {
      await adminGateway.logout(result.value.token);
    }
  });

  it('renameTeam_withExistingTeam_changesDisplayName', async () => {
    expectOk(await gateway.renameTeam(DEV_PIN, teamId, TeamDisplayName.create('開発者試験 改')));
    const teams = expectOk(await gateway.listTeams(DEV_PIN));
    expect(teams.find((entry) => entry.id.value === teamId.value)?.displayName.value).toBe('開発者試験 改');
  });

  it('renameTeam_withUnknownTeam_returnsTeamNotFound', async () => {
    expect(await gateway.renameTeam(DEV_PIN, TeamId.create(`dev-it-x${suffix}`), teamName)).toEqual({ ok: false, code: 'TEAM_NOT_FOUND' });
  });

  it('resetOperatorPin_invalidatesTokensAndAcceptsOnlyTheNewPin', async () => {
    const before = await adminGateway.login(teamId.value, OPERATOR_PIN);
    expect(before.ok).toBe(true);
    expectOk(await gateway.resetOperatorPin(DEV_PIN, teamId, OPERATOR_PIN_RESET));
    if (before.ok) {
      expect(await adminGateway.setMode(before.value.token, 'match')).toMatchObject({ ok: false, code: 'TOKEN_INVALID' });
    }
    expect(await adminGateway.login(teamId.value, OPERATOR_PIN)).toMatchObject({ ok: false, code: 'PIN_INVALID' });
    expect((await adminGateway.login(teamId.value, OPERATOR_PIN_RESET)).ok).toBe(true);
  });

  it('resetOperatorPin_withUnknownTeam_returnsTeamNotFound', async () => {
    expect(await gateway.resetOperatorPin(DEV_PIN, TeamId.create(`dev-it-x${suffix}`), OPERATOR_PIN)).toEqual({ ok: false, code: 'TEAM_NOT_FOUND' });
  });

  it('deleteTeam_withMismatchedConfirmation_returnsConfirmMismatchAndKeepsTeam', async () => {
    expect(await gateway.deleteTeam(DEV_PIN, teamId, 'other-team')).toEqual({ ok: false, code: 'CONFIRM_MISMATCH' });
    const teams = expectOk(await gateway.listTeams(DEV_PIN));
    expect(teams.some((entry) => entry.id.value === teamId.value)).toBe(true);
  });

  it('deleteTeam_withMatchingConfirmation_removesTeamAndSecondDeleteReturnsTeamNotFound', async () => {
    const id = TeamId.create(`dev-it-d${suffix}`);
    expectOk(await gateway.createTeam(DEV_PIN, id, teamName, OPERATOR_PIN));
    expectOk(await gateway.deleteTeam(DEV_PIN, id, id.value));
    expect(await gateway.deleteTeam(DEV_PIN, id, id.value)).toEqual({ ok: false, code: 'TEAM_NOT_FOUND' });
  });

  it('allCalls_neverLogThePins', () => {
    const logged = sink.lines.join('\n');
    for (const secret of [DEV_PIN, WRONG_PIN, OPERATOR_PIN, OPERATOR_PIN_RESET]) {
      expect(logged).not.toContain(secret);
    }
  });
});
