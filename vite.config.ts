import { fileURLToPath, URL } from 'node:url';
import { defineConfig } from 'vite';

/**
 * Vite の設定。閲覧ページ（index.html）と運営ページ（admin/index.html）の
 * 2エントリ構成で、GitHub Pages のサブパスに合わせて base を指定する。
 */
export default defineConfig({
  base: '/pickle_league_manager/',
  resolve: {
    alias: {
      '@vendor': fileURLToPath(new URL('./vendor', import.meta.url)),
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  build: {
    manifest: true,
    rollupOptions: {
      input: {
        main: fileURLToPath(new URL('./index.html', import.meta.url)),
        admin: fileURLToPath(new URL('./admin/index.html', import.meta.url)),
        dev: fileURLToPath(new URL('./dev/index.html', import.meta.url)),
      },
    },
  },
});
