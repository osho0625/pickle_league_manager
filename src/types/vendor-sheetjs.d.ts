/**
 * vendoring した SheetJS（xlsx.mini.min.js）の型宣言。
 * 使用する公開 API（read と utils.sheet_to_json）だけを最小限で宣言する。
 * 運営ページの main.ts だけが動的 import で読み込む（閲覧ページには含めない）。
 */
declare module '@vendor/sheetjs/xlsx.mini.min.js' {
  /** read の入力形式の指定。 */
  export interface ReadOptions {
    /** 'string'（CSV 文字列）または 'array'（xlsx のバイト列）。 */
    type: 'string' | 'array';
    /** true なら CSV の値を数値・日付へ推測変換せず文字列のまま読む。 */
    raw?: boolean;
  }

  /** シート（セルの集合）。中身は SheetJS が管理するため不透明な型として扱う。 */
  export type WorkSheet = Record<string, unknown>;

  /** ブックの最小表現。先頭シートの特定に必要な項目だけを持つ。 */
  export interface WorkBook {
    SheetNames: string[];
    Sheets: Record<string, WorkSheet>;
  }

  /** sheet_to_json の出力指定。header: 1 で行配列（文字列の配列）を得る。 */
  export interface SheetToJsonOptions {
    header: 1;
    raw: boolean;
    blankrows: boolean;
    defval: string;
    /** 開始行（0始まりの絶対位置）。0 で先頭行から読み、空行を含めて行番号を保つ。 */
    range: number;
  }

  /** CSV 文字列または xlsx のバイト列からブックを読む。 */
  export function read(data: string | Uint8Array, options: ReadOptions): WorkBook;

  export const utils: {
    /** シートを行配列に変換する。 */
    sheet_to_json(sheet: WorkSheet, options: SheetToJsonOptions): string[][];
  };
}
