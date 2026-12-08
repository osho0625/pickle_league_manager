import { describe, expect, it } from 'vitest';
import type { AuthorizedCommandExecutor } from '@/application/admin/authorized-command-executor';
import type { GatewayResult } from '@/application/admin/ports/admin-command-gateway';
import type { AdminToken } from '@/application/admin/ports/admin-login';
import type { PracticeChange } from '@/application/admin/ports/practice-change';
import type { PracticeState, PracticeStateReader } from '@/application/admin/ports/practice-state-reader';
import type { RosterCsvReader } from '@/application/admin/ports/roster-csv-reader';
import { PracticeRecordRosterImportService } from '@/application/admin/practice/practice-record-roster-import-service';
import { PracticeRecordWorkspace } from '@/application/admin/practice/practice-record-workspace';
import type { PracticeSyncService } from '@/application/admin/practice/practice-sync-service';
import { PlayDate } from '@/domain/practice/play-date';
import { PracticeRecord } from '@/domain/practice/practice-record';
import { RosterCsvParser } from '@/domain/practice/roster-csv-parser';
import { ImportTextDecoder } from '@/infrastructure/admin/import-text-decoder';
import type { Logger } from '@/shared/logger';

const logger: Logger = { debug: () => undefined, info: () => undefined, warning: () => undefined, error: () => undefined };
const MAX_BYTES = 1024;

/** 実際の文字コード判定（`ImportTextDecoder`）で読む `RosterCsvReader`（上限つき）。 */
const reader: RosterCsvReader = {
  read(bytes) {
    if (bytes.byteLength > MAX_BYTES) {
      return { ok: false, reason: 'TOO_LARGE' };
    }
    const decoded = new ImportTextDecoder().decode(bytes);
    return decoded === null ? { ok: false, reason: 'UNREADABLE' } : { ok: true, text: decoded.text };
  },
};

async function kit(initial: PracticeRecord = PracticeRecord.empty()) {
  const enqueued: PracticeChange[] = [];
  let counter = 0;
  const sync = {
    syncState: () => ({ kind: 'Saved' }) as const,
    subscribe: () => () => undefined,
    enqueue: (changes: readonly PracticeChange[]) => {
      enqueued.push(...changes);
    },
    flush: () => Promise.resolve(),
    pendingChanges: () => [],
    rejected: () => [],
  } as unknown as PracticeSyncService;
  const stateReader: PracticeStateReader = {
    read: (): Promise<GatewayResult<PracticeState>> => Promise.resolve({ ok: true, value: { record: initial, standings: [] } }),
  };
  const executor = {
    run: async <T>(op: (token: AdminToken) => Promise<GatewayResult<T>>): Promise<T> => {
      const result = await op('tok' as AdminToken);
      if (!result.ok) {
        throw new Error('fail');
      }
      return result.value;
    },
  } as unknown as AuthorizedCommandExecutor;
  const workspace = new PracticeRecordWorkspace(
    stateReader,
    executor,
    sync,
    {
      today: () => PlayDate.of('2026-12-07'),
      now: () => new Date('2026-12-07T01:00:00Z'),
      newId: () => {
        counter += 1;
        return `00000000-0000-4000-8000-${String(counter).padStart(12, '0')}`;
      },
    },
    logger,
  );
  await workspace.start();
  return { workspace, enqueued, service: new PracticeRecordRosterImportService(workspace, reader, new RosterCsvParser()) };
}

const utf8 = (text: string): ArrayBuffer => new TextEncoder().encode(text).buffer as ArrayBuffer;
const members = (workspace: PracticeRecordWorkspace) => workspace.model().record.roster.members;

describe('PracticeRecordRosterImportService.importCsv', () => {
  it('importCsv_withValidRows_addsMembersWithGendersAsNotParticipating_AC065', async () => {
    const { service, workspace } = await kit();
    const result = service.importCsv(utf8('名前,性別\n山口,男\n佐藤,F\n田中,\n'));
    expect(result).toEqual({ ok: true, added: 3, skipped: 0 });
    expect(members(workspace).map((m) => [m.name.value, m.gender, m.isParticipating()])).toEqual([
      ['山口', 'MALE', false],
      ['佐藤', 'FEMALE', false],
      ['田中', 'UNSET', false],
    ]);
  });

  it('importCsv_withValidRows_enqueuesOneImportMembersChangeWithAllMembers', async () => {
    const { service, enqueued } = await kit();
    service.importCsv(utf8('山口,男\n佐藤,女'));
    expect(enqueued.map((c) => c.rpc)).toEqual(['importMembers']);
    expect((enqueued[0]?.args['members'] as readonly unknown[]).length).toBe(2);
  });

  it('importCsv_withExistingName_keepsExistingMemberAndCountsSkipped_AC135', async () => {
    const { service, workspace } = await kit();
    service.importCsv(utf8('山口,男'));
    const before = members(workspace)[0];
    const result = service.importCsv(utf8('山口,女\n鈴木,女'));
    expect(result).toEqual({ ok: true, added: 1, skipped: 1 });
    expect(members(workspace).find((m) => m.name.value === '山口')).toBe(before);
    expect(members(workspace)).toHaveLength(2);
  });

  it('importCsv_withUnreadableRowsAndDuplicates_countsBothAsSkipped', async () => {
    const { service, workspace } = await kit();
    const result = service.importCsv(utf8('山口,男\n,男\n佐藤,宇宙人\n鈴木,女\n鈴木,女\n'));
    // 読み取れない2行（名前なし・性別不正）＋ 同名で追加されなかった1行（2行目の鈴木）
    expect(result).toEqual({ ok: true, added: 2, skipped: 3 });
    expect(members(workspace)).toHaveLength(2);
  });

  it('importCsv_withShiftJisBytes_readsSameNamesAsUtf8', async () => {
    const { service, workspace } = await kit();
    const bytes = new Uint8Array([0x8e, 0x52, 0x8c, 0xfb, 0x2c, 0x92, 0x6a]).buffer;
    expect(service.importCsv(bytes)).toEqual({ ok: true, added: 1, skipped: 0 });
    expect(members(workspace)[0]?.name.value).toBe('山口');
  });

  it('importCsv_withOnlyHeader_succeedsWithZeroAddedAndEnqueuesNothing', async () => {
    const { service, enqueued } = await kit();
    expect(service.importCsv(utf8('名前,性別\n'))).toEqual({ ok: true, added: 0, skipped: 0 });
    expect(enqueued).toEqual([]);
  });

  it('importCsv_whenAllRowsAreDuplicates_enqueuesNothing', async () => {
    const { service, enqueued } = await kit();
    service.importCsv(utf8('山口'));
    enqueued.length = 0;
    expect(service.importCsv(utf8('山口'))).toEqual({ ok: true, added: 0, skipped: 1 });
    expect(enqueued).toEqual([]);
  });

  it('importCsv_whenRosterIsFull_skipsExtraRowsWithoutFailing', async () => {
    const { service, workspace } = await kit();
    const rows = Array.from({ length: 100 }, (_, i) => `P${String(i)}`).join('\n');
    expect(service.importCsv(utf8(rows))).toMatchObject({ ok: true, added: 100, skipped: 0 });
    expect(service.importCsv(utf8('extra1\nextra2'))).toEqual({ ok: true, added: 0, skipped: 2 });
    expect(members(workspace)).toHaveLength(100);
  });

  it('importCsv_withOversizedFile_returnsTooLargeAndChangesNothing', async () => {
    const { service, workspace, enqueued } = await kit();
    expect(service.importCsv(new ArrayBuffer(MAX_BYTES + 1))).toEqual({ ok: false, reason: 'TOO_LARGE' });
    expect(members(workspace)).toHaveLength(0);
    expect(enqueued).toEqual([]);
  });

  it('importCsv_withUndecodableBytes_returnsUnreadable', async () => {
    const { service } = await kit();
    expect(service.importCsv(new Uint8Array([0x81]).buffer)).toEqual({ ok: false, reason: 'UNREADABLE' });
  });
});