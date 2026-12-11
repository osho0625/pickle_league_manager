import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  BUNDLE_RULES,
  checkAdminBundle,
  checkBundle,
  checkDevBundle,
  checkIconLinks,
  checkNoSourceMaps,
  checkViewerBundle,
  collectStaticClosure,
  DIST_BASE,
  ICON_MAX_BYTES,
  ICON_TOTAL_MAX_BYTES,
  scanForbiddenPatterns,
  type IconFileInfo,
  type Manifest,
} from '../../scripts/lib/dist-check.mjs';

// 秘密に見える文字列は、リポジトリの秘密情報スキャンに誤検知されないよう、連結して作る。
const FAKE_SECRET_KEY = `sb_${'secret'}_${'A1b2C3d4E5f6G7h8I9j0K1'}`;
const FAKE_JWT = ['eyJ' + 'hbGciOiJIUzI1NiJ9', 'eyJ' + 'yb2xlIjoic2VydmljZV9yb2xlIn0', 'c2lnbmF0dXJlLXRlc3Q'].join('.');
const FAKE_CONNECTION = `postgresql://postgres.ref:${'pass' + 'word1'}@aws-0.pooler.example.test:5432/postgres`;

function scan(text: string): string[] {
  return scanForbiddenPatterns([{ path: 'assets/a.js', text }]).map((f) => f.rule);
}

describe('scanForbiddenPatterns 検出する例', () => {
  it('secret キー（sb_secret_ に続く値）', () => {
    expect(scan(`const k="${FAKE_SECRET_KEY}";`)).toEqual(['sb_secret_key']);
  });

  it('JWT 形式（旧 anon / service_role キー）', () => {
    expect(scan(`const k="${FAKE_JWT}";`)).toContain('jwt');
  });

  it('role が service_role のトークン定義', () => {
    expect(scan('{"role":"service_role","iss":"supabase"}')).toEqual(['service_role_claim']);
  });

  it('PEM ブロック', () => {
    expect(scan('-----BEGIN PRIVATE KEY-----')).toEqual(['pem_block']);
  });

  it('PIN 関連の語（pin_hash・set_admin_pin・admin_pin）', () => {
    expect(scan('select pin_hash from t')).toEqual(['pin_hash']);
    // set_admin_pin は admin_pin も含む語なので、両方のルールに該当する。
    expect(scan('rpc("set_admin_pin")')).toEqual(['set_admin_pin', 'admin_pin']);
    expect(scan('from private.admin_pin')).toEqual(['admin_pin']);
  });

  it('パスワード付きの接続文字列', () => {
    expect(scan(`const u="${FAKE_CONNECTION}";`)).toEqual(['connection_string']);
  });

  it('行番号を返し、検出した値そのものは結果に含めない', () => {
    const findings = scanForbiddenPatterns([{ path: 'x.js', text: `a\nb\n${FAKE_SECRET_KEY}` }]);
    expect(findings).toHaveLength(1);
    expect(findings[0]?.line).toBe(3);
    expect(JSON.stringify(findings)).not.toContain(FAKE_SECRET_KEY);
  });

  it('同じパターンが複数あれば件数分を返す', () => {
    expect(scan('pin_hash pin_hash')).toEqual(['pin_hash', 'pin_hash']);
  });
});

describe('scanForbiddenPatterns 誤検知しない例（実際の dist にある正当なコード）', () => {
  it('公開キー形式の検証が持つ sb_secret_ ・ service_role の語', () => {
    const legit = 'e.startsWith(`sb_publishable_`)||e.startsWith(`sb_secret_`),fs=`sb_secret_`,ms=`service_role`';
    expect(scan(legit)).toEqual([]);
  });

  it('伏字処理が持つ正規表現リテラル（sb_secret_ と JWT）', () => {
    const legit = '$o=/sb_secret_[A-Za-z0-9_-]+/g,es=/eyJ[A-Za-z0-9_-]+\\\\.[A-Za-z0-9_-]+\\\\.[A-Za-z0-9_-]+/g';
    expect(scan(legit)).toEqual([]);
  });

  it('公開キーの値・運営用 RPC 名（admin_verify_pin など）・通常の URL', () => {
    const legit = 'key="sb_publishable_Abcdefghijklmnop1234";rpc("admin_verify_pin");u="https://x.supabase.co";h="postgres is a db"';
    expect(scan(legit)).toEqual([]);
  });
});

const MANIFEST: Manifest = {
  'index.html': { file: 'assets/main.js', src: 'index.html', imports: ['_common.js'] },
  '_common.js': { file: 'assets/common.js' },
  'admin/index.html': { file: 'assets/admin.js', src: 'admin/index.html', imports: ['_common.js'] },
  'dev/index.html': { file: 'assets/dev.js', src: 'dev/index.html', imports: ['_common.js'] },
};

function bundle(manifest: Manifest, texts: Record<string, string> = {}): string[] {
  return checkViewerBundle(manifest, (file) => texts[file] ?? '').map((f) => f.rule);
}

function adminBundle(manifest: Manifest, texts: Record<string, string> = {}): string[] {
  return checkAdminBundle(manifest, (file) => texts[file] ?? '').map((f) => f.rule);
}
function devBundle(manifest: Manifest, texts: Record<string, string> = {}): string[] {
  return checkDevBundle(manifest, (file) => texts[file] ?? '').map((f) => f.rule);
}
describe('collectStaticClosure', () => {
  it('静的 import だけをたどり、動的 import は含めない', () => {
    const manifest: Manifest = {
      ...MANIFEST,
      'index.html': { file: 'assets/main.js', src: 'index.html', imports: ['_common.js'], dynamicImports: ['lazy.js'] } as Manifest[string],
      'lazy.js': { file: 'assets/lazy.js', src: 'lazy.js' },
    };
    expect(collectStaticClosure(manifest, 'index.html').map((c) => c.file).sort()).toEqual(['assets/common.js', 'assets/main.js']);
  });

  it('起点が無い・参照切れはエラー', () => {
    expect(() => collectStaticClosure(MANIFEST, 'none.html')).toThrow();
    expect(() => collectStaticClosure({ 'index.html': { file: 'a.js', imports: ['x'] } }, 'index.html')).toThrow();
  });
});

describe('checkViewerBundle 開発者・チーム認証・練習の書き込み RPC', () => {
  it('閲覧側チャンクに dev_*（6本）・team_login・team_logout・practice の書き込み RPC があれば検出する', () => {
    expect(bundle(MANIFEST, { 'assets/main.js': 'rpc("dev_login")' })).toEqual(['dev_rpc']);
    expect(bundle(MANIFEST, { 'assets/main.js': 'rpc("dev_reset_operator_pin")' })).toEqual(['dev_rpc']);
    expect(bundle(MANIFEST, { 'assets/main.js': 'rpc("team_login")' })).toEqual(['team_auth_rpc']);
    expect(bundle(MANIFEST, { 'assets/main.js': 'rpc("team_logout")' })).toEqual(['team_auth_rpc']);
    expect(bundle(MANIFEST, { 'assets/main.js': 'rpc("practice_save_round")' })).toEqual(['practice_write_rpc']);
    expect(bundle(MANIFEST, { 'assets/main.js': 'rpc("practice_get_state")' })).toEqual(['practice_write_rpc']);
  });
  it('閲覧が使う読み取り（get_team・get_practice_view・get_snapshot・practice_revision）は許可する', () => {
    const text = 'rpc("get_team");rpc("get_practice_view");rpc("get_snapshot");const r=x.practice_revision;';
    expect(bundle(MANIFEST, { 'assets/main.js': text })).toEqual([]);
  });
  it('閲覧側の静的チャンクが開発者のコードの元ファイルなら検出する', () => {
    const dev: Manifest = { ...MANIFEST, '_common.js': { file: 'assets/c.js', src: 'src/presentation/dev/main.ts' } };
    expect(bundle(dev)).toEqual(['dev_source']);
    const entry: Manifest = { ...MANIFEST, '_common.js': { file: 'assets/c.js', src: 'dev/index.html' } };
    expect(bundle(entry)).toEqual(['dev_source']);
  });
  it('パス名の一部に dev/ があるライブラリ（node_modules/x/dev/）は誤検出しない', () => {
    const lib: Manifest = { ...MANIFEST, '_common.js': { file: 'assets/c.js', src: 'node_modules/some-lib/dev/index.js' } };
    expect(bundle(lib)).toEqual([]);
  });
  it('開発者ページ側のチャンク本文は閲覧の検査対象外', () => {
    expect(bundle(MANIFEST, { 'assets/dev.js': 'dev_login dev_delete_team' })).toEqual([]);
  });
});
describe('チーム一覧の取得口（list_team_choices・読み取り実装）は運営ページだけが使う', () => {
  it('閲覧のチャンク本文に list_team_choices があれば team_choices_rpc で検出する', () => {
    expect(bundle(MANIFEST, { 'assets/main.js': 'rpc("list_team_choices")' })).toEqual(['team_choices_rpc']);
    expect(bundle(MANIFEST, { 'assets/common.js': 'x.rpc(\'list_team_choices\')' })).toEqual(['team_choices_rpc']);
  });
  it('閲覧のチャンク本文に list_team_choices がなければ検出しない（get_team など閲覧が使う名前や、語の一部だけの一致は対象外）', () => {
    expect(bundle(MANIFEST, { 'assets/main.js': 'rpc("get_team");rpc("get_snapshot");const a="team_choices";const b="list_team";' })).toEqual([]);
    expect(bundle(MANIFEST, { 'assets/main.js': 'const c="my_list_team_choices_x";' })).toEqual([]);
  });
  it('閲覧の静的チャンクの元ファイルが supabase-team-choice-reader なら team_choice_source で検出する', () => {
    const reader: Manifest = { ...MANIFEST, '_common.js': { file: 'assets/c.js', src: 'src/infrastructure/supabase/supabase-team-choice-reader.ts' } };
    expect(bundle(reader)).toEqual(['team_choice_source']);
  });
  it('閲覧の静的チャンクの元ファイルが team-choice-service なら team_choice_source で検出する', () => {
    const service: Manifest = { ...MANIFEST, '_common.js': { file: 'assets/c.js', src: 'src/application/admin/team-choice-service.ts' } };
    expect(bundle(service)).toContain('team_choice_source');
    const other: Manifest = { ...MANIFEST, '_common.js': { file: 'assets/c.js', src: 'src/application/other/team-choice-service.ts' } };
    expect(bundle(other)).toEqual(['team_choice_source']);
  });
  it('元ファイル名の大文字小文字が違っても検出する', () => {
    const upper: Manifest = { ...MANIFEST, '_common.js': { file: 'assets/c.js', src: 'src/infrastructure/supabase/Supabase-Team-Choice-Reader.ts' } };
    expect(bundle(upper)).toEqual(['team_choice_source']);
  });
  it('運営ページのチャンクが list_team_choices・読み取り実装を含んでも検出しない（運営は使ってよい）', () => {
    expect(adminBundle(MANIFEST, { 'assets/admin.js': 'rpc("list_team_choices")' })).toEqual([]);
    const reader: Manifest = { ...MANIFEST, '_common.js': { file: 'assets/c.js', src: 'src/infrastructure/supabase/supabase-team-choice-reader.ts' } };
    expect(adminBundle(reader)).toEqual([]);
  });
  it('閲覧の禁止規則の一覧に team_choices_rpc と team_choice_source が含まれる', () => {
    expect(BUNDLE_RULES.viewer.contents.map((rule) => rule.id)).toContain('team_choices_rpc');
    expect(BUNDLE_RULES.viewer.sources.map((rule) => rule.id)).toContain('team_choice_source');
    expect(BUNDLE_RULES.admin.contents.map((rule) => rule.id)).not.toContain('team_choices_rpc');
    expect(BUNDLE_RULES.admin.sources.map((rule) => rule.id)).not.toContain('team_choice_source');
  });
});
describe('checkAdminBundle（運営バンドルに開発者のコードを含めない）', () => {
  it('混入が無ければ指摘なし（運営は admin_*・team_login・practice_* を使ってよい）', () => {
    expect(adminBundle(MANIFEST, { 'assets/admin.js': 'rpc("admin_set_mode");rpc("team_login");rpc("practice_save_round")' })).toEqual([]);
  });
  it('開発者用 RPC 名・開発者のソースがあれば検出する', () => {
    expect(adminBundle(MANIFEST, { 'assets/admin.js': 'rpc("dev_list_teams")' })).toEqual(['dev_rpc']);
    const dev: Manifest = { ...MANIFEST, '_common.js': { file: 'assets/c.js', src: 'src/infrastructure/dev/x.ts' } };
    expect(adminBundle(dev)).toEqual(['dev_source']);
  });
  it('閲覧・開発者側のチャンク本文は検査対象外', () => {
    expect(adminBundle(MANIFEST, { 'assets/main.js': 'dev_login', 'assets/dev.js': 'dev_login' })).toEqual([]);
  });
});
describe('checkDevBundle（開発者バンドルに運営・閲覧のコードと SheetJS を含めない）', () => {
  it('混入が無ければ指摘なし（dev_* は使ってよい。qrcode も可）', () => {
    const qr: Manifest = { ...MANIFEST, '_common.js': { file: 'assets/c.js', src: 'node_modules/qrcode/lib/browser.js' } };
    expect(devBundle(qr, { 'assets/dev.js': 'rpc("dev_login");rpc("dev_delete_team")' })).toEqual([]);
  });
  it('admin_*・practice の書き込み RPC・team_login の名前があれば検出する', () => {
    expect(devBundle(MANIFEST, { 'assets/dev.js': 'rpc("admin_set_mode")' })).toEqual(['admin_rpc']);
    expect(devBundle(MANIFEST, { 'assets/dev.js': 'rpc("practice_set_result")' })).toEqual(['practice_write_rpc']);
    expect(devBundle(MANIFEST, { 'assets/dev.js': 'rpc("team_login")' })).toEqual(['team_auth_rpc']);
  });
  it('運営・閲覧のソースと SheetJS の元ファイルがあれば検出する', () => {
    const sheet: Manifest = { ...MANIFEST, '_common.js': { file: 'assets/c.js', src: 'vendor/sheetjs/xlsx.mini.min.js' } };
    expect(devBundle(sheet)).toEqual(['sheetjs_source']);
    const admin: Manifest = { ...MANIFEST, '_common.js': { file: 'assets/c.js', src: 'src/presentation/admin/main.ts' } };
    expect(devBundle(admin)).toEqual(['admin_source']);
    const viewer: Manifest = { ...MANIFEST, '_common.js': { file: 'assets/c.js', src: 'src/presentation/viewer/render.ts' } };
    expect(devBundle(viewer)).toEqual(['viewer_source']);
  });
  it('起点が無ければエラー（dev/index.html が必須）', () => {
    const withoutDev: Manifest = { ...MANIFEST };
    delete withoutDev['dev/index.html'];
    expect(() => checkDevBundle(withoutDev, () => '')).toThrow();
  });
  it('checkBundle は規則を引数で受ける', () => {
    const rules = { contents: [{ id: 'x', description: 'x', pattern: /forbidden/ }], sources: [] };
    expect(checkBundle(MANIFEST, (file) => (file === 'assets/main.js' ? 'forbidden' : ''), 'index.html', rules).map((f) => f.rule)).toEqual(['x']);
    expect(BUNDLE_RULES.dev.entryKey).toBe('dev/index.html');
  });
});
describe('閲覧の禁止正規表現の網羅（A12）', () => {
  it('マイグレーションの public.(practice_|dev_|admin_|team_) の関数は、閲覧が許可する名前以外すべて閲覧の禁止に一致する', () => {
    const sql = readFileSync('supabase/migrations/20261210100000_team_mode.sql', 'utf8');
    const names = new Set(
      [...sql.matchAll(/create\s+(?:or\s+replace\s+)?function\s+public\.((?:practice_|dev_|admin_|team_)\w+)/gi)].map((m) => m[1] ?? ''),
    );
    expect(names.size).toBeGreaterThan(20);
    expect(names.has('team_login') && names.has('team_logout')).toBe(true);
    expect(names.has('practice_get_state')).toBe(true);
    const allowed = new Set(['get_team', 'get_practice_view', 'get_snapshot']);
    for (const name of names) {
      if (allowed.has(name)) continue;
      const forbidden = BUNDLE_RULES.viewer.contents.some((rule) => rule.pattern.test(name));
      expect(forbidden, `${name} が閲覧の禁止に一致しない`).toBe(true);
    }
  });
});
describe('checkNoSourceMaps', () => {
  it('*.map があれば検出し、なければ指摘なし', () => {
    expect(checkNoSourceMaps(['index.html', 'assets/a.js', 'assets/a.js.map']).map((f) => [f.file, f.rule])).toEqual([
      ['assets/a.js.map', 'source_map'],
    ]);
    expect(checkNoSourceMaps(['index.html', 'assets/a.js'])).toEqual([]);
  });
});
describe('scanForbiddenPatterns 追加の禁止語（トークン・開発者PIN・チームPIN）', () => {
  it('admin_token・dev_pin・team_pin・token_hash・private の内部名を検出する', () => {
    expect(scan('private.admin_token')).toEqual(['admin_token', 'private_internal']);
    expect(scan('from private.dev_pin')).toEqual(['dev_pin', 'private_internal']);
    expect(scan('x.team_pin')).toEqual(['team_pin']);
    expect(scan('select token_hash')).toEqual(['token_hash']);
    expect(scan('private.check_token(')).toEqual(['private_internal']);
    expect(scan('private.set_team_pin(')).toEqual(['team_pin', 'private_internal']);
  });
  it('単純な private. や p_pin・p_new_pin・p_token は誤検出しない', () => {
    expect(scan('const a="private.x";f(p_pin,p_new_pin,p_token)')).toEqual([]);
  });
});
describe('checkViewerBundle', () => {
  it('混入が無ければ指摘なし（運営ページが SheetJS を使っていても閲覧側が無関係ならOK）', () => {
    expect(bundle(MANIFEST, { 'assets/main.js': 'viewer', 'assets/common.js': 'shared' })).toEqual([]);
  });

  it('閲覧側の静的チャンクが SheetJS・qrcode・運営コードの元ファイルなら検出する', () => {
    const sheet: Manifest = { ...MANIFEST, '_common.js': { file: 'assets/c.js', src: 'vendor/sheetjs/xlsx.mini.min.js' } };
    expect(bundle(sheet)).toEqual(['sheetjs_source']);
    const qr: Manifest = { ...MANIFEST, '_common.js': { file: 'assets/c.js', src: 'node_modules/qrcode/lib/browser.js' } };
    expect(bundle(qr)).toEqual(['qrcode_source']);
    const admin: Manifest = { ...MANIFEST, 'index.html': { file: 'assets/m.js', src: 'index.html', imports: ['admin/index.html'] } };
    expect(bundle(admin)).toEqual(['admin_source']);
  });

  it('閲覧側チャンクの本文に運営用 RPC 名・SheetJS があれば検出する', () => {
    expect(bundle(MANIFEST, { 'assets/common.js': 'rpc("admin_verify_pin")' })).toEqual(['admin_rpc']);
    expect(bundle(MANIFEST, { 'assets/main.js': 'SheetJS 0.20' })).toEqual(['sheetjs']);
  });

  it('運営ページ側のチャンク本文は検査対象外（閲覧の閉包に入らない）', () => {
    expect(bundle(MANIFEST, { 'assets/admin.js': 'admin_verify_pin SheetJS' })).toEqual([]);
  });
});

const BASE = '/pickle_league_manager/';

/** 3つの `<link>`（タブ用2・ホーム画面用1）を持つ HTML。 */
function pageWith(kind: string, base = BASE): string {
  return [
    '<html><head>',
    `<link rel="icon" type="image/png" sizes="32x32" href="${base}icons/${kind}-32.png" />`,
    `<link rel="icon" type="image/png" sizes="192x192" href="${base}icons/${kind}-192.png" />`,
    `<link rel="apple-touch-icon" sizes="180x180" href="${base}icons/${kind}-180.png" />`,
    '</head></html>',
  ].join('\n');
}

const GOOD_PAGES = [
  { path: 'index.html', text: pageWith('viewer') },
  { path: 'admin/index.html', text: pageWith('admin') },
  { path: 'dev/index.html', text: pageWith('admin') },
];

/** 指定した名前だけが存在し、容量が `bytes` のファイル情報。 */
function filesOf(existing: readonly string[] | 'all', bytes = 1000): (distPath: string) => IconFileInfo {
  return (distPath) => (existing === 'all' || existing.includes(distPath) ? { exists: true, bytes } : { exists: false, bytes: 0 });
}

const icons = (pages: { path: string; text: string }[], info = filesOf('all'), base?: string): string[] =>
  checkIconLinks(pages, info, base).map((finding) => finding.rule);

describe('checkIconLinks', () => {
  it('定数（base・容量の上限）が設計どおり', () => {
    expect(DIST_BASE).toBe('/pickle_league_manager/');
    expect(ICON_MAX_BYTES).toBe(50 * 1024);
    expect(ICON_TOTAL_MAX_BYTES).toBe(200 * 1024);
  });

  it('3つの link・3ページ（閲覧・運営・開発者。開発者は運営のアイコンを参照）がそろっていれば指摘なし', () => {
    expect(icons(GOOD_PAGES)).toEqual([]);
  });

  it('属性の順・引用符（" と \'）・タグの大文字小文字が違っても読める', () => {
    const text = `<LINK HREF='${BASE}icons/viewer-32.png' REL='icon'><link href="${BASE}icons/viewer-180.png" rel="apple-touch-icon">`;
    expect(icons([{ path: 'index.html', text }])).toEqual([]);
  });

  it('rel="shortcut icon" もタブ用として数える', () => {
    const text = `<link rel="shortcut icon" href="${BASE}icons/viewer-32.png"><link rel="apple-touch-icon" href="${BASE}icons/viewer-180.png">`;
    expect(icons([{ path: 'index.html', text }])).toEqual([]);
  });

  it('href の ?v=1 と # は除いてファイルを探す', () => {
    const text = `<link rel="icon" href="${BASE}icons/viewer-32.png?v=1"><link rel="apple-touch-icon" href="${BASE}icons/viewer-180.png#x">`;
    const seen: string[] = [];
    const info = (distPath: string): IconFileInfo => {
      seen.push(distPath);
      return { exists: true, bytes: 10 };
    };
    expect(icons([{ path: 'index.html', text }], info)).toEqual([]);
    expect(seen).toEqual(['icons/viewer-32.png', 'icons/viewer-180.png']);
  });

  it('タブ用・ホーム画面用の link が無ければ指摘する', () => {
    expect(icons([{ path: 'index.html', text: '<html></html>' }])).toEqual(['icon_link_missing', 'apple_touch_icon_missing']);
    const onlyTab = `<link rel="icon" href="${BASE}icons/viewer-32.png">`;
    expect(icons([{ path: 'index.html', text: onlyTab }])).toEqual(['apple_touch_icon_missing']);
  });

  it('href が無い・空なら icon_href_missing', () => {
    const text = `<link rel="icon"><link rel="icon" href=""><link rel="apple-touch-icon" href="${BASE}icons/viewer-180.png">`;
    expect(icons([{ path: 'index.html', text }])).toEqual(['icon_href_missing', 'icon_href_missing']);
  });

  it('base で始まらない href（base なし・外部 URL）は icon_href_without_base', () => {
    const text = [
      '<link rel="icon" href="/icons/viewer-32.png">',
      '<link rel="icon" href="https://example.test/viewer-192.png">',
      `<link rel="apple-touch-icon" href="${BASE}icons/viewer-180.png">`,
    ].join('');
    expect(icons([{ path: 'index.html', text }])).toEqual(['icon_href_without_base', 'icon_href_without_base']);
  });

  it('参照先のファイルが無ければ icon_file_missing', () => {
    expect(icons(GOOD_PAGES, filesOf(['icons/viewer-32.png']))).toEqual(
      Array.from({ length: 8 }, () => 'icon_file_missing'),
    );
  });

  it('.. を含む参照は存在しない扱い', () => {
    const text = `<link rel="icon" href="${BASE}../secret.png"><link rel="apple-touch-icon" href="${BASE}icons/viewer-180.png">`;
    expect(icons([{ path: 'index.html', text }])).toEqual(['icon_file_missing']);
  });

  it('1枚が上限を超えれば icon_too_large、上限ちょうどは指摘なし', () => {
    expect(icons(GOOD_PAGES, filesOf('all', ICON_MAX_BYTES + 1))).toContain('icon_too_large');
    expect(icons([GOOD_PAGES[0]!], filesOf('all', ICON_MAX_BYTES))).toEqual([]);
  });

  it('同じファイルは合計に二重に数えない', () => {
    const perFile = Math.floor(ICON_TOTAL_MAX_BYTES / 6);
    expect(icons(GOOD_PAGES, filesOf('all', perFile))).toEqual([]);
    const twice = [GOOD_PAGES[0]!, GOOD_PAGES[0]!];
    // 3ファイル×上限ちょうど（153600）は合計上限以内。二重に数えると 307200 で超える。
    expect(icons(twice, filesOf('all', ICON_MAX_BYTES))).toEqual([]);
  });

  it('合計が上限を超えれば icons_total_too_large', () => {
    const findings = checkIconLinks(GOOD_PAGES, filesOf('all', 40 * 1024));
    expect(findings.map((finding) => finding.rule)).toEqual(['icons_total_too_large']);
    expect(findings[0]).toMatchObject({ file: '(アイコン全体)', line: 0 });
  });

  it('指摘に link の行番号を入れ、href の値は結果に含めない', () => {
    const text = `<html>\n<link rel="icon" href="/secret-path/viewer-32.png">\n<link rel="apple-touch-icon" href="${BASE}icons/viewer-180.png">`;
    const findings = checkIconLinks([{ path: 'index.html', text }], filesOf('all'));
    expect(findings).toHaveLength(1);
    expect(findings[0]).toMatchObject({ file: 'index.html', rule: 'icon_href_without_base', line: 2 });
    expect(JSON.stringify(findings)).not.toContain('secret-path');
  });

  it('base を引数で変えられる', () => {
    expect(icons([{ path: 'index.html', text: pageWith('viewer', '/x/') }], filesOf('all'), '/x/')).toEqual([]);
  });

  it('pages が空・base が空なら RangeError', () => {
    expect(() => checkIconLinks([], filesOf('all'))).toThrow(RangeError);
    expect(() => checkIconLinks(GOOD_PAGES, filesOf('all'), '')).toThrow(RangeError);
  });
});