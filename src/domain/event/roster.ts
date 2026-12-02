import type { Result } from '@/domain/common/result';
import type { ValidationIssue } from '@/domain/common/validation-issue';
import { DomainValidationError } from '@/domain/errors/domain-errors';
import { PlayerName } from '@/domain/names/player-name';

const MAX_PLAYERS_PER_TEAM = 50;

/** 名簿の1行（チーム・元の行番号・名前）。 */
interface RosterEntry {
  readonly team: 1 | 2;
  readonly line: number;
  readonly name: PlayerName;
}

/** 名簿全体（チームをまたいで）の重複と、1チーム50名の上限を検出する。 */
function findIssues(entries: readonly RosterEntry[]): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const seen = new Set<string>();
  const countOfTeam = { 1: 0, 2: 0 };
  for (const entry of entries) {
    const field = `team${entry.team}`;
    countOfTeam[entry.team] += 1;
    if (countOfTeam[entry.team] === MAX_PLAYERS_PER_TEAM + 1) {
      issues.push({ field, code: 'TOO_LONG', params: { max: MAX_PLAYERS_PER_TEAM, line: entry.line } });
    }
    if (seen.has(entry.name.key)) {
      issues.push({ field, code: 'DUPLICATE', params: { line: entry.line, name: entry.name.value } });
    }
    seen.add(entry.name.key);
  }
  return issues;
}

/** 名簿（2チーム分）。名前は名簿全体で一意、1チーム50名まで。 */
export class Roster {
  /** 空の名簿（未登録として扱う）。 */
  static readonly EMPTY = new Roster([], []);

  private constructor(
    readonly team1: readonly PlayerName[],
    readonly team2: readonly PlayerName[],
  ) {}

  /**
   * 1行1名のテキスト行から名簿を作る。空行は無視し、各行を PlayerName として検証する。
   * @param team1Lines チーム1の各行
   * @param team2Lines チーム2の各行
   * @returns 成功なら Roster、失敗なら全指摘（行番号は1始まりで `params.line` に入る）
   */
  static parse(team1Lines: readonly string[], team2Lines: readonly string[]): Result<Roster, ValidationIssue[]> {
    const issues: ValidationIssue[] = [];
    const entries: RosterEntry[] = [];
    const collect = (team: 1 | 2, lines: readonly string[]): void => {
      lines.forEach((text, lineIndex) => {
        if (text.trim() === '') {
          return;
        }
        const line = lineIndex + 1;
        const parsed = PlayerName.parse(text);
        if (parsed.ok) {
          entries.push({ team, line, name: parsed.value });
        } else {
          issues.push({ ...parsed.error, field: `team${team}`, params: { ...parsed.error.params, line } });
        }
      });
    };
    collect(1, team1Lines);
    collect(2, team2Lines);
    issues.push(...findIssues(entries));
    if (issues.length > 0) {
      return { ok: false, error: issues };
    }
    return { ok: true, value: Roster.fromEntries(entries) };
  }

  /**
   * 検証済みの名前の並びから生成する。
   * @throws {DomainValidationError} 名前の重複、または1チーム50名超のとき
   */
  static of(team1: readonly PlayerName[], team2: readonly PlayerName[]): Roster {
    const entries: RosterEntry[] = [
      ...team1.map((name, index): RosterEntry => ({ team: 1, line: index + 1, name })),
      ...team2.map((name, index): RosterEntry => ({ team: 2, line: index + 1, name })),
    ];
    const issues = findIssues(entries);
    if (issues.length > 0) {
      throw new DomainValidationError(issues);
    }
    return new Roster([...team1], [...team2]);
  }

  private static fromEntries(entries: readonly RosterEntry[]): Roster {
    return new Roster(
      entries.filter((entry) => entry.team === 1).map((entry) => entry.name),
      entries.filter((entry) => entry.team === 2).map((entry) => entry.name),
    );
  }

  /** 全員の名前（チーム1→チーム2の順）。 */
  allNames(): PlayerName[] {
    return [...this.team1, ...this.team2];
  }

  /** 名簿に含まれるか。 */
  contains(name: PlayerName): boolean {
    return this.teamOf(name) !== null;
  }

  /** 所属チーム。名簿に無ければ null。 */
  teamOf(name: PlayerName): 1 | 2 | null {
    if (this.team1.some((member) => member.equals(name))) {
      return 1;
    }
    return this.team2.some((member) => member.equals(name)) ? 2 : null;
  }

  /** 名簿が空か。 */
  isEmpty(): boolean {
    return this.size() === 0;
  }

  /** 名簿の人数。 */
  size(): number {
    return this.team1.length + this.team2.length;
  }
}
