import { afterEach, describe, expect, it } from 'vitest';
import type { ImportPreview } from '@/application/admin/match-table-import-service';
import type { ImportIssue } from '@/domain/match-table-import/import-issue';
import { MatchTableImportReport } from '@/domain/match-table-import/match-table-import-report';
import { IMPORT_FILE_INPUT_ID, renderImport, type ImportViewState } from '@/presentation/admin/render-import';
import { buildMatchTable, buildSnapshot } from '../../support/domain-builders';
import { cleanupAdminDom, mountAdminRoot, noHorizontalOverflow, pick, sizeOf } from '../../support/admin-browser-dom';

afterEach(() => {
  cleanupAdminDom();
});

const SUMMARY = { rowCount: 6, roundCount: 3, usedCourtCount: 2 };
const issue = (code: ImportIssue['code'], rowNumber: number | null, params?: ImportIssue['params']): ImportIssue =>
  params === undefined ? { rowNumber, column: null, code } : { rowNumber, column: null, code, params };

function okPreview(overrides: Partial<ImportPreview> = {}, warnings: readonly ImportIssue[] = []): ImportPreview {
  return {
    fileName: '試合表.csv',
    report: MatchTableImportReport.of({ errors: [], warnings, summary: SUMMARY, matchTable: buildMatchTable() }),
    mode: 'New',
    existing: null,
    canCommit: true,
    ...overrides,
  };
}

function errorPreview(errors: readonly ImportIssue[]): ImportPreview {
  return {
    fileName: '壊れた.csv',
    report: MatchTableImportReport.of({ errors, warnings: [], summary: { rowCount: 3, roundCount: 1, usedCourtCount: 1 }, matchTable: null }),
    mode: 'New',
    existing: null,
    canCommit: false,
  };
}

function draw(options: { preview?: ImportPreview | null; state?: ImportViewState; resultRoundCount?: number | null; width?: number } = {}): HTMLElement {
  const root = mountAdminRoot(options.width);
  root.append(renderImport({ preview: options.preview ?? null, state: options.state ?? 'idle', snapshot: buildSnapshot({ currentRound: 1 }), resultRoundCount: options.resultRoundCount ?? null }));
  return root;
}

const commit = (root: HTMLElement): HTMLButtonElement => pick<HTMLButtonElement>(root, '[data-action="commit-import"]');

describe('renderImport: 初期状態', () => {
  it('renderImport_initial_showsTargetEventFileInputTemplateAndHint', () => {
    const root = draw();
    expect(root.textContent).toContain('取込先: 交流戦');
    const input = pick<HTMLInputElement>(root, `#${IMPORT_FILE_INPUT_ID}`);
    expect(input.type).toBe('file');
    expect(input.accept).toBe('.csv,.xlsx');
    expect(pick(root, '[data-action="download-template"]').textContent).toBe('雛形（CSV）をダウンロード');
    expect(root.textContent).toContain('ファイルを選んでください');
  });

  it('renderImport_initial_disablesCommitWithReason', () => {
    const root = draw();
    expect(commit(root).disabled).toBe(true);
    expect(commit(root).textContent).toBe('取込を確定');
    expect(pick(root, '#import-reason').textContent).toBe('ファイルを選ぶと取り込めます');
    expect(commit(root).getAttribute('aria-describedby')).toBe('import-reason');
  });

  it('renderImport_fileInput_hasLabel', () => {
    expect(pick<HTMLLabelElement>(draw(), 'label').htmlFor).toBe(IMPORT_FILE_INPUT_ID);
  });
});

describe('renderImport: 解析結果（取込可能）', () => {
  it('renderImport_okPreview_showsSummaryPreviewTableAndEnablesCommit', () => {
    const root = draw({ preview: okPreview() });
    const terms = [...root.querySelectorAll('dl.summary dt')].map((node) => node.textContent);
    const values = [...root.querySelectorAll('dl.summary dd')].map((node) => node.textContent);
    expect(terms).toEqual(['行数', 'ラウンド数', '使用コート数']);
    expect(values).toEqual(['6行', '3ラウンド', '2面']);
    expect([...root.querySelectorAll('table.pv th')].map((node) => node.textContent)).toEqual(['ラウンド', 'コート', 'ペア1', 'ペア2']);
    expect(root.querySelectorAll('table.pv tbody tr')).toHaveLength(6);
    expect(root.textContent).toContain('選択中のファイル: 試合表.csv');
    expect(commit(root).disabled).toBe(false);
    expect(pick(root, '#import-reason').textContent).toBe('');
  });

  it('renderImport_previewRows_showPairsAndOpenBadge', () => {
    const root = draw({ preview: okPreview() });
    const rows = [...root.querySelectorAll('table.pv tbody tr')];
    expect(rows[0]?.textContent).toContain('山田・佐藤');
    expect(rows[3]?.querySelector('.open')?.textContent).toBe('OPEN');
  });

  it('renderImport_newMode_hasNoOverwriteBannerAndUsesNormalButton', () => {
    const root = draw({ preview: okPreview() });
    expect(root.querySelector('.banner')).toBeNull();
    expect(commit(root).classList.contains('danger')).toBe(false);
  });

  it('renderImport_warnings_areListedWithoutBlockingCommit', () => {
    const root = draw({ preview: okPreview({}, [issue('NAME_NOT_IN_ROSTER', 4, { name: '加藤' })]) });
    const list = pick(root, 'ul.issue-list.warn');
    expect(list.textContent).toBe('4行目: 加藤 は名簿にありません');
    expect(root.querySelector('ul.issue-list.err')).toBeNull();
    expect(commit(root).disabled).toBe(false);
  });

  it('renderImport_rosterEmptyWarning_showsRegisterGuidance', () => {
    const root = draw({ preview: okPreview({}, [issue('ROSTER_EMPTY_SKIPPED', null)]) });
    expect(root.textContent).toContain('名簿が未登録のため、名前の照合は行いません。設定タブで名簿を登録できます');
  });
});

describe('renderImport: 上書き', () => {
  const overwrite = (): ImportPreview => okPreview({ mode: 'Overwrite', existing: { roundCount: 3, updatedAt: new Date(2026, 10, 30, 19, 12) } });

  it('renderImport_overwrite_showsPreNoticeBannerWithExistingUpdateTime', () => {
    const banner = pick(draw({ preview: overwrite() }), '.banner');
    expect(banner.textContent).toContain('このイベントには試合表があります。取り込むと画面上の修正（名前変更・OPEN・休憩者割当）は破棄されます');
    expect(banner.textContent).toContain('19:12');
    expect(banner.getAttribute('role')).toBe('status');
  });

  it('renderImport_overwrite_changesCommitLabelAndMakesItDangerStyle', () => {
    const button = commit(draw({ preview: overwrite() }));
    expect(button.textContent).toBe('上書きして取り込む');
    expect(button.classList.contains('danger')).toBe(true);
    expect(button.disabled).toBe(false);
  });

  it('renderImport_overwriteWithErrors_stillDisablesCommit', () => {
    const preview: ImportPreview = { ...errorPreview([issue('COURT_INVALID', 3)]), mode: 'Overwrite', existing: { roundCount: 2, updatedAt: null } };
    expect(commit(draw({ preview })).disabled).toBe(true);
  });
});

describe('renderImport: エラー', () => {
  it('renderImport_errors_areListedAsAlertWithRowNumbers', () => {
    const root = draw({ preview: errorPreview([issue('COURT_INVALID', 3), issue('MISSING_COLUMN', null, { column: 'ペア1' })]) });
    const list = pick(root, 'ul.issue-list.err');
    expect(list.getAttribute('role')).toBe('alert');
    expect([...list.querySelectorAll('li')].map((item) => item.textContent)).toEqual(['3行目: コート番号が不正です', '必須の列がありません: ペア1']);
  });

  it('renderImport_errors_disableCommitWithReasonAndShowNoPreviewTable', () => {
    const root = draw({ preview: errorPreview([issue('COURT_INVALID', 3)]) });
    expect(commit(root).disabled).toBe(true);
    expect(pick(root, '#import-reason').textContent).toContain('エラーがあるため取り込めません');
    expect(root.querySelector('table.pv')).toBeNull();
  });

  it('renderImport_errorMessagesAndFileName_areNotInterpretedAsHtml', () => {
    const preview: ImportPreview = { ...errorPreview([issue('NAME_NOT_IN_ROSTER', 1, { name: '<img src=x onerror="window.__importPwned = true">' })]), fileName: '<b>x</b>.csv' };
    const root = draw({ preview });
    expect(root.querySelector('img')).toBeNull();
    expect(root.querySelector('b')).toBeNull();
  });
});

describe('renderImport: 進行状態', () => {
  it('renderImport_analyzing_disablesFileInputAndCommitAndShowsStatus', () => {
    const root = draw({ state: 'analyzing' });
    expect(pick<HTMLInputElement>(root, `#${IMPORT_FILE_INPUT_ID}`).disabled).toBe(true);
    expect(commit(root).disabled).toBe(true);
    expect(root.textContent).toContain('解析中…');
    expect(pick(root, '#import-reason').textContent).toBe('処理が終わるまでお待ちください');
  });

  it('renderImport_saving_disablesCommitEvenWhenPreviewIsOk', () => {
    const root = draw({ state: 'saving', preview: okPreview() });
    expect(commit(root).disabled).toBe(true);
    expect(root.textContent).toContain('保存中…');
  });

  it('renderImport_done_showsRoundCountAndLinkToProgress', () => {
    const root = draw({ state: 'done', resultRoundCount: 3 });
    expect(root.textContent).toContain('取り込みました（3ラウンド）。');
    expect(pick<HTMLAnchorElement>(root, '.done-box a').getAttribute('href')).toBe('#/progress');
  });

  it('renderImport_undone_showsRestoredMessage', () => {
    expect(draw({ state: 'undone' }).textContent).toContain('元の試合表に戻しました');
  });
});

describe('renderImport: レイアウト', () => {
  it('renderImport_at360px_onlyThePreviewTableMayScrollHorizontally', () => {
    const root = draw({ preview: okPreview() });
    expect(noHorizontalOverflow(root)).toBe(true);
    expect(getComputedStyle(pick(root, '.table-scroll')).overflowX).toBe('auto');
  });

  it('renderImport_at320px_hasNoHorizontalOverflow', () => {
    expect(noHorizontalOverflow(draw({ preview: okPreview(), width: 320 }))).toBe(true);
  });

  it('renderImport_commitButton_hasAtLeast56pxHeight', () => {
    expect(sizeOf(commit(draw({ preview: okPreview() }))).height).toBeGreaterThanOrEqual(56);
  });
});
