/**
 * 取り消し可能な操作（Command）。`UndoRegistry` が直前の1件だけ保持する。
 * 実装: `RestoreRoundOperation`・`RestoreOpenSlotsOperation`・`RestoreMatchTableOperation`。
 */
export interface UndoableOperation {
  /** トースト表示用の操作名（例: 「ラウンド切替」）。 */
  readonly label: string;

  /** 取り消しを受け付ける時間（ミリ秒）。登録時刻からこの時間が過ぎると取り消せない。 */
  readonly ttlMs: number;

  /**
   * 操作を取り消す。失敗したときは例外で通知し、レジストリは操作を保持したままにする（期限内なら再試行できる）。
   * @throws {AdminOperationError} 取り消しのRPCが失敗したとき
   */
  undo(): Promise<void>;
}
