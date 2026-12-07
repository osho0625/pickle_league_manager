import '@/presentation/styles/base.css';
import '@/presentation/styles/viewer.css';
import { ParticipantSelection } from '@/application/viewer/participant-selection';
import { PracticeViewerService } from '@/application/viewer/practice/practice-viewer-service';
import { NO_PINNED_ROUNDS } from '@/application/viewer/round-navigation';
import { ViewerHomeQuery } from '@/application/viewer/viewer-home-query';
import { ViewerSyncService } from '@/application/viewer/viewer-sync-service';
import { NextMatchFinder } from '@/domain/query/next-match-finder';
import { RoundOverviewBuilder } from '@/domain/query/round-overview-builder';
import { PracticeSessionMapper } from '@/infrastructure/supabase/practice-session-mapper';
import { SnapshotMapper } from '@/infrastructure/supabase/snapshot-mapper';
import { SupabaseClientFactory } from '@/infrastructure/supabase/supabase-client-factory';
import { SupabaseErrorTranslator } from '@/infrastructure/supabase/supabase-error-translator';
import { SupabaseEventChangeNotifier } from '@/infrastructure/supabase/supabase-event-change-notifier';
import { SupabaseEventRepository } from '@/infrastructure/supabase/supabase-event-repository';
import { SupabasePracticeSessionRepository } from '@/infrastructure/supabase/supabase-practice-session-repository';
import { BrowserVisibilityNotifier } from '@/infrastructure/viewer/browser-visibility-notifier';
import { LocalStorageNameStore } from '@/infrastructure/viewer/local-storage-name-store';
import { bindHandlers, type ViewerUiState } from '@/presentation/viewer/handlers';
import { renderApp, renderConfigError } from '@/presentation/viewer/render-app';
import { parseHash } from '@/presentation/viewer/routing';
import { ConfigurationError, readConnectionConfig } from '@/shared/connection-config';
import { createLogger } from '@/shared/logger';
import { TeamId } from '@/domain/team/team-id';
/** �b��̃`�[���B�`�[������iTeamResolver�j�ւ̔z���iT-124�j�Œu��������B */
const PROVISIONAL_TEAM = TeamId.create('provisional-team');

/** 読み取りのタイムアウト（infra-interface-design.md 3.3: 10秒）。 */
const REQUEST_TIMEOUT_MS = 10_000;
const CHANNEL_NAME = 'pickle-viewer-changes';

/** localStorage を取得する。取得時に例外が出る環境（保存無効など）では null を返す。 */
function resolveStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/** 具象クラスを組み立てて同期を開始し、画面を描く（コンポジションルート）。 */
function main(): void {
  const root = document.getElementById('app');
  if (root === null) {
    return;
  }
  const logger = createLogger('presentation/viewer-main');
  try {
    const client = SupabaseClientFactory.create(readConnectionConfig(import.meta.env));
    const translator = new SupabaseErrorTranslator();
    const repository = new SupabaseEventRepository(client, new SnapshotMapper(), translator, {
      requestTimeoutMs: REQUEST_TIMEOUT_MS,
    });
    const practice = new PracticeViewerService(
      new SupabasePracticeSessionRepository(client, new PracticeSessionMapper(logger), translator, { requestTimeoutMs: REQUEST_TIMEOUT_MS }),
      logger,
      () => new Date(),
    );
    const notifier = new SupabaseEventChangeNotifier(client, { channelName: CHANNEL_NAME });
    const syncService = new ViewerSyncService(repository, notifier, new BrowserVisibilityNotifier(document, logger), logger);
    const selection = new ParticipantSelection(new LocalStorageNameStore(resolveStorage(), logger), PROVISIONAL_TEAM);
    const query = new ViewerHomeQuery(new NextMatchFinder(), new RoundOverviewBuilder());
    const ui: ViewerUiState = { pickerOpen: false, saveFailed: false, loadingSlow: false, pinned: NO_PINNED_ROUNDS, practiceView: 'list' };
    const rerender = (): void =>
      renderApp(root, syncService.model(), {
        query,
        selection,
        route: parseHash(window.location.hash),
        pickerOpen: ui.pickerOpen,
        saveFailed: ui.saveFailed,
        loadingSlow: ui.loadingSlow,
        pinned: ui.pinned,
        practice: practice.model(),
        practiceView: ui.practiceView,
      });
    bindHandlers({ root, syncService, selection, query, practice, rerender, ui });
    syncService.start();
    logger.info('閲覧ページを起動');
  } catch (cause) {
    logger.error('閲覧ページを起動できませんでした', cause);
    renderConfigError(root, cause instanceof ConfigurationError ? 'config' : 'unexpected');
  }
}

main();
