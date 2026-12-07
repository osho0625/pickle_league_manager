import type { AdminOperationError } from '@/application/admin/admin-operation-error';
import type { ValidationIssue } from '@/domain/common/validation-issue';
import { Roster } from '@/domain/event/roster';
import type { ImportIssue } from '@/domain/match-table-import/import-issue';

/** 操作エラーのあと、画面が取る行動。 */
export type ErrorAction = 'relogin' | 'retry' | 'reload' | 'none';

/** 利用者向けの操作エラー表示。 */
export interface OperationErrorMessage {
  readonly message: string;
  readonly action: ErrorAction;
}

const DEFAULT_LOCK_SECONDS = 60;

/** 競合（`Conflict`）の汎用文言。専用文言を選べないとき（コードなし・付加情報なし）に使う。 */
const GENERIC_CONFLICT_MESSAGE = '他の運営者の変更により操作できませんでした。最新の内容を表示しています';

/** 名前変更の拒否で、先頭のラウンドのほかにもあるときの追記（例:「（ほか2ラウンド）」）。 */
function moreRoundsText(rounds: readonly number[]): string {
  return rounds.length > 1 ? `（ほか${rounds.length - 1}ラウンド）` : '';
}

/**
 * 競合の文言。名前変更の拒否（重複・欠席・名簿が上限）は専用の文言にし、それ以外と、付加情報が無い・形が不正な場合は汎用文言にする。
 * 内部コード・スタック・SQL のエラー文は含めない（system-requirements.md 6.4）。
 */
function conflictMessageOf(error: AdminOperationError): string {
  const conflict = error.conflict;
  const first = conflict?.rounds[0];
  switch (error.code) {
    case 'NAME_ALREADY_IN_ROUND':
      return conflict === undefined || first === undefined
        ? GENERIC_CONFLICT_MESSAGE
        : `R${first} にはすでに${conflict.name}さんがいます${moreRoundsText(conflict.rounds)}`;
    case 'NAME_ABSENT_IN_ROUND':
      return conflict === undefined || first === undefined
        ? GENERIC_CONFLICT_MESSAGE
        : `${conflict.name}さんはR${first}で欠席として記録されています${moreRoundsText(conflict.rounds)}`;
    case 'ROSTER_FULL':
      return `名簿がいっぱい（${Roster.MAX_MEMBERS}名）のため、新しい名前に変更できません。試合表・名簿は変わっていません`;
    default:
      return GENERIC_CONFLICT_MESSAGE;
  }
}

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
    case 'TokenRejected':
      return { message: 'ログインの有効期限が切れました。もう一度ログインしてください', action: 'relogin' };
    case 'Locked':
      return {
        message: `PINの入力に複数回失敗したため、${error.retryAfterSeconds ?? DEFAULT_LOCK_SECONDS}秒後に再試行してください`,
        action: 'relogin',
      };
    case 'Validation':
      return { message: '入力内容を確認してください', action: 'none' };
    case 'Conflict':
      return { message: conflictMessageOf(error), action: 'reload' };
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

/** クライアントが組み立てた内部の値の誤り（名簿・枠の形式など）と、未知の欄に使う汎用文言。 */
const GENERIC_INPUT_ERROR = '入力内容に誤りがあります（再読み込みしてやり直してください）';

/** 指摘の `code` だけで文言を選ぶ欄（運営が入力する欄と、サーバーが同じ名前で返す欄）。これ以外の欄は汎用文言にする。 */
const CODE_MESSAGE_FIELDS: ReadonlySet<string> = new Set([
  'eventName',
  'teamName',
  'team1Name',
  'team2Name',
  'playerName',
  'name',
  'startTime',
  'matchMinutes',
  'courtCount',
  'currentRound',
]);

/**
 * 名簿が上限を超えたときの文言。取込前の検証（`ROSTER_TOO_LARGE`）とサーバーの拒否で同じ文言にする。
 * @param count 出場者の人数。分からなければ null
 */
function rosterTooLargeMessage(count: number | null): string {
  const detail = count === null ? `出場者が${Roster.MAX_MEMBERS}名を超えています` : `出場者 ${count}名`;
  return `名簿の上限（${Roster.MAX_MEMBERS}名）を超えています（${detail}）。試合表の名前を見直してください`;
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
 * `ValidationIssue` を欄ごとのエラー文言にする（UC-033）。
 * 使用中コート数を下回るコート数の指摘（`courtCount` の `OUT_OF_RANGE` で下限が2以上）は専用の文言にする。
 * `roster` の `TOO_LONG` は取込前の検証と同じ「名簿の上限」の文言にする。
 * `roster` のその他の指摘・`slots`・`previousAbsentFromRound`・未知の欄は、内部の項目名を出さず汎用文言にする。
 * @param issue 検証の指摘
 * @param fieldLabel 欄の表示名（形式エラーの文言に使う）
 * @returns 欄の直下に出す文言
 */
export function messageOfIssue(issue: ValidationIssue, fieldLabel: string): string {
  if (issue.field === 'roster' && issue.code === 'TOO_LONG') {
    return rosterTooLargeMessage(numberParam(issue, 'count'));
  }
  if (!CODE_MESSAGE_FIELDS.has(issue.field)) {
    return GENERIC_INPUT_ERROR;
  }
  return baseIssueMessage(issue, fieldLabel);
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
    case 'ROSTER_TOO_LARGE': {
      const count = issue.params?.count;
      return rosterTooLargeMessage(typeof count === 'number' ? count : null);
    }
    case 'NAME_DUPLICATE_IN_ROUND':
      return `${textParam(issue, 'name')} が同じラウンド（R${textParam(issue, 'round')}）に重複しています`;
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
