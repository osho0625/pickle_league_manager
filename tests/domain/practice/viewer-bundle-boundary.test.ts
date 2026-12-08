import { existsSync, readFileSync } from 'node:fs';
import { join, dirname, resolve, relative, sep } from 'node:path';
import { describe, expect, it } from 'vitest';
const SRC_ROOT = resolve(__dirname, '../../../src');
const VIEWER_ENTRY = join(SRC_ROOT, 'presentation/viewer/main.ts');
const IMPORT_PATTERN = /(?:import|export)\s+(?:type\s+)?(?:[^'";]*?\sfrom\s+)?['"]([^'"]+)['"]/g;
/** `@/` と相対パスの import を、実在する `.ts` ファイルの絶対パスにする。パッケージ名・CSS・仮想モジュールは null。 */
function resolveImport(from: string, specifier: string): string | null {
  const base = specifier.startsWith('@/') ? join(SRC_ROOT, specifier.slice(2)) : specifier.startsWith('.') ? resolve(dirname(from), specifier) : null;
  if (base === null) {
    return null;
  }
  for (const candidate of [`${base}.ts`, join(base, 'index.ts')]) {
    if (existsSync(candidate)) {
      return candidate;
    }
  }
  return null;
}
/** エントリから静的な import をたどって、到達するソースファイルの一覧（`src/` からの相対パス）を返す。 */
function reachableFrom(entry: string): string[] {
  const seen = new Set<string>();
  const queue = [entry];
  while (queue.length > 0) {
    const file = queue.pop() as string;
    if (seen.has(file)) {
      continue;
    }
    seen.add(file);
    const text = readFileSync(file, 'utf8');
    for (const match of text.matchAll(IMPORT_PATTERN)) {
      const target = resolveImport(file, match[1] as string);
      if (target !== null) {
        queue.push(target);
      }
    }
  }
  return [...seen].map((file) => relative(SRC_ROOT, file).split(sep).join('/')).sort();
}
const viewerFiles = reachableFrom(VIEWER_ENTRY);
describe('閲覧ページのバンドルの境界（approach.md 12）', () => {
  it('reachableFrom_viewerEntry_includesPracticeViewModulesAndNoRetiredSession', () => {
    expect(viewerFiles).toContain('domain/practice/practice-standings.ts');
    expect(viewerFiles).toContain('domain/practice/match-result.ts');
    expect(viewerFiles).toContain('infrastructure/supabase/supabase-practice-view-reader.ts');
    expect(viewerFiles).not.toContain('domain/practice/practice-session.ts');
    expect(viewerFiles).toContain('application/viewer/practice/practice-viewer-service.ts');
  });
  it('reachableFrom_viewerEntry_includesNoPairingModule', () => {
    expect(viewerFiles.filter((file) => /(^|\/)pairing-/.test(file))).toEqual([]);
  });
  it('reachableFrom_viewerEntry_includesNoPairingPlannerOrRoundPlanProducer', () => {
    expect(viewerFiles.filter((file) => /pairing-planner|math-pairing-random/.test(file))).toEqual([]);
  });
  it('reachableFrom_viewerEntry_includesNoAdminOnlyModule', () => {
    const adminOnly = viewerFiles.filter((file) => /^(application\/admin|infrastructure\/admin|presentation\/admin)\//.test(file));
    expect(adminOnly).toEqual([]);
  });
  it('reachableFrom_viewerEntry_includesNoPracticeWriteOperation', () => {
    const writers = viewerFiles.filter((file) => /practice-upload|practice-remote|practice-workspace|practice-round-service|practice-roster-import/.test(file));
    expect(writers).toEqual([]);
  });
  it('reachableFrom_practiceSessionModules_importNoPairingModule', () => {
    const practiceDomain = viewerFiles.filter((file) => file.startsWith('domain/practice/'));
    expect(practiceDomain.length).toBeGreaterThan(0);
    for (const file of practiceDomain) {
      const text = readFileSync(join(SRC_ROOT, file), 'utf8');
      const imports = [...text.matchAll(IMPORT_PATTERN)].map((match) => match[1] as string);
      expect(imports.filter((specifier) => /pairing-/.test(specifier)), file).toEqual([]);
    }
  });
  it('resolveImport_unknownSpecifier_returnsNull', () => {
    expect(resolveImport(VIEWER_ENTRY, 'qrcode')).toBeNull();
    expect(resolveImport(VIEWER_ENTRY, '@/presentation/styles/base.css')).toBeNull();
  });
});
