import type { SelectableMode } from '@/application/admin/mode-service';
import type { ImportPreview } from '@/application/admin/match-table-import-service';
import type { ValidationIssue } from '@/domain/common/validation-issue';
import type { EventSnapshot } from '@/domain/event/event-snapshot';
import type { SlotRef } from '@/domain/match-table/slot-ref';
import type { DialogProps } from '@/presentation/admin/render-dialog';
import { createPracticeUiState, type PracticeUiState } from '@/presentation/admin/practice-ui-state';
import type { ImportViewState } from '@/presentation/admin/render-import';
import type { SettingsFormValues } from '@/presentation/admin/settings-form';

/** 画面の上に出す、操作結果の通知。 */
export interface AdminNotice {
  readonly text: string;
  readonly kind: 'ok' | 'error' | 'info';
}

/** A-SETTINGS の入力中の状態（再描画しても入力が消えないように保持する）。 */
export interface SettingsUiState {
  /** この入力のもとになったイベント。イベントが変わったら作り直す。 */
  readonly eventId: string;
  /** 入力を始めたときのイベントの `revision`（他の運営者の変更の検知用）。 */
  readonly baseRevision: number;
  readonly values: SettingsFormValues;
  readonly issues: Readonly<Record<string, readonly ValidationIssue[]>>;
  readonly statusText: string;
}

/** ダイアログが開いている間、確定時に必要な対象（描画には使わない）。 */
export type DialogContext =
  | { readonly kind: 'import'; readonly preview: ImportPreview }
  | { readonly kind: 'jump'; readonly target: number }
  | { readonly kind: 'make-current'; readonly eventId: string; readonly eventName: string }
  | { readonly kind: 'slot'; readonly ref: SlotRef }
  | { readonly kind: 'rename-scope'; readonly ref: SlotRef; readonly newName: string }
  | { readonly kind: 'create-event'; readonly eventId: string }
  /** `mode` があるときは、確定で移動せず上部タブの切り替え（そのモード）を行う。 */
  | { readonly kind: 'unsaved'; readonly destination: string; readonly mode?: SelectableMode }
  | { readonly kind: 'logout-pending' };

/** 運営ページの画面の状態。描画の入力になり、ハンドラが更新する。 */
export interface AdminUiState {
  /**
   * ログイン画面で選んでいるチームのID（空は案内の行）。
   * 直近にログインしたチームのIDを初期値にし、一覧にあるときだけ選択状態として使う。
   */
  teamIdInput: string;
  pinInput: string;
  showPin: boolean;
  loginCommunicationError: boolean;
  /** 直前のログインがチームID・PINの不一致で拒否されたか。 */
  loginRejected: boolean;
  editRound: number | null;
  busy: boolean;
  busyRef: SlotRef | null;
  editStatusText: string;
  notice: AdminNotice | null;
  importPreview: ImportPreview | null;
  importState: ImportViewState;
  /** 取込を確定した直後に表示する結果（ラウンド数と出場者数）。 */
  importResult: { rounds: number; rosterCount: number } | null;
  /** OPEN 化の Undo で、他の操作で変わっていた枠を戻せなかったか（通知を1件にまとめるために立てる）。 */
  undoSkipped: boolean;
  settings: SettingsUiState | null;
  reviewing: EventSnapshot | null;
  dialog: DialogProps | null;
  dialogContext: DialogContext | null;
  /** ダイアログを閉じたあとにフォーカスを戻す要素の目印。 */
  returnFocusKey: string | null;
  /** 練習の画面の入力・状態（ログイン前から使う。交流戦の状態とは独立）。 */
  practice: PracticeUiState;
}

/**
 * 画面の状態の初期値を作る。
 * @returns 初期状態（ログイン前・何も選択していない）
 */
export function createAdminUiState(): AdminUiState {
  return {
    teamIdInput: '',
    pinInput: '',
    showPin: false,
    loginCommunicationError: false,
    loginRejected: false,
    editRound: null,
    busy: false,
    busyRef: null,
    editStatusText: '',
    notice: null,
    importPreview: null,
    importState: 'idle',
    importResult: null,
    undoSkipped: false,
    settings: null,
    reviewing: null,
    dialog: null,
    dialogContext: null,
    returnFocusKey: null,
    practice: createPracticeUiState(),
  };
}
