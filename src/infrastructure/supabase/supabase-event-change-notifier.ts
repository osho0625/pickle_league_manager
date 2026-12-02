import type { RealtimeChannel, RealtimePostgresChangesPayload, SupabaseClient } from '@supabase/supabase-js';
import { EventId } from '@/domain/names/event-id';
import type {
  ChangeSignal,
  ConnectionState,
  EventChangeListener,
  EventChangeNotifier,
  Unsubscribe,
} from '@/domain/ports/event-change-notifier';
import { createLogger } from '@/shared/logger';

const SCHEMA = 'public';
const EVENTS_TABLE = 'events';
const APP_STATE_TABLE = 'app_state';
/** `subscribe` のコールバックが受け取るステータスのうち、接続中を表す値。 */
const STATUS_SUBSCRIBED = 'SUBSCRIBED';
/** 切断（失敗・期限切れ・閉鎖）を表すステータス。 */
const DISCONNECTED_STATUSES: readonly string[] = ['CHANNEL_ERROR', 'TIMED_OUT', 'CLOSED'];

const logger = createLogger('infrastructure/supabase-event-change-notifier');

type Row = Readonly<Record<string, unknown>>;

/** 通知の `new` 行を取り出す。オブジェクトでなければ null。 */
function newRowOf(payload: RealtimePostgresChangesPayload<Record<string, unknown>>): Row | null {
  const row: unknown = payload.new;
  return typeof row === 'object' && row !== null ? (row as Row) : null;
}

/** `events` の変更通知を「イベント更新」の合図にする。`id`・`revision` だけを読む。読めなければ null。 */
function toEventUpdated(payload: RealtimePostgresChangesPayload<Record<string, unknown>>): ChangeSignal | null {
  const row = newRowOf(payload);
  const id = row?.['id'];
  const revision = row?.['revision'];
  if (typeof id !== 'string' || typeof revision !== 'number') {
    return null;
  }
  return { kind: 'EventUpdated', eventId: EventId.of(id), revision };
}

/** `app_state` の変更通知を「現在イベント変更」の合図にする。`current_event_id` だけを読む。読めなければ null。 */
function toCurrentEventChanged(payload: RealtimePostgresChangesPayload<Record<string, unknown>>): ChangeSignal | null {
  const row = newRowOf(payload);
  const id = row?.['current_event_id'];
  if (id === null) {
    return { kind: 'CurrentEventChanged', eventId: null };
  }
  return typeof id === 'string' ? { kind: 'CurrentEventChanged', eventId: EventId.of(id) } : null;
}

/**
 * `EventChangeNotifier` の Supabase Realtime 実装。`events`（INSERT・UPDATE）と `app_state`（UPDATE）を
 * 1つのチャンネルで購読する。DELETE は RLS が適用されないため購読しない。`matches`・`roster_members` は
 * 購読しない（revision 方式。1回の操作につき通知を1件に抑える）。
 * 再接続は supabase-js（realtime-js）の自動再接続に委ね、再接続後の `SUBSCRIBED` を `Connected` として通知する。
 */
export class SupabaseEventChangeNotifier implements EventChangeNotifier {
  private state: ConnectionState = 'Connecting';
  private stopCurrent: Unsubscribe | null = null;

  constructor(
    private readonly client: SupabaseClient,
    private readonly options: { readonly channelName: string },
  ) {}

  /**
   * 購読を開始する。すでに購読中なら、前の購読を解除してから開始する（購読は同時に1つだけ）。
   * 接続の失敗は例外にせず、`Disconnected` の通知で表す。
   * @param listener 変更の合図と接続状態の受け手。リスナーの例外はここで捕捉する
   * @returns 購読を解除する関数（二重に呼んでも無害）
   */
  start(listener: EventChangeListener): Unsubscribe {
    this.stopCurrent?.();
    let active = true;
    const notifyState = (state: ConnectionState): void => {
      if (!active) {
        return;
      }
      this.state = state;
      this.callListener(() => listener.onConnectionChange(state));
    };
    const notifySignal = (convert: () => ChangeSignal | null): void => {
      if (!active) {
        return;
      }
      this.callListener(() => {
        const signal = convert();
        if (signal === null) {
          logger.warning('通知の内容を読み取れなかったため、無視しました');
          return;
        }
        listener.onChange(signal);
      });
    };
    notifyState('Connecting');
    const channel = this.subscribe(notifySignal, notifyState);
    const stop: Unsubscribe = () => {
      if (!active) {
        return;
      }
      active = false;
      this.state = 'Disconnected';
      void this.client.removeChannel(channel).catch((cause: unknown) => logger.warning(`購読の解除に失敗しました: ${String(cause)}`));
    };
    this.stopCurrent = stop;
    return stop;
  }

  /** 直近に通知した接続状態を返す。開始前は `Connecting`。 */
  connectionState(): ConnectionState {
    return this.state;
  }

  /** チャンネルを作って購読を要求する。 */
  private subscribe(
    notifySignal: (convert: () => ChangeSignal | null) => void,
    notifyState: (state: ConnectionState) => void,
  ): RealtimeChannel {
    return this.client
      .channel(this.options.channelName)
      .on('postgres_changes', { event: 'INSERT', schema: SCHEMA, table: EVENTS_TABLE }, (payload) => notifySignal(() => toEventUpdated(payload)))
      .on('postgres_changes', { event: 'UPDATE', schema: SCHEMA, table: EVENTS_TABLE }, (payload) => notifySignal(() => toEventUpdated(payload)))
      .on('postgres_changes', { event: 'UPDATE', schema: SCHEMA, table: APP_STATE_TABLE }, (payload) =>
        notifySignal(() => toCurrentEventChanged(payload)),
      )
      .subscribe((status) => {
        if (status === STATUS_SUBSCRIBED) {
          notifyState('Connected');
        } else if (DISCONNECTED_STATUSES.includes(status)) {
          notifyState('Disconnected');
        }
      });
  }

  /** 合図の変換・リスナーの呼び出しで起きた例外を捕捉し、購読を止めない。 */
  private callListener(call: () => void): void {
    try {
      call();
    } catch (cause) {
      logger.error('変更通知の処理で例外が発生しました', cause);
    }
  }
}
