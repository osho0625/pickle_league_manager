/** 公開ページに出す表示モード。`unselected` は運営がまだ選んでいない状態。 */
export type DisplayMode = 'practice' | 'match' | 'unselected';

/** 表示モードの値と変換。 */
export const DisplayMode = {
  /**
   * サーバーから受け取った文字列を表示モードにする。想定外の値・null は `unselected`。
   * @param raw サーバーの値
   */
  fromServer(raw: string | null): DisplayMode {
    return raw === 'practice' || raw === 'match' ? raw : 'unselected';
  },
} as const;