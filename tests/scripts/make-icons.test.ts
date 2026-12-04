import { spawnSync } from 'node:child_process';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ICON_KINDS, ICON_SIZES, iconFileName } from '../../scripts/lib/icon-design.mjs';

/** scripts/make-icons.mjs を実際に実行する（Chrome を使わない引数だけを試す）。 */
function run(args: string[]): { status: number | null; out: string; err: string } {
  const result = spawnSync(process.execPath, ['scripts/make-icons.mjs', ...args], { encoding: 'utf8' });
  return { status: result.status, out: result.stdout, err: result.stderr };
}

describe('scripts/make-icons.mjs', () => {
  it('dryRun_always_listsSixFileNamesAndExitsZeroWithoutLaunchingChrome', () => {
    const started = Date.now();
    const { status, out } = run(['--dry-run']);
    expect(status).toBe(0);
    for (const kind of ICON_KINDS) {
      for (const size of ICON_SIZES) expect(out).toContain(iconFileName(kind, size));
    }
    expect(out.trim().split('\n')).toHaveLength(6);
    expect(Date.now() - started).toBeLessThan(5000);
  });

  it('dryRun_withDefaultOut_pointsToPublicIcons', () => {
    const { out } = run(['--dry-run']);
    expect(out).toContain(join(resolve('public'), 'icons', 'viewer-180.png'));
  });

  it('dryRun_withOut_reflectsOutputDirectory', () => {
    const { status, out } = run(['--dry-run', '--out', 'tmp-icons-out']);
    expect(status).toBe(0);
    expect(out).toContain(join(resolve('tmp-icons-out'), 'admin-32.png'));
    expect(out).not.toContain(join('public', 'icons'));
  });

  it('withUnknownArgument_exitsWithCode2', () => {
    const { status, err } = run(['--unknown']);
    expect(status).toBe(2);
    expect(err).toContain('不明な引数');
  });

  it.each([['--out'], ['--preview'], ['--out', '--dry-run']])('withMissingValue_%j_exitsWithCode2', (...args) => {
    const { status, err } = run(['--dry-run', ...args]);
    expect(status).toBe(2);
    expect(err).toContain('出力先');
  });
});
