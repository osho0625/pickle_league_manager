import type { ModeOutcome, SelectableMode } from '@/application/admin/mode-service';
import { openDialog, type ActionContext } from '@/presentation/admin/handler-support';
import { messageOfOperationError } from '@/presentation/admin/messages';
import { rememberedMatchScreen } from '@/presentation/admin/screen-memory';
import { hashOfRoute } from '@/presentation/admin/routing';
import { isSettingsDirty } from '@/presentation/admin/settings-form';

/** 練習の画面のハッシュ（練習の下部画面は URL ではなく画面の状態で切り替える）。 */
const PRACTICE_HASH = '#/practice';
/** 交流戦のイベント管理（下部タブバーにない画面）のハッシュ。 */
const EVENTS_HASH = '#/events';
/** 保存できなかったときの通知（画面は切り替わっている。AC-076）。 */
const UNSYNCED_TEXT = '通信できないため、参加者の画面への切り替えは通信が戻ってから反映されます';

/** ログイン中のチームID（未ログインは null）。 */
function teamIdOf(ctx: ActionContext): string | null {
  return ctx.services.session.current()?.teamId.value ?? null;
}

/** そのモードのタブで開く画面のハッシュ。練習は `#/practice`、交流戦と未確定は記憶した下部画面（なければ進行）。 */
function hashOfMode(ctx: ActionContext, mode: SelectableMode): string {
  return mode === 'practice' ? PRACTICE_HASH : hashOfRoute(rememberedMatchScreen(ctx.services.screenMemory, teamIdOf(ctx)));
}

/** 交流戦の設定タブに、保存していない変更があるか。 */
function hasUnsavedSettings(ctx: ActionContext): boolean {
  const { settings } = ctx.ui;
  const snapshot = ctx.snapshot();
  return settings !== null && snapshot !== null && isSettingsDirty(settings.values, snapshot.event);
}

/**
 * 上部タブの操作（`data-action="switch-tab"`）。
 * 画面のモードは保存を待たずに先に切り替わり、保存の結果は通知で知らせる（通信できなくても切り替わる。AC-076）。
 * 交流戦の設定タブに未保存の変更があるときは、モードも画面も変えずに確認（DLG-8）を出す。確認で破棄したときは、確認の確定操作がこの関数を呼び直す。
 * @param ctx 操作の部品
 * @param rawMode 押されたタブのモード（画面の属性の値。練習・交流戦以外なら何もしない）
 */
export function switchTab(ctx: ActionContext, rawMode: string | undefined): void {
  if (rawMode !== 'practice' && rawMode !== 'match') {
    return;
  }
  const { services } = ctx;
  const destination = hashOfMode(ctx, rawMode);
  if (services.mode.current() === rawMode) {
    // 同じタブの再押し: 保存はしない。イベント管理など下部タブバーにない画面にいるときだけ、そのタブの画面へ戻る。
    if (rawMode === 'match' && location.hash === EVENTS_HASH) {
      ctx.navigate(destination);
    }
    return;
  }
  if (services.mode.current() === 'match' && hasUnsavedSettings(ctx)) {
    openDialog(ctx, { kind: 'DLG-8' }, { kind: 'unsaved', destination, mode: rawMode }, '');
    return;
  }
  const saving = services.mode.select(rawMode);
  ctx.navigate(destination);
  void saving.then((outcome) => reportModeOutcome(ctx, outcome));
}

/**
 * ログイン直後・初回の自動選択のあとに、画面の移動先のハッシュを決める。
 * @param ctx 操作の部品
 * @returns 現在のモードのタブの、記憶した下部画面のハッシュ（練習は `#/practice`）
 */
export function entryHash(ctx: ActionContext): string {
  return hashOfMode(ctx, ctx.services.mode.current() === 'practice' ? 'practice' : 'match');
}

/**
 * 保存できていないモードがあれば保存し直す（`online` の通知・15秒ごと）。結果は通知しない（`switchTab` の失敗通知が済んでいるため）。
 * @param ctx 操作の部品
 */
export function retryModeSync(ctx: ActionContext): void {
  const { mode } = ctx.services;
  if (mode.hasUnsynced()) {
    void mode.flush();
  }
}

/**
 * モードの保存結果を通知欄に出す。成功は何も出さない。ログイン画面へ戻る失敗（トークン無効・未ログイン）も出さない。
 * タブの切り替えで起きる `hashchange` は通知を消すため、通知は次の処理（hashchange）のあとに出す。
 * @param ctx 操作の部品
 * @param outcome `ModeService` の保存結果
 */
export function reportModeOutcome(ctx: ActionContext, outcome: ModeOutcome): void {
  if (outcome.ok) {
    return;
  }
  const { message, action } = messageOfOperationError(outcome.error);
  if (action === 'relogin') {
    return;
  }
  const notice = outcome.error.kind === 'Communication' ? { text: UNSYNCED_TEXT, kind: 'info' as const } : { text: message, kind: 'error' as const };
  setTimeout(() => {
    // 待つ間にログアウトした（切り離された保存の結果）なら出さない。
    if (teamIdOf(ctx) !== null) {
      ctx.notify(notice);
    }
  }, 0);
}
