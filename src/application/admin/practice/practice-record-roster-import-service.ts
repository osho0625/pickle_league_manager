import type { RosterCsvReader } from '@/application/admin/ports/roster-csv-reader';
import type { PracticeRecordWorkspace } from '@/application/admin/practice/practice-record-workspace';
import { MemberId } from '@/domain/practice/member-id';
import type { RosterCsvParser } from '@/domain/practice/roster-csv-parser';

/** CSV の取り込みの結果。取り込み全体がエラーで止まることはない（0件追加でも成功）。 */
export type PracticeRecordImportOutcome =
  | { readonly ok: true; readonly added: number; readonly skipped: number }
  | { readonly ok: false; readonly reason: 'TOO_LARGE' | 'UNREADABLE' };

/**
 * 名簿の CSV を読み、記録の名簿に新しい人だけを不参加で加える（AC-065・135）。
 * 既存の人は変えない。飛ばした件数は、読み取れない行と、同名・上限で追加されなかった人の合計。
 */
export class PracticeRecordRosterImportService {
  constructor(
    private readonly workspace: PracticeRecordWorkspace,
    private readonly reader: RosterCsvReader,
    private readonly parser: RosterCsvParser,
  ) {}

  /**
   * CSV のバイト列を名簿に取り込む。
   * @param bytes 選んだファイルの内容
   */
  importCsv(bytes: ArrayBuffer): PracticeRecordImportOutcome {
    const read = this.reader.read(bytes);
    if (!read.ok) {
      return { ok: false, reason: read.reason };
    }
    const parsed = this.parser.parse(read.text);
    let added = 0;
    let skippedByRoster = 0;
    this.workspace.apply((record) => {
      const entries = parsed.entries.map((entry) => ({ id: MemberId.of(this.workspace.newId()), name: entry.name, gender: entry.gender }));
      const result = record.importMembers(entries);
      added = result.added;
      skippedByRoster = result.skipped;
      const known = new Set(record.roster.members.map((member) => member.id.value));
      const ids = result.record.roster.members.map((member) => member.id).filter((id) => !known.has(id.value));
      return { ok: true, value: { record: result.record, operation: ids.length === 0 ? null : { kind: 'importMembers', ids } } };
    });
    return { ok: true, added, skipped: parsed.skippedLines.length + skippedByRoster };
  }
}
