import { DomainError } from '@/domain/errors/domain-errors';

/** データアクセス失敗の種別。インフラ固有の型をドメインへ持ち込まないために種別だけを定義する。 */
export type DataAccessErrorKind = 'Communication' | 'Timeout' | 'ServiceUnavailable' | 'Unexpected';

/** リポジトリ・通知ポートの失敗をアプリケーション層へ伝える共通型。 */
export class DataAccessError extends DomainError {
  readonly kind: DataAccessErrorKind;

  constructor(kind: DataAccessErrorKind, message: string, cause?: unknown) {
    super('DATA_ACCESS', message, cause === undefined ? undefined : { cause });
    this.kind = kind;
  }
}
