import { afterEach, describe, expect, it } from 'vitest';
import type { ValidationIssue } from '@/domain/common/validation-issue';
import { renderSettings, type SettingsProps } from '@/presentation/admin/render-settings';
import { settingsValuesOf } from '@/presentation/admin/settings-form';
import { buildEvent, sampleRoster } from '../../support/domain-builders';
import { cleanupAdminDom, mountAdminRoot, noHorizontalOverflow, pick, sizeOf } from '../../support/admin-browser-dom';

afterEach(() => {
  cleanupAdminDom();
});

const saved = buildEvent({ roster: sampleRoster() });

function draw(overrides: Partial<SettingsProps> & { width?: number } = {}): HTMLElement {
  const root = mountAdminRoot(overrides.width);
  root.append(
    renderSettings({
      draft: overrides.draft ?? settingsValuesOf(saved),
      issues: overrides.issues ?? {},
      preview: overrides.preview ?? { times: ['19:25', '19:33', '19:41'] },
      remoteChanged: overrides.remoteChanged ?? false,
      rosterWarning: overrides.rosterWarning ?? null,
      busy: overrides.busy ?? false,
      statusText: overrides.statusText ?? '',
    }),
  );
  return root;
}

const input = (root: HTMLElement, field: string): HTMLInputElement | HTMLTextAreaElement =>
  pick<HTMLInputElement | HTMLTextAreaElement>(root, `[data-input="${field}"]`);
const issue = (field: string, code: ValidationIssue['code'], params?: ValidationIssue['params']): ValidationIssue =>
  params === undefined ? { field, code } : { field, code, params };

describe('renderSettings: 入力欄', () => {
  it('renderSettings_initial_showsSavedValuesInEachField', () => {
    const root = draw();
    expect(input(root, 'eventName').value).toBe('交流戦');
    expect(input(root, 'team1Name').value).toBe('赤');
    expect(input(root, 'team2Name').value).toBe('白');
    expect(input(root, 'startTime').value).toBe('19:25');
    expect(input(root, 'matchMinutes').value).toBe('8');
    expect(input(root, 'courtCount').value).toBe('6');
  });

  it('renderSettings_fields_haveExpectedTypesAndRanges', () => {
    const root = draw();
    expect(input(root, 'startTime').getAttribute('type')).toBe('time');
    const minutes = input(root, 'matchMinutes');
    expect([minutes.getAttribute('type'), minutes.getAttribute('min'), minutes.getAttribute('max')]).toEqual(['number', '1', '60']);
    const courts = input(root, 'courtCount');
    expect([courts.getAttribute('type'), courts.getAttribute('min'), courts.getAttribute('max')]).toEqual(['number', '1', '6']);
  });

  it('renderSettings_textFields_doNotLimitLengthSoDomainMessageIsReachable', () => {
    const root = draw();
    for (const field of ['eventName', 'team1Name', 'team2Name']) {
      expect(input(root, field).hasAttribute('maxlength')).toBe(false);
    }
  });

  it('renderSettings_everyField_hasAssociatedLabel', () => {
    const root = draw();
    for (const field of ['eventName', 'team1Name', 'team2Name', 'startTime', 'matchMinutes', 'courtCount', 'team1Roster', 'team2Roster']) {
      const control = input(root, field);
      expect(control.labels?.length).toBe(1);
    }
  });

  it('renderSettings_noFieldForMatchesPerRound_becauseItIsFixed', () => {
    expect(draw().textContent).not.toContain('1ラウンドの試合数');
  });
});

describe('renderSettings: 名簿・プレビュー', () => {
  it('renderSettings_roster_showsOneNamePerLineAndNote', () => {
    const root = draw();
    expect(input(root, 'team1Roster').value).toBe('山田\n佐藤\n鈴木\n高橋');
    expect(root.textContent).toContain('表示名（ニックネーム可）の使用をおすすめします');
  });

  it('renderSettings_preview_listsRoundTimes', () => {
    expect(pick(draw(), '.schedule-preview').textContent).toBe('時刻プレビュー: R1 19:25 / R2 19:33 / R3 19:41');
  });

  it('renderSettings_invalidPreview_showsGuidanceInsteadOfTimes', () => {
    const root = draw({ preview: { issues: [issue('startTime', 'INVALID_FORMAT')] } });
    expect(pick(root, '.schedule-preview').textContent).toContain('正しく入力すると表示されます');
  });
});

describe('renderSettings: エラー・通知', () => {
  it('renderSettings_fieldIssue_showsMessageBelowFieldAndMarksInvalid', () => {
    const root = draw({ issues: { matchMinutes: [issue('matchMinutes', 'OUT_OF_RANGE', { min: 1, max: 60 })] } });
    const field = input(root, 'matchMinutes');
    expect(field.getAttribute('aria-invalid')).toBe('true');
    expect(pick(root, '#err-matchMinutes').textContent).toBe('1〜60分で入力してください');
    expect(pick(root, '#err-matchMinutes').getAttribute('role')).toBe('alert');
    expect(field.getAttribute('aria-describedby')).toBe('err-matchMinutes');
    expect(getComputedStyle(pick(root, '#err-matchMinutes')).color).toBe('rgb(255, 122, 122)');
  });

  it('renderSettings_rosterIssue_showsLineNumberedMessageBelowTextarea', () => {
    const root = draw({ issues: { team1: [issue('team1', 'DUPLICATE', { line: 3 })] } });
    expect(pick(root, '#err-team1').textContent).toBe('3行目: 同じ名前が重複しています');
    expect(input(root, 'team1Roster').getAttribute('aria-invalid')).toBe('true');
  });

  it('renderSettings_noIssue_hasNoInvalidMarks', () => {
    const root = draw();
    expect(root.querySelectorAll('[aria-invalid="true"]')).toHaveLength(0);
  });

  it('renderSettings_anyIssue_disablesSave', () => {
    const root = draw({ issues: { eventName: [issue('eventName', 'REQUIRED')] } });
    expect(pick<HTMLButtonElement>(root, 'button[type="submit"]').disabled).toBe(true);
  });

  it('renderSettings_busy_disablesSaveAndShowsSavingLabel', () => {
    const button = pick<HTMLButtonElement>(draw({ busy: true }), 'button[type="submit"]');
    expect(button.disabled).toBe(true);
    expect(button.textContent).toBe('保存中…');
  });

  it('renderSettings_noIssueAndIdle_enablesSave', () => {
    const button = pick<HTMLButtonElement>(draw(), 'button[type="submit"]');
    expect(button.disabled).toBe(false);
    expect(button.textContent).toBe('保存');
  });

  it('renderSettings_remoteChanged_showsOverwriteWarningBanner', () => {
    const root = draw({ remoteChanged: true });
    expect(pick(root, '.banner').textContent).toBe('他の運営者が設定を変更しました。保存すると上書きされます');
  });

  it('renderSettings_notRemoteChanged_hasNoBanner', () => {
    expect(draw().querySelector('.banner')).toBeNull();
  });

  it('renderSettings_rosterWarning_isShownAsBannerAndDoesNotDisableSave', () => {
    const root = draw({ rosterWarning: '試合表に登場する名前が名簿にありません: 山田' });
    expect(pick(root, '.banner').textContent).toContain('山田');
    expect(pick<HTMLButtonElement>(root, 'button[type="submit"]').disabled).toBe(false);
  });

  it('renderSettings_savedStatus_isShownAsStatus', () => {
    const status = pick(draw({ statusText: '保存しました' }), '.sticky-actions [role="status"]');
    expect(status.textContent).toBe('保存しました');
  });

  it('renderSettings_draftValuesWithHtml_areNotInterpreted', () => {
    const root = draw({ draft: { ...settingsValuesOf(saved), eventName: '"><img src=x onerror="window.__pwned=1">', team1Roster: '<script>1</script>' } });
    expect(root.querySelector('img')).toBeNull();
    expect(root.querySelector('script')).toBeNull();
    expect(input(root, 'eventName').value).toContain('<img');
  });
});

describe('renderSettings: レイアウト', () => {
  it('renderSettings_at360px_hasNoHorizontalOverflow', () => {
    expect(noHorizontalOverflow(draw())).toBe(true);
  });

  it('renderSettings_at320px_hasNoHorizontalOverflow', () => {
    expect(noHorizontalOverflow(draw({ width: 320 }))).toBe(true);
  });

  it('renderSettings_controls_haveAtLeast48pxHeight', () => {
    const root = draw();
    for (const control of root.querySelectorAll('input, textarea, button')) {
      expect(sizeOf(control).height).toBeGreaterThanOrEqual(48);
    }
  });
});
