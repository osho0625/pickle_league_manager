import { afterEach, describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { AdminWorkspace } from '@/application/admin/admin-workspace';
import { EventAdminService } from '@/application/admin/event-admin-service';
import type { EventSnapshot } from '@/domain/event/event-snapshot';
import type { EventSummary } from '@/domain/event/event-summary';
import type { EventRepository } from '@/domain/ports/event-repository';
import { TeamId } from '@/domain/team/team-id';
import { buildSnapshot } from '../../support/domain-builders';
import { ModeService } from '@/application/admin/mode-service';
import type { GatewayResult } from '@/application/admin/ports/admin-command-gateway';
import type { AdminToken } from '@/application/admin/ports/admin-login';
import type { DisplayMode } from '@/domain/team/display-mode';
import { AdminRpcPayloadSerializer } from '@/infrastructure/admin/admin-rpc-payload-serializer';
import { AdminRpcResultMapper } from '@/infrastructure/admin/admin-rpc-result-mapper';
import { SupabaseAdminCommandGateway } from '@/infrastructure/admin/supabase-admin-command-gateway';
import { SupabaseErrorTranslator } from '@/infrastructure/supabase/supabase-error-translator';
import { MemberId } from '@/domain/practice/member-id';
import { PracticeRecord } from '@/domain/practice/practice-record';
import { bindAdminHandlers, type Unbind } from '@/presentation/admin/handlers';
import { renderAdminApp } from '@/presentation/admin/render-admin-app';
import type { AdminUiState } from '@/presentation/admin/ui-state';
import { renderQrCode } from '@/presentation/admin/render-qr-code';
import { parseAdminHash } from '@/presentation/admin/routing';
import { ADMIN_SESSION_STORAGE_KEY } from '@/infrastructure/admin/local-storage-admin-token-store';
import { UNREACHABLE_TIMEOUT_MS } from '../../support/admin-unreachable';
import { createPracticeHandlerKit, type PracticeHandlerKit } from '../../support/practice-handler-kit';
import { waitUntil } from '../../support/wait-until';
import { disposeServiceKits } from '../../support/admin-service-kit';
import { cleanupAdminDom, mountAdminRoot, pick } from '../../support/admin-browser-dom';

const unbinders: Unbind[] = [];

/** 現在のイベントが無いチームの読み取りを再現する、実装の入ったインメモリのリポジトリ（作成と現在化のあとに新イベントを返す）。 */
class InMemoryNoEventRepository implements EventRepository {
  current: EventSnapshot | null = null;
  created = false;

  loadCurrent(): Promise<EventSnapshot | null> {
    return Promise.resolve(this.current);
  }

  loadById(): Promise<EventSnapshot | null> {
    return Promise.resolve(this.created ? buildSnapshot() : null);
  }

  listSummaries(): Promise<EventSummary[]> {
    return Promise.resolve([]);
  }
}

/** `createEvent`・`setCurrentEvent` を、インメモリのリポジトリの状態を変えて成功させる本物のゲートウェイ実装。 */
class NoEventCreateGateway extends SupabaseAdminCommandGateway {
  readonly calls: string[] = [];

  constructor(
    ...args: [
      ...ConstructorParameters<typeof SupabaseAdminCommandGateway>,
      repository: InMemoryNoEventRepository,
    ]
  ) {
    const [client, serializer, mapper, translator, logger, options, repository] = args;
    super(client, serializer, mapper, translator, logger, options);
    this.repository = repository;
  }

  private readonly repository: InMemoryNoEventRepository;

  override createEvent(): Promise<GatewayResult<void>> {
    this.calls.push('create');
    this.repository.created = true;
    return Promise.resolve({ ok: true, value: undefined });
  }

  override setCurrentEvent(): Promise<GatewayResult<void>> {
    this.calls.push('setCurrent');
    this.repository.current = buildSnapshot();
    return Promise.resolve({ ok: true, value: undefined });
  }
}

afterEach(async () => {
  for (const unbind of unbinders.splice(0)) {
    unbind();
  }
  cleanupAdminDom();
  await disposeServiceKits();
});

interface Mounted {
  readonly root: HTMLElement;
  readonly kit: PracticeHandlerKit;
  readonly ui: AdminUiState;
  readonly unbind: Unbind;
}
/** 起動時の指定。 */
interface MountOptions {
  readonly loggedIn: boolean;
  /** 起動時の画面のモード（既定は交流戦）。 */
  readonly mode?: DisplayMode;
  /** 起動前に端末へ記憶させておく下部画面。 */
  readonly memory?: { readonly tab: 'match' | 'practice'; readonly screen: string };
  /** モードの保存先を制御できるサービスに差し替える。 */
  readonly modeService?: ModeService;
  /** 作業場・イベント管理のサービスを差し替える（現在のイベントの有無を制御する試験用）。 */
  readonly eventServices?: { readonly workspace: AdminWorkspace; readonly eventAdmin: EventAdminService };
}
/** 記憶の試験で使うチームID（試験キットのログイン状態のチーム）。 */
const KIT_TEAM_ID = 'service-kit';

/** 本番の `main.ts` と同じ形で、実サービス（接続できないホスト向け）・実の描画・実のハンドラをつないで起動する。 */
function mount(options: MountOptions): Mounted {
  window.location.hash = '';
  const kit = createPracticeHandlerKit('test/handlers', { loggedIn: options.loggedIn });
  const root = mountAdminRoot();
  const services = {
    ...kit.practiceCtx.services,
    ...(options.modeService === undefined ? {} : { mode: options.modeService }),
    ...(options.eventServices ?? {}),
  };
  if (options.memory !== undefined) {
    services.screenMemory.save(KIT_TEAM_ID, options.memory.tab, options.memory.screen);
  }
  // 再読み込み（復元）のときは前回のモードの画面を開く。既定は交流戦のモードとして起動する。
  services.mode.restore(options.mode ?? 'match');
  const unbind = bindAdminHandlers({
    root,
    services,
    ui: kit.ui,
    render: (route) =>
      renderAdminApp(root, {
        session: kit.services.session.model(),
        workspace: services.workspace.model(),
        route,
        mode: services.mode.current(),
        now: new Date(),
        pending: kit.services.undo.pending(new Date()),
        ui: kit.ui,
        practice: kit.practice.workspace.model(),
        publicUrl: 'https://example.github.io/pickle_league_manager/',
        teamChoices: services.teamChoices.model(),
        previewSchedule: (draft, roundCount) => services.eventAdmin.previewSchedule(draft, roundCount),
        drawQr: renderQrCode,
      }),
  });
  unbinders.push(unbind);
  kit.services.session.restore();
  return { root, kit, ui: kit.ui, unbind };
}

const tick = (ms = 50): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
const waitFor = async (condition: () => boolean, limitMs = 3000): Promise<void> => {
  for (let waited = 0; waited < limitMs && !condition(); waited += 20) {
    await tick(20);
  }
};

describe('bindAdminHandlers: 起動と認証前', () => {
  it('bindAdminHandlers_atStart_rendersLoginWhenLoggedOut', () => {
    const { root } = mount({ loggedIn: false });
    expect(root.querySelector('form[data-form="login"]')).not.toBeNull();
    expect(root.querySelector('nav.tabbar')).toBeNull();
  });

  it('bindAdminHandlers_atStart_rendersTabsWhenLoginWasKeptInStorage', () => {
    const { root } = mount({ loggedIn: true });
    expect(root.querySelector('nav.tabbar')).not.toBeNull();
    expect(root.querySelector('header .mode-toggle')).not.toBeNull();
    expect(root.querySelector('header .header-logout')).not.toBeNull();
    expect(root.querySelector('header .event-button')).toBeNull();
  });

  it('bindAdminHandlers_typingPin_enablesSubmitOnlyFromEightCharsWithoutRerender', async () => {
    const { root, ui, kit } = mount({ loggedIn: false });
    await kit.teamChoicesReady;
    await waitFor(() => root.querySelector('#team-select') !== null && !pick<HTMLSelectElement>(root, '#team-select').disabled);
    const input = pick<HTMLInputElement>(root, '#pin-input');
    const submit = pick<HTMLButtonElement>(root, '#login-submit');
    // 1文字ずつ打つと、全体実行（多数の試験ファイルが同時に動く）では1打鍵ごとの往復が遅くなり15秒に迫る。
    // 検証したいのは「入力イベントで送信ボタンの有効・無効だけが変わる」ことなので、まとめて入力する。
    await userEvent.selectOptions(pick(root, '#team-select'), 'bay-team');
    expect(ui.teamIdInput).toBe('bay-team');
    await userEvent.fill(input, 'abcdefg');
    expect(submit.disabled).toBe(true);
    await userEvent.fill(input, 'abcdefgh');
    expect(submit.disabled).toBe(false);
    expect(ui.pinInput).toBe('abcdefgh');
    expect(root.querySelector('#pin-input')).toBe(input);
  });

  it('bindAdminHandlers_toggleButton_switchesBetweenMaskedAndPlainKeepingInput', async () => {
    const { root } = mount({ loggedIn: false });
    await userEvent.fill(pick(root, '#pin-input'), 'abcdefgh');
    // ボタンの押下は DOM の click で行う（全体実行では userEvent の往復が1回あたり数秒かかるため）。
    pick<HTMLButtonElement>(root, '[data-action="toggle-pin"]').click();
    expect(pick<HTMLInputElement>(root, '#pin-input').type).toBe('text');
    expect(pick<HTMLInputElement>(root, '#pin-input').value).toBe('abcdefgh');
    pick<HTMLButtonElement>(root, '[data-action="toggle-pin"]').click();
    expect(pick<HTMLInputElement>(root, '#pin-input').type).toBe('password');
  });

  it('bindAdminHandlers_enterWithValidTeamIdAndPinWhenUnreachable_showsConnectionErrorAndKeepsNothingInStorage', async () => {
    const { root, kit } = mount({ loggedIn: false });
    await kit.teamChoicesReady;
    await waitFor(() => root.querySelector('#team-select') !== null && !pick<HTMLSelectElement>(root, '#team-select').disabled);
    await userEvent.selectOptions(pick(root, '#team-select'), 'bay-team');
    await userEvent.fill(pick(root, '#pin-input'), 'abcdefgh');
    await userEvent.keyboard('{Enter}');
    await waitFor(() => root.textContent?.includes('接続できませんでした') ?? false);
    expect(pick(root, '#login-message').textContent).toBe('接続できませんでした。通信を確認して再試行してください');
    expect(window.localStorage.getItem(ADMIN_SESSION_STORAGE_KEY)).toBeNull();
  });

  it('bindAdminHandlers_hashChangeWhileLoggedOut_keepsLogin', async () => {
    const { root } = mount({ loggedIn: false });
    window.location.hash = '#/edit';
    await tick();
    expect(root.querySelector('form[data-form="login"]')).not.toBeNull();
    expect(root.querySelector('nav.tabbar')).toBeNull();
  });
});

describe('bindAdminHandlers: ログイン後の画面移動', () => {
  it('bindAdminHandlers_hashChange_switchesSelectedTab', async () => {
    const { root } = mount({ loggedIn: true });
    for (const [hash, label] of [
      ['#/import', '⇪取込'],
      ['#/share', '▣QR'],
      ['#/settings', '⚙設定'],
    ] as const) {
      window.location.hash = hash;
      await waitFor(() => root.querySelector('nav.tabbar a[aria-selected="true"]')?.textContent === label);
      expect(pick(root, 'nav.tabbar a[aria-selected="true"]').textContent).toBe(label);
    }
  });

  it('bindAdminHandlers_eventsHashSpecifiedDirectly_doesNotOpenEventsScreen_AC053', async () => {
    const { root } = mount({ loggedIn: true });
    window.location.hash = '#/events';
    await waitFor(() => root.querySelector('nav.tabbar a[aria-selected="true"]') !== null);
    await tick(100);
    expect(root.querySelector('[data-action="new-event"]')).toBeNull();
    expect(root.querySelector('[data-action="make-current"]')).toBeNull();
    expect(pick(root, 'nav.tabbar a[aria-selected="true"]').textContent).toBe('▶進行');
    expect(parseAdminHash('#/events', true, 'match')).toBe('progress');
  });

  it('bindAdminHandlers_noEventTeam_createFromNoEventScreen_becomesCurrentAndOpensSettings', async () => {
    const repository = new InMemoryNoEventRepository();
    const base = createPracticeHandlerKit('test/handlers-no-event', { loggedIn: true });
    const gateway = new NoEventCreateGateway(
      base.kit.client,
      new AdminRpcPayloadSerializer(),
      new AdminRpcResultMapper(),
      new SupabaseErrorTranslator(),
      base.kit.logger,
      { requestTimeoutMs: UNREACHABLE_TIMEOUT_MS },
      repository,
    );
    const workspace = new AdminWorkspace(repository, base.kit.notifier, base.kit.logger);
    const { root, ui } = mount({
      loggedIn: true,
      mode: 'match',
      eventServices: { workspace, eventAdmin: new EventAdminService(repository, gateway, base.kit.executor, base.kit.logger) },
    });
    // 作業場の開始は本番では main.ts のセッション購読が行う。ここでは同じチームで直接始める。
    workspace.start(TeamId.create(KIT_TEAM_ID));
    await waitFor(() => root.querySelector('main [data-action="new-event"]') !== null);
    expect(pick(root, 'main p.warn').textContent).toBe('現在のイベントがありません');
    pick<HTMLButtonElement>(root, 'main [data-action="new-event"]').click();
    await waitFor(() => root.querySelector('dialog') !== null);
    await userEvent.type(pick(root, '#dialog-input'), '2027春 交流戦');
    await userEvent.keyboard('{Enter}');
    await waitFor(() => window.location.hash === '#/settings' && repository.current !== null && root.querySelector('main [data-action="new-event"]') === null);
    expect(gateway.calls).toEqual(['create', 'setCurrent']);
    expect(window.location.hash).toBe('#/settings');
    expect(ui.dialog).toBeNull();
    expect(root.querySelector('dialog')).toBeNull();
    expect(root.querySelector('main [data-action="new-event"]')).toBeNull();
    expect(root.textContent).not.toContain('現在のイベントがありません');
    workspace.stop();
  }, 30_000);

  it('bindAdminHandlers_dataScreensWithoutSnapshot_showLoadingInsteadOfBlank', async () => {
    const { root } = mount({ loggedIn: true });
    window.location.hash = '#/edit';
    await waitFor(() => root.querySelector('nav.tabbar a[aria-selected="true"]')?.textContent === '✎編集');
    expect(root.querySelector('.skeleton')).not.toBeNull();
  });

  it('bindAdminHandlers_unknownHashWhileLoggedIn_showsProgressTabSelected', async () => {
    const { root } = mount({ loggedIn: true });
    window.location.hash = '#/nonsense';
    await tick();
    expect(pick(root, 'nav.tabbar a[aria-selected="true"]').textContent).toBe('▶進行');
    expect(parseAdminHash(window.location.hash, true, 'match')).toBe('progress');
  });

  it('bindAdminHandlers_logoutButton_returnsToLoginAndClearsStoredLogin', async () => {
    const { root, kit } = mount({ loggedIn: true });
    expect(window.localStorage.getItem(ADMIN_SESSION_STORAGE_KEY)).not.toBeNull();
    await userEvent.click(pick(root, '[data-action="logout"]'));
    expect(root.querySelector('form[data-form="login"]')).not.toBeNull();
    expect(window.localStorage.getItem(ADMIN_SESSION_STORAGE_KEY)).toBeNull();
    expect(kit.services.session.model().state).toBe('LoggedOut');
  });
});

describe('bindAdminHandlers: ダイアログの操作', () => {
  async function openCreateDialog(): Promise<Mounted> {
    const mounted = mount({ loggedIn: true });
    await showCreateDialogIn(mounted);
    return mounted;
  }

  it('bindAdminHandlers_openedDialog_isModalWithFocusedInput', async () => {
    const { root } = await openCreateDialog();
    const dialog = pick<HTMLDialogElement>(root, 'dialog');
    expect(dialog.open).toBe(true);
    expect(document.activeElement).toBe(pick(root, '#dialog-input'));
  });

  it('bindAdminHandlers_enterWithEmptyName_showsRequiredErrorInsideDialog', async () => {
    const { root } = await openCreateDialog();
    await userEvent.keyboard('{Enter}');
    await waitFor(() => (root.querySelector('#dialog-error')?.textContent ?? '') !== '');
    expect(pick(root, '#dialog-error').textContent).toBe('入力してください');
    expect(pick<HTMLDialogElement>(root, 'dialog').open).toBe(true);
  });

  it('bindAdminHandlers_typingInDialog_updatesDraftWithoutReplacingTheInput', async () => {
    const { root, ui } = await openCreateDialog();
    const input = pick<HTMLInputElement>(root, '#dialog-input');
    await userEvent.type(input, '2027春');
    expect(ui.dialog).toMatchObject({ kind: 'DLG-7', draft: '2027春' });
    expect(root.querySelector('#dialog-input')).toBe(input);
  });

  it('bindAdminHandlers_validNameWhenUnreachable_keepsDialogOpenWithRetryMessage', async () => {
    const { root } = await openCreateDialog();
    await userEvent.type(pick(root, '#dialog-input'), '2027春 交流戦');
    await userEvent.keyboard('{Enter}');
    await waitFor(() => (root.querySelector('#dialog-error')?.textContent ?? '') !== '');
    expect(pick(root, '#dialog-error').textContent).toBe('保存できませんでした（通信エラー）。もう一度お試しください');
    expect(pick<HTMLDialogElement>(root, 'dialog').open).toBe(true);
    expect(pick<HTMLInputElement>(root, '#dialog-input').value).toBe('2027春 交流戦');
  });

  it('bindAdminHandlers_escape_closesDialog', async () => {
    const { root, ui } = await openCreateDialog();
    await userEvent.keyboard('{Escape}');
    await waitFor(() => root.querySelector('dialog') === null);
    expect(root.querySelector('dialog')).toBeNull();
    expect(ui.dialog).toBeNull();
  });

  it('bindAdminHandlers_cancelButton_closesDialog', async () => {
    const { root } = await openCreateDialog();
    await userEvent.click(pick(root, '[data-action="dialog-cancel"]'));
    expect(root.querySelector('dialog')).toBeNull();
  });

  it('bindAdminHandlers_escapeWithTypedDraft_discardsDraftAndContextSoReopeningStartsEmpty', async () => {
    const mounted = await openCreateDialog();
    const { root, ui } = mounted;
    await userEvent.type(pick(root, '#dialog-input'), '途中');
    expect(ui.dialog).toMatchObject({ kind: 'DLG-7', draft: '途中' });
    await userEvent.keyboard('{Escape}');
    await waitFor(() => root.querySelector('dialog') === null);
    // 閉じた時点で入力の状態と文脈が残っていないこと（開き直しの空の入力は、その上で確かめる）。
    expect(ui.dialog).toBeNull();
    expect(ui.dialogContext).toBeNull();
    await showCreateDialogIn(mounted);
    expect(pick<HTMLInputElement>(root, '#dialog-input').value).toBe('');
    expect(ui.dialog).toMatchObject({ kind: 'DLG-7', draft: '' });
  });
});

describe('bindAdminHandlers: 設定の入力欄の登録', () => {
  function withSettingsDraft(): Mounted {
    const mounted = mount({ loggedIn: true });
    mounted.ui.settings = {
      eventId: 'draft-event',
      baseRevision: 1,
      values: { eventName: '交流戦', team1Name: '赤', team2Name: '白', startTime: '19:00', matchMinutes: '10', courtCount: '2' },
      issues: {},
      statusText: '保存しました',
    };
    return mounted;
  }
  function typeInto(root: HTMLElement, field: string, value: string): void {
    const input = document.createElement('input');
    input.dataset['input'] = field;
    input.value = value;
    root.append(input);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }

  it('bindAdminHandlers_inputOfRegisteredSettingsField_updatesDraftValue', () => {
    const { root, ui } = withSettingsDraft();
    typeInto(root, 'eventName', '春の交流戦');
    expect(ui.settings?.values.eventName).toBe('春の交流戦');
    expect(ui.settings?.statusText).toBe('');
  });

  it.each(['team1Roster', 'team2Roster'])('bindAdminHandlers_inputOfRemovedRosterField_%s_isIgnored', (field) => {
    const { root, ui } = withSettingsDraft();
    typeInto(root, field, '山田');
    expect(ui.settings?.statusText).toBe('保存しました');
    expect(Object.keys(ui.settings?.values ?? {})).not.toContain(field);
  });
});

describe('bindAdminHandlers: 解除', () => {
  it('bindAdminHandlers_afterUnbind_clicksAndInputsDoNothing', async () => {
    const { root, unbind, ui } = mount({ loggedIn: false });
    unbind();
    await userEvent.click(pick(root, '[data-action="toggle-pin"]'));
    await userEvent.type(pick(root, '#pin-input'), 'abc');
    expect(ui.showPin).toBe(false);
    expect(ui.pinInput).toBe('');
  });

  it('bindAdminHandlers_afterUnbind_sessionChangesNoLongerRerender', async () => {
    const { root, unbind, kit } = mount({ loggedIn: true });
    unbind();
    kit.services.session.logout();
    await tick();
    expect(root.querySelector('nav.tabbar')).not.toBeNull();
  });
});

describe('bindAdminHandlers: セッション変化への追従', () => {
  it('bindAdminHandlers_tokenRejectedElsewhere_switchesToLoginWithNotice', async () => {
    const { root, kit } = mount({ loggedIn: true });
    kit.services.session.onTokenRejected();
    await waitFor(() => root.querySelector('form[data-form="login"]') !== null);
    expect(pick(root, '#login-message').textContent).toBe('ログインの有効期限が切れました。もう一度ログインしてください');
  });

  it('bindAdminHandlers_lockedSession_countsDownAndReturnsToLoginForm', async () => {
    const { root, kit } = mount({ loggedIn: true });
    kit.services.session.onLocked(new Date(Date.now() + 1500));
    await waitFor(() => (root.querySelector('#login-message')?.textContent ?? '').includes('秒後に再試行'));
    expect(pick(root, '#login-message').textContent).toMatch(/PINの入力に複数回失敗したため、[12]秒後に再試行してください/);
    await waitFor(() => kit.services.session.model().state === 'LoggedOut', 4000);
    expect(kit.services.session.model().state).toBe('LoggedOut');
    expect(pick<HTMLInputElement>(root, '#pin-input')).toBeTruthy();
  });
});

function uuid(n: number): string {
  return `00000000-0000-4000-9000-${String(n).padStart(12, '0')}`;
}
/** 参加中の選手が count 人いる練習の記録。 */
function participatingRecord(count: number): PracticeRecord {
  let record = PracticeRecord.empty();
  for (let i = 1; i <= count; i += 1) {
    const added = record.addMember(`選手${String(i)}`, i % 2 === 0 ? 'FEMALE' : 'MALE', MemberId.of(uuid(i)));
    if (!added.ok) {
      throw new Error('setup');
    }
    record = added.value;
  }
  return record.setAllParticipation(true);
}
/** ログイン済みで、練習の画面（指定の切り替え）を開いた状態で起動する。 */
async function mountPractice(view: 'play' | 'roster' | 'settings' | 'standings' | 'share', record: PracticeRecord = PracticeRecord.empty()): Promise<Mounted> {
  const mounted = mount({ loggedIn: true, mode: 'practice' });
  mounted.kit.server.state = { record, standings: [] };
  await mounted.kit.practice.workspace.start();
  mounted.ui.practice.view = view;
  window.location.hash = '#/practice';
  await waitFor(() => mounted.root.querySelector(`#practice-tab-${view}[aria-selected="true"]`) !== null && mounted.root.querySelector('#practice-panel') !== null);
  return mounted;
}
describe('bindAdminHandlers: 練習の入力・フォーム・購読', () => {
  it('bindAdminHandlers_practiceHashWithoutLogin_rendersLoginNotPractice_AC035', () => {
    const { root } = mount({ loggedIn: false });
    window.location.hash = '#/practice';
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    expect(root.querySelector('form[data-form="login"]')).not.toBeNull();
    expect(root.querySelector('.practice')).toBeNull();
    expect(parseAdminHash('#/practice', false, 'practice')).toBe('login');
  });
  it('bindAdminHandlers_practiceHashLoggedIn_rendersPracticeWithPracticeTabBar', async () => {
    const { root } = await mountPractice('play');
    expect(root.querySelector('.practice')).not.toBeNull();
    expect(pick(root, 'nav.tabbar').getAttribute('aria-label')).toBe('練習メニュー');
    expect(root.querySelector('#practice-panel')).not.toBeNull();
  });
  it('bindAdminHandlers_typingMemberName_updatesUiWithoutRerenderingTheField', async () => {
    const { root, ui } = await mountPractice('roster');
    const input = pick<HTMLInputElement>(root, '#practice-member-name');
    await userEvent.type(input, '山口');
    expect(ui.practice.memberNameInput).toBe('山口');
    expect(root.querySelector('#practice-member-name')).toBe(input);
  });
  it('bindAdminHandlers_enterInMemberForm_addsMemberThroughSubmitBranch', async () => {
    const { root, kit } = await mountPractice('roster');
    await userEvent.type(pick(root, '#practice-member-name'), '山口{Enter}');
    await waitFor(() => kit.practice.workspace.model().record.roster.members.length === 1);
    expect(kit.practice.workspace.model().record.roster.members[0]!.name.value).toBe('山口');
    expect(kit.enqueued.map((c) => c.rpc)).toEqual(['upsertMember']);
    await waitFor(() => root.querySelector('.practice-member') !== null);
    expect(pick<HTMLInputElement>(root, '#practice-member-name').value).toBe('');
  });
  it('bindAdminHandlers_clickingGenderButton_updatesUiThroughClickBranch', async () => {
    const { root, ui } = await mountPractice('roster');
    await userEvent.click(pick(root, '.gender-buttons[data-gender-field="add"] [data-gender="FEMALE"]'));
    expect(ui.practice.memberGenderInput).toBe('FEMALE');
    await waitFor(() => root.querySelector('.gender-buttons[data-gender-field="add"] [data-gender="FEMALE"][aria-pressed="true"]') !== null);
  });
  it('bindAdminHandlers_courtCountEnteredThenStartButtonClickedDirectly_createsRoundWithThatCourtCount_SG05', async () => {
    const { root, kit, ui } = await mountPractice('play', participatingRecord(8));
    // 欄に入力したまま、欄を離れずに直接ボタンを押す（押した瞬間に欄の change が起きる）。
    await userEvent.fill(pick(root, '#practice-court-count'), '1');
    await userEvent.click(pick(root, '#practice-round-start'));
    await waitFor(() => kit.practice.workspace.model().record.rounds.length > 0);
    expect(ui.practice.courtCountInput).toBe('1');
    const rounds = kit.practice.workspace.model().record.rounds;
    expect(rounds).toHaveLength(1);
    expect(rounds[0]!.matches).toHaveLength(1);
  });
  it('bindAdminHandlers_redrawWhilePointerIsDown_keepsPressedButtonAndRedrawsAfterRelease_SG05', async () => {
    const { root, ui } = await mountPractice('play');
    const button = pick<HTMLButtonElement>(root, '#practice-round-start');
    button.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    ui.practice.courtCountInput = '3';
    await tick(30);
    expect(button.isConnected).toBe(true);
    expect(root.querySelector('#practice-round-start')).toBe(button);
    button.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
    button.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
    await waitFor(() => root.querySelector('#practice-round-start') !== button);
    expect(root.querySelector('#practice-round-start')).not.toBe(button);
  });
  it('bindAdminHandlers_choosingCsvFile_importsRosterAndClearsFileInput_AC073', async () => {
    const { root, kit, ui } = await mountPractice('roster');
    const file = pick<HTMLInputElement>(root, '#practice-csv-file');
    await userEvent.upload(file, new File([new TextEncoder().encode('山口,男\n田中,女\n')], 'roster.csv', { type: 'text/csv' }));
    await waitFor(() => ui.practice.importSummary !== null);
    expect(ui.practice.importSummary).toEqual({ added: 2, skipped: 0 });
    expect(kit.practice.workspace.model().record.roster.members).toHaveLength(2);
  });
  it('bindAdminHandlers_unknownFormAndUnknownInput_areIgnored', async () => {
    const { root, ui } = await mountPractice('roster');
    const before = JSON.stringify(ui.practice);
    const form = document.createElement('form');
    form.dataset['form'] = 'unknown-form';
    root.append(form);
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    const input = document.createElement('input');
    input.dataset['input'] = 'other-field';
    root.append(input);
    input.value = 'x';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    expect(JSON.stringify(ui.practice)).toBe(before);
  });
  it('bindAdminHandlers_practiceWorkspaceChange_redrawsScreen', async () => {
    const { root, kit } = await mountPractice('roster');
    const id = MemberId.of(uuid(90));
    kit.practice.workspace.apply((record) => {
      const added = record.addMember('追加された人', 'UNSET', id);
      return added.ok ? { ok: true, value: { record: added.value, operation: null } } : added;
    });
    await waitFor(() => (root.querySelector('.practice-member-list')?.textContent ?? '').includes('追加された人'));
    expect(pick(root, '.practice-member-list').textContent).toContain('追加された人');
  });
  it('bindAdminHandlers_existingSettingsAndLoginBranches_stillWorkWithPracticeState', async () => {
    const { root, ui } = mount({ loggedIn: false });
    await userEvent.fill(pick(root, '#pin-input'), 'abcdefgh');
    expect(ui.pinInput).toBe('abcdefgh');
    expect(ui.practice.memberNameInput).toBe('');
  });
});
const OK: GatewayResult<void> = { ok: true, value: undefined };
const COMMUNICATION: GatewayResult<void> = { ok: false, code: 'COMMUNICATION' };

/** `setMode` の呼び出しを記録し、結果を順に設定できる本物のゲートウェイ実装（`setMode` 以外は接続できないホストへ向かう）。 */
class RecordingModeGateway extends SupabaseAdminCommandGateway {
  readonly calls: Array<'practice' | 'match'> = [];
  private readonly results: GatewayResult<void>[] = [];
  plan(result: GatewayResult<void>): void {
    this.results.push(result);
  }
  override setMode(_token: AdminToken, mode: 'practice' | 'match'): Promise<GatewayResult<void>> {
    this.calls.push(mode);
    return Promise.resolve(this.results.shift() ?? OK);
  }
}

/** モードの保存先を記録するサービスで起動する。 */
function mountWithRecordingMode(options: { mode: DisplayMode; memory?: MountOptions['memory'] }): Mounted & { readonly gateway: RecordingModeGateway; readonly modeService: ModeService } {
  const probe = createPracticeHandlerKit('test/handlers-mode', { loggedIn: true });
  const gateway = new RecordingModeGateway(
    probe.kit.client,
    new AdminRpcPayloadSerializer(),
    new AdminRpcResultMapper(),
    new SupabaseErrorTranslator(),
    probe.kit.logger,
    { requestTimeoutMs: UNREACHABLE_TIMEOUT_MS },
  );
  const modeService = new ModeService(gateway, probe.kit.executor, probe.kit.logger);
  const mounted = mount({ loggedIn: true, mode: options.mode, memory: options.memory, modeService });
  return { ...mounted, gateway, modeService };
}

describe('bindAdminHandlers: 上部タブ・記憶・ハッシュの書き換え（D-034）', () => {
  it('bindAdminHandlers_hashPointingToOtherSide_isRewrittenWithoutAddingHistory_AC012', async () => {
    const { kit } = mount({ loggedIn: true, mode: 'practice' });
    window.location.hash = '#/progress';
    const lengthAfterNavigation = window.history.length;
    await waitFor(() => window.location.hash === '#/practice');
    expect(window.location.hash).toBe('#/practice');
    expect(window.history.length).toBe(lengthAfterNavigation);
    expect(kit.services.mode.current()).toBe('practice');
  });
  it('bindAdminHandlers_practiceHashInMatchMode_isRewrittenToRememberedMatchScreen_AC012', async () => {
    mount({ loggedIn: true, mode: 'match', memory: { tab: 'match', screen: 'share' } });
    window.location.hash = '#/practice';
    await waitFor(() => window.location.hash === '#/share');
    expect(window.location.hash).toBe('#/share');
  });
  it('bindAdminHandlers_unknownHashInMatchMode_isNotRewritten', async () => {
    const { root } = mount({ loggedIn: true, mode: 'match' });
    window.location.hash = '#/nonsense';
    await tick(100);
    expect(window.location.hash).toBe('#/nonsense');
    expect(pick(root, 'nav.tabbar a[aria-selected="true"]').textContent).toBe('▶進行');
  });
  it('bindAdminHandlers_hashOfUnselectedMode_isNotRewritten', async () => {
    mount({ loggedIn: true, mode: 'unselected' });
    window.location.hash = '#/edit';
    await tick(100);
    expect(window.location.hash).toBe('#/edit');
  });
  it('bindAdminHandlers_loginWithRememberedMatchScreen_opensThatScreen_AC012', async () => {
    const { root } = mount({ loggedIn: true, mode: 'match', memory: { tab: 'match', screen: 'settings' } });
    await waitFor(() => root.querySelector('nav.tabbar a[aria-selected="true"]')?.textContent === '⚙設定');
    expect(pick(root, 'nav.tabbar a[aria-selected="true"]').textContent).toBe('⚙設定');
  });
  it('bindAdminHandlers_emptyHashWithRememberedMatchScreen_opensThatScreenAndKeepsHashEmpty_AC012', async () => {
    const { root } = mount({ loggedIn: true, mode: 'match', memory: { tab: 'match', screen: 'share' } });
    await waitFor(() => root.querySelector('#public-url') !== null);
    expect(pick(root, 'nav.tabbar a[aria-selected="true"]').textContent).toContain('QR');
    // 空のハッシュは書き換えない（delta-design D-T5。対象は既知のハッシュだけ）。
    expect(window.location.hash).toBe('');
  });
  it('bindAdminHandlers_loginWithRememberedPracticeView_opensThatView_AC013', async () => {
    const { root, ui } = mount({ loggedIn: true, mode: 'practice', memory: { tab: 'practice', screen: 'roster' } });
    await waitFor(() => ui.practice.view === 'roster');
    expect(ui.practice.view).toBe('roster');
    await waitFor(() => root.querySelector('nav.tabbar [aria-selected="true"]')?.textContent?.includes('名簿') === true);
    expect(pick(root, 'nav.tabbar [aria-selected="true"]').textContent).toContain('名簿');
  });
  it('bindAdminHandlers_tamperedMemory_fallsBackToDefaultScreens', async () => {
    const { ui } = mount({ loggedIn: true, mode: 'practice', memory: { tab: 'practice', screen: '<script>' } });
    await tick(100);
    expect(ui.practice.view).toBe('play');
  });
  it('bindAdminHandlers_changingScreens_rememberedPerTab_AC011', async () => {
    const { kit, root } = mount({ loggedIn: true, mode: 'match' });
    window.location.hash = '#/share';
    await waitFor(() => kit.services.screenMemory.load(KIT_TEAM_ID, 'match') === 'share');
    expect(kit.services.screenMemory.load(KIT_TEAM_ID, 'match')).toBe('share');
    expect(kit.services.screenMemory.load(KIT_TEAM_ID, 'practice')).toBeNull();
    expect(root.querySelector('nav.tabbar')).not.toBeNull();
  });
  it('bindAdminHandlers_practiceViewButton_remembersViewAndDoesNotSaveMode_AC009', async () => {
    const { kit, root, ui, gateway } = mountWithRecordingMode({ mode: 'practice' });
    await waitFor(() => root.querySelector('nav.tabbar') !== null);
    pick<HTMLElement>(root, '#practice-tab-roster').click();
    await waitFor(() => kit.services.screenMemory.load(KIT_TEAM_ID, 'practice') === 'roster');
    expect(ui.practice.view).toBe('roster');
    expect(gateway.calls).toEqual([]);
  });
  it('bindAdminHandlers_hashMoveInMatchMode_doesNotSaveMode_AC009', async () => {
    const { gateway } = mountWithRecordingMode({ mode: 'match' });
    window.location.hash = '#/share';
    await tick(100);
    expect(gateway.calls).toEqual([]);
  });
  it('bindAdminHandlers_topTabButton_switchesModeAndSavesOnce_AC003', async () => {
    const { root, gateway, modeService } = mountWithRecordingMode({ mode: 'match' });
    await waitFor(() => root.querySelector('[data-action="switch-tab"][data-mode="practice"]') !== null);
    pick<HTMLElement>(root, '[data-action="switch-tab"][data-mode="practice"]').click();
    await waitFor(() => gateway.calls.length === 1);
    expect(modeService.current()).toBe('practice');
    expect(gateway.calls).toEqual(['practice']);
    await waitFor(() => window.location.hash === '#/practice');
    expect(window.location.hash).toBe('#/practice');
  });
  it('bindAdminHandlers_onlineEvent_resendsUnsyncedMode_AC076', async () => {
    const { gateway, modeService } = mountWithRecordingMode({ mode: 'match' });
    gateway.plan(COMMUNICATION);
    await modeService.select('practice');
    expect(modeService.hasUnsynced()).toBe(true);
    window.dispatchEvent(new Event('online'));
    await waitUntil(() => !modeService.hasUnsynced(), 'online で保存待ちが再送される');
    expect(gateway.calls).toEqual(['practice', 'practice']);
  });
  it('bindAdminHandlers_every15Ticks_resendsUnsyncedMode_AC076', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    try {
      const { gateway, modeService } = mountWithRecordingMode({ mode: 'match' });
      gateway.plan(COMMUNICATION);
      await modeService.select('practice');
      expect(modeService.hasUnsynced()).toBe(true);
      await vi.advanceTimersByTimeAsync(14_000);
      expect(gateway.calls).toEqual(['practice']);
      await vi.advanceTimersByTimeAsync(1_000);
      await waitUntil(() => !modeService.hasUnsynced(), '15秒で保存待ちが再送される');
      expect(gateway.calls).toEqual(['practice', 'practice']);
    } finally {
      vi.useRealTimers();
    }
  });
  it('bindAdminHandlers_afterUnbind_onlineEventNoLongerResends', async () => {
    const { gateway, modeService, unbind } = mountWithRecordingMode({ mode: 'match' });
    gateway.plan(COMMUNICATION);
    await modeService.select('practice');
    unbind();
    window.dispatchEvent(new Event('online'));
    await tick(100);
    expect(gateway.calls).toEqual(['practice']);
  });
  it('bindAdminHandlers_afterUnbind_standingsRefreshStops', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    try {
      const { kit, unbind } = await mountPractice('standings');
      const refresh = vi.spyOn(kit.practice.workspace, 'refreshProgress');
      await vi.advanceTimersByTimeAsync(30_000);
      expect(refresh).toHaveBeenCalled();
      unbind();
      refresh.mockClear();
      await vi.advanceTimersByTimeAsync(90_000);
      expect(refresh).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });
  it('bindAdminHandlers_escapeOnDialog_closesDialogOnly', async () => {
    const mounted = mount({ loggedIn: true, mode: 'match' });
    await showCreateDialogIn(mounted);
    await userEvent.keyboard('{Escape}');
    await waitFor(() => mounted.ui.dialog === null);
    expect(mounted.ui.dialog).toBeNull();
    expect(mounted.root.querySelector('dialog')).toBeNull();
  });
});

/** 確認ダイアログ（DLG-7）を状態の設定で開く（イベント管理の画面は上部から開けなくなったため。DLG-n の Esc・入力の結線の試験用）。 */
async function showCreateDialogIn(mounted: Mounted): Promise<void> {
  mounted.ui.dialog = { kind: 'DLG-7', draft: '', error: null, busy: false };
  mounted.ui.dialogContext = { kind: 'create-event', eventId: uuid(1) };
  window.dispatchEvent(new HashChangeEvent('hashchange'));
  await waitFor(() => mounted.root.querySelector('dialog') !== null);
}

describe('bindAdminHandlers: 練習用モーダルの閉じる操作・選択の解除（D-025）', () => {
  const MODAL = 'dialog#practice-modal';
  const gearOf = (n: number): string => `#practice-member-gear-${uuid(n)}`;
  const pencilOf = (n: number): string => `#practice-member-edit-${uuid(n)}`;
  const modalOf = (root: HTMLElement): HTMLDialogElement | null => root.querySelector<HTMLDialogElement>(MODAL);
  const closedBy = {
    escape: async (): Promise<void> => {
      await userEvent.keyboard('{Escape}');
    },
    backdrop: (root: HTMLElement): void => {
      // 暗い背景のタップは、押し始めも離したときも dialog 自身を target とする（余白 0 の dialog では中身のクリックと混ざらない）。
      const modal = pick<HTMLDialogElement>(root, MODAL);
      modal.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
      modal.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    },
    button: (root: HTMLElement): void => {
      pick<HTMLElement>(root, '#practice-modal-close').click();
    },
  };

  it('bindAdminHandlers_escapeOnPracticeModal_closesModalWithoutOpeningAConfirmDialog_AC013', async () => {
    const { root, ui } = await mountPractice('roster', participatingRecord(2));
    pick<HTMLElement>(root, gearOf(1)).click();
    await waitFor(() => modalOf(root)?.open === true);
    expect(ui.practice.settingsMemberId).toBe(uuid(1));
    await closedBy.escape();
    await waitFor(() => modalOf(root) === null);
    expect(modalOf(root)).toBeNull();
    expect(ui.practice.settingsMemberId).toBeNull();
    expect(ui.dialog).toBeNull();
  });
  it('bindAdminHandlers_cancelEventOnPracticeModal_isPreventedAndClosesThroughState_AC013', async () => {
    const { root, ui } = await mountPractice('roster', participatingRecord(2));
    pick<HTMLElement>(root, pencilOf(1)).click();
    await waitFor(() => modalOf(root)?.open === true);
    const event = new Event('cancel', { bubbles: false, cancelable: true });
    pick<HTMLDialogElement>(root, MODAL).dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
    await waitFor(() => modalOf(root) === null);
    expect(ui.practice.editingMemberId).toBeNull();
  });
  it('bindAdminHandlers_escapeOnConfirmDialog_stillClosesWithCloseDialog_AC013', async () => {
    const mounted = await mountPractice('roster', participatingRecord(2));
    mounted.ui.dialog = { kind: 'DLG-10', pendingCount: 1 };
    mounted.ui.dialogContext = { kind: 'logout-pending' };
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    await waitFor(() => mounted.root.querySelector('dialog') !== null);
    expect(modalOf(mounted.root)).toBeNull();
    await userEvent.keyboard('{Escape}');
    await waitFor(() => mounted.ui.dialog === null);
    expect(mounted.ui.dialog).toBeNull();
    expect(mounted.root.querySelector('dialog')).toBeNull();
  });
  it('bindAdminHandlers_clickOnBackdrop_closesModal_AC013', async () => {
    const { root, ui } = await mountPractice('roster', participatingRecord(2));
    pick<HTMLElement>(root, gearOf(1)).click();
    await waitFor(() => modalOf(root)?.open === true);
    closedBy.backdrop(root);
    await waitFor(() => modalOf(root) === null);
    expect(ui.practice.settingsMemberId).toBeNull();
  });
  it('bindAdminHandlers_clickOnModalContent_doesNotCloseModal_AC013', async () => {
    const { root, ui } = await mountPractice('roster', participatingRecord(2));
    pick<HTMLElement>(root, gearOf(1)).click();
    await waitFor(() => modalOf(root)?.open === true);
    pick<HTMLElement>(root, '.practice-modal-body').click();
    pick<HTMLElement>(root, '#practice-modal-title').click();
    await tick(100);
    expect(modalOf(root)?.open).toBe(true);
    expect(ui.practice.settingsMemberId).toBe(uuid(1));
  });
  it('bindAdminHandlers_pressStartedOnInputAndReleasedOnBackdrop_doesNotCloseModalNorDiscardInput_AC015', async () => {
    const { root, ui } = await mountPractice('roster', participatingRecord(2));
    pick<HTMLElement>(root, pencilOf(1)).click();
    await waitFor(() => modalOf(root)?.open === true);
    await userEvent.fill(pick(root, '#practice-edit-name'), '書きかけの名前');
    // 欄で文字を選ぼうと押し始め、背景で離すと、click の target は共通の祖先である dialog 自身になる。
    pick<HTMLElement>(root, '#practice-edit-name').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    pick<HTMLDialogElement>(root, MODAL).dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await tick(100);
    expect(modalOf(root)?.open).toBe(true);
    expect(ui.practice.editingMemberId).toBe(uuid(1));
    expect(ui.practice.editNameInput).toBe('書きかけの名前');
  });
  it('bindAdminHandlers_backdropClickAfterAnInputPress_closesOnlyWhenTheNextPressStartsOnBackdrop_AC013', async () => {
    const { root, ui } = await mountPractice('roster', participatingRecord(2));
    pick<HTMLElement>(root, pencilOf(1)).click();
    await waitFor(() => modalOf(root)?.open === true);
    pick<HTMLElement>(root, '#practice-edit-name').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    pick<HTMLDialogElement>(root, MODAL).dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await tick(50);
    expect(modalOf(root)?.open).toBe(true);
    // 判定のあとは元に戻る。次に背景で押し始めたタップは閉じる。
    closedBy.backdrop(root);
    await waitFor(() => modalOf(root) === null);
    expect(ui.practice.editingMemberId).toBeNull();
  });
  it.each(['escape', 'backdrop', 'button'] as const)('bindAdminHandlers_closingEditModalBy_%s_discardsInput_AC015', async (route) => {
    const { root, ui, kit } = await mountPractice('roster', participatingRecord(2));
    pick<HTMLElement>(root, pencilOf(1)).click();
    await waitFor(() => modalOf(root)?.open === true);
    await userEvent.fill(pick(root, '#practice-edit-name'), '書きかけの名前');
    expect(ui.practice.editNameInput).toBe('書きかけの名前');
    const before = kit.enqueued.length;
    if (route === 'escape') {
      await closedBy.escape();
    } else if (route === 'backdrop') {
      closedBy.backdrop(root);
    } else {
      closedBy.button(root);
    }
    await waitFor(() => modalOf(root) === null);
    expect(ui.practice.editingMemberId).toBeNull();
    // 破棄した入力は、開き直したときに残らない（元の名前から始まる）。
    pick<HTMLElement>(root, pencilOf(1)).click();
    await waitFor(() => modalOf(root)?.open === true);
    expect(pick<HTMLInputElement>(root, '#practice-edit-name').value).toBe('選手1');
    expect(kit.practice.workspace.model().record.roster.members[0]!.name.value).toBe('選手1');
    expect(kit.enqueued.length).toBe(before);
  });
  it.each(['escape', 'backdrop', 'button'] as const)('bindAdminHandlers_closingSettingsModalBy_%s_keepsAutosavedSettings_AC015', async (route) => {
    const { root, ui, kit } = await mountPractice('roster', participatingRecord(3));
    pick<HTMLElement>(root, gearOf(1)).click();
    await waitFor(() => modalOf(root)?.open === true);
    const before = kit.enqueued.length;
    pick<HTMLElement>(root, `${MODAL} [data-action="practice-avoid-pair"]`).click();
    await waitFor(() => kit.enqueued.length > before);
    const saved = kit.practice.workspace.model().record.settings;
    if (route === 'escape') {
      await closedBy.escape();
    } else if (route === 'backdrop') {
      closedBy.backdrop(root);
    } else {
      closedBy.button(root);
    }
    await waitFor(() => modalOf(root) === null);
    expect(ui.practice.settingsMemberId).toBeNull();
    expect(kit.practice.workspace.model().record.settings).toEqual(saved);
    expect(kit.enqueued.length).toBeGreaterThan(before);
  });
  it('bindAdminHandlers_switchingBottomViewAwayFromPlay_clearsSwapSelection_AC040', async () => {
    const { root, ui } = await mountPractice('play', participatingRecord(4));
    ui.practice.swapFirst = uuid(1);
    pick<HTMLElement>(root, '#practice-tab-roster').click();
    await waitFor(() => ui.practice.view === 'roster');
    expect(ui.practice.swapFirst).toBeNull();
  });
  it('bindAdminHandlers_refreshWhilePracticeViewIsNotPlay_clearsSwapSelection_AC040', async () => {
    const { ui } = await mountPractice('roster', participatingRecord(4));
    ui.practice.swapFirst = uuid(1);
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    await waitFor(() => ui.practice.swapFirst === null);
    expect(ui.practice.swapFirst).toBeNull();
  });
  it('bindAdminHandlers_refreshOnPlayView_keepsSwapSelection_AC040', async () => {
    const { ui } = await mountPractice('play', participatingRecord(4));
    ui.practice.swapFirst = uuid(1);
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    await tick(100);
    expect(ui.practice.swapFirst).toBe(uuid(1));
  });
  it('bindAdminHandlers_switchingFromPracticeToMatch_clearsSwapSelection_AC040', async () => {
    const { root, ui } = await mountPractice('play', participatingRecord(4));
    ui.practice.swapFirst = uuid(1);
    pick<HTMLElement>(root, '[data-action="switch-tab"][data-mode="match"]').click();
    await waitFor(() => !window.location.hash.startsWith('#/practice') && ui.practice.swapFirst === null);
    expect(ui.practice.swapFirst).toBeNull();
  });
});

describe('bindAdminHandlers: ログインのチーム選択・QR の結線（D-025）', () => {
  /** 一覧が読み込まれ、選択欄が使える状態になるまで待つ。 */
  async function mountLoginReady(): Promise<Mounted> {
    const mounted = mount({ loggedIn: false });
    await mounted.kit.teamChoicesReady;
    await waitFor(() => mounted.root.querySelector('#team-select') !== null && !pick<HTMLSelectElement>(mounted.root, '#team-select').disabled);
    return mounted;
  }

  it('bindAdminHandlers_selectChange_updatesTeamAndSubmitWithoutRerenderKeepingPin', async () => {
    const { root, ui } = await mountLoginReady();
    await userEvent.fill(pick(root, '#pin-input'), 'abcdefgh');
    expect(pick<HTMLButtonElement>(root, '#login-submit').disabled).toBe(true);
    const select = pick<HTMLSelectElement>(root, '#team-select');
    const pin = pick<HTMLInputElement>(root, '#pin-input');
    await userEvent.selectOptions(select, 'night-owl');
    expect(ui.teamIdInput).toBe('night-owl');
    expect(pick<HTMLButtonElement>(root, '#login-submit').disabled).toBe(false);
    expect(pick(root, '#team-selected').hidden).toBe(false);
    expect(pick(root, '#team-selected').textContent).toBe('選択中: ナイトオウル');
    expect(root.querySelector('#team-select')).toBe(select);
    expect(root.querySelector('#pin-input')).toBe(pin);
    expect(pin.value).toBe('abcdefgh');
  });

  it('bindAdminHandlers_selectChangeToValueNotInList_isIgnored', async () => {
    const { root, ui } = await mountLoginReady();
    const select = pick<HTMLSelectElement>(root, '#team-select');
    const rogue = document.createElement('option');
    rogue.value = 'not-in-list';
    rogue.textContent = '偽';
    select.append(rogue);
    await userEvent.selectOptions(select, 'not-in-list');
    expect(ui.teamIdInput).toBe('');
  });

  it('bindAdminHandlers_logout_invalidatesAndReloadsTeamChoicesForNextLogin_AC012', async () => {
    const { root, kit } = mount({ loggedIn: true });
    await kit.teamChoicesReady;
    const before = kit.teamChoiceReader.calls;
    await userEvent.click(pick(root, '[data-action="logout"]'));
    await waitFor(() => kit.teamChoiceReader.calls === before + 1);
    expect(kit.teamChoiceReader.calls).toBe(before + 1);
    await waitFor(() => root.querySelector('#team-select') !== null && !pick<HTMLSelectElement>(root, '#team-select').disabled);
    expect(root.querySelectorAll('#team-select option').length).toBeGreaterThan(1);
  });

  it('bindAdminHandlers_loggedOutStart_loadsTeamChoicesOnceAndRendersThem', async () => {
    const { root, kit } = await mountLoginReady();
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    await tick(50);
    expect(kit.teamChoiceReader.calls).toBe(1);
    expect([...root.querySelectorAll('#team-select option')].map((option) => option.textContent)).toContain('ベイチーム');
  });

  it('bindAdminHandlers_reloadButtonStillFailing_returnsFocusToReloadButton', async () => {
    const { root, kit } = mount({ loggedIn: false });
    await kit.teamChoicesReady;
    kit.teamChoiceReader.setFailing(true);
    await kit.services.teamChoices.load();
    await waitFor(() => root.querySelector('#team-choices-reload') !== null);
    kit.teamChoiceReader.hold();
    pick<HTMLButtonElement>(root, '#team-choices-reload').click();
    await waitFor(() => kit.services.teamChoices.model().status === 'Loading');
    await waitFor(() => root.querySelector('#team-choices-reload') === null);
    kit.teamChoiceReader.release();
    await waitFor(() => root.querySelector('#team-choices-reload') !== null);
    await waitFor(() => document.activeElement?.id === 'team-choices-reload');
    expect(document.activeElement?.id).toBe('team-choices-reload');
  });

  it('bindAdminHandlers_unbind_stopsRerenderingOnTeamChoicesChange', async () => {
    const { root, kit, unbind } = mount({ loggedIn: false });
    await kit.teamChoicesReady;
    await waitFor(() => root.querySelector('#team-select') !== null && !pick<HTMLSelectElement>(root, '#team-select').disabled);
    unbind();
    kit.teamChoiceReader.setFailing(true);
    await kit.services.teamChoices.load();
    await tick(50);
    expect(root.querySelector('#team-choices-reload')).toBeNull();
  });

  it('bindAdminHandlers_practiceQrTab_switchesWithoutChangingRecordAndShowsQr', async () => {
    const { root, kit, ui } = await mountPractice('play', participatingRecord(4));
    const before = kit.practice.workspace.model().record;
    pick<HTMLElement>(root, '#practice-tab-share').click();
    await waitFor(() => ui.practice.view === 'share');
    await waitFor(() => root.querySelector('#public-url') !== null);
    expect(root.querySelector('#qr-canvas')).not.toBeNull();
    expect(kit.practice.workspace.model().record).toBe(before);
    expect(pick(root, '#practice-tab-share').getAttribute('aria-selected')).toBe('true');
  });
});
