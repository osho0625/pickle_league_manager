# 差分設計: インフラ層とポート（練習の読み取り・端末内保存・アップロード・CSV・乱数）

> メインファイル: [delta-design.md](./delta-design.md) の「新規追加の設計」より分割。すべて**新規追加**。既存のインフラクラス（`SupabaseEventRepository`・`SnapshotMapper`・`SupabaseAdminCommandGateway`・`AdminRpcResultMapper`・`ImportTextDecoder` ほか）は変更せず、再利用する（`executeReadQuery`・`SupabaseErrorTranslator`・`json-reader.ts`・`ImportTextDecoder`）。
> import の規則（ESLint）: `infrastructure/supabase/` は `@/domain/`・`@/shared/`・`@supabase/supabase-js` だけ。`infrastructure/admin/` は `@/domain/`・`@/shared/`・`@/application/admin/ports/`・`@/infrastructure/admin/`・`@/infrastructure/supabase/supabase-error-translator`・`@supabase/supabase-js`。
> 失敗の扱い: ログに名前・PIN・JSON 本文を出さない（種別・コード・件数だけ）。通信の失敗は `DataAccessError`（読み取り）または失敗の値（アップロード・端末内保存）に変換する。

## 1. ドメインのポート `PracticeSessionRepository`（`src/domain/ports/practice-session-repository.ts`）
```
interface PracticeSessionRepository {
  listSessions(): Promise<PracticeSessionSummary[]>;            // アップロード済みの練習会（最新200件。日付の新しい順）
  loadSession(id: PracticeSessionId): Promise<PracticeSession | null>;   // 1件の本体。無ければ null
  loadScoredRecords(): Promise<ScoredMatchRecord[]>;            // 通算成績の元データ（点数が両方入った試合。全練習会分）
}
```
- 全メソッドは失敗時に `DataAccessError` で reject する（`EventRepository` と同じ流儀）。運営ページ（アップロード済みの一覧・読み込み）と閲覧ページ（一覧・日別・通算）の両方が使う。

## 2. `SupabasePracticeSessionRepository`（`src/infrastructure/supabase/supabase-practice-session-repository.ts`）
- `constructor(client: SupabaseClient, mapper: PracticeSessionMapper, translator: SupabaseErrorTranslator, options: { requestTimeoutMs: number })`
- `listSessions()`: `client.rpc('list_practice_sessions')` を `executeReadQuery` で実行し、`mapper.toSummaries(data)`。
- `loadSession(id)`: `client.rpc('get_practice_session', { p_session_id: id.value })` → `mapper.toSession(data)`（`session` が null なら null）。
- `loadScoredRecords()`: `client.rpc('get_practice_records')` → `mapper.toRecords(data)`。
- RPC 名は `admin_` で始めない（閲覧ページのバンドルの検査 `\badmin_[a-z_]+` に掛からない）。権限は公開キー（`anon`）の実行。

### `PracticeSessionMapper`（`practice-session-mapper.ts`。純粋）
- `toSummaries(data: unknown): PracticeSessionSummary[]`: `{ api_version: 1, sessions: [{ id, name, date, member_count, round_count, scored_match_count, updated_at }] }` を読む。`json-reader.ts` の `asRecord`・`asArray`・`asString`・`asInteger`・`asDate` を使い、`PracticeSessionId.of`・`PracticeSessionName.parse`・`PracticeDate.parse` で検証する。形式不正は `DataAccessError('Unexpected')`（原因に位置だけ。値は含めない）。`api_version` が1でなければ `DataAccessError('Unexpected')`（`SnapshotMapper` と同じ扱い。画面は「ページを再読み込みしてください」）。
- `toSession(data: unknown): PracticeSession | null`: `{ api_version: 1, session: null | { id, name, date, updated_at, payload } }`。`payload` を `PracticeSessionJson.fromJson` で復元（失敗は `DataAccessError('Unexpected')`）。復元した練習会の ID が `session.id` と異なるときも `Unexpected`。
- `toRecords(data: unknown): ScoredMatchRecord[]`: `{ api_version: 1, records: [[a1, a2, b1, b2, scoreA, scoreB], …] }`。名前は文字列、点数は0〜99の整数。範囲外の行は読み込み全体を失敗にせず、**その行だけ捨てる**（通算を壊さない。捨てた件数をログに出す）。

## 3. 運営のインフラ（`src/infrastructure/admin/`）

### `LocalStoragePracticeSessionStore`（`local-storage-practice-session-store.ts`）— `PracticeSessionStore` の localStorage 実装
- `constructor(storage: Storage | null, logger: Logger)`（取得時に例外が出る環境では呼び出し側が null を渡す。`LocalStorageNameStore` と同じ）。
- キー（版数つき。既存の `pickle.viewer.*`・`pickle.admin.*` と衝突しない接頭辞。approach.md 5）:
  - 一覧と最後に開いた練習会: `pickle.practice.index.v1`＝`{ "schemaVersion": 1, "lastOpenedId": "<uuid>"|null, "entries": [{ "id", "name", "date", "memberCount", "roundCount", "scoredMatchCount", "savedAt": "<ISO>"|null }] }`
  - 練習会の本体: `pickle.practice.session.<練習会ID>.v1`＝`PracticeSessionJson.toText` の文字列（アップロードと同じ形式）
- `list()`: 一覧を読み、日付の新しい順（同じ日は `savedAt` の新しい順）で返す。一覧が壊れている（JSON として読めない・形が違う）ときは、空の一覧として扱いログに警告を出す（本体は消さない）。保存領域がないときは `UNAVAILABLE`。
- `load(id)`: 本体を読み `PracticeSessionJson.parseText` で復元。キーがなければ `NOT_FOUND`、読めなければ `CORRUPT`。
- `save(session, savedAt)`: ①本体を `setItem` ②**保存の時点の一覧を読み直して**、該当項目だけを置き換え（なければ追加）、`lastOpenedId` を更新して `setItem`（読み取りと書き込みの間に他のタブが加えた項目を消さないため。複数タブの同時使用。AC-099）。例外は種別に分類する: `QuotaExceededError`（名前・コード22・1014）は `QUOTA`、保存領域なしは `UNAVAILABLE`、その他は `FAILED`。どれも例外を送出せず値で返す。**毎回、その練習会の本体全体を書く**（最後に保存した内容が残る。AC-099。他タブ・他端末の変更の検知・統合はしない）。
- `markOpened(id)`・`lastOpenedId()`: 一覧の `lastOpenedId` を更新・読み取り。
- 容量: 1練習会は数十KB（名簿100名＋ラウンド20程度で約50KB）。複数の練習会を残せる（AC-110）が、超えたときは `QUOTA` を返して画面に知らせる（AC-098）。端末内の練習会を消す専用の操作は設けない（YAGNI。必要ならブラウザのサイトデータの削除で消える）。
- 試験: 実ブラウザ（実際の `localStorage`・容量超過は `tests/support/storage-quota.ts` の既存の方法）。

### `SupabasePracticeUploadGateway`（`supabase-practice-upload-gateway.ts`）— `PracticeUploadGateway` の実装
- `constructor(client: SupabaseClient, mapper: PracticeUploadResultMapper, translator: SupabaseErrorTranslator, logger: Logger, options: { requestTimeoutMs: number })`
- `upload(pin, session)`: `client.rpc('admin_upload_practice_session', { p_pin: pin, p_session_id: session.id.value, p_payload: PracticeSessionJson.toJson(session) })` を、タイムアウト（15秒。既存の書き込みと同じ）つきで実行。応答は `mapper.toUploadResult(data)`。通信・HTTP の失敗は `translator.translate` の種別から `COMMUNICATION`／`TIMEOUT`／`SERVICE_UNAVAILABLE`／`UNEXPECTED` に変換する（`SupabaseAdminCommandGateway` の `CODE_OF_KIND` と同じ対応）。例外を送出しない。**PIN・本文をログに出さない**。
- `remove(pin, id)`: `client.rpc('admin_delete_practice_session', { p_pin: pin, p_session_id: id.value })`。同様。

### `PracticeUploadResultMapper`（`practice-upload-result-mapper.ts`。純粋）
- `toUploadResult(data: unknown): PracticeUploadResult<{ created: boolean }>`、`toRemoveResult(data: unknown): PracticeUploadResult<{ deleted: boolean }>`。応答の形（`{ ok: true, created: boolean }`・`{ ok: true, deleted: boolean }`・`{ ok: false, code, remaining_attempts?, retry_after_seconds? }`）を読み、既知のコード以外・形の不正は `UNEXPECTED`。既知のコードは `PIN_INVALID`・`LOCKED`・`PIN_NOT_SET`・`VALIDATION`・`LIMIT_EXCEEDED`。
- 変更理由: `AdminRpcResultMapper` は `GatewayErrorCode` を網羅する `Record` で作られており、新しいコードを足すと既存の型検査・分岐が壊れる。別のマッパーを作り、既存を変更しない。

### `TextDecoderRosterCsvReader`（`text-decoder-roster-csv-reader.ts`）— `RosterCsvReader` の実装
- `constructor(decoder: ImportTextDecoder, options: { maxBytes: number })`（`maxBytes` の既定は 1MB＝1,048,576）。
- `read(bytes)`: `bytes.byteLength` が上限を超えたら `TOO_LARGE`。`decoder.decode(bytes)` が null（UTF-8 でも Shift_JIS でも読めない、または環境が Shift_JIS 非対応）なら `UNREADABLE`。成功なら `{ ok: true, text }`（UTF-8 の BOM は `TextDecoder` が除く）。AC-071（UTF-8 と Shift_JIS で同じ名簿）。
- 試験: 実ブラウザで、実際のバイト列（UTF-8 と Shift_JIS で保存した同じ内容）を読む（既存の `ImportTextDecoder` の試験と同じ方法）。

### `MathPairingRandom`（`math-pairing-random.ts`）— `PairingRandom` の実装
- `nextInt(maxExclusive: number): number`: `Math.floor(Math.random() * maxExclusive)`。`maxExclusive` が1以上の整数でなければ `RangeError`。ドメイン層の外（インフラ）に置く（ESLint のドメインの `Math.random` 禁止）。試験では `tests/support/seeded-pairing-random.ts` の `SeededPairingRandom`（同じ種から同じ列を返す実クラス。線形合同法）を使う。

## 4. テスト用の実クラス（`tests/support/`）
- `SeededPairingRandom`（種つきの `PairingRandom`）、`InMemoryPracticeSessionStore`（`PracticeSessionStore` の実装。メモリ上の `Map` に保存し、失敗を注入できる `failNext(reason)` を持つ。ダミーでなく実際に保存・復元する）、`RecordingPracticeUploadGateway`（`PracticeUploadGateway` の実装。呼ばれた引数を記録し、固定の応答を返す。ネットワークは使わない）、`InMemoryPracticeSessionRepository`（`PracticeSessionRepository` の実装。メモリ上の練習会と記録を返す）。これらは「接続できない相手」ではなく、振る舞いを持つ実クラスである（layered-architecture.md「テスト用ダミー実装の設計方針」と同じ流儀。実サービスとの確認は統合試験）。

## 5. 実装時の補足（変更WF Step10。design-sync-log.md の DS-7）
- `InMemoryPracticeSessionStore` は `failNext` の理由に `QUOTA`・`UNAVAILABLE`・`FAILED` を受け、`setUnavailable(boolean)`（保存領域なし）と `corrupt(id)`（保存済みの本体を壊す）を持つ。
- `InMemoryPracticeSessionRepository` は `put`・`delete`、呼び出し回数 `callCounts`、`failNext(method, error)`、`holdNext(method)`（次の1回の応答を解除関数を呼ぶまで保留。応答の順序を試験で決める）を持つ。通算の元データは練習会の点数入りの試合から作る。
