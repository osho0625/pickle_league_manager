const BOM = '\uFEFF';
const NEWLINE = '\r\n';
const TEMPLATE_ROWS: readonly (readonly string[])[] = [
  ['ラウンド', 'コート', 'ペア1', 'ペア2'],
  ['1', 'A', '選手A・選手B', '選手C・選手D'],
  ['1', 'B', '選手E・選手F', 'OPEN'],
];

/**
 * 取込専用CSVの雛形（ヘッダー行と記入例2行）を作る（UR-008）。
 * UTF-8（BOM付き。ExcelでそのままUTF-8として開けるように）、改行はCRLF。
 * @returns CSVの文字列
 */
export function buildTemplateCsv(): string {
  return `${BOM}${TEMPLATE_ROWS.map((row) => row.join(',')).join(NEWLINE)}${NEWLINE}`;
}
