import { describe, expect, it } from 'vitest';
import { ParticipantSelection } from '@/application/viewer/participant-selection';
import type { ParticipantNameStore } from '@/application/viewer/ports/participant-name-store';
import { PracticeViewerService } from '@/application/viewer/practice/practice-viewer-service';
import { PlayerName } from '@/domain/names/player-name';
import { TeamId } from '@/domain/team/team-id';
import { samplePracticeView } from '../../../support/practice-view-fixture';

const TEAM = TeamId.create('viewer-test');

function name(value: string): PlayerName {
  const parsed = PlayerName.parse(value);
  if (!parsed.ok) {
    throw new Error('試験データの名前が不正です');
  }
  return parsed.value;
}

class MemoryNameStore implements ParticipantNameStore {
  constructor(private saved: PlayerName | null = null) {}
  load(): PlayerName | null {
    return this.saved;
  }
  save(_team: TeamId, value: PlayerName): boolean {
    this.saved = value;
    return true;
  }
  clear(): void {
    this.saved = null;
  }
}

describe('PracticeViewerService.build', () => {
  const service = new PracticeViewerService();

  it('build_withNoSelection_listsEveryRosterMemberIncludingNotParticipating', () => {
    const model = service.build(samplePracticeView(), null);
    expect(model.members.map((m) => m.name)).toEqual(['太郎', '次郎', '三郎', '一郎', '花子']);
    expect(model.members.find((m) => m.name === '花子')?.participating).toBe(false);
    expect(model.selectedStatus).toBe('None');
    expect(model.selected).toBeNull();
  });

  it('build_withParticipatingSelection_marksSelectedAndParticipating', () => {
    const model = service.build(samplePracticeView(), name('太郎'));
    expect(model.selectedStatus).toBe('Participating');
    expect(model.members.filter((m) => m.isSelected).map((m) => m.name)).toEqual(['太郎']);
  });

  it('build_withNotParticipatingSelection_returnsNotParticipating', () => {
    expect(service.build(samplePracticeView(), name('花子')).selectedStatus).toBe('NotParticipating');
  });

  it('build_withNameNotInRoster_treatsAsUnselected', () => {
    const model = service.build(samplePracticeView(), name('幽霊'));
    expect(model.selected).toBeNull();
    expect(model.selectedStatus).toBe('None');
  });

  it('build_withStandings_keepsDrawsFromServer', () => {
    expect(service.build(samplePracticeView(), null).standings[0]?.draws).toBe(1);
  });
});

describe('PracticeViewerService.reconcileSelection', () => {
  const service = new PracticeViewerService();

  it('reconcileSelection_withNameNotInRoster_clearsSelectionAndSavedName', () => {
    const store = new MemoryNameStore(name('幽霊'));
    const selection = new ParticipantSelection(store, TEAM);
    expect(service.reconcileSelection(samplePracticeView(), selection)).toBe(true);
    expect(selection.current()).toBeNull();
    expect(store.load()).toBeNull();
  });

  it('reconcileSelection_withNameInRoster_keepsSelection', () => {
    const selection = new ParticipantSelection(new MemoryNameStore(name('太郎')), TEAM);
    expect(service.reconcileSelection(samplePracticeView(), selection)).toBe(false);
    expect(selection.current()?.value).toBe('太郎');
  });

  it('reconcileSelection_withNotParticipatingMember_keepsSelection', () => {
    const selection = new ParticipantSelection(new MemoryNameStore(name('花子')), TEAM);
    expect(service.reconcileSelection(samplePracticeView(), selection)).toBe(false);
  });

  it('reconcileSelection_withNoSelection_doesNothing', () => {
    const selection = new ParticipantSelection(new MemoryNameStore(), TEAM);
    expect(service.reconcileSelection(samplePracticeView(), selection)).toBe(false);
  });
});