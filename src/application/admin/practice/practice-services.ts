import type { PracticeRemoteService } from '@/application/admin/practice/practice-remote-service';
import type { PracticeRosterImportService } from '@/application/admin/practice/practice-roster-import-service';
import type { PracticeRoundService } from '@/application/admin/practice/practice-round-service';
import type { PracticeWorkspace } from '@/application/admin/practice/practice-workspace';
/** 練習の操作ハンドラが呼ぶアプリケーション層のサービス一式（`AdminServices.practice`）。 */
export interface PracticeServices {
  /** 練習会の作業場（端末への保存を含む）。 */
  readonly workspace: PracticeWorkspace;
  /** ラウンドの作成・作り直し。 */
  readonly rounds: PracticeRoundService;
  /** 名簿の CSV 取り込み。 */
  readonly rosterImport: PracticeRosterImportService;
  /** アップロード・読み込み・削除。 */
  readonly remote: PracticeRemoteService;
}