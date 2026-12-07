import type { Gender } from '@/domain/practice/gender';
import type { MatchupKind } from '@/domain/practice/matchup-kind';
import type { PairKind } from '@/domain/practice/pair-kind';
import type { PracticeError, PracticeErrorCode } from '@/domain/practice/practice-error';
import type { RejectedChange } from '@/application/admin/ports/sync-state';
/** 内部コードをユーザー向けの日本語にする表（コードを足したら型エラーで気づけるよう網羅する）。 */
const PRACTICE_ERROR_MESSAGES: Readonly<Record<PracticeErrorCode, string>> = {
  NAME_REQUIRED: '名前を入力してください',
  NAME_TOO_LONG: '名前が長すぎます',
  NAME_INVALID_CHAR: '名前に使えない文字が含まれています',
  NAME_DUPLICATE: '同じ名前の人がすでにいます',
  ROSTER_FULL: '名簿がいっぱい（100名）です',
  MEMBER_NOT_FOUND: 'その人は名簿に見つかりません',
  NOT_PARTICIPANT: 'その人は参加者ではありません',
  ALREADY_PARTICIPANT: 'その人はすでに参加者です',
  COURT_COUNT_INVALID: 'コート数は1〜25の整数で指定してください',
  SELF_REFERENCE: '同じ人どうしには設定できません',
  FIXED_PARTNER_TAKEN: 'どちらかにすでに別の固定ペアの相手がいます。先に解除してください',
  FIXED_AND_AVOID_PAIR: 'この2人には『必ずペア』と『ペアにしない』を同時に設定できません',
  NO_ROUND: 'まだラウンドがありません',
  ROUND_LIMIT: 'ラウンドは100までです',
  NOT_ENOUGH_PARTICIPANTS: '参加者が4人未満のため、ラウンドを作れません',
  SESSION_NOT_FOUND: '練習会が見つかりません',
  MATCH_NOT_FOUND: '試合が見つかりません',
  SWAP_INVALID: 'この2人は入れ替えられません',
  RESULT_OUT_OF_RANGE: '点数は0〜30で指定してください',
};
const IMPORT_ERROR_MESSAGES = {
  TOO_LARGE: 'ファイルが大きすぎます（1MBまでです）',
  UNREADABLE: '文字を読み取れませんでした。UTF-8 か Shift_JIS で保存してください',
} as const;
const REJECT_REASON_TEXT: Readonly<Record<RejectedChange['reason'], string>> = {
  Validation: '内容が受け付けられませんでした',
  Conflict: '別の端末の変更と合いませんでした',
  Unexpected: '想定外のエラーでした',
};
const PAIR_KIND_TEXT: Readonly<Record<PairKind, string>> = { MM: '男子ペア', FF: '女子ペア', MX: 'ミックスペア' };
const MATCHUP_TEXT: Readonly<Record<MatchupKind, string>> = {
  MM_MM: '男子ペア同士',
  FF_FF: '女子ペア同士',
  MX_MX: 'ミックス同士',
  MM_FF: '男子ペアと女子ペア',
  MM_MX: '男子ペアとミックス',
  FF_MX: '女子ペアとミックス',
};
const GENDER_TEXT: Readonly<Record<Gender, string>> = { MALE: '男', FEMALE: '女', UNSET: '未設定' };
/** 保存状態バーの文言。 */
export const SAVE_TEXT = {
  saved: '保存しました',
  sending: '送信しています…',
  loading: '読み込んでいます…',
  loadFailed: 'サーバーの状態を読み込めませんでした',
  awaitingLogin: 'ログインが必要です',
  clearFailed: '記録を消せませんでした。もう一度お試しください',
} as const;
/** 未送信の件数の文言。 */
export function messageOfPending(count: number): string {
  return `未送信 ${count} 件（通信できていません）`;
}
/** 拒否された変更の文言（理由の種類ごとの件数を添える）。 */
export function messageOfRejected(rejected: readonly RejectedChange[]): string {
  const reasons = [...new Set(rejected.map((item) => REJECT_REASON_TEXT[item.reason]))];
  return `保存できなかった変更が ${rejected.length} 件あります: ${reasons.join('・')}`;
}
/**
 * 操作の失敗を日本語にする。内部コードは出さない（system-requirements.md 6.4）。
 * @param error 失敗（名前が長すぎるときは `params.max` で上限を添える）
 */
export function messageOfPracticeError(error: PracticeError): string {
  const base = PRACTICE_ERROR_MESSAGES[error.code];
  const max = error.params?.['max'];
  return error.code === 'NAME_TOO_LONG' && typeof max === 'number' ? `名前は${max}文字以内にしてください` : base;
}
/** CSV の取り込みで読めなかった理由を日本語にする。 */
export function messageOfImportError(reason: keyof typeof IMPORT_ERROR_MESSAGES): string {
  return IMPORT_ERROR_MESSAGES[reason];
}
/** ペアの種類の表示名。 */
export function describePairKind(kind: PairKind): string {
  return PAIR_KIND_TEXT[kind];
}
/** 対戦の種類の表示名。 */
export function describeMatchup(kind: MatchupKind): string {
  return MATCHUP_TEXT[kind];
}
/** 性別の表示名。 */
export function describeGender(gender: Gender): string {
  return GENDER_TEXT[gender];
}