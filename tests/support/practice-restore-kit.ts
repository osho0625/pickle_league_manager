import { expect } from 'vitest';
import { AdminOperationError } from '@/application/admin/admin-operation-error';
import type { AuthorizedCommandExecutor } from '@/application/admin/authorized-command-executor';
import type { GatewayResult } from '@/application/admin/ports/admin-command-gateway';
import type { AdminToken } from '@/application/admin/ports/admin-login';
import type { PracticeCommandGateway } from '@/application/admin/ports/practice-command-gateway';
import { PracticeRecordRoundService } from '@/application/admin/practice/practice-record-round-service';
import { PracticeRecordWorkspace } from '@/application/admin/practice/practice-record-workspace';
import { PracticeSyncService } from '@/application/admin/practice/practice-sync-service';
import { PairingPlanner } from '@/domain/practice/pairing-planner';
import { PlayDate } from '@/domain/practice/play-date';
import { LocalStoragePracticeQueueStore } from '@/infrastructure/admin/local-storage-practice-queue-store';
import { LocalStoragePracticeStateCache } from '@/infrastructure/admin/local-storage-practice-state-cache';
import type { PracticeRpcTransport } from '@/infrastructure/admin/practice-rpc-transport';
import { SupabasePracticeStateReader } from '@/infrastructure/admin/supabase-practice-state-reader';
import type { Logger } from '@/shared/logger';
import { memberKey } from './member-ids';
import { SeededPairingRandom } from './seeded-pairing-random';

const logger: Logger = { debug: () => undefined, info: () => undefined, warning: () => undefined, error: () => undefined };
const TODAY = PlayDate.of('2026-12-07');
const RPCS = ['upsertMember', 'importMembers', 'deleteMember', 'setParticipation', 'setMatchups', 'setMemberSettings', 'setAllParticipation', 'saveRound', 'setResult', 'clearResult'] as const;

type Json = Record<string, unknown>;

/** 端末の保存領域（ページ再読み込み・端末の開き直しをまたいで残る）。 */
export class MemoryStorage {
  private readonly data = new Map<string, string>();
  getItem(key: string): string | null {
    return this.data.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.data.set(key, value);
  }
  removeItem(key: string): void {
    this.data.delete(key);
  }
}

/** 試験で使う保存領域（Web Storage の部分）。 */
export type KitStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/**
 * サーバー。`practice_get_state` の戻り（JSON のエンベロープ）を自前で持ち、書き込み RPC を自前で適用する。
 * 試験対象の `replayChanges` には依存しない（サーバーとのずれを試験が隠さないため）。
 */
export class FakeServer {
  readonly members: Json[];
  readonly rounds: Json[] = [];
  /** false のとき、読み書きとも通信できない。 */
  online = true;
  /** true のとき、読み取りだけが通信できない（書き込みは届く）。 */
  readsFail = false;
  tokenValid = true;
  /** 設定すると、その Promise が解決するまで読み取りの返答を待たせる（読み取り中の出来事を作る）。 */
  readGate: Promise<void> | null = null;
  /** 設定すると、その Promise が解決するまで、読み取りの返答の内容を決めない（解決時点のサーバー状態で答える。別端末の変更が先に入った後の読み取りを作る）。 */
  lateReadGate: Promise<void> | null = null;
  /** 設定すると、その Promise が解決するまで書き込みの返答を待たせる（送信中の出来事を作る）。成否は解決後に決める。 */
  writeGate: Promise<void> | null = null;
  /** true のとき、書き込みは内容の不正として拒否される。 */
  rejectWrites = false;

  constructor(memberCount = 8) {
    this.members = Array.from({ length: memberCount }, (_, i) => ({
      id: memberKey(i + 1),
      name: `P${String(i + 1)}`,
      gender: 'U',
      participating: true,
      settings: { allowed_pair_kinds: [], avoid_partners: [], avoid_opponents: [], fixed_partner: null },
    }));
  }

  gateway(): PracticeCommandGateway {
    const entries = RPCS.map((rpc) => [
      rpc,
      async (_token: AdminToken, args: Json): Promise<GatewayResult<void>> => {
        const gate = this.writeGate;
        if (gate !== null) {
          await gate;
        }
        const failure = this.writeFailure();
        if (failure !== null) {
          return failure;
        }
        this.apply(rpc, args);
        return { ok: true, value: undefined };
      },
    ]);
    return Object.fromEntries(entries) as unknown as PracticeCommandGateway;
  }

  transport(): PracticeRpcTransport {
    return {
      invoke: async (): Promise<GatewayResult<Json>> => {
        const late = this.lateReadGate;
        if (late !== null) {
          await late;
        }
        const gate = this.readGate;
        // サーバーは要求を受けた時点の状態で答える（返答が遅れても、その後の書き込みは含まない）。
        const answer: GatewayResult<Json> = this.readFailure() ?? { ok: true, value: this.envelope() };
        if (gate !== null) {
          await gate;
        }
        return answer;
      },
    } as unknown as PracticeRpcTransport;
  }

  /** 試合の結果（ペアAの得点）。結果なしは null。 */
  scoreOf(matchId: string): number | null {
    for (const round of this.rounds) {
      for (const match of round['matches'] as Json[]) {
        if (match['id'] === matchId) {
          return typeof match['score1'] === 'number' ? match['score1'] : null;
        }
      }
    }
    return null;
  }

  /** 別端末が試合の結果を直接変えた状態を作る。 */
  setScoreDirect(matchId: string, score1: number, score2: number): void {
    for (const round of this.rounds) {
      for (const match of round['matches'] as Json[]) {
        if (match['id'] === matchId) {
          match['score1'] = score1;
          match['score2'] = score2;
        }
      }
    }
  }
  firstMatchId(): string {
    const match = (this.rounds[0]?.['matches'] as Json[] | undefined)?.[0];
    if (match === undefined) {
      throw new Error('setup: サーバーに試合がありません');
    }
    return match['id'] as string;
  }

  private envelope(): Json {
    return JSON.parse(JSON.stringify({ ok: true, today: TODAY.value, members: this.members, matchups: {}, today_rounds: this.rounds, standings: [] })) as Json;
  }

  private writeFailure(): { ok: false; code: 'COMMUNICATION' | 'TOKEN_INVALID' | 'VALIDATION' } | null {
    if (!this.online) {
      return { ok: false, code: 'COMMUNICATION' };
    }
    if (!this.tokenValid) {
      return { ok: false, code: 'TOKEN_INVALID' };
    }
    return this.rejectWrites ? { ok: false, code: 'VALIDATION' } : null;
  }

  private readFailure(): { ok: false; code: 'COMMUNICATION' | 'TOKEN_INVALID' | 'VALIDATION' } | null {
    return this.readsFail ? { ok: false, code: 'COMMUNICATION' } : this.writeFailure();
  }

  private apply(rpc: (typeof RPCS)[number], args: Json): void {
    if (rpc === 'saveRound') {
      const matches = (args['matches'] as Json[]).map((m) => ({
        id: m['id'],
        court: m['court'],
        p1a: m['p1a'],
        p1b: m['p1b'],
        p2a: m['p2a'],
        p2b: m['p2b'],
        score1: typeof m['score1'] === 'number' ? m['score1'] : null,
        score2: typeof m['score2'] === 'number' ? m['score2'] : null,
      }));
      const round = { round_no: args['roundNo'], matches, rest_names: args['restNames'] ?? [] };
      const at = this.rounds.findIndex((r) => r['round_no'] === round.round_no);
      if (at >= 0) {
        this.rounds[at] = round;
      } else {
        this.rounds.push(round);
      }
      return;
    }
    if (rpc === 'setResult' || rpc === 'clearResult') {
      const scored = rpc === 'setResult' && typeof args['score1'] === 'number' && typeof args['score2'] === 'number';
      for (const round of this.rounds) {
        for (const match of round['matches'] as Json[]) {
          if (match['id'] === args['matchId']) {
            match['score1'] = scored ? args['score1'] : null;
            match['score2'] = scored ? args['score2'] : null;
          }
        }
      }
    }
  }
}

/** ログイン中のチーム（null は未ログイン）とトークンの有効さ。試験が書き換えてログイン・ログアウトを作る。 */
export interface KitSession {
  team: string | null;
  loggedIn: boolean;
}

/** 1回のページ起動に当たる一式。実の読み取り口（SupabasePracticeStateReader）と実の写し（LocalStoragePracticeStateCache）を使う。 */
export function boot(server: FakeServer, storage: KitStorage, session: KitSession = { team: 'team-1', loggedIn: true }) {
  const executor = {
    run: async <T>(op: (token: AdminToken) => Promise<GatewayResult<T>>): Promise<T> => {
      if (!session.loggedIn) {
        throw new AdminOperationError('NotLoggedIn', { code: 'UNEXPECTED' });
      }
      const result = await op('tok' as AdminToken);
      if (result.ok) {
        return result.value;
      }
      if (result.code === 'TOKEN_INVALID') {
        session.loggedIn = false;
        throw new AdminOperationError('TokenRejected', { code: result.code });
      }
      throw new AdminOperationError(result.code === 'VALIDATION' ? 'Validation' : 'Communication', { code: result.code });
    },
  } as unknown as AuthorizedCommandExecutor;
  let onOnline: () => void = () => undefined;
  const sync = new PracticeSyncService(
    server.gateway(),
    new LocalStoragePracticeQueueStore(storage as Storage),
    executor,
    {
      start: (cb: () => void) => {
        onOnline = cb;
      },
      stop: () => undefined,
    },
    () => () => undefined,
    logger,
  );
  const cache = new LocalStoragePracticeStateCache(storage);
  let counter = 0;
  const workspace = new PracticeRecordWorkspace(
    new SupabasePracticeStateReader(server.transport(), logger, { store: cache, teamId: () => session.team }),
    executor,
    sync,
    {
      today: () => TODAY,
      now: () => new Date('2026-12-07T01:00:00Z'),
      newId: () => {
        counter += 1;
        return `00000000-0000-4000-8000-${String(900 + counter).padStart(12, '0')}`;
      },
    },
    logger,
  );
  return {
    sync,
    workspace,
    cache,
    session,
    backOnline: () => {
      onOnline();
    },
    rounds: new PracticeRecordRoundService(workspace, new PairingPlanner(new SeededPairingRandom(4))),
  };
}

/** 結果なしの1ラウンドをサーバーへ届けた状態を作り、最初の試合の ID を返す。 */
export async function seedRound(server: FakeServer, storage: KitStorage): Promise<string> {
  const kit = boot(server, storage, { team: null, loggedIn: true });
  await kit.workspace.start();
  kit.rounds.createNextRound(2);
  await kit.sync.idle();
  return server.firstMatchId();
}

export function enterScore(workspace: PracticeRecordWorkspace, matchId: string, a: number, b: number): void {
  const result = workspace.apply((record) => {
    const next = record.recordResult(matchId, a, b);
    return next.ok ? { ok: true, value: { record: next.value, operation: { kind: 'setResult', matchId } } } : next;
  });
  expect(result).toEqual({ ok: true });
}

export function scoreOf(workspace: PracticeRecordWorkspace, matchId: string): number | null {
  return workspace.model().record.rounds[0]?.matchById(matchId)?.result.a ?? null;
}

/** 非同期の後始末（送信直後の読み直しなど）が済むまで待つ。 */
export function settle(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}
