import { afterEach, describe, expect, it } from 'vitest';
import type { PracticeRecordWorkspaceModel } from '@/application/admin/practice/practice-record-workspace-model';
import { renderPractice } from '@/presentation/admin/render-practice';
import { createPracticeHandlerKit } from '../../support/practice-handler-kit';
import { PRACTICE_TEST_TODAY } from '../../support/practice-services-kit';

const PUBLIC_URL = 'https://example.test/view/';

function draw(model: PracticeRecordWorkspaceModel, view: 'share' | 'play'): HTMLElement {
  const kit = createPracticeHandlerKit('test/render-practice-share');
  kit.ui.practice.view = view;
  const root = renderPractice({ model, ui: kit.ui.practice, today: PRACTICE_TEST_TODAY, publicUrl: PUBLIC_URL });
  document.body.replaceChildren(root);
  return root;
}

async function readyModel(): Promise<PracticeRecordWorkspaceModel> {
  const kit = createPracticeHandlerKit('test/render-practice-share-model');
  await kit.practice.workspace.start();
  return kit.practice.workspace.model();
}

afterEach(() => document.body.replaceChildren());

describe('renderPractice (share)', () => {
  it.each(['Idle', 'Loading', 'Failed', 'Ready'] as const)('renderPractice_shareView_loadStatus%s_showsQrUrlAndButtons', async (status) => {
    const model = { ...(await readyModel()), loadStatus: status };
    const root = draw(model, 'share');
    expect(root.getAttribute('aria-busy')).toBeNull();
    expect(root.querySelector('.practice-skeleton')).toBeNull();
    expect(root.querySelector('#qr-canvas')).not.toBeNull();
    expect((root.querySelector('#public-url') as HTMLInputElement).value).toBe(PUBLIC_URL);
    expect(root.querySelector('[data-action="copy-url"]')).not.toBeNull();
    expect(root.querySelector('[data-action="save-qr"]')).not.toBeNull();
    expect(root.textContent).toContain('前日確認');
  });

  it('renderPractice_shareView_panelIsTabpanelLabelledByShareTab', async () => {
    const root = draw(await readyModel(), 'share');
    const panel = root.querySelector('#practice-panel');
    expect(panel?.getAttribute('role')).toBe('tabpanel');
    expect(panel?.getAttribute('aria-labelledby')).toBe('practice-tab-share');
    expect(root.querySelector('main')).toBeNull();
  });

  it('renderPractice_shareViewWhileLoading_stillShowsSaveStatus', async () => {
    const model = { ...(await readyModel()), loadStatus: 'Failed' as const, syncState: { kind: 'Pending' as const, count: 2 } };
    const root = draw(model, 'share');
    expect(root.querySelector('#practice-save-status')).not.toBeNull();
    expect(root.querySelector('#qr-canvas')).not.toBeNull();
  });

  it.each(['Idle', 'Loading'] as const)('renderPractice_nonShareView_loadStatus%s_stillShowsSkeleton', async (status) => {
    const model = { ...(await readyModel()), loadStatus: status };
    const root = draw(model, 'play');
    expect(root.getAttribute('aria-busy')).toBe('true');
    expect(root.querySelector('.practice-skeleton')).not.toBeNull();
    expect(root.querySelector('#qr-canvas')).toBeNull();
  });

  it('renderPractice_shareView_doesNotChangeRecord', async () => {
    const model = await readyModel();
    const before = JSON.stringify(model.record.roster.members.map((m) => m.name.value));
    draw(model, 'share');
    expect(JSON.stringify(model.record.roster.members.map((m) => m.name.value))).toBe(before);
  });
});
