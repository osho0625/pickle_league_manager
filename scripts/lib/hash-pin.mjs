import bcrypt from 'bcryptjs';

/** bcrypt のコスト（pgcrypto の `gen_salt('bf', 10)` と同じ）。 */
export const BCRYPT_COST = 10;
const PIN_MIN = 8;
const PIN_MAX = 64;
const TEAM_ID_PATTERN = /^[a-z0-9][a-z0-9-]{1,28}[a-z0-9]$/;
// DB の private.set_dev_pin_hash が受け付ける形式（$2a$・$2y$）に合わせる。
const BCRYPT_HASH_PATTERN = /^\$2a\$(0[4-9]|[12][0-9]|3[01])\$[./A-Za-z0-9]{53}$/;

/**
 * PIN の形式を検査する（8〜64文字・制御文字なし）。値は戻り値に含めない。
 * @param {unknown} pin 検査する PIN
 * @returns {'MISSING' | 'TOO_SHORT' | 'TOO_LONG' | 'CONTROL_CHAR' | null} 問題の種別。問題なしなら null
 */
export function pinIssue(pin) {
  if (typeof pin !== 'string' || pin.length === 0) return 'MISSING';
  const length = [...pin].length;
  if (length < PIN_MIN) return 'TOO_SHORT';
  if (length > PIN_MAX) return 'TOO_LONG';
  if (/[\u0000-\u001f\u007f-\u009f]/.test(pin)) return 'CONTROL_CHAR';
  return null;
}

/**
 * PIN の bcrypt ハッシュ（cost 10）を作る。出力は必ず `$2a$` で始める（pgcrypto の `crypt` と互換）。
 * 形式が不正なら、PIN の値を含まないメッセージで例外にする。
 * @param {string} pin 平文の PIN
 * @returns {string} bcrypt ハッシュ
 */
export function hashPin(pin) {
  const issue = pinIssue(pin);
  if (issue !== null) {
    throw new Error(`PIN の形式が不正です (${issue})`);
  }
  const hash = bcrypt.hashSync(pin, BCRYPT_COST).replace(/^\$2b\$/, '$2a$');
  if (!BCRYPT_HASH_PATTERN.test(hash)) {
    throw new Error('ハッシュの形式が想定と異なります');
  }
  return hash;
}

/**
 * 開発者 PIN を投入する SQL を1行作る。
 * @param {string} hash `hashPin` が返したハッシュ
 * @returns {string} `select private.set_dev_pin_hash('…');`
 */
export function buildSetDevPinSql(hash) {
  assertHash(hash);
  return `select private.set_dev_pin_hash('${hash}');`;
}

/**
 * 運営 PIN を再設定する SQL を1行作る。
 * @param {string} teamId チームID（形式検査あり）
 * @param {string} hash `hashPin` が返したハッシュ
 * @returns {string} `select private.set_team_pin_hash('<チームID>', '…');`
 */
export function buildSetTeamPinSql(teamId, hash) {
  if (typeof teamId !== 'string' || !TEAM_ID_PATTERN.test(teamId)) {
    throw new Error('チームIDの形式が不正です');
  }
  assertHash(hash);
  return `select private.set_team_pin_hash('${teamId}', '${hash}');`;
}

function assertHash(hash) {
  if (typeof hash !== 'string' || !BCRYPT_HASH_PATTERN.test(hash)) {
    throw new Error('ハッシュの形式が不正です');
  }
}
