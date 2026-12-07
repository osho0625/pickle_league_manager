import type {
  PracticeUploadFailure,
  PracticeUploadGateway,
  PracticeUploadResult,
} from '@/application/admin/ports/practice-upload-gateway';
import type { PracticeSession } from '@/domain/practice/practice-session';
import type { PracticeSessionId } from '@/domain/practice/practice-session-id';

/** 記録した呼び出し1件。 */
export type RecordedCall =
  | { readonly kind: 'upload'; readonly pin: string; readonly session: PracticeSession }
  | { readonly kind: 'remove'; readonly pin: string; readonly id: PracticeSessionId };

/**
 * `PracticeUploadGateway` の試験用の実クラス。呼ばれた引数を記録し、固定の応答（成功）か、注入した失敗を返す。
 * ネットワークは使わない。本物のサーバーとの確認は統合試験で行う。
 */
export class RecordingPracticeUploadGateway implements PracticeUploadGateway {
  /** 呼ばれた順の記録。 */
  readonly calls: RecordedCall[] = [];
  private readonly failures: PracticeUploadFailure[] = [];
  private created = true;
  private deleted = true;

  /** 注入した失敗があれば先頭から1件使い、なければ固定の成功を返す。 */
  upload(pin: string, session: PracticeSession): Promise<PracticeUploadResult<{ readonly created: boolean }>> {
    this.calls.push({ kind: 'upload', pin, session });
    return Promise.resolve(this.failures.shift() ?? { ok: true, value: { created: this.created } });
  }

  /** `upload` と同じ。成功の固定値は `deleted`。 */
  remove(pin: string, id: PracticeSessionId): Promise<PracticeUploadResult<{ readonly deleted: boolean }>> {
    this.calls.push({ kind: 'remove', pin, id });
    return Promise.resolve(this.failures.shift() ?? { ok: true, value: { deleted: this.deleted } });
  }

  /** 次の呼び出し（`upload`・`remove` のどちらでも）を、指定の失敗にする。複数回呼ぶと順に使う。 */
  failNext(failure: Omit<PracticeUploadFailure, 'ok'>): void {
    this.failures.push({ ok: false, ...failure });
  }

  /** 成功時の固定の応答を変える。 */
  respondWith(values: { readonly created?: boolean; readonly deleted?: boolean }): void {
    this.created = values.created ?? this.created;
    this.deleted = values.deleted ?? this.deleted;
  }
}
