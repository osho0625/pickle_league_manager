import type { FailureReason, SyncModel } from '@/application/viewer/viewer-sync-service';
import type { Slot } from '@/domain/match-table/slot';
import type { NextMatchResult } from '@/domain/query/next-match-result';
import type { ParticipantRound } from '@/domain/query/participant-round';
import { formatClock } from '@/shared/format-clock';

/**
 * 閲覧ページの表示文言（日本語・です/ます調）。文言の変更が描画関数に波及しないよう、ここに集約する。
 * UR-003・UC-009 の文言は変更しない。
 */
export const VIEWER_MESSAGES = {
  loading: '読み込み中…',
  loadingSlow: '通信状況を確認しています',
  /** バナーの先頭に付ける、視覚的に隠した文字（末尾に空白1つ）。 */
  nowBannerLabel: '現在ラウンド ',
  notStarted: '未開始',
  selectPrompt: '自分の名前を選んでください',
  selectButton: '名前を選ぶ',
  viewSwitchLabel: '表示の切り替え',
  viewHome: '自分の試合',
  viewDraw: 'ドロー表',
  /** 選択名ボタンの末尾。名前と「さん」の間は半角スペース1つ。 */
  viewingSuffix: ' さんの試合を表示中',
  pairLabel: 'ペア：',
  opponentsLabel: '相手：',
  restBadge: '休憩',
  absentBadge: '欠席',
  upcoming: 'この後の予定',
  finished: '今日の試合は終了しました',
  notInTable: 'このイベントの試合表に名前がありません（欠席または未登録）',
  noMatchTable: '試合表はまだ登録されていません',
  rosterEmpty: '名簿が登録されていません。運営にお問い合わせください',
  closeSheet: '閉じる',
  reload: '再読み込み',
  restNone: '休憩者なし',
  restPlayersLabel: '休憩',
  vsText: 'vs',
  roundTableCaption: 'コートごとの組み合わせ',
  colCourt: 'コート',
  colPair1First: 'ペア1の1人目',
  colPair1Second: 'ペア1の2人目',
  colPair2First: 'ペア2の1人目',
  colPair2Second: 'ペア2の2人目',
  roundNavLabel: 'ラウンドの切り替え',
  previousRound: '前のラウンド',
  nextRound: '次のラウンド',
  previousRoundButton: '← 前',
  nextRoundButton: '次 →',
  /** ラウンド位置の先頭に付ける、視覚的に隠した文字（末尾に空白1つ）。 */
  roundPositionLabel: 'ラウンド ',
  backToCurrentRound: '現在ラウンドに戻る',
  /** 自分の試合の戻るボタン。開始後は現在のラウンド、未開始は最初の出場へ戻る。 */
  homeBackToCurrent: '現在のラウンドに戻る',
  homeBackToFirst: '最初の試合に戻る',
  notStartedNextRound: '未開始（次のラウンド）',
  courtUnused: '—',
  court: 'コート',
  open: 'OPEN',
  saveFailed: 'この端末では選択を保存できません',
  configError: '設定が不足しています。運営にお知らせください',
  unexpectedError: '予期しないエラーが発生しました。運営にお知らせください',
  teamError: {
    NotSpecified: { title: 'チームが指定されていません', detail: '運営から案内されたリンクまたは QR から開いてください' },
    NotFound: { title: 'チームが見つかりません', detail: 'リンクが正しいか、運営にご確認ください' },
    Communication: { title: 'チームを確認できませんでした', detail: '電波の良い場所で再読み込みしてください' },
  },
  unpublished: { title: 'まだ公開されていません', detail: '公開されると自動で表示されます' },
  failure: {
    NoCurrentEvent: { title: '現在表示できる交流戦がありません', detail: '運営が交流戦を選択すると表示されます' },
    FetchFailed: { title: '試合表を取得できませんでした', detail: '電波の良い場所で再読み込みしてください' },
    ServiceSuspected: { title: 'サービスが一時停止している可能性があります。', detail: '運営にお知らせください' },
    TeamNotFound: { title: 'チームが見つかりません', detail: 'リンクが正しいか、運営にご確認ください' },
  },
};

/** 表示文言の型（文言を差し替えた試験ができるよう、値は string 型）。 */
export type ViewerMessages = typeof VIEWER_MESSAGES;

/** V-STATE の見出し・説明・再読み込みボタンの要否。 */
export interface FailureDescription {
  readonly title: string;
  readonly detail: string;
  readonly showReload: boolean;
}

/** フッターの文字列。 */
export interface FooterTexts {
  /** 「試合表更新 HH:MM」。 */
  readonly updated: string;
  /** 「確認 HH:MM:SS」。 */
  readonly checked: string;
  /** ポーリング中だけ「自動更新(30秒)」。それ以外は null。 */
  readonly mode: string | null;
}

/** 1ラウンド分の表示文字列。休憩・欠席ではコート・パートナー・相手が null。 */
export interface MatchLines {
  readonly round: string;
  readonly time: string;
  readonly court: string | null;
  readonly partner: string | null;
  readonly opponents: string | null;
}

/** 次の試合・休憩の表示の種別。 */
export type NextMatchCardKind = 'next' | 'now' | 'rest' | 'absent' | 'finished' | 'notInTable' | 'none';

/** 「この後の予定」の1行。休憩・欠席の行は `label` に時刻までを入れ、「休憩」「欠席」バッジは描画側が付ける。 */
export interface UpcomingLine {
  readonly label: string;
  readonly kind: ParticipantRound['kind'];
}

/** 画面に出すカードの種別と文字列群。 */
export interface NextMatchDescription {
  readonly card: NextMatchCardKind;
  /** カードの本体（次の試合・今の試合・休憩中のラウンド）。 */
  readonly lines: MatchLines | null;
  /** `now`・`rest` のとき、続けて表示する次の試合。 */
  readonly next: MatchLines | null;
  /** 「この後の予定」。基準ラウンドより後だけ（基準ラウンドは含まない）。 */
  readonly upcoming: readonly UpcomingLine[];
}

/** 1ラウンド分の予定の表示文字列と、休憩・欠席のバッジ文字（試合なら null）。 */
export interface RoundEntryDescription {
  readonly lines: MatchLines;
  readonly badgeText: string | null;
}

/**
 * V-STATE の失敗原因から見出し・説明・再読み込みボタンの要否を決める。
 * @param reason 失敗原因
 * @returns 3種とも再読み込みボタンを出す
 */
export function describeFailure(reason: FailureReason): FailureDescription {
  const { title, detail } = VIEWER_MESSAGES.failure[reason];
  return { title, detail, showReload: true };
}

/**
 * フッターの文字列を作る（UR-007: 試合表の更新時刻と、この端末が最後に取得できた時刻）。
 * @param model 同期状態
 * @param matchTableUpdatedAt 試合表の最終更新時刻。未登録なら null
 * @returns 「試合表更新 HH:MM」「確認 HH:MM:SS」と、ポーリング中の「自動更新(30秒)」
 */
export function footerTexts(model: SyncModel, matchTableUpdatedAt: Date | null): FooterTexts {
  return {
    updated: `試合表更新 ${matchTableUpdatedAt === null ? '--:--' : formatClock(matchTableUpdatedAt)}`,
    checked: `確認 ${model.lastFetchedAt === null ? '--:--:--' : formatClock(model.lastFetchedAt, true)}`,
    mode: model.status === 'Polling' ? '自動更新(30秒)' : null,
  };
}

/**
 * 枠の表示名を返す。
 * @param slot 試合の1枠
 * @returns 名前。OPEN枠なら `OPEN`
 */
export function slotText(slot: Slot): string {
  return slot.name()?.value ?? VIEWER_MESSAGES.open;
}

/** 1ラウンド分の予定を表示文字列にする。 */
function toLines(entry: ParticipantRound): MatchLines {
  const base = { round: `R${entry.round.value}`, time: entry.startTime.format() };
  if (entry.kind !== 'Match') {
    return { ...base, court: null, partner: null, opponents: null };
  }
  return {
    ...base,
    court: entry.court.letter,
    partner: slotText(entry.partner),
    opponents: entry.opponents.map(slotText).join('・'),
  };
}

/** 「この後の予定」の1行にする。 */
function toUpcoming(entry: ParticipantRound, messages: ViewerMessages): UpcomingLine {
  const head = `R${entry.round.value} ${entry.startTime.format()}`;
  return entry.kind === 'Match'
    ? { label: `${head} ${messages.court}${entry.court.letter}`, kind: 'Match' }
    : { label: head, kind: entry.kind };
}

/**
 * 次の試合・休憩の判定結果を、画面に出すカード種別と文字列にする（gui-design.md 2.2 の判定表）。
 * @param result 判定結果
 * @param messages 表示文言（既定は `VIEWER_MESSAGES`）
 * @returns カード種別・本体・次の試合・この後の予定
 */
export function describeNextMatch(result: NextMatchResult, messages: ViewerMessages = VIEWER_MESSAGES): NextMatchDescription {
  const describe = (entry: ParticipantRound | null): MatchLines | null => (entry === null ? null : toLines(entry));
  const upcoming = result.upcoming.map((entry) => toUpcoming(entry, messages));
  switch (result.status) {
    case 'Waiting': {
      const lines = describe(result.next);
      return { card: lines === null ? 'none' : 'next', lines, next: null, upcoming };
    }
    case 'Playing':
      return { card: 'now', lines: describe(result.current), next: describe(result.next), upcoming };
    case 'Resting':
      return {
        card: result.current?.kind === 'Absent' ? 'absent' : 'rest',
        lines: describe(result.current),
        next: describe(result.next),
        upcoming,
      };
    case 'Finished':
      return { card: 'finished', lines: null, next: null, upcoming };
    case 'NotInTable':
      return { card: 'notInTable', lines: null, next: null, upcoming: [] };
  }
}

/**
 * 1ラウンド分の予定を、ラウンドカードに出す文字列とバッジ文字にする。
 * @param entry 1ラウンド分の予定（試合・休憩・欠席）
 * @param messages 表示文言（既定は `VIEWER_MESSAGES`）
 * @returns 表示文字列と、休憩は「休憩」・欠席は「欠席」のバッジ文字（試合は null）
 */
export function describeRoundEntry(entry: ParticipantRound, messages: ViewerMessages = VIEWER_MESSAGES): RoundEntryDescription {
  switch (entry.kind) {
    case 'Match':
      return { lines: toLines(entry), badgeText: null };
    case 'Rest':
      return { lines: toLines(entry), badgeText: messages.restBadge };
    case 'Absent':
      return { lines: toLines(entry), badgeText: messages.absentBadge };
  }
}

/**
 * ラウンドの位置を「3 / 14」の形にする。
 * @param round 表示しているラウンド
 * @param roundCount ラウンド数
 * @returns 位置の文字列
 */
export function formatRoundPosition(round: number, roundCount: number): string {
  return `${round} / ${roundCount}`;
}
