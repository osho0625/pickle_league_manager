import tseslint from 'typescript-eslint';

/**
 * ESLint 設定。層ごとの import 禁止（program-structure.md 5章）と、
 * ドメイン層の禁止グローバル（現在時刻・乱数・DOM・通信を読まない）を静的に検査する。
 * 方針: 許可する import 先を許可リストで書き、それ以外はすべて禁止する。
 */

const PARENT_MESSAGE = '親フォルダへの相対 import（../）は禁止です。@/ または ./ を使ってください。';
const LAYER_MESSAGE = '層の依存方向に違反する import です（program-structure.md 5章）。';

/**
 * 許可リストから no-restricted-imports の設定を作る。
 * @param {string[]} aliasPrefixes `@/` 以下で許可するパスの接頭辞（末尾 `/` か `$` で終える）
 * @param {string[]} externals 許可する外部パッケージ名（完全一致）
 */
function importRule(aliasPrefixes, externals = []) {
  const aliasAllowed = aliasPrefixes.join('|');
  const externalAllowed = ['\\./', '@/', ...externals.map((name) => `${name}$`)].join('|');
  const patterns = [
    { regex: `^(?!(?:${externalAllowed})).*`, message: `${PARENT_MESSAGE} 外部パッケージは許可リスト外です。` },
  ];
  if (aliasAllowed.length > 0) {
    patterns.push({ regex: `^@/(?!(?:${aliasAllowed})).*`, message: LAYER_MESSAGE });
  } else {
    patterns.push({ regex: '^@/.*', message: LAYER_MESSAGE });
  }
  return ['error', { patterns }];
}

const domainGlobals = ['window', 'document', 'localStorage', 'sessionStorage', 'fetch'];
const domainOnlyRules = {
  'no-restricted-globals': ['error', ...domainGlobals],
  'no-restricted-properties': [
    'error',
    { object: 'Date', property: 'now', message: 'ドメイン層は現在時刻を読みません。引数で受け取ってください。' },
    { object: 'Math', property: 'random', message: 'ドメイン層は乱数を読みません。' },
  ],
  'no-restricted-syntax': [
    'error',
    {
      selector: "NewExpression[callee.name='Date'][arguments.length=0]",
      message: 'ドメイン層は現在時刻を読みません（引数なしの new Date() は禁止）。',
    },
  ],
};

const viewerMainAliases = [
  'application/viewer/', 'domain/', 'shared/', 'presentation/viewer/', 'presentation/styles/',
  'infrastructure/supabase/', 'infrastructure/viewer/',
];
const adminMainAliases = [
  'application/admin/', 'domain/', 'shared/', 'presentation/admin/', 'presentation/styles/',
  'infrastructure/supabase/', 'infrastructure/admin/',
];

export default tseslint.config(
  { ignores: ['mockups/**', 'vendor/**', 'dist/**', 'node_modules/**', 'coverage/**', 'supabase/**'] },
  ...tseslint.configs.recommended,
  {
    files: ['src/domain/**/*.ts'],
    rules: { 'no-restricted-imports': importRule(['domain/']), ...domainOnlyRules },
  },
  {
    files: ['src/shared/**/*.ts'],
    rules: { 'no-restricted-imports': importRule(['shared/']) },
  },
  {
    files: ['src/application/viewer/**/*.ts'],
    rules: { 'no-restricted-imports': importRule(['domain/', 'shared/', 'application/viewer/']) },
  },
  {
    files: ['src/application/admin/**/*.ts'],
    rules: { 'no-restricted-imports': importRule(['domain/', 'shared/', 'application/admin/']) },
  },
  {
    files: ['src/infrastructure/supabase/**/*.ts'],
    rules: { 'no-restricted-imports': importRule(['domain/', 'shared/'], ['@supabase/supabase-js']) },
  },
  {
    files: ['src/infrastructure/viewer/**/*.ts'],
    rules: { 'no-restricted-imports': importRule(['domain/', 'shared/', 'application/viewer/ports/']) },
  },
  {
    files: ['src/infrastructure/admin/**/*.ts'],
    rules: {
      'no-restricted-imports': importRule(
        [
          'domain/', 'shared/', 'application/admin/ports/', 'infrastructure/admin/',
          'infrastructure/supabase/supabase-error-translator$', 'infrastructure/supabase/practice-row-mapper$',
        ],
        ['@supabase/supabase-js'],
      ),
    },
  },
  {
    files: ['src/presentation/viewer/**/*.ts'],
    ignores: ['src/presentation/viewer/main.ts'],
    rules: {
      'no-restricted-imports': importRule(['application/viewer/', 'domain/', 'shared/', 'presentation/viewer/', 'presentation/styles/']),
    },
  },
  {
    files: ['src/presentation/viewer/main.ts'],
    rules: { 'no-restricted-imports': importRule(viewerMainAliases) },
  },
  {
    files: ['src/presentation/admin/**/*.ts'],
    ignores: ['src/presentation/admin/main.ts', 'src/presentation/admin/render-qr-code.ts'],
    rules: {
      'no-restricted-imports': importRule(['application/admin/', 'domain/', 'shared/', 'presentation/admin/', 'presentation/styles/']),
    },
  },
  {
    files: ['src/presentation/admin/render-qr-code.ts'],
    rules: {
      'no-restricted-imports': importRule(['application/admin/', 'domain/', 'shared/', 'presentation/admin/', 'presentation/styles/'], ['qrcode']),
      'no-restricted-syntax': ['error', { selector: "ImportDeclaration[source.value='qrcode']", message: 'qrcode は動的 import のみ許可です。' }],
    },
  },
  {
    files: ['src/presentation/admin/main.ts'],
    rules: {
      'no-restricted-imports': importRule(adminMainAliases, ['@vendor/sheetjs/xlsx.mini.min.js']),
      'no-restricted-syntax': ['error', { selector: "ImportDeclaration[source.value=/^@vendor\\//]", message: 'SheetJS は動的 import のみ許可です。' }],
    },
  },
  {
    files: ['src/application/dev/**/*.ts'],
    rules: { 'no-restricted-imports': importRule(['domain/', 'shared/', 'application/dev/', 'application/admin/pin-format$']) },
  },
  {
    files: ['src/infrastructure/dev/**/*.ts'],
    rules: {
      'no-restricted-imports': importRule(
        ['domain/', 'shared/', 'application/dev/ports/', 'infrastructure/dev/', 'infrastructure/supabase/supabase-error-translator$'],
        ['@supabase/supabase-js'],
      ),
    },
  },
  {
    files: ['src/presentation/dev/**/*.ts'],
    ignores: ['src/presentation/dev/main.ts', 'src/presentation/dev/render-qr-code.ts'],
    rules: {
      'no-restricted-imports': importRule(['application/dev/', 'domain/', 'shared/', 'presentation/dev/', 'presentation/styles/']),
    },
  },
  {
    files: ['src/presentation/dev/render-qr-code.ts'],
    rules: {
      'no-restricted-imports': importRule(['application/dev/', 'domain/', 'shared/', 'presentation/dev/', 'presentation/styles/'], ['qrcode']),
      'no-restricted-syntax': ['error', { selector: "ImportDeclaration[source.value='qrcode']", message: 'qrcode は動的 import のみ許可です。' }],
    },
  },
  {
    files: ['src/presentation/dev/main.ts'],
    rules: {
      'no-restricted-imports': importRule(['application/dev/', 'domain/', 'shared/', 'presentation/dev/', 'presentation/styles/', 'infrastructure/supabase/', 'infrastructure/dev/']),
    },
  },
);
