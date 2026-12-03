import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { ParticipantSelection } from '@/application/viewer/participant-selection';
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
import { createContext, seedEvent } from '../../support/integration-seed';
import { cleanupDom, mountRoot, must } from '../../support/browser-dom';
import { waitUntil } from '../../support/wait-until';

/**
 * 閲覧ページの操作（名前選択・保存・取消・Realtime追従）を、試験用 Supabase（実サービス）と実ブラウザで確かめる統合試験
 * （`npm run test:integration` でのみ実行）。`main.ts` と同じ組み立てを、描画先と接続先を試験用にして行う。
 * 事前条件: 試験用DBにマイグレーション6本が適用済みで、試験用PINが登録済み（.env.test.local）。
 */
const environment = readBrowserIntegrationEnvironment();
const context = createContext(environment);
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
  const service = new ViewerSyncService(repository, notifier, new BrowserVisibilityNotifier(document, logger), logger, { pollIntervalMs: 600_000 });
  const selection = new ParticipantSelection(new LocalStorageNameStore(window.localStorage, logger));
  const ui: ViewerUiState = { pickerOpen: false, saveFailed: false, loadingSlow: false, userScrolled: false, firstRender: true, lastCurrentRound: null, allScroll: { top: 0, left: 0 } };
  const rerender = (): void =>
    renderApp(root, service.model(), {
      query,
      selection,
      route: parseHash(window.location.hash),
      pickerOpen: ui.pickerOpen,
      saveFailed: ui.saveFailed,
      loadingSlow: ui.loadingSlow,
    });
  const unbind = bindHandlers({ root, syncService: service, selection, query, rerender, ui });
  service.start();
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
    expect(must(viewer.root, '.selected-name').textContent).toContain('山田 さん');
    expect(viewer.root.querySelector('dialog')).toBeNull();
    expect(viewer.root.querySelector('.match-time')).not.toBeNull();
    expect(window.localStorage.getItem(SELECTED_NAME_STORAGE_KEY)).toBe('山田');
  });

  it('pickName_afterReload_showsMyMatchWithoutAnyTap', async () => {
    window.localStorage.setItem(SELECTED_NAME_STORAGE_KEY, '佐藤');
    const viewer = mountViewer();
    await untilLive(viewer);
    expect(must(viewer.root, '.selected-name').textContent).toContain('佐藤 さん');
    expect(viewer.root.querySelector('.match-time')).not.toBeNull();
  });

  it('pickName_whenCancelled_keepsSelectionUnchanged', async () => {
    window.localStorage.setItem(SELECTED_NAME_STORAGE_KEY, '山田');
    const viewer = mountViewer();
    await untilLive(viewer);
    click(viewer.root, '#open-picker');
    expect(must<HTMLDialogElement>(viewer.root, 'dialog').open).toBe(true);
    click(viewer.root, '#close-picker');
    expect(viewer.root.querySelector('dialog')).toBeNull();
    expect(must(viewer.root, '.selected-name').textContent).toContain('山田 さん');
    expect(window.localStorage.getItem(SELECTED_NAME_STORAGE_KEY)).toBe('山田');
  });

  it('pickName_changeName_replacesTheSavedName', async () => {
    window.localStorage.setItem(SELECTED_NAME_STORAGE_KEY, '山田');
    const viewer = mountViewer();
    await untilLive(viewer);
    click(viewer.root, '#open-picker');
    click(viewer.root, 'button[data-name="中村"]');
    expect(must(viewer.root, '.selected-name').textContent).toContain('中村 さん');
    expect(window.localStorage.getItem(SELECTED_NAME_STORAGE_KEY)).toBe('中村');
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
    window.localStorage.setItem(SELECTED_NAME_STORAGE_KEY, '小林');
    const viewer = mountViewer();
    await untilLive(viewer);
    expect(must(viewer.root, '.warn').textContent).toBe('このイベントの試合表に名前がありません（欠席または未登録）');
  });
});

describe('閉覧ページの追従と全コート一覧（UC-004・006・007）', () => {
  it('realtime_whenCurrentRoundChanges_updatesNowBannerWithoutReload', async () => {
    const viewer = mountViewer();
    await untilLive(viewer);
    const before = viewer.service.model().snapshot?.event.currentRound.toInt();
    const target = before === 3 ? 1 : 3;
    await context.seeder.setCurrentRound(currentEventId, target);
    await waitUntil(() => must(viewer.root, '.now-banner').textContent?.startsWith(`現在ラウンド R${target}`) === true, '現在ラウンドのバナーの更新', WAIT_MS);
  });

  it('allCourts_firstRender_marksAutoScrollDoneAndRemembersCurrentRound', async () => {
    window.location.hash = '#/all';
    const viewer = mountViewer();
    await untilLive(viewer);
    expect(viewer.root.querySelectorAll('[data-round]')).toHaveLength(3);
    expect(viewer.ui.firstRender).toBe(false);
    expect(viewer.ui.lastCurrentRound).toBe(viewer.service.model().snapshot?.event.currentRound.toInt());
    expect(must(viewer.root, '[data-current="true"]').dataset['round']).toBe(String(viewer.ui.lastCurrentRound));
  });

  it('allCourts_afterUserScroll_stillFollowsCurrentRoundChange', async () => {
    window.location.hash = '#/all';
    const viewer = mountViewer();
    await untilLive(viewer);
    window.dispatchEvent(new Event('wheel'));
    expect(viewer.ui.userScrolled).toBe(true);
    const before = viewer.ui.lastCurrentRound;
    const target = before === 3 ? 1 : 3;
    await context.seeder.setCurrentRound(currentEventId, target);
    await waitUntil(() => viewer.ui.lastCurrentRound === target, '現在ラウンドの追従', WAIT_MS);
    expect(must(viewer.root, '[data-current="true"]').dataset['round']).toBe(String(target));
  });
});
