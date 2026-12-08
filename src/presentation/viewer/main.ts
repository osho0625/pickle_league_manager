import '@/presentation/styles/base.css';
import '@/presentation/styles/viewer.css';
import { ParticipantSelection } from '@/application/viewer/participant-selection';
import { PracticeViewerService } from '@/application/viewer/practice/practice-viewer-service';
import { NO_PINNED_ROUNDS } from '@/application/viewer/round-navigation';
import { TeamResolver, type TeamResolution } from '@/application/viewer/team-resolver';
import { ViewerHomeQuery } from '@/application/viewer/viewer-home-query';
import { ViewerSyncService } from '@/application/viewer/viewer-sync-service';
import type { TeamId } from '@/domain/team/team-id';
import { NextMatchFinder } from '@/domain/query/next-match-finder';
import { RoundOverviewBuilder } from '@/domain/query/round-overview-builder';
import { SnapshotMapper } from '@/infrastructure/supabase/snapshot-mapper';
import { SupabaseClientFactory } from '@/infrastructure/supabase/supabase-client-factory';
import { SupabaseErrorTranslator } from '@/infrastructure/supabase/supabase-error-translator';
import { SupabaseEventChangeNotifier } from '@/infrastructure/supabase/supabase-event-change-notifier';
import { SupabaseEventRepository } from '@/infrastructure/supabase/supabase-event-repository';
import { SupabasePracticeViewReader } from '@/infrastructure/supabase/supabase-practice-view-reader';
import { SupabaseTeamReader } from '@/infrastructure/supabase/supabase-team-reader';
import { BrowserVisibilityNotifier } from '@/infrastructure/viewer/browser-visibility-notifier';
import { LegacyStorageCleaner } from '@/infrastructure/viewer/legacy-storage-cleaner';
import { LocalStorageNameStore } from '@/infrastructure/viewer/local-storage-name-store';
import { LocalStorageTeamStore } from '@/infrastructure/viewer/local-storage-team-store';
import { bindHandlers, type ViewerUiState } from '@/presentation/viewer/handlers';
import { bindPaddle } from '@/presentation/viewer/paddle-icon';
import { renderApp, renderConfigError, renderTeamErrorScreen } from '@/presentation/viewer/render-app';
import type { TeamErrorKind } from '@/presentation/viewer/render-team-error';
import { parseHash } from '@/presentation/viewer/routing';
import { ConfigurationError, readConnectionConfig } from '@/shared/connection-config';
import { createLogger } from '@/shared/logger';

/** 読み取りのタイムアウト（infra-interface-design.md 3.3: 10秒）。 */
const REQUEST_TIMEOUT_MS = 10_000;
const CHANNEL_NAME = 'pickle-viewer-changes';
/** チームを指定する URL のパラメーター名（`?team=`。`#` の前にあるため、ハッシュのルーティングと衝突しない）。 */
const TEAM_PARAM = 'team';

/** localStorage を取得する。取得時に例外が出る環境（保存無効など）では null を返す。 */
function resolveStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/** チームを決められなかった結果を、エラー画面の種類にする。`Resolved` は呼ばれない。 */
function errorKindOf(resolution: Exclude<TeamResolution, { kind: 'Resolved' }>): TeamErrorKind {
  switch (resolution.kind) {
    case 'NotSpecified':
      return 'NotSpecified';
    case 'NotFound':
      return 'NotFound';
    case 'CommunicationError':
      return 'Communication';
  }
}

/** 指定チームで同期を開始し、画面を描く。 */
function startViewer(root: HTMLElement, team: TeamId, deps: { readonly client: ReturnType<typeof SupabaseClientFactory.create>; readonly teamReader: SupabaseTeamReader; readonly translator: SupabaseErrorTranslator }): void {
  const logger = createLogger('presentation/viewer-main');
  const { client, teamReader, translator } = deps;
  const repository = new SupabaseEventRepository(client, new SnapshotMapper(), translator, { requestTimeoutMs: REQUEST_TIMEOUT_MS });
  const practiceReader = new SupabasePracticeViewReader(client, translator, { requestTimeoutMs: REQUEST_TIMEOUT_MS });
  const notifier = new SupabaseEventChangeNotifier(client, { channelName: CHANNEL_NAME });
  const syncService = new ViewerSyncService(
    teamReader,
    repository,
    practiceReader,
    new LocalStorageTeamStore(resolveStorage(), logger),
    notifier,
    new BrowserVisibilityNotifier(document, logger),
    logger,
  );
  const selection = new ParticipantSelection(new LocalStorageNameStore(resolveStorage(), logger), team);
  const query = new ViewerHomeQuery(new NextMatchFinder(), new RoundOverviewBuilder());
  const practice = new PracticeViewerService();
  const ui: ViewerUiState = { pickerOpen: false, saveFailed: false, loadingSlow: false, pinned: NO_PINNED_ROUNDS };
  const rerender = (): void => {
    const model = syncService.model();
    renderApp(root, model, {
      query,
      selection,
      route: parseHash(window.location.hash, model.team?.mode === 'practice' ? 'practice' : 'match'),
      pickerOpen: ui.pickerOpen,
      saveFailed: ui.saveFailed,
      loadingSlow: ui.loadingSlow,
      pinned: ui.pinned,
      practice,
    });
  };
  bindHandlers({ root, syncService, selection, query, practice, rerender, ui });
  syncService.start(team);
  logger.info('閲覧ページを起動');
}

/** 具象クラスを組み立て、チームを決めてから同期を開始し、画面を描く（コンポジションルート）。 */
async function main(): Promise<void> {
  const root = document.getElementById('app');
  if (root === null) {
    return;
  }
  bindPaddle(root);
  const logger = createLogger('presentation/viewer-main');
  try {
    new LegacyStorageCleaner(resolveStorage(), logger).clean();
    const client = SupabaseClientFactory.create(readConnectionConfig(import.meta.env));
    const translator = new SupabaseErrorTranslator();
    const teamReader = new SupabaseTeamReader(client, translator, { requestTimeoutMs: REQUEST_TIMEOUT_MS });
    const resolver = new TeamResolver(teamReader, new LocalStorageTeamStore(resolveStorage(), logger), logger);
    const resolution = await resolver.resolve(new URLSearchParams(window.location.search).get(TEAM_PARAM));
    if (resolution.kind !== 'Resolved') {
      renderTeamErrorScreen(root, errorKindOf(resolution));
      root.addEventListener('click', (event) => {
        if (event.target instanceof Element && event.target.closest('[data-action="reload-page"]') !== null) {
          window.location.reload();
        }
      });
      return;
    }
    startViewer(root, resolution.team.id, { client, teamReader, translator });
  } catch (cause) {
    logger.error('閲覧ページを起動できませんでした', cause);
    renderConfigError(root, cause instanceof ConfigurationError ? 'config' : 'unexpected');
  }
}

void main();
