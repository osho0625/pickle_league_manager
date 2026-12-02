import { describe, expect, it } from 'vitest';
import { DEFAULT_WORKSPACE_CONFIG, idleWorkspaceModel } from '@/application/admin/admin-workspace-model';

describe('idleWorkspaceModel', () => {
  it.each(['Connecting', 'Connected', 'Disconnected'] as const)('idleWorkspaceModel_withConnection_%s_returnsEmptyIdleModel', (connection) => {
    expect(idleWorkspaceModel(connection)).toEqual({
      status: 'Idle',
      targetEventId: null,
      snapshot: null,
      summaries: [],
      currentEventId: null,
      lastFetchedAt: null,
      connection,
      error: null,
    });
  });

  it('idleWorkspaceModel_calledTwice_returnsIndependentObjects', () => {
    expect(idleWorkspaceModel('Connecting')).not.toBe(idleWorkspaceModel('Connecting'));
  });
});

describe('DEFAULT_WORKSPACE_CONFIG', () => {
  it('pollIntervalMs_isThirtySeconds', () => {
    expect(DEFAULT_WORKSPACE_CONFIG.pollIntervalMs).toBe(30_000);
  });
});
