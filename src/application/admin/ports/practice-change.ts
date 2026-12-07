/** 練習の変更を送る RPC の種類（targetKey の畳み込み単位と対応）。 */
export type PracticeRpcName =
  | 'upsertMember'
  | 'importMembers'
  | 'deleteMember'
  | 'setParticipation'
  | 'setMatchups'
  | 'setMemberSettings'
  | 'setAllParticipation'
  | 'saveRound'
  | 'setResult'
  | 'clearResult';

/**
 * 運営の練習の1件の変更（未送信キューの要素）。操作と前後の状態から PracticeChangeFactory が作る。
 * `targetKey` は畳み込みの単位（`member:<id>`・`participation:<id>`・`participation:all`・`result:<matchId>`・`round:<date>:<no>`・`matchups`）。
 */
export interface PracticeChange {
  readonly id: string;
  readonly rpc: PracticeRpcName;
  /** RPC へ渡す引数（トークンを含まない。JSON にできる値だけ）。 */
  readonly args: Readonly<Record<string, unknown>>;
  readonly targetKey: string;
  /** 積んだ時刻（ISO 8601）。 */
  readonly queuedAt: string;
}
