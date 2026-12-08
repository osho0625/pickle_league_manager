import type { ActionContext } from '@/presentation/admin/handler-support';
import { createHandlerKit, type HandlerKit } from './admin-handler-kit';
import type { PracticeServicesKit } from './practice-services-kit';
/** 練習の操作ハンドラの試験で使う、実のサービス一式と記録付きの文脈。 */
export interface PracticeHandlerKit extends HandlerKit {
  readonly practice: PracticeServicesKit['practice'];
  readonly enqueued: PracticeServicesKit['enqueued'];
  readonly calls: PracticeServicesKit['calls'];
  readonly server: PracticeServicesKit['server'];
  readonly setSyncState: PracticeServicesKit['setSyncState'];
  /** 練習の文脈（`ctx` と同じもの）。 */
  readonly practiceCtx: ActionContext;
}
/**
 * 練習の操作ハンドラの試験用に、実の練習サービスを載せた `createHandlerKit` を返す。サーバーの読み込みは `await practice.workspace.start()` で行う。
 * @param moduleName ロガーのモジュール名
 * @param options `loggedIn`: 運営のログイン状態にするか（既定は未ログイン）
 */
export function createPracticeHandlerKit(moduleName: string, options: { loggedIn?: boolean } = {}): PracticeHandlerKit {
  const base = createHandlerKit(moduleName, { loggedIn: options.loggedIn ?? false });
  const { practice, enqueued, calls, server, setSyncState } = base.practiceKit;
  return { ...base, practice, enqueued, calls, server, setSyncState, practiceCtx: base.ctx };
}