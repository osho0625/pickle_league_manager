import '@/presentation/styles/base.css';
import '@/presentation/styles/admin.css';
import { AdminSession } from '@/application/admin/admin-session';
import { AdminWorkspace } from '@/application/admin/admin-workspace';
import { AuthorizedCommandExecutor } from '@/application/admin/authorized-command-executor';
import { EventAdminService } from '@/application/admin/event-admin-service';
import { MatchTableEditService } from '@/application/admin/match-table-edit-service';
import { MatchTableImportService } from '@/application/admin/match-table-import-service';
import { ModeService } from '@/application/admin/mode-service';
import { PracticeRecordRosterImportService } from '@/application/admin/practice/practice-record-roster-import-service';
import { PracticeRecordRoundService } from '@/application/admin/practice/practice-record-round-service';
import type { PracticeRecordServices } from '@/application/admin/practice/practice-record-services';
import { PracticeRecordWorkspace } from '@/application/admin/practice/practice-record-workspace';
import { PracticeSyncService } from '@/application/admin/practice/practice-sync-service';
import { RoundSwitchService } from '@/application/admin/round-switch-service';
import { TeamChoiceService } from '@/application/admin/team-choice-service';
import { UndoRegistry } from '@/application/admin/undo/undo-registry';
import { MatchTableImportValidator } from '@/domain/match-table-import/match-table-import-validator';
import { PairingPlanner } from '@/domain/practice/pairing-planner';
import { PlayDate } from '@/domain/practice/play-date';
import { RosterCsvParser } from '@/domain/practice/roster-csv-parser';
import { AdminRpcPayloadSerializer } from '@/infrastructure/admin/admin-rpc-payload-serializer';
import { AdminRpcResultMapper } from '@/infrastructure/admin/admin-rpc-result-mapper';
import { ImportHeaderResolver } from '@/infrastructure/admin/import-header-resolver';
import { ImportTextDecoder } from '@/infrastructure/admin/import-text-decoder';
import { LegacyStorageCleaner } from '@/infrastructure/admin/legacy-storage-cleaner';
import { LocalStorageAdminTokenStore } from '@/infrastructure/admin/local-storage-admin-token-store';
import { LocalStorageBottomScreenMemory } from '@/infrastructure/admin/local-storage-bottom-screen-memory';
import { BrowserConnectivityMonitor } from '@/infrastructure/admin/browser-connectivity-monitor';
import { LocalStoragePracticeStateCache } from '@/infrastructure/admin/local-storage-practice-state-cache';
import { LocalStoragePracticeQueueStore } from '@/infrastructure/admin/local-storage-practice-queue-store';
import { MathPairingRandom } from '@/infrastructure/admin/math-pairing-random';
import { PracticeRpcResultMapper } from '@/infrastructure/admin/practice-rpc-result-mapper';
import { PracticeRpcSerializer } from '@/infrastructure/admin/practice-rpc-serializer';
import { PracticeRpcTransport } from '@/infrastructure/admin/practice-rpc-transport';
import {
  DEFAULT_MAX_IMPORT_BYTES,
  loadSheetJsModule,
  SheetJsMatchTableFileParser,
} from '@/infrastructure/admin/sheetjs-match-table-file-parser';
import { SupabaseAdminCommandGateway } from '@/infrastructure/admin/supabase-admin-command-gateway';
import { SupabasePracticeCommandGateway } from '@/infrastructure/admin/supabase-practice-command-gateway';
import { SupabasePracticeStateReader } from '@/infrastructure/admin/supabase-practice-state-reader';
import { TextDecoderRosterCsvReader } from '@/infrastructure/admin/text-decoder-roster-csv-reader';
import { SnapshotMapper } from '@/infrastructure/supabase/snapshot-mapper';
import { SupabaseClientFactory } from '@/infrastructure/supabase/supabase-client-factory';
import { SupabaseErrorTranslator } from '@/infrastructure/supabase/supabase-error-translator';
import { SupabaseEventChangeNotifier } from '@/infrastructure/supabase/supabase-event-change-notifier';
import { SupabaseEventRepository } from '@/infrastructure/supabase/supabase-event-repository';
import { SupabaseTeamChoiceReader } from '@/infrastructure/supabase/supabase-team-choice-reader';
import { SupabaseTeamReader } from '@/infrastructure/supabase/supabase-team-reader';
import { ShareLinkBuilder } from '@/domain/team/share-link-builder';
import { bindAdminHandlers } from '@/presentation/admin/handlers';
import { bindPaddle } from '@/presentation/admin/paddle-icon';
import { renderAdminConfigError, renderAdminApp } from '@/presentation/admin/render-admin-app';
import { renderQrCode } from '@/presentation/admin/render-qr-code';
import { createSessionLifecycle } from '@/presentation/admin/session-lifecycle';
import { buildPublicViewerUrl } from '@/presentation/admin/share-url';
import { createAdminUiState } from '@/presentation/admin/ui-state';
import type { TeamId } from '@/domain/team/team-id';
import { ConfigurationError, readConnectionConfig } from '@/shared/connection-config';
import { createLogger } from '@/shared/logger';

/** 読み取りのタイムアウト（infra-interface-design.md 3.3: 10秒）。 */
const READ_TIMEOUT_MS = 10_000;
/** 書き込み（RPC）のタイムアウト（同: 15秒。PIN検証を含むため読み取りより長い）。 */
const WRITE_TIMEOUT_MS = 15_000;
const CHANNEL_NAME = 'pickle-admin-changes';

/** 名簿の CSV を取り込める大きさの上限（1MB。AC-073）。 */
const MAX_ROSTER_CSV_BYTES = 1_048_576;

/** localStorage を取得する。取得時に例外が出る環境（保存無効など）では null を返す。 */
function resolveLocalStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/** sessionStorage を取得する。取得時に例外が出る環境（保存無効など）では null を返す。 */
function resolveSessionStorage(): Storage | null {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

/** 直近にログインしたチームIDの保存キー（ログイン画面の初期入力用。PINは保存しない）。 */
const LAST_TEAM_ID_KEY = 'pickle.admin.lastTeamId.v1';

/** 直近のチームIDを読む。保存領域が使えない・値がなければ空文字。 */
function readLastTeamId(storage: Storage | null): string {
  try {
    return storage?.getItem(LAST_TEAM_ID_KEY) ?? '';
  } catch {
    return '';
  }
}

/** 直近のチームIDを保存する。失敗しても無視する（次回の初期入力が空になるだけ）。 */
function writeLastTeamId(storage: Storage | null, teamId: string): void {
  try {
    storage?.setItem(LAST_TEAM_ID_KEY, teamId);
  } catch {
    // 保存できなくても運営操作には影響しない。
  }
}

/** 具象クラスを組み立て、セッションを復元して画面を描く（コンポジションルート）。 */
function main(): void {
  const root = document.getElementById('app');
  if (root === null) {
    return;
  }
  const logger = createLogger('presentation/admin-main');
  try {
    const client = SupabaseClientFactory.create(readConnectionConfig(import.meta.env));
    const translator = new SupabaseErrorTranslator();
    const mapper = new SnapshotMapper();
    const eventRepository = new SupabaseEventRepository(client, mapper, translator, { requestTimeoutMs: READ_TIMEOUT_MS });
    const notifier = new SupabaseEventChangeNotifier(client, { channelName: CHANNEL_NAME });
    const gateway = new SupabaseAdminCommandGateway(client, new AdminRpcPayloadSerializer(), new AdminRpcResultMapper(), translator, logger, {
      requestTimeoutMs: WRITE_TIMEOUT_MS,
    });
    const parser = new SheetJsMatchTableFileParser(
      () => loadSheetJsModule(() => import('@vendor/sheetjs/xlsx.mini.min.js')),
      new ImportTextDecoder(),
      new ImportHeaderResolver(),
      { maxBytes: DEFAULT_MAX_IMPORT_BYTES },
      logger,
    );
    const session = new AdminSession(gateway, new LocalStorageAdminTokenStore(resolveLocalStorage(), logger), logger);
    const executor = new AuthorizedCommandExecutor(session, logger);
    const undo = new UndoRegistry();
    const workspace = new AdminWorkspace(eventRepository, notifier, logger);
    const eventAdmin = new EventAdminService(eventRepository, gateway, executor, logger);
    const practiceTransport = new PracticeRpcTransport(client, new PracticeRpcResultMapper(new AdminRpcResultMapper()), translator, logger, {
      requestTimeoutMs: WRITE_TIMEOUT_MS,
    });
    const practiceSync = new PracticeSyncService(
      new SupabasePracticeCommandGateway(practiceTransport, new PracticeRpcSerializer()),
      new LocalStoragePracticeQueueStore(window.localStorage),
      executor,
      new BrowserConnectivityMonitor(window),
      (fn, delayMs) => {
        const timer = setTimeout(fn, delayMs);
        return () => clearTimeout(timer);
      },
      logger,
    );
    const practiceStateCache = new LocalStoragePracticeStateCache(window.localStorage);
    const practiceWorkspace = new PracticeRecordWorkspace(
      new SupabasePracticeStateReader(practiceTransport, logger, {
        store: practiceStateCache,
        teamId: () => session.current()?.teamId.value ?? null,
      }),
      executor,
      practiceSync,
      { today: () => PlayDate.fromInstant(new Date()), now: () => new Date(), newId: () => crypto.randomUUID() },
      logger,
    );
    const practice: PracticeRecordServices = {
      workspace: practiceWorkspace,
      rounds: new PracticeRecordRoundService(practiceWorkspace, new PairingPlanner(new MathPairingRandom())),
      rosterImport: new PracticeRecordRosterImportService(
        practiceWorkspace,
        new TextDecoderRosterCsvReader(new ImportTextDecoder(), { maxBytes: MAX_ROSTER_CSV_BYTES }),
        new RosterCsvParser(),
      ),
      sync: practiceSync,
    };
    const mode = new ModeService(gateway, executor, logger);
    const teamReader = new SupabaseTeamReader(client, translator, { requestTimeoutMs: READ_TIMEOUT_MS });
    const teamChoices = new TeamChoiceService(new SupabaseTeamChoiceReader(client, translator, { requestTimeoutMs: READ_TIMEOUT_MS }), logger);
    const services = {
      mode,
      session,
      workspace,
      undo,
      practice,
      eventAdmin,
      importService: new MatchTableImportService(parser, new MatchTableImportValidator(), eventRepository, gateway, executor, undo, logger),
      editService: new MatchTableEditService(gateway, executor, undo, logger),
      roundSwitch: new RoundSwitchService(gateway, executor, undo, logger),
      screenMemory: new LocalStorageBottomScreenMemory(resolveLocalStorage(), logger),
      teamChoices,
    };
    const ui = createAdminUiState();
    ui.teamIdInput = readLastTeamId(resolveLocalStorage());
    const publicUrlOf = (teamId: TeamId | undefined): string => {
      const base = buildPublicViewerUrl(window.location.href);
      return teamId === undefined ? base : ShareLinkBuilder.publicUrl(teamId, base);
    };
    bindAdminHandlers({
      root,
      services,
      ui,
      render: (route) =>
        renderAdminApp(root, {
          session: session.model(),
          workspace: workspace.model(),
          route,
          mode: mode.current(),
          modeLoadFailed: mode.loadFailed(),
          teamName: mode.teamName(),
          now: new Date(),
          pending: undo.pending(new Date()),
          ui,
          publicUrl: publicUrlOf(session.current()?.teamId),
          teamChoices: teamChoices.model(),
          previewSchedule: (draft, roundCount) => eventAdmin.previewSchedule(draft, roundCount),
          drawQr: renderQrCode,
          practice: practiceWorkspace.model(),
          practiceActions: { today: practiceWorkspace.today().value },
        }),
    });
    // パドルを10回タップ（5秒以内）すると開発者ページへ移る。環境変数を読むのはこの main.ts だけ。
    bindPaddle(root, { devUrl: `${import.meta.env.BASE_URL}dev/` });
    // 認証状態の変化の処理は session-lifecycle.ts（購読の破棄・写しの消去・チーム切替時の読み込み）。
    session.subscribe(
      createSessionLifecycle({
        currentTeam: () => session.current()?.teamId ?? null,
        undo,
        mode,
        workspace,
        practiceSync,
        practiceWorkspace,
        cache: practiceStateCache,
        onTeamLoggedIn: (team) => {
          writeLastTeamId(resolveLocalStorage(), team.value);
          // 再読み込みでは、サーバーの現在のモードを取得して前回のモードのタブと下部画面を開く（AC-012・AC-125）。
          // 取得に失敗したときは自動選択しない（タブの選択を案内する）。サーバーが未選択と確認できたときだけ「練習」を選ぶ（AC-016）。
          const nameBefore = mode.teamName();
          void mode.restoreFromServer(teamReader, team).then((result) => {
            if (session.current()?.teamId.value !== team.value) {
              return;
            }
            if (result === 'ConfirmedUnselected') {
              void mode.selectInitial();
            }
            if (result !== 'Unchanged' || mode.teamName() !== nameBefore) {
              window.dispatchEvent(new HashChangeEvent('hashchange'));
            }
          });
        },
      }),
    );
    // 旧方式の保存データ（運営PIN・旧練習）は、ログイン状態の復元より前に1回だけ削除する（AC-134）。
    new LegacyStorageCleaner(resolveLocalStorage(), resolveSessionStorage(), logger).clean();
    session.restore();
    logger.info('運営ページを起動');
  } catch (cause) {
    logger.error('運営ページを起動できませんでした', cause);
    renderAdminConfigError(root, cause instanceof ConfigurationError ? 'config' : 'unexpected');
  }
}

main();
