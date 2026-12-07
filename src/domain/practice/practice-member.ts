import type { Gender } from '@/domain/practice/gender';
import type { MemberId } from '@/domain/practice/member-id';
import type { PracticeMemberName } from '@/domain/practice/practice-member-name';

/** 練習会の名簿の人。更新は新しいインスタンスを返す（不変）。`active=false` は名簿から削除済み。 */
export class PracticeMember {
  private constructor(
    readonly id: MemberId,
    readonly name: PracticeMemberName,
    readonly gender: Gender,
    readonly active: boolean,
  ) {}

  /**
   * 名簿に残っている人として生成する（`active=true`）。
   * @param id 人の識別子
   * @param name 名前
   * @param gender 性別
   */
  static of(id: MemberId, name: PracticeMemberName, gender: Gender): PracticeMember {
    return new PracticeMember(id, name, gender, true);
  }

  /** 名前を変えた新しい人を返す。 */
  withName(name: PracticeMemberName): PracticeMember {
    return new PracticeMember(this.id, name, this.gender, this.active);
  }

  /** 性別を変えた新しい人を返す。 */
  withGender(gender: Gender): PracticeMember {
    return new PracticeMember(this.id, this.name, gender, this.active);
  }

  /** 名簿に残っているかを変えた新しい人を返す（削除は `false`。AC-076）。 */
  withActive(active: boolean): PracticeMember {
    return new PracticeMember(this.id, this.name, this.gender, active);
  }
}