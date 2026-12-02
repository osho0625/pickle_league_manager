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

  it('messageOfIssue_withLineParam_prefixesLineNumber', () => {
    expect(messageOfIssue(issue('team1', 'DUPLICATE', { line: 3, name: '山田' }), 'チーム1の名簿')).toBe('3行目: 同じ名前が重複しています');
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
    [importIssue('NAME_NOT_IN_ROSTER', 7, { name: '山田' }), '7行目: 山田 は名簿にありません'],
    [
      importIssue('ROSTER_EMPTY_SKIPPED'),
      '名簿が未登録のため、名前の照合は行いません。設定タブで名簿を登録できます',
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
    'NAME_NOT_IN_ROSTER',
    'NAME_DUPLICATE_IN_ROUND',
    'ROSTER_EMPTY_SKIPPED',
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
