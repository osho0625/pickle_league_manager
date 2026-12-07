import type { PracticeServices } from '@/application/admin/practice/practice-services';
import type { ActionContext } from '@/presentation/admin/handler-support';
import { createHandlerKit, type HandlerKit } from './admin-handler-kit';
import type { InMemoryPracticeSessionRepository } from './in-memory-practice-session-repository';
import type { InMemoryPracticeSessionStore } from './in-memory-practice-session-store';
import type { RecordingPracticeUploadGateway } from './recording-practice-upload-gateway';
/** 練習の操作ハンドラの試験で使う、実のサービス一式と記録付きの文脈。 */
export interface PracticeHandlerKit extends HandlerKit {
  readonly practice: PracticeServices;
  readonly store: InMemoryPracticeSessionStore;
  readonly repository: InMemoryPracticeSessionRepository;
  readonly gateway: RecordingPracticeUploadGateway;
  /** 練習の文脈（`services.practice` を実物にした `ActionContext`。`ctx` と同じもの）。 */
  readonly practiceCtx: ActionContext;
}
/**
 * 練習の操作ハンドラの試験用に、実の練習サービスを載せた `createHandlerKit` を返す（保存先・読み取り先・アップロード先は、
 * 振る舞いを持つ試験用の実クラス）。練習会は開いた状態（`start()` 済み）。練習の組み立ては `createPracticeServicesKit` に一本化されている。
 * @param moduleName ロガーのモジュール名
 * @param options `loggedIn`: 運営のログイン状態にするか（練習は未ログインでも動く。既定は未ログイン）
 */
export function createPracticeHandlerKit(moduleName: string, options: { loggedIn?: boolean } = {}): PracticeHandlerKit {
  const base = createHandlerKit(moduleName, { loggedIn: options.loggedIn ?? false });
  const { practice, store, repository, gateway } = base.practiceKit;
  return { ...base, practice, store, repository, gateway, practiceCtx: base.ctx };
}
