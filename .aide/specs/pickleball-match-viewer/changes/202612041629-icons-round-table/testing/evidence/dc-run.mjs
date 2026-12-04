// 変更WF 202612041629 の動作確認試験（配信物・差分）の AI 実施分。dist/ は変更しない（コピーに対して失敗系を実行）。
// 前提: `npm run build` の直後。使い方: node dc-run.mjs <結果JSONの出力パス>（プロジェクトルートで実行）
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '../../../../../../..');
const CH = resolve(import.meta.dirname, '..');
const results = [];
const rec = (id, ok, detail) => results.push({ id, ok, detail });
const run = (args, cwd = ROOT) => {
  const r = spawnSync(process.execPath, args, { cwd, encoding: 'utf8' });
  return { status: r.status, stdout: r.stdout, stderr: r.stderr };
};

// DC-01
const links = {};
for (const page of ['index.html', 'admin/index.html']) {
  const html = readFileSync(join(ROOT, 'dist', page), 'utf8');
  links[page] = [...html.matchAll(/<link\b[^>]*\brel="(icon|apple-touch-icon)"[^>]*>/g)].map((m) => ({ rel: m[1], href: /href="([^"]+)"/.exec(m[0])[1] }));
}
const allHrefs = Object.values(links).flat();
const exists = allHrefs.map((l) => ({ href: l.href, exists: existsSync(join(ROOT, 'dist', l.href.replace('/pickle_league_manager/', ''))) }));
rec('DC-01', Object.values(links).every((v) => v.length === 3) && allHrefs.every((l) => l.href.startsWith('/pickle_league_manager/icons/')) && exists.every((e) => e.exists), { links, exists });

// DC-02
const ok1 = run(['scripts/check-dist.mjs']);
rec('DC-02', ok1.status === 0 && ok1.stdout.includes('check:dist 成功') && ok1.stdout.includes('アイコンの参照OK'), { status: ok1.status, stdout: ok1.stdout.trim() });

// DC-03
const copy = mkdtempSync(join(tmpdir(), 'dist-copy-'));
cpSync(join(ROOT, 'dist'), copy, { recursive: true });
rmSync(join(copy, 'icons', 'viewer-32.png'));
const ng = run(['scripts/check-dist.mjs', copy]);
const ok2 = run(['scripts/check-dist.mjs']);
rm(copy);
rec('DC-03', ng.status !== 0 && ng.stderr.includes('NG') && ng.stderr.includes('icon_file_missing') && ok2.status === 0, { brokenCopy: { status: ng.status, stderr: ng.stderr.trim() }, originalAfter: { status: ok2.status, stdout: ok2.stdout.trim() } });
function rm(dir) {
  rmSync(dir, { recursive: true, force: true });
}

// DC-04
const strip = (s) => s.replace(/-[A-Za-z0-9_-]{8}(?=\.(js|css)$)/, '');
const base = JSON.parse(readFileSync(join(CH, 'baseline-manifest.json'), 'utf8'));
const manifest = JSON.parse(readFileSync(join(ROOT, 'dist', '.vite', 'manifest.json'), 'utf8'));
const closure = new Set();
const visit = (key) => {
  if (closure.has(key)) return;
  closure.add(key);
  for (const i of manifest[key].imports ?? []) visit(i);
};
visit('index.html');
const nowKeys = [...closure].map((k) => k.replace(/-[A-Za-z0-9_-]{8}\.js$/, '.js')).sort();
const baseKeys = base.staticClosure.map((x) => x.key.replace(/-[A-Za-z0-9_-]{8}\.js$/, '.js')).sort();
const nowImports = (manifest['index.html'].imports ?? []).map((i) => i.replace(/-[A-Za-z0-9_-]{8}\.js$/, '.js')).sort();
const baseImports = base.indexHtml.imports.map((i) => i.replace(/-[A-Za-z0-9_-]{8}\.js$/, '.js')).sort();
rec('DC-04', nowKeys.length === baseKeys.length && JSON.stringify(nowKeys) === JSON.stringify(baseKeys) && JSON.stringify(nowImports) === JSON.stringify(baseImports), { nowKeys, baseKeys, nowImports, baseImports, nowFiles: [...closure].map((k) => manifest[k].file), baseFiles: base.staticClosure.map((x) => x.file), strip: strip('assets/main-DLxl8lF9.js') });

// DC-05
const icons = ['viewer-32', 'viewer-180', 'viewer-192', 'admin-32', 'admin-180', 'admin-192'].map((n) => ({ n, bytes: statSync(join(ROOT, 'public', 'icons', `${n}.png`)).size }));
const total = icons.reduce((a, b) => a + b.bytes, 0);
const scriptTexts = ['scripts/make-icons.mjs', 'scripts/lib/icon-design.mjs'].map((p) => ({ p, exists: existsSync(join(ROOT, p)), urls: (readFileSync(join(ROOT, p), 'utf8').match(/https?:\/\/[^\s'"`)]+/g) ?? []) }));
const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
rec('DC-05', scriptTexts.every((s) => s.exists && s.urls.length === 0) && pkg.scripts['make:icons'] === 'node scripts/make-icons.mjs' && icons.every((i) => i.bytes <= 51200) && total <= 204800, { scriptTexts, makeIcons: pkg.scripts['make:icons'], icons, total });

// RG-06（差分）
const st = spawnSync('git', ['status', '--short'], { cwd: ROOT, encoding: 'utf8' }).stdout.split('\n').filter(Boolean);
const hit = st.filter((l) => /\s(supabase\/|src\/application\/|src\/domain\/|src\/infrastructure\/)/.test(l));
rec('RG-06a', hit.length === 0, { changedFiles: st.length, hitDbOrDataLayers: hit, list: st });

writeFileSync(process.argv[2], JSON.stringify(results, null, 1), 'utf8');
console.log(`done: ${results.length} records, NG: ${results.filter((r) => !r.ok).map((r) => r.id).join(',') || 'none'}`);
