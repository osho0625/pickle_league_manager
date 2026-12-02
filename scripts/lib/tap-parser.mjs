/**
 * pgTAP が返す TAP（Test Anything Protocol）出力の解析と合否判定。
 * 副作用なしの純粋関数のみ。scripts/run-db-tests.mjs から使う。
 *
 * 判定方針: 「全部 ok」だけでなく、計画数（1..N）との一致、スキップ・TODO の禁止、
 * 0件テストの禁止も確認する（見かけだけ緑になる偽の合格を防ぐ）。
 */

const PLAN_LINE = /^1\.\.(\d+)\s*$/;
const RESULT_LINE = /^(not ok|ok)\s+(\d+)(?:\s*-?\s*(.*))?$/;
const DIRECTIVE = /#\s*(SKIP|TODO)\b/i;

/**
 * @typedef {object} TapResult
 * @property {number} number テスト番号
 * @property {boolean} ok 合格なら true
 * @property {string} description 説明（なければ空文字）
 * @property {'SKIP' | 'TODO' | null} directive スキップ・TODO の指示（なければ null）
 */

/**
 * @typedef {object} ParsedTap
 * @property {number[]} plans 見つかった計画行（1..N）の N の一覧
 * @property {TapResult[]} results テスト結果の一覧（出現順）
 * @property {string[]} diagnostics `#` で始まる診断行（失敗の詳細など）
 */

/**
 * TAP の行の配列を解析する。空行・TAP 以外の行は無視する。
 * @param {string[]} lines 出力行（1要素1行）
 * @returns {ParsedTap}
 */
export function parseTap(lines) {
  /** @type {ParsedTap} */
  const parsed = { plans: [], results: [], diagnostics: [] };
  for (const raw of lines) {
    const line = raw.trimEnd();
    const plan = PLAN_LINE.exec(line);
    if (plan) {
      parsed.plans.push(Number(plan[1]));
      continue;
    }
    const result = RESULT_LINE.exec(line);
    if (result) {
      const description = result[3] ?? '';
      const directive = DIRECTIVE.exec(description);
      parsed.results.push({
        number: Number(result[2]),
        ok: result[1] === 'ok',
        description,
        directive: directive ? /** @type {'SKIP' | 'TODO'} */ (directive[1].toUpperCase()) : null,
      });
      continue;
    }
    if (line.startsWith('#')) {
      parsed.diagnostics.push(line);
    }
  }
  return parsed;
}

/**
 * 解析結果から合否を判定する。問題が1つでもあれば不合格。
 * @param {ParsedTap} parsed parseTap の戻り値
 * @returns {{ passed: boolean, total: number, failed: number, problems: string[] }}
 */
export function judgeTap(parsed) {
  const problems = [];
  const total = parsed.results.length;
  const failed = parsed.results.filter((r) => !r.ok).length;

  if (parsed.plans.length === 0) {
    problems.push('計画行（1..N）がありません。plan() の呼び出し漏れか、途中で異常終了しています。');
  } else if (parsed.plans.length > 1) {
    problems.push(`計画行が複数あります（${parsed.plans.join(', ')}）。`);
  } else if (parsed.plans[0] === 0) {
    problems.push('計画が 0 件です。テストが1件もありません。');
  } else if (parsed.plans[0] !== total) {
    problems.push(`計画 ${parsed.plans[0]} 件に対して実行 ${total} 件です。`);
  }
  if (failed > 0) {
    problems.push(`失敗 ${failed} 件。`);
  }
  const skipped = parsed.results.filter((r) => r.directive !== null);
  if (skipped.length > 0) {
    problems.push(`SKIP/TODO が ${skipped.length} 件あります（スキップ禁止）。`);
  }
  const numbers = parsed.results.map((r) => r.number);
  if (numbers.some((n, index) => n !== index + 1)) {
    problems.push('テスト番号が 1 からの連番になっていません。');
  }
  return { passed: problems.length === 0, total, failed, problems };
}
