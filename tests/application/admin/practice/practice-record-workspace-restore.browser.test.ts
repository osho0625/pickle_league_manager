import { beforeEach } from 'vitest';
import { defineRestoreScenarios } from '../../../support/practice-restore-scenarios';

beforeEach(() => {
  window.localStorage.clear();
});

defineRestoreScenarios('PracticeRecordWorkspace.start（実ブラウザの localStorage・未送信キューを画面へ重ねる）', () => window.localStorage);