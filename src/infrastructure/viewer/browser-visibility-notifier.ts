import type { VisibilityNotifier } from '@/application/viewer/ports/visibility-notifier';
import type { Unsubscribe } from '@/domain/ports/event-change-notifier';
import type { Logger } from '@/shared/logger';

/** `VisibilityNotifier` のブラウザ実装。ページが非表示から表示に戻ったことを `visibilitychange` で検知する。 */
export class BrowserVisibilityNotifier implements VisibilityNotifier {
  /**
   * @param target `document`（呼び出し側が渡す）
   * @param logger ロガー
   */
  constructor(
    private readonly target: Document,
    private readonly logger: Logger,
  ) {}

  /**
   * `visibilitychange` を購読し、表示状態（visible）になったときに `onVisible` を呼ぶ。
   * `onVisible` の例外はここで捕捉してログに残し、ページの他の処理に影響させない。
   * @param onVisible 表示に戻ったときに呼ぶ関数
   * @returns 購読を解除する関数（二重に呼んでも無害）
   */
  start(onVisible: () => void): Unsubscribe {
    const listener = (): void => {
      if (this.target.visibilityState !== 'visible') {
        return;
      }
      try {
        onVisible();
      } catch (cause) {
        this.logger.error('画面復帰時の処理で例外が発生しました', cause);
      }
    };
    this.target.addEventListener('visibilitychange', listener);
    let active = true;
    return () => {
      if (!active) {
        return;
      }
      active = false;
      this.target.removeEventListener('visibilitychange', listener);
    };
  }
}
