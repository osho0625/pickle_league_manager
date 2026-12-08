import type { Gender } from '@/domain/practice/gender';
import type { PracticeError } from '@/domain/practice/practice-error';
/** 練習の画面の中の切り替え（ハッシュは増やさず状態で持つ）。 */
export type PracticeView = 'roster' | 'play' | 'settings' | 'standings';
/** CSV の取り込みの結果の表示（追加・飛ばした件数、または読めなかった理由）。 */
export type PracticeImportSummary =
  | { readonly added: number; readonly skipped: number }
  | { readonly error: 'TOO_LARGE' | 'UNREADABLE' };
/**
 * 練習の画面の状態（再描画しても入力が消えないように保持する）。ハンドラが直接更新するため、フィールドは書き換え可能。
 * 記録・同期の状態は作業場（PracticeRecordWorkspace）が持ち、ここには画面だけの状態を置く。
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
  // 対戦設定
  settingsMemberId: string | null;
  settingsError: PracticeError | null;
  // 記録全消去の確認
  clearConfirmOpen: boolean;
  clearBusy: boolean;
  clearFailed: boolean;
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
    clearConfirmOpen: false,
    clearBusy: false,
    clearFailed: false,
  };
}