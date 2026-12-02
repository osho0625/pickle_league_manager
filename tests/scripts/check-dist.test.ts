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
};

function makeDist(extra: Record<string, string> = {}, manifest: object = MANIFEST): string {
  const dir = mkdtempSync(join(tmpdir(), 'check-dist-'));
  dirs.push(dir);
  const files: Record<string, string> = {
    'index.html': '<html></html>',
    'admin/index.html': '<html></html>',
    'assets/main.js': 'console.log("viewer")',
    'assets/common.js': 'console.log("shared")',
    'assets/admin.js': 'console.log("admin")',
    '.vite/manifest.json': JSON.stringify(manifest),
    ...extra,
  };
  for (const [name, text] of Object.entries(files)) {
    const path = join(dir, name);
    mkdirSync(join(path, '..'), { recursive: true });
    writeFileSync(path, text, 'utf8');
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

  it('dist やマニフェストが無ければ終了コード2', () => {
    expect(run(join(tmpdir(), 'check-dist-not-exist')).status).toBe(2);
    const dir = makeDist();
    rmSync(join(dir, '.vite'), { recursive: true });
    expect(run(dir).status).toBe(2);
  });
});
