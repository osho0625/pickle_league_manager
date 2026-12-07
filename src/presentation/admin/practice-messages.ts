import type { PracticeRemoteFailure } from '@/application/admin/practice/practice-remote-service';
import type { StoreFailureReason } from '@/application/admin/ports/practice-session-store';
import type { Gender } from '@/domain/practice/gender';
import type { MatchupKind } from '@/domain/practice/matchup-kind';
import type { PairKind } from '@/domain/practice/pair-kind';
import type { PracticeError, PracticeErrorCode } from '@/domain/practice/practice-error';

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

const SAVE_FAILURE_MESSAGES: Readonly<Record<StoreFailureReason, string>> = {
  QUOTA:
    '端末に保存できませんでした。ブラウザの保存領域の容量を確認してください。入力は画面上では続けられますが、閉じると失われます',
  UNAVAILABLE: '端末に保存できません（保存領域が使えません）。この端末では練習の記録が残りません',
  FAILED: '端末に保存できませんでした。もう一度お試しください',
};

const IMPORT_ERROR_MESSAGES = {
  TOO_LARGE: 'ファイルが大きすぎます（1MBまでです）',
  UNREADABLE: '文字を読み取れませんでした。UTF-8 か Shift_JIS で保存してください',
  NO_SESSION: '練習会が開かれていません',
} as const;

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

/** 連続して間違えたときにロックされる時間（秒）。表示用（実際のロックは DB 側）。 */
const LOCK_SECONDS_TEXT = 60;

/**
 * 操作の失敗を日本語にする。内部コードは出さない（system-requirements.md 6.4）。
 * @param error 失敗（名前が長すぎるときは `params.max` で上限を添える）
 */
export function messageOfPracticeError(error: PracticeError): string {
  const base = PRACTICE_ERROR_MESSAGES[error.code];
  const max = error.params?.['max'];
  return error.code === 'NAME_TOO_LONG' && typeof max === 'number' ? `名前は${max}文字以内にしてください` : base;
}

/**
 * アップロード・読み込み・削除の失敗を日本語にする。PIN 違いは残り回数、ロックは待ち秒数を添える（AC-100）。
 * @param failure 失敗
 */
export function messageOfRemoteFailure(failure: PracticeRemoteFailure): string {
  switch (failure.kind) {
    case 'PinRejected':
      return failure.remainingAttempts === null
        ? 'PINが正しくありません'
        : `PINが正しくありません（あと${failure.remainingAttempts}回で${LOCK_SECONDS_TEXT}秒間ロックされます）`;
    case 'Locked':
      return `PINの入力に複数回失敗したため、${failure.retryAfterSeconds}秒後に再試行してください（ロック中は正しいPINでも受け付けません）`;
    case 'PinNotSet':
      return '運営PINがまだ設定されていません。管理者に連絡してください';
    case 'Rejected':
      return '送信内容が受け付けられませんでした。内容を確認してください';
    case 'LimitExceeded':
      return '大きすぎて送れません（名簿やラウンドの数が上限を超えています）';
    case 'Communication':
      return '接続できませんでした。端末の内容は変わっていません。もう一度お試しください';
    case 'Unexpected':
      return '操作できませんでした。もう一度お試しください';
  }
}

/**
 * 端末への保存の失敗を日本語にする（AC-098）。
 * @param reason 失敗の理由。`null`（失敗していない）のときは空文字
 */
export function messageOfSaveFailure(reason: StoreFailureReason | null): string {
  return reason === null ? '' : SAVE_FAILURE_MESSAGES[reason];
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
