import { describe, expect, it } from 'vitest';
import { ShareLinkBuilder } from '@/domain/team/share-link-builder';
import { TeamId } from '@/domain/team/team-id';

describe('ShareLinkBuilder.publicUrl', () => {
  it('publicUrl_appendsTeamQuery', () => {
    expect(ShareLinkBuilder.publicUrl(TeamId.create('team-a'), 'https://example.com/app/')).toBe(
      'https://example.com/app/?team=team-a',
    );
  });

  it('publicUrl_withMinAndMaxLengthIds_usesValueAsIs', () => {
    expect(ShareLinkBuilder.publicUrl(TeamId.create('abc'), 'https://e.com/')).toBe('https://e.com/?team=abc');
    const longId = `a${'b'.repeat(28)}c`;
    expect(ShareLinkBuilder.publicUrl(TeamId.create(longId), 'https://e.com/')).toBe(`https://e.com/?team=${longId}`);
  });

  it('publicUrl_doesNotAppendIndexHtml', () => {
    expect(ShareLinkBuilder.publicUrl(TeamId.create('kpc-admin'), 'https://e.com/x/')).not.toContain('index.html');
  });
});