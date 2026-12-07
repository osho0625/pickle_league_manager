/** 拒否された変更（恒久的な拒否で先頭から外したもの）。 */
export interface RejectedChange {
  readonly changeId: string;
  readonly rpc: string;
  /** 利用者に示す理由の種別。 */
  readonly reason: 'Validation' | 'Conflict' | 'Unexpected';
}

/** 保存状態バーが示す同期の状態。 */
export type SyncState =
  | { readonly kind: 'Saved' }
  | { readonly kind: 'Sending' }
  | { readonly kind: 'Pending'; readonly count: number }
  | { readonly kind: 'Rejected'; readonly rejected: readonly RejectedChange[] }
  | { readonly kind: 'AwaitingLogin'; readonly count: number };
