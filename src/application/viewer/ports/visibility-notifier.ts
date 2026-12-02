import type { Unsubscribe } from '@/domain/ports/event-change-notifier';

/**
 * 画面が見える状態に戻ったことの通知の契約。実装はインフラ層が持つ。
 * スマホで画面を閉じて戻った・タブを切り替えて戻ったときに、即時の再取得の契機にする（UR-006・UC-008）。
 */
export interface VisibilityNotifier {
  /**
   * 購読を開始する。画面が非表示から表示に戻るたびに `onVisible` を呼ぶ。例外を送出しない。
   * @param onVisible 表示に戻ったときに呼ぶ関数
   * @returns 購読を解除する関数（二重に呼んでも無害）
   */
  start(onVisible: () => void): Unsubscribe;
}
