import { describe, expect, it } from 'vitest';
import { judgeTap, parseTap } from '../../scripts/lib/tap-parser.mjs';

describe('parseTap', () => {
  it('計画行・ok・not ok・診断行を分けて読み取る', () => {
    const parsed = parseTap([
      '1..3',
      'ok 1 - 最初のテスト',
      'not ok 2 - 失敗するテスト',
      '# Failed test 2: "失敗するテスト"',
      'ok 3',
    ]);
    expect(parsed.plans).toEqual([3]);
    expect(parsed.results.map((r) => [r.number, r.ok, r.description])).toEqual([
      [1, true, '最初のテスト'],
      [2, false, '失敗するテスト'],
      [3, true, ''],
    ]);
    expect(parsed.diagnostics).toEqual(['# Failed test 2: "失敗するテスト"']);
  });

  it('TAP 以外の行と空行は無視する', () => {
    const parsed = parseTap(['', 'NOTICE: something', '1..1', 'ok 1 - a', '  ']);
    expect(parsed.results).toHaveLength(1);
    expect(parsed.diagnostics).toEqual([]);
  });

  it('SKIP と TODO の指示を検出する（大文字小文字は区別しない）', () => {
    const parsed = parseTap(['1..2', 'ok 1 - a # SKIP 理由', 'ok 2 - b # todo あとで']);
    expect(parsed.results.map((r) => r.directive)).toEqual(['SKIP', 'TODO']);
  });

  it('行末の空白があっても計画行と結果行を読める', () => {
    const parsed = parseTap(['1..1   ', 'ok 1 - a   ']);
    expect(parsed.plans).toEqual([1]);
    expect(parsed.results[0]?.description).toBe('a');
  });
});

describe('judgeTap', () => {
  const lines = (...rest: string[]): string[] => rest;

  it('計画どおりに全部 ok なら合格', () => {
    const verdict = judgeTap(parseTap(lines('1..2', 'ok 1 - a', 'ok 2 - b')));
    expect(verdict).toEqual({ passed: true, total: 2, failed: 0, problems: [] });
  });

  it('not ok が1件でもあれば不合格（失敗件数を報告）', () => {
    const verdict = judgeTap(parseTap(lines('1..2', 'ok 1 - a', 'not ok 2 - b')));
    expect(verdict.passed).toBe(false);
    expect(verdict.failed).toBe(1);
    expect(verdict.problems).toContain('失敗 1 件。');
  });

  it('計画行がなければ不合格（途中で異常終了した可能性）', () => {
    const verdict = judgeTap(parseTap(lines('ok 1 - a')));
    expect(verdict.passed).toBe(false);
    expect(verdict.problems[0]).toContain('計画行');
  });

  it('計画行が複数あれば不合格', () => {
    const verdict = judgeTap(parseTap(lines('1..1', 'ok 1 - a', '1..1')));
    expect(verdict.passed).toBe(false);
    expect(verdict.problems.join(' ')).toContain('複数');
  });

  it('計画が0件なら不合格（テストが1件もない偽の合格を防ぐ）', () => {
    const verdict = judgeTap(parseTap(lines('1..0')));
    expect(verdict.passed).toBe(false);
    expect(verdict.problems[0]).toContain('0 件');
  });

  it('計画数と実行数が違えば不合格', () => {
    const verdict = judgeTap(parseTap(lines('1..3', 'ok 1 - a', 'ok 2 - b')));
    expect(verdict.passed).toBe(false);
    expect(verdict.problems).toContain('計画 3 件に対して実行 2 件です。');
  });

  it('SKIP/TODO があれば不合格（スキップ禁止）', () => {
    const verdict = judgeTap(parseTap(lines('1..2', 'ok 1 - a', 'ok 2 - b # SKIP 理由')));
    expect(verdict.passed).toBe(false);
    expect(verdict.problems.join(' ')).toContain('SKIP/TODO が 1 件');
  });

  it('テスト番号が連番でなければ不合格', () => {
    const verdict = judgeTap(parseTap(lines('1..2', 'ok 1 - a', 'ok 3 - b')));
    expect(verdict.passed).toBe(false);
    expect(verdict.problems).toContain('テスト番号が 1 からの連番になっていません。');
  });
});
