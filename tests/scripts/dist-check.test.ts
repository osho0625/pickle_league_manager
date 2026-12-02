import { describe, expect, it } from 'vitest';
import {
  checkViewerBundle,
  collectStaticClosure,
  scanForbiddenPatterns,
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
};

function bundle(manifest: Manifest, texts: Record<string, string> = {}): string[] {
  return checkViewerBundle(manifest, (file) => texts[file] ?? '').map((f) => f.rule);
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