import type { ImportPreview } from '@/application/admin/match-table-import-service';
import type { EventSnapshot } from '@/domain/event/event-snapshot';
import type { ImportIssue } from '@/domain/match-table-import/import-issue';
import { formatClock } from '@/shared/format-clock';
import { h } from '@/presentation/admin/dom';
import { messageOfImportIssue } from '@/presentation/admin/messages';
import { pairElement } from '@/presentation/admin/render-progress';

/** 取込画面の進行状態。 */
export type ImportViewState = 'idle' | 'analyzing' | 'saving' | 'done' | 'undone';

/** A-IMPORT の描画に必要な値。 */
export interface ImportProps {
  readonly preview: ImportPreview | null;
  readonly state: ImportViewState;
  readonly snapshot: EventSnapshot;
  /** 直前の取込の結果（保存したラウンド数と出場者数。`done` の表示用）。 */
  readonly result: { readonly rounds: number; readonly rosterCount: number } | null;
}

/** ファイル選択欄の ID。 */
export const IMPORT_FILE_INPUT_ID = 'import-file';

const OVERWRITE_NOTICE = 'このイベントには試合表があります。取り込むと画面上の修正（名前変更・OPEN・休憩者割当・欠席者の記録）は破棄されます';

/** 名簿が取込で作られることの注記（UR-027）。 */
const ROSTER_NOTE = '名簿は取り込んだ試合表の名前から自動で作ります。表示名（ニックネーム可）で入力してください';

function issueList(issues: readonly ImportIssue[], kind: 'error' | 'warning'): HTMLElement | null {
  if (issues.length === 0) {
    return null;
  }
  const isError = kind === 'error';
  return h(
    'ul',
    { class: isError ? 'issue-list err' : 'issue-list warn', attrs: isError ? { role: 'alert', 'aria-label': 'エラー' } : { 'aria-label': '警告' } },
    issues.map((issue) => h('li', { text: messageOfImportIssue(issue) })),
  );
}

function summaryList(preview: ImportPreview): HTMLElement {
  const { summary } = preview.report;
  const item = (term: string, value: number, unit: string): HTMLElement[] => [h('dt', { text: term }), h('dd', { text: `${value}${unit}` })];
  const roster = summary.rosterCount > 0 ? item('出場者', summary.rosterCount, '名') : [];
  return h('dl', { class: 'summary' }, [
    ...item('行数', summary.rowCount, '行'),
    ...item('ラウンド数', summary.roundCount, 'ラウンド'),
    ...item('使用コート数', summary.usedCourtCount, '面'),
    ...roster,
  ]);
}

function previewTable(preview: ImportPreview): HTMLElement | null {
  const table = preview.report.matchTable;
  if (table === null) {
    return null;
  }
  const head = h('tr', {}, ['ラウンド', 'コート', 'ペア1', 'ペア2'].map((label) => h('th', { text: label, attrs: { scope: 'col' } })));
  const rows = table.matches.map((match) =>
    h('tr', {}, [
      h('td', { text: String(match.round.value) }),
      h('td', { text: match.court.letter }),
      h('td', {}, [pairElement(match.pair1.slots())]),
      h('td', {}, [pairElement(match.pair2.slots())]),
    ]),
  );
  return h('div', { class: 'table-scroll', attrs: { role: 'region', 'aria-label': '取り込み内容のプレビュー', tabindex: '0' } }, [
    h('table', { class: 'pv' }, [h('thead', {}, [head]), h('tbody', {}, rows)]),
  ]);
}

function stateMessage(props: ImportProps): HTMLElement | null {
  switch (props.state) {
    case 'analyzing':
      return h('p', { class: 'sub', text: '解析中…', attrs: { role: 'status' } });
    case 'saving':
      return h('p', { class: 'sub', text: '保存中…', attrs: { role: 'status' } });
    case 'done':
      return h('div', { class: 'done-box', attrs: { role: 'status' } }, [
        h('p', { class: 'ok', text: `取り込みました（${props.result?.rounds ?? 0}ラウンド・出場者 ${props.result?.rosterCount ?? 0}名）。` }),
        h('a', { class: 'btn secondary link-button', text: '進行へ', attrs: { href: '#/progress' } }),
      ]);
    case 'undone':
      return h('p', { class: 'ok', text: '元の試合表に戻しました', attrs: { role: 'status' } });
    case 'idle':
      return props.preview === null ? h('p', { class: 'sub', text: 'ファイルを選んでください', attrs: { role: 'status' } }) : null;
  }
}

function confirmReason(props: ImportProps): string {
  if (props.state === 'analyzing' || props.state === 'saving') {
    return '処理が終わるまでお待ちください';
  }
  if (props.preview === null) {
    return 'ファイルを選ぶと取り込めます';
  }
  return props.preview.canCommit ? '' : 'エラーがあるため取り込めません。ファイルを直して選び直してください';
}

function confirmSection(props: ImportProps): HTMLElement {
  const overwrite = props.preview?.mode === 'Overwrite';
  const button = h('button', {
    class: overwrite ? 'btn danger' : 'btn',
    text: overwrite ? '上書きして取り込む' : '取込を確定',
    attrs: { type: 'button', 'data-action': 'commit-import', 'aria-describedby': 'import-reason' },
  }) as HTMLButtonElement;
  const busy = props.state === 'analyzing' || props.state === 'saving';
  button.disabled = busy || props.preview === null || !props.preview.canCommit;
  return h('div', { class: 'confirm-section' }, [button, h('p', { class: 'sub small', text: button.disabled ? confirmReason(props) : '', attrs: { id: 'import-reason' } })]);
}

function previewSection(preview: ImportPreview): HTMLElement[] {
  const updatedAt = preview.existing?.updatedAt ?? null;
  const banner =
    preview.mode === 'Overwrite'
      ? [h('p', { class: 'banner', text: `${OVERWRITE_NOTICE}${updatedAt === null ? '' : `（現在の試合表: ${formatClock(updatedAt)}更新）`}`, attrs: { role: 'status' } })]
      : [];
  return [
    h('p', { class: 'sub small', text: `選択中のファイル: ${preview.fileName}` }),
    ...banner,
    summaryList(preview),
    issueList(preview.report.errors, 'error'),
    issueList(preview.report.warnings, 'warning'),
    previewTable(preview),
  ].filter((node): node is HTMLElement => node !== null);
}

/**
 * A-IMPORT（ファイル選択・名簿の注記・雛形・サマリ・エラー/警告・プレビュー・確定ボタン・上書きバナー）を描く（gui-design.md 2.10）。
 * エラーがある間・未選択の間は確定ボタンを無効にして理由を示す。既存の試合表があるときは上書きバナーと「上書きして取り込む」。
 * @param props 解析結果・進行状態・スナップショット
 * @returns 本文の要素。操作は `data-action`（`download-template`・`commit-import`）とファイル選択欄の `change` で受ける
 */
export function renderImport(props: ImportProps): HTMLElement {
  const fileInput = h('input', {
    class: 'file-input',
    attrs: { id: IMPORT_FILE_INPUT_ID, type: 'file', accept: '.csv,.xlsx', 'data-input': 'import-file' },
  }) as HTMLInputElement;
  fileInput.disabled = props.state === 'analyzing' || props.state === 'saving';
  const message = stateMessage(props);
  return h('main', { class: 'admin-main' }, [
    h('p', { class: 'sub', text: `取込先: ${props.snapshot.event.name.value}` }),
    h('label', { class: 'field-label', text: '試合表のファイル（CSV・xlsx）', attrs: { for: IMPORT_FILE_INPUT_ID } }),
    fileInput,
    h('p', { class: 'notice info', text: ROSTER_NOTE }),
    h('button', { class: 'btn secondary', text: '雛形（CSV）をダウンロード', attrs: { type: 'button', 'data-action': 'download-template' } }),
    ...(message === null ? [] : [message]),
    ...(props.preview === null ? [] : previewSection(props.preview)),
    confirmSection(props),
  ]);
}
