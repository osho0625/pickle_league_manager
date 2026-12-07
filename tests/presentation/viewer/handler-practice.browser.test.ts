import { describe, expect, it } from 'vitest';
import { PracticeViewerService } from '@/application/viewer/practice/practice-viewer-service';
import { createLogger } from '@/shared/logger';
import { handlePracticeAction } from '@/presentation/viewer/handler-practice';
import type { PracticeHandlerContext } from '@/presentation/viewer/handler-practice';
import type { PracticeTabView } from '@/presentation/viewer/render-practice';
import { InMemoryPracticeSessionRepository } from '../../support/in-memory-practice-session-repository';
import { buildSession } from '../../support/practice-builders';

const ID = '11111111-1111-4111-8111-111111111111';

function kit() {
  const repository = new InMemoryPracticeSessionRepository();
  repository.put(buildSession({ id: ID, members: 8, rounds: 1, scored: true }));
  const practice = new PracticeViewerService(repository, createLogger('test/practice-handler', { level: 'ERROR' }), () => new Date(2026, 11, 20));
  const state = { rerenders: 0 };
  const ui: { practiceView: PracticeTabView } = { practiceView: 'list' };
  const ctx: PracticeHandlerContext = { practice, ui, rerender: () => (state.rerenders += 1) };
  return { repository, practice, ui, ctx, state };
}

function button(action: string, data: Record<string, string> = {}): HTMLElement {
  const element = document.createElement('button');
  element.dataset['action'] = action;
  for (const [key, value] of Object.entries(data)) {
    element.dataset[key] = value;
  }
  return element;
}

const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

describe('handlePracticeAction: practice-refresh', () => {
  it('practiceRefresh_callsLoadOnceAndReturnsTrue_AC103', async () => {
    const { ctx, repository, practice } = kit();
    expect(handlePracticeAction(ctx, button('practice-refresh'))).toBe(true);
    await settle();
    expect(repository.callCounts).toEqual({ listSessions: 1, loadSession: 0, loadScoredRecords: 1 });
    expect(practice.model().status).toBe('Loaded');
  });

  it('otherActions_neverCallLoad_AC103', async () => {
    const { ctx, repository } = kit();
    handlePracticeAction(ctx, button('practice-open', { id: ID }));
    handlePracticeAction(ctx, button('practice-back'));
    handlePracticeAction(ctx, button('practice-show', { view: 'total' }));
    await settle();
    expect(repository.callCounts.listSessions).toBe(0);
    expect(repository.callCounts.loadScoredRecords).toBe(0);
  });
});

describe('handlePracticeAction: practice-open', () => {
  it('practiceOpen_withUuid_opensTheSession', async () => {
    const { ctx, practice, repository } = kit();
    expect(handlePracticeAction(ctx, button('practice-open', { id: ID }))).toBe(true);
    await settle();
    expect(repository.callCounts.loadSession).toBe(1);
    expect(practice.model().detail.kind).toBe('Loaded');
  });

  it.each(['', 'abc', 'not-a-uuid', 'AAAAAAAA-AAAA-4AAA-8AAA-AAAAAAAAAAAA', `${ID} `, `${ID}x`, "' OR 1=1 --", '<img src=x>', '../etc/passwd'])('practiceOpen_withTamperedId_%j_isIgnored', async (id) => {
    const { ctx, practice, repository } = kit();
    expect(handlePracticeAction(ctx, button('practice-open', { id }))).toBe(true);
    await settle();
    expect(repository.callCounts.loadSession).toBe(0);
    expect(practice.model().detail).toEqual({ kind: 'None' });
  });

  it('practiceOpen_withoutDataId_isIgnored', async () => {
    const { ctx, repository } = kit();
    expect(handlePracticeAction(ctx, button('practice-open'))).toBe(true);
    await settle();
    expect(repository.callCounts.loadSession).toBe(0);
  });
});

describe('handlePracticeAction: practice-back / practice-show', () => {
  it('practiceBack_afterOpen_closesDetail', async () => {
    const { ctx, practice } = kit();
    handlePracticeAction(ctx, button('practice-open', { id: ID }));
    await settle();
    expect(handlePracticeAction(ctx, button('practice-back'))).toBe(true);
    expect(practice.model().detail).toEqual({ kind: 'None' });
  });

  it.each(['list', 'total'] as const)('practiceShow_with%s_updatesViewAndRerenders', (view) => {
    const { ctx, ui, state } = kit();
    ui.practiceView = view === 'list' ? 'total' : 'list';
    expect(handlePracticeAction(ctx, button('practice-show', { view }))).toBe(true);
    expect(ui.practiceView).toBe(view);
    expect(state.rerenders).toBe(1);
  });

  it.each(['', 'LIST', 'all', 'constructor', '__proto__', 'list '])('practiceShow_withTamperedView_%j_isIgnored', (view) => {
    const { ctx, ui, state } = kit();
    expect(handlePracticeAction(ctx, button('practice-show', { view }))).toBe(true);
    expect(ui.practiceView).toBe('list');
    expect(state.rerenders).toBe(0);
  });

  it('practiceShow_withoutDataView_isIgnored', () => {
    const { ctx, state } = kit();
    expect(handlePracticeAction(ctx, button('practice-show'))).toBe(true);
    expect(state.rerenders).toBe(0);
  });
});

describe('handlePracticeAction: 練習以外', () => {
  it.each(['open-picker', 'retry', 'practice-delete', 'practice-upload', ''])('unrelatedAction_%j_returnsFalseAndDoesNothing', async (action) => {
    const { ctx, repository, state } = kit();
    expect(handlePracticeAction(ctx, button(action))).toBe(false);
    await settle();
    expect(repository.callCounts).toEqual({ listSessions: 0, loadSession: 0, loadScoredRecords: 0 });
    expect(state.rerenders).toBe(0);
  });

  it('elementWithoutAction_returnsFalse', () => {
    expect(handlePracticeAction(kit().ctx, document.createElement('div'))).toBe(false);
  });
});
