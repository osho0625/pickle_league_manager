import type { AdminOperationError } from '@/application/admin/admin-operation-error';
import type { ValidationIssue } from '@/domain/common/validation-issue';
import type { ImportIssue } from '@/domain/match-table-import/import-issue';

/** 操作エラーのあと、画面が取る行動。 */
export type ErrorAction = 'relogin' | 'retry' | 'reload' | 'none';

/** 利用者向けの操作エラー表示。 */
export interface OperationErrorMessage {
  readonly message: string;
  readonly action: ErrorAction;
}

const DEFAULT_LOCK_SECONDS = 60;

/**
 * `AdminOperationError` を利用者向けの日本語メッセージと次の行動にする（function-spec-admin-page.md 4）。
 * 内部コード・スタックは文言に含めない（system-requirements.md 6.4）。
 * @param error 操作エラー
 * @returns メッセージと行動
 */
export function messageOfOperationError(error: AdminOperationError): OperationErrorMessage {
  switch (error.kind) {
    case 'NotLoggedIn':
      return { message: 'ログインしていません。PINを入力してください', action: 'relogin' };
    case 'PinRejected':
      return { message: 'PINが確認できませんでした。再度入力してください', action: 'relogin' };
    case 'Locked':
      return {
        message: `PINの入力に複数回失敗したため、${error.retryAfterSeconds ?? DEFAULT_LOCK_SECONDS}秒後に再試行してください`,
        action: 'relogin',
      };
    case 'Validation':
      return { message: '入力内容を確認してください', action: 'none' };
    case 'Conflict':
      return { message: '他の運営者の変更により操作できませんでした。最新の内容を表示しています', action: 'reload' };
    case 'Communication':
      return {
        message: error.serviceSuspected
          ? '保存できませんでした（通信エラー）。サービスが一時停止している可能性があります。もう一度お試しください'
          : '保存できませんでした（通信エラー）。もう一度お試しください',
        action: 'retry',
      };
    case 'ServiceUnavailable':
      return {
        message: error.code === 'PIN_NOT_SET' ? '運営PINが設定されていません' : 'サービスを利用できません。運営の管理者に連絡してください',
        action: 'none',
      };
    case 'Unexpected':
      return { message: '保存できませんでした。もう一度お試しください', action: 'retry' };
  }
}

function numberParam(issue: ValidationIssue, key: string): number | null {
  const value = issue.params?.[key];
  return typeof value === 'number' ? value : null;
}

function rangeMessage(issue: ValidationIssue): string {
  const min = numberParam(issue, 'min');
  const max = numberParam(issue, 'max');
  const unit = issue.field === 'matchMinutes' ? '分' : '';
  if (issue.field === 'courtCount' && min !== null && min > 1) {
    return `試合表で使用中のコートがあるため、${min}面未満にはできません`;
  }
  if (min !== null && max !== null) {
    return `${min}〜${max}${unit}で入力してください`;
  }
  return min === null ? '範囲内で入力してください' : `${min}${unit}以上で入力してください`;
}

function baseIssueMessage(issue: ValidationIssue, fieldLabel: string): string {
  switch (issue.code) {
    case 'OUT_OF_RANGE':
      return rangeMessage(issue);
    case 'TOO_LONG':
      return `${numberParam(issue, 'max') ?? ''}文字以内で入力してください`;
    case 'REQUIRED':
      return '入力してください';
    case 'INVALID_CHAR':
      return '使用できない文字が含まれています';
    case 'RESERVED_WORD':
      return 'OPEN は名前に使えません';
    case 'DUPLICATE':
      return '同じ名前が重複しています';
    case 'INVALID_FORMAT':
      return `${fieldLabel}の形式を確認してください`;
  }
}

/**
 * `ValidationIssue` を欄ごとのエラー文言にする（UC-033）。名簿のように行番号（`params.line`）があれば「N行目: 」を付ける。
 * 使用中コート数を下回るコート数の指摘（`courtCount` の `OUT_OF_RANGE` で下限が2以上）は専用の文言にする。
 * @param issue 検証の指摘
 * @param fieldLabel 欄の表示名（形式エラーの文言に使う）
 * @returns 欄の直下に出す文言
 */
export function messageOfIssue(issue: ValidationIssue, fieldLabel: string): string {
  const line = numberParam(issue, 'line');
  const prefix = line === null ? '' : `${line}行目: `;
  return `${prefix}${baseIssueMessage(issue, fieldLabel)}`;
}

function textParam(issue: ImportIssue, key: string): string {
  const value = issue.params?.[key];
  return value === undefined ? '' : String(value);
}

function importIssueBody(issue: ImportIssue): string {
  switch (issue.code) {
    case 'ENCODING_SUSPECT':
      return '文字化けの疑いがあります。ファイルをUTF-8またはExcelのCSVで保存し直してください';
    case 'MISSING_COLUMN':
      return `必須の列がありません: ${textParam(issue, 'column')}`;
    case 'FILE_TOO_LARGE':
      return 'ファイルが大きすぎます。試合表のファイルを選んでください';
    case 'FILE_UNSUPPORTED':
      return 'このファイルは読み込めません。CSVまたはxlsxの試合表を選んでください';
    case 'EMPTY_FILE':
      return 'ファイルに試合がありません';
    case 'ROUND_INVALID':
      return 'ラウンド番号が不正です';
    case 'ROUND_TOO_LARGE':
      return 'ラウンド番号が大きすぎます（最大30）';
    case 'ROUND_MISSING':
      return `ラウンド${textParam(issue, 'round')}の試合がありません`;
    case 'COURT_INVALID':
      return 'コート番号が不正です';
    case 'COURT_OVER_LIMIT':
      return `コート数（${textParam(issue, 'courtCount')}面）を超えています`;
    case 'COURT_DUPLICATE':
      return '同じラウンドに同じコートの試合があります';
    case 'PAIR_NOT_TWO_NAMES':
      return 'ペアは2名の名前（「・」区切り）で入力してください';
    case 'NAME_INVALID':
      return '名前に使用できない文字が含まれています';
    case 'NAME_NOT_IN_ROSTER':
      return `${textParam(issue, 'name')} は名簿にありません`;
    case 'NAME_DUPLICATE_IN_ROUND':
      return `${textParam(issue, 'name')} が同じラウンド（R${textParam(issue, 'round')}）に重複しています`;
    case 'ROSTER_EMPTY_SKIPPED':
      return '名簿が未登録のため、名前の照合は行いません。設定タブで名簿を登録できます';
  }
}

/**
 * `ImportIssue` を「N行目: 〜」形式の文言にする（UC-015）。行番号がない指摘は本文のみ。
 * @param issue 取込の指摘
 * @returns 一覧に出す文言
 */
export function messageOfImportIssue(issue: ImportIssue): string {
  const prefix = issue.rowNumber === null ? '' : `${issue.rowNumber}行目: `;
  return `${prefix}${importIssueBody(issue)}`;
}
