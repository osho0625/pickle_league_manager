import { DomainValidationError } from '@/domain/errors/domain-errors';

/** uuid の形式（8-4-4-4-12 の16進。バージョン・種別の桁は問わない）。 */
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** 練習の名簿の人の識別子（uuid 文字列。サーバーの行 ID と同じ。I-PS7）。 */
export class MemberId {
  private constructor(readonly value: string) {}

  /**
   * uuid 文字列から生成する。英字は小文字にそろえる。
   * @param text uuid（8-4-4-4-12 の16進）
   * @throws {DomainValidationError} uuid の形式でないとき
   */
  static of(text: string): MemberId {
    const normalized = typeof text === 'string' ? text.toLowerCase() : '';
    if (!UUID_PATTERN.test(normalized)) {
      throw new DomainValidationError([{ field: 'memberId', code: 'INVALID_FORMAT' }]);
    }
    return new MemberId(normalized);
  }

  /** 値が等しいか。 */
  equals(other: MemberId): boolean {
    return this.value === other.value;
  }

  /** 並べ替え用の比較（文字列の辞書順）。負なら a が前、0なら同じ、正なら a が後。 */
  static compare(a: MemberId, b: MemberId): number {
    if (a.value === b.value) {
      return 0;
    }
    return a.value < b.value ? -1 : 1;
  }
}