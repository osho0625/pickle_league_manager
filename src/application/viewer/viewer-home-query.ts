import type { EventSnapshot } from '@/domain/event/event-snapshot';
import type { PlayerName } from '@/domain/names/player-name';
import type { NextMatchFinder } from '@/domain/query/next-match-finder';
import type { NextMatchResult } from '@/domain/query/next-match-result';
import type { RoundOverview } from '@/domain/query/round-overview';
import type { RoundOverviewBuilder } from '@/domain/query/round-overview-builder';
import type { RoundNumber } from '@/domain/schedule/round-number';
import type { TimeOfDay } from '@/domain/schedule/time-of-day';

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

/** V-HOME の選択状態。名前が未選択か、選択済みで判定結果を持つか。 */
export type HomeSelection =
  | { readonly kind: 'NoSelection' }
  | { readonly kind: 'Selected'; readonly name: PlayerName; readonly result: NextMatchResult };

/** V-HOME（自分の試合）の表示用データ。 */
export interface HomeView extends HeaderInfo {
  readonly selection: HomeSelection;
}

/** V-ALL（全コート一覧）の表示用データ。試合表が未登録なら `rounds` は空。 */
export interface AllView extends HeaderInfo {
  readonly rounds: readonly RoundOverview[];
  /** 表の列数（イベント設定のコート数）。試合表が未登録でも設定の値。 */
  readonly courtCount: number;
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
   * @returns 未選択なら `NoSelection`、選択済みなら次の試合・休憩の判定結果つき
   */
  buildHome(snapshot: EventSnapshot, selected: PlayerName | null): HomeView {
    const header = this.buildHeader(snapshot);
    if (selected === null) {
      return { ...header, selection: { kind: 'NoSelection' } };
    }
    return { ...header, selection: { kind: 'Selected', name: selected, result: this.finder.find(snapshot, selected) } };
  }

  /**
   * V-ALL の表示用データを作る。
   * @param snapshot 取得済みのイベントと試合表
   * @returns 全ラウンドの表示用データ。試合表が未登録なら `rounds` は空で `hasMatchTable` が false
   */
  buildAll(snapshot: EventSnapshot): AllView {
    return {
      ...this.buildHeader(snapshot),
      rounds: this.overviewBuilder.build(snapshot),
      courtCount: snapshot.event.settings.courtCount,
    };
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
