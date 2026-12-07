import { describe, expect, it } from 'vitest';
import type { PracticeDialogProps } from '@/presentation/admin/practice-ui-state';
import { renderPracticeDialog } from '@/presentation/admin/render-practice-dialog';
const upload: PracticeDialogProps = { kind: 'PRACTICE-PIN-UPLOAD' };
const del: PracticeDialogProps = { kind: 'PRACTICE-PIN-DELETE', sessionName: '土曜練習', sessionDate: '2026-12-05' };
const overwrite: PracticeDialogProps = { kind: 'PRACTICE-OVERWRITE', sessionName: '土曜練習' };
const render = (props: PracticeDialogProps, error: string | null = null, busy = false): HTMLDialogElement => renderPracticeDialog({ props, error, busy });
describe('renderPracticeDialog', () => {
  it('renderPracticeDialog_upload_hasTitleAndPasswordPinFieldWithAutocompleteOff', () => {
    const dialog = render(upload);
    expect(dialog.tagName).toBe('DIALOG');
    expect(dialog.querySelector('h2')?.textContent).toBe('アップロードには運営PINが必要です');
    const pin = dialog.querySelector('#practice-dialog-pin') as HTMLInputElement;
    expect(pin.type).toBe('password');
    expect(pin.getAttribute('autocomplete')).toBe('off');
    expect(pin.dataset['input']).toBe('practice-dialog-pin');
    expect(dialog.querySelector('label')?.getAttribute('for')).toBe('practice-dialog-pin');
  });
  it('renderPracticeDialog_upload_submitIsInsideFormSoEnterConfirms', () => {
    const dialog = render(upload);
    const form = dialog.querySelector('form')!;
    expect(form.dataset['form']).toBe('practice-dialog');
    expect(form.querySelector('button[type="submit"]')?.textContent).toBe('アップロード');
    expect(form.querySelector('[data-action="practice-dialog-cancel"]')?.textContent).toBe('キャンセル');
  });
  it('renderPracticeDialog_delete_showsSessionNameAsTextAndDangerSubmitAfterCancel', () => {
    const dialog = render(del);
    expect(dialog.querySelector('#practice-dialog-description')?.textContent).toContain('「土曜練習」（2026-12-05）を削除します');
    expect(dialog.querySelector('#practice-dialog-pin')).not.toBeNull();
    const buttons = [...dialog.querySelectorAll('.dialog-actions button')];
    expect(buttons.map((b) => b.textContent)).toEqual(['キャンセル', '削除']);
    expect(buttons[1]!.classList.contains('danger')).toBe(true);
  });
  it('renderPracticeDialog_overwrite_hasNoPinFieldAndShowsConfirmButton_AC102', () => {
    const dialog = render(overwrite);
    expect(dialog.querySelector('input')).toBeNull();
    expect(dialog.querySelector('#practice-dialog-description')?.textContent).toContain('端末の内容を上書きします');
    expect([...dialog.querySelectorAll('.dialog-actions button')].map((b) => b.textContent)).toEqual(['キャンセル', '上書きして読み込む']);
  });
  it('renderPracticeDialog_pinField_comesBeforeCancelInDocumentOrder', () => {
    const dialog = render(upload);
    const pin = dialog.querySelector('#practice-dialog-pin')!;
    const cancel = dialog.querySelector('#practice-dialog-cancel')!;
    expect(pin.compareDocumentPosition(cancel) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(dialog.querySelector('[autofocus]')).toBeNull();
  });
  it('renderPracticeDialog_error_showsAlertInsideDialogWithoutClosingIt_AC052_AC100', () => {
    const dialog = render(upload, 'PINが正しくありません（あと2回で60秒間ロックされます）');
    expect(dialog.querySelector('[role="alert"]')?.textContent).toBe('PINが正しくありません（あと2回で60秒間ロックされます）');
    expect(dialog.hasAttribute('open')).toBe(false);
    expect(dialog.querySelector('form')).not.toBeNull();
  });
  it('renderPracticeDialog_withoutError_hasNoAlert', () => {
    expect(render(upload).querySelector('[role="alert"]')).toBeNull();
  });
  it('renderPracticeDialog_busy_disablesPinFieldAndButtonsAndShowsSending', () => {
    const dialog = render(upload, null, true);
    expect((dialog.querySelector('#practice-dialog-pin') as HTMLInputElement).disabled).toBe(true);
    const buttons = [...dialog.querySelectorAll<HTMLButtonElement>('.dialog-actions button')];
    expect(buttons.every((b) => b.disabled)).toBe(true);
    expect(buttons[1]!.textContent).toBe('送信中…');
  });
  it('renderPracticeDialog_notBusy_keepsEverythingEnabled', () => {
    const dialog = render(del);
    expect([...dialog.querySelectorAll<HTMLButtonElement>('button')].every((b) => !b.disabled)).toBe(true);
    expect((dialog.querySelector('#practice-dialog-pin') as HTMLInputElement).disabled).toBe(false);
  });
  it('renderPracticeDialog_sessionNameWithHtml_isShownAsText', () => {
    const dialog = render({ kind: 'PRACTICE-PIN-DELETE', sessionName: '<img src=x onerror=1>', sessionDate: '2026-12-05' });
    expect(dialog.querySelector('img')).toBeNull();
    expect(dialog.textContent).toContain('<img src=x onerror=1>');
  });
  it('renderPracticeDialog_isLabelledByTitle', () => {
    const dialog = render(upload);
    expect(dialog.getAttribute('aria-labelledby')).toBe('practice-dialog-title');
    expect(dialog.querySelector('#practice-dialog-title')).not.toBeNull();
  });
});
