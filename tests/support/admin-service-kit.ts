import { AdminSession } from '@/application/admin/admin-session';
import { AuthorizedCommandExecutor } from '@/application/admin/authorized-command-executor';
import { UndoRegistry } from '@/application/admin/undo/undo-registry';
import {
  ADMIN_PIN_STORAGE_KEY,
  SessionStorageAdminPinStore,
} from '@/infrastructure/admin/session-storage-admin-pin-store';
import { SnapshotMapper } from '@/infrastructure/supabase/snapshot-mapper';
import { SupabaseErrorTranslator } from '@/infrastructure/supabase/supabase-error-translator';
import { SupabaseMatchTableRepository } from '@/infrastructure/supabase/supabase-match-table-repository';
import { createUnreachableKit, UNREACHABLE_TIMEOUT_MS, type UnreachableKit } from './admin-unreachable';

/** サービス試験で使うPIN（保存・保持の確認用。実PINではない）。 */
export const SERVICE_KIT_PIN = 'service-kit-secret-pin';

/** 実ブラウザのサービス試験用の、接続できないホストを向いた実の運営スタック（Supabase には接続しない）。 */
export interface ServiceKit extends UnreachableKit {
  readonly session: AdminSession;
  readonly executor: AuthorizedCommandExecutor;
  readonly undo: UndoRegistry;
  readonly matchTableRepository: SupabaseMatchTableRepository;
}

const created: ServiceKit[] = [];

/**
 * サービス（取込・編集・切替・イベント管理）の、サーバーの応答を要しない部分を試験するための実スタックを作る。
 * ゲートウェイ・リポジトリは接続を受け付けないホストを向く（呼び出すと実の通信失敗になる）。
 * @param moduleName ロガーのモジュール名
 * @param loggedIn true なら sessionStorage にPINを保存してログイン状態にする
 * @param now 実行器が使う時計
 */
export function createServiceKit(moduleName: string, loggedIn = true, now: () => Date = () => new Date()): ServiceKit {
  const kit = createUnreachableKit(moduleName);
  const store = new SessionStorageAdminPinStore(window.sessionStorage, kit.logger);
  if (loggedIn) {
    store.save(SERVICE_KIT_PIN);
  }
  const session = new AdminSession(kit.gateway, store, kit.logger);
  session.restore();
  const matchTableRepository = new SupabaseMatchTableRepository(kit.client, new SnapshotMapper(), new SupabaseErrorTranslator(), {
    requestTimeoutMs: UNREACHABLE_TIMEOUT_MS,
  });
  const serviceKit: ServiceKit = {
    ...kit,
    session,
    executor: new AuthorizedCommandExecutor(session, kit.logger, now),
    undo: new UndoRegistry(),
    matchTableRepository,
  };
  created.push(serviceKit);
  return serviceKit;
}

/** 試験後の後始末（作ったクライアントのチャンネルを閉じ、保存したPINを消す）。 */
export async function disposeServiceKits(): Promise<void> {
  window.sessionStorage.removeItem(ADMIN_PIN_STORAGE_KEY);
  await Promise.all(created.splice(0).map((kit) => kit.client.removeAllChannels()));
}
