// 動作確認試験書 test-practice-roster-v2-test-plan.md（PRR-01〜12・PRR-A1）の証跡取得。専用チーム（練習タブ・名簿 甲乙丙丁戊）を使う。
import { createRecorder, launchBrowser, newDevice, sleep } from './lib/harness.mjs';
import { createFreshTeam, readSeedFromEnv } from './lib/seed.mjs';
import { expectCliPass, vitestBrowser, vitestUnit } from './lib/cli-checks.mjs';
import {
  addMember, bodyText, clickBottom, courtCard, courtNames, hasHorizontalScroll, isParticipating, loginAndSettle, memberRow, openAdmin, openBottom, reloadAdmin, rosterCounts,
  seedRoster, setDrum, latestRoundSnapshot, startRound, switchTop, toggleOf, waitSaved,
} from './lib/admin-ui.mjs';

const seed = readSeedFromEnv();
const rec = createRecorder('test-practice-roster-v2-test-plan');
const browser = await launchBrowser();
const team = await createFreshTeam(seed.devPin, 'prr');
const ctx = await newDevice(browser, 'phone');
const page = await ctx.newPage();

const BASE = [['甲', '男', true], ['乙', '女', true], ['丙', '男', true], ['丁', '女', true], ['戊', '未設定', false]];
const SECTION = { pairKind: 'ペアの種類', avoidPair: 'この人とはペアにしない', avoidOpponent: 'この人とは対戦させない', fixed: 'この人とは必ずペアにする' };

/** 名簿の画面で、名前→参加の指定（true/false）に合わせてスイッチを切り替える。 */
async function setParticipation(map) {
  await openBottom(page, '名簿');
  for (const [name, on] of Object.entries(map)) {
    if ((await toggleOf(page, name).count()) > 0 && (await isParticipating(page, name)) !== on) {
      await toggleOf(page, name).click();
    }
  }
  await sleep(300);
}
const gear = (name) => page.locator(`button[aria-label="${name}の対戦設定"]`);
const panel = () => page.locator('.practice-member-setting');
/** 設定パネルの中の、見出し（h4）の下の人ボタン。 */
const personButton = (heading, name) =>
  panel().locator(`xpath=.//h4[normalize-space()="${heading}"]/following-sibling::div[1]`).locator('button.name-button').filter({ hasText: new RegExp(`^${name}$`) });
const pressed = async (locator) => (await locator.getAttribute('aria-pressed')) === 'true';
const rowNames = () => page.locator('.practice-member-list .practice-member .practice-name').allTextContents();
/** 要素の文字色の、白背景に対するコントラスト比。 */
async function contrastOnWhite(locator) {
  return locator.evaluate((el) => {
    const m = /rgba?\((\d+), (\d+), (\d+)/.exec(getComputedStyle(el).color);
    const lin = (v) => {
      const c = Number(v) / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    };
    const lum = 0.2126 * lin(m[1]) + 0.7152 * lin(m[2]) + 0.0722 * lin(m[3]);
    return 1.05 / (lum + 0.05);
  });
}

try {
  await openAdmin(page);
  await loginAndSettle(page, team.teamId, team.operatorPin);
  await switchTop(page, 'practice');
  await seedRoster(page, BASE);
  await waitSaved(page);

  await rec.item('PRR-01', '各人の名前の横にスイッチがあり、1回のタップで参加と不参加が切り替わる', async (it) => {
    it.watch(page);
    await openBottom(page, '名簿');
    const rows = page.locator('.practice-member-list .practice-member');
    const n = await rows.count();
    let switches = 0;
    let withText = 0;
    for (let i = 0; i < n; i += 1) {
      switches += await rows.nth(i).locator('button[role=switch]').count();
      const text = await rows.nth(i).innerText();
      if (/参加/.test(text)) {
        withText += 1;
      }
    }
    it.check(n === 5 && switches === 5, `各行（${n}行）にスイッチが1つずつある（合計 ${switches}）`);
    it.check(withText === 0, '行の中に「参加」「不参加」の文字は表示されない');
    await it.shot(page, '名簿の一覧');
    const before = await rosterCounts(page);
    await toggleOf(page, '丁').click();
    it.check(!(await isParticipating(page, '丁')) && (await rosterCounts(page)).participating === before.participating - 1, '丁を1回タップ: 不参加になり、人数表示の参加人数が1減る');
    await toggleOf(page, '丁').click();
    it.check((await isParticipating(page, '丁')) && (await rosterCounts(page)).participating === before.participating, '丁をもう1回タップ: 参加に戻り、人数表示も戻る');
    await toggleOf(page, '戊').click();
    it.check((await isParticipating(page, '戊')) && (await rosterCounts(page)).participating === before.participating + 1, '戊を1回タップ: 参加になり、人数表示の参加人数が1増える');
    await it.shot(page, '戊を参加にした名簿');
    await toggleOf(page, '戊').click();
    it.observe('（試験の後始末）戊を不参加に戻した');
  });

  await rec.item('PRR-02', 'スイッチの状態が色だけでなく、つまみの位置と印でも分かる', async (it) => {
    it.watch(page);
    await openBottom(page, '名簿');
    const geometry = (name) =>
      toggleOf(page, name).evaluate((el) => {
        const track = el.querySelector('.toggle__track').getBoundingClientRect();
        const thumb = el.querySelector('.toggle__thumb');
        const t = thumb.getBoundingClientRect();
        const b = el.getBoundingClientRect();
        return { thumbRight: t.left + t.width / 2 > track.left + track.width / 2, mark: thumb.textContent.trim(), tapW: b.width, tapH: b.height };
      });
    const on = await geometry('甲');
    const off = await geometry('戊');
    it.check(on.thumbRight && on.mark === '✓', '参加（甲）: つまみが右にあり、中に「✓」が出る');
    it.check(!off.thumbRight && off.mark === '', '不参加（戊）: つまみが左にあり、「✓」は出ない');
    it.check(on.tapH >= 48 && on.tapW >= 48, `タップ領域の大きさ ${Math.round(on.tapW)}x${Math.round(on.tapH)}px（48px以上）`);
    await page.addStyleTag({ content: 'html{filter:grayscale(1)}' });
    await it.shot(page, '白黒（グレースケール）表示でもつまみの位置と「✓」で区別できる');
    await page.evaluate(() => {
      document.querySelectorAll('style').forEach((el) => {
        if (el.textContent === 'html{filter:grayscale(1)}') {
          el.remove();
        }
      });
    });
    it.scope('白黒表示は CSS フィルター（grayscale）で再現した。指でのタップのしやすさは Playwright のタッチ操作（hasTouch）でタップして押し損じがないことで代替した');
    await toggleOf(page, '戊').tap();
    it.check(await isParticipating(page, '戊'), 'タッチ操作（tap）で押し損じなく切り替わる');
    await toggleOf(page, '戊').tap();
    it.check(!(await isParticipating(page, '戊')), 'タッチ操作でもう一度切り替わる');
  });

  await rec.item('PRR-03', '切り替えても作成済みのラウンドは変わらず、次のラウンドから反映され、自動で保存される', async (it) => {
    it.watch(page);
    await openBottom(page, '試合');
    await startRound(page);
    const card = courtCard(page, 1);
    await setDrum(card, 'A', 11);
    await waitSaved(page);
    const before = await latestRoundSnapshot(page);
    it.observe(`控え: ${JSON.stringify(before)}`);
    await setParticipation({ 丁: false, 戊: true });
    await openBottom(page, '試合');
    const after = await latestRoundSnapshot(page);
    it.check(JSON.stringify(before) === JSON.stringify(after) && after[0].a === 11, '作成済みのラウンドの組み合わせと点数（左 11）は、切り替える前と同じ');
    await startRound(page);
    const next = await latestRoundSnapshot(page);
    const names = next.flatMap((c) => [...c.names.left, ...c.names.right]).sort().join('');
    it.check(names === ['乙', '甲', '戊', '丙'].sort().join(''), `新しいラウンドには参加の人（甲・乙・丙・戊）だけが出る（実際: ${names}）`);
    await it.shot(page, '新しいラウンド（丁は出ない）');
    await waitSaved(page);
    await reloadAdmin(page);
    await openBottom(page, '名簿');
    it.check(!(await isParticipating(page, '丁')) && (await isParticipating(page, '戊')), '再読み込み後も、丁は不参加・戊は参加のまま残っている');
    await gear('丙').click();
    await personButton(SECTION.avoidPair, '乙').click();
    it.check(await pressed(personButton(SECTION.avoidPair, '乙')), '丙の⚙で「ペアにしない」に乙を選んだ');
    await gear('丙').click();
    await toggleOf(page, '丙').click();
    await gear('丙').click();
    it.check(!(await isParticipating(page, '丙')) && (await pressed(personButton(SECTION.avoidPair, '乙'))), '丙が不参加でも、⚙の設定（乙が「ペアにしない」に選ばれた状態）は残っている');
    await it.shot(page, '丙が不参加でも設定が残っている');
    await gear('丙').click();
    await setParticipation({ 甲: true, 乙: true, 丙: true, 丁: true, 戊: false });
  });

  await rec.item('PRR-04', '各行に ⚙・✐・ゴミ箱の3つのアイコンが並び、見える文字の「修正」「削除」がない', async (it) => {
    it.watch(page);
    await openBottom(page, '名簿');
    for (const name of await rowNames()) {
      const row = memberRow(page, name).locator('.practice-member');
      const order = await row.evaluate((el) => [...el.children].map((c) => (c.matches('button[role=switch]') ? 'switch' : c.classList.contains('practice-member__text') ? 'name' : c.getAttribute('aria-label') ?? c.className)));
      const expected = ['switch', 'name', `${name}の対戦設定`, `${name}を修正`, `${name}を名簿から削除`];
      const text = await row.innerText();
      it.check(JSON.stringify(order) === JSON.stringify(expected) && !/修正|削除/.test(text), `${name}の行: 左から スイッチ・名前・⚙・✐・ゴミ箱 の順で、「修正」「削除」の文字ボタンがない`);
    }
    const icon = memberRow(page, '甲').locator('button[aria-label="甲の対戦設定"] svg');
    const ratio = await contrastOnWhite(icon);
    const strokes = await icon.evaluate((el) => ({ w: el.getBoundingClientRect().width, stroke: getComputedStyle(el).strokeWidth, shapes: el.children.length }));
    it.check(ratio >= 3 && strokes.w >= 20 && strokes.shapes > 0, `アイコンは白背景に対して線の色のコントラスト比 ${ratio.toFixed(1)}:1、大きさ ${Math.round(strokes.w)}px で形が見分けられる`);
    await it.shot(page, '名簿の行のアイコン');
  });

  await rec.item('PRR-05', '✐を押すと名前と性別の修正ができる', async (it) => {
    it.watch(page);
    await openBottom(page, '名簿');
    await page.locator('button[aria-label="戊を修正"]').click();
    const form = page.locator('form[data-form=practice-member-edit]');
    await form.waitFor({ timeout: 5000 });
    const value = await page.inputValue('#practice-edit-name');
    const genders = await form.locator('.gender-buttons button').allTextContents();
    const selected = await form.locator('.gender-buttons button[aria-pressed=true]').textContent();
    it.check(value === '戊' && genders.map((g) => g.replace('✓ ', '')).join() === '男,女,未設定' && selected.replace('✓ ', '') === '未設定', `名前の入力欄（${value}）と性別ボタン（${genders.join('・')}、選択中: ${selected}）と、保存・取消が表示される`);
    it.check((await form.getByRole('button', { name: '保存' }).count()) === 1 && (await form.getByRole('button', { name: '取消' }).count()) === 1, '「保存」「取消」のボタンがある');
    await it.shot(page, '修正の入力');
    await page.fill('#practice-edit-name', '戊二');
    await form.locator('.gender-buttons button[data-gender=MALE]').click();
    await page.click('#practice-edit-save');
    const row = memberRow(page, '戊二');
    await row.waitFor({ timeout: 5000 });
    it.check((await row.locator('.badge').textContent()) === '男', '一覧の名前が「戊二」、性別の表示が「男」に変わる');
    await page.locator('button[aria-label="戊二を修正"]').click();
    await page.click('#practice-edit-cancel');
    it.check((await memberRow(page, '戊二').count()) === 1 && (await page.locator('form[data-form=practice-member-edit]').count()) === 0, '「取消」で何も変わらず、通常の行に戻る');
    await it.shot(page, '修正後の名簿');
    await page.locator('button[aria-label="戊二を修正"]').click();
    await page.fill('#practice-edit-name', '戊');
    await page.locator('form[data-form=practice-member-edit] .gender-buttons button[data-gender=UNSET]').click();
    await page.click('#practice-edit-save');
    await memberRow(page, '戊').waitFor({ timeout: 5000 });
    it.observe('（試験の後始末）戊二を「戊」・未設定に戻した');
  });

  await rec.item('PRR-06', 'ゴミ箱を押すと、確認なしで名簿から外れる', async (it) => {
    it.watch(page);
    await setParticipation({ 甲: true, 乙: true, 丙: true, 丁: true, 戊: false });
    let browserDialog = false;
    const onDialog = (dialog) => {
      browserDialog = true;
      void dialog.dismiss();
    };
    page.on('dialog', onDialog);
    const before = await rosterCounts(page);
    await page.locator('button[aria-label="丁を名簿から削除"]').click();
    await sleep(500);
    page.off('dialog', onDialog);
    const after = await rosterCounts(page);
    let failure = null;
    try {
      it.check(!browserDialog && (await page.locator('dialog[open]').count()) === 0, '確認のダイアログは出ない');
      it.check((await memberRow(page, '丁').count()) === 0 && after.total === before.total - 1 && after.participating === before.participating - 1, `丁の行がすぐ一覧から消え、人数表示が ${before.text} → ${after.text} になる`);
      await it.shot(page, '丁を削除した名簿');
    } catch (error) {
      failure = error;
    }
    // 後続の項目のため、確認が失敗しても丁を入れ直してから結果を返す
    await addMember(page, '丁', '女');
    await toggleOf(page, '丁').click();
    it.observe('（試験の後始末）丁を女・参加で入れ直した');
    if (failure !== null) {
      throw failure;
    }
  });

  await rec.item('PRR-07', '幅 320px でも1つの行に部品が収まり、横スクロールがない', async (it) => {
    it.watch(page);
    const longName = 'あいうえおかきくけこさしすせそたちつてと';
    await openBottom(page, '名簿');
    await addMember(page, longName, '男');
    await page.setViewportSize({ width: 320, height: 700 });
    await sleep(300);
    const layout = (name) =>
      memberRow(page, name).locator('.practice-member').evaluate((row) => {
        const box = row.getBoundingClientRect();
        const parts = [...row.querySelectorAll('button')].map((b) => b.getBoundingClientRect());
        const text = row.querySelector('.practice-member__text').getBoundingClientRect();
        const icons = parts.slice(1);
        const overlap = icons.some((a, i) => icons.some((b, j) => j > i && a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom && b.top < a.bottom));
        return {
          inside: parts.every((p) => p.left >= box.left - 1 && p.right <= box.right + 1) && text.right <= box.right + 1,
          sameLine: Math.abs(parts[0].top + parts[0].height / 2 - (icons[0].top + icons[0].height / 2)) < 12,
          overlap,
          minIcon: Math.min(...icons.map((p) => Math.min(p.width, p.height))),
          rowH: box.height,
        };
      });
    const short = await layout('甲');
    const long = await layout(longName);
    it.check(short.inside && short.sameLine && !short.overlap, '短い名前の行: スイッチ・名前・3つのアイコンが1つの行に収まり、重ならない');
    it.check(long.inside && !long.overlap && long.minIcon >= 36, `長い名前の行: スイッチやアイコンが欠けず（名前だけが折り返し、行の高さ ${Math.round(long.rowH)}px）、アイコンは重ならない（最小 ${Math.round(long.minIcon)}px）`);
    it.check(!(await hasHorizontalScroll(page)), '画面は横にスクロールしない');
    await it.shot(page, '幅320pxの名簿');
    await page.locator(`button[aria-label="${longName}の対戦設定"]`).click();
    it.check((await panel().locator('h3').textContent()) === `${longName}さんの設定`, '⚙で長い名前の人の設定が開く');
    await page.locator(`button[aria-label="${longName}の対戦設定"]`).click();
    await page.locator(`button[aria-label="${longName}を修正"]`).click();
    it.check((await page.locator('form[data-form=practice-member-edit]').count()) === 1, '✐で修正の入力が開く');
    await page.click('#practice-edit-cancel');
    await page.locator(`button[aria-label="${longName}を名簿から削除"]`).click();
    await sleep(300);
    it.check((await memberRow(page, longName).count()) === 0, 'ゴミ箱（試験用の人）で押し間違いなく名簿から外れる');
    await page.setViewportSize({ width: 390, height: 844 });
  });

  await rec.item('PRR-08', '⚙を押すとその人の個人ごとの対戦設定が開き、相手の候補は名簿の全員になる', async (it) => {
    it.watch(page);
    await setParticipation({ 甲: true, 乙: true, 丙: true, 丁: true, 戊: false });
    const everyone = await rowNames();
    await gear('甲').click();
    it.check((await panel().locator('h3').textContent()) === '甲さんの設定', '甲の⚙で「甲さんの設定」のパネルが開く');
    const headings = await panel().locator('h4').allTextContents();
    it.check(Object.values(SECTION).every((h) => headings.includes(h)), `パネルに ${headings.join('・')} の項目がある`);
    const candidates = await panel().locator(`xpath=.//h4[normalize-space()="${SECTION.avoidPair}"]/following-sibling::div[1]//button`).allTextContents();
    const expected = everyone.filter((n) => n !== '甲').sort();
    it.check(JSON.stringify([...candidates].sort()) === JSON.stringify(expected) && candidates.includes('戊'), `相手ボタンは、甲を除く名簿の全員（不参加の戊も含む）: ${candidates.join('・')}`);
    await it.shot(page, '甲の設定パネル');
    await gear('甲').click();
    it.check((await panel().count()) === 0, 'もう一度⚙を押すとパネルが閉じる');
    await gear('乙').click();
    await gear('戊').click();
    it.check((await panel().count()) === 1 && (await panel().locator('h3').textContent()) === '戊さんの設定', '同時に開くのは1人分だけ（乙→戊で切り替わる）。不参加の戊の⚙でも「戊さんの設定」が開く');
    await it.shot(page, '不参加の戊の設定パネル');
    await gear('戊').click();
  });

  await rec.item('PRR-09', '⚙の設定で今ある個人設定すべてを変えられ、自動で保存され、矛盾する指定は理由が出る', async (it) => {
    it.watch(page);
    await setParticipation({ 甲: true, 乙: true, 丙: true, 丁: true, 戊: false });
    await gear('甲').click();
    const mix = panel().locator('button.practice-switch', { hasText: 'ミックスペア' });
    await mix.click();
    it.check((await mix.textContent()) === 'ミックスペア: × 禁止', '「ミックスペア」が「ミックスペア: × 禁止」になる（保存ボタンは不要）');
    await personButton(SECTION.avoidPair, '乙').click();
    await personButton(SECTION.avoidOpponent, '丙').click();
    await personButton(SECTION.fixed, '丁').click();
    it.check((await pressed(personButton(SECTION.avoidPair, '乙'))) && (await pressed(personButton(SECTION.avoidOpponent, '丙'))) && (await pressed(personButton(SECTION.fixed, '丁'))), '「ペアにしない」乙・「対戦させない」丙・「必ずペア」丁が選択中になる');
    await it.shot(page, '甲の設定（4項目を設定）');
    await personButton(SECTION.fixed, '乙').click();
    const err = page.locator('#practice-settings-error');
    await err.waitFor({ timeout: 5000 });
    it.check((await err.textContent()) === 'この2人には『必ずペア』と『ペアにしない』を同時に設定できません' && !(await pressed(personButton(SECTION.fixed, '乙'))), '矛盾する指定（固定ペアと「ペアにしない」）は理由がパネルの中に表示され、乙は固定ペアにならない');
    it.check((await err.evaluate((el) => getComputedStyle(el).color)) !== (await mix.evaluate((el) => getComputedStyle(el).color)), '理由の文字は通常の文字と違う色（エラー色）で出る');
    await it.shot(page, '矛盾する指定の理由');
    await panel().getByRole('button', { name: '固定ペアを解除' }).click();
    it.check(!(await pressed(personButton(SECTION.fixed, '丁'))), '「固定ペアを解除」で丁の選択状態が消える');
    const text = await panel().innerText();
    it.check(!text.includes('不参加の人の設定は残っています') && !text.includes('相手は不参加のため、この条件は今は使われません'), 'パネルに「不参加の人の設定は残っています」などの注記が表示されない');
    await waitSaved(page);
    await reloadAdmin(page);
    await openBottom(page, '名簿');
    await gear('甲').click();
    it.check((await panel().locator('button.practice-switch', { hasText: 'ミックスペア' }).textContent()) === 'ミックスペア: × 禁止' && (await pressed(personButton(SECTION.avoidPair, '乙'))) && (await pressed(personButton(SECTION.avoidOpponent, '丙'))), '再読み込み後も、ミックスペア禁止・乙をペアにしない・丙を対戦させない が残っている');
    await it.shot(page, '再読み込み後の甲の設定');
    await gear('甲').click();
  });

  rec.skip('PRR-10', '変更前に設定した個人ごとの設定が消えず、同じ内容で表示され、組み合わせに使われる', '変更前の版で人ごとの設定を入れた DB を本変更の版へ移行する手順（移行リハーサル。scripts/rehearse-migration.mjs は DB を作り直す）と、実環境の既存データが必要なため、この画面操作スクリプトでは実施しない。移行後の保持は DB 試験（RGH-A4 の npm run test:db）と移行リハーサルで確認する');

  await rec.item('PRR-11', '不参加の人の個人設定は残り、参加に戻すと再び効く', async (it) => {
    it.watch(page);
    await openBottom(page, '名簿');
    for (const [name, gender] of [['子', '男'], ['丑', '男'], ['寅', '女'], ['卯', '女']]) {
      await addMember(page, name, gender);
    }
    await setParticipation({ 甲: false, 乙: false, 丙: false, 丁: false, 戊: false, 子: true, 丑: true, 寅: true, 卯: true });
    await gear('子').click();
    await personButton(SECTION.fixed, '丑').click();
    it.check(await pressed(personButton(SECTION.fixed, '丑')), '準備: 子の⚙で「必ずペアにする」に丑を選んだ');
    await gear('子').click();
    await toggleOf(page, '丑').click();
    await gear('子').click();
    it.check(!(await isParticipating(page, '丑')) && (await pressed(personButton(SECTION.fixed, '丑'))), '丑が不参加でも、子の「必ずペアにする」の丑は選択中として残っている');
    await it.shot(page, '丑が不参加の子の設定');
    await gear('子').click();
    await toggleOf(page, '丑').click();
    await clickBottom(page, '試合');
    await sleep(800);
    if ((await bodyText(page)).includes('画面を表示できませんでした')) {
      throw new Error('製品の不具合候補: 「試合」を開くと「画面を表示できませんでした。ページを再読み込みしてください」になる（名簿から外した人（丁）を含む作成済みラウンドの表示。render-practice-round.ts の roster.nameOf が例外）');
    }
    await openBottom(page, '試合');
    await startRound(page);
    const card = courtCard(page, 1);
    const { left, right } = await courtNames(card);
    const together = (left.includes('子') && left.includes('丑')) || (right.includes('子') && right.includes('丑'));
    it.check(together, `子と丑が同じペアとして組まれる（左: ${left.join('・')} / 右: ${right.join('・')}）`);
    await it.shot(page, '子と丑が同じペア');
  });

  await rec.item('PRR-12', '「全員を参加」「全員を不参加」のボタンがなく、スイッチを1人ずつ切り替えて全員を変えられる', async (it) => {
    it.watch(page);
    await openBottom(page, '名簿');
    const text = await bodyText(page);
    it.check(!text.includes('全員を参加') && !text.includes('全員を不参加') && (await page.getByRole('button', { name: /全員/ }).count()) === 0, '名簿の画面に「全員を参加」「全員を不参加」のボタンがない');
    const names = await rowNames();
    for (const name of names) {
      if (await isParticipating(page, name)) {
        await toggleOf(page, name).click();
      }
    }
    const none = await rosterCounts(page);
    it.check(none.participating === 0 && none.text.endsWith('（参加 0 名）'), `1人ずつ切り替えて全員が不参加になる: ${none.text}`);
    await it.shot(page, '全員不参加');
    for (const name of names) {
      await toggleOf(page, name).click();
    }
    const all = await rosterCounts(page);
    it.check(all.participating === all.total && all.total === names.length, `1人ずつ切り替えて全員が参加になる: ${all.text}`);
    await it.shot(page, '全員参加');
  });

  await rec.item('PRR-A1', '【自動検査】スイッチ・アイコンボタンの属性・大きさ・コントラスト', async (it) => {
    await expectCliPass(it, 'npm test -- contrast', 'npm', vitestUnit('contrast'), { timeoutMs: 600000 });
    await expectCliPass(it, 'npm run test:browser -- admin-layout participation-toggle icon-button render-practice-roster', 'npm', vitestBrowser('admin-layout', 'participation-toggle', 'icon-button', 'render-practice-roster'), { timeoutMs: 900000 });
    await openBottom(page, '名簿');
    const attrs = await page.evaluate(() => {
      const row = document.querySelector('.practice-member');
      const sw = row.querySelector('button[role=switch]');
      const icons = [...row.querySelectorAll('button.icon-btn')];
      return {
        switchChecked: sw.getAttribute('aria-checked'),
        swSize: [Math.round(sw.getBoundingClientRect().width), Math.round(sw.getBoundingClientRect().height)],
        labels: icons.map((b) => b.getAttribute('aria-label')),
        visibleText: icons.map((b) => b.textContent.trim()),
        sizes: icons.map((b) => Math.round(Math.min(b.getBoundingClientRect().width, b.getBoundingClientRect().height))),
      };
    });
    const name = (await rowNames())[0];
    it.check(['true', 'false'].includes(attrs.switchChecked) && attrs.swSize[1] >= 48 && attrs.swSize[0] >= 48, `実画面のスイッチ: role=switch・aria-checked=${attrs.switchChecked}・タップ領域 ${attrs.swSize.join('x')}px`);
    it.check(JSON.stringify(attrs.labels) === JSON.stringify([`${name}の対戦設定`, `${name}を修正`, `${name}を名簿から削除`]) && attrs.visibleText.every((t) => t === '') && attrs.sizes.every((s) => s >= 44), `実画面のアイコンボタン: 読み上げ名 ${attrs.labels.join('／')}・見える文字なし・タップ領域 ${attrs.sizes.join('/')}px`);
  });
} finally {
  rec.finish();
  await ctx.close().catch(() => undefined);
  await browser.close();
}
