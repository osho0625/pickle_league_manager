import { describe, expect, it } from 'vitest';
import { Participation } from '@/domain/practice/participation';

describe('Participation', () => {
  it('default_returnsNotParticipating', () => {
    expect(Participation.default()).toBe('NotParticipating');
  });

  it('fromBoolean_mapsBothValues', () => {
    expect(Participation.fromBoolean(true)).toBe('Participating');
    expect(Participation.fromBoolean(false)).toBe('NotParticipating');
  });

  it('isParticipating_distinguishesStates', () => {
    expect(Participation.isParticipating('Participating')).toBe(true);
    expect(Participation.isParticipating('NotParticipating')).toBe(false);
  });

  it('toggle_flipsAndIsInvolutive', () => {
    expect(Participation.toggle('Participating')).toBe('NotParticipating');
    expect(Participation.toggle(Participation.toggle('Participating'))).toBe('Participating');
  });
});
