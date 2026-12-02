const POLL_INTERVAL_MS = 20;

/**
 * 条件が成り立つまで待つ。時間内に成り立たなければ、何を待っていたかを示して失敗させる。
 * @param condition 成立を判定する関数
 * @param description 待っている内容（失敗メッセージに使う）
 * @param timeoutMs 待つ上限（ミリ秒）
 */
export async function waitUntil(condition: () => boolean, description: string, timeoutMs = 10_000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (!condition()) {
    if (Date.now() > deadline) {
      throw new Error(`時間内に成立しませんでした: ${description}`);
    }
    await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS));
  }
}

/** 指定した時間だけ待つ（「何も起きないこと」を確かめる試験で使う）。 */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
