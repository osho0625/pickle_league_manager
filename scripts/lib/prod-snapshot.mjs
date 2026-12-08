/**
 * 本番の「切替前の記録」と「切替後の状態」を比べるための純粋関数。入出力は持たない。
 * 記録（snapshot-prod-before.mjs が保存）と、切替後のスモーク（smoke-prod-rpc.mjs）が同じ要約の形を使う。
 * 要約に PIN・トークン・キーは含まれない（大会名・ラウンド数・コート数・名簿の人数・現在ラウンド・全試合の4つの名前）。
 */
/** 要約に含める項目の順（比較結果の項目名にも使う）。 */
export const SUMMARY_FIELDS = ['eventId', 'eventName', 'roundCount', 'courtCount', 'currentRound', 'rosterCount', 'matches'];
/** @param {unknown} value @param {string} path */
function asRecord(value, path) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) throw new TypeError(`${path} がオブジェクトではありません`);
  return value;
}
/** @param {unknown} value @param {string} path */
function asInteger(value, path) {
  if (!Number.isInteger(value)) throw new TypeError(`${path} が整数ではありません`);
  return value;
}
/** @param {unknown} value @param {string} path */
function asString(value, path) {
  if (typeof value !== 'string') throw new TypeError(`${path} が文字列ではありません`);
  return value;
}
/**
 * get_snapshot の戻り（旧スキーマ・新スキーマ共通の項目だけ）を要約にする。
 * @param {unknown} snapshot get_snapshot の戻り
 * @returns {{ eventId: string, eventName: string, roundCount: number, courtCount: number, currentRound: number, rosterCount: number,
 *   matches: { round: number, court: string, slots: (string | null)[] }[] }}
 */
export function summarizeSnapshot(snapshot) {
  const root = asRecord(snapshot, 'snapshot');
  const event = asRecord(root.event, 'snapshot.event');
  const roster = asRecord(root.roster, 'snapshot.roster');
  const members = roster.members;
  if (!Array.isArray(members)) throw new TypeError('snapshot.roster.members が配列ではありません');
  const list = root.matches;
  if (!Array.isArray(list)) throw new TypeError('snapshot.matches が配列ではありません');
  const matches = list.map((entry, index) => {
    const record = asRecord(entry, `snapshot.matches[${index}]`);
    if (!Array.isArray(record.slots)) throw new TypeError(`snapshot.matches[${index}].slots が配列ではありません`);
    return {
      round: asInteger(record.round, `snapshot.matches[${index}].round`),
      court: asString(record.court, `snapshot.matches[${index}].court`),
      slots: record.slots.map((slot) => (slot === null ? null : asString(slot, `snapshot.matches[${index}].slots`))),
    };
  });
  return {
    eventId: asString(event.id, 'snapshot.event.id'),
    eventName: asString(event.name, 'snapshot.event.name'),
    roundCount: asInteger(event.round_count, 'snapshot.event.round_count'),
    courtCount: asInteger(event.court_count, 'snapshot.event.court_count'),
    currentRound: asInteger(event.current_round, 'snapshot.event.current_round'),
    rosterCount: members.length,
    matches,
  };
}
/**
 * 2つの要約を比べ、異なる項目名を返す（値は返さない。試合表の名前をログに出さないため）。
 * @param {ReturnType<typeof summarizeSnapshot>} before 切替前
 * @param {ReturnType<typeof summarizeSnapshot>} after 切替後
 * @returns {string[]} 異なる項目名。空なら一致
 */
export function compareSummaries(before, after) {
  return SUMMARY_FIELDS.filter((field) => JSON.stringify(before[field]) !== JSON.stringify(after[field]));
}/**
 * 要約の形（保存した JSON を読み戻したとき）が正しいかを確かめる。
 * @param {unknown} value
 * @returns {boolean}
 */
export function isSummary(value) {
  if (value === null || typeof value !== 'object') return false;
  const v = /** @type {Record<string, unknown>} */ (value);
  return (
    typeof v.eventId === 'string' &&
    typeof v.eventName === 'string' &&
    Number.isInteger(v.roundCount) &&
    Number.isInteger(v.courtCount) &&
    Number.isInteger(v.currentRound) &&
    Number.isInteger(v.rosterCount) &&
    Array.isArray(v.matches) &&
    v.matches.every(
      (m) => m !== null && typeof m === 'object' && Number.isInteger(m.round) && typeof m.court === 'string' && Array.isArray(m.slots),
    )
  );
}
