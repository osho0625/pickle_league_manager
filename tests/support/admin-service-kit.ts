import { AdminSession } from '@/application/admin/admin-session';
import { AuthorizedCommandExecutor } from '@/application/admin/authorized-command-executor';
import { UndoRegistry } from '@/application/admin/undo/undo-registry';
import type { AdminToken } from '@/application/admin/ports/admin-login';
import { TeamId } from '@/domain/team/team-id';
import { ADMIN_SESSION_STORAGE_KEY, LocalStorageAdminTokenStore } from '@/infrastructure/admin/local-storage-admin-token-store';
import { createUnreachableKit, type UnreachableKit } from './admin-unreachable';

/** サービス試験で使うトークン（保存・保持の確認用。実トークンではない）。 */
export const SERVICE_KIT_TOKEN = 'service-kit-secret-token' as AdminToken;

/** 実ブラウザのサービス試験用の、接続できないホストを向いた実の運営スタック（Supabase には接続しない）。 */
export interface ServiceKit extends UnreachableKit {
  readonly session: AdminSession;
  readonly executor: AuthorizedCommandExecutor;
  readonly undo: UndoRegistry;
}

const created: ServiceKit[] = [];

/**
 * サービス（取込・編集・切替・イベント管理）の、サーバーの応答を要しない部分を試験するための実スタックを作る。
 * ゲートウェイ・リポジトリは接続を受け付けないホストを向く（呼び出すと実の通信失敗になる）。
 * @param moduleName ロガーのモジュール名
 * @param loggedIn true なら localStorage にトークンを保存してログイン状態にする
 * @param now 実行器が使う時計
 */
export function createServiceKit(moduleName: string, loggedIn = true, now: () => Date = () => new Date()): ServiceKit {
  const kit = createUnreachableKit(moduleName);
  const store = new LocalStorageAdminTokenStore(window.localStorage, kit.logger);
  if (loggedIn) {
    store.save({ token: SERVICE_KIT_TOKEN, teamId: TeamId.create('service-kit') });
  }
  const session = new AdminSession(kit.gateway, store, kit.logger);
  session.restore();
  const serviceKit: ServiceKit = {
    ...kit,
    session,
    executor: new AuthorizedCommandExecutor(session, kit.logger, now),
    undo: new UndoRegistry(),
  };
  created.push(serviceKit);
  return serviceKit;
}

/** 試験後の後始末（作ったクライアントのチャンネルを閉じ、保存したトークンを消す）。 */
export async function disposeServiceKits(): Promise<void> {
  window.localStorage.removeItem(ADMIN_SESSION_STORAGE_KEY);
  await Promise.all(created.splice(0).map((kit) => kit.client.removeAllChannels()));
}
