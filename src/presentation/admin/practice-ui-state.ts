import type { Gender } from '@/domain/practice/gender';
import type { PracticeError } from '@/domain/practice/practice-error';
/** 練習の下部タブバーの並び（左から。4項目: 試合・名簿・対戦設定・QR）。下部タブ・記憶の許可リスト・画面切替操作の許可リストの唯一の定義。 */
export const PRACTICE_VIEWS = ['play', 'roster', 'settings', 'share'] as const;
/** 一時停止中の画面（画面から到達しない。コードは残し、再表示は PRACTICE_VIEWS に足す）。 */
export const SUSPENDED_PRACTICE_VIEWS = ['standings'] as const;
/** 練習の画面の中の切り替え（ハッシュは増やさず状態で持つ）。 */
export type PracticeView = (typeof PRACTICE_VIEWS)[number] | (typeof SUSPENDED_PRACTICE_VIEWS)[number];
/** 開いている練習用モーダル（⚙＝対戦設定、✐＝名前の修正）と対象の人。 */
export type PracticeModal = { readonly kind: 'settings' | 'edit'; readonly memberId: string };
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
  // 対戦設定（settingsMemberId は名簿の⚙で個人設定を開いている人。なければ null）
  settingsMemberId: string | null;
  settingsError: PracticeError | null;
}
/**
 * 開いている練習用モーダルを既存の状態から導く。⚙（settingsMemberId）を優先し、なければ✐（editingMemberId）、どちらもなければ null。
 * @param ui 画面の状態のうち、モーダルの判定に使う2項目
 */
export function activePracticeModal(ui: Pick<PracticeUiState, 'settingsMemberId' | 'editingMemberId'>): PracticeModal | null {
  if (ui.settingsMemberId !== null) {
    return { kind: 'settings', memberId: ui.settingsMemberId };
  }
  if (ui.editingMemberId !== null) {
    return { kind: 'edit', memberId: ui.editingMemberId };
  }
  return null;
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
  };
}