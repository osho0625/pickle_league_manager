import { DomainValidationError } from '@/domain/errors/domain-errors';
import type { Gender } from '@/domain/practice/gender';
import { legacyMemberId } from '@/domain/practice/legacy-member-id';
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

/** 練習会の名簿。削除した人も記録として残す（`active=false`）。更新は新しいインスタンスを返す。 */
export class PracticeRoster {
  /** 名簿に残っている人（`active`）の上限。 */
  static readonly MAX_ACTIVE = 100;
  /** 削除済みを含む記録の上限（無制限の増加を防ぐ）。 */
  static readonly MAX_TOTAL = 300;

  private constructor(
    readonly members: readonly PracticeMember[],
    readonly nextId: number,
  ) {}

  /** 人のいない名簿。最初の ID は 1。 */
  static empty(): PracticeRoster {
    return new PracticeRoster([], 1);
  }

  /**
   * 保存された記録から復元する。整合の検証（名前・件数）は呼び出し側が済ませている前提。
   * @param members 追加順の人（削除済みを含む）
   * @param nextId 次に割り当てる ID
   * @throws {DomainValidationError} 人の ID が重複しているとき
   */
  static restore(members: readonly PracticeMember[], nextId: number): PracticeRoster {
    const ids = members.map((member) => member.id.value);
    if (new Set(ids).size !== ids.length) {
      throw new DomainValidationError([{ field: 'memberId', code: 'DUPLICATE' }]);
    }
    return new PracticeRoster([...members], nextId);
  }

  /** 名簿に残っている人（追加順）。 */
  active(): readonly PracticeMember[] {
    return this.members.filter((member) => member.active);
  }

  /** 名簿に残っている人の数。 */
  activeCount(): number {
    return this.active().length;
  }

  /** ID で探す（削除済みも返す）。 */
  find(id: MemberId): PracticeMember | undefined {
    return this.members.find((member) => member.id.equals(id));
  }

  /**
   * 人の名前を返す。削除済みの人の名前も返す。
   * @throws {DomainValidationError} その ID の人が記録にないとき
   */
  nameOf(id: MemberId): string {
    const member = this.find(id);
    if (member === undefined) {
      throw new DomainValidationError([{ field: 'memberId', code: 'OUT_OF_RANGE' }]);
    }
    return member.name.value;
  }

  /**
   * 人を追加する。名簿に残っている人との同名は拒否する（AC-072）。上限は100名・記録300件（AC-074）。
   * @param name 名前（前後の空白は除く）
   * @param gender 性別
   * @returns 新しい名簿と追加した人。失敗は `NAME_*`・`NAME_DUPLICATE`・`ROSTER_FULL`
   */
  add(name: string, gender: Gender): PracticeResult<RosterAddition> {
    const parsed = PracticeMemberName.parse(name);
    if (!parsed.ok) {
      return { ok: false, error: fromIssue(parsed.error, 'NAME') };
    }
    if (this.isNameTaken(parsed.value, undefined)) {
      return { ok: false, error: { code: 'NAME_DUPLICATE' } };
    }
    if (this.activeCount() >= PracticeRoster.MAX_ACTIVE || this.members.length >= PracticeRoster.MAX_TOTAL) {
      return { ok: false, error: { code: 'ROSTER_FULL' } };
    }
    const member = PracticeMember.of(legacyMemberId(this.nextId), parsed.value, gender);
    return { ok: true, value: { roster: new PracticeRoster([...this.members, member], this.nextId + 1), member } };
  }

  /**
   * 名前を直す。自分自身と同じ名前への変更は成功（変更なし）。他の人と同名なら拒否する（AC-075）。
   * @returns 新しい名簿。失敗は `MEMBER_NOT_FOUND`・`NAME_*`・`NAME_DUPLICATE`
   */
  rename(id: MemberId, name: string): PracticeResult<PracticeRoster> {
    const target = this.findActive(id);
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
    const target = this.findActive(id);
    if (target === undefined) {
      return { ok: false, error: { code: 'MEMBER_NOT_FOUND' } };
    }
    return { ok: true, value: this.replace(target.withGender(gender)) };
  }

  /**
   * 名簿から外す。記録は残し `active=false` にする（AC-076）。
   * @returns 新しい名簿。失敗は `MEMBER_NOT_FOUND`（すでに削除済みを含む）
   */
  remove(id: MemberId): PracticeResult<PracticeRoster> {
    const target = this.findActive(id);
    if (target === undefined) {
      return { ok: false, error: { code: 'MEMBER_NOT_FOUND' } };
    }
    return { ok: true, value: this.replace(target.withActive(false)) };
  }

  /** 参加している人（名簿の順）。 */
  participants(): readonly PracticeMember[] {
    return this.active().filter((member) => member.isParticipating());
  }

  /**
   * 人を ID を指定して追加する（追加時は不参加。名簿に残っている人との同名は拒否。上限は100名）。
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
    if (this.activeCount() >= PracticeRoster.MAX_ACTIVE) {
      return { ok: false, error: { code: 'ROSTER_FULL' } };
    }
    const member = PracticeMember.of(id, parsed.value, gender);
    return { ok: true, value: { roster: new PracticeRoster([...this.members, member], this.nextId), member } };
  }

  /**
   * 人を行ごと削除する（記録は残さない。名簿の行がなくなる）。
   * @returns 新しい名簿。失敗は `MEMBER_NOT_FOUND`
   */
  removeRow(id: MemberId): PracticeResult<PracticeRoster> {
    if (this.findActive(id) === undefined) {
      return { ok: false, error: { code: 'MEMBER_NOT_FOUND' } };
    }
    return { ok: true, value: new PracticeRoster(this.members.filter((member) => !member.id.equals(id)), this.nextId) };
  }

  /**
   * 1人の参加状態を変える（冪等）。
   * @returns 新しい名簿。失敗は `MEMBER_NOT_FOUND`
   */
  setParticipation(id: MemberId, participating: boolean): PracticeResult<PracticeRoster> {
    const target = this.findActive(id);
    if (target === undefined) {
      return { ok: false, error: { code: 'MEMBER_NOT_FOUND' } };
    }
    return { ok: true, value: this.replace(target.withParticipation(Participation.fromBoolean(participating))) };
  }

  /** 名簿の全員の参加状態を一括で変える（状態が変わる人だけ変わる。AC-144）。 */
  setAllParticipation(participating: boolean): PracticeRoster {
    const next = Participation.fromBoolean(participating);
    return new PracticeRoster(
      this.members.map((member) => (member.active && member.participation !== next ? member.withParticipation(next) : member)),
      this.nextId,
    );
  }

  private findActive(id: MemberId): PracticeMember | undefined {
    const member = this.find(id);
    return member?.active === true ? member : undefined;
  }

  /** 名簿に残っている人（`except` を除く）に同じ名前がいるか。 */
  private isNameTaken(name: PracticeMemberName, except: MemberId | undefined): boolean {
    return this.members.some(
      (member) => member.active && member.name.equals(name) && (except === undefined || !member.id.equals(except)),
    );
  }

  private replace(updated: PracticeMember): PracticeRoster {
    return new PracticeRoster(
      this.members.map((member) => (member.id.equals(updated.id) ? updated : member)),
      this.nextId,
    );
  }
}