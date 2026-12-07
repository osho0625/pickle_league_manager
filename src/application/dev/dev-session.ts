import type { DevGateway } from '@/application/dev/ports/dev-gateway';

/** `login` の結果。残り回数は持たない（サーバーも返さない）。 */
export type DevLoginOutcome =
  | { readonly kind: 'Success' }
  | { readonly kind: 'Rejected' }
  | { readonly kind: 'Locked'; readonly retryAfterSeconds: number }
  | { readonly kind: 'NotSet' }
  | { readonly kind: 'CommunicationError' };

/** サーバーが解除までの秒数を返さなかったときの既定（連続失敗ロックは60秒）。 */
const DEFAULT_LOCK_SECONDS = 60;

/** 開発者PINをメモリ内だけで保持するセッション。ページを閉じる・リロードすると消える。PIN を保存・ログ出力しない。 */
export class DevSession {
  private held: string | null = null;

  constructor(private readonly gateway: DevGateway) {}

  /**
   * 開発者PINでログインする。成功したときだけPINをメモリに保持する。失敗時は保持しない。
   * @param pin 入力された開発者PIN
   */
  async login(pin: string): Promise<DevLoginOutcome> {
    this.held = null;
    const result = await this.gateway.login(pin);
    if (result.ok) {
      this.held = pin;
      return { kind: 'Success' };
    }
    switch (result.code) {
      case 'DEV_PIN_INVALID':
        return { kind: 'Rejected' };
      case 'DEV_LOCKED':
        return { kind: 'Locked', retryAfterSeconds: result.retryAfterSeconds ?? DEFAULT_LOCK_SECONDS };
      case 'DEV_PIN_NOT_SET':
        return { kind: 'NotSet' };
      default:
        return { kind: 'CommunicationError' };
    }
  }

  /** ログイン済みか。 */
  isLoggedIn(): boolean {
    return this.held !== null;
  }

  /**
   * 保持している開発者PINを返す（開発者操作への付与にだけ使う）。
   * @throws {Error} ログインしていないとき
   */
  pin(): string {
    if (this.held === null) {
      throw new Error('開発者としてログインしていません');
    }
    return this.held;
  }

  /** ログアウトして保持しているPINを破棄する。 */
  logout(): void {
    this.held = null;
  }
}