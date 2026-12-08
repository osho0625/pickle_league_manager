import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

// 一時フォルダに作った疑似 dist に対して、実際に scripts/check-dist.mjs を実行する（終了コードと出力を確認）。
const dirs: string[] = [];

const MANIFEST = {
  'index.html': { file: 'assets/main.js', src: 'index.html', isEntry: true, imports: ['_common.js'] },
  '_common.js': { file: 'assets/common.js' },
  'admin/index.html': { file: 'assets/admin.js', src: 'admin/index.html', isEntry: true, imports: ['_common.js'] },
  'dev/index.html': { file: 'assets/dev.js', src: 'dev/index.html', isEntry: true, imports: ['_common.js'] },
};

const BASE = '/pickle_league_manager/';
// 開発者ページは運営ページのアイコンを参照する（新しい画像は作らない）。
const ICON_FILES = ['viewer', 'admin'].flatMap((kind) => [32, 180, 192].map((size) => `icons/${kind}-${size}.png`));

/** アイコンの `<link>`（タブ用2・ホーム画面用1）を持つ HTML。 */
function pageWith(kind: string, base = BASE): string {
  return [
    '<html><head>',
    `<link rel="icon" type="image/png" sizes="32x32" href="${base}icons/${kind}-32.png">`,
    `<link rel="icon" type="image/png" sizes="192x192" href="${base}icons/${kind}-192.png">`,
    `<link rel="apple-touch-icon" sizes="180x180" href="${base}icons/${kind}-180.png">`,
    '</head></html>',
  ].join('\n');
}

/** 疑似 dist を作る。アイコンの6ファイル（サイズだけを見るので小さな固定バイト列）と HTML の参照を既定で持つ。 */
function makeDist(extra: Record<string, string | Buffer> = {}, manifest: object = MANIFEST, withoutFiles: readonly string[] = []): string {
  const dir = mkdtempSync(join(tmpdir(), 'check-dist-'));
  dirs.push(dir);
  const files: Record<string, string | Buffer> = {
    'index.html': pageWith('viewer'),
    'admin/index.html': pageWith('admin'),
    'dev/index.html': pageWith('admin'),
    'assets/main.js': 'console.log("viewer")',
    'assets/common.js': 'console.log("shared")',
    'assets/admin.js': 'console.log("admin")',
    'assets/dev.js': 'console.log("dev")',
    '.vite/manifest.json': JSON.stringify(manifest),
    ...Object.fromEntries(ICON_FILES.map((name) => [name, Buffer.alloc(64, 1)])),
    ...extra,
  };
  for (const [name, content] of Object.entries(files)) {
    if (withoutFiles.includes(name)) continue;
    const path = join(dir, name);
    mkdirSync(join(path, '..'), { recursive: true });
    writeFileSync(path, content);
  }
  return dir;
}

function run(dir: string): { status: number | null; out: string } {
  const result = spawnSync(process.execPath, ['scripts/check-dist.mjs', dir], { encoding: 'utf8' });
  return { status: result.status, out: `${result.stdout}${result.stderr}` };
}

afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

describe('scripts/check-dist.mjs', () => {
  it('問題のない配信物は終了コード0', () => {
    const { status, out } = run(makeDist());
    expect(status).toBe(0);
    expect(out).toContain('check:dist');
    expect(out).toContain('アイコンの参照OK');
  });

  it('秘密情報を含む配信物は終了コード1で、値を出力しない', () => {
    const secret = `sb_${'secret'}_${'Zz9Yy8Xx7Ww6Vv5Uu4Tt3S'}`;
    const { status, out } = run(makeDist({ 'assets/main.js': `var k="${secret}"` }));
    expect(status).toBe(1);
    expect(out).toContain('sb_secret_key');
    expect(out).not.toContain(secret);
  });

  it('閲覧ページの静的チャンクに運営用 RPC 名があれば終了コード1', () => {
    const { status, out } = run(makeDist({ 'assets/common.js': 'rpc("admin_verify_pin")' }));
    expect(status).toBe(1);
    expect(out).toContain('admin_rpc');
  });

  it('閲覧ページの静的チャンクに開発者用 RPC 名・チームのログイン RPC 名があれば終了コード1', () => {
    const dev = run(makeDist({ 'assets/common.js': 'rpc("dev_login")' }));
    expect(dev.status).toBe(1);
    expect(dev.out).toContain('dev_rpc');
    const team = run(makeDist({ 'assets/main.js': 'rpc("team_login")' }));
    expect(team.status).toBe(1);
    expect(team.out).toContain('team_auth_rpc');
  });
  it('運営ページの静的チャンクに開発者用 RPC 名があれば終了コード1（運営の admin_* は可）', () => {
    expect(run(makeDist({ 'assets/admin.js': 'rpc("admin_set_mode");rpc("team_login")' })).status).toBe(0);
    const { status, out } = run(makeDist({ 'assets/admin.js': 'rpc("dev_delete_team")' }));
    expect(status).toBe(1);
    expect(out).toContain('dev_rpc');
  });
  it('開発者ページの静的チャンクに運営用 RPC 名があれば終了コード1（開発者の dev_* は可）', () => {
    expect(run(makeDist({ 'assets/dev.js': 'rpc("dev_login")' })).status).toBe(0);
    const { status, out } = run(makeDist({ 'assets/dev.js': 'rpc("admin_set_mode")' }));
    expect(status).toBe(1);
    expect(out).toContain('admin_rpc');
  });
  it('dev/index.html が無ければ終了コード2（必須エントリ）', () => {
    expect(run(makeDist({}, MANIFEST, ['dev/index.html'])).status).toBe(2);
  });
  it('開発者ページのアイコン参照が無ければ終了コード1', () => {
    const { status, out } = run(makeDist({ 'dev/index.html': '<html><head></head></html>' }));
    expect(status).toBe(1);
    expect(out).toContain('dev/index.html');
    expect(out).toContain('icon_link_missing');
  });
  it('ソースマップ（*.map）があれば終了コード1', () => {
    const { status, out } = run(makeDist({ 'assets/main.js.map': '{}' }));
    expect(status).toBe(1);
    expect(out).toContain('source_map');
  });
  it('dist やマニフェストが無ければ終了コード2', () => {
    expect(run(join(tmpdir(), 'check-dist-not-exist')).status).toBe(2);
    const dir = makeDist();
    rmSync(join(dir, '.vite'), { recursive: true });
    expect(run(dir).status).toBe(2);
  });

  it('アイコンの参照先のファイルが無ければ終了コード1', () => {
    const { status, out } = run(makeDist({}, MANIFEST, ['icons/viewer-180.png']));
    expect(status).toBe(1);
    expect(out).toContain('icon_file_missing');
  });

  it('アイコンの href が base で始まらなければ終了コード1', () => {
    const { status, out } = run(makeDist({ 'index.html': pageWith('viewer', '/') }));
    expect(status).toBe(1);
    expect(out).toContain('icon_href_without_base');
  });

  it('apple-touch-icon の link が無ければ終了コード1', () => {
    const withoutApple = pageWith('viewer').replace(/<link rel="apple-touch-icon"[^>]*>/, '');
    const { status, out } = run(makeDist({ 'index.html': withoutApple }));
    expect(status).toBe(1);
    expect(out).toContain('apple_touch_icon_missing');
  });

  it('アイコン1枚が50KBを超えれば終了コード1', () => {
    const { status, out } = run(makeDist({ 'icons/admin-192.png': Buffer.alloc(51201, 1) }));
    expect(status).toBe(1);
    expect(out).toContain('icon_too_large');
  });

  it('1枚は50KB以下でも合計が200KBを超えれば終了コード1', () => {
    const big = Buffer.alloc(40 * 1024, 1);
    const { status, out } = run(makeDist(Object.fromEntries(ICON_FILES.map((name) => [name, big]))));
    expect(status).toBe(1);
    expect(out).toContain('icons_total_too_large');
    expect(out).not.toContain('icon_too_large');
  });
});
