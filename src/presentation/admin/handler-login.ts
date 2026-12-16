import { describeLogin, resolveSelectedTeamId } from '@/presentation/admin/login-state';
import { LOGIN_SUBMIT_ID, TEAM_SELECTED_ID } from '@/presentation/admin/render-login';
import type { ActionContext } from '@/presentation/admin/handler-support';

/**
 * 送信ボタンの有効・無効と「選択中」の行を、現在の状態（PIN・選んだチーム・一覧・認証）から更新する。
 * 再描画しない（PIN 欄の入力・フォーカスを保つため）。要素が画面になければ何もしない。
 * @param ctx 操作の部品
 */
export function updateLoginSubmit(ctx: ActionContext): void {
  const { services, ui } = ctx;
  const choices = services.teamChoices.model().choices;
  const selectedId = resolveSelectedTeamId(
    choices.map((team) => team.id.value),
    ui.teamIdInput,
  );
  const description = describeLogin(services.session.model(), ctx.now(), ui.pinInput, ui.loginCommunicationError, {
    teamSelected: services.teamChoices.contains(ui.teamIdInput),
    rejected: ui.loginRejected,
  });
  const button = document.getElementById(LOGIN_SUBMIT_ID);
  if (button instanceof HTMLButtonElement) {
    button.disabled = !description.canSubmit;
  }
  const selectedRow = document.getElementById(TEAM_SELECTED_ID);
  if (selectedRow !== null) {
    const selected = choices.find((team) => team.id.value === selectedId);
    selectedRow.textContent = selected === undefined ? '' : `選択中: ${selected.displayName.value}`;
    selectedRow.hidden = selected === undefined;
  }
}

/**
 * チームの選択の変更を反映する。空（案内の行）か、一覧にある値だけを受け付ける（画面の属性が書き換えられても送れないようにする）。
 * @param ctx 操作の部品
 * @param value 選択肢の値（チームID。空は案内の行）
 */
export function selectTeam(ctx: ActionContext, value: string): void {
  if (value !== '' && !ctx.services.teamChoices.contains(value)) {
    return;
  }
  ctx.ui.teamIdInput = value;
  updateLoginSubmit(ctx);
}

/**
 * チーム一覧を読み直す。読み込み中の画面を描いてから、完了を待つ（完了の通知で自動的に描き直される）。
 * @param ctx 操作の部品
 */
export async function reloadTeamChoices(ctx: ActionContext): Promise<void> {
  const done = ctx.services.teamChoices.load();
  ctx.rerender();
  await done;
}
