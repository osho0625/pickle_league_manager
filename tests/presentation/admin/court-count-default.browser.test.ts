import { afterEach, describe, expect, it } from 'vitest';
import { MemberId } from '@/domain/practice/member-id';
import { PracticeRecord } from '@/domain/practice/practice-record';
import { dispatchPracticeAction, handlePracticeInput, stopStandingsRefresh } from '@/presentation/admin/handler-practice';
import { DEFAULT_COURT_COUNT } from '@/presentation/admin/render-practice-play';
import { renderPractice } from '@/presentation/admin/render-practice';
import { createPracticeHandlerKit } from '../../support/practice-handler-kit';
import { PRACTICE_TEST_TODAY } from '../../support/practice-services-kit';

/** コート数の初期値（常に3）と、足りないときに組める数だけ使う振る舞い（AC-013〜017）。 */
function uuid(n: number): string {
  return `00000000-0000-4000-9000-${String(n).padStart(12, '0')}`;
}

function recordOf(count: number): PracticeRecord {
  let record = PracticeRecord.empty();
  for (let i = 1; i <= count; i += 1) {
    const added = record.addMember(`選手${String(i)}`, i % 2 === 0 ? 'FEMALE' : 'MALE', MemberId.of(uuid(i)));
    if (!added.ok) {
      throw new Error('setup');
    }
    record = added.value;
  }
  return record.setAllParticipation(true);
}

async function kitWith(participants: number) {
  const kit = createPracticeHandlerKit('test/court-count-default');
  kit.server.state = { record: recordOf(participants), standings: [] };
  await kit.practice.workspace.start();
  kit.ui.practice.view = 'play';
  return kit;
}
type Kit = Awaited<ReturnType<typeof kitWith>>;

function start(kit: Kit): void {
  const element = document.createElement('button');
  element.dataset['action'] = 'practice-round-start';
  dispatchPracticeAction(kit.practiceCtx, element);
}

function drawCourtInput(kit: Kit): HTMLInputElement {
  const root = renderPractice({ model: kit.practice.workspace.model(), ui: kit.ui.practice, today: PRACTICE_TEST_TODAY, publicUrl: 'https://example.test/view/' });
  document.body.replaceChildren(root);
  const input = root.querySelector<HTMLInputElement>('#practice-court-count');
  if (input === null) {
    throw new Error('コート数の入力欄が描かれていません');
  }
  return input;
}

function latestRound(kit: Kit) {
  const rounds = kit.practice.workspace.model().record.rounds;
  return rounds[rounds.length - 1];
}

afterEach(() => {
  stopStandingsRefresh();
  document.body.replaceChildren();
});

describe('コート数の初期値（AC-013）', () => {
  it('defaultCourtCount_isThree', () => {
    expect(DEFAULT_COURT_COUNT).toBe(3);
  });

  it.each([0, 1, 4, 8, 12, 30])('courtCountInput_withParticipants_%i_showsThree', async (participants) => {
    const kit = await kitWith(participants);
    expect(drawCourtInput(kit).value).toBe('3');
  });
});

describe('初期値のまま次の試合を組む（AC-014）', () => {
  it.each([
    [12, 3],
    [8, 2],
    [5, 1],
    [4, 1],
  ])('startRound_defaultWithParticipants_%i_uses%iCourts', async (participants, matches) => {
    const kit = await kitWith(participants);
    expect(kit.ui.practice.courtCountInput).toBe('');
    start(kit);
    expect(kit.ui.practice.roundError).toBeNull();
    expect(latestRound(kit)?.matches).toHaveLength(matches);
  });

  it('startRound_defaultWithThreeParticipants_doesNotBuildAndShowsNotEnough', async () => {
    const kit = await kitWith(3);
    start(kit);
    expect(kit.ui.practice.roundError?.code).toBe('NOT_ENOUGH_PARTICIPANTS');
    expect(kit.practice.workspace.model().record.rounds).toHaveLength(0);
  });
});

describe('入力欄を変えたとき（AC-015）', () => {
  it('startRound_inputFiveWithTwentyParticipants_usesFiveCourts', async () => {
    const kit = await kitWith(20);
    handlePracticeInput(kit.ctx, 'practice-court-count', '5');
    start(kit);
    expect(latestRound(kit)?.matches).toHaveLength(5);
  });

  it('startRound_inputFiveWithEightParticipants_usesTwoCourtsAndRecordsBuiltMatchCount', async () => {
    const kit = await kitWith(8);
    handlePracticeInput(kit.ctx, 'practice-court-count', '5');
    start(kit);
    expect(kit.ui.practice.roundError).toBeNull();
    expect(latestRound(kit)?.matches).toHaveLength(2);
    // 送る court_count は組んだ試合数（入力値 5 ではない）。表示・保存の検査に影響しない。
    const saved = kit.enqueued.find((change) => change.rpc === 'saveRound');
    expect(saved?.args['courtCount']).toBe(2);
  });

  it.each(['0', '26', '1.5', 'abc', '-1'])('startRound_inputOutOfRange_%s_isRejectedWithReason', async (raw) => {
    const kit = await kitWith(12);
    handlePracticeInput(kit.ctx, 'practice-court-count', raw);
    start(kit);
    expect(kit.ui.practice.roundError?.code).toBe('COURT_COUNT_INVALID');
    expect(kit.practice.workspace.model().record.rounds).toHaveLength(0);
  });

  it.each(['1', '25'])('startRound_inputAtBoundary_%s_isAccepted', async (raw) => {
    const kit = await kitWith(100);
    handlePracticeInput(kit.ctx, 'practice-court-count', raw);
    start(kit);
    expect(kit.ui.practice.roundError).toBeNull();
    expect(latestRound(kit)?.matches).toHaveLength(Number(raw));
  });
});

describe('入力値の保持と初期値への復帰（AC-016・I-5）', () => {
  it('courtCountInput_changedValue_survivesRedrawAfterOtherOperations', async () => {
    const kit = await kitWith(12);
    handlePracticeInput(kit.ctx, 'practice-court-count', '5');
    expect(drawCourtInput(kit).value).toBe('5');
    const toggle = document.createElement('button');
    toggle.dataset['action'] = 'practice-participation';
    toggle.dataset['member'] = uuid(1);
    dispatchPracticeAction(kit.practiceCtx, toggle);
    expect(drawCourtInput(kit).value).toBe('5');
  });

  it('courtCountInput_clearedToEmpty_showsThreeAgain', async () => {
    const kit = await kitWith(12);
    handlePracticeInput(kit.ctx, 'practice-court-count', '5');
    handlePracticeInput(kit.ctx, 'practice-court-count', '');
    expect(drawCourtInput(kit).value).toBe('3');
  });

  it('courtCountInput_newUiState_returnsToThree', async () => {
    const first = await kitWith(12);
    handlePracticeInput(first.ctx, 'practice-court-count', '5');
    const second = await kitWith(12);
    expect(drawCourtInput(second).value).toBe('3');
  });
});
