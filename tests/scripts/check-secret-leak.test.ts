import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { buildVariants, findLeakLines, GitLogScanner } from '../../scripts/lib/secret-leak.mjs';
// 値は試験内で乱数生成する（固定値を置かない）。
const randomValue = (): string => `v${randomBytes(9).toString('hex')}`;
const SCRIPT = resolve('scripts/check-secret-leak.mjs');
const dirs: string[] = [];
afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});
function git(cwd: string, ...args: string[]): void {
  const r = spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.test', '-c', 'commit.gpgsign=false', ...args], { cwd, encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`git ${args[0]} が失敗しました`);
}
/** 一時リポジトリ（最初のコミット済み）を作る。 */
function makeRepo(): string {
  const dir = mkdtempSync(join(tmpdir(), 'secret-leak-'));
  dirs.push(dir);
  git(dir, 'init', '-q');
  writeFileSync(join(dir, 'README.md'), 'clean\n');
  git(dir, 'add', '.');
  git(dir, 'commit', '-q', '-m', 'init');
  return dir;
}
function run(cwd: string, env: Record<string, string>, args: string[] = []): { status: number | null; out: string } {
  const base: NodeJS.ProcessEnv = { ...process.env };
  delete base['DEV_PIN_VALUE'];
  delete base['ADMIN_PIN_VALUE'];
  const r = spawnSync(process.execPath, [SCRIPT, '--build-log', join(cwd, 'no-build-log.txt'), ...args], { cwd, encoding: 'utf8', env: { ...base, ...env } });
  return { status: r.status, out: `${r.stdout}${r.stderr}` };
}
describe('buildVariants', () => {
  it('値そのものとエンコード変形（JSON・SQL・URL・Base64・base64url）を含む', () => {
    const value = `a'b"c d${randomBytes(3).toString('hex')}é`;
    const variants = buildVariants(value);
    expect(variants).toContain(value);
    expect(variants).toContain(JSON.stringify(value).slice(1, -1));
    expect(variants).toContain(value.replaceAll("'", "''"));
    expect(variants).toContain(encodeURIComponent(value));
    expect(variants.some((v) => Buffer.from(`pre${value}post`).toString('base64').includes(v))).toBe(true);
  });
  it.each([0, 1, 2])('Base64 は前に %i バイトあっても断片が一致する', (prefix) => {
    const value = randomValue();
    const embedded = Buffer.from(`${'x'.repeat(prefix)}${value}tail`).toString('base64');
    expect(findLeakLines(embedded, buildVariants(value))).toEqual([1]);
  });
  it('8文字未満は RangeError', () => {
    expect(() => buildVariants('1234567')).toThrow(RangeError);
  });
});
describe('findLeakLines', () => {
  it('現れる行の番号だけを返す', () => {
    const value = randomValue();
    expect(findLeakLines(`a\nb ${value}\nc\n${value}`, buildVariants(value))).toEqual([2, 4]);
    expect(findLeakLines('nothing', buildVariants(value))).toEqual([]);
  });
});
describe('GitLogScanner', () => {
  it('追加行・削除行・コミットメッセージを、短縮ハッシュ・パス・行番号で返し、値を含めない', () => {
    const value = randomValue();
    const log = [
      `commit ${'a'.repeat(40)}`,
      '',
      `    msg ${value}`,
      '',
      'diff --git a/x.txt b/x.txt',
      '--- a/x.txt',
      '+++ b/x.txt',
      '@@ -5,2 +5,2 @@',
      ' keep',
      `-old ${value}`,
      `+new ${value}`,
      '',
    ].join('\n');
    const scanner = new GitLogScanner(buildVariants(value));
    for (let i = 0; i < log.length; i += 7) scanner.feed(log.slice(i, i + 7));
    const findings = scanner.finish();
    expect(findings).toEqual([
      { commit: 'aaaaaaa', file: '(コミットメッセージ)', line: 0 },
      { commit: 'aaaaaaa', file: 'x.txt', line: 6 },
      { commit: 'aaaaaaa', file: 'x.txt', line: 6 },
    ]);
    expect(JSON.stringify(findings)).not.toContain(value);
  });
});
// 子プロセス（node・git）を起動する試験。全体の並列実行では既定の5秒を超えることがあるため、30秒に延ばす（PENDING-033）。
describe('scripts/check-secret-leak.mjs', { timeout: 30_000 }, () => {
  it('環境変数がなければ終了コード2、短すぎる値も2（値を出さない）', () => {
    const repo = makeRepo();
    const none = run(repo, {});
    expect(none.status).toBe(2);
    expect(none.out).toContain('DEV_PIN_VALUE');
    const short = run(repo, { ADMIN_PIN_VALUE: 'short12' });
    expect(short.status).toBe(2);
    expect(short.out).not.toContain('short12');
  });
  it('混入がなければ終了コード0', () => {
    const repo = makeRepo();
    mkdirSync(join(repo, 'dist'));
    writeFileSync(join(repo, 'dist', 'a.js'), 'clean');
    const { status, out } = run(repo, { DEV_PIN_VALUE: randomValue() });
    expect(status).toBe(0);
    expect(out).toContain('[OK]');
  });
  it('dist・未追跡ファイル・追跡ファイル・履歴（削除済み）の混入を、値を出さずに検出する', () => {
    const repo = makeRepo();
    const value = randomValue();
    const encoded = encodeURIComponent(`${value} x`);
    const oldValue = randomValue();
    writeFileSync(join(repo, 'history.txt'), `secret ${oldValue}\n`);
    git(repo, 'add', '.');
    git(repo, 'commit', '-q', '-m', 'add');
    writeFileSync(join(repo, 'history.txt'), 'removed\n');
    git(repo, 'commit', '-q', '-am', 'remove');
    mkdirSync(join(repo, 'dist'));
    writeFileSync(join(repo, 'dist', 'a.js'), `l1\nvar p="${value}"`);
    writeFileSync(join(repo, 'untracked.txt'), `${encoded}\n`);
    const { status, out } = run(repo, { DEV_PIN_VALUE: value, ADMIN_PIN_VALUE: oldValue });
    expect(status).toBe(1);
    expect(out).toContain('a.js:2');
    expect(out).toContain('untracked.txt:1');
    expect(out).toMatch(/[0-9a-f]{7}:history\.txt:1/);
    expect(out).not.toContain(value);
    expect(out).not.toContain(oldValue);
  });
  it('.gitignore で除外されたファイルは走査しない', () => {
    const repo = makeRepo();
    const value = randomValue();
    writeFileSync(join(repo, '.gitignore'), 'ignored.txt\n');
    writeFileSync(join(repo, 'ignored.txt'), value);
    expect(run(repo, { DEV_PIN_VALUE: value }).status).toBe(0);
  });
  it('ビルドログも走査する（--build-log）', () => {
    const repo = makeRepo();
    const value = randomValue();
    const log = join(repo, 'build.log');
    writeFileSync(log, `a\n${value}\n`);
    const r = spawnSync(process.execPath, [SCRIPT, '--build-log', log], { cwd: repo, encoding: 'utf8', env: { ...process.env, DEV_PIN_VALUE: value } });
    expect(r.status).toBe(1);
    expect(`${r.stdout}${r.stderr}`).toContain('build.log:2');
  });
});