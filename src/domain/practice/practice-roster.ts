import { DomainValidationError } from '@/domain/errors/domain-errors';
import type { Gender } from '@/domain/practice/gender';
import type { MemberId } from '@/domain/practice/member-id';
import { Participation } from '@/domain/practice/participation';
import { fromIssue } from '@/domain/practice/practice-error';
import type { PracticeResult } from '@/domain/practice/practice-error';
import { PracticeMember } from '@/domain/practice/practice-member';
import { PracticeMemberName } from '@/domain/practice/practice-member-name';

/** 名簿への追加の結果（新しい名簿と、追加した人）。 */
export interface RosterAddition {
  readonly roster: PracticeRoster;
  readonly member: PracticeMember;
}

/** 練習の名簿（追加順）。更新は新しいインスタンスを返す。 */
export class PracticeRoster {
  /** 名簿の人数の上限。 */
  static readonly MAX_ACTIVE = 100;
  private constructor(
    readonly members: readonly PracticeMember[],
  ) {}

  /** 人のいない名簿。 */
  static empty(): PracticeRoster {
    return new PracticeRoster([]);
  }

  /**
   * 保存された記録から復元する。整合の検証（名前・件数）は呼び出し側が済ませている前提。
   * @param members 追加順の人
   * @throws {DomainValidationError} 人の ID が重複しているとき
   */
  static restore(members: readonly PracticeMember[]): PracticeRoster {
    const ids = members.map((member) => member.id.value);
    if (new Set(ids).size !== ids.length) {
      throw new DomainValidationError([{ field: 'memberId', code: 'DUPLICATE' }]);
    }
    return new PracticeRoster([...members]);
  }

  /** 名簿の人数。 */
  count(): number {
    return this.members.length;
  }
  /** ID で探す。 */
  find(id: MemberId): PracticeMember | undefined {
    return this.members.find((member) => member.id.equals(id));
  }

  /**
   * 人の名前を返す。
   * @throws {DomainValidationError} その ID の人がいないとき
   */
  nameOf(id: MemberId): string {
    const member = this.find(id);
    if (member === undefined) {
      throw new DomainValidationError([{ field: 'memberId', code: 'OUT_OF_RANGE' }]);
    }
    return member.name.value;
  }

  /**
   * 名前を直す。自分自身と同じ名前への変更は成功（変更なし）。他の人と同名なら拒否する（AC-075）。
   * @returns 新しい名簿。失敗は `MEMBER_NOT_FOUND`・`NAME_*`・`NAME_DUPLICATE`
   */
  rename(id: MemberId, name: string): PracticeResult<PracticeRoster> {
    const target = this.find(id);
    if (target === undefined) {
      return { ok: false, error: { code: 'MEMBER_NOT_FOUND' } };
    }
    const parsed = PracticeMemberName.parse(name);
    if (!parsed.ok) {
      return { ok: false, error: fromIssue(parsed.error, 'NAME') };
    }
    if (this.isNameTaken(parsed.value, id)) {
      return { ok: false, error: { code: 'NAME_DUPLICATE' } };
    }
    return { ok: true, value: this.replace(target.withName(parsed.value)) };
  }

  /**
   * 性別を直す（AC-075）。
   * @returns 新しい名簿。失敗は `MEMBER_NOT_FOUND`
   */
  changeGender(id: MemberId, gender: Gender): PracticeResult<PracticeRoster> {
    const target = this.find(id);
    if (target === undefined) {
      return { ok: false, error: { code: 'MEMBER_NOT_FOUND' } };
    }
    return { ok: true, value: this.replace(target.withGender(gender)) };
  }

  /** 参加している人（名簿の順）。 */
  participants(): readonly PracticeMember[] {
    return this.members.filter((member) => member.isParticipating());
  }

  /**
   * 人を ID を指定して追加する（追加時は不参加。同名は拒否。上限は100名）。
   * @param id 人の識別子（呼び出し側が `newId()` で作る）
   * @param name 名前（前後の空白は除く）
   * @param gender 性別
   * @returns 新しい名簿と追加した人。失敗は `NAME_*`・`NAME_DUPLICATE`・`ROSTER_FULL`・同じ ID があれば `NAME_DUPLICATE`
   */
  addWithId(id: MemberId, name: string, gender: Gender): PracticeResult<RosterAddition> {
    const parsed = PracticeMemberName.parse(name);
    if (!parsed.ok) {
      return { ok: false, error: fromIssue(parsed.error, 'NAME') };
    }
    if (this.isNameTaken(parsed.value, undefined) || this.find(id) !== undefined) {
      return { ok: false, error: { code: 'NAME_DUPLICATE' } };
    }
    if (this.count() >= PracticeRoster.MAX_ACTIVE) {
      return { ok: false, error: { code: 'ROSTER_FULL' } };
    }
    const member = PracticeMember.of(id, parsed.value, gender);
    return { ok: true, value: { roster: new PracticeRoster([...this.members, member]), member } };
  }

  /**
   * 人を行ごと削除する（記録は残さない。名簿の行がなくなる）。
   * @returns 新しい名簿。失敗は `MEMBER_NOT_FOUND`
   */
  removeRow(id: MemberId): PracticeResult<PracticeRoster> {
    if (this.find(id) === undefined) {
      return { ok: false, error: { code: 'MEMBER_NOT_FOUND' } };
    }
    return { ok: true, value: new PracticeRoster(this.members.filter((member) => !member.id.equals(id))) };
  }

  /**
   * 1人の参加状態を変える（冪等）。
   * @returns 新しい名簿。失敗は `MEMBER_NOT_FOUND`
   */
  setParticipation(id: MemberId, participating: boolean): PracticeResult<PracticeRoster> {
    const target = this.find(id);
    if (target === undefined) {
      return { ok: false, error: { code: 'MEMBER_NOT_FOUND' } };
    }
    return { ok: true, value: this.replace(target.withParticipation(Participation.fromBoolean(participating))) };
  }

  /** 名簿の全員の参加状態を一括で変える（状態が変わる人だけ変わる。AC-144）。 */
  setAllParticipation(participating: boolean): PracticeRoster {
    const next = Participation.fromBoolean(participating);
    return new PracticeRoster(
      this.members.map((member) => (member.participation !== next ? member.withParticipation(next) : member)),
    );
  }

  /** 名簿の人（`except` を除く）に同じ名前がいるか。 */
  private isNameTaken(name: PracticeMemberName, except: MemberId | undefined): boolean {
    return this.members.some(
      (member) => member.name.equals(name) && (except === undefined || !member.id.equals(except)),
    );
  }

  private replace(updated: PracticeMember): PracticeRoster {
    return new PracticeRoster(
      this.members.map((member) => (member.id.equals(updated.id) ? updated : member)),
    );
  }
}