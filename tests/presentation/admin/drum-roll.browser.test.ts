import { afterEach, describe, expect, it, vi } from 'vitest';
import { createDrumRoll, DRUM_COMMIT_DELAY_MS } from '@/presentation/admin/drum-roll';
function make(value: number | null) {
  const commits: number[] = [];
  const roll = createDrumRoll({ label: 'ペアAの得点', value, reducedMotion: true, onCommit: (v) => commits.push(v) });
  document.body.append(roll.element);
  return { roll, commits };
}
function key(target: HTMLElement, name: string): void {
  target.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }));
}
afterEach(() => {
  vi.useRealTimers();
  document.body.replaceChildren();
});
describe('createDrumRoll', () => {
  it('initialValueNull_showsZeroAsSpinbutton_AC068', () => {
    const { roll } = make(null);
    expect(roll.element.getAttribute('role')).toBe('spinbutton');
    expect(roll.element.getAttribute('aria-valuenow')).toBe('0');
    expect(roll.element.getAttribute('aria-valuemin')).toBe('0');
    expect(roll.element.getAttribute('aria-valuemax')).toBe('30');
    expect(roll.element.getAttribute('aria-label')).toBe('ペアAの得点');
  });
  it('arrowKeys_changeValueAndCommitOnceAfterDebounce_AC067', () => {
    vi.useFakeTimers();
    const { roll, commits } = make(null);
    key(roll.element, 'ArrowUp');
    key(roll.element, 'ArrowUp');
    key(roll.element, 'ArrowUp');
    expect(commits).toEqual([]);
    vi.advanceTimersByTime(DRUM_COMMIT_DELAY_MS - 1);
    expect(commits).toEqual([]);
    vi.advanceTimersByTime(1);
    expect(commits).toEqual([3]);
    expect(roll.element.getAttribute('aria-valuenow')).toBe('3');
  });
  it('digitKey_isIgnored_AC073', () => {
    vi.useFakeTimers();
    const { roll, commits } = make(5);
    key(roll.element, '7');
    vi.advanceTimersByTime(1000);
    expect(commits).toEqual([]);
    expect(roll.element.getAttribute('aria-valuenow')).toBe('5');
  });
  it('wheel_stepsByOneAndStopsAtEnds_AC103', () => {
    vi.useFakeTimers();
    const { roll, commits } = make(30);
    roll.element.dispatchEvent(new WheelEvent('wheel', { deltaY: 100, bubbles: true, cancelable: true }));
    vi.advanceTimersByTime(1000);
    expect(commits).toEqual([]);
    roll.element.dispatchEvent(new WheelEvent('wheel', { deltaY: -100, bubbles: true, cancelable: true }));
    vi.advanceTimersByTime(1000);
    expect(commits).toEqual([29]);
  });
  it('returningToOriginalValue_doesNotCommit_AC071', () => {
    vi.useFakeTimers();
    const { roll, commits } = make(null);
    key(roll.element, 'ArrowUp');
    key(roll.element, 'ArrowDown');
    vi.advanceTimersByTime(1000);
    expect(commits).toEqual([]);
  });
  it('zeroAfterNonZeroCommit_isCommitted_AC071', () => {
    vi.useFakeTimers();
    const { roll, commits } = make(null);
    key(roll.element, 'ArrowUp');
    vi.advanceTimersByTime(1000);
    key(roll.element, 'ArrowDown');
    vi.advanceTimersByTime(1000);
    expect(commits).toEqual([1, 0]);
  });
  it('setValueNull_resetsToZeroAndCancelsPending', () => {
    vi.useFakeTimers();
    const { roll, commits } = make(4);
    key(roll.element, 'ArrowUp');
    roll.setValue(null);
    vi.advanceTimersByTime(1000);
    expect(commits).toEqual([]);
    expect(roll.element.getAttribute('aria-valuenow')).toBe('0');
  });
});