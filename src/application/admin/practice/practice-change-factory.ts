import type { PracticeChange } from '@/application/admin/ports/practice-change';
import type { MemberId } from '@/domain/practice/member-id';
import type { MemberSetting } from '@/domain/practice/member-settings';
import type { PracticeMatch } from '@/domain/practice/practice-match';
import type { PracticeRecord } from '@/domain/practice/practice-record';
import type { PracticeRound } from '@/domain/practice/practice-round';

/** 運営の練習の操作（作業場 apply の入力）。変更の前後の状態は apply が持つので、ここでは対象だけを指す。 */
export type PracticeOperation =
  | { readonly kind: 'upsertMember'; readonly id: MemberId }
  | { readonly kind: 'importMembers'; readonly ids: readonly MemberId[] }
  | { readonly kind: 'deleteMember'; readonly id: MemberId }
  | { readonly kind: 'setParticipation'; readonly id: MemberId }
  | { readonly kind: 'setAllParticipation'; readonly participating: boolean }
  | { readonly kind: 'setMemberSetting'; readonly ids: readonly MemberId[] }
  | { readonly kind: 'setMatchups' }
  | { readonly kind: 'saveRound'; readonly round: PracticeRound }
  | { readonly kind: 'setResult'; readonly matchId: string }
  | { readonly kind: 'clearResult'; readonly matchId: string };

/** 変更の ID と時刻の供給。 */
export interface ChangeFactoryDeps {
  readonly newId: () => string;
  readonly now: () => Date;
}

function roundKeyOf(round: PracticeRound): string {
  return `${round.playDate?.value ?? ''}:${String(round.number)}`;
}

function memberArgs(after: PracticeRecord, id: MemberId): Record<string, unknown> {
  const member = after.roster.find(id);
  return {
    memberId: id.value,
    name: member?.name.value ?? '',
    gender: member?.gender ?? 'UNSET',
    participating: member?.isParticipating() ?? false,
    position: Math.max(0, after.roster.members.findIndex((m) => m.id.equals(id))),
  };
}

function settingArgs(after: PracticeRecord, id: MemberId): Record<string, unknown> {
  const setting: MemberSetting = after.settings.get(id);
  return {
    memberId: id.value,
    allowedPairKinds: [...setting.allowedPairKinds],
    avoidPair: setting.avoidPair.map((m) => m.value),
    avoidOpponent: setting.avoidOpponent.map((m) => m.value),
    fixedPartner: setting.fixedPartner?.value ?? null,
  };
}

function matchArgs(match: PracticeMatch, nameOf: (id: MemberId) => string): Record<string, unknown> {
  return {
    id: match.id,
    court: match.courtNumber,
    p1a: nameOf(match.pairA[0]),
    p1b: nameOf(match.pairA[1]),
    p2a: nameOf(match.pairB[0]),
    p2b: nameOf(match.pairB[1]),
    score1: match.result.a,
    score2: match.result.b,
  };
}

/**
 * 操作と操作後の状態から PracticeChange を作る唯一の場所。ドメインは PracticeChange を知らない。
 * saveRound は、ドメインが持つ各試合の結果をそのまま送る（結果なしは null）。
 * 作り直し・新しいラウンドは結果なし、入れ替えは人が変わった試合だけ結果なしになる（ドメインがその状態で渡す）。
 * @param op 実行した操作
 * @param after 操作後の記録
 * @param deps 変更 ID・時刻
 * @returns 送る変更（0 件以上）
 */
export function createPracticeChanges(op: PracticeOperation, after: PracticeRecord, deps: ChangeFactoryDeps): PracticeChange[] {
  const make = (rpc: PracticeChange['rpc'], targetKey: string, args: Record<string, unknown>): PracticeChange => ({
    id: deps.newId(),
    rpc,
    args,
    targetKey,
    queuedAt: deps.now().toISOString(),
  });
  switch (op.kind) {
    case 'upsertMember':
      return [make('upsertMember', `member:${op.id.value}`, memberArgs(after, op.id))];
    case 'importMembers':
      return [make('importMembers', `import:${deps.newId()}`, { members: op.ids.map((id) => memberArgs(after, id)) })];
    case 'deleteMember':
      return [make('deleteMember', `memberDelete:${op.id.value}`, { memberId: op.id.value })];
    case 'setParticipation':
      return [make('setParticipation', `participation:${op.id.value}`, { memberId: op.id.value, participating: after.roster.find(op.id)?.isParticipating() ?? false })];
    case 'setAllParticipation':
      return [make('setAllParticipation', 'participation:all', { participating: op.participating })];
    case 'setMemberSetting':
      return op.ids.map((id) => make('setMemberSettings', `settings:${id.value}`, settingArgs(after, id)));
    case 'setMatchups':
      return [make('setMatchups', 'matchups', { allowed: { ...after.matchups.toRecord() } })];
    case 'saveRound': {
      const roundKey = roundKeyOf(op.round);
      return [
        make('saveRound', `round:${roundKey}`, {
          roundKey,
          playDate: op.round.playDate?.value ?? null,
          roundNo: op.round.number,
          courtCount: op.round.matches.length,
          restNames: op.round.resting.map((id) => after.displayNameOf(id)),
          matches: op.round.matches.map((m) => matchArgs(m, (id) => after.displayNameOf(id))),
        }),
      ];
    }
    case 'setResult': {
      const round = after.rounds.find((r) => r.matchById(op.matchId) !== undefined);
      const match = round?.matchById(op.matchId);
      return [make('setResult', `result:${op.matchId}`, { matchId: op.matchId, score1: match?.result.a ?? null, score2: match?.result.b ?? null, roundKey: round === undefined ? '' : roundKeyOf(round) })];
    }
    case 'clearResult': {
      const round = after.rounds.find((r) => r.matchById(op.matchId) !== undefined);
      return [make('clearResult', `result:${op.matchId}`, { matchId: op.matchId, roundKey: round === undefined ? '' : roundKeyOf(round) })];
    }
  }
}
