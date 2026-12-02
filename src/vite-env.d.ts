/// <reference types="vite/client" />

/**
 * ビルド時に埋め込まれる環境変数 VITE_* の型宣言。
 * 秘密情報を VITE_ 変数に入れてはならない（公開される。dev-environment.md 7章）。
 */
interface ImportMetaEnv {
  /** SupabaseプロジェクトのURL。 */
  readonly VITE_SUPABASE_URL?: string;
  /** Supabaseの公開キー（sb_publishable_...）。 */
  readonly VITE_SUPABASE_PUBLISHABLE_KEY?: string;
  /** ログレベル（DEBUG / INFO / WARNING / ERROR）。 */
  readonly VITE_LOG_LEVEL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
