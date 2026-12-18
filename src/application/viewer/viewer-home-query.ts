import type { EventSnapshot } from '@/domain/event/event-snapshot';
import type { PlayerName } from '@/domain/names/player-name';
import type { NextMatchFinder } from '@/domain/query/next-match-finder';
import type { NextMatchResult } from '@/domain/query/next-match-result';
import type { RoundOverview } from '@/domain/query/round-overview';
import type { RoundOverviewBuilder } from '@/domain/query/round-overview-builder';
import type { ParticipantRound } from '@/domain/query/participant-round';
import { RoundNumber } from '@/domain/schedule/round-number';
import type { TimeOfDay } from '@/domain/schedule/time-of-day';
import {
  resolveRoundNavigation,
  settlePinnedRound,
  type PinnedRounds,
  type RoundNavigation,
} from '@/application/viewer/round-navigation';

/** 「今ここ」の表示用データ。未開始か、進行中のラウンドとその開始時刻。 */
export type CurrentRoundView =
  | { readonly kind: 'NotStarted' }
  | { readonly kind: 'Round'; readonly round: RoundNumber; readonly startTime: TimeOfDay };

/** 画面共通のヘッダー・フッター用データ。 */
export interface HeaderInfo {
  /** 表示用ラベル（`チーム名 VS チーム名`）。 */
  readonly teamLabel: string;
  readonly team1Name: string;
  readonly team2Name: string;
  readonly currentRound: CurrentRoundView;
  /** 試合表の最終更新時刻（フッターの「試合表更新」）。試合表が未登録なら null。 */
  readonly matchTableUpdatedAt: Date | null;
  /** 試合表が登録済みか。 */
  readonly hasMatchTable: boolean;
}

/** 自分の試合の基準ラウンドの種類。未開始は最初の出場、開始後は現在ラウンド。 */
export type RoundBaseKind = 'FirstMatch' | 'CurrentRound';

/** V-HOME のラウンドカード（表示ラウンド1つ分の予定と切替の動作）。名前が試合表に無い・試合表が無いときは持たない（null）。 */
export interface HomeRoundCard {
  /** 基準の種類。未開始＝最初の出場（FirstMatch）、開始後＝現在ラウンド（CurrentRound）。戻るボタンの文言の出し分けに使う。 */
  readonly baseKind: RoundBaseKind;
  /** 表示ラウンドの予定（固定表示があればそのラウンド）。 */
  readonly entry: ParticipantRound;
  /** 表示ラウンド・前後・戻るの移動先。描画側では再計算しない。 */
  readonly navigation: RoundNavigation;
}

/** V-HOME の選択状態。名前が未選択か、選択済みで判定結果とラウンドカードを持つか。 */
export type HomeSelection =
  | { readonly kind: 'NoSelection' }
  | {
      readonly kind: 'Selected';
      readonly name: PlayerName;
      readonly result: NextMatchResult;
      /** 名前が試合表に無い・試合表が無いときは null。 */
      readonly roundCard: HomeRoundCard | null;
    };

/** V-HOME（自分の試合）の表示用データ。 */
export interface HomeView extends HeaderInfo {
  readonly selection: HomeSelection;
}

/** V-ROUND（現在ラウンド）の表示用データ。試合表が未登録なら `overview`・`navigation` は null。 */
export interface RoundView extends HeaderInfo {
  /** 試合表のラウンド数（未登録は 0）。 */
  readonly roundCount: number;
  /** コート数（イベント設定の値。試合表が未登録でも、使用コートが少なくても設定の値）。 */
  readonly courtCount: number;
  /** 現在ラウンドが未開始か（基準はラウンド1）。 */
  readonly isNotStarted: boolean;
  /** 表示ラウンド1つ分。 */
  readonly overview: RoundOverview | null;
  /** 表示ラウンドと前後・戻るの動作。 */
  readonly navigation: RoundNavigation | null;
}

/** V-PICK の名前1件。 */
export interface PickerName {
  readonly name: PlayerName;
  readonly isSelected: boolean;
}

/** V-PICK（名前選択）の表示用データ。 */
export interface PickerView {
  /** 名簿の全員（保存順。欠席者を含む）。 */
  readonly names: readonly PickerName[];
  /** 名簿が空か（「名簿が登録されていません」を出す）。 */
  readonly rosterEmpty: boolean;
}

/**
 * スナップショットと選択名から、画面ごとの表示用データを組み立てる（取得・保存・日本語の整形は行わない）。
 * 状態を持たず、同じ入力には常に同じ出力を返す。
 */
export class ViewerHomeQuery {
  constructor(
    private readonly finder: NextMatchFinder,
    private readonly overviewBuilder: RoundOverviewBuilder,
  ) {}

  /**
   * V-HOME の表示用データを作る。
   * @param snapshot 取得済みのイベントと試合表
   * @param selected 選択中の名前。未選択なら null
   * @param pinnedRound 固定表示しているラウンド。固定なしは null（基準ラウンドを表示）
   * @returns 未選択なら `NoSelection`、選択済みなら次の試合・休憩の判定結果と、表示ラウンドのカード（前後・戻るの動作つき）
   */
  buildHome(snapshot: EventSnapshot, selected: PlayerName | null, pinnedRound: number | null = null): HomeView {
    const header = this.buildHeader(snapshot);
    if (selected === null) {
      return { ...header, selection: { kind: 'NoSelection' } };
    }
    const result = this.finder.find(snapshot, selected);
    const roundCard = this.buildRoundCard(snapshot, selected, result, pinnedRound);
    return { ...header, selection: { kind: 'Selected', name: selected, result, roundCard } };
  }

  /**
   * V-ROUND の表示用データを作る。
   * @param snapshot 取得済みのイベントと試合表
   * @param pinnedRound 固定表示しているラウンド。固定なしは null（現在ラウンドを表示）
   * @returns 表示ラウンド1つ分と前後切替の動作。試合表が未登録なら `overview`・`navigation` は null
   */
  buildRound(snapshot: EventSnapshot, pinnedRound: number | null = null): RoundView {
    const roundCount = snapshot.roundCount();
    const header = {
      ...this.buildHeader(snapshot),
      roundCount,
      courtCount: snapshot.event.settings.courtCount,
      isNotStarted: snapshot.event.currentRound.isNotStarted(),
    };
    const baseRound = this.baseOfRound(snapshot);
    if (baseRound === null) {
      return { ...header, overview: null, navigation: null };
    }
    const navigation = resolveRoundNavigation({ baseRound, pinnedRound, roundCount });
    const overview = this.overviewBuilder.buildRound(snapshot, RoundNumber.of(navigation.displayRound));
    return { ...header, overview, navigation };
  }

  /**
   * 固定表示を、画面の基準に照らして持ち越してよい値にそろえる（基準と同じになった固定は解除する）。
   * @param snapshot 取得済みのイベントと試合表
   * @param selected 選択中の名前。未選択・名前が試合表に無いときは自分の試合の固定を解除する
   * @param pinned 画面ごとの固定表示
   * @returns 整理した固定表示。変化が無ければ `pinned` と同じオブジェクト
   */
  settlePins(snapshot: EventSnapshot, selected: PlayerName | null, pinned: PinnedRounds): PinnedRounds {
    const round = settlePinnedRound({ baseRound: this.baseOfRound(snapshot), pinnedRound: pinned.round, roundCount: snapshot.roundCount() });
    const home = this.settleHomePin(snapshot, selected, pinned.home);
    return round === pinned.round && home === pinned.home ? pinned : { home, round };
  }

  /** 自分の試合の固定表示を整理する。基準は `NextMatchResult.base`、範囲はその人のラウンド数。 */
  private settleHomePin(snapshot: EventSnapshot, selected: PlayerName | null, pinnedHome: number | null): number | null {
    if (selected === null || pinnedHome === null) {
      return null;
    }
    const { base } = this.finder.find(snapshot, selected);
    if (base === null) {
      return null;
    }
    return settlePinnedRound({
      baseRound: base.round.value,
      pinnedRound: pinnedHome,
      roundCount: this.finder.scheduleOf(snapshot, selected).length,
    });
  }

  /**
   * V-PICK の表示用データを作る。
   * @param snapshot 取得済みのイベントと試合表
   * @param selected 選択中の名前。未選択なら null
   * @returns 名簿の全員を保存順に並べた1つの一覧。名簿が空なら `rosterEmpty` が true
   */
  buildPicker(snapshot: EventSnapshot, selected: PlayerName | null): PickerView {
    const { roster } = snapshot.event;
    return {
      names: roster.allNames().map((name) => ({ name, isSelected: selected !== null && name.equals(selected) })),
      rosterEmpty: roster.isEmpty(),
    };
  }

  /** 自分の試合のラウンドカードを作る。名前が試合表に無い（試合表なしを含む）ときは null。 */
  private buildRoundCard(
    snapshot: EventSnapshot,
    selected: PlayerName,
    result: NextMatchResult,
    pinnedRound: number | null,
  ): HomeRoundCard | null {
    if (result.base === null) {
      return null;
    }
    const schedule = this.finder.scheduleOf(snapshot, selected);
    if (schedule.length === 0) {
      return null;
    }
    const navigation = resolveRoundNavigation({ baseRound: result.base.round.value, pinnedRound, roundCount: schedule.length });
    const entry = schedule[navigation.displayRound - 1];
    if (entry === undefined) {
      return null;
    }
    return { baseKind: result.status === 'Waiting' ? 'FirstMatch' : 'CurrentRound', entry, navigation };
  }

  /** V-ROUND の基準ラウンド（唯一の定義）。試合表が無ければ null、未開始はラウンド1。 */
  private baseOfRound(snapshot: EventSnapshot): number | null {
    return snapshot.roundCount() >= 1 ? Math.max(snapshot.event.currentRound.toInt(), 1) : null;
  }

  /** 画面共通のヘッダー用データを作る。 */
  private buildHeader(snapshot: EventSnapshot): HeaderInfo {
    const { teamNames, currentRound, matchTableUpdatedAt } = snapshot.event;
    const round = currentRound.roundNumber();
    return {
      teamLabel: teamNames.label(),
      team1Name: teamNames.team1.value,
      team2Name: teamNames.team2.value,
      currentRound: round === null ? { kind: 'NotStarted' } : { kind: 'Round', round, startTime: snapshot.schedule().startTimeOf(round) },
      matchTableUpdatedAt,
      hasMatchTable: snapshot.matchTable !== null,
    };
  }
}
