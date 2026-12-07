import type { PracticeRecordRosterImportService } from '@/application/admin/practice/practice-record-roster-import-service';
import type { PracticeRecordRoundService } from '@/application/admin/practice/practice-record-round-service';
import type { PracticeRecordWorkspace } from '@/application/admin/practice/practice-record-workspace';
import type { PracticeSyncService } from '@/application/admin/practice/practice-sync-service';

/** 新しい練習の操作ハンドラが呼ぶアプリケーション層のサービス一式（旧 `PracticeServices` の置き換え先）。 */
export interface PracticeRecordServices {
  /** 記録の作業場（サーバーから復元・操作ごとにキューへ積む）。 */
  readonly workspace: PracticeRecordWorkspace;
  /** ラウンドの作成・作り直し。 */
  readonly rounds: PracticeRecordRoundService;
  /** 名簿の CSV 取り込み。 */
  readonly rosterImport: PracticeRecordRosterImportService;
  /** 未送信キュー・再送・拒否の破棄。 */
  readonly sync: PracticeSyncService;
}
