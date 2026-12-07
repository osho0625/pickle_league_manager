// 偽 Supabase（試験用）。本番・試験用 Supabase には接続せず、Playwright の route で /rest/v1/ への通信を横取りして JS で返す。
// 判定の元: supabase/migrations/20261205200000_practice_sessions.sql（練習会のRPC5本・補助関数3本）と
//           20261201100200_private_pin_functions.sql（private.check_pin: 連続5回失敗で60秒ロック・name_issue）。
// 運営ページと閲覧ページで同じ状態を共有するため、状態（state）は1つのオブジェクトで、openPage の routeHandlers にこの handler を渡す。
export const FAKE_PIN = 'fake-pin-1234';
const MAX_FAILURES = 5;
const LOCK_SECONDS = 60;
const C_INTEGER = /^-?[0-9]{1,9}$/;
const FORBIDDEN = /[\u0001-\u001F\u007F-\u009F\u00AD\u0600-\u0605\u061C\u06DD\u070F\u08E2\u180E\u200B-\u200F\u2028-\u202E\u2060-\u2064\u2066-\u206F\uFEFF\uFFF9-\uFFFB\u{110BD}\u{110CD}\u{1D173}-\u{1D17A}\u{E0001}\u{E0020}-\u{E007F}<>]/u;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** private.name_issue(text, max, 'event') */
function nameIssue(text, max) {
  if (text === null || text === undefined || text.trim() === '') return 'REQUIRED';
  if ([...text].length > max) return 'TOO_LONG';
  if (FORBIDDEN.test(text)) return 'INVALID_CHAR';
  return null;
}
const isNum = (v) => typeof v === 'number';
const isInt9 = (v) => isNum(v) && C_INTEGER.test(String(v));

/** private.practice_payload_issue の写し。問題なしは null。 */
export function payloadIssue(sessionId, p) {
  const bad = (field, code) => ({ field, code });
  if (p === null || typeof p !== 'object' || Array.isArray(p)) return bad('payload', 'INVALID_FORMAT');
  if (Buffer.byteLength(JSON.stringify(p), 'utf8') > 262144) return bad('payload', 'TOO_LONG');
  if (!isNum(p.schemaVersion) || String(p.schemaVersion) !== '1') return bad('schemaVersion', 'INVALID_FORMAT');
  if (typeof p.id !== 'string' || p.id !== sessionId) return bad('id', 'INVALID_FORMAT');
  if (typeof p.name !== 'string') return bad('name', 'INVALID_FORMAT');
  const ni = nameIssue(p.name, 40);
  if (ni) return bad('name', ni);
  if (typeof p.date !== 'string' || !/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(p.date) || Number.isNaN(Date.parse(p.date + 'T00:00:00Z'))) return bad('date', 'INVALID_FORMAT');
  if (!isNum(p.courtCount) || !C_INTEGER.test(String(p.courtCount))) return bad('courtCount', 'OUT_OF_RANGE');
  if (p.courtCount < 1 || p.courtCount > 25) return bad('courtCount', 'OUT_OF_RANGE');
  if (!Array.isArray(p.members)) return bad('members', 'INVALID_FORMAT');
  if (p.members.length > 300) return bad('members', 'TOO_LONG');
  let active = 0;
  for (const m of p.members) {
    if (m === null || typeof m !== 'object' || !isInt9(m.id) || typeof m.name !== 'string' || typeof m.active !== 'boolean' || !['M', 'F', 'U'].includes(m.gender)) return bad('members', 'INVALID_FORMAT');
    if (m.id < 1) return bad('members', 'OUT_OF_RANGE');
    if (nameIssue(m.name, 20)) return bad('members', 'INVALID_FORMAT');
    if (m.active) active += 1;
  }
  if (active > 100) return bad('members', 'OUT_OF_RANGE');
  if (!Array.isArray(p.rounds)) return bad('rounds', 'INVALID_FORMAT');
  if (p.rounds.length > 100) return bad('rounds', 'TOO_LONG');
  for (const r of p.rounds) {
    if (r === null || typeof r !== 'object' || !Array.isArray(r.matches)) return bad('rounds', 'INVALID_FORMAT');
    if (r.matches.length > 25) return bad('rounds', 'TOO_LONG');
    for (const m of r.matches) {
      if (m === null || typeof m !== 'object') return bad('rounds', 'INVALID_FORMAT');
      for (const pair of [m.a, m.b]) {
        if (!Array.isArray(pair) || pair.length !== 2 || !isInt9(pair[0]) || !isInt9(pair[1])) return bad('rounds', 'INVALID_FORMAT');
      }
      for (const s of [m.scoreA, m.scoreB]) {
        if (s !== undefined && s !== null) {
          if (!isInt9(s)) return bad('rounds', 'INVALID_FORMAT');
          if (s < 0 || s > 99) return bad('rounds', 'OUT_OF_RANGE');
        }
      }
    }
  }
  return null;
}
/** private.practice_score_records の写し。点数が両方入り、4人とも名簿で名前が引ける試合を [A1,A2,B1,B2,点A,点B] にする。 */
export function scoreRecords(p) {
  const nameOf = (id) => p.members.find((m) => m.id === id)?.name ?? null;
  const out = [];
  for (const r of p.rounds) {
    for (const m of r.matches) {
      if (!isNum(m.scoreA) || !isNum(m.scoreB)) continue;
      const names = [m.a[0], m.a[1], m.b[0], m.b[1]].map(nameOf);
      if (names.some((n) => n === null)) continue;
      out.push([...names, m.scoreA, m.scoreB]);
    }
  }
  return out;
}
const dateOnly = (iso) => iso;

/** 状態つきの偽サーバーを作る。 */
export function createFakeSupabase(options = {}) {
  const state = {
    pin: FAKE_PIN,
    failedCount: 0,
    lockedUntil: 0,
    sessions: new Map(), // id -> { id, name, session_date, payload, member_count, round_count, scored_match_count, score_records, created_at, updated_at }
    failAll: false, // true の間は通信失敗（接続不能）を返す
    failPractice: false, // true の間は練習会のRPCだけ通信失敗
    log: [], // { rpc, ok, code }
    hits: 0,
    unhandled: [],
    event: options.event ?? defaultEvent(),
    tick: 0,
  };
  const now = () => new Date(Date.now() + state.tick).toISOString();

  /** private.check_pin */
  function checkPin(pin) {
    const t = Date.now();
    if (state.lockedUntil > t) {
      return { ok: false, code: 'LOCKED', retry_after_seconds: Math.ceil((state.lockedUntil - t) / 1000) };
    }
    if (pin === state.pin) {
      state.failedCount = 0;
      return null;
    }
    const failed = state.failedCount + 1;
    if (failed >= MAX_FAILURES) {
      state.failedCount = 0;
      state.lockedUntil = t + LOCK_SECONDS * 1000;
      return { ok: false, code: 'LOCKED', retry_after_seconds: LOCK_SECONDS };
    }
    state.failedCount = failed;
    return { ok: false, code: 'PIN_INVALID', remaining_attempts: MAX_FAILURES - failed };
  }
  function insertSession(id, payload, skipUpdatedAtTick) {
    const existed = state.sessions.has(id);
    const records = scoreRecords(payload);
    const members = payload.members.filter((m) => m.active).length;
    const at = now();
    const prev = state.sessions.get(id);
    state.sessions.set(id, {
      id, name: payload.name, session_date: payload.date, payload, member_count: members, round_count: payload.rounds.length,
      scored_match_count: records.length, score_records: records, created_at: prev?.created_at ?? at, updated_at: at,
    });
    state.tick += 1; // 同じ時刻にならないよう1ms進める
    void skipUpdatedAtTick;
    return !existed;
  }
  const rpc = {
    list_practice_sessions() {
      const rows = [...state.sessions.values()].sort((a, b) => (a.session_date < b.session_date ? 1 : a.session_date > b.session_date ? -1 : a.updated_at < b.updated_at ? 1 : -1)).slice(0, 200);
      return { api_version: 1, sessions: rows.map((s) => ({ id: s.id, name: s.name, date: dateOnly(s.session_date), member_count: s.member_count, round_count: s.round_count, scored_match_count: s.scored_match_count, updated_at: s.updated_at })) };
    },
    get_practice_session(a) {
      const s = state.sessions.get(a.p_session_id);
      return { api_version: 1, session: s ? { id: s.id, name: s.name, date: s.session_date, updated_at: s.updated_at, payload: s.payload } : null };
    },
    get_practice_records() {
      const rows = [...state.sessions.values()].sort((a, b) => (a.session_date < b.session_date ? -1 : a.session_date > b.session_date ? 1 : a.updated_at < b.updated_at ? -1 : a.updated_at > b.updated_at ? 1 : a.id < b.id ? -1 : 1));
      return { api_version: 1, records: rows.flatMap((s) => s.score_records) };
    },
    admin_upload_practice_session(a) {
      const pinResult = checkPin(a.p_pin);
      if (pinResult) return pinResult;
      if (a.p_session_id == null || a.p_payload == null) return { ok: false, code: 'VALIDATION', issues: [{ field: 'payload', code: 'REQUIRED' }] };
      const issue = UUID.test(String(a.p_session_id)) ? payloadIssue(a.p_session_id, a.p_payload) : { field: 'id', code: 'INVALID_FORMAT' };
      if (issue) return { ok: false, code: 'VALIDATION', issues: [issue] };
      if (!state.sessions.has(a.p_session_id) && state.sessions.size >= 500) return { ok: false, code: 'LIMIT_EXCEEDED', max: 500 };
      const created = insertSession(a.p_session_id, a.p_payload);
      return { ok: true, created, scored_match_count: state.sessions.get(a.p_session_id).scored_match_count };
    },
    admin_delete_practice_session(a) {
      const pinResult = checkPin(a.p_pin);
      if (pinResult) return pinResult;
      if (a.p_session_id == null) return { ok: false, code: 'VALIDATION', issues: [{ field: 'sessionId', code: 'REQUIRED' }] };
      return { ok: true, deleted: state.sessions.delete(a.p_session_id) };
    },
    // --- 交流戦側（既存RPCの応答の形に合わせた最小限） ---
    get_snapshot(a) {
      const e = state.event;
      if (!e) return { api_version: 1, current_event_id: null, event: null, roster: { members: [], absent: [] }, matches: [] };
      void a;
      return {
        api_version: 1, current_event_id: e.id,
        event: { id: e.id, name: e.name, team1_name: e.team1_name, team2_name: e.team2_name, start_time: e.start_time, match_minutes: e.match_minutes, court_count: e.court_count, current_round: e.current_round, round_count: e.round_count, revision: e.revision, updated_at: e.updated_at, matches_updated_at: e.matches_updated_at },
        roster: { members: e.members, absent: [] },
        matches: e.matches,
      };
    },
    admin_verify_pin(a) {
      return checkPin(a.p_pin) ?? { ok: true };
    },
    admin_set_current_round(a) {
      const p = checkPin(a.p_pin);
      if (p) return p;
      state.event.current_round = a.p_round;
      touch();
      return { ok: true };
    },
    admin_rename_slot(a) {
      const p = checkPin(a.p_pin);
      if (p) return p;
      const m = state.event.matches.find((x) => x.round === a.p_round && x.court === a.p_court);
      if (!m) return { ok: false, code: 'NOT_FOUND' };
      m.slots[a.p_position] = a.p_name;
      touch(true);
      return { ok: true };
    },
    admin_rename_member(a) {
      const p = checkPin(a.p_pin);
      if (p) return p;
      const m0 = state.event.matches.find((x) => x.round === a.p_round && x.court === a.p_court);
      if (!m0) return { ok: false, code: 'NOT_FOUND' };
      const old = m0.slots[a.p_position];
      const targets = [];
      for (const m of state.event.matches) {
        m.slots.forEach((s, i) => {
          const hit = a.p_scope === 'SLOT' ? m === m0 && i === a.p_position : s === old && (a.p_scope === 'ALL' || m.round >= a.p_round);
          if (hit) targets.push({ m, i });
        });
      }
      for (const { m, i } of targets) m.slots[i] = a.p_name;
      const added = !state.event.members.includes(a.p_name);
      if (a.p_scope !== 'SLOT' || !state.event.matches.some((x) => x.slots.includes(old))) state.event.members = state.event.members.map((n) => (n === old ? a.p_name : n));
      touch(true);
      return { ok: true, name: old, new_name: a.p_name, scope: a.p_scope, slots: targets.map(({ m, i }) => ({ round: m.round, court: m.court, position: i })), previous_absent_from_round: null, roster_added: false && added, roster_removed_index: null, absent_recorded: false };
    },
    admin_update_event_settings(a) {      const p = checkPin(a.p_pin);
      if (p) return p;
      Object.assign(state.event, { name: a.p_name, team1_name: a.p_team1_name, team2_name: a.p_team2_name, start_time: `${a.p_start_time}:00`, match_minutes: a.p_match_minutes, court_count: a.p_court_count });
      touch();
      return { ok: true };
    },
    admin_import_match_table(a) {
      const p = checkPin(a.p_pin);
      if (p) return p;
      state.event.matches = a.p_matches;
      state.event.round_count = Math.max(0, ...a.p_matches.map((m) => m.round));
      if (a.p_roster?.members) state.event.members = a.p_roster.members;
      touch(true);
      return { ok: true, round_count: state.event.round_count, current_round_reset: false, roster_count: state.event.members.length };
    },
  };
  function touch(matches) {
    state.event.revision += 1;
    state.event.updated_at = now();
    if (matches) state.event.matches_updated_at = now();
  }
  const cors = (route) => ({
    'access-control-allow-origin': route.request().headers()['origin'] ?? '*',
    'access-control-allow-headers': route.request().headers()['access-control-request-headers'] ?? '*',
    'access-control-allow-methods': 'GET,POST,OPTIONS',
    'access-control-max-age': '0',
  });
  /** openPage の routeHandlers に渡す関数。扱ったら true。 */
  async function handler(route) {
    const request = route.request();
    const url = new URL(request.url());
    if (!url.pathname.startsWith('/rest/v1/')) return false;
    state.hits += 1;
    if (state.delay && request.method() !== 'OPTIONS') await new Promise((r) => setTimeout(r, state.delay));
    if (request.method() === 'OPTIONS') {
      await route.fulfill({ status: 204, headers: cors(route) });
      return true;
    }
    const json = (status, body) => route.fulfill({ status, headers: { ...cors(route), 'content-type': 'application/json' }, body: JSON.stringify(body) });
    const rpcName = url.pathname.startsWith('/rest/v1/rpc/') ? url.pathname.slice('/rest/v1/rpc/'.length) : null;
    const practice = rpcName !== null && /practice/.test(rpcName);
    if (state.failAll || (state.failPractice && practice)) {
      state.log.push({ rpc: rpcName ?? url.pathname, ok: false, code: 'NETWORK' });
      await route.abort('failed');
      return true;
    }
    if (rpcName !== null) {
      const fn = rpc[rpcName];
      if (!fn) {
        state.unhandled.push(rpcName);
        await json(404, { code: 'PGRST202', message: `fake: unknown rpc ${rpcName}`, details: null, hint: null });
        return true;
      }
      let args = {};
      try { args = request.postData() ? JSON.parse(request.postData()) : {}; } catch { args = {}; }
      const result = fn(args);
      state.log.push({ rpc: rpcName, ok: result?.ok ?? true, code: result?.code ?? null });
      await json(200, result);
      return true;
    }
    if (url.pathname === '/rest/v1/events') {
      const e = state.event;
      const rows = e ? [{ id: e.id, name: e.name, updated_at: e.updated_at, matches_updated_at: e.matches_updated_at, round_count: e.round_count, created_at: e.updated_at }] : [];
      await json(200, rows);
      return true;
    }
    if (url.pathname === '/rest/v1/app_state') {
      const one = { current_event_id: state.event?.id ?? null };
      const single = (request.headers()['accept'] ?? '').includes('vnd.pgrst.object');
      await json(200, single ? one : [one]);
      return true;
    }
    state.unhandled.push(url.pathname);
    await json(404, { code: 'PGRST205', message: `fake: unknown ${url.pathname}` });
    return true;
  }
  return {
    state,
    handler,
    /** PIN を通さず練習会を直接入れる（試験の準備）。payload は保存形式 v1。 */
    seed(payload) { return insertSession(payload.id, payload); },
    reset() { state.sessions.clear(); state.failedCount = 0; state.lockedUntil = 0; state.failAll = false; state.failPractice = false; state.log.length = 0; },
  };
}

/** 既定の交流戦イベント（8人・2コート・3ラウンド・現在ラウンド1）。 */
export function defaultEvent() {
  const members = ['あ一', 'い二', 'う三', 'え四', 'お五', 'か六', 'き七', 'く八'];
  const matches = [];
  for (let r = 1; r <= 3; r += 1) {
    const rot = [...members.slice(r - 1), ...members.slice(0, r - 1)];
    matches.push({ round: r, court: 'A', slots: rot.slice(0, 4) }, { round: r, court: 'B', slots: rot.slice(4, 8) });
  }
  const at = '2026-12-07T01:00:00.000Z';
  return { id: '0a0a0a0a-0a0a-4a0a-8a0a-0a0a0a0a0a0a', name: '試験用交流戦', team1_name: 'チームA', team2_name: 'チームB', start_time: '10:00:00', match_minutes: 15, court_count: 2, current_round: 1, round_count: 3, revision: 1, updated_at: at, matches_updated_at: at, members, matches };
}

/** 練習会の保存形式 v1（payload）を作る。rounds: [{ matches: [[a1,a2,b1,b2,scoreA,scoreB], ...] }]。members は [[id,name,gender?]]。 */
export function makePayload({ id, name, date, members, rounds, courtCount = 2 }) {
  const ms = members.map(([mid, mname, gender = 'M']) => ({ id: mid, name: mname, gender, active: true }));
  const all = ms.map((m) => m.id);
  return {
    schemaVersion: 1, id, name, date, courtCount, members: ms, nextMemberId: Math.max(...all) + 1, participants: all,
    matchupRules: { MM_MM: true, FF_FF: true, MX_MX: true, MM_FF: true, MM_MX: true, FF_MX: true }, memberSettings: [],
    rounds: rounds.map((r, i) => {
      const used = r.matches.flatMap((m) => m.slice(0, 4));
      return {
        number: i + 1, participants: all, resting: r.resting ?? all.filter((x) => !used.includes(x)),
        matches: r.matches.map((m, c) => ({ court: c + 1, a: [m[0], m[1]], b: [m[2], m[3]], scoreA: m[4] ?? null, scoreB: m[5] ?? null })),
      };
    }),
  };
}
