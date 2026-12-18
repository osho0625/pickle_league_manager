// 動作確認試験の証跡ハーネス（GitHub Actions 上のローカル Supabase + vite preview に対して Playwright で画面操作する）。
// 1項目の失敗で全体を止めない。結果は results/<試験書ID>.json、スクリーンショットは shots/<試験項目ID>-<n>.png。
// PIN・トークンは記録・ログに出さない（registerSecret で登録した文字列は、書き出す前にすべて *** に置き換える）。
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const here = dirname(fileURLToPath(import.meta.url));
export const EVIDENCE_DIR = join(here, '..');
export const SHOTS_DIR = join(EVIDENCE_DIR, 'shots');
export const RESULTS_DIR = join(EVIDENCE_DIR, 'results');
export const METHOD = '実動作確認';
export const MEANS = 'ブラウザ操作(Playwright)';

export const BASE_URL = (process.env.BASE_URL ?? 'http://127.0.0.1:4173').replace(/\/+$/, '');
const APP_URL = `${BASE_URL}/pickle_league_manager`;
/** 旧版（main 027a438 のビルド）の配信先。新旧比較の試験だけが使う。 */
export const OLD_BASE_URL = (process.env.OLD_BASE_URL ?? 'http://127.0.0.1:4174').replace(/\/+$/, '');
export const oldAdminUrl = (hash = '') => `${OLD_BASE_URL}/pickle_league_manager/admin/index.html${hash}`;
export const oldViewerUrl = (teamId) => `${OLD_BASE_URL}/pickle_league_manager/index.html?team=${encodeURIComponent(teamId)}`;

/** 運営ページの URL。hash は `#/mode` のように指定する。 */
export const adminUrl = (hash = '') => `${APP_URL}/admin/index.html${hash}`;
/** 閲覧ページの URL（?team= を付ける）。 */
export const viewerUrl = (teamId) => `${APP_URL}/index.html${teamId === undefined ? '' : `?team=${encodeURIComponent(teamId)}`}`;
/** 開発者ページの URL。 */
export const devUrl = () => `${APP_URL}/dev/index.html`;

const secrets = new Set();
/** 記録・ログから伏せる文字列（PIN など）を登録する。 */
export function registerSecret(value) {
  if (typeof value === 'string' && value.length >= 6) {
    secrets.add(value);
  }
}
/** 登録済みの秘密を *** に置き換える。 */
export function redact(text) {
  let out = String(text);
  for (const secret of secrets) {
    out = out.split(secret).join('***');
  }
  return out;
}

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** 条件が真になるまで待つ。時間切れは例外（説明つき）。 */
export async function waitUntil(predicate, { timeout = 15000, interval = 200, description = '条件' } = {}) {
  const limit = Date.now() + timeout;
  for (;;) {
    if (await predicate()) {
      return;
    }
    if (Date.now() > limit) {
      throw new Error(`時間切れ: ${description}（${timeout}ms）`);
    }
    await sleep(interval);
  }
}

export async function launchBrowser() {
  return chromium.launch();
}

/**
 * 端末ごとに独立した保存領域をもつブラウザ文脈。kind は 'phone'（390x844・タッチ）か 'pc'（1280x800）。
 * 端末の時刻帯は日本時間に固定する。Actions のランナーは UTC のため、固定しないと日本時間の 0〜9 時に
 * 端末の「今日」（運営ページが付けるラウンドの日付）とサーバーの「今日」（日本時間）が1日ずれる。
 */
export async function newDevice(browser, kind = 'phone') {
  const options =
    kind === 'phone'
      ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }
      : { viewport: { width: 1280, height: 800 } };
  return browser.newContext({ locale: 'ja-JP', timezoneId: 'Asia/Tokyo', ...options });
}

/** スクリーンショットを shots/<name>.png に保存し、相対パスを返す（name に PIN を含めない）。 */
export async function saveShot(page, name) {
  mkdirSync(SHOTS_DIR, { recursive: true });
  const file = `${name}.png`;
  await page.screenshot({ path: join(SHOTS_DIR, file), fullPage: true });
  return `shots/${file}`;
}

/**
 * 試験項目1件の結果を results/<id>.json に書く（run-all.mjs の summary が集計する形）。
 * status: 'OK' | 'NG' | 'UNTESTED'（UNTESTED は結果「未実施」）。observed は文字列または文字列配列。PIN は伏せ字にして書く。
 */
export function record(id, status, observed, files = []) {
  if (!['OK', 'NG', 'UNTESTED'].includes(status)) {
    throw new Error(`status が不正です: ${status}`);
  }
  mkdirSync(RESULTS_DIR, { recursive: true });
  const now = new Date().toISOString();
  const list = (Array.isArray(observed) ? observed : [observed]).map((text) => redact(String(text)));
  const result = status === 'UNTESTED' ? '未実施' : status;
  const item = {
    id, title: id, method: METHOD, means: MEANS, result,
    reason: status === 'UNTESTED' ? list.join(' / ') : null, scope: null,
    observed: list, shots: files.map((f) => redact(String(f))), error: status === 'NG' ? list[0] ?? null : null,
    startedAt: now, finishedAt: now,
  };
  writeFileSync(join(RESULTS_DIR, `${id}.json`), redact(JSON.stringify({ planId: id, method: METHOD, means: MEANS, items: [item] }, null, 2)), 'utf8');
  console.log(`${id} ${result}`);
  return item;
}

/** 試験書1冊ぶんの結果を記録する。 */
export function createRecorder(planId) {
  mkdirSync(SHOTS_DIR, { recursive: true });
  mkdirSync(RESULTS_DIR, { recursive: true });
  const items = [];
  return {
    items,
    /** 試験項目を1件実行する。例外は NG として記録し、次の項目へ進む。 */
    async item(id, title, fn) {
      const started = new Date();
      const watched = [];
      const state = { id, title, result: 'OK', observed: [], shots: [], error: null, reason: null, scope: null };
      let counter = 0;
      const it = {
        watch(page) {
          watched.push(page);
        },
        observe(text) {
          state.observed.push(redact(text));
        },
        /** 期待どおりなら確認内容に記録し、違えば例外にする。 */
        check(condition, text) {
          if (!condition) {
            throw new Error(`期待と不一致: ${text}`);
          }
          state.observed.push(redact(`確認: ${text}`));
        },
        /** 試験書の手順の一部だけを実施した場合の注記。 */
        scope(text) {
          state.scope = redact(text);
        },
        async shot(page, label = '') {
          counter += 1;
          const name = `${id}-${counter}.png`;
          await page.screenshot({ path: join(SHOTS_DIR, name), fullPage: true });
          state.shots.push(`shots/${name}`);
          if (label !== '') {
            state.observed.push(redact(`画面(${name}): ${label}`));
          }
          return name;
        },
      };
      try {
        await fn(it);
      } catch (error) {
        state.result = 'NG';
        state.error = redact(String(error?.message ?? error).split('\n')[0]);
        for (const page of watched) {
          try {
            counter += 1;
            const name = `${id}-${counter}.png`;
            await page.screenshot({ path: join(SHOTS_DIR, name), fullPage: true });
            state.shots.push(`shots/${name}`);
          } catch {
            // 画面が閉じているなど。撮れなくても結果は残す
          }
        }
      }
      items.push(finalize(state, started));
      console.log(`${id} ${state.result}${state.error === null ? '' : ` ${state.error}`}`);
    },
    /** 自動化できない項目を「未実施（理由）」で記録する。 */
    skip(id, title, reason) {
      const now = new Date();
      items.push(
        finalize({ id, title, result: '未実施', observed: [], shots: [], error: null, reason, scope: null }, now),
      );
      console.log(`${id} 未実施 ${reason}`);
    },
    /** results/<試験書ID>.json を書き出す。 */
    finish() {
      const body = { planId, method: METHOD, means: MEANS, items };
      writeFileSync(join(RESULTS_DIR, `${planId}.json`), redact(JSON.stringify(body, null, 2)), 'utf8');
      return body;
    },
  };
}

function finalize(state, started) {
  return {
    id: state.id,
    title: state.title,
    method: METHOD,
    means: MEANS,
    result: state.result,
    reason: state.reason,
    scope: state.scope,
    observed: state.observed,
    shots: state.shots,
    error: state.error,
    startedAt: started.toISOString(),
    finishedAt: new Date().toISOString(),
  };
}
