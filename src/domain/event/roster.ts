import type { ValidationIssue } from '@/domain/common/validation-issue';
import type { AbsentEntry } from '@/domain/event/absent-entry';
import { DomainValidationError } from '@/domain/errors/domain-errors';
import type { PlayerName } from '@/domain/names/player-name';
import type { RoundNumber } from '@/domain/schedule/round-number';

const MAX_MEMBERS = 100;

/** 名前の重複（正規化後の値の一致）を、後から現れたものについて検出する。 */
function findDuplicateIssues(field: 'members' | 'absent', names: readonly PlayerName[]): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const seen = new Set<string>();
  for (const name of names) {
    if (seen.has(name.key)) {
      issues.push({ field, code: 'DUPLICATE', params: { name: name.value } });
    }
    seen.add(name.key);
  }
  return issues;
}

/** 名簿の不変条件（一意・100名以内・欠席者は名簿の一員で重複なし）の違反を集める。 */
function findIssues(members: readonly PlayerName[], absent: readonly AbsentEntry[]): ValidationIssue[] {
  const issues = findDuplicateIssues('members', members);
  if (members.length > MAX_MEMBERS) {
    issues.push({ field: 'members', code: 'TOO_LONG', params: { max: MAX_MEMBERS } });
  }
  issues.push(...findDuplicateIssues('absent', absent.map((entry) => entry.name)));
  for (const entry of absent) {
    if (!members.some((member) => member.equals(entry.name))) {
      issues.push({ field: 'absent', code: 'INVALID_FORMAT', params: { name: entry.name.value } });
    }
  }
  return issues;
}

/** 名簿（チームの区別がない1つの一覧）と、欠席者（名前と開始ラウンド）。名前は一意、全体で100名まで。 */
export class Roster {
  /** 名簿の人数の上限。 */
  static readonly MAX_MEMBERS = MAX_MEMBERS;

  /** 空の名簿（未登録として扱う）。 */
  static readonly EMPTY = new Roster([], []);

  private constructor(
    /** 名簿の全員（保存順。欠席者を含む）。 */
    readonly members: readonly PlayerName[],
    /** 欠席者（名簿の順に整列）。 */
    readonly absent: readonly AbsentEntry[],
  ) {}

  /**
   * 検証済みの名前の並びから生成する。欠席者は名簿の順に整列して保持する。
   * @param members 名簿の全員（保存順）
   * @param absent 欠席者（省略時は欠席者なし）
   * @throws {DomainValidationError} 名前の重複、101名以上、欠席者が名簿に無い・重複のとき
   */
  static of(members: readonly PlayerName[], absent: readonly AbsentEntry[] = []): Roster {
    const issues = findIssues(members, absent);
    if (issues.length > 0) {
      throw new DomainValidationError(issues);
    }
    const order = (entry: AbsentEntry): number => members.findIndex((member) => member.equals(entry.name));
    return new Roster([...members], [...absent].sort((a, b) => order(a) - order(b)));
  }

  /**
   * 保存済みの旧形（チーム別）を、チーム1の後ろにチーム2をつなげた1つの一覧にして生成する。チームの区別は捨てる。
   * @throws {DomainValidationError} `Roster.of` と同じ条件
   */
  static fromStoredTeams(team1: readonly PlayerName[], team2: readonly PlayerName[], absent: readonly AbsentEntry[] = []): Roster {
    return Roster.of([...team1, ...team2], absent);
  }

  /** 全員の名前（保存順。欠席者を含む）。 */
  allNames(): PlayerName[] {
    return [...this.members];
  }

  /** 名簿に含まれるか。 */
  contains(name: PlayerName): boolean {
    return this.members.some((member) => member.equals(name));
  }

  /** 名簿が空か。 */
  isEmpty(): boolean {
    return this.size() === 0;
  }

  /** 名簿の人数（欠席者を含む）。 */
  size(): number {
    return this.members.length;
  }

  /** 指定のラウンドで欠席していない人（名簿順）。休憩者・割当候補の元になる。 */
  activeAt(round: RoundNumber): PlayerName[] {
    return this.members.filter((name) => !this.isAbsentAt(name, round));
  }

  /** 指定のラウンドで欠席か。名簿に無い名前は偽。 */
  isAbsentAt(name: PlayerName, round: RoundNumber): boolean {
    return this.absent.some((entry) => entry.name.equals(name) && entry.isAbsentAt(round));
  }

  /** 欠席の開始ラウンド。欠席でなければ null。 */
  absentFromRoundOf(name: PlayerName): RoundNumber | null {
    return this.absent.find((entry) => entry.name.equals(name))?.fromRound ?? null;
  }
}
