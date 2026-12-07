import { describe, expect, it } from 'vitest';
import type { PracticeRemoteFailure } from '@/application/admin/practice/practice-remote-service';
import { MATCHUP_KINDS } from '@/domain/practice/matchup-kind';
import { PAIR_KINDS } from '@/domain/practice/pair-kind';
import type { PracticeErrorCode } from '@/domain/practice/practice-error';
import {
  describeGender,
  describeMatchup,
  describePairKind,
  messageOfImportError,
  messageOfPracticeError,
  messageOfRemoteFailure,
  messageOfSaveFailure,
} from '@/presentation/admin/practice-messages';

const ALL_ERROR_CODES: readonly PracticeErrorCode[] = [
  'NAME_REQUIRED', 'NAME_TOO_LONG', 'NAME_INVALID_CHAR', 'NAME_DUPLICATE', 'ROSTER_FULL', 'MEMBER_NOT_FOUND', 'NOT_PARTICIPANT',
  'ALREADY_PARTICIPANT', 'COURT_COUNT_INVALID', 'SELF_REFERENCE', 'FIXED_PARTNER_TAKEN', 'FIXED_AND_AVOID_PAIR', 'NO_ROUND',
  'ROUND_LIMIT', 'NOT_ENOUGH_PARTICIPANTS', 'SESSION_NOT_FOUND', 'MATCH_NOT_FOUND', 'SWAP_INVALID',
];

const ALL_FAILURES: readonly PracticeRemoteFailure[] = [
  { kind: 'PinRejected', remainingAttempts: 2 },
  { kind: 'PinRejected', remainingAttempts: null },
  { kind: 'Locked', retryAfterSeconds: 45 },
  { kind: 'PinNotSet' },
  { kind: 'Rejected' },
  { kind: 'LimitExceeded' },
  { kind: 'Communication' },
  { kind: 'Unexpected' },
];

/** 内部コード（英大文字とアンダースコアの並び）や例外名が混ざっていないか。 */
const INTERNAL_CODE = /[A-Z]{3,}_[A-Z_]+|[A-Z][a-z]+Error|undefined|\[object/;
const JAPANESE = /[ぁ-んァ-ン一-龥]/u;

describe('messageOfPracticeError', () => {
  it.each(ALL_ERROR_CODES)('messageOfPracticeError_%s_isJapaneseWithoutInternalCodes', (code) => {
    const message = messageOfPracticeError({ code });
    expect(message).toMatch(JAPANESE);
    expect(message).not.toMatch(INTERNAL_CODE);
    expect(message).not.toContain(code);
  });

  it('messageOfPracticeError_allCodes_haveDistinctMessages', () => {
    expect(new Set(ALL_ERROR_CODES.map((code) => messageOfPracticeError({ code }))).size).toBe(ALL_ERROR_CODES.length);
  });

  it('messageOfPracticeError_nameTooLongWithMax_includesTheLimit', () => {
    expect(messageOfPracticeError({ code: 'NAME_TOO_LONG', params: { max: 20 } })).toBe('名前は20文字以内にしてください');
  });

  it('messageOfPracticeError_nameTooLongWithoutParams_stillReadable', () => {
    expect(messageOfPracticeError({ code: 'NAME_TOO_LONG' })).toBe('名前が長すぎます');
  });

  it('messageOfPracticeError_specificMessages_matchDesign', () => {
    expect(messageOfPracticeError({ code: 'NAME_DUPLICATE' })).toBe('同じ名前の人がすでにいます');
    expect(messageOfPracticeError({ code: 'ROSTER_FULL' })).toBe('名簿がいっぱい（100名）です');
    expect(messageOfPracticeError({ code: 'NOT_ENOUGH_PARTICIPANTS' })).toBe('参加者が4人未満のため、ラウンドを作れません');
    expect(messageOfPracticeError({ code: 'FIXED_AND_AVOID_PAIR' })).toBe('この2人には『必ずペア』と『ペアにしない』を同時に設定できません');
  });
});

describe('messageOfRemoteFailure', () => {
  it.each(ALL_FAILURES.map((failure) => [JSON.stringify(failure), failure] as const))('messageOfRemoteFailure_%s_isJapaneseWithoutInternalCodes', (_label, failure) => {
    const message = messageOfRemoteFailure(failure);
    expect(message).toMatch(JAPANESE);
    expect(message).not.toMatch(INTERNAL_CODE);
  });

  it('messageOfRemoteFailure_pinRejected_includesRemainingAttempts_AC100', () => {
    expect(messageOfRemoteFailure({ kind: 'PinRejected', remainingAttempts: 2 })).toBe('PINが正しくありません（あと2回で60秒間ロックされます）');
    expect(messageOfRemoteFailure({ kind: 'PinRejected', remainingAttempts: 0 })).toContain('あと0回');
    expect(messageOfRemoteFailure({ kind: 'PinRejected', remainingAttempts: null })).toBe('PINが正しくありません');
  });

  it('messageOfRemoteFailure_locked_includesWaitSeconds_AC100', () => {
    expect(messageOfRemoteFailure({ kind: 'Locked', retryAfterSeconds: 45 })).toBe('PINの入力に複数回失敗したため、45秒後に再試行してください（ロック中は正しいPINでも受け付けません）');
  });

  it('messageOfRemoteFailure_communication_saysDeviceContentIsUnchanged_AC052', () => {
    expect(messageOfRemoteFailure({ kind: 'Communication' })).toBe('接続できませんでした。端末の内容は変わっていません。もう一度お試しください');
  });

  it('messageOfRemoteFailure_differentKinds_haveDifferentMessages', () => {
    const kinds = ALL_FAILURES.filter((f) => !(f.kind === 'PinRejected' && f.remainingAttempts === null));
    expect(new Set(kinds.map(messageOfRemoteFailure)).size).toBe(kinds.length);
  });
});

describe('messageOfSaveFailure', () => {
  it.each(['QUOTA', 'UNAVAILABLE', 'FAILED'] as const)('messageOfSaveFailure_%s_isJapaneseAndTellsWhatToDo', (reason) => {
    const message = messageOfSaveFailure(reason);
    expect(message).toMatch(JAPANESE);
    expect(message).not.toMatch(INTERNAL_CODE);
    expect(message).toContain('保存');
  });

  it('messageOfSaveFailure_quota_mentionsCapacity_AC098', () => {
    expect(messageOfSaveFailure('QUOTA')).toBe('端末に保存できませんでした。ブラウザの保存領域の容量を確認してください。入力は画面上では続けられますが、閉じると失われます');
  });

  it('messageOfSaveFailure_withNull_returnsEmpty', () => {
    expect(messageOfSaveFailure(null)).toBe('');
  });
});

describe('messageOfImportError', () => {
  it.each(['TOO_LARGE', 'UNREADABLE', 'NO_SESSION'] as const)('messageOfImportError_%s_isJapanese', (reason) => {
    expect(messageOfImportError(reason)).toMatch(JAPANESE);
    expect(messageOfImportError(reason)).not.toMatch(INTERNAL_CODE);
  });
});

describe('describePairKind / describeMatchup / describeGender', () => {
  it('describePairKind_forEveryKind_returnsDistinctJapanese', () => {
    const texts = PAIR_KINDS.map(describePairKind);
    expect(new Set(texts).size).toBe(PAIR_KINDS.length);
    expect(texts.every((t) => JAPANESE.test(t))).toBe(true);
  });

  it('describeMatchup_forEveryKind_returnsDistinctJapanese', () => {
    const texts = MATCHUP_KINDS.map(describeMatchup);
    expect(new Set(texts).size).toBe(MATCHUP_KINDS.length);
    expect(texts.every((t) => JAPANESE.test(t) && !INTERNAL_CODE.test(t))).toBe(true);
  });

  it('describeGender_forEveryGender_returnsExpectedText', () => {
    expect([describeGender('MALE'), describeGender('FEMALE'), describeGender('UNSET')]).toEqual(['男', '女', '未設定']);
  });
});
