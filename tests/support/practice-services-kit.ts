import type { AuthorizedCommandExecutor } from '@/application/admin/authorized-command-executor';
import type { GatewayResult } from '@/application/admin/ports/admin-command-gateway';
import type { AdminToken } from '@/application/admin/ports/admin-login';
import type { PracticeChange } from '@/application/admin/ports/practice-change';
import type { PracticeState, PracticeStateReader } from '@/application/admin/ports/practice-state-reader';
import type { RosterCsvReader, RosterCsvReadOutcome } from '@/application/admin/ports/roster-csv-reader';
import type { SyncState } from '@/application/admin/ports/sync-state';
import { PracticeRecordRosterImportService } from '@/application/admin/practice/practice-record-roster-import-service';
import { PracticeRecordRoundService } from '@/application/admin/practice/practice-record-round-service';
import type { PracticeRecordServices } from '@/application/admin/practice/practice-record-services';
import { PracticeRecordWorkspace } from '@/application/admin/practice/practice-record-workspace';
import type { PracticeSyncService } from '@/application/admin/practice/practice-sync-service';
import { PairingPlanner } from '@/domain/practice/pairing-planner';
import { PlayDate } from '@/domain/practice/play-date';
import { PracticeRecord } from '@/domain/practice/practice-record';
import { RosterCsvParser } from '@/domain/practice/roster-csv-parser';
import { ImportTextDecoder } from '@/infrastructure/admin/import-text-decoder';
import type { Logger } from '@/shared/logger';
import { SeededPairingRandom } from './seeded-pairing-random';
/** 取り込みの上限（1MB）。 */
const MAX_CSV_BYTES = 1_048_576;
/** 試験の「今日」。 */
export const PRACTICE_TEST_TODAY = '2026-12-05';
/** 名簿 CSV を実際に UTF-8 → Shift_JIS の順で読む。 */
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
/** 練習の実のサービス一式と、サーバー・送信キューの試験用の置き換え。 */
export interface PracticeServicesKit {
  readonly practice: PracticeRecordServices;
  /** 作業場が積んだ未送信の変更（送信先は無い）。 */
  readonly enqueued: PracticeChange[];
  /** 端末に残っている未送信の変更（`pendingChanges()` が返す）。試験が積む。 */
  readonly pending: PracticeChange[];
  /** 同期の状態を差し替える（購読者へは通知しない）。 */
  readonly setSyncState: (state: SyncState) => void;
  /** サーバーが返す状態（`start()` で読み込まれる）。 */
  readonly server: { state: PracticeState };
  /** 拒否の破棄・再送・全消去の呼び出しの記録。 */
  readonly calls: string[];
}
/**
 * 練習のサービス一式を組み立てる（運営の試験キット `createHandlerKit` と `createPracticeHandlerKit` が共有する）。
 * サーバーの代わりに空の記録を返す読み取り口と、未送信を記録するだけの同期口を使う。当日は 2026-12-05、乱数は種 1 の固定。
 * 作業場は `start()` 済みにはしない（`await kit.practice.workspace.start()` で読み込む）。
 * @param logger ロガー
 */
export function createPracticeServicesKit(logger: Logger): PracticeServicesKit {
  const enqueued: PracticeChange[] = [];
  const pending: PracticeChange[] = [];
  const calls: string[] = [];
  const server = { state: { record: PracticeRecord.empty(), standings: [] } as PracticeState };
  let syncState: SyncState = { kind: 'Saved' };
  const listeners = new Set<(state: SyncState) => void>();
  const sync = {
    syncState: () => syncState,
    subscribe: (listener: (state: SyncState) => void) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    enqueue: (changes: readonly PracticeChange[]) => {
      enqueued.push(...changes);
    },
    flush: () => Promise.resolve(),
    pendingChanges: () => [...pending],
    rejected: () => [],
    resume: () => {
      calls.push('resume');
    },
    discardRejected: () => {
      calls.push('discardRejected');
    },
    clearAll: () => {
      calls.push('clearAll');
      server.state = { record: server.state.record.clearAllMatches(), standings: [] };
      return Promise.resolve();
    },
  } as unknown as PracticeSyncService;
  const reader: PracticeStateReader = {
    read: (): Promise<GatewayResult<PracticeState>> => Promise.resolve({ ok: true, value: server.state }),
  };
  const executor = {
    run: async <T>(operation: (token: AdminToken) => Promise<GatewayResult<T>>): Promise<T> => {
      const result = await operation('test-token' as AdminToken);
      if (!result.ok) {
        throw new Error('read failed');
      }
      return result.value;
    },
  } as unknown as AuthorizedCommandExecutor;
  let sequence = 0;
  const workspace = new PracticeRecordWorkspace(
    reader,
    executor,
    sync,
    {
      today: () => PlayDate.of(PRACTICE_TEST_TODAY),
      now: () => new Date(2026, 11, 5, 19, 30, 0),
      newId: () => {
        sequence += 1;
        return `00000000-0000-4000-8000-${String(sequence).padStart(12, '0')}`;
      },
    },
    logger,
  );
  const practice: PracticeRecordServices = {
    workspace,
    rounds: new PracticeRecordRoundService(workspace, new PairingPlanner(new SeededPairingRandom(1))),
    rosterImport: new PracticeRecordRosterImportService(workspace, new DecodingRosterCsvReader(), new RosterCsvParser()),
    sync,
  };
  return {
    practice,
    enqueued,
    pending,
    calls,
    server,
    setSyncState: (state) => {
      syncState = state;
      for (const listener of listeners) {
        listener(state);
      }
    },
  };
}