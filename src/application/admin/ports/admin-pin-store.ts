/**
 * 運営PINの端末内保持の契約（タブ内のみ。タブを閉じると破棄される）。実装はインフラ層が持つ。
 * 全メソッドは例外を送出しない。PINをログに出さない。
 */
export interface AdminPinStore {
  /** 保存済みのPINを読む。未保存・保存領域なし・読み取り失敗のときは null。 */
  load(): string | null;

  /** PINを保存する。保存できたら true、保存領域が使えないときは false。 */
  save(pin: string): boolean;

  /** 保存済みのPINを削除する。 */
  clear(): void;
}
