import type { RosterCsvReader, RosterCsvReadOutcome } from '@/application/admin/ports/roster-csv-reader';
import { PracticeRemoteService } from '@/application/admin/practice/practice-remote-service';
import { PracticeRosterImportService } from '@/application/admin/practice/practice-roster-import-service';
import { PracticeRoundService } from '@/application/admin/practice/practice-round-service';
import type { PracticeServices } from '@/application/admin/practice/practice-services';
import { PracticeWorkspace } from '@/application/admin/practice/practice-workspace';
import { PairingPlanner } from '@/domain/practice/pairing-planner';
import { RosterCsvParser } from '@/domain/practice/roster-csv-parser';
import { ImportTextDecoder } from '@/infrastructure/admin/import-text-decoder';
import type { Logger } from '@/shared/logger';
import { InMemoryPracticeSessionRepository } from './in-memory-practice-session-repository';
import { InMemoryPracticeSessionStore } from './in-memory-practice-session-store';
import { RecordingPracticeUploadGateway } from './recording-practice-upload-gateway';
import { SeededPairingRandom } from './seeded-pairing-random';
/** 取り込みの上限（1MB）。 */
const MAX_CSV_BYTES = 1_048_576;
/** 名簿 CSV を実際に UTF-8 → Shift_JIS の順で読む（`TextDecoderRosterCsvReader` の入口と同じ契約）。 */
class DecodingRosterCsvReader implements RosterCsvReader {
  private readonly decoder = new ImportTextDecoder();
  read(bytes: ArrayBuffer): RosterCsvReadOutcome {
    if (bytes.byteLength > MAX_CSV_BYTES) {
      return { ok: false, reason: 'TOO_LARGE' };
    }
    const decoded = this.decoder.decode(bytes);
    return decoded === null ? { ok: false, reason: 'UNREADABLE' } : { ok: true, text: decoded.text };
  }
}
/** 練習の実のサービス一式と、保存先・読み取り先・アップロード先の試験用の実クラス。 */
export interface PracticeServicesKit {
  readonly practice: PracticeServices;
  readonly store: InMemoryPracticeSessionStore;
  readonly repository: InMemoryPracticeSessionRepository;
  readonly gateway: RecordingPracticeUploadGateway;
}
/**
 * 練習のサービス一式を組み立てる（運営の試験キット `createHandlerKit` と `createPracticeHandlerKit` が共有する）。
 * 練習会は開いた状態（`start()` 済み）で返す。練習会の ID は連番、当日は 2026-12-05、乱数は種 1 の固定。
 * @param logger ロガー
 */
export function createPracticeServicesKit(logger: Logger): PracticeServicesKit {
  const store = new InMemoryPracticeSessionStore();
  const repository = new InMemoryPracticeSessionRepository();
  const gateway = new RecordingPracticeUploadGateway();
  let sequence = 0;
  const workspace = new PracticeWorkspace(
    store,
    {
      newSessionId: () => {
        sequence += 1;
        return `00000000-0000-4000-8000-${String(sequence).padStart(12, '0')}`;
      },
      today: () => '2026-12-05',
      now: () => new Date(2026, 11, 5, 19, 30, 0),
    },
    logger,
  );
  workspace.start();
  const practice: PracticeServices = {
    workspace,
    rounds: new PracticeRoundService(workspace, new PairingPlanner(new SeededPairingRandom(1))),
    rosterImport: new PracticeRosterImportService(workspace, new DecodingRosterCsvReader(), new RosterCsvParser()),
    remote: new PracticeRemoteService(repository, gateway, workspace, logger),
  };
  return { practice, store, repository, gateway };
}
