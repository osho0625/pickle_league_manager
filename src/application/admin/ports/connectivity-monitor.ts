/** 回線の復帰の通知（ブラウザの online イベント）。 */
export interface ConnectivityMonitor {
  start(onOnline: () => void): void;
  stop(): void;
}
