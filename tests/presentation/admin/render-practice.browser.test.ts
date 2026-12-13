import { afterEach, describe, expect, it } from 'vitest';
import { PRACTICE_VIEWS } from '@/presentation/admin/practice-ui-state';
import { renderPractice } from '@/presentation/admin/render-practice';
import { createPracticeHandlerKit } from '../../support/practice-handler-kit';
import { PRACTICE_TEST_TODAY } from '../../support/practice-services-kit';

type Kit = ReturnType<typeof createPracticeHandlerKit>;

async function loadedKit(): Promise<Kit> {
  const kit = createPracticeHandlerKit('test/render-practice');
  await kit.practice.workspace.start();
  return kit;
}

function draw(kit: Kit): HTMLElement {
  const root = renderPractice({ model: kit.practice.workspace.model(), ui: kit.ui.practice, today: PRACTICE_TEST_TODAY, publicUrl: 'https://example.test/view/' });
  document.body.replaceChildren(root);
  return root;
}

afterEach(() => document.body.replaceChildren());

describe('renderPractice', () => {
  it('renderPractice_everyView_hasNoViewSwitcherButtons_AC023', async () => {
    const kit = await loadedKit();
    for (const view of PRACTICE_VIEWS) {
      kit.ui.practice.view = view;
      const root = draw(kit);
      expect(root.querySelector('.practice-tabs')).toBeNull();
      expect(root.querySelector('[data-action="practice-view"]')).toBeNull();
      expect(root.querySelector('[role="tablist"]')).toBeNull();
      expect(root.querySelector('[role="tab"]')).toBeNull();
    }
  });

  it('renderPractice_standingsView_hasNoClearButtonNorDialog_AC066', async () => {
    const kit = await loadedKit();
    kit.ui.practice.view = 'standings';
    const root = draw(kit);
    expect(root.querySelector('.practice-standings-panel')).not.toBeNull();
    expect(root.querySelector('#practice-clear-open')).toBeNull();
    expect(root.querySelector('[data-action^="practice-clear"]')).toBeNull();
    expect(root.textContent).not.toContain('すべて消す');
  });

  it('renderPractice_playView_hasNoResultOrScoreControls_AC023', async () => {
    const kit = await loadedKit();
    kit.ui.practice.view = 'play';
    const root = draw(kit);
    expect(root.querySelector('.drum-roll')).toBeNull();
    expect(root.querySelector('[data-action="practice-redo"]')).toBeNull();
    expect(root.querySelector('[data-action="practice-swap-start"]')).toBeNull();
  });

  it('renderPractice_rosterView_hasNoRowExpansionPanel_AC007', async () => {
    const kit = await loadedKit();
    kit.ui.practice.view = 'roster';
    kit.ui.practice.settingsMemberId = 'whatever';
    const root = draw(kit);
    expect(root.querySelector('.practice-member-setting')).toBeNull();
  });

  it('renderPractice_savedState_hasNoSaveStatusElementAndPanelIsLast_AC064', async () => {
    const kit = await loadedKit();
    kit.ui.practice.view = 'play';
    const root = draw(kit);
    expect(kit.practice.workspace.model().syncState.kind).toBe('Saved');
    expect(root.querySelector('#practice-save-status')).toBeNull();
    expect(root.querySelector('.save-status')).toBeNull();
    expect(root.children).toHaveLength(1);
    expect(root.firstElementChild?.id).toBe('practice-panel');
  });

  it('renderPractice_pendingState_showsSaveStatusAfterPanel', async () => {
    const kit = await loadedKit();
    kit.setSyncState({ kind: 'Pending', count: 2 });
    const root = draw(kit);
    expect(root.children).toHaveLength(2);
    expect(root.firstElementChild?.id).toBe('practice-panel');
    expect(root.lastElementChild?.id).toBe('practice-save-status');
    expect(root.lastElementChild?.getAttribute('role')).toBe('status');
  });

  it('renderPractice_everyView_panelHasIdRoleAndAriaLabelledby', async () => {
    const kit = await loadedKit();
    for (const view of PRACTICE_VIEWS) {
      kit.ui.practice.view = view;
      const panel = draw(kit).querySelector('#practice-panel');
      expect(panel?.getAttribute('role')).toBe('tabpanel');
      expect(panel?.getAttribute('aria-labelledby')).toBe(`practice-tab-${view}`);
    }
  });

  it('renderPractice_viewBodies_matchSelectedView', async () => {
    const kit = await loadedKit();
    kit.ui.practice.view = 'settings';
    const settings = draw(kit);
    expect(settings.querySelector('.practice-settings')).not.toBeNull();
    expect(settings.querySelectorAll('[data-action="practice-matchup"]')).toHaveLength(6);
    kit.ui.practice.view = 'roster';
    expect(draw(kit).querySelector('#practice-member-name')).not.toBeNull();
  });

  it('renderPractice_notLoaded_showsSkeletonBusyAndNoPanel', () => {
    const kit = createPracticeHandlerKit('test/render-practice-idle');
    const root = draw(kit);
    expect(['Idle', 'Loading']).toContain(kit.practice.workspace.model().loadStatus);
    expect(root.getAttribute('aria-busy')).toBe('true');
    expect(root.querySelector('.practice-skeleton')?.getAttribute('role')).toBe('status');
    expect(root.querySelector('#practice-panel')).toBeNull();
    expect(root.querySelector('.practice-tabs')).toBeNull();
  });
});
