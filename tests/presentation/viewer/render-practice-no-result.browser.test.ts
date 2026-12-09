import { afterEach, describe, expect, it } from 'vitest';
import { PracticeViewerService } from '@/application/viewer/practice/practice-viewer-service';
import { PlayerName } from '@/domain/names/player-name';
import { renderPracticeMain, renderTotal, viewToggle } from '@/presentation/viewer/render-practice';
import { cleanupDom, mountRoot, must } from '../../support/browser-dom';
import { samplePracticeView } from '../../support/practice-view-fixture';

afterEach(cleanupDom);

const service = new PracticeViewerService();

function model(selected: string | null) {
  let player: PlayerName | null = null;
  if (selected !== null) {
    const parsed = PlayerName.parse(selected);
    player = parsed.ok ? parsed.value : null;
  }
  return service.build(samplePracticeView(), player);
}

function draw(selected: string | null): HTMLElement {
  const root = mountRoot(360);
  root.append(renderPracticeMain(model(selected)));
  return root;
}

describe('renderPracticeMain（結果・通算成績を描かない。AC-063）', () => {
  it('renderPracticeMain_hasNoViewToggleNorTotalTable', () => {
    const root = draw('太郎');
    expect(root.querySelector('.practice-toggles')).toBeNull();
    expect(root.querySelector('#practice-show-today')).toBeNull();
    expect(root.querySelector('#practice-show-total')).toBeNull();
    expect(root.querySelector('.practice-total')).toBeNull();
    expect(root.querySelector('table.practice-standings')).toBeNull();
    expect(root.textContent ?? '').not.toContain('通算成績');
  });

  it('renderPracticeMain_showsPickerButtonAndTodayMatchesOnly', () => {
    const root = draw(null);
    expect(must(root, '#open-picker').textContent).not.toBe('');
    expect(must(root, 'main.viewer-main.practice-main')).toBe(root.querySelector('main'));
    expect([...root.querySelectorAll('thead th')].map((th) => th.textContent)).toEqual(['コート', 'ペア1', 'ペア2']);
    expect(must(root, '.practice-rest').textContent).toBe('休み: 一郎');
  });

  it('renderPracticeMain_withResultsInData_showsNoScoreNorDashNorResultLabel', () => {
    const root = draw('太郎');
    const text = root.textContent ?? '';
    expect(root.querySelector('.practice-score')).toBeNull();
    expect(text).not.toContain('11 − 9');
    expect(text).not.toContain('—');
    expect(text).not.toContain('結果');
  });

  it('viewToggle_calledDirectly_stillRendersTodayAndTotalLinks', () => {
    const root = mountRoot(360);
    root.append(viewToggle('total'));
    expect(must(root, '#practice-show-today').getAttribute('aria-current')).toBe('false');
    expect(must(root, '#practice-show-total').getAttribute('aria-current')).toBe('true');
  });

  it('renderTotal_calledDirectly_stillRendersStandingsAndNote', () => {
    const root = mountRoot(360);
    root.append(renderTotal(model(null)));
    expect(root.querySelector('.practice-total table')).not.toBeNull();
    expect(root.querySelector('.practice-total-note')).not.toBeNull();
  });
});
