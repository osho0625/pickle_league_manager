import type { ImportColumn } from '@/domain/match-table-import/import-issue';

/** 必須4列の見出しと、その順序（欠落を報告するときの順序）。 */
const REQUIRED_COLUMNS: readonly ImportColumn[] = ['ラウンド', 'コート', 'ペア1', 'ペア2'];

/** 必須4列それぞれのヘッダー行内の位置（0始まり）。 */
export interface ColumnIndex {
  readonly round: number;
  readonly court: number;
  readonly pair1: number;
  readonly pair2: number;
}

/** 列の決定結果。欠落があれば欠けた見出し（ラウンド・コート・ペア1・ペア2の順）を返す。 */
export type HeaderResolution =
  | { readonly ok: true; readonly index: ColumnIndex }
  | { readonly ok: false; readonly missing: readonly ImportColumn[] };

/** 空白（全角を含む）と BOM を取り除く。 */
const IGNORED_CHARACTERS = /[\s\uFEFF]/gu;

/** 見出しを NFKC で正規化し、空白を除く（`ペア１` → `ペア1`、`ラウンド ` → `ラウンド`）。 */
function normalizeHeader(cell: string): string {
  return cell.normalize('NFKC').replace(IGNORED_CHARACTERS, '');
}

/** ヘッダー行から必須4列（ラウンド・コート・ペア1・ペア2）の位置を決める（純粋。状態を持たない）。 */
export class ImportHeaderResolver {
  /**
   * 見出しを照合して4列の位置を決める。列の順序は問わない。同じ見出しが重複するときは最初の列を採用する。
   * @param headerRow ヘッダー行のセル（先頭行）
   * @returns 4列が揃えば位置、欠落があれば欠けた見出しの一覧
   */
  resolve(headerRow: readonly string[]): HeaderResolution {
    const normalized = headerRow.map(normalizeHeader);
    const positions = REQUIRED_COLUMNS.map((column) => normalized.indexOf(column));
    const missing = REQUIRED_COLUMNS.filter((_column, order) => positions[order] === -1);
    if (missing.length > 0) {
      return { ok: false, missing };
    }
    const [round = -1, court = -1, pair1 = -1, pair2 = -1] = positions;
    return { ok: true, index: { round, court, pair1, pair2 } };
  }
}
