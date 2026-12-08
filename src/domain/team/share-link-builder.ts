import type { TeamId } from '@/domain/team/team-id';

/** 公開ページの共有リンクを作る。運営の共有画面と開発者ページの QR コードが共用する。 */
export const ShareLinkBuilder = {
  /**
   * チームの公開ページの URL を作る。検証済みの `TeamId` だけを受け取るので、不正な文字列は URL に入らない。
   * @param team チームID
   * @param baseUrl 公開ページの絶対 URL（`#`・既存のクエリ・末尾の `/index.html` を含まない）
   * @returns `${baseUrl}?team=<チームID>`
   */
  publicUrl(team: TeamId, baseUrl: string): string {
    return `${baseUrl}?team=${team.value}`;
  },
} as const;