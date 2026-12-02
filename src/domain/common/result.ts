/** 成功なら `value`、失敗なら `error` を持つ戻り値型。`parse` 系ファクトリが使う。 */
export type Result<T, E> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: E };
