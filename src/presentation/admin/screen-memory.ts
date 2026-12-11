import type { BottomScreenMemory, MemoryTab } from '@/application/admin/ports/bottom-screen-memory';
import type { DisplayMode } from '@/domain/team/display-mode';
import { PRACTICE_VIEWS, type PracticeView } from '@/presentation/admin/practice-ui-state';
import { ADMIN_TAB_ROUTES, type AdminRoute, type MatchScreenRoute } from '@/presentation/admin/routing';

/** 交流戦の記憶がないとき・許可外のときの下部画面。 */
const DEFAULT_MATCH_SCREEN: MatchScreenRoute = 'progress';

/** 練習の記憶がないとき・許可外のときの下部画面。 */
const DEFAULT_PRACTICE_VIEW: PracticeView = 'play';

/**
 * 交流戦で最後に開いていた下部画面を返す（AC-075）。
 * 記憶がない・許可リスト（5タブ）にない値（端末の保存値が書き換えられた場合を含む）・チーム未確定は、既定の進行にする。
 * @param memory 下部画面の記憶
 * @param teamId ログイン中のチームID（未ログインは null）
 * @returns 交流戦の下部画面
 */
export function rememberedMatchScreen(memory: BottomScreenMemory, teamId: string | null): MatchScreenRoute {
  if (teamId === null) {
    return DEFAULT_MATCH_SCREEN;
  }
  const raw = memory.load(teamId, 'match');
  return ADMIN_TAB_ROUTES.find((route) => route === raw) ?? DEFAULT_MATCH_SCREEN;
}

/**
 * 練習で最後に開いていた下部画面を返す（AC-075）。
 * 記憶がない・許可リスト（4画面。`PRACTICE_VIEWS`＝試合・名簿・対戦設定・QR）にない値。成績（一時停止中）を記憶していた端末も既定の試合で開く・チーム未確定は、既定の試合にする。
 * @param memory 下部画面の記憶
 * @param teamId ログイン中のチームID（未ログインは null）
 * @returns 練習の下部画面
 */
export function rememberedPracticeView(memory: BottomScreenMemory, teamId: string | null): PracticeView {
  if (teamId === null) {
    return DEFAULT_PRACTICE_VIEW;
  }
  const raw = memory.load(teamId, 'practice');
  return PRACTICE_VIEWS.find((view) => view === raw) ?? DEFAULT_PRACTICE_VIEW;
}

/** 記憶する対象のタブと画面名。記憶しない状況（モード未確定・events・login・練習以外の route）は null。 */
function screenToRemember(mode: DisplayMode, route: AdminRoute, practiceView: PracticeView): { tab: MemoryTab; screen: string } | null {
  if (mode === 'practice') {
    return route === 'practice' ? { tab: 'practice', screen: practiceView } : null;
  }
  if (mode === 'match') {
    const screen = ADMIN_TAB_ROUTES.find((candidate) => candidate === route);
    return screen === undefined ? null : { tab: 'match', screen };
  }
  return null;
}

/**
 * 現在の下部画面を記憶する。モードが練習なら route が練習のときに `practiceView` を、交流戦なら route が5タブのどれかのときにその route を保存する。
 * 記憶と同じ値のときは書かない（描き直しごとに書き込まない）。モードが未確定・route が events・login のとき、チーム未確定（null）のときは何もしない。
 * このモジュールは状態を持たない（直前の値は記憶側から読む）。
 * @param memory 下部画面の記憶
 * @param teamId ログイン中のチームID（未ログインは null）
 * @param mode 現在の表示モード
 * @param route いま表示する画面
 * @param practiceView 練習の下部画面
 */
export function rememberScreens(memory: BottomScreenMemory, teamId: string | null, mode: DisplayMode, route: AdminRoute, practiceView: PracticeView): void {
  if (teamId === null) {
    return;
  }
  const target = screenToRemember(mode, route, practiceView);
  if (target !== null && memory.load(teamId, target.tab) !== target.screen) {
    memory.save(teamId, target.tab, target.screen);
  }
}
