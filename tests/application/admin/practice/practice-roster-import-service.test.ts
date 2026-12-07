import { describe, expect, it } from 'vitest';
import type { RosterCsvReader } from '@/application/admin/ports/roster-csv-reader';
import { PracticeRosterImportService } from '@/application/admin/practice/practice-roster-import-service';
import { PracticeWorkspace } from '@/application/admin/practice/practice-workspace';
import { PracticeSessionId } from '@/domain/practice/practice-session-id';
import { RosterCsvParser } from '@/domain/practice/roster-csv-parser';
import { ImportTextDecoder } from '@/infrastructure/admin/import-text-decoder';
import { createLogger } from '@/shared/logger';
import { InMemoryPracticeSessionStore } from '../../../support/in-memory-practice-session-store';
import { RecordingSink } from '../../../support/recording-sink';

const ID = '99999999-9999-4999-8999-999999999999';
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

function kit(started = true) {
  const store = new InMemoryPracticeSessionStore();
  const workspace = new PracticeWorkspace(
    store,
    { newSessionId: () => ID, today: () => '2026-12-05', now: () => new Date('2026-12-05T12:00:00Z') },
    createLogger('test/practice-import', { level: 'DEBUG', sink: new RecordingSink() }),
  );
  if (started) {
    workspace.start();
  }
  return { store, workspace, service: new PracticeRosterImportService(workspace, reader, new RosterCsvParser()) };
}

const utf8 = (text: string): ArrayBuffer => new TextEncoder().encode(text).buffer as ArrayBuffer;

describe('PracticeRosterImportService.importCsv', () => {
  it('importCsv_withValidRows_addsMembersWithGenders_AC070', () => {
    const { service, workspace } = kit();
    const result = service.importCsv(utf8('名前,性別\n山口,男\n佐藤,F\n田中,\n'));
    expect(result).toEqual({ ok: true, added: 3, skipped: 0 });
    expect(workspace.model().session?.roster.active().map((m) => [m.name.value, m.gender])).toEqual([
      ['山口', 'MALE'],
      ['佐藤', 'FEMALE'],
      ['田中', 'UNSET'],
    ]);
  });

  it('importCsv_withUnreadableRowsAndDuplicates_countsBothAsSkipped_AC073', () => {
    const { service, workspace } = kit();
    workspace.update((s) => s.addMember('山口', 'MALE'));
    const result = service.importCsv(utf8('山口,男\n,男\n佐藤,宇宙人\n鈴木,女\n鈴木,女\n'));
    // 読み取れない2行（名前なし・性別不正）＋ 同名で追加されなかった2行（既存の山口・2行目の鈴木）
    expect(result).toEqual({ ok: true, added: 1, skipped: 4 });
    expect(workspace.model().session?.roster.activeCount()).toBe(2);
  });

  it('importCsv_withShiftJisBytes_readsSameNamesAsUtf8_AC071', () => {
    const { service, workspace } = kit();
    // 「山口,男」を Shift_JIS で保存したバイト列
    const bytes = new Uint8Array([0x8e, 0x52, 0x8c, 0xfb, 0x2c, 0x92, 0x6a]).buffer;
    expect(service.importCsv(bytes)).toEqual({ ok: true, added: 1, skipped: 0 });
    expect(workspace.model().session?.roster.active()[0]?.name.value).toBe('山口');
  });

  it('importCsv_whenRosterIsFull_skipsExtraRowsWithoutFailing', () => {
    const { service, workspace } = kit();
    const rows = Array.from({ length: 100 }, (_, i) => `P${i}`).join('\n');
    expect(service.importCsv(utf8(rows))).toMatchObject({ ok: true, added: 100, skipped: 0 });
    expect(service.importCsv(utf8('extra1\nextra2'))).toEqual({ ok: true, added: 0, skipped: 2 });
    expect(workspace.model().session?.roster.activeCount()).toBe(100);
  });

  it('importCsv_withOnlyHeader_succeedsWithZeroAdded', () => {
    const { service } = kit();
    expect(service.importCsv(utf8('名前,性別\n'))).toEqual({ ok: true, added: 0, skipped: 0 });
  });

  it('importCsv_withOversizedFile_returnsTooLargeAndChangesNothing', () => {
    const { service, workspace } = kit();
    expect(service.importCsv(new ArrayBuffer(MAX_BYTES + 1))).toEqual({ ok: false, reason: 'TOO_LARGE' });
    expect(workspace.model().session?.roster.activeCount()).toBe(0);
  });

  it('importCsv_withUndecodableBytes_returnsUnreadable', () => {
    const { service } = kit();
    expect(service.importCsv(new Uint8Array([0x81]).buffer)).toEqual({ ok: false, reason: 'UNREADABLE' });
  });

  it('importCsv_withoutOpenSession_returnsNoSession', () => {
    expect(kit(false).service.importCsv(utf8('山口'))).toEqual({ ok: false, reason: 'NO_SESSION' });
  });

  it('importCsv_whenSucceeded_savesOnceToTheDevice', () => {
    const { service, store } = kit();
    service.importCsv(utf8('山口,男\n佐藤,女'));
    const stored = store.load(PracticeSessionId.of(ID));
    expect(stored.ok && stored.session.roster.activeCount()).toBe(2);
  });
});
