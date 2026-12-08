import { AdminOperationError } from '@/application/admin/admin-operation-error';
import type { AuthorizedCommandExecutor } from '@/application/admin/authorized-command-executor';
import type { AdminCommandGateway } from '@/application/admin/ports/admin-command-gateway';
import type { TeamReader } from '@/domain/ports/team-reader';
import type { DisplayMode } from '@/domain/team/display-mode';
import type { TeamId } from '@/domain/team/team-id';
import type { Logger } from '@/shared/logger';

/** 選べる表示モード（未選択には戻せない）。 */
export type SelectableMode = 'practice' | 'match';

/** `select` の結果。失敗時は画面が `role="alert"` で出す `AdminOperationError` を持つ。 */
export type ModeOutcome =
  | { readonly ok: true; readonly mode: SelectableMode }
  | { readonly ok: false; readonly error: AdminOperationError };

/** `restoreFromServer` の結果。 */
export type RestoreResult =
  | 'Restored' // サーバーのモード（練習・交流戦）で置き換えた
  | 'ConfirmedUnselected' // サーバーが「未選択」と確認できた（初回の自動選択の条件）
  | 'Unchanged' // 取得中にログアウト・再ログイン・自分での選択があったため置き換えなかった／チームが見つからない
  | 'Failed'; // 取得に失敗した（自動選択しない）

/**
 * 運営が表示モード（練習・交流戦）を選ぶ（AC-031・AC-032・AC-123・AC-125）。
 * 現在のモードは選んだ瞬間に切り替え、トークン付きの `admin_set_mode` による保存は後から行う（失敗しても戻さず、`flush` で再保存）。トークン無効は実行器がセッションへ反映する。
 */
export class ModeService {
  private mode: DisplayMode = 'unselected';
  private name = '';
  /** `restore` のたびに進める世代。取得中にログアウト・再ログインが起きたかの判定に使う。 */
  private generation = 0;
  /** 保存が必要な最新の選択（保存できたら null）。`restore`・`reset` で捨てる。 */
  private desired: SelectableMode | null = null;
  /** 実行中の保存。`restore`・`reset` で切り離す。 */
  private inflight: Promise<ModeOutcome> | null = null;
  /** 再読み込み時のモード取得に失敗し、まだモードが決まっていないか。 */
  private failedToLoad = false;

  constructor(
    private readonly gateway: AdminCommandGateway,
    private readonly executor: AuthorizedCommandExecutor,
    private readonly logger: Logger,
  ) {}

  /** 現在のモード（ログイン結果・再読み込み時の取得結果で `restore` するまでは `unselected`）。 */
  current(): DisplayMode {
    return this.mode;
  }

  /**
   * サーバーが返したモードで現在のモードを置き換える（ログイン直後・再読み込み時）。保存待ちの選択・取得失敗の印を捨て、世代を進める。
   * @param mode サーバーのモード
   * @param displayName ログイン結果のチーム表示名。省略時は空にする
   */
  restore(mode: DisplayMode, displayName = ''): void {
    this.mode = mode;
    this.name = displayName;
    this.discardPending();
  }

  /** ログアウト・トークン無効で未確定（`unselected`・表示名なし）に戻す。保存待ちの選択・取得失敗の印を捨て、世代を進める。 */
  reset(): void {
    this.restore('unselected');
  }

  /** 再読み込み時のモード取得に失敗し、まだモードが決まっていないか（画面が「タブで選んでください」を出す判定）。 */
  loadFailed(): boolean {
    return this.failedToLoad;
  }

  /** 保存待ち・取得失敗の印を捨てて世代を進める（古い非同期の結果を反映させないため）。 */
  private discardPending(): void {
    this.desired = null;
    this.inflight = null;
    this.failedToLoad = false;
    this.generation += 1;
  }
  /** ログイン中のチームの表示名（共通ヘッダー用。未取得・ログアウト後は空）。 */
  teamName(): string {
    return this.name;
  }

  /**
   * 再読み込み時に、サーバーの現在のモードとチーム表示名（get_team）を取得して前回のモードで開けるようにする（AC-125）。
   * 取得中に運営が自分でモードを選んだ場合はモードを、ログアウト・再ログイン（`restore`・`reset`）が起きた場合は表示名もモードも上書きしない。失敗しても例外は送出せず、未選択のまま・`loadFailed()` を true にする。
   * @param reader チームの公開情報の読み取り
   * @param teamId ログイン中のチーム
   * @returns `Restored`（置き換えた）／`ConfirmedUnselected`（サーバーが未選択と確認できた）／`Unchanged`（置き換えなかった）／`Failed`（取得失敗）
   */
  async restoreFromServer(reader: TeamReader, teamId: TeamId): Promise<RestoreResult> {
    const generation = this.generation;
    try {
      const team = await reader.find(teamId);
      if (generation !== this.generation) {
        return 'Unchanged';
      }
      if (team !== null) {
        this.name = team.displayName;
      }
      if (team === null || this.mode !== 'unselected' || this.desired !== null) {
        return 'Unchanged';
      }
      if (team.mode === 'unselected') {
        return 'ConfirmedUnselected';
      }
      this.mode = team.mode;
      return 'Restored';
    } catch (cause) {
      this.logger.warning(`現在のモードを取得できませんでした: ${cause instanceof Error ? cause.message : 'unknown'}`);
      if (generation === this.generation && this.mode === 'unselected') {
        this.failedToLoad = true;
      }
      return 'Failed';
    }
  }

  /**
   * モードを切り替える。現在のモードは保存の完了を待たずに（呼び出した瞬間に）変わり、失敗しても戻さない。
   * 例外を送出せず、保存の結果（`ok: false` は「画面は切り替わったがサーバーへは保存できていない」）を返す。
   * @param mode 選ぶモード
   */
  select(mode: SelectableMode): Promise<ModeOutcome> {
    this.mode = mode;
    this.desired = mode;
    this.failedToLoad = false;
    return this.flush();
  }

  /**
   * モードが未選択のときだけ「練習」を選ぶ（初回ログイン。AC-016）。
   * 事前条件: サーバーのモードが未選択と確認できていること（呼び出し元の責任）。
   * @returns 選んだ結果。すでに選ばれていれば何もせず null
   */
  selectInitial(): Promise<ModeOutcome | null> {
    if (this.mode !== 'unselected') {
      return Promise.resolve(null);
    }
    return this.select('practice');
  }

  /**
   * 保存できていない選択があれば、もう一度保存する（通信回復後の反映。AC-076）。
   * 実行中の保存があればその結果を返す。保存待ちがなければ成功を返す。
   */
  flush(): Promise<ModeOutcome> {
    if (this.inflight !== null) {
      return this.inflight;
    }
    if (this.desired === null) {
      return Promise.resolve({ ok: true, mode: this.mode === 'match' ? 'match' : 'practice' });
    }
    this.inflight = this.drain(this.generation);
    return this.inflight;
  }

  /** 保存できていない選択があるか。 */
  hasUnsynced(): boolean {
    return this.desired !== null;
  }

  /**
   * 保存待ちの選択を、なくなるまで保存する。保存中に別の選択があれば最後の選択まで保存する。
   * 世代が変わったら（ログアウト・再ログイン）共有の状態に触れずに打ち切る。
   * `inflight` の解除は、最後の `desired` の判定と同じ同期の区間で行う。
   */
  private async drain(generation: number): Promise<ModeOutcome> {
    let saved: SelectableMode = this.mode === 'match' ? 'match' : 'practice';
    while (this.desired !== null) {
      const target: SelectableMode = this.desired;
      try {
        await this.executor.run((token) => this.gateway.setMode(token, target));
      } catch (cause) {
        if (generation !== this.generation) {
          return this.abandoned();
        }
        const error = cause instanceof AdminOperationError ? cause : new AdminOperationError('Unexpected', { cause });
        this.logger.warning(`モードの保存に失敗しました（${error.kind}）`);
        this.inflight = null;
        return { ok: false, error };
      }
      if (generation !== this.generation) {
        return this.abandoned();
      }
      saved = target;
      if (this.desired === target) {
        this.desired = null;
      }
    }
    this.inflight = null;
    return { ok: true, mode: saved };
  }

  /** 世代が変わって切り離された保存の結果（呼び出し元は使わない）。 */
  private abandoned(): ModeOutcome {
    return { ok: false, error: new AdminOperationError('Unexpected') };
  }
}
