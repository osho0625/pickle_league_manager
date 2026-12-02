/** PINの長さ（コードポイント数）の下限。サーバー側の検証と同じ（infra-interface-design.md 1.4）。 */
export const PIN_MIN_LENGTH = 8;

/** PINの長さ（コードポイント数）の上限。 */
export const PIN_MAX_LENGTH = 64;

/** 制御文字（C0・DEL・C1）。 */
const CONTROL_CHAR_PATTERN = /[\u0000-\u001f\u007f-\u009f]/u;

/**
 * PINの形式（8〜64文字・制御文字なし）を満たすか。ログイン画面の入力検査と `AdminSession.login` が同じ判定を使う。
 * @param pin 入力されたPIN
 */
export function isValidPinFormat(pin: string): boolean {
  const length = [...pin].length;
  return length >= PIN_MIN_LENGTH && length <= PIN_MAX_LENGTH && !CONTROL_CHAR_PATTERN.test(pin);
}
