// 運営ページ（admin/index.html）と公開ページを画面操作する共通部品（変更WF 202612081900-practice-simplify-header の新仕様用）。
// 新仕様: ヘッダーは「チーム名（.team-name）・練習/交流戦の切替（.mode-toggle-option）・ログアウトのアイコン（.header-logout）」の3部品だけ。
//        下部タブは練習3項目（試合・名簿・対戦設定）／交流戦5項目。⚙・✐は #practice-modal（<dialog>）で開く。作り直し・入れ替えのボタンはない。
// セレクタ・文言は src/presentation/admin と src/presentation/viewer の実装に合わせてある。PIN は入力欄へ渡すだけで、戻り値・ログには含めない。
import { adminUrl, sleep, viewerUrl, waitUntil } from './harness.mjs';

export const UNSYNCED_NOTICE = '通信できないため、参加者の画面への切り替えは通信が戻ってから反映されます';
export const NO_EVENT_ADMIN = '現在のイベントがありません';
export const PRACTICE_BOTTOM = ['試合', '名簿', '対戦設定', 'QR'];
export const MATCH_BOTTOM = ['進行', '編集', '取込', '設定', 'QR'];
export const MODAL_SELECTOR = '#practice-modal';
/** ヘッダーに出てはいけない文字（旧ヘッダーの「運営」「モード切替」・状態表示）。 */
export const HEADER_FORBIDDEN_TEXTS = ['運営', 'モード切替', '現在ラウンド', '試合表の更新', '最終更新'];
/** ⚙のモーダルの見出し（h4）と、その下の名前ボタンの data-action。 */
export const SETTING_SECTIONS = {
  'この人とはペアにしない': 'practice-avoid-pair',
  'この人とは対戦させない': 'practice-avoid-opponent',
  'この人とは必ずペアにする': 'practice-fixed-partner',
};
const PAIR_KIND_CODE = { 男子ペア: 'MM', 女子ペア: 'FF', ミックスペア: 'MX' };
const GENDER_CODE = { 男: 'MALE', 女: 'FEMALE', 未設定: 'UNSET' };
const SKELETON = '.skeleton, .practice-skeleton';

/* ================= 運営ページ: 開く・ログイン・ログアウト ================= */

/** 運営ページを開き、ログイン画面か運営画面のヘッダーが出るまで待つ。 */
export async function openAdmin(page, hash = '') {
  await page.goto(adminUrl(hash));
  await page.waitForSelector('#login-submit, header.admin-header', { timeout: 20000 });
}
/** 再読み込みして、ログイン画面か運営画面のヘッダーが出るまで待つ。 */
export async function reloadAdmin(page) {
  await page.reload();
  await page.waitForSelector('#login-submit, header.admin-header', { timeout: 20000 });
}
export const isLoginScreen = async (page) => (await page.locator('#login-submit').count()) > 0;
export const isAdminScreen = async (page) => (await page.locator('header.admin-header').count()) > 0;
/** ログイン画面のメッセージ（非表示なら null）。 */
export async function loginMessage(page) {
  const loc = page.locator('#login-message');
  if ((await loc.count()) === 0 || !(await loc.isVisible())) {
    return null;
  }
  return (await loc.textContent())?.trim() ?? null;
}
/** チームの選択欄（ラベル「チーム」）で、値がチームIDの選択肢を選ぶ（一覧が読み込まれるまで待つ）。 */
export async function pickTeam(page, teamId) {
  const select = page.getByLabel('チーム', { exact: true });
  await waitUntil(async () => (await select.locator(`option[value="${teamId}"]`).count()) > 0, { timeout: 20000, description: 'チーム一覧に試験用チームが出る' });
  await select.selectOption(teamId);
}
/** チームを選び、PINを入力して「ログイン」を押し、運営画面かエラー表示が出るまで待つ。戻り値: { ok, message }。 */
export async function login(page, teamId, pin) {
  await pickTeam(page, teamId);
  await page.fill('#pin-input', pin);
  const responded = page.waitForResponse((response) => response.url().includes('/rpc/team_login'), { timeout: 20000 }).catch(() => null);
  await page.click('#login-submit');
  await responded;
  await sleep(300);
  await waitUntil(async () => (await isAdminScreen(page)) || (await loginMessage(page)) !== null, { timeout: 20000, description: 'ログインの結果表示' });
  return { ok: await isAdminScreen(page), message: await loginMessage(page) };
}
/** 新版: ラベル「チーム」の <select> でチームを選び、PIN を入れて送信する。戻り値: { ok, message }。 */
export async function loginWithSelect(page, { teamId, pin }) {
  return login(page, teamId, pin);
}
/** 旧版（main 027a438）: チームID入力欄（#team-id-input）に打ち込み、PIN を入れて送信する。戻り値: { ok, message }。 */
export async function loginLegacy(page, { teamId, pin }) {
  await page.fill('#team-id-input', teamId);
  await page.fill('#pin-input', pin);
  const responded = page.waitForResponse((response) => response.url().includes('/rpc/team_login'), { timeout: 20000 }).catch(() => null);
  await page.click('#login-submit');
  await responded;
  await sleep(300);
  await waitUntil(async () => (await isAdminScreen(page)) || (await loginMessage(page)) !== null, { timeout: 20000, description: '旧版ログインの結果表示' });
  return { ok: await isAdminScreen(page), message: await loginMessage(page) };
}
/** ログイン後、ヘッダーの切替の選択が決まり、読み込み中の骨組みが消えるまで待つ。 */
export async function settle(page, timeout = 25000) {
  await waitUntil(async () => (await selectedMode(page)) !== null, { timeout, description: 'ヘッダーの切替の選択' });
  await waitUntil(async () => (await page.locator(SKELETON).count()) === 0, { timeout, description: '読み込み中の表示の消失' });
}
/** ログインして画面が落ち着くまで待つ。 */
export async function loginAndSettle(page, teamId, pin) {
  const outcome = await login(page, teamId, pin);
  if (!outcome.ok) {
    throw new Error(`ログインできませんでした（${outcome.message ?? '不明'}）`);
  }
  await settle(page);
}
/** ヘッダーのログアウトのアイコンを押す（確認は待たない）。 */
export async function clickLogout(page) {
  await page.click('#admin-logout');
  await sleep(300);
}
/** ログアウトのアイコンを押す（未送信の確認 DLG-10 が出たら「ログアウトする」を押す）。ログイン画面に戻るまで待つ。 */
export async function logout(page) {
  await clickLogout(page);
  const confirm = page.locator('#admin-dialog[open]').getByRole('button', { name: 'ログアウトする' });
  if ((await confirm.count()) > 0) {
    await confirm.click();
  }
  await page.waitForSelector('#login-submit', { timeout: 15000 });
}

/* ================= ヘッダー（3部品）と切替 ================= */

/**
 * ヘッダー（header.admin-header）の構造と位置。children は直下の要素を左から（クラス・文字・矩形）、
 * interactive は押せる部品（a・button）の一覧。
 */
export async function headerInfo(page) {
  return page.evaluate(() => {
    const header = document.querySelector('header.admin-header');
    if (header === null) {
      return null;
    }
    const rectOf = (el) => {
      const r = el.getBoundingClientRect();
      return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, height: r.height };
    };
    const style = getComputedStyle(header);
    return {
      rect: rectOf(header),
      position: style.position,
      background: style.backgroundColor,
      color: style.color,
      text: header.innerText.replace(/\s+/g, ' ').trim(),
      children: [...header.children].map((el) => ({
        tag: el.tagName.toLowerCase(),
        className: el.className,
        text: el.textContent.trim(),
        rect: rectOf(el),
      })),
      interactive: [...header.querySelectorAll('a, button')].map((el) => ({
        tag: el.tagName.toLowerCase(),
        className: el.className,
        id: el.id,
        text: el.textContent.trim(),
        ariaLabel: el.getAttribute('aria-label'),
        rect: rectOf(el),
      })),
    };
  });
}
/** ヘッダーの文字（見える文字）。 */
export async function headerText(page) {
  return (await page.locator('header.admin-header').innerText()).replace(/\s+/g, ' ');
}
/** チーム名（.team-name）の表示の状態。なければ null。truncated は文字が枠に入りきらず省略されているか。 */
export async function teamNameInfo(page) {
  return page.evaluate(() => {
    const el = document.querySelector('header.admin-header .team-name');
    if (el === null) {
      return null;
    }
    const style = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    return {
      text: el.textContent,
      title: el.getAttribute('title'),
      ariaLabel: el.getAttribute('aria-label'),
      overflow: style.overflow,
      textOverflow: style.textOverflow,
      whiteSpace: style.whiteSpace,
      fontSize: parseFloat(style.fontSize),
      width: r.width,
      height: r.height,
      scrollWidth: el.scrollWidth,
      clientWidth: el.clientWidth,
      truncated: el.scrollWidth > el.clientWidth + 1,
    };
  });
}
/** ログアウトのアイコン（.header-logout）の状態。なければ null。 */
export async function logoutInfo(page) {
  return page.evaluate(() => {
    const el = document.querySelector('header.admin-header .header-logout');
    if (el === null) {
      return null;
    }
    const r = el.getBoundingClientRect();
    return {
      id: el.id,
      tag: el.tagName.toLowerCase(),
      ariaLabel: el.getAttribute('aria-label'),
      visibleText: el.innerText.trim(),
      hasSvg: el.querySelector('svg') !== null,
      svgHidden: el.querySelector('svg')?.getAttribute('aria-hidden') === 'true',
      width: r.width,
      height: r.height,
      rect: { left: r.left, right: r.right, top: r.top, bottom: r.bottom },
    };
  });
}
/** 切替（.mode-toggle）の選択肢。mark は選択中に付く「✓ 」（CSS の ::before の content）。color・background は計算後の色。 */
export async function modeOptions(page) {
  return page.evaluate(() =>
    [...document.querySelectorAll('header.admin-header .mode-toggle-option')].map((el) => {
      const r = el.getBoundingClientRect();
      const style = getComputedStyle(el);
      const before = getComputedStyle(el, '::before').content;
      return {
        mode: el.dataset.mode,
        text: el.textContent.trim(),
        pressed: el.getAttribute('aria-pressed') === 'true',
        mark: before === 'none' || before === 'normal' ? '' : before.replace(/^["']|["']$/g, ''),
        background: style.backgroundColor,
        color: style.color,
        borderColor: style.borderTopColor,
        width: r.width,
        height: r.height,
        left: r.left,
        right: r.right,
        top: r.top,
        bottom: r.bottom,
      };
    }),
  );
}
/** 切替のグループ（.mode-toggle）の属性。 */
export async function modeToggleGroup(page) {
  return page.evaluate(() => {
    const el = document.querySelector('header.admin-header .mode-toggle');
    return el === null ? null : { role: el.getAttribute('role'), ariaLabel: el.getAttribute('aria-label') };
  });
}
/** 選択中のモード（'practice' / 'match'）。どちらも押されていなければ null（モード未確定）。 */
export async function selectedMode(page) {
  const options = await modeOptions(page);
  return options.find((option) => option.pressed)?.mode ?? null;
}
/** 切替の選択肢の中心を押したとき、押した場所にある要素がその選択肢か（隣の選択肢に当たらないか）。 */
export async function modeOptionHitTargets(page) {
  return page.evaluate(() =>
    [...document.querySelectorAll('header.admin-header .mode-toggle-option')].map((el) => {
      const r = el.getBoundingClientRect();
      const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return { mode: el.dataset.mode, hitMode: hit?.closest('.mode-toggle-option')?.dataset.mode ?? null };
    }),
  );
}
/** 切替を押す（'practice' または 'match'）。待ちは短い固定時間だけ。 */
export async function clickMode(page, mode) {
  await page.click(`header.admin-header .mode-toggle-option[data-mode=${mode}]`);
  await sleep(500);
}
/** 切替を押して、その側が選択中になり、読み込み中が消えるまで待つ。 */
export async function switchMode(page, mode) {
  await clickMode(page, mode);
  await waitUntil(async () => (await selectedMode(page)) === mode, { timeout: 15000, description: `切替 ${mode} の選択` });
  await waitUntil(async () => (await page.locator(SKELETON).count()) === 0, { timeout: 20000, description: '読み込み中の表示の消失' });
}
/** 上部タブ（旧仕様 nav.top-tabs）の数。新仕様では 0。 */
export const topTabCount = (page) => page.locator('nav.top-tabs').count();
/** 画面に tablist が何個あるか（下部タブバー1つだけのはず）。 */
export const tablistCount = (page) => page.locator('[role=tablist]').count();

/* ================= 下部タブバー ================= */

/** 下部タブバー（nav.tabbar）の項目: アイコン・文字・選択・高さ。なければ空配列。 */
export async function bottomTabs(page) {
  return page.evaluate(() =>
    [...document.querySelectorAll('nav.tabbar [role=tab]')].map((el) => {
      const rect = el.getBoundingClientRect();
      return {
        icon: el.querySelector('b')?.textContent ?? '',
        text: el.lastChild?.textContent ?? '',
        selected: el.getAttribute('aria-selected') === 'true',
        height: rect.height,
        left: rect.left,
        right: rect.right,
        tag: el.tagName.toLowerCase(),
      };
    }),
  );
}
export async function bottomLabels(page) {
  return (await bottomTabs(page)).map((tab) => tab.text);
}
export async function selectedBottom(page) {
  return (await bottomTabs(page)).find((tab) => tab.selected)?.text ?? null;
}
/** 下部タブバーの文字の項目を押す。 */
export async function clickBottom(page, text) {
  await page.locator('nav.tabbar [role=tab]', { hasText: text }).click();
  await sleep(400);
}
/** 下部タブバーの項目を押し、選択中になるまで待つ。 */
export async function openBottom(page, text) {
  await clickBottom(page, text);
  await waitUntil(async () => (await selectedBottom(page)) === text, { timeout: 15000, description: `下部タブ ${text} の選択` });
  await waitUntil(async () => (await page.locator(SKELETON).count()) === 0, { timeout: 20000, description: '読み込み中の表示の消失' });
}

/* ================= 画面の共通の観察 ================= */

/** 横スクロールの有無（文書の幅と表示幅）。 */
export async function horizontalScroll(page) {
  return page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
    bodyScrollWidth: document.body.scrollWidth,
  }));
}
export async function hasHorizontalScroll(page) {
  const s = await horizontalScroll(page);
  return Math.max(s.scrollWidth, s.bodyScrollWidth) > s.clientWidth + 1;
}
/** 見えている本文の文字（main の innerText）。 */
export async function mainText(page) {
  return (await page.locator('main').first().innerText().catch(() => '')) ?? '';
}
export async function bodyText(page) {
  return page.evaluate(() => document.body.innerText);
}
/** 通知欄（p.notice）の文字。非表示なら null。 */
export async function noticeText(page) {
  const loc = page.locator('p.notice').first();
  if ((await loc.count()) === 0 || !(await loc.isVisible())) {
    return null;
  }
  return (await loc.textContent())?.trim() ?? null;
}
/** 確認ダイアログ（#admin-dialog[open]。練習のモーダルは含まない）の文字。なければ null。 */
export async function confirmDialogText(page) {
  const loc = page.locator('#admin-dialog[open]').first();
  return (await loc.count()) === 0 ? null : (await loc.innerText()).replace(/\s+/g, ' ');
}
/** いま開いている <dialog> の数（確認ダイアログ・練習のモーダルの合計）。 */
export const openDialogCount = (page) => page.locator('dialog[open]').count();
/** フォーカス中の要素の概要（id・読み上げ名・文字・タグ・モーダルの中か）。 */
export async function activeInfo(page) {
  return page.evaluate(() => {
    const el = document.activeElement;
    if (el === null || el === document.body) {
      return { tag: 'body', id: '', ariaLabel: null, text: '', insideModal: false, insideDialog: false };
    }
    return {
      tag: el.tagName.toLowerCase(),
      id: el.id,
      ariaLabel: el.getAttribute('aria-label'),
      text: (el.textContent ?? '').trim(),
      insideModal: el.closest('#practice-modal') !== null,
      insideDialog: el.closest('dialog') !== null,
    };
  });
}
/** localStorage の下部画面の記憶（キー pickle.admin.bottomScreen.v1）を JSON で返す。なければ null。 */
export async function bottomMemory(page) {
  return page.evaluate(() => {
    const raw = localStorage.getItem('pickle.admin.bottomScreen.v1');
    return raw === null ? null : JSON.parse(raw);
  });
}
/** URL のハッシュ。 */
export const hashOf = (page) => page.evaluate(() => location.hash);
/** URL のハッシュを書き換える（アドレス欄の `#` 以降の書き換えと同じ）。 */
export async function setHash(page, hash) {
  await page.evaluate((value) => {
    location.hash = value;
  }, hash);
  await sleep(700);
}
/** 文書のスクロール位置。 */
export const scrollY = (page) => page.evaluate(() => window.scrollY);
/** 文書の一番下までスクロールする。 */
export async function scrollToBottom(page) {
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await sleep(300);
}
/** 文書が縦にスクロールできるか（内容の高さが表示の高さを超えるか）。 */
export const canScroll = (page) => page.evaluate(() => document.documentElement.scrollHeight > window.innerHeight + 1);

/* ================= 矩形・色の補助（Node 側で計算） ================= */

/** 2つの矩形（left・right・top・bottom）が重なるか。接するだけは重ならない（0.5px の許容）。 */
export function rectsOverlap(a, b) {
  return a.right > b.left + 0.5 && b.right > a.left + 0.5 && a.bottom > b.top + 0.5 && b.bottom > a.top + 0.5;
}
/** 縦に並ぶ2つの矩形の隙間（a の下端から b の上端まで。重なるときは負）。 */
export const verticalGap = (a, b) => b.top - a.bottom;
/** 横に並ぶ2つの矩形の隙間。 */
export const horizontalGap = (a, b) => b.left - a.right;
/** `rgb(…)` / `rgba(…)` を [r,g,b,a] にする。読めなければ例外。 */
export function parseColor(text) {
  const m = /^rgba?\(\s*([\d.]+)[ ,]+([\d.]+)[ ,]+([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/.exec(String(text).trim());
  if (m === null) {
    throw new Error(`色を読み取れません: ${text}`);
  }
  const alpha = m[4] === undefined ? 1 : m[4].endsWith('%') ? Number(m[4].slice(0, -1)) / 100 : Number(m[4]);
  return [Number(m[1]), Number(m[2]), Number(m[3]), alpha];
}
/** 相対輝度（WCAG）。 */
export function luminance(color) {
  const [r, g, b] = parseColor(color)
    .slice(0, 3)
    .map((v) => {
      const s = v / 255;
      return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
/** コントラスト比（WCAG）。 */
export function contrastRatio(a, b) {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}
/** セレクタの要素の計算後のスタイル（color・background・border など）。疑似要素は pseudo で指定。なければ null。 */
export async function styleOf(page, selector, pseudo = null) {
  return page.evaluate(
    ([sel, ps]) => {
      const el = document.querySelector(sel);
      if (el === null) {
        return null;
      }
      const s = getComputedStyle(el, ps ?? undefined);
      return {
        color: s.color,
        backgroundColor: s.backgroundColor,
        borderColor: s.borderTopColor,
        borderWidth: parseFloat(s.borderTopWidth),
        content: s.content,
        fontSize: parseFloat(s.fontSize),
        position: s.position,
        display: s.display,
      };
    },
    [selector, pseudo],
  );
}
/** 指（タッチ）でセレクタの要素の中心をタップする。 */
export async function tap(page, selector) {
  const loc = page.locator(selector).first();
  await loc.scrollIntoViewIfNeeded();
  const box = await loc.boundingBox();
  if (box === null) {
    throw new Error(`タップする要素が見えません: ${selector}`);
  }
  await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
  await sleep(300);
}

/* ================= 練習: 名簿 ================= */

/** 追加フォームに入力する（名前と性別。「追加」は押さない）。 */
export async function fillAddForm(page, name, gender = '未設定') {
  await page.fill('#practice-member-name', name);
  await page.locator(`.gender-buttons[data-gender-field=add] button[data-gender=${GENDER_CODE[gender]}]`).click();
}
/** 名簿の追加フォームに1人追加する（不参加で入る）。名簿の画面を開いていること。 */
export async function addMember(page, name, gender = '未設定') {
  await fillAddForm(page, name, gender);
  await page.click('#practice-member-add');
  await page.locator('.practice-member-list .practice-name', { hasText: name }).first().waitFor({ timeout: 10000 });
}
/** 追加フォームの失敗の理由（なければ null）。 */
export async function addError(page) {
  const loc = page.locator('#practice-member-error');
  return (await loc.count()) === 0 ? null : ((await loc.textContent())?.trim() ?? null);
}
/** 追加フォームの部品の矩形（上から: 見出し・入力欄・性別3つ・追加）。幅が狭いと性別が折り返すため、順序は DOM 順。 */
export async function addFormRects(page) {
  return page.evaluate(() => {
    const form = document.querySelector('form.practice-add-form');
    if (form === null) {
      return null;
    }
    const rectOf = (el) => {
      const r = el.getBoundingClientRect();
      return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, height: r.height };
    };
    const genders = [...form.querySelectorAll('.gender-buttons button')];
    return {
      form: rectOf(form),
      label: rectOf(form.querySelector('label.field-label')),
      input: rectOf(form.querySelector('#practice-member-name')),
      genderGroup: rectOf(form.querySelector('.gender-buttons')),
      genders: genders.map((el) => ({ text: el.textContent.trim(), pressed: el.getAttribute('aria-pressed') === 'true', ...rectOf(el) })),
      add: rectOf(form.querySelector('#practice-member-add')),
      labelText: form.querySelector('label.field-label').textContent.trim(),
      addText: form.querySelector('#practice-member-add').textContent.trim(),
    };
  });
}
/** 性別ボタンの状態（field は 'add' か 'edit'）。 */
export async function genderState(page, field = 'add') {
  return page.evaluate(
    (f) => [...document.querySelectorAll(`.gender-buttons[data-gender-field=${f}] button`)].map((el) => ({ gender: el.dataset.gender, text: el.textContent.trim(), pressed: el.getAttribute('aria-pressed') === 'true' })),
    field,
  );
}
/** 名簿の行（名前・性別バッジ・参加・矩形）を上から。 */
export async function rosterRows(page) {
  return page.evaluate(() =>
    [...document.querySelectorAll('.practice-member-list .practice-member-item')].map((li) => {
      const r = li.getBoundingClientRect();
      return {
        name: li.querySelector('.practice-name')?.textContent ?? '',
        badge: li.querySelector('.badge')?.textContent ?? '',
        participating: li.querySelector('button[role=switch]')?.getAttribute('aria-checked') === 'true',
        top: Math.round(r.top + window.scrollY),
        height: Math.round(r.height),
      };
    }),
  );
}
export async function rosterNames(page) {
  return (await rosterRows(page)).map((row) => row.name);
}
export function toggleOf(page, name) {
  return page.locator(`button[role=switch][aria-label="${name}の参加"]`);
}
export async function isParticipating(page, name) {
  return (await toggleOf(page, name).getAttribute('aria-checked')) === 'true';
}
/** 人数表示（「N / 100名（参加 M 名）」）から { total, participating, text } を読む。 */
export async function rosterCounts(page) {
  const text = (await page.locator('.practice-roster-count').textContent()) ?? '';
  const m = /(\d+) \/ 100名（参加 (\d+) 名）/.exec(text);
  if (m === null) {
    throw new Error(`人数表示を読めません: ${text}`);
  }
  return { total: Number(m[1]), participating: Number(m[2]), text };
}
/** CSV を取り込む（名簿の画面。ファイルのパスは Node から見たパス）。 */
export async function importCsv(page, filePath) {
  // 直前の追加の自動保存などによる描き直しと重なると、ファイルの設定が描き直し前の入力欄に入って失われ、
  // 取込結果が出ないことがある（タイミング依存）。結果が出なければ、入力欄を取り直して設定をやり直す。
  const result = page.locator('.practice-import p.notice, .practice-import p.err').first();
  await sleep(1000);
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    await page.setInputFiles('#practice-csv-file', filePath);
    try {
      await result.waitFor({ timeout: attempt < 3 ? 4000 : 10000 });
      return;
    } catch (error) {
      if (attempt === 3) {
        throw error;
      }
    }
  }
}
/** CSV の取込結果（「追加 N 件・飛ばした M 件」など。なければ null）。 */
export async function importSummary(page) {
  const loc = page.locator('.practice-import p.notice, .practice-import p.err').first();
  return (await loc.count()) === 0 ? null : ((await loc.textContent())?.trim() ?? null);
}
/** 名簿の画面で、members（[名前, 性別, 参加か]）を追加して参加を揃える。 */
export async function seedRoster(page, members) {
  await openBottom(page, '名簿');
  for (const [name, gender] of members) {
    await addMember(page, name, gender);
  }
  for (const [name, , participate] of members) {
    if (participate && !(await isParticipating(page, name))) {
      await toggleOf(page, name).click();
    }
  }
  await sleep(500);
}
/** 保存の送信が終わるのを待つ（送信中・保存済みは画面に何も出ないため、短い待ちと未送信表示の消失で見る）。 */
export async function waitSaved(page, ms = 1500) {
  await sleep(ms);
  await waitUntil(async () => (await page.locator('#practice-save-status').count()) === 0, { timeout: 20000, description: '保存状態の表示の消失' });
}
/** 保存状態バー（#practice-save-status）の文字。出ていなければ null。 */
export async function saveStatusText(page) {
  const loc = page.locator('#practice-save-status');
  return (await loc.count()) === 0 ? null : ((await loc.innerText()).replace(/\s+/g, ' ').trim());
}
/** 名簿の行のアイコンボタン（⚙・✐・ゴミ箱）の読み上げ名から探す。 */
export const gearButton = (page, name) => page.locator(`button[aria-label="${name}の対戦設定"]`);
export const editButton = (page, name) => page.locator(`button[aria-label="${name}を修正"]`);

/* ================= 練習: ⚙・✐のモーダル（#practice-modal） ================= */

/**
 * 開いているモーダルの状態。開いていなければ null。
 * kind は 'settings'（⚙）か 'edit'（✐）。bodyScroll は本文（.practice-modal-body）のスクロールの寸法。
 */
export async function modalState(page) {
  return page.evaluate(() => {
    const dialog = document.querySelector('#practice-modal');
    if (dialog === null || !dialog.hasAttribute('open')) {
      return null;
    }
    const rectOf = (el) => {
      const r = el.getBoundingClientRect();
      return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, height: r.height };
    };
    const body = dialog.querySelector('.practice-modal-body');
    const footer = dialog.querySelector('.practice-modal-footer');
    const close = dialog.querySelector('#practice-modal-close');
    const style = getComputedStyle(dialog);
    const backdrop = getComputedStyle(dialog, '::backdrop');
    const labelId = dialog.getAttribute('aria-labelledby');
    return {
      kind: dialog.dataset.modalKind,
      role: dialog.getAttribute('role'),
      ariaModal: dialog.getAttribute('aria-modal'),
      labelledbyText: labelId === null ? null : (document.getElementById(labelId)?.textContent ?? null),
      title: dialog.querySelector('h2')?.textContent ?? '',
      isModal: dialog.matches(':modal'),
      rect: rectOf(dialog),
      viewport: { width: window.innerWidth, height: window.innerHeight },
      background: style.backgroundColor,
      color: style.color,
      backdropBackground: backdrop.backgroundColor,
      bodyScroll: body === null ? null : { scrollHeight: body.scrollHeight, clientHeight: body.clientHeight, scrollWidth: body.scrollWidth, clientWidth: body.clientWidth, scrollTop: body.scrollTop, overflowY: getComputedStyle(body).overflowY },
      footerRect: footer === null ? null : rectOf(footer),
      closeRect: close === null ? null : rectOf(close),
      closeText: close?.textContent.trim() ?? null,
      pageScrollY: window.scrollY,
      pageScrollWidth: document.documentElement.scrollWidth,
      openDialogs: document.querySelectorAll('dialog[open]').length,
    };
  });
}
export const isModalOpen = async (page) => (await modalState(page)) !== null;
async function waitModal(page, open) {
  await waitUntil(async () => (await isModalOpen(page)) === open, { timeout: 8000, description: open ? 'モーダルが開く' : 'モーダルが閉じる' });
  await sleep(150);
}
/** 名簿の人の⚙を押して、⚙のモーダルが開くまで待つ。 */
export async function openGear(page, name) {
  await gearButton(page, name).click();
  await waitModal(page, true);
}
/** 名簿の人の✐を押して、✐のモーダルが開くまで待つ。 */
export async function openEdit(page, name) {
  await editButton(page, name).click();
  await waitModal(page, true);
}
/** キーボード（Enter）で⚙／✐のボタンを押す。ボタンにフォーカスを移してから Enter。 */
export async function openByKeyboard(page, button) {
  await button.focus();
  await page.keyboard.press('Enter');
  await waitModal(page, true);
}
/** 「閉じる」ボタンで閉じる。 */
export async function closeModalByButton(page) {
  await page.click('#practice-modal-close');
  await waitModal(page, false);
}
/** Esc キーで閉じる。 */
export async function closeModalByEsc(page) {
  await page.keyboard.press('Escape');
  await waitModal(page, false);
}
/** 背景（暗い部分。画面の上端の近く）の座標。シートは下寄せで高さ 85% までのため、上端は背景になる。 */
async function backdropPoint(page) {
  const state = await modalState(page);
  if (state === null) {
    throw new Error('モーダルが開いていません');
  }
  return { x: Math.floor(state.viewport.width / 2), y: Math.min(5, Math.floor(state.rect.top / 2)) };
}
/** 外側（背景）をタップ／クリックして閉じる。押すのも離すのも背景（pointerdown と click の対象がどちらも dialog 自身）。 */
export async function closeModalByBackdrop(page) {
  const point = await backdropPoint(page);
  await page.mouse.click(point.x, point.y);
  await waitModal(page, false);
}
/** 指で外側をタップして閉じる（タッチ操作の端末）。 */
export async function closeModalByBackdropTap(page) {
  const point = await backdropPoint(page);
  await page.touchscreen.tap(point.x, point.y);
  await waitModal(page, false);
}
/**
 * 入力欄の中で押し始め、指（マウス）を離さずに背景まで動かして離す（文字を選ぶドラッグ）。モーダルは閉じないのが期待。
 * @param selector 押し始めの入力欄のセレクタ
 */
export async function dragFromInputToBackdrop(page, selector) {
  const box = await page.locator(selector).boundingBox();
  if (box === null) {
    throw new Error(`入力欄が見えません: ${selector}`);
  }
  const point = await backdropPoint(page);
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(point.x, point.y, { steps: 8 });
  await page.mouse.up();
  await sleep(500);
}
/** モーダルの見出し（h2 と h4 を上から）。 */
export async function modalHeadings(page) {
  return page.evaluate(() => [...document.querySelectorAll('#practice-modal h2, #practice-modal h4')].map((el) => ({ tag: el.tagName.toLowerCase(), text: el.textContent.trim() })));
}
/** モーダルの本文の文字（改行は空白に）。 */
export async function modalText(page) {
  return (await page.locator('#practice-modal').innerText()).replace(/\s+/g, ' ');
}
/** モーダルの失敗の理由（⚙は p.err 先頭、✐は #practice-edit-error）。なければ null。 */
export async function modalError(page) {
  const loc = page.locator('#practice-modal p.err[role=alert]').first();
  return (await loc.count()) === 0 ? null : ((await loc.textContent())?.trim() ?? null);
}
/** 失敗の理由の見た目（色・上端の位置）。なければ null。 */
export async function modalErrorStyle(page) {
  return page.evaluate(() => {
    const el = document.querySelector('#practice-modal p.err[role=alert]');
    if (el === null) {
      return null;
    }
    const h4 = document.querySelector('#practice-modal h4');
    return { color: getComputedStyle(el).color, top: el.getBoundingClientRect().top, firstHeadingTop: h4?.getBoundingClientRect().top ?? null };
  });
}
/** ⚙のモーダルの注記（「指定は相手側にも同じ扱いで効きます。」）。 */
export async function modalNote(page) {
  return (await page.locator('#practice-modal p.sub.small').first().textContent())?.trim() ?? null;
}
/** ⚙のスイッチ（ペアの種類）3つの状態。after は右端の「✓ 許可」「✕ 禁止」（CSS の ::after の content）。 */
export async function modalSwitches(page) {
  return page.evaluate(() =>
    [...document.querySelectorAll('#practice-modal button.practice-switch')].map((el) => {
      const after = getComputedStyle(el, '::after').content;
      const r = el.getBoundingClientRect();
      return { kind: el.dataset.kind, text: el.textContent.trim(), pressed: el.getAttribute('aria-pressed') === 'true', after: after === 'none' || after === 'normal' ? '' : after.replace(/^["']|["']$/g, ''), height: r.height };
    }),
  );
}
/** ペアの種類のスイッチを押す（label は「男子ペア」「女子ペア」「ミックスペア」）。 */
export async function toggleSwitch(page, label) {
  await page.locator(`#practice-modal button[data-action=practice-pair-kind][data-kind=${PAIR_KIND_CODE[label]}]`).click();
  await sleep(300);
}
/** 見出し（SETTING_SECTIONS のキー）の下の名前ボタン一覧 [{ name, pressed }]。 */
export async function sectionButtons(page, heading) {
  const action = SETTING_SECTIONS[heading];
  return page.evaluate(
    (act) => [...document.querySelectorAll(`#practice-modal button[data-action="${act}"]`)].map((el) => ({ name: el.textContent.trim(), pressed: el.getAttribute('aria-pressed') === 'true', height: el.getBoundingClientRect().height })),
    action,
  );
}
/** 見出しの下の名前ボタンを押す。 */
export async function pressSectionName(page, heading, name) {
  await page.locator(`#practice-modal button[data-action="${SETTING_SECTIONS[heading]}"]`, { hasText: new RegExp(`^${name}$`) }).click();
  await sleep(300);
}
/** 「固定ペアを解除」ボタンの数（出ていれば 1）。 */
export const fixedClearCount = (page) => page.locator('#practice-modal button[data-action=practice-fixed-clear]').count();
export async function clickFixedClear(page) {
  await page.click('#practice-modal button[data-action=practice-fixed-clear]');
  await sleep(300);
}
/** ✐のモーダルの名前の入力欄の値。 */
export const editNameValue = (page) => page.inputValue('#practice-edit-name');
/** ✐のモーダルの名前を書き換える（入力欄を空にしてから入力）。 */
export async function fillEditName(page, text) {
  await page.fill('#practice-edit-name', text);
}
/** ✐のモーダルで性別を選ぶ。 */
export async function pickEditGender(page, gender) {
  await page.locator(`#practice-modal .gender-buttons[data-gender-field=edit] button[data-gender=${GENDER_CODE[gender]}]`).click();
  await sleep(200);
}
/** ✐のモーダルの「保存」を押す（閉じるかどうかは待たない）。 */
export async function clickEditSave(page) {
  await page.click('#practice-edit-save');
  await sleep(400);
}
/** ✐のモーダルの失敗の理由（#practice-edit-error）。なければ null。 */
export async function editError(page) {
  const loc = page.locator('#practice-edit-error');
  return (await loc.count()) === 0 ? null : ((await loc.textContent())?.trim() ?? null);
}
/** モーダルの外にある展開表示（名簿の行の下に出る旧仕様の .practice-member-setting・修正フォーム）の数。新仕様では 0。 */
export const inlineExpansionCount = (page) =>
  page.evaluate(() => document.querySelectorAll('.practice-member-list .practice-member-setting, .practice-member-list form[data-form=practice-member-edit], .practice-member-list input[type=text]').length);
/** モーダルを開いたまま Tab を n 回押し、そのつどフォーカス中の要素を集める（shift が真なら Shift+Tab）。 */
export async function tabThrough(page, count, shift = false) {
  const seen = [];
  for (let i = 0; i < count; i += 1) {
    await page.keyboard.press(shift ? 'Shift+Tab' : 'Tab');
    seen.push(await activeInfo(page));
  }
  return seen;
}

/* ================= 練習: 試合（作り直し・入れ替えのボタンはない。名前をタップして入れ替える） ================= */

/** 「試合」の画面で「次の試合を組む」を押し、最新ラウンドのカードが増えるまで待つ。 */
export async function startRound(page) {
  const before = await page.locator('.practice-round').count();
  await page.click('#practice-round-start');
  await waitUntil(async () => (await page.locator('.practice-round').count()) > before, { timeout: 15000, description: 'ラウンドの作成' });
}
/** 旧仕様の「作り直し」「入れ替え」「取消」ボタンの数。新仕様では 0。 */
export const legacyRoundOpsCount = (page) => page.locator('#practice-redo, #practice-swap-start, #practice-swap-cancel, [data-action=practice-redo], [data-action=practice-swap-start]').count();
/** 最新ラウンドの組み合わせ: コートごとの左ペア・右ペアの名前と、休みの人。名前は最新ラウンドではボタン、過去は文字。 */
export async function latestRoundSnapshot(page) {
  return page.evaluate(() => {
    const latest = document.querySelector('.practice-round.latest');
    if (latest === null) {
      return null;
    }
    const names = (scope, side) => [...scope.querySelectorAll(`.practice-side[data-side=${side}] .practice-pair > *`)].map((el) => el.textContent.trim());
    return {
      round: Number(latest.dataset.roundNumber),
      courts: [...latest.querySelectorAll('.court-card')].map((card) => ({ court: Number(card.dataset.matchCourt), left: names(card, 'A'), right: names(card, 'B') })),
      resting: [...latest.querySelectorAll('.practice-resting .name-button')].map((el) => el.textContent.trim()),
      selected: [...latest.querySelectorAll('button[data-action=practice-swap-pick][aria-pressed=true]')].map((el) => el.textContent.trim()),
    };
  });
}
/** 最新ラウンドの名前ボタンを1回タップする。 */
export async function tapName(page, name) {
  await page.locator('.practice-round.latest button[data-action=practice-swap-pick]', { hasText: new RegExp(`^${name}$`) }).first().click();
  await sleep(500);
}
/** 名前ボタンを2回続けてタップして入れ替える（1人目→2人目）。 */
export async function swapByTapping(page, first, second) {
  await tapName(page, first);
  await tapName(page, second);
  await sleep(500);
}

/* ================= 公開ページ ================= */

/** 公開ページを開く（?team=）。 */
export async function openViewer(page, teamId) {
  await page.goto(viewerUrl(teamId));
  await sleep(800);
}
/**
 * 公開ページの今の表示: 'practice'（練習の本文 main.practice-main）、'match'（交流戦のヘッダー header.viewer-header）、
 * 'unpublished'、'noevent'、'pending'。練習の表示には「今日の試合・通算成績」の切替・結果はない（新仕様）。
 */
export async function viewerState(page) {
  return page.evaluate(() => {
    const text = document.body.innerText;
    if (document.querySelector('main.practice-main') !== null) {
      return 'practice';
    }
    if (text.includes('まだ公開されていません')) {
      return 'unpublished';
    }
    if (text.includes('現在表示できる交流戦がありません')) {
      return 'noevent';
    }
    if (document.querySelector('header.viewer-header') !== null) {
      return 'match';
    }
    return 'pending';
  });
}
/** 公開ページが期待の表示になるまで待つ（既定 60 秒。自動更新は 30 秒ごと）。時間切れは例外。 */
export async function waitViewer(page, expected, timeout = 60000) {
  await waitUntil(async () => (await viewerState(page)) === expected, { timeout, interval: 1000, description: `公開ページが ${expected} になる（現在 ${await viewerState(page)}）` });
}
/** 公開ページが期待の表示になるまでの秒数を測る（時間切れは例外）。 */
export async function timeUntilViewer(page, expected, timeout = 60000) {
  const started = Date.now();
  await waitViewer(page, expected, timeout);
  return Math.round((Date.now() - started) / 1000);
}
/** 公開ページが一定時間（既定 35 秒）変わらないことを確かめる。変われば例外。 */
export async function holdViewer(page, expected, ms = 35000) {
  const limit = Date.now() + ms;
  while (Date.now() < limit) {
    const state = await viewerState(page);
    if (state !== expected) {
      throw new Error(`公開ページの表示が ${expected} から ${state} に変わりました`);
    }
    await sleep(2000);
  }
}
/** 公開ページの画面内に「練習」「交流戦」を切り替える部品（タブ・ボタン・リンク）があるか。 */
export async function viewerHasModeSwitch(page) {
  return page.evaluate(() => {
    const controls = [...document.querySelectorAll('a, button, [role=tab]')];
    return controls.some((el) => ['練習', '交流戦'].includes(el.textContent.trim().replace(/^✓\s*/, '')));
  });
}

/* ================= 交流戦: 進行・編集・取込・設定の操作（再実行用に追加。画面は変更前後で同じ） ================= */

const MATCH_CSV_ROWS = [
  ['1', 'A', '山田・佐藤', '田中・伊藤'],
  ['1', 'B', '鈴木・高橋', '渡辺・中村'],
  ['2', 'A', '山田・鈴木', '田中・渡辺'],
  ['2', 'B', '佐藤・高橋', '伊藤・中村'],
];
/** 進行タブの現在ラウンド表示（「未開始」「R1」…）。 */
export async function matchCurrentRound(page) {
  await openBottom(page, '進行');
  await page.waitForSelector('.current-card output.big', { timeout: 20000 });
  return ((await page.locator('.current-card output.big').textContent()) ?? '').trim();
}
/** 進行タブで「次へ」を押し、表示が変わるまで待つ。戻り値は { before, after }。 */
export async function matchStepNext(page) {
  const before = await matchCurrentRound(page);
  await page.click('button[data-action=next-round]:not([disabled])');
  await waitUntil(async () => ((await page.locator('.current-card output.big').textContent()) ?? '').trim() !== before, { timeout: 15000, description: `現在ラウンドの切替（${before} から）` });
  return { before, after: ((await page.locator('.current-card output.big').textContent()) ?? '').trim() };
}
/** 編集タブで枠（ラウンド・コート・位置 0〜3）の名前を変更する（この枠だけ）。 */
export async function matchRenameSlot(page, { round, court, position, newName }) {
  await openBottom(page, '編集');
  await page.waitForSelector('button[data-action=select-edit-round]', { timeout: 20000 });
  await page.click(`button[data-action=select-edit-round][data-round="${round}"]`);
  const slot = `button.slot[data-round="${round}"][data-court="${court}"][data-position="${position}"]`;
  await page.click(slot);
  await page.click('dialog#admin-dialog button[data-action=slot-rename]');
  await page.fill('#dialog-input', newName);
  await page.click('dialog#admin-dialog button[data-action=dialog-confirm]');
  await waitUntil(
    async () => (await page.locator('dialog#admin-dialog button[data-action=rename-scope]').count()) > 0 || (await page.locator('dialog#admin-dialog[open]').count()) === 0,
    { timeout: 15000, description: '名前変更の保存または範囲の確認' },
  );
  if ((await page.locator('dialog#admin-dialog button[data-action=rename-scope]').count()) > 0) {
    await page.click('dialog#admin-dialog button[data-action=rename-scope][data-scope=SLOT]');
  }
  await waitUntil(async () => (await page.locator('dialog#admin-dialog[open]').count()) === 0, { timeout: 15000, description: 'ダイアログが閉じる' });
  await sleep(500);
  return ((await page.locator(slot).first().innerText()) ?? '').trim();
}
/** 取込タブで試合表 CSV（4試合）を選んで確定する（上書き確認が出れば確定側を押す）。完了表示の文言を返す。 */
export async function matchImportCsv(page) {
  await openBottom(page, '取込');
  const lines = ['ラウンド,コート,ペア1,ペア2', ...MATCH_CSV_ROWS.map((row) => row.join(','))];
  const buffer = Buffer.from(`\uFEFF${lines.join('\r\n')}\r\n`, 'utf8');
  await page.setInputFiles('#import-file', { name: '試合表.csv', mimeType: 'text/csv', buffer });
  await page.waitForSelector('dl.summary', { timeout: 20000 });
  await waitUntil(async () => !(await page.locator('button[data-action=commit-import]').isDisabled()), { timeout: 20000, description: '取込の確定ボタンが押せる' });
  await page.click('button[data-action=commit-import]');
  const confirm = page.locator('dialog#admin-dialog[open] button[data-action=dialog-confirm]');
  await sleep(600);
  if ((await confirm.count()) > 0) {
    await confirm.click();
  }
  await page.waitForSelector('.done-box', { timeout: 30000 });
  return ((await page.locator('.done-box .ok').textContent()) ?? '').trim();
}
/** 設定タブで1試合の長さ（分）を変更して保存し、「保存しました」を待つ。 */
export async function matchSaveMinutes(page, minutes) {
  await openBottom(page, '設定');
  await page.waitForSelector('#field-matchMinutes', { timeout: 20000 });
  await page.fill('#field-matchMinutes', String(minutes));
  await page.click('form[data-form=settings] button[type=submit]');
  await waitUntil(async () => ((await page.locator('.sticky-actions p.ok').textContent()) ?? '').includes('保存しました'), { timeout: 15000, description: '設定の保存完了表示' });
}
