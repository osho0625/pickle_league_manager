import type { BottomScreenMemory, MemoryTab } from '@/application/admin/ports/bottom-screen-memory';
import type { Logger } from '@/shared/logger';

/** localStorage のキー。版数付きにして、形式を変えるときに旧値を無視できるようにする。 */
export const BOTTOM_SCREEN_STORAGE_KEY = 'pickle.admin.bottomScreen.v1';

/** 画面名として受け付ける最大の文字数（これを超える値は壊れた内容として扱う）。 */
const MAX_SCREEN_NAME_LENGTH = 20;

type TeamEntry = Readonly<Partial<Record<MemoryTab, string>>>;

/** 例外から、値を含まない理由の種別（`QuotaExceededError` など）を取り出す。 */
function describeReason(cause: unknown): string {
  return cause instanceof Error ? cause.name : 'Unknown';
}

/** 画面名として使える文字列か（1〜20文字）。 */
function isScreenName(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0 && value.length <= MAX_SCREEN_NAME_LENGTH;
}

/** 保存内容（JSON）をチームIDごとの表にする。形が違えば null（壊れた内容）。 */
function parseRoot(raw: string): ReadonlyMap<string, unknown> | null {
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return null;
  }
  return new Map(Object.entries(value));
}

/** チームの記憶から、そのタブの画面名を取り出す。形が違えば null。 */
function screenOf(entry: unknown, tab: MemoryTab): string | null {
  if (typeof entry !== 'object' || entry === null || Array.isArray(entry)) {
    return null;
  }
  const screen = (entry as Record<string, unknown>)[tab];
  return isScreenName(screen) ? screen : null;
}

/** チームの記憶（オブジェクトのとき）から、画面名が正しいタブだけを残した写しを作る。 */
function sanitizedEntry(entry: unknown): TeamEntry {
  const kept: { practice?: string; match?: string } = {};
  for (const tab of ['practice', 'match'] as const) {
    const screen = screenOf(entry, tab);
    if (screen !== null) {
      kept[tab] = screen;
    }
  }
  return kept;
}

/**
 * `BottomScreenMemory` の localStorage 実装（AC-014・AC-075・AC-077）。
 * `{ "<teamId>": { "practice"?: "<画面名>", "match"?: "<画面名>" } }` のJSONだけを端末に保存する。入力途中の文字・PIN・トークンは保存しない。
 * 壊れた内容は null として扱い削除しない（他チームの記憶を巻き込まない。次の `save` で正しい形に上書きされる）。
 * 保存領域が使えない環境でも例外を出さない。ログには理由の種別だけを出す。
 */
export class LocalStorageBottomScreenMemory implements BottomScreenMemory {
  /**
   * @param storage `window.localStorage`。取得時に例外が出る環境では呼び出し側が null を渡す
   * @param logger ロガー
   */
  constructor(
    private readonly storage: Storage | null,
    private readonly logger: Logger,
  ) {}

  /** 記憶した画面名を返す。未保存・保存領域なし・読み取り失敗・壊れた内容・長すぎる値は null。 */
  load(teamId: string, tab: MemoryTab): string | null {
    const root = this.readRoot();
    return root === null ? null : screenOf(root.get(teamId), tab);
  }

  /** 画面名を保存する（他チーム・他タブの値は保つ）。1〜20文字でない画面名・保存できない環境では何もしない。 */
  save(teamId: string, tab: MemoryTab, screen: string): void {
    if (this.storage === null || !isScreenName(screen)) {
      return;
    }
    const entries = new Map<string, TeamEntry>();
    for (const [id, entry] of this.readRoot() ?? []) {
      entries.set(id, sanitizedEntry(entry));
    }
    entries.set(teamId, { ...entries.get(teamId), [tab]: screen });
    try {
      this.storage.setItem(BOTTOM_SCREEN_STORAGE_KEY, JSON.stringify(Object.fromEntries(entries)));
    } catch (cause) {
      this.logger.warning(`下部画面の記憶の保存に失敗しました（${describeReason(cause)}）`);
    }
  }

  /** 保存内容を読んでチームIDごとの表にする。未保存・保存領域なし・読み取り失敗・壊れた内容は null。 */
  private readRoot(): ReadonlyMap<string, unknown> | null {
    if (this.storage === null) {
      return null;
    }
    try {
      const raw = this.storage.getItem(BOTTOM_SCREEN_STORAGE_KEY);
      if (raw === null) {
        return null;
      }
      const root = parseRoot(raw);
      if (root === null) {
        this.logger.warning('下部画面の記憶の内容が壊れています（形式違い）');
      }
      return root;
    } catch (cause) {
      this.logger.warning(`下部画面の記憶の読み取りに失敗しました（${describeReason(cause)}）`);
      return null;
    }
  }
}
