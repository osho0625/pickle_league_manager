import { AdminOperationError } from '@/application/admin/admin-operation-error';
import type { AuthorizedCommandExecutor } from '@/application/admin/authorized-command-executor';
import type { AdminCommandGateway } from '@/application/admin/ports/admin-command-gateway';
import type { DisplayMode } from '@/domain/team/display-mode';
import type { Logger } from '@/shared/logger';

/** 選べる表示モード（未選択には戻せない）。 */
export type SelectableMode = 'practice' | 'match';

/** `select` の結果。失敗時は画面が `role="alert"` で出す `AdminOperationError` を持つ。 */
export type ModeOutcome =
  | { readonly ok: true; readonly mode: SelectableMode }
  | { readonly ok: false; readonly error: AdminOperationError };

/**
 * 運営が表示モード（練習・交流戦）を選ぶ（AC-031・AC-032・AC-123・AC-125）。
 * トークン付きで `admin_set_mode` を呼び、成功したら現在のモードを更新する。トークン無効は実行器がセッションへ反映する。
 */
export class ModeService {
  private mode: DisplayMode = 'unselected';

  constructor(
    private readonly gateway: AdminCommandGateway,
    private readonly executor: AuthorizedCommandExecutor,
    private readonly logger: Logger,
  ) {}

  /** 現在のモード（ログイン結果・再読み込み時の取得結果で `restore` するまでは `unselected`）。 */
  current(): DisplayMode {
    return this.mode;
  }

  /**
   * サーバーが返したモードで現在のモードを置き換える（ログイン直後・再読み込み時）。
   * @param mode サーバーのモード
   */
  restore(mode: DisplayMode): void {
    this.mode = mode;
  }

  /**
   * モードを切り替える。例外を送出せず、失敗は結果で返す。
   * @param mode 選ぶモード
   */
  async select(mode: SelectableMode): Promise<ModeOutcome> {
    try {
      await this.executor.run((token) => this.gateway.setMode(token, mode));
    } catch (cause) {
      const error = cause instanceof AdminOperationError ? cause : new AdminOperationError('Unexpected', { cause });
      this.logger.warning(`モードの切り替えに失敗しました（${error.kind}）`);
      return { ok: false, error };
    }
    this.mode = mode;
    return { ok: true, mode };
  }
}
