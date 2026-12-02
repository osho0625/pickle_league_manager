const FILLER_KEY_PREFIX = 'pickle.test.filler.';
const FILLER_CHUNK_SIZES = [512 * 1024, 4096, 64, 1];

/**
 * 実ブラウザの Web Storage（既定は localStorage）を容量いっぱいまで埋める（QuotaExceededError を実際に起こす）。
 * 試験後は `clearStorageFiller` で戻す。
 */
export function fillStorageToQuota(storage: Storage = window.localStorage): void {
  let index = 0;
  // 大きい塊から順に、入らなくなるまで詰める。最後は 1 文字ずつ詰めて、空きを残さない。
  for (const size of FILLER_CHUNK_SIZES) {
    for (;;) {
      try {
        storage.setItem(`${FILLER_KEY_PREFIX}${index}`, 'x'.repeat(size));
        index += 1;
      } catch {
        break;
      }
    }
  }
}

/** `fillStorageToQuota` で詰めた分を取り除く。 */
export function clearStorageFiller(storage: Storage = window.localStorage): void {
  Object.keys(storage)
    .filter((key) => key.startsWith(FILLER_KEY_PREFIX))
    .forEach((key) => storage.removeItem(key));
}
