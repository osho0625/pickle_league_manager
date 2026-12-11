import type { Unsubscribe } from '@/domain/ports/event-change-notifier';
import type { TeamChoiceReader } from '@/domain/ports/team-choice-reader';
import type { Team } from '@/domain/team/team';
import type { Logger } from '@/shared/logger';

/** チーム一覧の読み込み状態。 */
export type TeamChoiceStatus = 'Idle' | 'Loading' | 'Loaded' | 'Failed';

/** 画面が描くための、チーム一覧の状態。`Loaded` 以外では `choices` は空。 */
export interface TeamChoiceModel {
  readonly status: TeamChoiceStatus;
  readonly choices: readonly Team[];
}

/** 読み込み完了（`Loaded`・`Failed`）の通知を受ける関数。 */
export type TeamChoiceListener = () => void;

const EMPTY_CHOICES: readonly Team[] = [];

/**
 * ログイン画面が選ぶチームの一覧と読み込み状態を持つ。ログイン後の処理・PIN・トークンには関与しない。
 * 失敗は例外にせず `Failed` で表し、自動の再試行はしない（再読み込みの操作を待つ）。
 */
export class TeamChoiceService {
  private status: TeamChoiceStatus = 'Idle';
  private choices: readonly Team[] = EMPTY_CHOICES;
  private generation = 0;
  private inFlight: Promise<void> | null = null;
  private readonly listeners = new Set<TeamChoiceListener>();

  constructor(
    private readonly reader: TeamChoiceReader,
    private readonly logger: Logger,
  ) {}

  /** 現在の状態を返す。 */
  model(): TeamChoiceModel {
    return { status: this.status, choices: this.choices };
  }

  /**
   * 完了（`Loaded`・`Failed`）の通知を受ける。
   * @param listener 通知を受ける関数。例外は通知側で捕捉し、他の購読者を止めない
   * @returns 購読を解除する関数（二重に呼んでも無害）
   */
  subscribe(listener: TeamChoiceListener): Unsubscribe {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  /**
   * 再読み込みする。`Loading` 中は進行中の読み込みを共有する。開始時は通知しない。reject しない。
   * @returns 読み込みの完了（`Loaded` または `Failed` になったとき）に解決する Promise
   */
  load(): Promise<void> {
    if (this.status === 'Loading' && this.inFlight !== null) {
      return this.inFlight;
    }
    this.generation += 1;
    this.status = 'Loading';
    this.choices = EMPTY_CHOICES;
    const run = this.read(this.generation);
    this.inFlight = run;
    return run;
  }

  /** `Idle` のときだけ読み込みを開始する（それ以外は何もしない）。開始時は通知しない。 */
  ensureLoaded(): void {
    if (this.status !== 'Idle') {
      return;
    }
    // load は reject しないため、結果は待たず捨てる。
    void this.load();
  }

  /** `Idle` に戻し一覧を捨てる。進行中の読み込みの結果は捨てる。通知しない。 */
  invalidate(): void {
    this.generation += 1;
    this.status = 'Idle';
    this.choices = EMPTY_CHOICES;
    this.inFlight = null;
  }

  /**
   * そのチームIDが一覧にあるか。
   * @param teamId 確かめるチームID
   * @returns `Loaded` で一覧にあるときだけ true
   */
  contains(teamId: string): boolean {
    return this.status === 'Loaded' && this.choices.some((team) => team.id.value === teamId);
  }

  private async read(generation: number): Promise<void> {
    let result: readonly Team[] | null = null;
    try {
      result = await this.reader.list();
    } catch (cause) {
      // 応答の中身（チームID・表示名）はログに入れない。
      this.logger.warning(`チーム一覧の読み込みに失敗しました (${cause instanceof Error ? cause.name : typeof cause})`);
    }
    if (generation !== this.generation) {
      return;
    }
    this.inFlight = null;
    this.status = result === null ? 'Failed' : 'Loaded';
    this.choices = result ?? EMPTY_CHOICES;
    this.notify();
  }

  private notify(): void {
    for (const listener of [...this.listeners]) {
      try {
        listener();
      } catch {
        this.logger.warning('チーム一覧の通知先で例外が発生しました');
      }
    }
  }
}
