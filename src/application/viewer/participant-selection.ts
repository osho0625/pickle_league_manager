import type { ParticipantNameStore } from '@/application/viewer/ports/participant-name-store';
import type { PlayerName } from '@/domain/names/player-name';

/**
 * 参加者の選択名を保持する（メモリ＋端末内保存）。
 * 保存領域が使えなくても動作を続ける: 起動時は「名前未選択」になり、選択はそのタブのメモリ内でのみ有効（リロードで失われる）。
 * サーバーへは一切書き込まない（UR-004）。
 */
export class ParticipantSelection {
  private selected: PlayerName | null;

  /** @param store 選択名の端末内保存。生成時に保存済みの名前を読み込む */
  constructor(private readonly store: ParticipantNameStore) {
    this.selected = store.load();
  }

  /**
   * 現在の選択名を返す。
   * @returns 選択名。未選択（保存なし・保存領域なしを含む）なら null
   */
  current(): PlayerName | null {
    return this.selected;
  }

  /**
   * 選択名を更新して端末内に保存する。保存に失敗しても選択はメモリで有効。
   * @param name 選んだ名前
   * @returns `persisted` が false なら、画面は「この端末では選択を保存できません」を出せる
   */
  select(name: PlayerName): { persisted: boolean } {
    this.selected = name;
    return { persisted: this.store.save(name) };
  }
}
