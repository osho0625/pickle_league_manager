import { DomainValidationError } from '@/domain/errors/domain-errors';
import { effectiveGender } from '@/domain/practice/gender';
import type { MatchupRules } from '@/domain/practice/matchup-rules';
import type { MemberId } from '@/domain/practice/member-id';
import type { MemberSetting } from '@/domain/practice/member-settings';
import { PAIR_KINDS } from '@/domain/practice/pair-kind';
import type { PairKind } from '@/domain/practice/pair-kind';
import type { PlayDate } from '@/domain/practice/play-date';
import type { PracticeRecord } from '@/domain/practice/practice-record';
import type { PracticeRound } from '@/domain/practice/practice-round';
import type { PracticeSession } from '@/domain/practice/practice-session';
import type { RoundPlan } from '@/domain/practice/round-plan';

/** ペア決めの対象になる1人（性別は未設定を男に置き換え済み。設定は相互化済みで、参加者に含まれる人だけを参照する）。 */
export interface PairingParticipant {
  readonly id: MemberId;
  readonly gender: 'MALE' | 'FEMALE';
  readonly allowedPairKinds: readonly PairKind[];
  readonly avoidPair: readonly MemberId[];
  readonly avoidOpponent: readonly MemberId[];
  readonly fixedPartner: MemberId | null;
}

/** ペア決めの入力（純粋なデータ）。 */
export interface PairingContext {
  /** 名簿の追加順（人の並びの基準）。 */
  readonly participants: readonly PairingParticipant[];
  readonly courtCount: number;
  readonly matchupRules: MatchupRules;
  /** メンバーID.value → 試合数の窓の中での出場回数。 */
  readonly windowGames: ReadonlyMap<string, number>;
  /** メンバーID.value → これまでの全試合数。 */
  readonly totalGames: ReadonlyMap<string, number>;
  /** 直前のラウンドに参加者でなかった人。 */
  readonly newcomers: readonly MemberId[];
  /** `pairKey` → これまでにペアだった回数。 */
  readonly pairCounts: ReadonlyMap<string, number>;
  /** `pairKey` → これまでに敵側だった回数。 */
  readonly opponentCounts: ReadonlyMap<string, number>;
  /** 作り直しのときだけ。直前の配置（これと同じものを避ける）。 */
  readonly previous: RoundPlan | null;
}

/** 名簿から外れた人に使う設定（3種類すべて許可・相手の指定なし）。 */
const DEFAULT_SETTING: MemberSetting = { allowedPairKinds: PAIR_KINDS, avoidPair: [], avoidOpponent: [], fixedPartner: null };

/** 2人の組の鍵（「小さいID-大きいID」）。 */
export function pairKey(a: string, b: string): string {
  return a < b ? `${a}-${b}` : `${b}-${a}`;
}

function increment<K>(map: Map<K, number>, key: K): void {
  map.set(key, (map.get(key) ?? 0) + 1);
}

function toValues(ids: readonly MemberId[]): ReadonlySet<string> {
  return new Set(ids.map((id) => id.value));
}

/** 試合数の窓の開始（最後に「前のラウンドにいなかった人」が現れたラウンドの位置）。 */
function windowStart(history: readonly PracticeRound[]): number {
  let start = 0;
  for (let r = 1; r < history.length; r += 1) {
    const before = toValues((history[r - 1] as PracticeRound).participants);
    if ((history[r] as PracticeRound).participants.some((id) => !before.has(id.value))) {
      start = r;
    }
  }
  return start;
}

function countGames(rounds: readonly PracticeRound[], ids: readonly MemberId[]): Map<string, number> {
  const games = new Map<string, number>(ids.map((id) => [id.value, 0]));
  for (const round of rounds) {
    for (const id of round.playing()) {
      if (games.has(id.value)) {
        increment(games, id.value);
      }
    }
  }
  return games;
}

function countRepeats(history: readonly PracticeRound[]): { pairs: Map<string, number>; opponents: Map<string, number> } {
  const pairs = new Map<string, number>();
  const opponents = new Map<string, number>();
  for (const match of history.flatMap((round) => round.matches)) {
    increment(pairs, pairKey(match.pairA[0].value, match.pairA[1].value));
    increment(pairs, pairKey(match.pairB[0].value, match.pairB[1].value));
    for (const a of match.pairA) {
      for (const b of match.pairB) {
        increment(opponents, pairKey(a.value, b.value));
      }
    }
  }
  return { pairs, opponents };
}

/** `ids` に含まれる人だけを残す。 */
function within(ids: readonly MemberId[], keep: ReadonlySet<string>): readonly MemberId[] {
  return ids.filter((id) => keep.has(id.value));
}

function participantOf(session: PracticeSession, id: MemberId, setting: MemberSetting, keep: ReadonlySet<string>): PairingParticipant {
  const member = session.roster.find(id);
  if (member === undefined) {
    throw new DomainValidationError([{ field: 'participants', code: 'INVALID_FORMAT' }]);
  }
  return {
    id,
    gender: effectiveGender(member.gender),
    allowedPairKinds: setting.allowedPairKinds,
    avoidPair: within(setting.avoidPair, keep),
    avoidOpponent: within(setting.avoidOpponent, keep),
    fixedPartner: setting.fixedPartner !== null && keep.has(setting.fixedPartner.value) ? setting.fixedPartner : null,
  };
}

function assemble(
  session: PracticeSession,
  ids: readonly MemberId[],
  history: readonly PracticeRound[],
  newcomers: readonly MemberId[],
  previous: RoundPlan | null,
  useSettings: (id: MemberId) => MemberSetting,
): PairingContext {
  const keep = toValues(ids);
  const windowRounds = newcomers.length > 0 ? [] : history.slice(windowStart(history));
  const repeats = countRepeats(history);
  return {
    participants: ids.map((id) => participantOf(session, id, useSettings(id), keep)),
    courtCount: session.courtCount,
    matchupRules: session.matchupRules,
    windowGames: countGames(windowRounds, ids),
    totalGames: countGames(history, ids),
    newcomers,
    pairCounts: repeats.pairs,
    opponentCounts: repeats.opponents,
    previous,
  };
}

/** 参加者だけを対象に、記録（今日のラウンドの履歴）からペア決めの入力を作る。 */
function assembleFromRecord(
  record: PracticeRecord,
  ids: readonly MemberId[],
  history: readonly PracticeRound[],
  newcomers: readonly MemberId[],
  previous: RoundPlan | null,
  courtCount: number,
): PairingContext {
  const keep = toValues(ids);
  const windowRounds = newcomers.length > 0 ? [] : history.slice(windowStart(history));
  const repeats = countRepeats(history);
  return {
    participants: ids.map((id) => {
      const member = record.roster.find(id);
      if (member === undefined) {
        throw new DomainValidationError([{ field: 'participants', code: 'INVALID_FORMAT' }]);
      }
      const setting = record.settings.effective(id, keep);
      return { id, gender: effectiveGender(member.gender), ...setting };
    }),
    courtCount,
    matchupRules: record.matchups,
    windowGames: countGames(windowRounds, ids),
    totalGames: countGames(history, ids),
    newcomers,
    pairCounts: repeats.pairs,
    opponentCounts: repeats.opponents,
    previous,
  };
}
/** `PracticeRecord` からペア決めの入力を作る（T-021。履歴は `playDate == today` のラウンドだけ。アルゴリズムは変更なし）。 */
export const RecordPairingContextBuilder = {
  /**
   * 次のラウンドを作る入力。参加者は `Participating` の人だけ。
   * @param record 練習の記録
   * @param today 今日（JST）
   * @param courtCount コート数
   */
  forNextRound(record: PracticeRecord, today: PlayDate, courtCount: number): PairingContext {
    const history = record.roundsOf(today);
    const latest = history[history.length - 1];
    const ids = record.roster.participants().map((member) => member.id);
    const before = latest === undefined ? new Set<string>() : toValues(latest.participants);
    const newcomers = latest === undefined ? [] : ids.filter((id) => !before.has(id.value));
    return assembleFromRecord(record, ids, history, newcomers, null, courtCount);
  },
  /**
   * 今日の最新ラウンドを作り直す入力。参加者は最新ラウンドの参加者、履歴は最新を除く。
   * @returns 今日のラウンドがなければ null
   */
  forRedo(record: PracticeRecord, today: PlayDate, courtCount: number): PairingContext | null {
    const rounds = record.roundsOf(today);
    const latest = rounds[rounds.length - 1];
    if (latest === undefined) {
      return null;
    }
    const history = rounds.slice(0, -1);
    const beforeLatest = history[history.length - 1];
    const prior = beforeLatest === undefined ? null : toValues(beforeLatest.participants);
    const newcomers = prior === null ? [] : latest.participants.filter((id) => !prior.has(id.value));
    const previous: RoundPlan = {
      matches: latest.matches.map((match) => ({ pairA: match.pairA, pairB: match.pairB })),
      resting: latest.resting,
    };
    return assembleFromRecord(record, latest.participants, history, newcomers, previous, courtCount);
  },
} as const;
/** `PracticeSession`（旧練習会。T-138 で削除）からペア決めの入力を作る（読み取りのみ）。 */
export const PairingContextBuilder = {
  /**
   * 次のラウンドを作る入力。履歴は全ラウンド。最初のラウンドは全員が同じ状態（AC-012）。
   * @param session 練習会
   */
  forNextRound(session: PracticeSession): PairingContext {
    const latest = session.latestRound();
    const before = latest === undefined ? new Set<string>() : toValues(latest.participants);
    const newcomers = latest === undefined ? [] : session.participants.filter((id) => !before.has(id.value));
    return assemble(session, session.participants, session.rounds, newcomers, null, (id) => session.settings.get(id));
  },

  /**
   * 最新ラウンドを作り直す入力。参加者は最新ラウンドの参加者（AC-036）で、履歴は最新を除く。
   * 削除済みの人は名簿の記録から性別を取り、設定は既定値にする。
   * @param session 練習会
   * @returns ラウンドがなければ null
   */
  forRedo(session: PracticeSession): PairingContext | null {
    const latest = session.latestRound();
    if (latest === undefined) {
      return null;
    }
    const history = session.rounds.slice(0, -1);
    const beforeLatest = history[history.length - 1];
    const prior = beforeLatest === undefined ? null : toValues(beforeLatest.participants);
    const newcomers = prior === null ? [] : latest.participants.filter((id) => !prior.has(id.value));
    const previous: RoundPlan = {
      matches: latest.matches.map((match) => ({ pairA: match.pairA, pairB: match.pairB })),
      resting: latest.resting,
    };
    return assemble(session, latest.participants, history, newcomers, previous, (id) =>
      session.roster.find(id)?.active === true ? session.settings.get(id) : DEFAULT_SETTING,
    );
  },
} as const;
