import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { PracticeRemoteService } from '@/application/admin/practice/practice-remote-service';
import { PracticeRosterImportService } from '@/application/admin/practice/practice-roster-import-service';
import { PracticeRoundService } from '@/application/admin/practice/practice-round-service';
import type { PracticeServices } from '@/application/admin/practice/practice-services';
import { PracticeWorkspace } from '@/application/admin/practice/practice-workspace';
import { PairingPlanner } from '@/domain/practice/pairing-planner';
import { PracticeStandings } from '@/domain/practice/practice-standings';
import { RosterCsvParser } from '@/domain/practice/roster-csv-parser';
import { ImportTextDecoder } from '@/infrastructure/admin/import-text-decoder';
import { LocalStoragePracticeSessionStore } from '@/infrastructure/admin/local-storage-practice-session-store';
import { TextDecoderRosterCsvReader } from '@/infrastructure/admin/text-decoder-roster-csv-reader';
import { addMember, importCsv } from '@/presentation/admin/handler-practice-roster';
import { recordScore, selectAllParticipants, setCourtCount, startRound } from '@/presentation/admin/handler-practice-play';
import type { ActionContext } from '@/presentation/admin/handler-support';
import { renderStandings } from '@/presentation/admin/render-practice-standings';
import { createHandlerKit } from '../support/admin-handler-kit';
import { InMemoryPracticeSessionRepository } from '../support/in-memory-practice-session-repository';
import { RecordingPracticeUploadGateway } from '../support/recording-practice-upload-gateway';
import { SeededPairingRandom } from '../support/seeded-pairing-random';

const SESSION_ID = '00000000-0000-4000-8000-0000000000aa';
const MAX_CSV_BYTES = 1_048_576;

function clearPracticeKeys(): void {
  Object.keys(window.localStorage)
    .filter((key) => key.startsWith('pickle.practice.'))
    .forEach((key) => window.localStorage.removeItem(key));
}

/** 実 localStorage を使う練習の実サービス一式を新しく組み立てる（ページを開き直すたびの組み立てに相当）。 */
function openPage(): { ctx: ActionContext; practice: PracticeServices; gateway: RecordingPracticeUploadGateway; loggedIn: () => boolean } {
  const base = createHandlerKit('practice-flow', { loggedIn: false });
  const workspace = new PracticeWorkspace(
    new LocalStoragePracticeSessionStore(window.localStorage, base.kit.logger),
    { newSessionId: () => SESSION_ID, today: () => '2026-12-05', now: () => new Date(2026, 11, 5, 19, 30, 0) },
    base.kit.logger,
  );
  const gateway = new RecordingPracticeUploadGateway();
  const practice: PracticeServices = {
    workspace,
    rounds: new PracticeRoundService(workspace, new PairingPlanner(new SeededPairingRandom(1))),
    rosterImport: new PracticeRosterImportService(
      workspace,
      new TextDecoderRosterCsvReader(new ImportTextDecoder(), { maxBytes: MAX_CSV_BYTES }),
      new RosterCsvParser(),
    ),
    remote: new PracticeRemoteService(new InMemoryPracticeSessionRepository(), gateway, workspace, base.kit.logger),
  };
  workspace.start();
  const ctx: ActionContext = { ...base.ctx, services: { ...base.services, practice } };
  return { ctx, practice, gateway, loggedIn: () => base.services.session.model().state === 'LoggedIn' };
}

function addByHand(ctx: ActionContext, name: string): void {
  ctx.ui.practice.memberNameInput = name;
  addMember(ctx);
}

function scoreButton(round: number, court: number, side: 'A' | 'B', delta: number): HTMLElement {
  const button = document.createElement('button');
  Object.assign(button.dataset, { round: String(round), court: String(court), side, delta: String(delta) });
  return button;
}

/** 点数を、押すボタンの組み合わせ（＋5・＋1）で作る。 */
function enterScore(ctx: ActionContext, round: number, court: number, side: 'A' | 'B', total: number): void {
  let rest = total;
  for (const step of [5, 1]) {
    while (rest >= step) {
      recordScore(ctx, scoreButton(round, court, side, step));
      rest -= step;
    }
  }
}

describe('practice-flow（運営の通し試験。実 localStorage・ログイン前）', () => {
  beforeEach(clearPracticeKeys);
  afterEach(clearPracticeKeys);

  it('rosterToStandings_withoutLoginAndWithRealLocalStorage_completesAndRestoresInNewInstance_AC001_AC002_AC047', async () => {
    const first = openPage();
    const { ctx } = first;

    addByHand(ctx, '山口');
    addByHand(ctx, '田中');
    const csv = '名前,性別\n佐藤,男\n鈴木,女\n高橋,男\n伊藤,女\n渡辺,男\n中村,女\n';
    await importCsv(ctx, new File([csv], 'roster.csv', { type: 'text/csv' }));
    expect(ctx.ui.practice.importSummary).toEqual({ added: 6, skipped: 0 });

    selectAllParticipants(ctx);
    ctx.ui.practice.courtCountInput = '2';
    setCourtCount(ctx);
    startRound(ctx);
    enterScore(ctx, 1, 1, 'A', 11);
    enterScore(ctx, 1, 1, 'B', 7);
    enterScore(ctx, 1, 2, 'A', 3);
    enterScore(ctx, 1, 2, 'B', 11);
    startRound(ctx);
    expect(ctx.ui.practice.roundError).toBeNull();

    const before = first.practice.workspace.model().session!;
    expect(before.roster.members.length).toBe(8);
    expect(before.rounds.length).toBe(2);
    expect(before.scoredRecords().length).toBe(2);
    expect(first.loggedIn()).toBe(false);
    expect(first.gateway.calls.length).toBe(0);

    // ページを開き直した相当: 新しいインスタンスで端末内の保存から復元する。
    const second = openPage();
    const restored = second.practice.workspace.model().session!;
    expect(restored.id.value).toBe(SESSION_ID);
    expect(restored.roster.members.length).toBe(8);
    expect(restored.participants.length).toBe(8);
    expect(restored.rounds.length).toBe(2);
    expect(restored.scoredRecords().length).toBe(2);

    const standings = PracticeStandings.of(restored.scoredRecords());
    const rows = standings.rows;
    expect(rows.length).toBe(8);
    expect(rows.reduce((sum, row) => sum + row.wins, 0)).toBe(4);
    expect(rows.reduce((sum, row) => sum + row.losses, 0)).toBe(4);
    expect(rows.reduce((sum, row) => sum + row.pointsFor, 0)).toBe(2 * (11 + 7 + 3 + 11));
    expect(rows.reduce((sum, row) => sum + row.pointDiff, 0)).toBe(0);

    const table = renderStandings({ rows });
    for (const row of rows) {
      expect(table.textContent).toContain(row.name);
    }
  });

  it('newInstanceWithoutSavedSession_startsWithNewEmptySession_AC047', () => {
    const page = openPage();
    const session = page.practice.workspace.model().session!;
    expect(session.roster.members.length).toBe(0);
    expect(session.rounds.length).toBe(0);
    expect(page.loggedIn()).toBe(false);
  });
});
