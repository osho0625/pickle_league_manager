/**
 * 出力に含まれうる接続情報（パスワード・接続文字列）を伏字にする。
 * 試験用DBのパスワードを画面・ログに出さないための関数。副作用なし。
 * @param {string} text 出力する文字列
 * @param {string} connectionString 接続文字列
 * @returns {string} 伏字にした文字列
 */
export function redactConnection(text, connectionString) {
  let result = text;
  try {
    const url = new URL(connectionString);
    for (const secret of [url.password, decodeURIComponent(url.password)]) {
      if (secret) result = result.split(secret).join('***');
    }
  } catch {
    // 接続文字列が解釈できない場合は、伏字にする対象がない。以降の URL 形式の置換だけ行う。
  }
  return result.replace(/postgres(ql)?:\/\/\S+/gi, 'postgresql://***');
}
