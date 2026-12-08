import { afterEach, describe, expect, it } from 'vitest';
import { renderTeamError, type TeamErrorKind } from '@/presentation/viewer/render-team-error';
import { renderUnpublished } from '@/presentation/viewer/render-unpublished';
import { cleanupDom, hasNoHorizontalOverflow, mountRoot, must } from '../../support/browser-dom';

afterEach(cleanupDom);

const CASES: readonly (readonly [TeamErrorKind, string])[] = [
  ['NotSpecified', 'チームが指定されていません'],
  ['NotFound', 'チームが見つかりません'],
  ['Communication', 'チームを確認できませんでした'],
];

describe('renderTeamError', () => {
  it.each(CASES)('renderTeamError_with%s_showsTitleInAlertWithPaddleIcon', (kind, title) => {
    const root = mountRoot();
    root.append(...renderTeamError(kind));
    expect(must(root, '[role="alert"] h2').textContent).toBe(title);
    expect(root.querySelector('button[aria-label="ピックルボール"]')).not.toBeNull();
  });
  it.each(CASES)('renderTeamError_with%s_hasNoTeamListOrSelectionControls', (kind) => {
    const root = mountRoot();
    root.append(...renderTeamError(kind));
    expect(root.querySelector('select, input, a, ul, li')).toBeNull();
    expect(root.textContent).not.toMatch(/get_team|team=|rpc/i);
  });
  it('renderTeamError_withCommunication_hasReloadButtonOnly', () => {
    const root = mountRoot();
    root.append(...renderTeamError('Communication'));
    expect(must<HTMLButtonElement>(root, '#reload').dataset['action']).toBe('reload-page');
    const other = mountRoot();
    other.append(...renderTeamError('NotFound'));
    expect(other.querySelector('#reload')).toBeNull();
  });
  it('renderTeamError_at320px_hasNoHorizontalOverflow', () => {
    const root = mountRoot(320);
    root.append(...renderTeamError('NotFound'));
    expect(hasNoHorizontalOverflow(root)).toBe(true);
  });
});

describe('renderUnpublished', () => {
  it('renderUnpublished_always_showsMessageInStatusRoleWithTeamNameAndPaddle', () => {
    const root = mountRoot();
    root.append(...renderUnpublished('BAYチーム'));
    expect(must(root, '[role="status"] h2').textContent).toBe('まだ公開されていません');
    expect(must(root, '.team-title').textContent).toBe('BAYチーム');
    expect(root.querySelector('button[aria-label="ピックルボール"]')).not.toBeNull();
  });
  it('renderUnpublished_withHtmlLikeTeamName_isTextOnly', () => {
    const root = mountRoot();
    root.append(...renderUnpublished('<img src=x onerror=alert(1)>'));
    expect(root.querySelector('img')).toBeNull();
    expect(must(root, '.team-title').textContent).toBe('<img src=x onerror=alert(1)>');
  });
});