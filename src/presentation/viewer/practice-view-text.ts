import type { PracticeDate } from '@/domain/practice/practice-date';

/**
 * 閲覧ページの練習タブの表示文言（日本語・です/ます調）。文言の変更が描画関数に波及しないよう、ここに集約する。
 */
export const PRACTICE_VIEWER_MESSAGES = {
  title: '練習',
  refresh: '更新',
  tabSessions: '練習日',
  tabTotal: '通算成績',
  backToList: '← 一覧へ',
  noSessions: '練習会はまだありません',
  noScores: 'まだ点数が入っていません',
  totalNote: '名前は完全一致で合算します（全角と半角・空白の違う名前は、別の人として数えます）',
  loadFailed: '読み込めませんでした。通信を確認して、もう一度お試しください',
  reload: 'もう一度読み込む',
  loading: '読み込み中…',
  notFound: 'この練習会は見つかりませんでした',
  rest: '休み',
  noRounds: 'まだラウンドがありません',
  dayStandings: 'この日の成績',
  unrecorded: '—',
  versus: 'vs',
} as const;

/** ラウンドの見出し（例: 「ラウンド 2」）。 */
export function formatRoundTitle(roundNumber: number): string {
  return `ラウンド ${roundNumber}`;
}

/** コートの表示（例: 「コート1」）。 */
export function formatCourtLabel(courtNumber: number): string {
  return `コート${courtNumber}`;
}

const WEEKDAYS = ['日', '月', '火', '水', '木', '金', '土'] as const;

/**
 * 練習日を「12/5（土）」の形にする。年が現在と異なるときは「2025/12/5（金）」のように年を付ける。
 * 曜日は日付だけから求める（端末のタイムゾーンに依らない）。
 * @param date 練習日
 * @param now 現在時刻（年の比較に使う。端末の現地の年）
 * @returns 表示用の文字列
 */
export function formatPracticeDate(date: PracticeDate, now: Date): string {
  const [yearText = '', monthText = '', dayText = ''] = date.value.split('-');
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const weekday = WEEKDAYS[new Date(Date.UTC(year, month - 1, day)).getUTCDay()];
  const monthDay = `${month}/${day}（${weekday}）`;
  return year === now.getFullYear() ? monthDay : `${year}/${monthDay}`;
}

/** 成績の表の見出し（左から順位・名前・勝・敗・得点・失点・得失点差）。 */
export const STANDINGS_COLUMNS = ['順位', '名前', '勝', '敗', '得点', '失点', '得失点差'] as const;

/**
 * 練習日の一覧の項目に出す人数とラウンド数を「8名・3ラウンド」の形にする。
 * @param memberCount 名簿の人数
 * @param roundCount ラウンド数
 */
export function formatSessionCounts(memberCount: number, roundCount: number): string {
  return `${memberCount}名・${roundCount}ラウンド`;
}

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
