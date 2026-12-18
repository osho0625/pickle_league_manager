import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { ParticipantSelection } from '@/application/viewer/participant-selection';
import { PracticeViewerService } from '@/application/viewer/practice/practice-viewer-service';
import { NO_PINNED_ROUNDS } from '@/application/viewer/round-navigation';
import { ViewerHomeQuery } from '@/application/viewer/viewer-home-query';
import { ViewerSyncService } from '@/application/viewer/viewer-sync-service';
import { NextMatchFinder } from '@/domain/query/next-match-finder';
import { RoundOverviewBuilder } from '@/domain/query/round-overview-builder';
import { SnapshotMapper } from '@/infrastructure/supabase/snapshot-mapper';
import { SupabaseErrorTranslator } from '@/infrastructure/supabase/supabase-error-translator';
import { SupabaseEventChangeNotifier } from '@/infrastructure/supabase/supabase-event-change-notifier';
import { SupabaseEventRepository } from '@/infrastructure/supabase/supabase-event-repository';
import { BrowserVisibilityNotifier } from '@/infrastructure/viewer/browser-visibility-notifier';
import { LocalStorageNameStore, SELECTED_NAME_STORAGE_KEY } from '@/infrastructure/viewer/local-storage-name-store';
import { bindHandlers, type ViewerUiState } from '@/presentation/viewer/handlers';
import { renderApp } from '@/presentation/viewer/render-app';
import { parseHash } from '@/presentation/viewer/routing';
import { createLogger } from '@/shared/logger';
import { readBrowserIntegrationEnvironment } from '../../support/integration-environment-browser';
import { INTEGRATION_DEDICATED_TEAMS, createContext, seedEvent } from '../../support/integration-seed';
import { cleanupDom, mountRoot, must } from '../../support/browser-dom';
import { waitUntil } from '../../support/wait-until';
import { TeamId } from '@/domain/team/team-id';
import { FailingPracticeViewReader, FixedModeTeamReader, MemoryTeamStore } from '../../support/viewer-sync-fakes';

/**
 * 閲覧ページの操作（名前選択・保存・取消・Realtime追従・ラウンド切替の固定表示と追従）を、試験用 Supabase（実サービス）と実ブラウザで確かめる統合試験
 * （`npm run test:integration` でのみ実行）。`main.ts` と同じ組み立てを、描画先と接続先を試験用にして行う。
 * 事前条件: 試験用DBにマイグレーション6本が適用済みで、試験用PINが登録済み（.env.test.local）。
 */
const environment = readBrowserIntegrationEnvironment();
/** 現在イベントを切り替える試験なので、他のファイルと共有しない専用チームを使う。 */
const VIEWER_TEAM = TeamId.create(INTEGRATION_DEDICATED_TEAMS.viewerHandlers);
const context = createContext(environment, VIEWER_TEAM.value);

/** 保存形式（チーム別の `{teamId, name}`）で選択名を事前に保存する。 */
function saveSelectedName(name: string): void {
  window.localStorage.setItem(SELECTED_NAME_STORAGE_KEY, JSON.stringify({ teamId: VIEWER_TEAM.value, name }));
}

/** 保存されている選択名を読む。未保存なら null。 */
function savedName(): string | null {
  const stored = window.localStorage.getItem(SELECTED_NAME_STORAGE_KEY);
  return stored === null ? null : (JSON.parse(stored) as { name: string }).name;
}
const WAIT_MS = 20_000;
const logger = createLogger('test/handlers-integration', { level: 'ERROR' });
const query = new ViewerHomeQuery(new NextMatchFinder(), new RoundOverviewBuilder());

let currentEventId = '';
const cleanups: (() => void)[] = [];

interface Viewer {
  readonly root: HTMLElement;
  readonly service: ViewerSyncService;
  readonly ui: ViewerUiState;
}

/** 閲覧ページを試験用の描画先に組み立てて、同期を開始する。 */
function mountViewer(): Viewer {
  const root = mountRoot();
  const repository = new SupabaseEventRepository(context.client, new SnapshotMapper(), new SupabaseErrorTranslator(), { requestTimeoutMs: 10_000 });
  const notifier = new SupabaseEventChangeNotifier(context.client, { channelName: `viewer-handlers-it-${crypto.randomUUID()}` });
  const service = new ViewerSyncService(new FixedModeTeamReader('match', VIEWER_TEAM), repository, new FailingPracticeViewReader(), new MemoryTeamStore(), notifier, new BrowserVisibilityNotifier(document, logger), logger, { pollIntervalMs: 600_000 });
  const selection = new ParticipantSelection(new LocalStorageNameStore(window.localStorage, logger), VIEWER_TEAM);
  const practice = new PracticeViewerService();
  const ui: ViewerUiState = { pickerOpen: false, saveFailed: false, loadingSlow: false, pinned: NO_PINNED_ROUNDS };
  const rerender = (): void =>
    renderApp(root, service.model(), {
      query,
      selection,
      route: parseHash(window.location.hash),
      pickerOpen: ui.pickerOpen,
      saveFailed: ui.saveFailed,
      loadingSlow: ui.loadingSlow,
      pinned: ui.pinned,
      practice,
    });
  const unbind = bindHandlers({ root, syncService: service, selection, query, practice, rerender, ui });
  service.start(VIEWER_TEAM);
  cleanups.push(() => {
    unbind();
    service.stop();
  });
  return { root, service, ui };
}

async function untilLive(viewer: Viewer): Promise<void> {
  await waitUntil(() => viewer.service.model().status === 'Live', 'Live への遷移', WAIT_MS);
}

function click(root: HTMLElement, selector: string): void {
  must<HTMLElement>(root, selector).click();
}

beforeAll(async () => {
  currentEventId = await seedEvent(context, '統合試験 閲覧操作', true);
  await context.seeder.setCurrentEvent(currentEventId);
}, 60_000);

afterEach(async () => {
  cleanups.splice(0).forEach((cleanup) => cleanup());
  cleanupDom();
  window.localStorage.clear();
});

afterAll(async () => {
  await context.client.removeAllChannels();
});

describe('閉覧ページの名前選択（UC-001・002・003）', () => {
  it('pickName_firstVisit_showsMyMatchAfterTwoTaps', async () => {
    const viewer = mountViewer();
    await untilLive(viewer);
    expect(viewer.root.textContent).toContain('自分の名前を選んでください');
    click(viewer.root, '#open-picker');
    click(viewer.root, 'button[data-name="山田"]');
    expect(must(viewer.root, '.selected-name-button').textContent).toBe('山田 さんの試合を表示中');
    expect(viewer.root.querySelector('dialog')).toBeNull();
    expect(viewer.root.querySelector('.match-time')).not.toBeNull();
    expect(savedName()).toBe('山田');
  });

  it('pickName_afterReload_showsMyMatchWithoutAnyTap', async () => {
    saveSelectedName('佐藤');
    const viewer = mountViewer();
    await untilLive(viewer);
    expect(must(viewer.root, '.selected-name-button').textContent).toBe('佐藤 さんの試合を表示中');
    expect(viewer.root.querySelector('.match-time')).not.toBeNull();
  });

  it('pickName_whenCancelled_keepsSelectionUnchanged', async () => {
    saveSelectedName('山田');
    const viewer = mountViewer();
    await untilLive(viewer);
    click(viewer.root, '#open-picker');
    expect(must<HTMLDialogElement>(viewer.root, 'dialog').open).toBe(true);
    click(viewer.root, '#close-picker');
    expect(viewer.root.querySelector('dialog')).toBeNull();
    expect(must(viewer.root, '.selected-name-button').textContent).toBe('山田 さんの試合を表示中');
    expect(savedName()).toBe('山田');
  });

  it('pickName_changeName_replacesTheSavedName', async () => {
    saveSelectedName('山田');
    const viewer = mountViewer();
    await untilLive(viewer);
    click(viewer.root, '#open-picker');
    click(viewer.root, 'button[data-name="中村"]');
    expect(must(viewer.root, '.selected-name-button').textContent).toBe('中村 さんの試合を表示中');
    expect(savedName()).toBe('中村');
  });

  it('pickName_withNameNotInRoster_isIgnoredAndNothingIsSaved', async () => {
    const viewer = mountViewer();
    await untilLive(viewer);
    click(viewer.root, '#open-picker');
    const button = must<HTMLButtonElement>(viewer.root, 'button[data-name="山田"]');
    button.dataset['name'] = '名簿にいない人';
    button.click();
    expect(window.localStorage.getItem(SELECTED_NAME_STORAGE_KEY)).toBeNull();
    expect(viewer.root.querySelector('dialog')).not.toBeNull();
  });

  it('pickName_nameMissingFromMatchTable_showsNotInTableWarning', async () => {
    saveSelectedName('小林');
    const viewer = mountViewer();
    await untilLive(viewer);
    expect(must(viewer.root, '.warn').textContent).toBe('このイベントの試合表に名前がありません（欠席または未登録）');
  });
});

describe('閉覧ページの追従（UC-004・006・007）', () => {
  it('realtime_whenCurrentRoundChanges_updatesNowBannerWithoutReload', async () => {
    const viewer = mountViewer();
    await untilLive(viewer);
    const before = viewer.service.model().snapshot?.event.currentRound.toInt();
    const target = before === 3 ? 1 : 3;
    await context.seeder.setCurrentRound(currentEventId, target);
    await waitUntil(() => must(viewer.root, '.now-banner').textContent?.startsWith(`現在ラウンド R${target}`) === true, '現在ラウンドのバナーの更新', WAIT_MS);
  });
});

/** 現在ラウンドを `round` にし、バナーに反映されるまで待つ（閉覧ページがラウンドの変更を受け取ったということ）。 */
async function advanceTo(viewer: Viewer, round: number): Promise<void> {
  await context.seeder.setCurrentRound(currentEventId, round);
  await waitUntil(() => must(viewer.root, '.now-banner').textContent?.startsWith(`現在ラウンド R${round}`) === true, `現在ラウンド R${round} の反映`, WAIT_MS);
}

/** 現在ラウンド画面の表示ラウンド番号。 */
function shownRound(viewer: Viewer): string | undefined {
  return viewer.root.querySelector<HTMLElement>('.round-view')?.dataset['round'];
}

/** 自分の試合のラウンドカードのラウンド番号。 */
function cardRound(viewer: Viewer): string | undefined {
  return viewer.root.querySelector<HTMLElement>('.round-card')?.dataset['round'];
}

describe('現在ラウンド画面の固定表示と追従（AC-014・015・016）', () => {
  beforeEach(async () => {
    await context.seeder.setCurrentRound(currentEventId, 1);
    window.location.hash = '#/round';
  });

  it('roundScreen_withoutPin_followsTheCurrentRoundChange', async () => {
    const viewer = mountViewer();
    await untilLive(viewer);
    expect(shownRound(viewer)).toBe('1');
    await advanceTo(viewer, 3);
    expect(shownRound(viewer)).toBe('3');
    expect(must(viewer.root, '.round-view').dataset['current']).toBe('true');
  });

  it('roundScreen_withPinOnAnotherRound_doesNotMoveAndBackButtonReturnsToNewCurrentRound', async () => {
    const viewer = mountViewer();
    await untilLive(viewer);
    click(viewer.root, '#round-nav-next');
    expect(shownRound(viewer)).toBe('2');
    expect(viewer.ui.pinned.round).toBe(2);
    await advanceTo(viewer, 3);
    expect(shownRound(viewer)).toBe('2');
    expect(viewer.ui.pinned.round).toBe(2);
    click(viewer.root, '#round-nav-back');
    expect(shownRound(viewer)).toBe('3');
    expect(viewer.ui.pinned.round).toBeNull();
    expect(viewer.root.querySelector('#round-nav-back')).toBeNull();
  });

  it('roundScreen_whenCurrentRoundCatchesUpWithPin_releasesPinAndFollowsAgain', async () => {
    const viewer = mountViewer();
    await untilLive(viewer);
    click(viewer.root, '#round-nav-next');
    expect(viewer.ui.pinned.round).toBe(2);
    await advanceTo(viewer, 2);
    expect(viewer.ui.pinned.round).toBeNull();
    expect(viewer.root.querySelector('#round-nav-back')).toBeNull();
    await advanceTo(viewer, 3);
    expect(shownRound(viewer)).toBe('3');
  });

  it('roundScreen_afterLeavingAndComingBack_showsTheCurrentRoundAgain', async () => {
    const viewer = mountViewer();
    await untilLive(viewer);
    click(viewer.root, '#round-nav-next');
    expect(shownRound(viewer)).toBe('2');
    window.location.hash = '#/';
    await waitUntil(() => viewer.root.querySelector('.round-view') === null, '自分の試合への切替', WAIT_MS);
    window.location.hash = '#/round';
    await waitUntil(() => shownRound(viewer) !== undefined, '現在ラウンド画面への切替', WAIT_MS);
    expect(shownRound(viewer)).toBe('1');
    expect(viewer.ui.pinned).toEqual(NO_PINNED_ROUNDS);
  });
});

describe('自分の試合のラウンドカードの追従（AC-020）と2画面の切替（AC-001・004）', () => {
  beforeEach(async () => {
    await context.seeder.setCurrentRound(currentEventId, 1);
    saveSelectedName('山田');
  });

  it('homeRoundCard_followsTheCurrentRoundWhenOperatorAdvances', async () => {
    const viewer = mountViewer();
    await untilLive(viewer);
    expect(cardRound(viewer)).toBe('1');
    await advanceTo(viewer, 2);
    expect(cardRound(viewer)).toBe('2');
    await advanceTo(viewer, 3);
    expect(cardRound(viewer)).toBe('3');
  });

  it('homeScreen_hasRoundNavigationAtTheEndOfTheCardAndNoPinnedRoundAtFirst', async () => {
    const viewer = mountViewer();
    await untilLive(viewer);
    expect(must(viewer.root, '.round-card').lastElementChild).toBe(must(viewer.root, '.round-card .round-nav-block'));
    expect(viewer.root.querySelector('#round-nav-prev')).not.toBeNull();
    expect(viewer.root.querySelector('#round-nav-back')).toBeNull();
    expect(viewer.ui.pinned.home).toBeNull();
  });

  it('homeRoundCard_withPinOnAnotherRound_doesNotMoveWhenOperatorAdvancesAndBackReturnsToNewCurrentRound', async () => {
    const viewer = mountViewer();
    await untilLive(viewer);
    const upcomingAtBase = viewer.root.querySelector('.upcoming')?.textContent;
    click(viewer.root, '#round-nav-next');
    expect(cardRound(viewer)).toBe('2');
    expect(viewer.ui.pinned).toEqual({ home: 2, round: null });
    // 固定表示で別のラウンドを見ていても「この後の予定」は基準ラウンド（現在ラウンド）を元にして変わらない（REQ-C-002）。
    expect(viewer.root.querySelector('.upcoming')?.textContent).toBe(upcomingAtBase);
    await advanceTo(viewer, 3);
    expect(cardRound(viewer)).toBe('2');
    expect(viewer.ui.pinned.home).toBe(2);
    // 基準が最終ラウンド R3 に進んだので、基準より後の予定は無く、カード自体を出さない（AC-024）。
    expect(viewer.root.querySelector('.upcoming')).toBeNull();
    expect(must(viewer.root, '#round-nav-back').textContent).toBe('現在のラウンドに戻る');
    click(viewer.root, '#round-nav-back');
    expect(cardRound(viewer)).toBe('3');
    expect(viewer.ui.pinned.home).toBeNull();
    expect(viewer.root.querySelector('#round-nav-back')).toBeNull();
  });

  it('homeRoundCard_whenCurrentRoundCatchesUpWithPin_releasesPinAndFollowsAgain', async () => {
    const viewer = mountViewer();
    await untilLive(viewer);
    click(viewer.root, '#round-nav-next');
    expect(viewer.ui.pinned.home).toBe(2);
    await advanceTo(viewer, 2);
    expect(viewer.ui.pinned.home).toBeNull();
    expect(viewer.root.querySelector('#round-nav-back')).toBeNull();
    await advanceTo(viewer, 3);
    expect(cardRound(viewer)).toBe('3');
  });

  it('homeRoundCard_whenNameIsPickedAgain_releasesThePinAndFollowsTheCurrentRound', async () => {
    const viewer = mountViewer();
    await untilLive(viewer);
    click(viewer.root, '#round-nav-next');
    expect(viewer.ui.pinned.home).toBe(2);
    click(viewer.root, '#open-picker');
    click(viewer.root, 'button[data-name="中村"]');
    expect(viewer.ui.pinned.home).toBeNull();
    expect(cardRound(viewer)).toBe('1');
    expect(must(viewer.root, '.selected-name-button').textContent).toBe('中村 さんの試合を表示中');
  });

  it('homeRoundCard_afterSwitchingScreensAndBack_showsTheCurrentRoundAgain', async () => {
    const viewer = mountViewer();
    await untilLive(viewer);
    click(viewer.root, '#round-nav-next');
    expect(cardRound(viewer)).toBe('2');
    window.location.hash = '#/round';
    await waitUntil(() => viewer.root.querySelector('.round-view') !== null, 'ドロー表への切替', WAIT_MS);
    window.location.hash = '#/';
    await waitUntil(() => viewer.root.querySelector('.round-card') !== null, '自分の試合への切替', WAIT_MS);
    expect(cardRound(viewer)).toBe('1');
    expect(viewer.ui.pinned).toEqual(NO_PINNED_ROUNDS);
  });

  it('pinsOnEachScreen_writeOnlyTheirOwnKeyAndScreenSwitchReleasesThem', async () => {
    const viewer = mountViewer();
    await untilLive(viewer);
    click(viewer.root, '#round-nav-next');
    expect(viewer.ui.pinned).toEqual({ home: 2, round: null });
    window.location.hash = '#/round';
    await waitUntil(() => viewer.root.querySelector('.round-view') !== null, 'ドロー表への切替', WAIT_MS);
    click(viewer.root, '#round-nav-next');
    expect(viewer.ui.pinned).toEqual({ home: null, round: 2 });
  });

  it('viewSwitch_clickDrawAndMyMatch_changesHashAndScreen', async () => {
    const viewer = mountViewer();
    await untilLive(viewer);
    expect(must(viewer.root, '.view-switch [aria-current="page"]').textContent).toBe('自分の試合');
    click(viewer.root, ".view-switch a[href='#/round']");
    await waitUntil(() => window.location.hash === '#/round' && viewer.root.querySelector('.round-view') !== null, 'ドロー表への切替', WAIT_MS);
    expect(must(viewer.root, '.view-switch [aria-current="page"]').textContent).toBe('ドロー表');
    expect(viewer.root.querySelector('.round-card')).toBeNull();
    click(viewer.root, ".view-switch a[href='#/']");
    await waitUntil(() => viewer.root.querySelector('.round-card') !== null, '自分の試合への切替', WAIT_MS);
    expect(must(viewer.root, '.view-switch [aria-current="page"]').textContent).toBe('自分の試合');
    expect(viewer.root.querySelector('.round-view')).toBeNull();
  });
});