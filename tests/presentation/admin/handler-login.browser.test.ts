import { afterEach, describe, expect, it } from 'vitest';
import { reloadTeamChoices, selectTeam, updateLoginSubmit } from '@/presentation/admin/handler-login';
import { describeLogin, resolveSelectedTeamId } from '@/presentation/admin/login-state';
import { LOGIN_SUBMIT_ID, PIN_INPUT_ID, renderLogin, TEAM_SELECT_ID, TEAM_SELECTED_ID } from '@/presentation/admin/render-login';
import { createHandlerKit, type HandlerKit } from '../../support/admin-handler-kit';
import { teamOf } from '../../support/in-memory-team-choice-reader';
import { disposeServiceKits } from '../../support/admin-service-kit';
import { cleanupAdminDom, mountAdminRoot, pick } from '../../support/admin-browser-dom';

afterEach(async () => {
  cleanupAdminDom();
  await disposeServiceKits();
});

/** 試験用の仮のPIN（形式を満たすだけの値。実際のPINではない）。 */
const VALID_PIN = 'valid-pin-12345';

/** 一覧が読み込まれた未ログインの部品を作る。 */
async function readyKit(): Promise<HandlerKit> {
  const kit = createHandlerKit('test/handler-login', { loggedIn: false });
  await kit.teamChoicesReady;
  return kit;
}

/** 現在の状態でログイン画面を描いて画面に置く（描画側が使う入力と同じ組み立て）。 */
function mountLogin({ services, ui }: HandlerKit): HTMLElement {
  const model = services.teamChoices.model();
  const options = model.choices.map((team) => ({ id: team.id.value, name: team.displayName.value }));
  const selectedTeamId = resolveSelectedTeamId(
    options.map((option) => option.id),
    ui.teamIdInput,
  );
  const description = describeLogin(services.session.model(), new Date(2026, 11, 5, 19, 30, 0), ui.pinInput, false, {
    teamSelected: selectedTeamId !== '',
  });
  const root = mountAdminRoot();
  root.append(renderLogin({ description, teams: { status: model.status, options }, selectedTeamId, pinInput: ui.pinInput, showPin: false, verifying: false }));
  return root;
}

const submitOf = (root: HTMLElement): HTMLButtonElement => pick<HTMLButtonElement>(root, `#${LOGIN_SUBMIT_ID}`);
const selectOf = (root: HTMLElement): HTMLSelectElement => pick<HTMLSelectElement>(root, `#${TEAM_SELECT_ID}`);
const selectedRowOf = (root: HTMLElement): HTMLElement => pick(root, `#${TEAM_SELECTED_ID}`);

describe('updateLoginSubmit', () => {
  it('updateLoginSubmit_validPinButTeamNotSelected_keepsSubmitDisabledAndSelectedRowHidden', async () => {
    const kit = await readyKit();
    kit.ui.pinInput = VALID_PIN;
    const root = mountLogin(kit);
    updateLoginSubmit(kit.ctx);
    expect(submitOf(root).disabled).toBe(true);
    expect(selectedRowOf(root).hidden).toBe(true);
    expect(selectedRowOf(root).textContent).toBe('');
  });

  it('updateLoginSubmit_teamSelectedAndValidPin_enablesSubmitAndShowsSelectedName', async () => {
    const kit = await readyKit();
    kit.ui.pinInput = VALID_PIN;
    kit.ui.teamIdInput = 'bay-team';
    const root = mountLogin(kit);
    updateLoginSubmit(kit.ctx);
    expect(submitOf(root).disabled).toBe(false);
    expect(selectedRowOf(root).hidden).toBe(false);
    expect(selectedRowOf(root).textContent).toBe('選択中: ベイチーム');
  });

  it('updateLoginSubmit_teamSelectedButPinTooShort_keepsSubmitDisabled', async () => {
    const kit = await readyKit();
    kit.ui.pinInput = 'short';
    kit.ui.teamIdInput = 'bay-team';
    const root = mountLogin(kit);
    updateLoginSubmit(kit.ctx);
    expect(submitOf(root).disabled).toBe(true);
    expect(selectedRowOf(root).hidden).toBe(false);
  });

  it('updateLoginSubmit_lastLoggedInTeamInChoices_isInitiallySelectedWithoutPicking', async () => {
    const kit = await readyKit();
    kit.ui.pinInput = VALID_PIN;
    kit.ui.teamIdInput = 'night-owl';
    const root = mountLogin(kit);
    expect(selectOf(root).value).toBe('night-owl');
    updateLoginSubmit(kit.ctx);
    expect(submitOf(root).disabled).toBe(false);
    expect(selectedRowOf(root).textContent).toBe('選択中: ナイトオウル');
  });

  it('updateLoginSubmit_teamIdNotInChoices_treatedAsNotSelected', async () => {
    const kit = await readyKit();
    kit.ui.pinInput = VALID_PIN;
    kit.ui.teamIdInput = 'deleted-team';
    const root = mountLogin(kit);
    expect(selectOf(root).value).toBe('');
    updateLoginSubmit(kit.ctx);
    expect(submitOf(root).disabled).toBe(true);
    expect(selectedRowOf(root).hidden).toBe(true);
  });

  it('updateLoginSubmit_choicesNotLoaded_keepsSubmitDisabled', async () => {
    const kit = await readyKit();
    kit.services.teamChoices.invalidate();
    kit.ui.pinInput = VALID_PIN;
    kit.ui.teamIdInput = 'bay-team';
    const root = mountLogin(kit);
    updateLoginSubmit(kit.ctx);
    expect(submitOf(root).disabled).toBe(true);
    expect(selectedRowOf(root).hidden).toBe(true);
  });

  it('updateLoginSubmit_withoutLoginScreenElements_doesNothing', async () => {
    const kit = await readyKit();
    expect(() => updateLoginSubmit(kit.ctx)).not.toThrow();
  });
});

describe('selectTeam', () => {
  it('selectTeam_teamInChoices_updatesUiAndSubmitWithoutRerender', async () => {
    const kit = await readyKit();
    kit.ui.pinInput = VALID_PIN;
    const root = mountLogin(kit);
    expect(submitOf(root).disabled).toBe(true);
    const rendersBefore = kit.renders.count;
    selectTeam(kit.ctx, 'bay-team');
    expect(kit.ui.teamIdInput).toBe('bay-team');
    expect(submitOf(root).disabled).toBe(false);
    expect(selectedRowOf(root).textContent).toBe('選択中: ベイチーム');
    expect(kit.renders.count).toBe(rendersBefore);
  });

  it('selectTeam_keepsPinInputValueAndFocus', async () => {
    const kit = await readyKit();
    kit.ui.pinInput = VALID_PIN;
    const root = mountLogin(kit);
    const pin = pick<HTMLInputElement>(root, `#${PIN_INPUT_ID}`);
    pin.focus();
    selectTeam(kit.ctx, 'night-owl');
    expect(pick<HTMLInputElement>(root, `#${PIN_INPUT_ID}`)).toBe(pin);
    expect(pin.value).toBe(VALID_PIN);
    expect(document.activeElement).toBe(pin);
    expect(kit.ui.pinInput).toBe(VALID_PIN);
  });

  it('selectTeam_valueNotInChoices_isIgnored', async () => {
    const kit = await readyKit();
    kit.ui.pinInput = VALID_PIN;
    kit.ui.teamIdInput = 'bay-team';
    const root = mountLogin(kit);
    updateLoginSubmit(kit.ctx);
    selectTeam(kit.ctx, 'tampered-value');
    expect(kit.ui.teamIdInput).toBe('bay-team');
    expect(submitOf(root).disabled).toBe(false);
    expect(selectedRowOf(root).textContent).toBe('選択中: ベイチーム');
  });

  it('selectTeam_emptyValue_clearsSelectionAndDisablesSubmit', async () => {
    const kit = await readyKit();
    kit.ui.pinInput = VALID_PIN;
    kit.ui.teamIdInput = 'bay-team';
    const root = mountLogin(kit);
    updateLoginSubmit(kit.ctx);
    selectTeam(kit.ctx, '');
    expect(kit.ui.teamIdInput).toBe('');
    expect(submitOf(root).disabled).toBe(true);
    expect(selectedRowOf(root).hidden).toBe(true);
  });

  it('selectTeam_sameDisplayNameTwoTeams_usesIdOfPickedRow', async () => {
    const kit = await readyKit();
    kit.teamChoiceReader.setTeams([teamOf('team-a', '同じ名前'), teamOf('team-b', '同じ名前')]);
    await kit.services.teamChoices.load();
    kit.ui.pinInput = VALID_PIN;
    const root = mountLogin(kit);
    selectTeam(kit.ctx, 'team-b');
    expect(kit.ui.teamIdInput).toBe('team-b');
    expect(selectedRowOf(root).textContent).toBe('選択中: 同じ名前');
    expect(submitOf(root).disabled).toBe(false);
  });

  it('selectTeam_choicesNotLoaded_ignoresNonEmptyValue', async () => {
    const kit = await readyKit();
    kit.services.teamChoices.invalidate();
    selectTeam(kit.ctx, 'bay-team');
    expect(kit.ui.teamIdInput).toBe('');
  });
});

describe('reloadTeamChoices', () => {
  it('reloadTeamChoices_fromFailed_rendersLoadingThenLoadsAndNotifiesOnce', async () => {
    const kit = await readyKit();
    kit.teamChoiceReader.setFailing(true);
    await kit.services.teamChoices.load();
    expect(kit.services.teamChoices.model().status).toBe('Failed');

    kit.teamChoiceReader.setFailing(false);
    kit.teamChoiceReader.hold();
    const notified: number[] = [];
    kit.services.teamChoices.subscribe(() => notified.push(1));
    const rendersBefore = kit.renders.count;
    const done = reloadTeamChoices(kit.ctx);
    // 読み込み中の画面を描くために、開始の直後に1回だけ描き直す。
    expect(kit.services.teamChoices.model().status).toBe('Loading');
    expect(kit.renders.count).toBe(rendersBefore + 1);
    expect(notified).toEqual([]);

    kit.teamChoiceReader.release();
    await done;
    expect(kit.services.teamChoices.model().status).toBe('Loaded');
    expect(kit.services.teamChoices.model().choices).toHaveLength(2);
    expect(notified).toEqual([1]);
  });

  it('reloadTeamChoices_whenStillFailing_endsFailedWithoutThrowing', async () => {
    const kit = await readyKit();
    kit.teamChoiceReader.setFailing(true);
    await expect(reloadTeamChoices(kit.ctx)).resolves.toBeUndefined();
    expect(kit.services.teamChoices.model().status).toBe('Failed');
    expect(kit.services.teamChoices.model().choices).toHaveLength(0);
  });

  it('reloadTeamChoices_whileLoading_sharesTheReadInProgress', async () => {
    const kit = await readyKit();
    kit.teamChoiceReader.hold();
    const callsBefore = kit.teamChoiceReader.calls;
    const first = reloadTeamChoices(kit.ctx);
    const second = reloadTeamChoices(kit.ctx);
    kit.teamChoiceReader.release();
    await Promise.all([first, second]);
    expect(kit.teamChoiceReader.calls).toBe(callsBefore + 1);
  });
});
