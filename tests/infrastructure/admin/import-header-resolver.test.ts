import { describe, expect, it } from 'vitest';
import { ImportHeaderResolver } from '@/infrastructure/admin/import-header-resolver';

const resolver = new ImportHeaderResolver();

describe('ImportHeaderResolver.resolve', () => {
  it('resolve_standardHeader_returnsPositionsInOrder', () => {
    expect(resolver.resolve(['ラウンド', 'コート', 'ペア1', 'ペア2'])).toEqual({
      ok: true,
      index: { round: 0, court: 1, pair1: 2, pair2: 3 },
    });
  });

  it('resolve_reorderedColumns_returnsActualPositions', () => {
    expect(resolver.resolve(['ペア2', 'ペア1', 'コート', 'ラウンド'])).toEqual({
      ok: true,
      index: { round: 3, court: 2, pair1: 1, pair2: 0 },
    });
  });

  it('resolve_fullWidthDigitsAndSpaces_areNormalized', () => {
    expect(resolver.resolve([' ラウンド ', 'コ ート', 'ペア１', 'ペア　２'])).toEqual({
      ok: true,
      index: { round: 0, court: 1, pair1: 2, pair2: 3 },
    });
  });

  it('resolve_bomOnFirstCell_isIgnored', () => {
    const result = resolver.resolve(['\uFEFFラウンド', 'コート', 'ペア1', 'ペア2']);
    expect(result.ok).toBe(true);
  });

  it('resolve_extraColumns_areIgnoredAndPositionsAreKept', () => {
    expect(resolver.resolve(['メモ', 'ラウンド', '時刻', 'コート', 'ペア1', 'ペア2'])).toEqual({
      ok: true,
      index: { round: 1, court: 3, pair1: 4, pair2: 5 },
    });
  });

  it('resolve_duplicatedHeader_usesFirstColumn', () => {
    expect(resolver.resolve(['ラウンド', 'コート', 'ペア1', 'ペア2', 'ラウンド', 'ペア1'])).toEqual({
      ok: true,
      index: { round: 0, court: 1, pair1: 2, pair2: 3 },
    });
  });

  it('resolve_missingOneColumn_reportsThatColumn', () => {
    expect(resolver.resolve(['ラウンド', 'コート', 'ペア1'])).toEqual({ ok: false, missing: ['ペア2'] });
  });

  it('resolve_missingSeveralColumns_reportsAllInRequiredOrder', () => {
    expect(resolver.resolve(['ペア2', '備考', 'ラウンド'])).toEqual({ ok: false, missing: ['コート', 'ペア1'] });
  });

  it('resolve_emptyHeaderRow_reportsAllFourColumns', () => {
    expect(resolver.resolve([])).toEqual({ ok: false, missing: ['ラウンド', 'コート', 'ペア1', 'ペア2'] });
  });

  it('resolve_similarButDifferentNames_areNotMatched', () => {
    expect(resolver.resolve(['ラウンド数', 'コート名', 'ペア', 'ペア3'])).toEqual({
      ok: false,
      missing: ['ラウンド', 'コート', 'ペア1', 'ペア2'],
    });
  });
});
