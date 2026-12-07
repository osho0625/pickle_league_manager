import type { EventId } from '@/domain/names/event-id';
import type { TeamId } from '@/domain/team/team-id';

/** 変更通知の購読を解除する関数。二重に呼んでも無害。 */
export type Unsubscribe = () => void;

/** 変更通知の接続状態。 */
export type ConnectionState = 'Connecting' | 'Connected' | 'Disconnected';

/**
 * 変更の合図。再取得の契機にのみ使い、データ本体は必ずリポジトリから再取得する
 * （通知メッセージの内容を表示に使わない。revision 方式）。
 */
export type ChangeSignal =
  | { readonly kind: 'EventUpdated'; readonly eventId: EventId; readonly revision: number }
  | { readonly kind: 'CurrentEventChanged'; readonly eventId: EventId | null }
  | { readonly kind: 'ModeChanged' }
  | { readonly kind: 'PracticeChanged'; readonly practiceRevision: number };

/** 変更通知の受け手。リスナーの例外は通知側が捕捉し、他のリスナー・購読を止めない。 */
export interface EventChangeListener {
  onChange(signal: ChangeSignal): void;
  onConnectionChange(state: ConnectionState): void;
}

/** 変更通知・接続状態の契約。実装はインフラ層が持つ。 */
export interface EventChangeNotifier {
  /**
   * 指定チームの購読を開始する。切断時の再接続は実装が自動で行い、再接続後に `Connected` を通知する。
   * @param team 購読するチーム（形式検証済みの TeamId）
   * @returns 購読を解除する関数
   */
  start(team: TeamId, listener: EventChangeListener): Unsubscribe;

  /** 現在の接続状態を返す。 */
  connectionState(): ConnectionState;
}
