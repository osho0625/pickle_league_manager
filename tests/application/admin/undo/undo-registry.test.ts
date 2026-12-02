import { describe, expect, it } from 'vitest';
import { UndoRegistry } from '@/application/admin/undo/undo-registry';
import type { UndoableOperation } from '@/application/admin/undo/undoable-operation';

const T0 = new Date('2026-12-02T10:00:00.000Z');

function after(ms: number): Date {
  return new Date(T0.getTime() + ms);
}

/**
 * 取り消しの実行回数を数える `UndoableOperation` の実装。失敗させたい回数を指定できる。
 * Command は値としての実装であり、外部サービスの代用品ではない（実RPCを呼ぶ実装は restore-*-operation の試験で確かめる）。
 */
class CountingOperation implements UndoableOperation {
  undoCalls = 0;
  private failuresLeft: number;
  /** 取り消し中に待機させる解除関数（二重呼び出しの試験用）。 */
  release: (() => void) | null = null;

  constructor(
    readonly label: string,
    readonly ttlMs: number,
    failures = 0,
    private readonly holdUntilReleased = false,
  ) {
    this.failuresLeft = failures;
  }

  async undo(): Promise<void> {
    this.undoCalls += 1;
    if (this.holdUntilReleased) {
      await new Promise<void>((resolve) => {
        this.release = resolve;
      });
    }
    if (this.failuresLeft > 0) {
      this.failuresLeft -= 1;
      throw new Error('取り消し失敗');
    }
  }
}

describe('UndoRegistry.register / pending', () => {
  it('pending_withoutRegistration_returnsNull', () => {
    expect(new UndoRegistry().pending(T0)).toBeNull();
  });

  it('pending_rightAfterRegister_returnsLabelAndFullRemainingTime', () => {
    const registry = new UndoRegistry();
    registry.register(new CountingOperation('ラウンド切替', 5000), T0);
    expect(registry.pending(T0)).toEqual({ label: 'ラウンド切替', remainingMs: 5000 });
  });

  it('pending_midway_returnsReducedRemainingTime', () => {
    const registry = new UndoRegistry();
    registry.register(new CountingOperation('OPEN化', 5000), T0);
    expect(registry.pending(after(1200))).toEqual({ label: 'OPEN化', remainingMs: 3800 });
  });

  it('pending_oneMillisecondBeforeExpiry_stillPending', () => {
    const registry = new UndoRegistry();
    registry.register(new CountingOperation('取込', 10_000), T0);
    expect(registry.pending(after(9_999))).toEqual({ label: '取込', remainingMs: 1 });
  });

  it('pending_exactlyAtExpiry_returnsNullAndDiscards', () => {
    const registry = new UndoRegistry();
    registry.register(new CountingOperation('取込', 10_000), T0);
    expect(registry.pending(after(10_000))).toBeNull();
    expect(registry.pending(T0)).toBeNull();
  });

  it('register_secondOperation_replacesFirst', async () => {
    const registry = new UndoRegistry();
    const first = new CountingOperation('A', 5000);
    const second = new CountingOperation('B', 5000);
    registry.register(first, T0);
    registry.register(second, after(100));
    expect(registry.pending(after(100))?.label).toBe('B');
    await registry.undoLast(after(200));
    expect(first.undoCalls).toBe(0);
    expect(second.undoCalls).toBe(1);
  });

  it('register_zeroTtl_isAlreadyExpired', () => {
    const registry = new UndoRegistry();
    registry.register(new CountingOperation('即期限', 0), T0);
    expect(registry.pending(T0)).toBeNull();
  });
});

describe('UndoRegistry.undoLast', () => {
  it('undoLast_withoutRegistration_returnsNothing', async () => {
    expect(await new UndoRegistry().undoLast(T0)).toBe('Nothing');
  });

  it('undoLast_withinTtl_runsUndoOnceAndDiscards', async () => {
    const registry = new UndoRegistry();
    const operation = new CountingOperation('ラウンド切替', 5000);
    registry.register(operation, T0);
    expect(await registry.undoLast(after(4_999))).toBe('Undone');
    expect(operation.undoCalls).toBe(1);
    expect(registry.pending(after(4_999))).toBeNull();
    expect(await registry.undoLast(after(5_000))).toBe('Nothing');
    expect(operation.undoCalls).toBe(1);
  });

  it('undoLast_afterExpiry_returnsExpiredWithoutRunningUndo', async () => {
    const registry = new UndoRegistry();
    const operation = new CountingOperation('OPEN化', 5000);
    registry.register(operation, T0);
    expect(await registry.undoLast(after(5_000))).toBe('Expired');
    expect(operation.undoCalls).toBe(0);
    expect(await registry.undoLast(after(5_001))).toBe('Nothing');
  });

  it('undoLast_whenUndoFails_propagatesAndKeepsOperationForRetry', async () => {
    const registry = new UndoRegistry();
    const operation = new CountingOperation('取込', 10_000, 1);
    registry.register(operation, T0);
    await expect(registry.undoLast(after(1_000))).rejects.toThrow('取り消し失敗');
    expect(registry.pending(after(1_000))).toEqual({ label: '取込', remainingMs: 9_000 });
    expect(await registry.undoLast(after(2_000))).toBe('Undone');
    expect(operation.undoCalls).toBe(2);
  });

  it('undoLast_failureThenExpiry_cannotRetryAfterDeadline', async () => {
    const registry = new UndoRegistry();
    const operation = new CountingOperation('取込', 10_000, 1);
    registry.register(operation, T0);
    await expect(registry.undoLast(after(9_000))).rejects.toThrow();
    expect(await registry.undoLast(after(10_000))).toBe('Expired');
    expect(operation.undoCalls).toBe(1);
  });

  it('undoLast_calledWhileUndoInFlight_ignoresSecondCall', async () => {
    const registry = new UndoRegistry();
    const operation = new CountingOperation('ラウンド切替', 5000, 0, true);
    registry.register(operation, T0);
    const first = registry.undoLast(after(100));
    expect(await registry.undoLast(after(110))).toBe('Nothing');
    operation.release?.();
    expect(await first).toBe('Undone');
    expect(operation.undoCalls).toBe(1);
  });

  it('undoLast_whenNewOperationRegisteredDuringUndo_keepsNewOperation', async () => {
    const registry = new UndoRegistry();
    const first = new CountingOperation('A', 5000, 0, true);
    const second = new CountingOperation('B', 5000);
    registry.register(first, T0);
    const running = registry.undoLast(after(100));
    registry.register(second, after(120));
    first.release?.();
    expect(await running).toBe('Undone');
    expect(registry.pending(after(130))?.label).toBe('B');
  });
});

describe('UndoRegistry.clear', () => {
  it('clear_afterRegister_dropsOperation', async () => {
    const registry = new UndoRegistry();
    const operation = new CountingOperation('ラウンド切替', 5000);
    registry.register(operation, T0);
    registry.clear();
    expect(registry.pending(T0)).toBeNull();
    expect(await registry.undoLast(T0)).toBe('Nothing');
    expect(operation.undoCalls).toBe(0);
  });

  it('clear_withoutRegistration_isHarmless', () => {
    expect(() => new UndoRegistry().clear()).not.toThrow();
  });
});
