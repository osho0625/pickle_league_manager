/**
 * 配信物（dist/）の検査ロジック。ファイルを読まない純粋関数だけを置く。
 * 入出力（dist の走査・終了コード）は scripts/check-dist.mjs が担当する。
 * 検出した値そのものは結果に含めない（ログに秘密情報が残らないようにする）。
 */

/**
 * 禁止パターン。infra-interface-design.md 2.7 の一覧に対応する。
 * `sb_secret_` と `service_role` は、公開キー検証コード（秘密キー形式を拒否する深層防御）と
 * ログの伏字処理が文字列として正当に持つ。そのため語そのものではなく、
 * 秘密の値の形で検出する（設計同期: 実装WFフェーズ8）。
 */
export const FORBIDDEN_RULES = [
  { id: 'sb_secret_key', description: 'Supabase secret キー（sb_secret_ に続く英数字16文字以上）', pattern: /sb_secret_[A-Za-z0-9_-]{16,}/ },
  { id: 'service_role_claim', description: 'service_role ロールを持つトークン定義', pattern: /["'`]role["'`]\s*:\s*["'`]service_role["'`]/ },
  { id: 'jwt', description: 'JWT 形式のトークン（旧 anon / service_role キーを含む）', pattern: /eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/ },
  { id: 'pem_block', description: 'PEM 形式の鍵・証明書ブロック', pattern: /-----BEGIN/ },
  { id: 'pin_hash', description: 'PIN ハッシュに関する語（pin_hash）', pattern: /pin_hash/ },
  { id: 'set_admin_pin', description: 'PIN 登録関数名（set_admin_pin）', pattern: /set_admin_pin/ },
  { id: 'admin_pin', description: 'PIN 保管テーブル名（admin_pin）', pattern: /admin_pin/ },
  { id: 'connection_string', description: 'パスワード付きの DB 接続文字列', pattern: /postgres(?:ql)?:\/\/[^\s"'`/:@]+:[^\s"'`/@]+@/ },
];

/** 閲覧ページから静的にたどれるチャンクに含めてはならない内容。 */
export const VIEWER_FORBIDDEN_CONTENT = [
  { id: 'admin_rpc', description: '運営用 RPC 名（admin_*）', pattern: /\badmin_[a-z_]+/ },
  { id: 'sheetjs', description: 'SheetJS', pattern: /sheetjs/i },
];

/** 閲覧ページから静的にたどれるチャンクに含めてはならない元ファイル（マニフェストの src）。 */
export const VIEWER_FORBIDDEN_SOURCES = [
  { id: 'sheetjs_source', description: 'SheetJS のチャンク', pattern: /sheetjs|xlsx\.mini/i },
  { id: 'qrcode_source', description: 'qrcode のチャンク', pattern: /node_modules\/qrcode\//i },
  { id: 'admin_source', description: '運営ページのコード', pattern: /(?:^|\/)admin\/|presentation\/admin|infrastructure\/admin|application\/admin/i },
];

/** vite.config.ts の base と同じ公開パス。 */
export const DIST_BASE = '/pickle_league_manager/';
/** アイコン1枚の容量の上限（50KB）。 */
export const ICON_MAX_BYTES = 51200;
/** アイコン全体の容量の上限（200KB）。 */
export const ICON_TOTAL_MAX_BYTES = 204800;

const ICONS_TOTAL_LABEL = '(アイコン全体)';

/**
 * @param {string} text
 * @param {number} index
 * @returns {number} 1始まりの行番号
 */
function lineOf(text, index) {
  let line = 1;
  for (let i = 0; i < index; i += 1) if (text.charCodeAt(i) === 10) line += 1;
  return line;
}

/**
 * ファイルの本文から禁止パターンを探す。
 * @param {{ path: string, text: string }[]} files 検査するファイル
 * @returns {{ file: string, rule: string, description: string, line: number }[]}
 */
export function scanForbiddenPatterns(files) {
  const findings = [];
  for (const { path, text } of files) {
    for (const rule of FORBIDDEN_RULES) {
      const flags = rule.pattern.flags.includes('g') ? rule.pattern.flags : `${rule.pattern.flags}g`;
      for (const m of text.matchAll(new RegExp(rule.pattern.source, flags))) {
        findings.push({ file: path, rule: rule.id, description: rule.description, line: lineOf(text, m.index) });
      }
    }
  }
  return findings;
}

/**
 * マニフェストのエントリから、静的 import（`imports`）だけをたどって到達するチャンクを集める。
 * 動的 import（`dynamicImports`）は対象外（初回表示で読み込まれないため）。
 * @param {Record<string, { file: string, src?: string, imports?: string[] }>} manifest Vite のマニフェスト
 * @param {string} entryKey 起点のキー（閲覧ページは `index.html`）
 * @returns {{ key: string, file: string, src: string }[]} 起点を含む到達チャンク
 */
export function collectStaticClosure(manifest, entryKey) {
  if (manifest[entryKey] === undefined) throw new Error(`マニフェストに ${entryKey} がありません`);
  const seen = new Set();
  const order = [];
  const stack = [entryKey];
  while (stack.length > 0) {
    const key = stack.pop();
    if (seen.has(key)) continue;
    seen.add(key);
    const chunk = manifest[key];
    if (chunk === undefined) throw new Error(`マニフェストに ${key} がありません（imports の参照切れ）`);
    order.push({ key, file: chunk.file, src: chunk.src ?? key });
    for (const next of chunk.imports ?? []) stack.push(next);
  }
  return order;
}

/**
 * 閲覧ページの静的チャンクに、運営用コード・SheetJS・qrcode が混入していないか調べる。
 * 元ファイル名（マニフェスト）と、チャンク本文の両方で確認する。
 * @param {Record<string, { file: string, src?: string, imports?: string[] }>} manifest Vite のマニフェスト
 * @param {(file: string) => string} readChunk dist からの相対パスでチャンク本文を返す関数
 * @param {string} [entryKey] 閲覧ページの起点（既定 `index.html`）
 * @returns {{ file: string, rule: string, description: string, line: number }[]}
 */
export function checkViewerBundle(manifest, readChunk, entryKey = 'index.html') {
  const findings = [];
  for (const { key, file, src } of collectStaticClosure(manifest, entryKey)) {
    for (const rule of VIEWER_FORBIDDEN_SOURCES) {
      if (rule.pattern.test(src) || rule.pattern.test(key)) {
        findings.push({ file, rule: rule.id, description: rule.description, line: 0 });
      }
    }
    if (!file.endsWith('.js')) continue;
    const text = readChunk(file);
    for (const rule of VIEWER_FORBIDDEN_CONTENT) {
      const m = rule.pattern.exec(text);
      if (m !== null) findings.push({ file, rule: rule.id, description: rule.description, line: lineOf(text, m.index) });
    }
  }
  return findings;
}

/**
 * `<link ...>` タグの属性を名前（小文字）→値の対応にする。値は `"` または `'` で囲まれたものだけを読む。
 * @param {string} tag
 * @returns {Map<string, string>}
 */
function attributesOf(tag) {
  const attributes = new Map();
  for (const m of tag.matchAll(/([A-Za-z][A-Za-z0-9-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) {
    attributes.set(m[1].toLowerCase(), m[2] ?? m[3] ?? '');
  }
  return attributes;
}

/**
 * `href` を dist からの相対パスにする。base で始まらない場合は null、`..` を含む場合は空文字（存在しない扱い）。
 * @param {string} href
 * @param {string} base
 * @returns {string | null}
 */
function distPathOf(href, base) {
  if (!href.startsWith(base)) return null;
  const path = href.slice(base.length).split(/[?#]/)[0];
  return path.split('/').includes('..') ? '' : path;
}

/**
 * HTML のアイコンの参照（link rel=icon・apple-touch-icon）を検査する。
 * 参照先が base で始まること・dist にファイルがあること・容量が上限以内であることを確かめる。
 * href の値そのものは結果に含めない。
 * @param {{ path: string, text: string }[]} pages 検査する HTML（dist/index.html・dist/admin/index.html）
 * @param {(distPath: string) => { exists: boolean, bytes: number }} fileInfo dist からの相対パスでファイルの有無と容量を返す関数
 * @param {string} [base] 公開パス（既定 DIST_BASE）
 * @returns {{ file: string, rule: string, description: string, line: number }[]}
 */
export function checkIconLinks(pages, fileInfo, base = DIST_BASE) {
  if (pages.length === 0) throw new RangeError('検査する HTML がありません');
  if (base === '') throw new RangeError('base が空です');
  const findings = [];
  const sizes = new Map();
  for (const { path, text } of pages) {
    let hasIcon = false;
    let hasAppleTouchIcon = false;
    for (const m of text.matchAll(/<link\b[^>]*>/gi)) {
      const attributes = attributesOf(m[0]);
      const rels = (attributes.get('rel') ?? '').toLowerCase().split(/\s+/);
      const isIcon = rels.includes('icon');
      const isAppleTouchIcon = rels.includes('apple-touch-icon');
      if (!isIcon && !isAppleTouchIcon) continue;
      hasIcon = hasIcon || isIcon;
      hasAppleTouchIcon = hasAppleTouchIcon || isAppleTouchIcon;
      const line = lineOf(text, m.index);
      const report = (rule, description) => findings.push({ file: path, rule, description, line });
      const href = attributes.get('href') ?? '';
      if (href === '') {
        report('icon_href_missing', 'アイコンの参照先（href）がありません');
        continue;
      }
      const distPath = distPathOf(href, base);
      if (distPath === null) {
        report('icon_href_without_base', 'アイコンの参照先が公開パス（base）で始まっていません');
        continue;
      }
      const info = distPath === '' ? { exists: false, bytes: 0 } : fileInfo(distPath);
      if (!info.exists) {
        report('icon_file_missing', 'アイコンのファイルが dist にありません');
        continue;
      }
      sizes.set(distPath, info.bytes);
      if (info.bytes > ICON_MAX_BYTES) report('icon_too_large', 'アイコン1枚の容量が上限（50KB）を超えています');
    }
    if (!hasIcon) findings.push({ file: path, rule: 'icon_link_missing', description: 'タブ用アイコン（link rel=icon）の参照がありません', line: 0 });
    if (!hasAppleTouchIcon) {
      findings.push({ file: path, rule: 'apple_touch_icon_missing', description: 'ホーム画面用アイコン（link rel=apple-touch-icon）の参照がありません', line: 0 });
    }
  }
  const total = [...sizes.values()].reduce((sum, bytes) => sum + bytes, 0);
  if (total > ICON_TOTAL_MAX_BYTES) {
    findings.push({ file: ICONS_TOTAL_LABEL, rule: 'icons_total_too_large', description: 'アイコン全体の容量が上限（200KB）を超えています', line: 0 });
  }
  return findings;
}