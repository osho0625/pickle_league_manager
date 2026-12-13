import { AdminWorkspace } from '@/application/admin/admin-workspace';
import { EventAdminService } from '@/application/admin/event-admin-service';
import { MatchTableEditService } from '@/application/admin/match-table-edit-service';
import { MatchTableImportService } from '@/application/admin/match-table-import-service';
import { ModeService } from '@/application/admin/mode-service';
import { RoundSwitchService } from '@/application/admin/round-switch-service';
import { TeamChoiceService } from '@/application/admin/team-choice-service';
import type { EventSnapshot } from '@/domain/event/event-snapshot';
import { MatchTableImportValidator } from '@/domain/match-table-import/match-table-import-validator';
import { ImportHeaderResolver } from '@/infrastructure/admin/import-header-resolver';
import { ImportTextDecoder } from '@/infrastructure/admin/import-text-decoder';
import { BOTTOM_SCREEN_STORAGE_KEY, LocalStorageBottomScreenMemory } from '@/infrastructure/admin/local-storage-bottom-screen-memory';
import { DEFAULT_MAX_IMPORT_BYTES, loadSheetJsModule, SheetJsMatchTableFileParser } from '@/infrastructure/admin/sheetjs-match-table-file-parser';
import type { ActionContext, AdminServices } from '@/presentation/admin/handler-support';
import { createAdminUiState, type AdminNotice, type AdminUiState } from '@/presentation/admin/ui-state';
import { createServiceKit, type ServiceKit } from './admin-service-kit';
import { InMemoryTeamChoiceReader, teamOf } from './in-memory-team-choice-reader';
import { createPracticeServicesKit, type PracticeServicesKit } from './practice-services-kit';

/** `createHandlerKit` が既定で一覧に持つチーム（ログインの試験が選ぶ `bay-team` を含む）。 */
export const DEFAULT_KIT_TEAMS = [teamOf('bay-team', 'ベイチーム'), teamOf('night-owl', 'ナイトオウル')] as const;

/** 下部画面の記憶（端末の localStorage の1キー）を消す。各試験の前後で呼び、試験どうしが記憶を持ち越さないようにする。 */
export function clearBottomScreenMemory(): void {
  window.localStorage.removeItem(BOTTOM_SCREEN_STORAGE_KEY);
}

/** 操作ハンドラの試験で使う、実のサービス一式（接続できないホストを向く。Supabase には接続しない）。 */
export interface HandlerKit {
  readonly kit: ServiceKit;
  readonly services: AdminServices;
  /** 練習の実のサービス一式と、保存先・読み取り先・アップロード先の試験用の実クラス（`services.practice` と同じもの）。 */
  readonly practiceKit: PracticeServicesKit;
  /** `services.teamChoices` が読む、チーム一覧のインメモリの読み取り（成功・失敗の切り替え、呼び出し回数の確認用）。 */
  readonly teamChoiceReader: InMemoryTeamChoiceReader;
  /** `services.teamChoices` の最初の読み込みの完了（これを待てば `Loaded`）。 */
  readonly teamChoicesReady: Promise<void>;
  readonly ui: AdminUiState;
  readonly ctx: ActionContext;
  /** `notify` に渡された通知の記録。 */
  readonly notices: (AdminNotice | null)[];
  /** `rerender` が呼ばれた回数と、そのときの `ui.busy` の記録。 */
  readonly renders: { count: number; busyAtRender: boolean[] };
  /** `navigate` に渡されたハッシュの記録。 */
  readonly hashes: string[];
}

/**
 * 操作（アクション）の試験用に、実サービスと記録付きの描画・通知・遷移を持つ部品を作る。
 * @param moduleName ロガーのモジュール名
 * 下部画面の記憶は実ブラウザの localStorage を使う。作成時に記憶を消して、前の試験の値を持ち込まない（試験の後始末は `clearBottomScreenMemory`）。
 * @param options `snapshot`: 編集対象のスナップショット。`now`: 現在時刻。`loggedIn`: トークンを保持したログイン状態にするか
 */
export function createHandlerKit(
  moduleName: string,
  options: { snapshot?: EventSnapshot | null; now?: () => Date; loggedIn?: boolean } = {},
): HandlerKit {
  const now = options.now ?? ((): Date => new Date(2026, 11, 5, 19, 30, 0));
  const kit = createServiceKit(moduleName, options.loggedIn ?? true, now);
  const parser = new SheetJsMatchTableFileParser(
    () => loadSheetJsModule(() => import('@vendor/sheetjs/xlsx.mini.min.js')),
    new ImportTextDecoder(),
    new ImportHeaderResolver(),
    { maxBytes: DEFAULT_MAX_IMPORT_BYTES },
    kit.logger,
  );
  clearBottomScreenMemory();
  const practiceKit = createPracticeServicesKit(kit.logger);
  const teamChoiceReader = new InMemoryTeamChoiceReader(DEFAULT_KIT_TEAMS);
  const teamChoices = new TeamChoiceService(teamChoiceReader, kit.logger);
  // 読み取りは即座に完了するため、最初の非同期の区切り（await）のあとには Loaded になる。同期の試験は `teamChoicesReady` を待つ。
  const teamChoicesReady = teamChoices.load();
  const services: AdminServices = {
    session: kit.session,
    workspace: new AdminWorkspace(kit.repository, kit.notifier, kit.logger, {}, now),
    undo: kit.undo,
    importService: new MatchTableImportService(parser, new MatchTableImportValidator(), kit.repository, kit.gateway, kit.executor, kit.undo, kit.logger, now),
    editService: new MatchTableEditService(kit.gateway, kit.executor, kit.undo, kit.logger, now),
    roundSwitch: new RoundSwitchService(kit.gateway, kit.executor, kit.undo, kit.logger, now),
    eventAdmin: new EventAdminService(kit.repository, kit.gateway, kit.executor, kit.logger),
    practice: practiceKit.practice,
    mode: new ModeService(kit.gateway, kit.executor, kit.logger),
    screenMemory: new LocalStorageBottomScreenMemory(window.localStorage, kit.logger),
    teamChoices,
  };
  const ui = createAdminUiState();
  const notices: (AdminNotice | null)[] = [];
  const renders = { count: 0, busyAtRender: [] as boolean[] };
  const hashes: string[] = [];
  const snapshot = options.snapshot ?? null;
  let eventSeed = 0;
  const ctx: ActionContext = {
    services,
    ui,
    now,
    snapshot: () => snapshot,
    rerender: () => {
      renders.count += 1;
      renders.busyAtRender.push(ui.busy);
    },
    navigate: (hash) => {
      hashes.push(hash);
    },
    newEventId: () => {
      eventSeed += 1;
      return `00000000-0000-4000-8000-${String(eventSeed).padStart(12, '0')}`;
    },
    notify: (notice) => {
      notices.push(notice);
      ui.notice = notice;
    },
  };
  return { kit, services, practiceKit, teamChoiceReader, teamChoicesReady, ui, ctx, notices, renders, hashes };
}
