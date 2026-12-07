import type { Gender } from '@/domain/practice/gender';
import { Participation } from '@/domain/practice/participation';
import type { MemberId } from '@/domain/practice/member-id';
import type { PracticeMemberName } from '@/domain/practice/practice-member-name';

/**
 * 練習の名簿の人。更新は新しいインスタンスを返す（不変）。`participation` は参加状態（既定は不参加）。
 * `active=false` は旧練習会（T-138 で削除）の名簿から削除済みの印。
 */
export class PracticeMember {
  private constructor(
    readonly id: MemberId,
    readonly name: PracticeMemberName,
    readonly gender: Gender,
    readonly active: boolean,
    readonly participation: Participation = Participation.default(),
  ) {}

  /**
   * 名簿に残っている人として生成する（`active=true`）。
   * @param id 人の識別子
   * @param name 名前
   * @param gender 性別
   * @param participation 参加状態（省略時は不参加）
   */
  static of(id: MemberId, name: PracticeMemberName, gender: Gender, participation: Participation = Participation.default()): PracticeMember {
    return new PracticeMember(id, name, gender, true, participation);
  }

  /** 名前を変えた新しい人を返す。 */
  withName(name: PracticeMemberName): PracticeMember {
    return new PracticeMember(this.id, name, this.gender, this.active, this.participation);
  }

  /** 性別を変えた新しい人を返す。 */
  withGender(gender: Gender): PracticeMember {
    return new PracticeMember(this.id, this.name, gender, this.active, this.participation);
  }

  /** 名簿に残っているかを変えた新しい人を返す（削除は `false`。AC-076）。 */
  withActive(active: boolean): PracticeMember {
    return new PracticeMember(this.id, this.name, this.gender, active, this.participation);
  }

  /** 参加状態を変えた新しい人を返す。 */
  withParticipation(participation: Participation): PracticeMember {
    return new PracticeMember(this.id, this.name, this.gender, this.active, participation);
  }

  /** 参加しているか。 */
  isParticipating(): boolean {
    return Participation.isParticipating(this.participation);
  }
}