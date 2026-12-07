import type { RosterCsvReader } from '@/application/admin/ports/roster-csv-reader';
import type { PracticeWorkspace } from '@/application/admin/practice/practice-workspace';
import type { RosterCsvParser } from '@/domain/practice/roster-csv-parser';

/** CSV の取り込みの結果。取り込み全体がエラーで止まることはない（0件追加でも成功）。 */
export type PracticeImportOutcome =
  | { readonly ok: true; readonly added: number; readonly skipped: number }
  | { readonly ok: false; readonly reason: 'TOO_LARGE' | 'UNREADABLE' | 'NO_SESSION' };

/**
 * 名簿の CSV を読み、開いている練習会の名簿に加える。追加を1回の `workspace.update` で保存する（AC-070〜073）。
 * 飛ばした件数は、読み取れない行と、同名・長さ・上限で追加されなかった行の合計。
 */
export class PracticeRosterImportService {
  constructor(
    private readonly workspace: PracticeWorkspace,
    private readonly reader: RosterCsvReader,
    private readonly parser: RosterCsvParser,
  ) {}

  /**
   * CSV のバイト列を名簿に取り込む。
   * @param bytes 選んだファイルの内容
   */
  importCsv(bytes: ArrayBuffer): PracticeImportOutcome {
    if (this.workspace.model().session === null) {
      return { ok: false, reason: 'NO_SESSION' };
    }
    const read = this.reader.read(bytes);
    if (!read.ok) {
      return { ok: false, reason: read.reason };
    }
    const parsed = this.parser.parse(read.text);
    let added = 0;
    let skippedByRoster = 0;
    const result = this.workspace.update((session) => {
      const bulk = session.addMembers(parsed.entries);
      added = bulk.added;
      skippedByRoster = bulk.skipped;
      return { ok: true, value: bulk.session };
    });
    if (!result.ok) {
      return { ok: false, reason: 'NO_SESSION' };
    }
    return { ok: true, added, skipped: parsed.skippedLines.length + skippedByRoster };
  }
}
