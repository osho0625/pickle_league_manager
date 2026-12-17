import { afterEach, describe, expect, it } from 'vitest';
import { PracticeViewerService } from '@/application/viewer/practice/practice-viewer-service';
import { PlayerName } from '@/domain/names/player-name';
import { renderPracticeToday } from '@/presentation/viewer/render-practice-today';
import { cleanupDom, hasNoHorizontalOverflow, mountRoot, must } from '../../support/browser-dom';
import { samplePracticeView } from '../../support/practice-view-fixture';

afterEach(cleanupDom);

const service = new PracticeViewerService();

function draw(selected: string | null, view = samplePracticeView(), width = 360): HTMLElement {
  let player: PlayerName | null = null;
  if (selected !== null) {
    const parsed = PlayerName.parse(selected);
    player = parsed.ok ? parsed.value : null;
  }
  const root = mountRoot(width);
  root.append(renderPracticeToday(service.build(view, player)));
  return root;
}

describe('renderPracticeToday', () => {
  it('renderPracticeToday_withRound_showsRoundTitleCourtTableAndRest', () => {
    const root = draw(null);
    expect(must(root, '.practice-round-title').textContent).toBe('ラウンド 2');
    expect(root.querySelectorAll('tbody tr')).toHaveLength(2);
    expect(must(root, '.practice-rest').textContent).toBe('休み: 一郎');
  });
  it('renderPracticeToday_courtTable_hasThreeColumnsWithoutResult', () => {
    const root = draw(null);
    const heads = [...root.querySelectorAll('thead th')].map((th) => th.textContent);
    expect(heads).toEqual(['コート', 'ペア1', 'ペア2']);
    for (const row of root.querySelectorAll('tbody tr')) {
      expect(row.children).toHaveLength(3);
    }
  });
  it('renderPracticeToday_withResults_showsNoScoreNorDash', () => {
    const root = draw('太郎');
    expect(root.querySelector('.practice-score')).toBeNull();
    const text = root.textContent ?? '';
    expect(text).not.toContain('11 − 9');
    expect(text).not.toContain('—');
    expect(text).not.toContain('結果');
  });
  it('renderPracticeToday_withNoRound_showsNotStartedMessage', () => {
    const root = draw(null, samplePracticeView({ currentRound: null, todayRounds: [] }));
    expect(must(root, '[role="status"]').textContent).toBe('今日の試合はまだ始まっていません');
    expect(root.querySelector('table')).toBeNull();
  });
  it('renderPracticeToday_withSelectedPlayerInPairA_showsCourtPairAndOpponentsInThreeBlocks', () => {
    const card = must(draw('太郎'), '.practice-self');
    const lines = [...card.querySelectorAll('p.match-line')];
    expect(lines.map((line) => line.textContent)).toEqual(['1コート', 'ペア：次郎', '相手：三郎・四郎']);
    expect(card.querySelectorAll('p')).toHaveLength(3);
    expect(card.textContent).not.toContain('結果');
    expect(card.textContent).not.toContain('パートナー');
    expect(new Set(lines.map((line) => line.getBoundingClientRect().top)).size).toBe(3);
    for (const line of lines) {
      expect(getComputedStyle(line).display).toBe('block');
      expect(parseFloat(getComputedStyle(line).fontSize)).toBeGreaterThanOrEqual(16);
    }
  });
  it('renderPracticeToday_withSelectedPlayerInPairB_showsCourtPairAndOpponentsWithoutResult', () => {
    const card = must(draw('三郎'), '.practice-self');
    expect([...card.querySelectorAll('p.match-line')].map((line) => line.textContent)).toEqual(['1コート', 'ペア：四郎', '相手：太郎・次郎']);
    expect(card.textContent).not.toContain('結果');
    expect(card.querySelectorAll('p')).toHaveLength(3);
  });
  it('renderPracticeToday_courtListTable_keepsCourtLabelFormat', () => {
    const root = draw('太郎');
    expect([...root.querySelectorAll('tbody th.practice-court')].map((th) => th.textContent)).toEqual(['コート1', 'コート2']);
  });
  it('renderPracticeToday_withSelectedPlayerOnRest_showsRest', () => {
    const card = must(draw('一郎'), '.practice-self');
    expect(card.textContent).toBe('休み');
    expect(card.querySelector('.match-line')).toBeNull();
  });
  it('renderPracticeToday_withNotParticipatingPlayer_showsNotParticipating', () => {
    expect(must(draw('花子'), '.practice-self').textContent).toBe('今日は不参加です');
  });
  it('renderPracticeToday_withSelectedPlayer_highlightsOwnNameInTable', () => {
    expect(must(draw('太郎'), 'table [data-self="true"]').textContent).toBe('太郎');
  });
  it('renderPracticeToday_withHtmlLikeName_isTextOnly', () => {
    const view = samplePracticeView();
    const round = { ...view.currentRound!, restNames: ['<b>x</b>'] };
    const root = draw(null, { ...view, currentRound: round });
    expect(root.querySelector('b')).toBeNull();
  });
  it('renderPracticeToday_at320px_hasNoHorizontalOverflow', () => {
    expect(hasNoHorizontalOverflow(draw('太郎', samplePracticeView(), 320))).toBe(true);
  });
  it('renderPracticeToday_withLongNamesAt320px_wrapsWithoutHorizontalOverflow', () => {
    const longName = '山田花子山田花子山田花子山田花子山田花子山田花子';
    const view = samplePracticeView();
    const round = { ...view.currentRound!, matches: [{ ...view.currentRound!.matches[0]!, names: ['太郎', longName, '三郎', `${longName}2`] as const }, ...view.currentRound!.matches.slice(1)] };
    expect(hasNoHorizontalOverflow(draw('太郎', { ...view, currentRound: round }, 320))).toBe(true);
  });
});