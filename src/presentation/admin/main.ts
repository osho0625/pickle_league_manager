import '@/presentation/styles/base.css';
import '@/presentation/styles/admin.css';
import { AdminSession } from '@/application/admin/admin-session';
import { AdminWorkspace } from '@/application/admin/admin-workspace';
import { AuthorizedCommandExecutor } from '@/application/admin/authorized-command-executor';
import { EventAdminService } from '@/application/admin/event-admin-service';
import { MatchTableEditService } from '@/application/admin/match-table-edit-service';
import { MatchTableImportService } from '@/application/admin/match-table-import-service';
import { ModeService } from '@/application/admin/mode-service';
import { PracticeRemoteService } from '@/application/admin/practice/practice-remote-service';
import { PracticeRosterImportService } from '@/application/admin/practice/practice-roster-import-service';
import { PracticeRoundService } from '@/application/admin/practice/practice-round-service';
import { PracticeWorkspace } from '@/application/admin/practice/practice-workspace';
import { RoundSwitchService } from '@/application/admin/round-switch-service';
import { UndoRegistry } from '@/application/admin/undo/undo-registry';
import { MatchTableImportValidator } from '@/domain/match-table-import/match-table-import-validator';
import { PairingPlanner } from '@/domain/practice/pairing-planner';
import { RosterCsvParser } from '@/domain/practice/roster-csv-parser';
import { AdminRpcPayloadSerializer } from '@/infrastructure/admin/admin-rpc-payload-serializer';
import { AdminRpcResultMapper } from '@/infrastructure/admin/admin-rpc-result-mapper';
import { ImportHeaderResolver } from '@/infrastructure/admin/import-header-resolver';
import { ImportTextDecoder } from '@/infrastructure/admin/import-text-decoder';
import { LegacyStorageCleaner } from '@/infrastructure/admin/legacy-storage-cleaner';
import { LocalStorageAdminTokenStore } from '@/infrastructure/admin/local-storage-admin-token-store';
import { LocalStoragePracticeSessionStore } from '@/infrastructure/admin/local-storage-practice-session-store';
import { MathPairingRandom } from '@/infrastructure/admin/math-pairing-random';
import { PracticeUploadResultMapper } from '@/infrastructure/admin/practice-upload-result-mapper';
import {
  DEFAULT_MAX_IMPORT_BYTES,
  loadSheetJsModule,
  SheetJsMatchTableFileParser,
} from '@/infrastructure/admin/sheetjs-match-table-file-parser';
import { SupabaseAdminCommandGateway } from '@/infrastructure/admin/supabase-admin-command-gateway';
import { SupabasePracticeUploadGateway } from '@/infrastructure/admin/supabase-practice-upload-gateway';
import { TextDecoderRosterCsvReader } from '@/infrastructure/admin/text-decoder-roster-csv-reader';
import { PracticeSessionMapper } from '@/infrastructure/supabase/practice-session-mapper';
import { SnapshotMapper } from '@/infrastructure/supabase/snapshot-mapper';
import { SupabasePracticeSessionRepository } from '@/infrastructure/supabase/supabase-practice-session-repository';
import { SupabaseClientFactory } from '@/infrastructure/supabase/supabase-client-factory';
import { SupabaseErrorTranslator } from '@/infrastructure/supabase/supabase-error-translator';
import { SupabaseEventChangeNotifier } from '@/infrastructure/supabase/supabase-event-change-notifier';
import { SupabaseEventRepository } from '@/infrastructure/supabase/supabase-event-repository';
import { bindAdminHandlers } from '@/presentation/admin/handlers';
import { renderAdminConfigError, renderAdminApp } from '@/presentation/admin/render-admin-app';
import { renderQrCode } from '@/presentation/admin/render-qr-code';
import { buildPublicViewerUrl } from '@/presentation/admin/share-url';
import { createAdminUiState } from '@/presentation/admin/ui-state';
import { ConfigurationError, readConnectionConfig } from '@/shared/connection-config';
import { formatLocalDate } from '@/shared/format-date';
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
    const practiceWorkspace = new PracticeWorkspace(
      new LocalStoragePracticeSessionStore(resolveLocalStorage(), logger),
      { newSessionId: () => crypto.randomUUID(), today: () => formatLocalDate(new Date()), now: () => new Date() },
      logger,
    );
    const practice = {
      workspace: practiceWorkspace,
      rounds: new PracticeRoundService(practiceWorkspace, new PairingPlanner(new MathPairingRandom())),
      rosterImport: new PracticeRosterImportService(
        practiceWorkspace,
        new TextDecoderRosterCsvReader(new ImportTextDecoder(), { maxBytes: MAX_ROSTER_CSV_BYTES }),
        new RosterCsvParser(),
      ),
      remote: new PracticeRemoteService(
        new SupabasePracticeSessionRepository(client, new PracticeSessionMapper(logger), translator, { requestTimeoutMs: READ_TIMEOUT_MS }),
        new SupabasePracticeUploadGateway(client, new PracticeUploadResultMapper(), translator, logger, { requestTimeoutMs: WRITE_TIMEOUT_MS }),
        practiceWorkspace,
        logger,
      ),
    };
    const mode = new ModeService(gateway, executor, logger);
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
    };
    const ui = createAdminUiState();
    ui.teamIdInput = readLastTeamId(resolveLocalStorage());
    // 最初の描画で練習会が復元済みになるよう、ハンドラの登録（最初の描画）より前に開始する。
    practiceWorkspace.start();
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
          now: new Date(),
          pending: undo.pending(new Date()),
          ui,
          publicUrl: buildPublicViewerUrl(window.location.href),
          previewSchedule: (draft, roundCount) => eventAdmin.previewSchedule(draft, roundCount),
          drawQr: renderQrCode,
          practice: practiceWorkspace.model(),
        }),
    });
    // ログアウト・トークン無効の時は、取り消し・モード・ワークスペースの購読を破棄する（AC-027・AC-136）。
    // 別のチームでログインしたときも、前のチームの取り消しを残さない。
    let loggedInTeamId: string | null = null;
    session.subscribe((model) => {
      if (model.state !== 'LoggedIn') {
        undo.clear();
        mode.restore('unselected');
        if (loggedInTeamId !== null) {
          workspace.stop();
        }
        loggedInTeamId = null;
        return;
      }
      const teamId = session.current()?.teamId.value ?? null;
      if (teamId !== null && teamId !== loggedInTeamId) {
        if (loggedInTeamId !== null) {
          undo.clear();
        } else {
          workspace.start();
        }
        loggedInTeamId = teamId;
        writeLastTeamId(resolveLocalStorage(), teamId);
      }
    });
    // 旧方式の保存データ（運営PIN・旧練習）は、ログイン状態の復元より前に1回だけ削除する（AC-134）。
    new LegacyStorageCleaner(resolveLocalStorage(), resolveSessionStorage(), logger).clean();
    session.restore();
    workspace.start();
    logger.info('運営ページを起動');
  } catch (cause) {
    logger.error('運営ページを起動できませんでした', cause);
    renderAdminConfigError(root, cause instanceof ConfigurationError ? 'config' : 'unexpected');
  }
}

main();
