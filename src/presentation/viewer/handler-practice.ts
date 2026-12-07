import type { PracticeViewerService } from '@/application/viewer/practice/practice-viewer-service';
import type { PracticeTabView } from '@/presentation/viewer/render-practice';

/** 練習タブの操作が使うもの。 */
export interface PracticeHandlerContext {
  readonly practice: PracticeViewerService;
  readonly ui: { practiceView: PracticeTabView };
  readonly rerender: () => void;
}

/** 練習会ID（小文字・ハイフン付き36文字の UUID）の形。画面の属性が書き換えられても状態を壊さないための入口の検査。 */
const SESSION_ID_FORMAT = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/;

function isTabView(value: string | undefined): value is PracticeTabView {
  return value === 'list' || value === 'total';
}

/**
 * 練習タブの `data-action` を処理する。処理した（無視した場合を含む）ら true、練習の操作でなければ false。
 * - `practice-refresh`: 手動の更新（`load`）。練習タブで読み込むのは、タブを開いたときとこの操作のときだけ（AC-103）。
 * - `practice-open`: `data-id` が UUID の形のときだけ練習日を開く。
 * - `practice-back`: 一覧へ戻る。
 * - `practice-show`: `data-view` が `list`・`total` のときだけ切り替える。
 * @param ctx 練習の操作が使うもの
 * @param element 押された要素
 */
export function handlePracticeAction(ctx: PracticeHandlerContext, element: HTMLElement): boolean {
  switch (element.dataset['action']) {
    case 'practice-refresh':
      void ctx.practice.load();
      return true;
    case 'practice-open': {
      const id = element.dataset['id'];
      if (id !== undefined && SESSION_ID_FORMAT.test(id)) {
        void ctx.practice.openSession(id);
      }
      return true;
    }
    case 'practice-back':
      ctx.practice.closeSession();
      return true;
    case 'practice-show': {
      const view = element.dataset['view'];
      if (isTabView(view)) {
        ctx.ui.practiceView = view;
        ctx.rerender();
      }
      return true;
    }
    default:
      return false;
  }
}
