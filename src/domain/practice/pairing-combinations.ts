/**
 * 値の並びから `k` 個を選ぶ組み合わせを、辞書順に1つずつ返す（全探索の出場者の選び方・相手の組の選び方に使う）。
 * @param values 選ぶ元の値（並びの順が辞書順の基準）
 * @param k 選ぶ個数（0なら空の組み合わせを1つだけ返す。`values` より多ければ1つも返さない）
 */
export function* combinations(values: readonly number[], k: number): Generator<number[]> {
  if (k > values.length) {
    return;
  }
  const indexes = Array.from({ length: k }, (_, i) => i);
  for (;;) {
    yield indexes.map((i) => values[i] as number);
    let i = k - 1;
    while (i >= 0 && indexes[i] === values.length - k + i) {
      i -= 1;
    }
    if (i < 0) {
      return;
    }
    indexes[i] = (indexes[i] as number) + 1;
    for (let j = i + 1; j < k; j += 1) {
      indexes[j] = (indexes[j - 1] as number) + 1;
    }
  }
}
