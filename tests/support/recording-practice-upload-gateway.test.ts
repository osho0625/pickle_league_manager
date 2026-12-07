import { describe, expect, it } from 'vitest';
import { PracticeSessionId } from '@/domain/practice/practice-session-id';
import { buildSession } from './practice-builders';
import { RecordingPracticeUploadGateway } from './recording-practice-upload-gateway';

const ID = PracticeSessionId.of('11111111-1111-4111-8111-111111111111');

describe('RecordingPracticeUploadGateway.upload', () => {
  it('upload_always_recordsPinAndSessionAndReturnsCreatedTrue', async () => {
    const gateway = new RecordingPracticeUploadGateway();
    const session = buildSession();
    expect(await gateway.upload('pin-1234', session)).toEqual({ ok: true, value: { created: true } });
    expect(gateway.calls).toEqual([{ kind: 'upload', pin: 'pin-1234', session }]);
  });

  it('upload_afterRespondWithCreatedFalse_returnsCreatedFalse', async () => {
    const gateway = new RecordingPracticeUploadGateway();
    gateway.respondWith({ created: false });
    expect(await gateway.upload('p', buildSession())).toEqual({ ok: true, value: { created: false } });
  });

  it('upload_afterFailNext_returnsInjectedFailureOnce', async () => {
    const gateway = new RecordingPracticeUploadGateway();
    gateway.failNext({ code: 'PIN_INVALID', remainingAttempts: 2 });
    expect(await gateway.upload('p', buildSession())).toEqual({ ok: false, code: 'PIN_INVALID', remainingAttempts: 2 });
    expect(await gateway.upload('p', buildSession())).toEqual({ ok: true, value: { created: true } });
    expect(gateway.calls).toHaveLength(2);
  });
});

describe('RecordingPracticeUploadGateway.remove', () => {
  it('remove_always_recordsPinAndIdAndReturnsDeletedTrue', async () => {
    const gateway = new RecordingPracticeUploadGateway();
    expect(await gateway.remove('pin-1234', ID)).toEqual({ ok: true, value: { deleted: true } });
    expect(gateway.calls).toEqual([{ kind: 'remove', pin: 'pin-1234', id: ID }]);
  });

  it('remove_afterRespondWithDeletedFalse_returnsDeletedFalse', async () => {
    const gateway = new RecordingPracticeUploadGateway();
    gateway.respondWith({ deleted: false });
    expect(await gateway.remove('p', ID)).toEqual({ ok: true, value: { deleted: false } });
  });

  it('remove_withTwoQueuedFailures_usesThemInOrderAcrossUploadAndRemove', async () => {
    const gateway = new RecordingPracticeUploadGateway();
    gateway.failNext({ code: 'LOCKED', retryAfterSeconds: 30 });
    gateway.failNext({ code: 'COMMUNICATION' });
    expect(await gateway.remove('p', ID)).toEqual({ ok: false, code: 'LOCKED', retryAfterSeconds: 30 });
    expect(await gateway.upload('p', buildSession())).toEqual({ ok: false, code: 'COMMUNICATION' });
  });
});
