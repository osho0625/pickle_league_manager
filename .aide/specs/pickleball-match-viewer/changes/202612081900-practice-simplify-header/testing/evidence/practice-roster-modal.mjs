// 動作確認試験書 test-practice-roster-modal-test-plan.md（ROM-01〜14・ROM-A1〜A3）の証跡取得。項目ごとに専用チームを作り、練習の「名簿」を画面操作する。
// 実機スマホ（屋外の明るさ・実際の指での押しやすさ）が必要な部分は、寸法・色・当たり判定の測定で代替し、scope に注記する。
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRecorder, launchBrowser, newDevice, sleep, waitUntil } from './lib/harness.mjs';
import { createFreshTeam, readSeedFromEnv } from './lib/seed.mjs';
import { expectCliPass, vitestBrowser, vitestUnit } from './lib/cli-checks.mjs';
import {
  SETTING_SECTIONS,
  activeInfo, addError, addFormRects, addMember, clickEditSave, clickFixedClear, closeModalByBackdrop, closeModalByBackdropTap, closeModalByButton, closeModalByEsc, contrastRatio,
  dragFromInputToBackdrop, editButton, editError, editNameValue, fillAddForm, fillEditName, fixedClearCount, genderState, gearButton, horizontalGap, importCsv, importSummary,
  inlineExpansionCount, isModalOpen, isParticipating, loginAndSettle, luminance, modalError, modalErrorStyle, modalHeadings, modalNote, modalState, modalSwitches,
  openAdmin, openBottom, openByKeyboard, openDialogCount, openEdit, openGear, parseColor, pickEditGender, pressSectionName, rectsOverlap, reloadAdmin, rosterCounts, rosterRows,
  saveStatusText, sectionButtons, seedRoster, settle, styleOf, tabThrough, tap, toggleOf, toggleSwitch, verticalGap, waitSaved,
} from './lib/admin-ui.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const CSV_2COL = join(here, 'data', 'roster-modal-2col.csv');
const CSV_22 = join(here, 'data', 'roster-22.csv');
const seed = readSeedFromEnv();
const rec = createRecorder('test-practice-roster-modal-test-plan');
const browser = await launchBrowser();
const contexts = [];
/** 試験書の名簿（男・女・未設定を含む5人。名前は山口・田中・佐藤・鈴木・高橋）。 */
const MEMBERS = [['山口', '男', true], ['田中', '女', true], ['佐藤', '男', true], ['鈴木', '女', true], ['高橋', '未設定', true]];
const OTHERS_OF_YAMAGUCHI = ['田中', '佐藤', '鈴木', '高橋'];

/** 専用チームを作り、新しい端末でログインして「練習」の「名簿」を開く。members を渡すと名簿に追加する。 */
async function roster(label, { kind = 'phone', members = MEMBERS } = {}) {
  const team = await createFreshTeam(seed.devPin, label);
  const ctx = await newDevice(browser, kind);
  contexts.push(ctx);
  const page = await ctx.newPage();
  await openAdmin(page);
  await loginAndSettle(page, team.teamId, team.operatorPin);
  if (members.length > 0) {
    await seedRoster(page, members);
  } else {
    await openBottom(page, '名簿');
  }
  return { team, ctx, page };
}
/** 色の文字列がおおむね赤か。 */
function isReddish(color) {
  const [r, g, b] = parseColor(color);
  return r > g + 40 && r > b + 40;
}

try {
  /* ---------- ROM-01 / ROM-02 / ROM-03 ---------- */
  await rec.item('ROM-01', '追加フォームの部品が重ならず、余白がある', async (it) => {
    const { page } = await roster('rom01', { kind: 'pc', members: [] });
    it.watch(page);
    for (const width of [1024, 360, 320]) {
      await page.setViewportSize({ width, height: 800 });
      await sleep(400);
      const f = await addFormRects(page);
      const where = `幅${width}px`;
      it.check(f.labelText === '名前（最大20文字）' && f.addText === '追加' && f.genders.map((g) => g.text.replace(/^✓ /, '')).join() === '男,女,未設定', `${where}: 見出し「名前（最大20文字）」・入力欄・「男」「女」「未設定」・「追加」が並ぶ`);
      const parts = [f.label, f.input, ...f.genders, f.add];
      let overlap = false;
      for (let i = 0; i < parts.length; i += 1) {
        for (let j = i + 1; j < parts.length; j += 1) {
          overlap = overlap || rectsOverlap(parts[i], parts[j]);
        }
      }
      it.check(!overlap, `${where}: どの2つの部品も重ならない`);
      const gaps = [verticalGap(f.label, f.input), verticalGap(f.input, f.genderGroup), verticalGap(f.genderGroup, f.add)];
      it.check(gaps.every((g) => g >= 8), `${where}: 見出し→入力欄 ${Math.round(gaps[0])}px、入力欄→性別ボタン ${Math.round(gaps[1])}px、性別ボタン→追加 ${Math.round(gaps[2])}px（どれも8px以上）`);
      const sideGaps = [horizontalGap(f.genders[0], f.genders[1]), horizontalGap(f.genders[1], f.genders[2])].filter((g) => g > -1 && Math.abs(f.genders[0].top - f.genders[1].top) < 4);
      it.check(sideGaps.every((g) => g >= 8), `${where}: 性別ボタン同士の横の隙間 ${sideGaps.map((g) => Math.round(g)).join('・') || '（折り返し）'}px（8px以上）`);
      it.check(f.input.height >= 48 && f.genders.every((g) => g.height >= 48) && f.add.height >= 48, `${where}: 入力欄 ${Math.round(f.input.height)}px・性別ボタン ${f.genders.map((g) => Math.round(g.height)).join('/')}px・追加 ${Math.round(f.add.height)}px（48px以上）`);
      await it.shot(page, `${where}の追加フォーム`);
    }
  });

  await rec.item('ROM-02', '入力欄・性別ボタン・追加ボタンを、狙ったとおりに押せる', async (it) => {
    const { page } = await roster('rom02', { kind: 'phone', members: [] });
    it.watch(page);
    await page.setViewportSize({ width: 360, height: 800 });
    await sleep(400);
    await tap(page, '#practice-member-name');
    it.check((await activeInfo(page)).id === 'practice-member-name', '手順1: 入力欄をタップするとフォーカスが入る');
    await page.keyboard.type('試験太郎');
    it.check((await page.inputValue('#practice-member-name')) === '試験太郎', '入力欄に文字を入力できる');
    for (const gender of ['男', '女', '未設定']) {
      await tap(page, `.gender-buttons[data-gender-field=add] button[data-gender=${{ 男: 'MALE', 女: 'FEMALE', 未設定: 'UNSET' }[gender]}]`);
      const state = await genderState(page, 'add');
      const on = state.filter((s) => s.pressed);
      it.check(on.length === 1 && on[0].text === `✓ ${gender}`, `手順2: 「${gender}」をタップすると、その1つだけに「✓」が付く（実際: ${state.map((s) => `${s.text}:${s.pressed}`).join(' ')}）`);
    }
    await tap(page, '.gender-buttons[data-gender-field=add] button[data-gender=MALE]');
    await tap(page, '#practice-member-add');
    await page.locator('.practice-member-list .practice-name', { hasText: '試験太郎' }).first().waitFor({ timeout: 10000 });
    const rows = await rosterRows(page);
    const added = rows.find((r) => r.name === '試験太郎');
    it.check(added !== undefined && added.badge === '男' && rows.length === 1, `手順3: 名簿の一覧に「試験太郎」が性別「男」で追加される（実際: ${JSON.stringify(rows)}）`);
    await it.shot(page, '試験太郎が追加された名簿（幅360px・タッチ操作）');
    it.scope('指で押した感触・誤タップの起きやすさは実機スマホが必要。ここではタッチ操作（タップ）の再現と、押した部品だけが反応することで確認した');
  });

  await rec.item('ROM-03', '名簿の追加・CSV の取込の動作と入力の規則は従来どおり', async (it) => {
    const { page } = await roster('rom03', { kind: 'pc', members: [['山口', '男', false]] });
    it.watch(page);
    await page.fill('#practice-member-name', '');
    await page.click('#practice-member-add');
    await sleep(500);
    it.check((await addError(page)) === '名前を入力してください' && (await rosterRows(page)).length === 1, `手順1: 空で「追加」→「名前を入力してください」と表示され、追加されない（実際: ${await addError(page)}）`);
    await fillAddForm(page, '山口', '男');
    await page.click('#practice-member-add');
    await sleep(500);
    it.check((await addError(page)) === '同じ名前の人がすでにいます' && (await rosterRows(page)).length === 1, `手順2: 「山口」→「同じ名前の人がすでにいます」と表示され、追加されない（実際: ${await addError(page)}）`);
    await it.shot(page, '重複の拒否');
    await addMember(page, '新人', '女');
    const rows = await rosterRows(page);
    it.check(rows.some((r) => r.name === '新人' && r.badge === '女'), '手順3: 一覧に「新人」が性別「女」で追加される');
    const before = (await rosterRows(page)).length;
    await importCsv(page, CSV_2COL);
    const summary = await importSummary(page);
    const after = await rosterRows(page);
    it.check(summary === '追加 2 件・飛ばした 0 件', `手順4: 「追加 2 件・飛ばした 0 件」が表示される（実際: ${summary}）`);
    const imported = after.filter((r) => ['追加一郎', '追加二郎'].includes(r.name));
    it.check(after.length === before + 2 && imported.length === 2 && imported.every((r) => r.participating === false), '取り込んだ2人が不参加で一覧に入る');
    await it.shot(page, 'CSV 取込の結果');
  });

  /* ---------- ROM-04〜07（⚙のモーダル） ---------- */
  await rec.item('ROM-04', '⚙を押すと、対戦設定がモーダルで開く', async (it) => {
    const { page } = await roster('rom04', { kind: 'phone' });
    it.watch(page);
    const before = await rosterRows(page);
    await openGear(page, '山口');
    const state = await modalState(page);
    it.check(state.kind === 'settings' && state.title === '山口さんの設定' && state.isModal, `見出しは「山口さんの設定」で、モーダル（画面の上に重なる）として開く（実際: ${state.title}）`);
    it.check(luminance(state.background) > 0.9, `モーダルは白い背景（${state.background}）`);
    it.check(parseColor(state.backdropBackground)[3] > 0.3, `モーダルの下の名簿は暗く覆われる（背景 ${state.backdropBackground}）`);
    const during = await rosterRows(page);
    it.check(JSON.stringify(during) === JSON.stringify(before), '名簿の行の並び・高さが開く前と同じ（⚙の下に展開されない）');
    it.check((await inlineExpansionCount(page)) === 0, '名簿の行の下に展開される設定・修正の表示がない');
    await it.shot(page, '⚙のモーダル（山口さんの設定）');
    await closeModalByButton(page);
    const after = await rosterRows(page);
    it.check(!(await isModalOpen(page)) && JSON.stringify(after) === JSON.stringify(before), '「閉じる」でモーダルが閉じ、名簿が元のままの見た目で表示される');
    await it.shot(page, '閉じたあとの名簿');
    await openGear(page, '山口');
    await closeModalByBackdropTap(page);
    it.check(!(await isModalOpen(page)), '（補足）スマホ表示（タッチ操作）で外側の暗い部分をタップしても閉じる');
    it.scope('スマホ表示のタッチ操作（Playwright のタップ）で確認。実機スマホでの確認は未実施');
  });

  await rec.item('ROM-05', '⚙のモーダルには従来と同じ設定項目が並ぶ', async (it) => {
    const { page } = await roster('rom05', { kind: 'pc' });
    it.watch(page);
    await openGear(page, '山口');
    const headings = await modalHeadings(page);
    it.check(headings.map((h) => h.text).join('|') === ['山口さんの設定', 'ペアの種類', ...Object.keys(SETTING_SECTIONS)].join('|'), `見出しが上から 山口さんの設定・ペアの種類・${Object.keys(SETTING_SECTIONS).join('・')} の順（実際: ${headings.map((h) => h.text).join('・')}）`);
    it.check((await modalNote(page)) === '指定は相手側にも同じ扱いで効きます。', '注記「指定は相手側にも同じ扱いで効きます。」がある');
    let switches = await modalSwitches(page);
    it.check(switches.map((s) => s.text).join() === '男子ペア: ○ 許可,女子ペア: ○ 許可,ミックスペア: ○ 許可' && switches.every((s) => s.after === '✓ 許可'), `スイッチ3つが「男子ペア: ○ 許可」「女子ペア: ○ 許可」「ミックスペア: ○ 許可」で右端に「✓ 許可」（実際: ${switches.map((s) => `${s.text}/${s.after}`).join(' ')}）`);
    for (const heading of Object.keys(SETTING_SECTIONS)) {
      const buttons = await sectionButtons(page, heading);
      it.check(buttons.map((b) => b.name).join() === OTHERS_OF_YAMAGUCHI.join(), `「${heading}」の下に本人（山口）以外の全員（${OTHERS_OF_YAMAGUCHI.join('・')}）のボタンが並ぶ（実際: ${buttons.map((b) => b.name).join('・')}）`);
    }
    await it.shot(page, '⚙のモーダルの中身（初期）');
    await page.click('#practice-modal button[data-kind=MM]');
    await sleep(400);
    switches = await modalSwitches(page);
    it.check(switches[0].text === '男子ペア: × 禁止' && switches[0].after === '✕ 禁止' && !switches[0].pressed, `手順3: 「男子ペア: × 禁止」（右端「✕ 禁止」）に変わる（実際: ${switches[0].text}/${switches[0].after}）`);
    await it.shot(page, '男子ペアを禁止にした');
    await page.click('#practice-modal button[data-kind=MM]');
    await sleep(400);
    switches = await modalSwitches(page);
    it.check(switches[0].text === '男子ペア: ○ 許可' && switches[0].after === '✓ 許可', 'もう一度押すと元（○ 許可・✓ 許可）に戻る');
    await pressSectionName(page, 'この人とは必ずペアにする', '田中');
    const fixed = await sectionButtons(page, 'この人とは必ずペアにする');
    it.check(fixed.find((b) => b.name === '田中').pressed && (await fixedClearCount(page)) === 1, '手順4: 「田中」が選択状態になり、「固定ペアを解除」のボタンが現れる');
    await it.shot(page, '固定ペアを田中にした');
    await clickFixedClear(page);
    const cleared = await sectionButtons(page, 'この人とは必ずペアにする');
    it.check(cleared.every((b) => !b.pressed) && (await fixedClearCount(page)) === 0, '「固定ペアを解除」で選択が外れ、ボタンが消える');
    await waitSaved(page);
  });

  await rec.item('ROM-06', '矛盾する指定は受け付けず、理由が表示される', async (it) => {
    const { page } = await roster('rom06', { kind: 'pc' });
    it.watch(page);
    await openGear(page, '山口');
    await pressSectionName(page, 'この人とは必ずペアにする', '田中');
    const fixed = await sectionButtons(page, 'この人とは必ずペアにする');
    it.check(fixed.find((b) => b.name === '田中').pressed, '準備: 「必ずペアにする」で田中が選択されている');
    await pressSectionName(page, 'この人とはペアにしない', '田中');
    const avoid = await sectionButtons(page, 'この人とはペアにしない');
    it.check(avoid.find((b) => b.name === '田中').pressed === false, '手順2のあと、田中は「ペアにしない」で選択状態にならない');
    const message = await modalError(page);
    it.check(message === 'この2人には『必ずペア』と『ペアにしない』を同時に設定できません', `理由「この2人には『必ずペア』と『ペアにしない』を同時に設定できません」が表示される（実際: ${message}）`);
    const style = await modalErrorStyle(page);
    it.check(isReddish(style.color) && style.top < style.firstHeadingTop, `理由はモーダルの上部（見出し「ペアの種類」より上）に赤い文字（${style.color}）で出る`);
    await it.shot(page, '矛盾する指定の拒否');
  });

  await rec.item('ROM-07', '⚙の設定は自動で保存され、閉じても残る', async (it) => {
    const { page } = await roster('rom07', { kind: 'pc' });
    it.watch(page);
    await openGear(page, '山口');
    await toggleSwitch(page, 'ミックスペア');
    let switches = await modalSwitches(page);
    it.check(switches[2].text === 'ミックスペア: × 禁止', '手順1: 「ミックスペア: × 禁止」になる');
    await waitSaved(page);
    it.check((await saveStatusText(page)) === null, '保存がうまくいっている間、画面に保存の状態表示（「未送信」など）は出ない');
    await closeModalByButton(page);
    await openGear(page, '山口');
    switches = await modalSwitches(page);
    it.check(switches[2].text === 'ミックスペア: × 禁止' && switches[2].after === '✕ 禁止', `手順3: 閉じて開き直しても「ミックスペア: × 禁止」（右端「✕ 禁止」）のまま（実際: ${switches[2].text}/${switches[2].after}）`);
    await it.shot(page, '開き直したモーダル');
    await closeModalByButton(page);
    await reloadAdmin(page);
    await settle(page);
    await openBottom(page, '名簿');
    await openGear(page, '山口');
    switches = await modalSwitches(page);
    it.check(switches[2].text === 'ミックスペア: × 禁止' && switches[2].after === '✕ 禁止', `手順4: 再読み込みのあとも「ミックスペア: × 禁止」のまま（実際: ${switches[2].text}）`);
    await it.shot(page, '再読み込み後のモーダル');
    await toggleSwitch(page, 'ミックスペア');
    switches = await modalSwitches(page);
    it.check(switches[2].text === 'ミックスペア: ○ 許可' && switches[2].after === '✓ 許可', 'もう一度押すと「○ 許可」（✓ 許可）に戻る');
    await waitSaved(page);
  });

  /* ---------- ROM-08〜10（✐のモーダル） ---------- */
  await rec.item('ROM-08', '✐を押すと、名前と性別の修正がモーダルで開き、保存で確定する', async (it) => {
    const { page } = await roster('rom08', { kind: 'phone' });
    it.watch(page);
    const rowsBefore = await rosterRows(page);
    await openEdit(page, '山口');
    const state = await modalState(page);
    it.check(state.kind === 'edit' && state.title === '山口を修正' && state.isModal, `手順2: 見出しは「山口を修正」のモーダル（実際: ${state.title}）`);
    const focus = await activeInfo(page);
    it.check(focus.id === 'practice-edit-name' && (await editNameValue(page)) === '山口', `名前の入力欄に「山口」が入り、フォーカス（カーソル）が入っている（フォーカス: ${focus.id}）`);
    const genders = await genderState(page, 'edit');
    it.check(genders.map((g) => g.text).join() === '✓ 男,女,未設定' && genders.filter((g) => g.pressed).length === 1, `「男」「女」「未設定」の3ボタンで「男」が選択中（実際: ${genders.map((g) => g.text).join()}）`);
    it.check((await page.locator('#practice-edit-save').count()) === 1 && state.closeText === '閉じる', '「保存」ボタンと「閉じる」ボタンがある');
    it.check((await inlineExpansionCount(page)) === 0 && JSON.stringify(await rosterRows(page)) === JSON.stringify(rowsBefore), '名簿の行の下に展開される表示はなく、行の並び・高さも変わらない');
    await it.shot(page, '✐のモーダル（山口を修正）');
    await fillEditName(page, '山口二郎');
    await pickEditGender(page, '女');
    await clickEditSave(page);
    await waitUntil(async () => !(await isModalOpen(page)), { timeout: 8000, description: '保存でモーダルが閉じる' });
    const rows = await rosterRows(page);
    const row = rows.find((r) => r.name === '山口二郎');
    it.check(row !== undefined && row.badge === '女' && !rows.some((r) => r.name === '山口'), `手順4: 名簿に「山口二郎」が性別「女」で表示される（実際: ${JSON.stringify(row)}）`);
    await it.shot(page, '保存後の名簿');
    await waitSaved(page);
  });

  await rec.item('ROM-09', '✐の入力規則は従来どおり（空・重複は保存できない）', async (it) => {
    const { page } = await roster('rom09', { kind: 'pc' });
    it.watch(page);
    await openEdit(page, '山口');
    await fillEditName(page, '');
    await clickEditSave(page);
    it.check((await isModalOpen(page)) && (await editError(page)) === '名前を入力してください', `手順1: 空で「保存」→「名前を入力してください」と表示され、モーダルは開いたまま（実際: ${await editError(page)}）`);
    await it.shot(page, '空の拒否');
    await fillEditName(page, '田中');
    await clickEditSave(page);
    it.check((await isModalOpen(page)) && (await editError(page)) === '同じ名前の人がすでにいます', `手順2: 「田中」で「保存」→「同じ名前の人がすでにいます」と表示され、モーダルは開いたまま（実際: ${await editError(page)}）`);
    await it.shot(page, '重複の拒否');
    await fillEditName(page, '');
    await page.locator('#practice-edit-name').pressSequentially('あ'.repeat(25));
    const typed = await editNameValue(page);
    it.check([...typed].length === 20, `手順3: 20文字を超える入力はできない（25文字を入力して ${[...typed].length} 文字）`);
    await closeModalByButton(page);
    const names = (await rosterRows(page)).map((r) => r.name);
    it.check(names.includes('山口') && names.filter((n) => n === '田中').length === 1, '名簿の「山口」は変わらない');
  });

  await rec.item('ROM-10', '✐の入力の途中で閉じると、入力は破棄され名前は変わらない', async (it) => {
    const { page } = await roster('rom10', { kind: 'pc' });
    it.watch(page);
    const unchanged = async (where) => {
      const names = (await rosterRows(page)).map((r) => r.name);
      it.check(names.includes('山口') && !names.includes('途中の名前'), `${where}: 名簿の名前は「山口」のまま（確認ダイアログは出ていない: ダイアログ数 ${await openDialogCount(page)}）`);
    };
    const reopenAndType = async () => {
      await openEdit(page, '山口');
      it.check((await editNameValue(page)) === '山口', '開き直すと入力欄には「山口」が入っている（「途中の名前」は残らない）');
      await fillEditName(page, '途中の名前');
    };
    await reopenAndType();
    await closeModalByButton(page);
    await unchanged('手順1（「閉じる」）');
    await reopenAndType();
    await closeModalByEsc(page);
    await unchanged('手順3（Esc）');
    await reopenAndType();
    await closeModalByBackdrop(page);
    await unchanged('手順4（外側のタップ）');
    await reopenAndType();
    await dragFromInputToBackdrop(page, '#practice-edit-name');
    it.check(await isModalOpen(page), '手順5: 入力欄で押し始めて背景で離しても、モーダルは閉じない');
    it.check((await editNameValue(page)) === '途中の名前', '入力欄の「途中の名前」も残っている');
    await it.shot(page, 'ドラッグで背景に離したあと（モーダルは開いたまま）');
    await closeModalByButton(page);
    await unchanged('手順5のあと（「閉じる」）');
  });

  /* ---------- ROM-11〜14 ---------- */
  await rec.item('ROM-11', '「閉じる」ボタン・Esc キー・外側のタップで閉じる（⚙）', async (it) => {
    const { page } = await roster('rom11', { kind: 'pc' });
    it.watch(page);
    await openGear(page, '山口');
    const close = (await modalState(page)).closeRect;
    it.check(close.height >= 44 && close.width >= 44, `「閉じる」ボタンは押しやすい大きさ（${Math.round(close.width)}x${Math.round(close.height)}px）`);
    await toggleSwitch(page, '男子ペア');
    await closeModalByButton(page);
    it.check(!(await isModalOpen(page)), '手順1: 「閉じる」ボタンで閉じる');
    await openGear(page, '山口');
    await closeModalByEsc(page);
    it.check(!(await isModalOpen(page)), '手順2: Esc キーで閉じる');
    await openGear(page, '山口');
    await closeModalByBackdrop(page);
    it.check(!(await isModalOpen(page)), '手順3: 外側の暗い部分のクリックで閉じる');
    await openGear(page, '山口');
    const switches = await modalSwitches(page);
    it.check(switches[0].text === '男子ペア: × 禁止' && switches[0].after === '✕ 禁止', `手順4: 「男子ペア: × 禁止」（右端「✕ 禁止」）のまま残っている（実際: ${switches[0].text}/${switches[0].after}）`);
    await it.shot(page, '3つの方法で閉じたあとに開き直した⚙');
    await toggleSwitch(page, '男子ペア');
    await waitSaved(page);
    await closeModalByButton(page);
  });

  await rec.item('ROM-12', '開いている間は背景が操作できず、フォーカスはモーダルの中に留まり、閉じると元の⚙に戻る', async (it) => {
    const { page } = await roster('rom12', { kind: 'pc' });
    it.watch(page);
    await openByKeyboard(page, gearButton(page, '山口'));
    let focus = await activeInfo(page);
    it.check(focus.insideModal && focus.id.startsWith('practice-pairkind-') && focus.id.endsWith('-MM') && focus.text.startsWith('男子ペア'), `手順1: フォーカスがモーダルの中の最初のスイッチ（男子ペア）に入る（実際: ${focus.id} ${focus.text}）`);
    const forward = await tabThrough(page, 40, false);
    const backward = await tabThrough(page, 12, true);
    // モーダルの最後・最初で Tab を押すと、ブラウザの画面枠（アドレスバー等）へ出て document.activeElement が body になる。
    // これは <dialog>.showModal() の標準の動作で、背景のページの要素にフォーカスが入ったわけではないので「外」に数えない。
    const allTabbed = [...forward, ...backward];
    const onBackground = allTabbed.filter((f) => f.tag !== 'body' && !f.insideModal);
    const onBrowserFrame = allTabbed.filter((f) => f.tag === 'body');
    it.observe(`手順2の補足: フォーカスが body（ブラウザの画面枠）になった回数 ${onBrowserFrame.length}。背景のページの要素に入った回数 ${onBackground.length}`);
    it.check(onBackground.length === 0, `手順2: Tab・Shift+Tab を計52回押しても、フォーカスが背景のページの要素に入らない（背景の要素に入った回数 ${onBackground.length}、画面枠〔body〕になった回数 ${onBrowserFrame.length}）`);
    it.check(forward.some((f) => f.id === 'practice-modal-close'), 'Tab で「閉じる」にも届く（モーダルの中を循環する）');
    // 手順3: 背景（他の人の参加トグルのあたり）のクリックは、モーダルを閉じるだけでトグルを変えない
    const target = toggleOf(page, '田中');
    const hit = await target.evaluate((el) => {
      const r = el.getBoundingClientRect();
      const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return { x: r.left + r.width / 2, y: r.top + r.height / 2, isToggle: top === el || el.contains(top), hitTag: top?.tagName.toLowerCase() ?? null, hitId: top?.id ?? '' };
    });
    it.check(!hit.isToggle, `背景の「田中の参加」トグルの位置を押しても、トグルには当たらない（当たる要素: ${hit.hitTag}#${hit.hitId}）`);
    const toggleBefore = await isParticipating(page, '田中');
    await page.mouse.click(hit.x, hit.y);
    await sleep(600);
    const toggleAfter = await isParticipating(page, '田中');
    it.check(toggleBefore === toggleAfter, `手順3: クリックしてもトグルの状態は変わらない（${toggleBefore} → ${toggleAfter}）。モーダルは ${(await isModalOpen(page)) ? '開いたまま' : '閉じた'}`);
    if (!(await isModalOpen(page))) {
      await openByKeyboard(page, gearButton(page, '山口'));
    }
    await page.focus('#practice-modal-close');
    await page.keyboard.press('Enter');
    await sleep(600);
    focus = await activeInfo(page);
    it.check(!(await isModalOpen(page)) && focus.ariaLabel === '山口の対戦設定', `手順4: 「閉じる」をキーボードで押すと、フォーカスが開いた「山口の対戦設定」の⚙に戻る（実際: ${focus.ariaLabel}）`);
    await openByKeyboard(page, editButton(page, '山口'));
    focus = await activeInfo(page);
    it.check(focus.id === 'practice-edit-name', `手順5: ✐を開くと名前の入力欄にフォーカスが入る（実際: ${focus.id}）`);
    await page.keyboard.press('Escape');
    await sleep(600);
    focus = await activeInfo(page);
    it.check(!(await isModalOpen(page)) && focus.ariaLabel === '山口を修正', `Esc で閉じると、フォーカスが「山口を修正」の✐に戻る（実際: ${focus.ariaLabel}）`);
    await it.shot(page, '閉じたあとのフォーカス');
  });

  await rec.item('ROM-13', '幅 320px でもモーダルが画面に収まり、長いときは中だけスクロールする', async (it) => {
    const { page } = await roster('rom13', { kind: 'pc', members: [['山口', '男', true]] });
    it.watch(page);
    await importCsv(page, CSV_22);
    it.check((await rosterCounts(page)).total === 23, `準備: 名簿が23人（実際: ${(await rosterCounts(page)).total}人）`);
    await page.setViewportSize({ width: 320, height: 568 });
    await sleep(400);
    await openGear(page, '山口');
    const state = await modalState(page);
    const r = state.rect;
    it.check(r.left >= 0 && r.right <= 320.5 && r.top >= 0 && r.bottom <= 568.5, `手順2: モーダルの左右・上下が画面（320x568）の内側に収まる（左${Math.round(r.left)} 右${Math.round(r.right)} 上${Math.round(r.top)} 下${Math.round(r.bottom)}）`);
    it.check(state.bodyScroll.scrollHeight > state.bodyScroll.clientHeight && state.bodyScroll.overflowY === 'auto', `中身が長く、本文だけがスクロールできる（中身 ${state.bodyScroll.scrollHeight}px に対し表示 ${state.bodyScroll.clientHeight}px、overflow-y=${state.bodyScroll.overflowY}）`);
    await it.shot(page, '幅320pxの⚙のモーダル（先頭）');
    const closeBefore = state.closeRect;
    const pageBefore = state.pageScrollY;
    const box = await page.locator('#practice-modal .practice-modal-body').boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.wheel(0, 400);
    await sleep(500);
    const scrolled = await modalState(page);
    it.check(scrolled.bodyScroll.scrollTop > 0 && scrolled.pageScrollY === pageBefore, `手順3: モーダルの本文が上下にスクロールし（${Math.round(scrolled.bodyScroll.scrollTop)}px）、背後の名簿はスクロールしない（文書のスクロール ${pageBefore} → ${scrolled.pageScrollY}）`);
    it.check(Math.abs(scrolled.closeRect.top - closeBefore.top) <= 1 && scrolled.closeRect.bottom <= 568.5, `「閉じる」ボタンはモーダルの下端に出たまま（上端 ${Math.round(closeBefore.top)} → ${Math.round(scrolled.closeRect.top)}）`);
    await it.shot(page, '本文をスクロールしたあと（「閉じる」は下端に残る）');
    await page.mouse.wheel(300, 0);
    await sleep(300);
    const sideways = await modalState(page);
    it.check(sideways.bodyScroll.scrollWidth <= sideways.bodyScroll.clientWidth + 1 && sideways.pageScrollWidth <= 321, `手順4: 左右にはスクロールしない（本文 ${sideways.bodyScroll.scrollWidth}/${sideways.bodyScroll.clientWidth}px、文書 ${sideways.pageScrollWidth}px）`);
    await closeModalByButton(page);
  });

  await rec.item('ROM-14', 'モーダルは白背景で、文字と操作部品が読みやすい', async (it) => {
    const { page } = await roster('rom14', { kind: 'phone' });
    it.watch(page);
    const contrastOf = (text, bg) => contrastRatio(text, bg);
    await openGear(page, '山口');
    const dialog = await modalState(page);
    it.check(luminance(dialog.background) > 0.9 && contrastOf(dialog.color, dialog.background) >= 4.5, `⚙: 背景が白（${dialog.background}）で、文字色（${dialog.color}）とのコントラスト比 ${contrastOf(dialog.color, dialog.background).toFixed(1)}（4.5以上）`);
    const title = await styleOf(page, '#practice-modal h2');
    it.check(contrastOf(title.color, dialog.background) >= 4.5, `⚙: 見出しの文字（${title.color}）が読める（${contrastOf(title.color, dialog.background).toFixed(1)}）`);
    const sw = await styleOf(page, '#practice-modal button.practice-switch');
    it.check(contrastOf(sw.color, sw.backgroundColor) >= 4.5 && contrastOf(sw.borderColor, dialog.background) >= 3, `⚙: スイッチの文字（コントラスト ${contrastOf(sw.color, sw.backgroundColor).toFixed(1)}）と枠（${contrastOf(sw.borderColor, dialog.background).toFixed(1)}）が見分けられる`);
    const name = await styleOf(page, '#practice-modal button.name-button');
    it.check(contrastOf(name.color, name.backgroundColor) >= 4.5 && contrastOf(name.borderColor, dialog.background) >= 3, `⚙: 名前のボタンの文字（${contrastOf(name.color, name.backgroundColor).toFixed(1)}）と枠（${contrastOf(name.borderColor, dialog.background).toFixed(1)}）が見分けられる`);
    await pressSectionName(page, 'この人とは必ずペアにする', '田中');
    const selected = await styleOf(page, '#practice-modal button[data-action=practice-fixed-partner][aria-pressed=true]');
    it.check(contrastOf(selected.color, selected.backgroundColor) >= 4.5, `⚙: 選択状態の名前ボタン（✓）の文字と背景のコントラスト比 ${contrastOf(selected.color, selected.backgroundColor).toFixed(1)}（4.5以上）`);
    const closeButton = await styleOf(page, '#practice-modal-close');
    it.check(contrastOf(closeButton.color, closeButton.backgroundColor) >= 4.5 && contrastOf(closeButton.borderColor, dialog.background) >= 3, `⚙: 「閉じる」の文字（${contrastOf(closeButton.color, closeButton.backgroundColor).toFixed(1)}）と枠（${contrastOf(closeButton.borderColor, dialog.background).toFixed(1)}）が見分けられる`);
    await it.shot(page, '⚙のモーダル（白背景）');
    await clickFixedClear(page);
    await waitSaved(page);
    await closeModalByButton(page);
    await openEdit(page, '山口');
    const edit = await modalState(page);
    it.check(luminance(edit.background) > 0.9 && contrastOf(edit.color, edit.background) >= 4.5, `✐: 背景が白（${edit.background}）で、文字色とのコントラスト比 ${contrastOf(edit.color, edit.background).toFixed(1)}`);
    const input = await styleOf(page, '#practice-edit-name');
    it.check(contrastOf(input.color, input.backgroundColor) >= 4.5 && contrastOf(input.borderColor, edit.background) >= 3, `✐: 入力欄の文字（${contrastOf(input.color, input.backgroundColor).toFixed(1)}）と枠（${contrastOf(input.borderColor, edit.background).toFixed(1)}）が見分けられる`);
    const save = await styleOf(page, '#practice-edit-save');
    it.check(contrastOf(save.color, save.backgroundColor) >= 4.5, `✐: 「保存」の文字と背景のコントラスト比 ${contrastOf(save.color, save.backgroundColor).toFixed(1)}`);
    const chip = await styleOf(page, '#practice-modal .gender-buttons button[aria-pressed=false]');
    it.check(contrastOf(chip.color, chip.backgroundColor) >= 4.5 && contrastOf(chip.borderColor, edit.background) >= 3, `✐: 性別ボタンの文字と枠が見分けられる（${contrastOf(chip.color, chip.backgroundColor).toFixed(1)} / ${contrastOf(chip.borderColor, edit.background).toFixed(1)}）`);
    await it.shot(page, '✐のモーダル（白背景）');
    await closeModalByButton(page);
    it.scope('屋外の明るさでの見え方は実機スマホが必要。ここでは計算後の色からコントラスト比（通常文字 4.5:1 以上、枠 3:1 以上）を測って確認した');
  });

  /* ---------- ROM-A1〜A3（CLI 実行） ---------- */
  await rec.item('ROM-A1', '【自動検査】追加フォームの余白・矩形・高さ（npm run test:browser の admin-layout）', async (it) => {
    await expectCliPass(it, 'npm run test:browser（admin-layout）', 'npm', vitestBrowser('admin-layout'), { timeoutMs: 600000 });
  });
  await rec.item('ROM-A2', '【自動検査】モーダルの構造・フォーカス・寸法・コントラスト（npm run test:browser の絞り込み実行）', async (it) => {
    await expectCliPass(it, 'npm run test:browser（render-practice-modal・render-admin-app・handlers・handler-practice-modal・all-screens-theme）', 'npm', vitestBrowser('render-practice-modal', 'render-admin-app', 'handlers', 'handler-practice-modal', 'all-screens-theme'), { timeoutMs: 900000 });
  });
  await rec.item('ROM-A3', '【自動検査】設定の項目・入力規則・保存の仕方が従来と同じ（npm test と npm run test:browser の絞り込み実行）', async (it) => {
    await expectCliPass(it, 'npm test（単体試験の全体）', 'npm', vitestUnit(), { timeoutMs: 900000 });
    await expectCliPass(it, 'npm run test:browser（render-practice-roster・render-practice-member-setting・handler-practice-roster・handler-practice-settings）', 'npm', vitestBrowser('render-practice-roster', 'render-practice-member-setting', 'handler-practice-roster', 'handler-practice-settings'), { timeoutMs: 900000 });
  });
} finally {
  rec.finish();
  for (const ctx of contexts) {
    await ctx.close().catch(() => undefined);
  }
  await browser.close();
}
