import type { ConnectivityMonitor } from '@/application/admin/ports/connectivity-monitor';

/** ブラウザの online イベントで回線の復帰を知らせる。 */
export class BrowserConnectivityMonitor implements ConnectivityMonitor {
  private listener: (() => void) | null = null;

  constructor(private readonly target: Pick<EventTarget, 'addEventListener' | 'removeEventListener'>) {}

  start(onOnline: () => void): void {
    this.stop();
    this.listener = onOnline;
    this.target.addEventListener('online', onOnline);
  }

  stop(): void {
    if (this.listener !== null) {
      this.target.removeEventListener('online', this.listener);
      this.listener = null;
    }
  }
}
