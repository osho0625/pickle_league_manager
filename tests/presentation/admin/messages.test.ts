import { describe, expect, it } from 'vitest';
import { AdminOperationError, type AdminOperationErrorKind } from '@/application/admin/admin-operation-error';
import type { ValidationIssue } from '@/domain/common/validation-issue';
import type { ImportIssue } from '@/domain/match-table-import/import-issue';
import { messageOfImportIssue, messageOfIssue, messageOfOperationError } from '@/presentation/admin/messages';

describe('messageOfOperationError', () => {
  it.each([
    ['NotLoggedIn', 'ログインしていません。PINを入力してください', 'relogin'],
    ['PinRejected', 'PINが確認できませんでした。再度入力してください', 'relogin'],
    ['Validation', '入力内容を確認してください', 'none'],
    ['Conflict', '他の運営者の変更により操作できませんでした。最新の内容を表示しています', 'reload'],
    ['Communication', '保存できませんでした（通信エラー）。もう一度お試しください', 'retry'],
    ['ServiceUnavailable', 'サービスを利用できません。運営の管理者に連絡してください', 'none'],
    ['Unexpected', '保存できませんでした。もう一度お試しください', 'retry'],
  ] as const satisfies readonly (readonly [AdminOperationErrorKind, string, string])[])(
    'messageOfOperationError_%s_returnsMessageAndAction',
    (kind, message, action) => {
      expect(messageOfOperationError(new AdminOperationError(kind))).toEqual({ message, action });
    },
  );

  it('messageOfOperationError_locked_includesRetrySeconds', () => {
    const result = messageOfOperationError(new AdminOperationError('Locked', { retryAfterSeconds: 42 }));
    expect(result).toEqual({ message: 'PINの入力に複数回失敗したため、42秒後に再試行してください', action: 'relogin' });
  });

  it('messageOfOperationError_lockedWithoutSeconds_usesDefault60', () => {
    expect(messageOfOperationError(new AdminOperationError('Locked')).message).toContain('60秒後');
  });

  it('messageOfOperationError_communicationWithServiceSuspected_mentionsPossibleSuspension', () => {
    const result = messageOfOperationError(new AdminOperationError('Communication', { serviceSuspected: true }));
    expect(result.message).toContain('サービスが一時停止している可能性があります');
    expect(result.action).toBe('retry');
  });

  it('messageOfOperationError_pinNotSet_showsPinNotSetMessage', () => {
    const result = messageOfOperationError(new AdminOperationError('ServiceUnavailable', { code: 'PIN_NOT_SET' }));
    expect(result).toEqual({ message: '運営PINが設定されていません', action: 'none' });
  });

  it('messageOfOperationError_anyKind_doesNotLeakInternalCodes', () => {
    const kinds: AdminOperationErrorKind[] = ['NotLoggedIn', 'PinRejected', 'Locked', 'Validation', 'Conflict', 'Communication', 'ServiceUnavailable', 'Unexpected'];
    for (const kind of kinds) {
      const { message } = messageOfOperationError(new AdminOperationError(kind, { code: 'SLOT_NOT_OPEN', cause: new Error('stack secret') }));
      expect(message).not.toMatch(/SLOT_NOT_OPEN|stack|secret|Error/);
    }
  });
});

describe('messageOfOperationError: 名前変更の拒否（Conflict）', () => {
  const GENERIC = '他の運営者の変更により操作できませんでした。最新の内容を表示しています';
  const conflict = (code: 'NAME_ALREADY_IN_ROUND' | 'NAME_ABSENT_IN_ROUND' | 'ROSTER_FULL', rounds?: readonly number[], nameOf = '佐々木'): AdminOperationError =>
    new AdminOperationError('Conflict', { code, ...(rounds === undefined ? {} : { conflict: { name: nameOf, rounds } }) });

  it('messageOfOperationError_nameAlreadyInOneRound_showsFirstRound', () => {
    expect(messageOfOperationError(conflict('NAME_ALREADY_IN_ROUND', [5]))).toEqual({ message: 'R5 にはすでに佐々木さんがいます', action: 'reload' });
  });

  it('messageOfOperationError_nameAlreadyInSeveralRounds_addsOtherRoundCount', () => {
    expect(messageOfOperationError(conflict('NAME_ALREADY_IN_ROUND', [5, 7, 9])).message).toBe('R5 にはすでに佐々木さんがいます（ほか2ラウンド）');
  });

  it('messageOfOperationError_nameAlreadyInTwoRounds_saysOtherOneRound', () => {
    expect(messageOfOperationError(conflict('NAME_ALREADY_IN_ROUND', [1, 3])).message).toBe('R1 にはすでに佐々木さんがいます（ほか1ラウンド）');
  });

  it('messageOfOperationError_nameAbsent_showsAbsentWithFirstRound', () => {
    expect(messageOfOperationError(conflict('NAME_ABSENT_IN_ROUND', [3])).message).toBe('佐々木さんはR3で欠席として記録されています');
  });

  it('messageOfOperationError_nameAbsentInSeveralRounds_addsOtherRoundCount', () => {
    expect(messageOfOperationError(conflict('NAME_ABSENT_IN_ROUND', [2, 3, 4])).message).toBe('佐々木さんはR2で欠席として記録されています（ほか2ラウンド）');
  });

  it('messageOfOperationError_rosterFull_showsMaxAndNothingChanged', () => {
    expect(messageOfOperationError(conflict('ROSTER_FULL'))).toEqual({
      message: '名簿がいっぱい（100名）のため、新しい名前に変更できません。試合表・名簿は変わっていません',
      action: 'reload',
    });
  });

  it.each(['NAME_ALREADY_IN_ROUND', 'NAME_ABSENT_IN_ROUND'] as const)('messageOfOperationError_%sWithoutConflictDetail_fallsBackToGenericConflict', (code) => {
    expect(messageOfOperationError(conflict(code))).toEqual({ message: GENERIC, action: 'reload' });
  });

  it.each(['NAME_ALREADY_IN_ROUND', 'NAME_ABSENT_IN_ROUND'] as const)('messageOfOperationError_%sWithEmptyRounds_fallsBackToGenericConflict', (code) => {
    expect(messageOfOperationError(conflict(code, [])).message).toBe(GENERIC);
  });

  it('messageOfOperationError_conflictWithOtherCode_staysGeneric', () => {
    expect(messageOfOperationError(new AdminOperationError('Conflict', { code: 'SLOT_NOT_OPEN' })).message).toBe(GENERIC);
    expect(messageOfOperationError(new AdminOperationError('Conflict')).message).toBe(GENERIC);
  });

  it('messageOfOperationError_conflictCodeOnNonConflictKind_isIgnored', () => {
    const error = new AdminOperationError('Validation', { code: 'ROSTER_FULL' });
    expect(messageOfOperationError(error).message).toBe('入力内容を確認してください');
  });

  it('messageOfOperationError_nameConflicts_doNotLeakInternalCodes', () => {
    for (const code of ['NAME_ALREADY_IN_ROUND', 'NAME_ABSENT_IN_ROUND', 'ROSTER_FULL'] as const) {
      expect(messageOfOperationError(conflict(code, [1, 2])).message).not.toMatch(/NAME_|ROSTER_FULL|IN_ROUND|Error/);
    }
  });
});

describe('messageOfIssue', () => {
  const issue = (field: string, code: ValidationIssue['code'], params?: ValidationIssue['params']): ValidationIssue =>
    params === undefined ? { field, code } : { field, code, params };

  it('messageOfIssue_matchMinutesOutOfRange_returnsDocumentedExample', () => {
    expect(messageOfIssue(issue('matchMinutes', 'OUT_OF_RANGE', { min: 1, max: 60 }), '1試合の長さ')).toBe('1〜60分で入力してください');
  });

  it('messageOfIssue_courtCountOutOfRange_showsRangeWithoutUnit', () => {
    expect(messageOfIssue(issue('courtCount', 'OUT_OF_RANGE', { min: 1, max: 6 }), 'コート数')).toBe('1〜6で入力してください');
  });

  it('messageOfIssue_courtCountBelowUsedCourt_showsCourtInUseMessage', () => {
    expect(messageOfIssue(issue('courtCount', 'OUT_OF_RANGE', { min: 4, max: 6 }), 'コート数')).toBe(
      '試合表で使用中のコートがあるため、4面未満にはできません',
    );
  });

  it('messageOfIssue_outOfRangeWithoutParams_returnsGenericRangeMessage', () => {
    expect(messageOfIssue(issue('startTime', 'OUT_OF_RANGE'), '開始時刻')).toBe('範囲内で入力してください');
  });

  it('messageOfIssue_outOfRangeWithMinOnly_returnsAtLeastMessage', () => {
    expect(messageOfIssue(issue('currentRound', 'OUT_OF_RANGE', { min: 0 }), 'ラウンド')).toBe('0以上で入力してください');
  });

  it.each([
    ['TOO_LONG', { max: 20, actual: 25 }, '20文字以内で入力してください'],
    ['REQUIRED', undefined, '入力してください'],
    ['INVALID_CHAR', undefined, '使用できない文字が含まれています'],
    ['RESERVED_WORD', undefined, 'OPEN は名前に使えません'],
    ['DUPLICATE', undefined, '同じ名前が重複しています'],
    ['INVALID_FORMAT', undefined, '開始時刻の形式を確認してください'],
  ] as const)('messageOfIssue_%s_returnsFixedMessage', (code, params, expected) => {
    expect(messageOfIssue(issue('startTime', code, params), '開始時刻')).toBe(expected);
  });

  it('messageOfIssue_withLineParam_ignoresLineNumber', () => {
    expect(messageOfIssue(issue('startTime', 'DUPLICATE', { line: 3 }), '開始時刻')).toBe('同じ名前が重複しています');
  });

  it.each([
    ['eventName', 'REQUIRED', '入力してください'],
    ['team1Name', 'TOO_LONG', '20文字以内で入力してください'],
    ['playerName', 'INVALID_CHAR', '使用できない文字が含まれています'],
    ['name', 'RESERVED_WORD', 'OPEN は名前に使えません'],
  ] as const)('messageOfIssue_existingField%s_keepsCodeBasedMessage', (field, code, expected) => {
    const params = code === 'TOO_LONG' ? { max: 20 } : undefined;
    expect(messageOfIssue(issue(field, code, params), '欄')).toBe(expected);
  });

  it('messageOfIssue_rosterTooLongWithCount_returnsRosterLimitMessageWithCount', () => {
    expect(messageOfIssue(issue('roster', 'TOO_LONG', { max: 100, count: 101 }), '名簿')).toBe(
      '名簿の上限（100名）を超えています（出場者 101名）。試合表の名前を見直してください',
    );
  });

  it('messageOfIssue_rosterTooLongWithoutCount_returnsRosterLimitMessageWithoutCount', () => {
    expect(messageOfIssue(issue('roster', 'TOO_LONG', { max: 100 }), '名簿')).toBe(
      '名簿の上限（100名）を超えています（出場者が100名を超えています）。試合表の名前を見直してください',
    );
  });

  it('messageOfIssue_rosterTooLong_isSameTextAsImportRosterTooLarge', () => {
    const fromServer = messageOfIssue(issue('roster', 'TOO_LONG', { count: 120 }), '名簿');
    const fromImport = messageOfImportIssue({ rowNumber: null, column: null, code: 'ROSTER_TOO_LARGE', params: { count: 120, max: 100 } });
    expect(fromServer).toBe(fromImport);
  });

  it.each([
    ['roster', 'DUPLICATE'],
    ['roster', 'INVALID_FORMAT'],
    ['slots', 'INVALID_FORMAT'],
    ['slots', 'OUT_OF_RANGE'],
    ['previousAbsentFromRound', 'OUT_OF_RANGE'],
    ['unknownField', 'REQUIRED'],
  ] as const)('messageOfIssue_field%s_code%s_returnsGenericMessageWithoutInternalNames', (field, code) => {
    const message = messageOfIssue(issue(field, code, { max: 30 }), '欄');
    expect(message).toBe('入力内容に誤りがあります（再読み込みしてやり直してください）');
    expect(message).not.toContain(field);
    expect(message).not.toContain(code);
  });
});

describe('messageOfImportIssue', () => {
  const importIssue = (code: ImportIssue['code'], rowNumber: number | null = null, params?: ImportIssue['params']): ImportIssue =>
    params === undefined ? { rowNumber, column: null, code } : { rowNumber, column: null, code, params };

  it('messageOfImportIssue_courtInvalidWithRow_returnsDocumentedExample', () => {
    expect(messageOfImportIssue(importIssue('COURT_INVALID', 3))).toBe('3行目: コート番号が不正です');
  });

  it.each([
    [importIssue('COURT_OVER_LIMIT', 5, { courtCount: 4 }), '5行目: コート数（4面）を超えています'],
    [importIssue('ROUND_MISSING', null, { round: 2 }), 'ラウンド2の試合がありません'],
    [importIssue('MISSING_COLUMN', null, { column: 'ペア1' }), '必須の列がありません: ペア1'],
    [
      importIssue('ENCODING_SUSPECT'),
      '文字化けの疑いがあります。ファイルをUTF-8またはExcelのCSVで保存し直してください',
    ],
    [
      importIssue('ROSTER_TOO_LARGE', null, { count: 101, max: 100 }),
      '名簿の上限（100名）を超えています（出場者 101名）。試合表の名前を見直してください',
    ],
    [
      importIssue('ROSTER_TOO_LARGE'),
      '名簿の上限（100名）を超えています（出場者が100名を超えています）。試合表の名前を見直してください',
    ],
  ])('messageOfImportIssue_documentedCase_%#', (issue, expected) => {
    expect(messageOfImportIssue(issue)).toBe(expected);
  });

  it.each([
    'ENCODING_SUSPECT',
    'MISSING_COLUMN',
    'FILE_TOO_LARGE',
    'FILE_UNSUPPORTED',
    'EMPTY_FILE',
    'ROUND_INVALID',
    'ROUND_TOO_LARGE',
    'ROUND_MISSING',
    'COURT_INVALID',
    'COURT_OVER_LIMIT',
    'COURT_DUPLICATE',
    'PAIR_NOT_TWO_NAMES',
    'NAME_INVALID',
    'ROSTER_TOO_LARGE',
    'NAME_DUPLICATE_IN_ROUND',
  ] as const)('messageOfImportIssue_%s_returnsNonEmptyJapaneseMessageWithoutCode', (code) => {
    const message = messageOfImportIssue(importIssue(code, 2, { column: 'ペア1', round: 1, name: '田中', courtCount: 4 }));
    expect(message.length).toBeGreaterThan(0);
    expect(message).not.toContain(code);
  });

  it('messageOfImportIssue_withoutRowNumber_hasNoRowPrefix', () => {
    expect(messageOfImportIssue(importIssue('EMPTY_FILE'))).not.toMatch(/行目/);
  });

  it('messageOfImportIssue_nameDuplicateInRound_namesPlayerAndRound', () => {
    expect(messageOfImportIssue(importIssue('NAME_DUPLICATE_IN_ROUND', 4, { round: 2, name: '佐藤' }))).toBe(
      '4行目: 佐藤 が同じラウンド（R2）に重複しています',
    );
  });
});
