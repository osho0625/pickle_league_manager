import { AdminOperationError } from '@/application/admin/admin-operation-error';
import { isValidPinFormat } from '@/application/admin/pin-format';
import type { AdminCommandGateway, GatewayFailure, GatewayResult, LoginResult } from '@/application/admin/ports/admin-command-gateway';
import type { AdminLogin, AdminToken } from '@/application/admin/ports/admin-login';
import type { AdminTokenStore } from '@/application/admin/ports/admin-token-store';
import type { Unsubscribe } from '@/domain/ports/event-change-notifier';
import { TeamId } from '@/domain/team/team-id';
import type { Logger } from '@/shared/logger';
import {
  DEFAULT_LOCK_SECONDS,
  MILLISECONDS_PER_SECOND,
  type AdminSessionListener,
  type AdminSessionModel,
  type LoginOutcome,
} from '@/application/admin/admin-session-model';

const LOGGED_OUT: AdminSessionModel = { state: 'LoggedOut', lockedUntil: null, notice: null };

/**
 * 認証状態（LoggedOut/Verifying/LoggedIn/Locked）と運営のログイン状態（トークン・チームID）の保持・破棄を管理する。
 * PINはログイン時にゲートウェイへ渡すだけで、保持・保存・ログ出力をしない（AC-024）。トークンもログ・例外に含めない。
 * 時刻は引数で受け取るため、状態遷移の判定は時計に依存しない。
 */
export class AdminSession {
  private state: AdminSessionModel = LOGGED_OUT;
  private readonly listeners = new Set<AdminSessionListener>();
  /** `LoggedIn` のあいだメモリ上にも保持するログイン状態。保存領域が使えなくても、そのタブ内では操作を続けられる。 */
  private stored: AdminLogin | null = null;
  private loginInFlight: Promise<LoginOutcome> | null = null;

  constructor(
    private readonly gateway: AdminCommandGateway,
    private readonly tokenStore: AdminTokenStore,
    private readonly logger: Logger,
  ) {}

  /** ページ起動時に呼ぶ。保存済みのトークンがあれば `LoggedIn`（仮。次のRPCで検証される）、なければ `LoggedOut` にする。 */
  restore(): void {
    const stored = this.tokenStore.load();
    this.stored = stored;
    if (stored === null) {
      this.update(LOGGED_OUT);
      return;
    }
    this.update({ state: 'LoggedIn', lockedUntil: null, notice: null });
    this.logger.info('保存済みのログイン状態を復元しました');
  }

  /**
   * チームIDとPINでログインする。確認中（`Verifying`）の二重呼び出しは新しいRPCを出さず、確認中の結果を共有する。
   * 形式が不正（チームID・PIN）ならサーバーへ送らず `InvalidFormat`。ロック中は新しいRPCを出さず `Locked` を返す。
   * @param teamId 入力されたチームID
   * @param pin 入力されたPIN
   * @param now 現在時刻（ロック解除時刻の算出に使う）
   */
  login(teamId: string, pin: string, now: Date): Promise<LoginOutcome> {
    if (this.loginInFlight !== null) {
      return this.loginInFlight;
    }
    const { lockedUntil } = this.state;
    if (this.state.state === 'Locked' && lockedUntil !== null && now.getTime() < lockedUntil.getTime()) {
      return Promise.resolve({ kind: 'Locked', until: lockedUntil });
    }
    const id = TeamId.tryCreate(teamId);
    if (id === null || !isValidPinFormat(pin)) {
      return Promise.resolve({ kind: 'InvalidFormat' });
    }
    this.update({ state: 'Verifying' });
    this.loginInFlight = this.verify(id, pin, now).finally(() => {
      this.loginInFlight = null;
    });
    return this.loginInFlight;
  }

  /**
   * ログアウトする。サーバーのトークン失効は最善努力（失敗しても続行）。端末内のログイン状態は必ず破棄する（AC-027）。
   * 後始末（Undo履歴の破棄・ワークスペース停止など）は呼び出し側が束ねる。
   */
  async logout(): Promise<void> {
    const previous = this.stored;
    this.discardLogin();
    this.update(LOGGED_OUT);
    this.logger.info('ログアウトしました');
    if (previous !== null) {
      await this.revokeBestEffort(previous.token);
    }
  }

  /**
   * ログイン中のトークンを返す（`AuthorizedCommandExecutor` 専用）。
   * @throws {AdminOperationError} `LoggedIn` でないとき（`NotLoggedIn`）
   */
  requireToken(): AdminToken {
    if (this.state.state !== 'LoggedIn' || this.stored === null) {
      throw new AdminOperationError('NotLoggedIn');
    }
    return this.stored.token;
  }

  /** 現在のログイン状態（未ログインなら null）。 */
  current(): AdminLogin | null {
    return this.state.state === 'LoggedIn' ? this.stored : null;
  }

  /** RPCがトークン無効を返したとき。ログイン状態を破棄して `LoggedOut` にし、メッセージ用の `notice` を立てる（AC-029・AC-041）。 */
  onTokenRejected(): void {
    this.discardLogin();
    this.update({ state: 'LoggedOut', lockedUntil: null, notice: 'TokenRejected' });
    this.logger.warning('保存済みのトークンが拒否されたためログアウトしました');
  }

  /**
   * RPCがロックを返したとき。ログイン状態を破棄して `Locked` にする。
   * @param until ロック解除時刻
   */
  onLocked(until: Date): void {
    this.discardLogin();
    this.update({ state: 'Locked', lockedUntil: until, notice: null });
    this.logger.warning('PINの失敗ロックを検知しました');
  }

  /**
   * `Locked` で解除時刻を過ぎていれば `LoggedOut` に戻す（ログイン画面のカウントダウンが1秒ごとに呼ぶ）。
   * @param now 現在時刻
   */
  tick(now: Date): void {
    const { state, lockedUntil } = this.state;
    if (state === 'Locked' && (lockedUntil === null || now.getTime() >= lockedUntil.getTime())) {
      this.update({ state: 'LoggedOut', lockedUntil: null });
    }
  }

  /**
   * ロックの残り秒数（切り上げ）。ロック中でなければ 0。
   * @param now 現在時刻
   */
  remainingLockSeconds(now: Date): number {
    const { state, lockedUntil } = this.state;
    if (state !== 'Locked' || lockedUntil === null) {
      return 0;
    }
    return Math.max(0, Math.ceil((lockedUntil.getTime() - now.getTime()) / MILLISECONDS_PER_SECOND));
  }

  /**
   * 購読者を登録し、登録時に現在の状態を1回通知する。
   * @returns 購読を解除する関数
   */
  subscribe(listener: AdminSessionListener): Unsubscribe {
    this.listeners.add(listener);
    this.callListener(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  /** 現在の認証状態を返す。 */
  model(): AdminSessionModel {
    return this.state;
  }

  /** ゲートウェイでログインし、結果で状態を遷移させる。 */
  private async verify(teamId: TeamId, pin: string, now: Date): Promise<LoginOutcome> {
    let result: GatewayResult<LoginResult>;
    try {
      result = await this.gateway.login(teamId.value, pin);
    } catch (cause) {
      // ポート契約では例外を送出しないが、破られても Verifying のまま固まらないようにする。
      this.update({ state: 'LoggedOut', lockedUntil: null, notice: null });
      this.logger.error('ログインの確認中に想定外の例外が発生しました', cause);
      return { kind: 'CommunicationError' };
    }
    if (result.ok) {
      return this.acceptLogin(result.value);
    }
    return this.applyFailure(result, now);
  }

  private async acceptLogin(result: LoginResult): Promise<LoginOutcome> {
    const previous = this.stored;
    const login: AdminLogin = { token: result.token, teamId: result.teamId };
    this.stored = login;
    if (!this.tokenStore.save(login)) {
      this.logger.warning('ログイン状態を端末に保存できませんでした（このタブ内のみ保持します）');
    }
    this.update({ state: 'LoggedIn', lockedUntil: null, notice: null });
    this.logger.info('ログインしました');
    if (previous !== null && !previous.teamId.equals(login.teamId)) {
      await this.revokeBestEffort(previous.token);
    }
    return { kind: 'Success', login, displayName: result.displayName, mode: result.mode };
  }

  private applyFailure(failure: GatewayFailure, now: Date): LoginOutcome {
    if (failure.code === 'PIN_INVALID') {
      this.update({ state: 'LoggedOut', lockedUntil: null, notice: null });
      this.logger.warning('チームIDまたはPINが正しくありません');
      return { kind: 'Rejected' };
    }
    if (failure.code === 'LOCKED') {
      const seconds = failure.retryAfterSeconds ?? DEFAULT_LOCK_SECONDS;
      const until = new Date(now.getTime() + seconds * MILLISECONDS_PER_SECOND);
      this.update({ state: 'Locked', lockedUntil: until, notice: null });
      this.logger.warning('PINの失敗ロック中です');
      return { kind: 'Locked', until };
    }
    this.update({ state: 'LoggedOut', lockedUntil: null, notice: null });
    if (failure.code === 'PIN_NOT_SET') {
      this.logger.error('運営PINがサーバーに設定されていません');
    } else {
      this.logger.error(`ログインの確認に失敗しました（${failure.code}）`);
    }
    return { kind: 'CommunicationError' };
  }

  /** トークンの失効を依頼する。結果は無視し、例外も外へ出さない。 */
  private async revokeBestEffort(token: AdminToken): Promise<void> {
    try {
      await this.gateway.logout(token);
    } catch {
      this.logger.warning('トークンの失効依頼に失敗しました（端末側は破棄済み）');
    }
  }

  private discardLogin(): void {
    this.stored = null;
    this.tokenStore.clear();
  }

  private update(change: Partial<AdminSessionModel>): void {
    this.state = { ...this.state, ...change };
    [...this.listeners].forEach((listener) => this.callListener(listener));
  }

  private callListener(listener: AdminSessionListener): void {
    try {
      listener(this.state);
    } catch (cause) {
      this.logger.error('認証状態の購読者の処理で例外が発生しました', cause);
    }
  }
}
