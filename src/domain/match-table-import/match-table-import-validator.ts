import { normalizeText } from '@/domain/common/text-rules';
import type { Roster } from '@/domain/event/roster';
import type { ImportColumn, ImportIssue } from '@/domain/match-table-import/import-issue';
import { MatchTableImportReport } from '@/domain/match-table-import/match-table-import-report';
import type { ImportSummary } from '@/domain/match-table-import/match-table-import-report';
import type { RawMatchRow } from '@/domain/match-table-import/raw-match-row';
import { Match } from '@/domain/match-table/match';
import { MatchTable } from '@/domain/match-table/match-table';
import { Pair } from '@/domain/match-table/pair';
import { Slot } from '@/domain/match-table/slot';
import type { EventId } from '@/domain/names/event-id';
import { PlayerName } from '@/domain/names/player-name';
import { CourtId } from '@/domain/schedule/court-id';
import type { EventSettings } from '@/domain/schedule/event-settings';
import { RoundNumber } from '@/domain/schedule/round-number';

/** ペアセルの区切り文字（NFKC後）。 */
const PAIR_SEPARATOR_PATTERN = /[・/,、]/u;
const ROUND_TEXT_PATTERN = /^\d+$/;

/** 1行を解析した結果。検証に失敗した欄は null。 */
interface ParsedRow {
  readonly rowNumber: number;
  readonly round: RoundNumber | null;
  readonly court: CourtId | null;
  readonly pair1: Pair | null;
  readonly pair2: Pair | null;
}

/** ペアセルの解析結果。 */
type PairCellResult =
  | { readonly ok: true; readonly pair: Pair }
  | { readonly ok: false; readonly code: 'PAIR_NOT_TWO_NAMES' | 'NAME_INVALID'; readonly reason?: string };

/** ペアセルの1トークンを枠にする（`OPEN` ならOPEN枠、そうでなければ名前の検証）。 */
function parseToken(token: string): { ok: true; slot: Slot } | { ok: false; reason: string } {
  if (PlayerName.isOpenToken(token)) {
    return { ok: true, slot: Slot.open() };
  }
  const parsed = PlayerName.parse(token);
  return parsed.ok ? { ok: true, slot: Slot.named(parsed.value) } : { ok: false, reason: parsed.error.code };
}

/** ペアセルを区切って2枠にする（`OPEN` 単独は2枠ともOPEN）。 */
function parsePairCell(raw: string): PairCellResult {
  const tokens = normalizeText(raw)
    .split(PAIR_SEPARATOR_PATTERN)
    .map((token) => token.trim())
    .filter((token) => token !== '');
  const [firstToken, secondToken, ...rest] = tokens;
  if (firstToken === undefined || rest.length > 0) {
    return { ok: false, code: 'PAIR_NOT_TWO_NAMES' };
  }
  if (secondToken === undefined) {
    return PlayerName.isOpenToken(firstToken)
      ? { ok: true, pair: Pair.of(Slot.open(), Slot.open()) }
      : { ok: false, code: 'PAIR_NOT_TWO_NAMES' };
  }
  const first = parseToken(firstToken);
  const second = parseToken(secondToken);
  if (!first.ok) {
    return { ok: false, code: 'NAME_INVALID', reason: first.reason };
  }
  if (!second.ok) {
    return { ok: false, code: 'NAME_INVALID', reason: second.reason };
  }
  return { ok: true, pair: Pair.of(first.slot, second.slot) };
}
/** 名前のあるペアの全名前（出現順）と、その列名。 */
function namesOfRow(row: ParsedRow): { name: PlayerName; column: ImportColumn }[] {
  const entries: { name: PlayerName; column: ImportColumn }[] = [];
  const columns: [Pair | null, ImportColumn][] = [
    [row.pair1, 'ペア1'],
    [row.pair2, 'ペア2'],
  ];
  for (const [pair, column] of columns) {
    for (const name of pair?.names() ?? []) {
      entries.push({ name, column });
    }
  }
  return entries;
}

/** 指摘を1件追加する。 */
function addIssue(
  issues: ImportIssue[],
  rowNumber: number | null,
  column: ImportColumn | null,
  code: ImportIssue['code'],
  params?: Readonly<Record<string, string | number>>,
): void {
  issues.push(params === undefined ? { rowNumber, column, code } : { rowNumber, column, code, params });
}

/** ラウンド欄を解析する。 */
function parseRound(row: RawMatchRow, errors: ImportIssue[]): RoundNumber | null {
  const text = normalizeText(row.round);
  const value = ROUND_TEXT_PATTERN.test(text) ? Number(text) : 0;
  if (value < 1) {
    addIssue(errors, row.rowNumber, 'ラウンド', 'ROUND_INVALID');
    return null;
  }
  if (value > RoundNumber.MAX) {
    addIssue(errors, row.rowNumber, 'ラウンド', 'ROUND_TOO_LARGE');
    return null;
  }
  return RoundNumber.of(value);
}

/** コート欄を解析する（設定のコート数を超える場合はエラー）。 */
function parseCourt(row: RawMatchRow, settings: EventSettings, errors: ImportIssue[]): CourtId | null {
  const parsed = CourtId.parse(row.court);
  if (!parsed.ok) {
    addIssue(errors, row.rowNumber, 'コート', 'COURT_INVALID');
    return null;
  }
  if (!parsed.value.isWithin(settings.courtCount)) {
    addIssue(errors, row.rowNumber, 'コート', 'COURT_OVER_LIMIT', { courtCount: settings.courtCount });
    return null;
  }
  return parsed.value;
}

/** ペアセルを解析する。 */
function parsePair(row: RawMatchRow, raw: string, column: ImportColumn, errors: ImportIssue[]): Pair | null {
  const result = parsePairCell(raw);
  if (result.ok) {
    return result.pair;
  }
  const params = result.reason === undefined ? undefined : { reason: result.reason };
  addIssue(errors, row.rowNumber, column, result.code, params);
  return null;
}

/** 1行を解析し、見つかったエラーを errors に追加する。 */
function parseRow(row: RawMatchRow, settings: EventSettings, errors: ImportIssue[]): ParsedRow {
  return {
    rowNumber: row.rowNumber,
    round: parseRound(row, errors),
    court: parseCourt(row, settings, errors),
    pair1: parsePair(row, row.pair1, 'ペア1', errors),
    pair2: parsePair(row, row.pair2, 'ペア2', errors),
  };
}

/** 同一ラウンド・同一コートの重複行と、試合が無いラウンド（欠番）をエラーにする。 */
function checkRoundsAndCourts(parsed: readonly ParsedRow[], errors: ImportIssue[]): void {
  const seen = new Set<string>();
  for (const row of parsed) {
    if (row.round === null || row.court === null) {
      continue;
    }
    const key = `${row.round.value}-${row.court.letter}`;
    if (seen.has(key)) {
      addIssue(errors, row.rowNumber, 'コート', 'COURT_DUPLICATE');
    }
    seen.add(key);
  }
  const rounds = parsed.flatMap((row) => (row.round === null ? [] : [row.round.value]));
  for (let round = 1; round <= Math.max(0, ...rounds); round += 1) {
    if (!rounds.includes(round)) {
      addIssue(errors, null, 'ラウンド', 'ROUND_MISSING', { round });
    }
  }
}

/** 名簿との照合と、同一ラウンドの同名重複を警告にする。 */
function collectWarnings(parsed: readonly ParsedRow[], roster: Roster): ImportIssue[] {
  const warnings: ImportIssue[] = [];
  if (roster.isEmpty()) {
    addIssue(warnings, null, null, 'ROSTER_EMPTY_SKIPPED');
  } else {
    const reported = new Set<string>();
    for (const row of parsed) {
      for (const { name, column } of namesOfRow(row)) {
        if (!roster.contains(name) && !reported.has(name.key)) {
          reported.add(name.key);
          addIssue(warnings, row.rowNumber, column, 'NAME_NOT_IN_ROSTER', { name: name.value });
        }
      }
    }
  }
  const counts = new Map<string, number>();
  for (const row of parsed) {
    if (row.round === null) {
      continue;
    }
    for (const { name, column } of namesOfRow(row)) {
      const key = `${row.round.value}\u0000${name.key}`;
      const count = (counts.get(key) ?? 0) + 1;
      counts.set(key, count);
      if (count === 2) {
        addIssue(warnings, row.rowNumber, column, 'NAME_DUPLICATE_IN_ROUND', { round: row.round.value, name: name.value });
      }
    }
  }
  return warnings;
}

/** ラウンド・コート・2ペアすべてが解析できた行。 */
type CompleteRow = ParsedRow & {
  readonly round: RoundNumber;
  readonly court: CourtId;
  readonly pair1: Pair;
  readonly pair2: Pair;
};

function isComplete(row: ParsedRow): row is CompleteRow {
  return row.round !== null && row.court !== null && row.pair1 !== null && row.pair2 !== null;
}

/** 解析できた行からサマリを作る。 */
function summarize(rowCount: number, parsed: readonly ParsedRow[]): ImportSummary {
  const rounds = parsed.flatMap((row) => (row.round === null ? [] : [row.round.value]));
  const courts = new Set(parsed.flatMap((row) => (row.court === null ? [] : [row.court.letter])));
  return { rowCount, roundCount: Math.max(0, ...rounds), usedCourtCount: courts.size };
}

/** 取込ファイルの行を検証して試合表を生成するドメインサービス（状態を持たない）。 */
export class MatchTableImportValidator {
  /**
   * 取込行を検証し、検出した全指摘を1回で返す（最初の1件で止めない）。不正データは例外ではなくレポートで返す。
   * @param eventId 取込先イベント
   * @param rows パーサーが出力した未検証の行
   * @param settings イベントの試合設定（コート数の上限判定）
   * @param roster 名簿（空なら名前の照合を行わない）
   * @returns エラー・警告・サマリと、エラーが無いときのみ試合表
   */
  validate(eventId: EventId, rows: readonly RawMatchRow[], settings: EventSettings, roster: Roster): MatchTableImportReport {
    if (rows.length === 0) {
      return MatchTableImportReport.of({
        errors: [{ rowNumber: null, column: null, code: 'EMPTY_FILE' }],
        warnings: [],
        summary: { rowCount: 0, roundCount: 0, usedCourtCount: 0 },
        matchTable: null,
      });
    }
    const errors: ImportIssue[] = [];
    const parsed = rows.map((row) => parseRow(row, settings, errors));
    checkRoundsAndCourts(parsed, errors);
    const warnings = collectWarnings(parsed, roster);
    const matchTable =
      errors.length === 0
        ? MatchTable.create(
            eventId,
            parsed.filter(isComplete).map((row) => Match.of(row.round, row.court, row.pair1, row.pair2)),
          )
        : null;
    return MatchTableImportReport.of({ errors, warnings, summary: summarize(rows.length, parsed), matchTable });
  }
}
