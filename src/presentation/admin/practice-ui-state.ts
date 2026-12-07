import type { PracticeRemoteFailure } from '@/application/admin/practice/practice-remote-service';
import type { ValidationIssue } from '@/domain/common/validation-issue';
import type { Gender } from '@/domain/practice/gender';
import type { PracticeError } from '@/domain/practice/practice-error';
import type { PracticeSessionId } from '@/domain/practice/practice-session-id';
import type { PracticeSessionSummary } from '@/domain/practice/practice-session-summary';

/** 練習の画面の中の切り替え（ハッシュは増やさず状態で持つ）。 */
export type PracticeView = 'play' | 'roster' | 'settings' | 'standings' | 'sessions';

/** 練習のダイアログの種類と表示に必要な値（PIN の入力・上書きの確認）。 */
export type PracticeDialogProps =
  | { readonly kind: 'PRACTICE-PIN-UPLOAD' }
  | { readonly kind: 'PRACTICE-PIN-DELETE'; readonly sessionName: string; readonly sessionDate: string }
  | { readonly kind: 'PRACTICE-OVERWRITE'; readonly sessionName: string };

/** ダイアログの確定で何をするか。 */
export type PracticeDialogContext =
  | { readonly kind: 'upload' }
  | { readonly kind: 'delete'; readonly id: PracticeSessionId }
  | { readonly kind: 'overwrite'; readonly id: PracticeSessionId };

/** CSV の取り込みの結果の表示（追加・飛ばした件数、または読めなかった理由）。 */
export type PracticeImportSummary =
  | { readonly added: number; readonly skipped: number }
  | { readonly error: 'TOO_LARGE' | 'UNREADABLE' | 'NO_SESSION' };

/** アップロード済みの練習会の一覧の状態。 */
export interface PracticeRemoteListState {
  status: 'Idle' | 'Loading' | 'Loaded' | 'Failed';
  sessions: readonly PracticeSessionSummary[];
  failure: PracticeRemoteFailure | null;
}

/**
 * 練習の画面の状態（再描画しても入力が消えないように保持する）。ハンドラが直接更新するため、フィールドは書き換え可能。
 * `dialogPin` は PIN 入力欄の値で、確定の直前に取り出して空にする（保持しない）。
 */
export interface PracticeUiState {
  view: PracticeView;
  // 名簿
  memberNameInput: string;
  memberGenderInput: Gender;
  rosterError: PracticeError | null;
  editingMemberId: string | null;
  editNameInput: string;
  editGenderInput: Gender;
  editError: PracticeError | null;
  importSummary: PracticeImportSummary | null;
  // 試合
  courtCountInput: string;
  swapMode: boolean;
  swapFirst: string | null;
  roundError: PracticeError | null;
  // 設定
  settingsMemberId: string | null;
  settingsError: PracticeError | null;
  // 練習会
  sessionNameInput: string;
  sessionDateInput: string;
  sessionInfoError: ValidationIssue | null;
  carryRoster: boolean;
  remote: PracticeRemoteListState;
  // ダイアログ
  dialog: PracticeDialogProps | null;
  dialogContext: PracticeDialogContext | null;
  dialogPin: string;
  dialogError: string | null;
  dialogBusy: boolean;
}

/** 練習の画面の初期状態。呼ぶたびに新しいオブジェクトを返す。 */
export function createPracticeUiState(): PracticeUiState {
  return {
    view: 'play',
    memberNameInput: '',
    memberGenderInput: 'UNSET',
    rosterError: null,
    editingMemberId: null,
    editNameInput: '',
    editGenderInput: 'UNSET',
    editError: null,
    importSummary: null,
    courtCountInput: '',
    swapMode: false,
    swapFirst: null,
    roundError: null,
    settingsMemberId: null,
    settingsError: null,
    sessionNameInput: '',
    sessionDateInput: '',
    sessionInfoError: null,
    carryRoster: true,
    remote: { status: 'Idle', sessions: [], failure: null },
    dialog: null,
    dialogContext: null,
    dialogPin: '',
    dialogError: null,
    dialogBusy: false,
  };
}

/**
 * 開いている練習会が変わるとき（`startNew`・`open`・`importRemote`）に、別の練習会の人の ID などを持ち越さないよう、
 * 練習会に紐づく状態（入れ替え・修正中の人・設定を開いている人・各エラー・取込結果・ダイアログ・入力欄）を初期化する。
 * 画面の切り替え（`view`）・名簿を引き継ぐかの選択・アップロード済みの一覧は保つ。
 * @param state 初期化する状態（その場で書き換える）
 */
export function resetOnSessionChange(state: PracticeUiState): void {
  const fresh = createPracticeUiState();
  Object.assign(state, fresh, { view: state.view, carryRoster: state.carryRoster, remote: state.remote });
}
