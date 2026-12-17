/**
 * 閲覧ページの練習モードの表示文言（日本語・です/ます調）。文言の変更が描画関数に波及しないよう、ここに集約する。
 */
export const PRACTICE_VIEWER_MESSAGES = {
  viewToggleLabel: '表示の切り替え',
  showToday: '今日の試合',
  showTotal: '通算成績',
  tabTotal: '通算成績',
  noScores: 'まだ点数が入っていません',
  totalNote: '名前は完全一致で合算します（全角と半角・空白の違う名前は、別の人として数えます）',
  rest: '休み',
  notStarted: '今日の試合はまだ始まっていません',
  notParticipating: '今日は不参加です',
  notInRound: 'このラウンドには出ていません',
  unrecorded: '—',
  versus: 'vs',
  /** 選択名ボタンの末尾。名前と「さん」の間は半角スペース1つ。 */
  viewingSuffix: ' さんの試合を表示中',
  pairLabel: 'ペア：',
  opponentsLabel: '相手：',
  result: '結果',
  selectButton: '名前を選ぶ',
  selectPrompt: '自分の名前を選んでください',
  notParticipatingBadge: '（不参加）',
  rosterEmpty: '名簿が登録されていません',
  courtTable: 'コートごとの組み合わせ',
} as const;

/** ラウンドの見出し（例: 「ラウンド 2」）。 */
export function formatRoundTitle(roundNumber: number): string {
  return `ラウンド ${roundNumber}`;
}

/** コートの表示（例: 「コート1」）。 */
export function formatCourtLabel(courtNumber: number): string {
  return `コート${courtNumber}`;
}

/** 自分のカードのコート行（例: 「1コート」）。 */
export function formatSelfCourtLabel(courtNumber: number): string {
  return `${courtNumber}コート`;
}

/** 成績の表の見出し（左から順位・名前・勝・敗・分・得点・失点・得失点差）。 */
export const STANDINGS_COLUMNS = ['順位', '名前', '勝', '敗', '分', '得点', '失点', '得失点差'] as const;

/**
 * 得失点差を符号つきの文字列にする（プラスは「+」、マイナスは「−」。0は「0」）。
 * @param diff 得点 − 失点
 */
export function formatPointDiff(diff: number): string {
  if (diff === 0) {
    return '0';
  }
  return diff > 0 ? `+${diff}` : `−${Math.abs(diff)}`;
}

/**
 * 試合の結果を「11 − 9」の形にする。結果なしは「—」。
 * @param a 先頭に書く側の点数。結果なしは null
 * @param b もう一方の点数
 */
export function formatScore(a: number | null, b: number | null): string {
  return a === null || b === null ? PRACTICE_VIEWER_MESSAGES.unrecorded : `${a} − ${b}`;
}