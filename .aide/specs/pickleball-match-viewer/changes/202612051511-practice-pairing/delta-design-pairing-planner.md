# 差分設計: 自動ペア決め（`src/domain/practice/pairing-*.ts`）

> メインファイル: [delta-design.md](./delta-design.md) の「新規追加の設計」より分割。すべて**新規追加**。入力・出力の型は [delta-design-practice-domain.md](./delta-design-practice-domain.md)（`RoundPlan`・`MemberId`・`PairKind` など）を参照する。
> 設計の根拠: approach.md 2（乱数を注入できるドメインサービス）。要件: AC-019〜036・AC-077〜088。ドメイン層の規則により、乱数は `PairingRandom` で受け取る（`Math.random` を使わない）。

## 1. ファイル一覧

| ファイル | 型 | 役割 |
|---|---|---|
| `pairing-limits.ts` | 定数 | 探索の上限と重み（下の2章）。1か所に置き、試験が同じ値を参照する |
| `pairing-random.ts` | `PairingRandom`（インターフェース） | `nextInt(maxExclusive: number): number`（0以上 `maxExclusive` 未満の整数。`maxExclusive >= 1`）。実装は運営のインフラ層（`MathPairingRandom`）、試験では種つきの実クラス（`SeededPairingRandom`。`tests/support/`） |
| `pairing-context.ts` | `PairingContext`・`PairingParticipant`・`PairingContextBuilder` | ペア決めの入力（純粋なデータ）。`PracticeSession` から作る |
| `pairing-cost.ts` | `PairingCost` | 費用の組（辞書順）と比較 |
| `pairing-evaluator.ts` | `PairingEvaluator` | 1つの配置（誰がどのコートのどのペアか）の費用を計算する。人数が多くても速いよう、人を0〜n-1の番号に置き換えた表（型付き配列）を使う |
| `pairing-search.ts` | `PairingSearch` | 全探索と山登り（回数上限つき）で、費用が最小の配置を探す |
| `pairing-planner.ts` | `PairingPlanner` | 出場者の候補（①）を決め、探索を呼び、`RoundPlan` を組み立てる。作り直し（別の候補）も担う |

import の向き: `pairing-planner` → `pairing-search` → `pairing-evaluator` → `pairing-cost`・`pairing-context`。`PracticeSession`（集約）は `pairing-*` を import しない。`pairing-context.ts` だけが `PracticeSession` の型を import する（読み取りのみ）。

## 2. 定数（`pairing-limits.ts`）
| 名前 | 値 | 意味・根拠 |
|---|---|---|
| `EXHAUSTIVE_LIMIT` | 200,000 | 配置の総数（出場者の選び方×ペア・コートの割り付け）がこの数以下なら、すべて調べる。8人・2コートは315通り、12人・3コートは155,925通り。条件を満たす配置が存在するなら必ず見つける保証の範囲（AC-020・026・033・087・088 の検証例は4〜8人） |
| `HILL_CLIMB_RESTARTS` | 10 | 全探索できないときの、乱数による初期配置の数 |
| `HILL_CLIMB_STEPS` | 2,500 | 初期配置ごとの改善の試行回数。合計の評価回数の上限は 25,000 回（時間をドメインで読めないため、回数で区切る） |
| `PAIR_REPEAT_WEIGHT` | 8 | 過去に同じペアだった組が再びペアになるとき、1回の繰り返しにつき加える費用。AC-081（同じペアの繰り返し1回は、同じ相手との対戦の繰り返し1回より重い）を満たす |
| `OPPONENT_REPEAT_WEIGHT` | 1 | 過去に対戦した2人が再び敵側になるとき、1回の繰り返しにつき加える費用。1試合に敵側の組が4つあるため、同じ4人の対戦の繰り返しは 4 で、同じペアの繰り返し1回（8）より軽い |
| `MAX_COURT_COUNT` | 25 | コート数の上限（名簿100名の実質上限。`PracticeSession.withCourtCount` が使う） |

## 3. 入力 `PairingContext`（`pairing-context.ts`）

```
interface PairingParticipant {
  readonly id: MemberId;
  readonly gender: 'MALE' | 'FEMALE';              // 未設定は男に置き換え済み（AC-009・027）
  readonly allowedPairKinds: readonly PairKind[];
  readonly avoidPair: readonly MemberId[];          // 相互化済み
  readonly avoidOpponent: readonly MemberId[];      // 相互化済み
  readonly fixedPartner: MemberId | null;           // 相互化済み
}
interface PairingContext {
  readonly participants: readonly PairingParticipant[];       // 名簿の追加順（人の並びの基準）
  readonly courtCount: number;                                // 指定のコート数
  readonly matchupRules: MatchupRules;
  readonly windowGames: ReadonlyMap<number, number>;          // メンバーID.value → 試合数の窓（下記）
  readonly totalGames: ReadonlyMap<number, number>;           // メンバーID.value → これまでの全試合数
  readonly newcomers: readonly MemberId[];                    // 直前のラウンドに参加者でなかった人
  readonly pairCounts: ReadonlyMap<string, number>;           // "小さいID-大きいID" → これまでにペアだった回数
  readonly opponentCounts: ReadonlyMap<string, number>;       // 同上 → これまでに敵側だった回数
  readonly previous: RoundPlan | null;                        // 作り直しのときだけ。直前の配置（これと同じものを避ける）
}
```

### `PairingContextBuilder`
- `static forNextRound(session: PracticeSession): PairingContext`
  - `participants` = `session.participants` の各人（名簿から性別を取り、`effectiveGender` を通す。設定は `session.settings.get(id)`。欠けた参照は作らない）。
  - 履歴 = `session.rounds` のすべて。`previous` = null。
  - `newcomers`: ラウンドがまだ無いときは空（最初のラウンドは全員が同じ状態。AC-012）。あるときは、`session.participants` のうち最新ラウンドの `participants` に含まれない人（遅刻した人・外れて戻った人。AC-079）。
  - `windowGames`: **試合数の窓**（AC-019・AC-080）。`newcomers` が空でないときは窓が新しく始まるため全員0。空のときは、各ラウンド r（0始まり）について「r が最初のラウンド、または r の参加者に r-1 の参加者でない人がいる」を満たす最大の r を窓の開始 s とし、s 以降のラウンドでその人が出場した回数を数える。
  - `totalGames`: 全ラウンドでの出場回数。`pairCounts`・`opponentCounts`: 全ラウンドの試合から数える（ペアAの2人、ペアBの2人は `pairCounts`。A側×B側の4組は `opponentCounts`）。
- `static forRedo(session: PracticeSession): PairingContext | null`: 最新ラウンドを作り直す入力。ラウンドがなければ null。`participants` は**最新ラウンドの `participants`**（作り直しは「同じ参加者」。AC-036）で、名簿に削除済みの人が含まれていても性別は名簿の記録から取り、設定は既定値にする。履歴は最新ラウンドを除いたもの。`newcomers` は最新ラウンドとその1つ前のラウンドの参加者の差（1つ前がなければ空）。`previous` は最新ラウンドの `RoundPlan`。
- テスト観点: 窓の開始（追加なし・追加あり・追加後の外れ・外れて戻る）、最初のラウンドの `newcomers` が空、履歴の数え方、作り直しの履歴から最新を除く。

## 4. 費用 `PairingCost`（`pairing-cost.ts`）と評価 `PairingEvaluator`（`pairing-evaluator.ts`）

### `PairingCost`
- 5つの整数の組を辞書順で比べる。左ほど強い。`type PairingCost = readonly [fixedPair: number, memberSetting: number, matchupKind: number, repeat: number, totalGames: number]`。
- `PairingCost.compare(a, b): number`（負＝a が良い）、`PairingCost.compareConditions(a, b): number`（先頭の3つ＝条件だけを比べる。作り直しの判定用）。固定ペアの片方だけが出場する配置を好む項は設けない（片方が休みでも、残った人が出場から外される理由にしない。AC-085）、`PairingCost.ZERO`、`PairingCost.isPerfect(cost): boolean`（先頭の4つが0＝条件を満たし、重複なし。山登りの早期終了）。
- 意味（AC-034 の順序）:
  1. `fixedPair`: 固定ペアの2人が**ともに出場する**のに同じペアになっていない組の数（AC-032）。片方が休みなら数えない（AC-085）。
  2. `memberSetting`: 人ごとの設定の違反の数。(a) 入ってよいペア種類でないペアに入った人の数（人ごとに1。AC-029）、(b) 「ペアにしない」の2人が同じペアの組の数（AC-030）、(c) 「対戦させない」の2人が同じ試合の敵側の組の数（AC-031）。
  3. `matchupKind`: 禁止（OFF）の対戦種類になった試合の数（AC-025）。
  4. `repeat`: Σ（新しいペアの過去の回数×`PAIR_REPEAT_WEIGHT`）＋Σ（敵側になる組の過去の回数×`OPPONENT_REPEAT_WEIGHT`）（AC-021・081）。
  5. `totalGames`: 出場する人のこれまでの全試合数の合計（同じ条件なら、これまでの試合数が少ない人を出す最後の決め手）。

### `PairingEvaluator`
- `constructor(context: PairingContext)`: 人を0〜n-1の番号に置き換え、型付き配列で次の表を作る: 性別（0=男・1=女）、許可するペア種類のビット（MM=1・FF=2・MX=4）、n×n の「ペアにしない」「対戦させない」の印、固定ペアの相手の番号（なし=-1）、n×n の過去のペア回数・対戦回数、全試合数。
- `evaluate(slots: ArrayLike<number>, matchCount: number): PairingCost`: `slots` は長さ 4×matchCount の人の番号（4つずつが1試合 `[A1,A2,B1,B2]`）。試合数 25（100人）で1回あたり数百回の配列参照で済む。
- `costOfPlan(plan: RoundPlan): PairingCost`: `RoundPlan`（メンバーID）を番号に直して評価する（試験・作り直しの比較用。`plan` の人は `participants` に含まれること）。
- 不変条件・テスト観点: 検証例 AC-087（男4人・固定ペアA・B・Cが「Aとは対戦させない」→ A・B 対 C・D が最小）、AC-088（A の男子ダブルスOFF、全体の MM_FF・MX_MX がOFF → A はミックスの組）、AC-081（ペア繰り返し1回減・対戦繰り返し1回増の候補が良い）。

## 5. 探索 `PairingSearch`（`pairing-search.ts`）
- `constructor(evaluator: PairingEvaluator, random: PairingRandom)`
- `static countArrangements(poolSize: number, pick: number, courts: number): number`: 配置の総数 = C(poolSize, pick) × (4·courts 人を courts 試合に分ける数)。1試合あたり「4人のうち最小番号の人の相棒と相手の組」の選び方 = C(m-1, 3)×3（m は残りの人数）。上限（`EXHAUSTIVE_LIMIT`+1）を超えたら打ち切って返す（大きな数の計算を避ける）。
- `searchExhaustive(input: SearchInput): SearchOutcome`: 出場者の選び方（`pool` から `pick` 人を辞書順に）×配置を、すべて評価する。費用が最小のものを残し、同じ費用の配置が複数あるときは乱数（リザーバー抽出: k 個目の同費用で 1/k の確率で置き換え）で1つ選ぶ。`forbiddenKey` と同じ配置は評価しない。
- `searchHillClimb(input: SearchInput): SearchOutcome`: `HILL_CLIMB_RESTARTS` 回、(1) 出場者を `required` ＋ `pool` から乱数で選び、配置を乱数で並べる、(2) `HILL_CLIMB_STEPS` 回、乱数で「出場者2人の位置の入れ替え」（80%）または「出場者1人と、休みの `pool` の人1人の交代」（20%。`pool` に休みの人がいるとき）を試し、費用が同じか良くなれば採用、悪ければ戻す。(3) 費用が `isPerfect` になったら早期に終える。全体で最良のものを返す。`forbiddenKey` と同じ配置になる手は採用しない。
- `SearchInput = { readonly required: readonly number[]; readonly pool: readonly number[]; readonly pick: number; readonly matchCount: number; readonly forbiddenKey: string \| null }`（番号は `PairingEvaluator` の人の番号）。`SearchOutcome = { readonly slots: readonly number[]; readonly cost: PairingCost } \| null`（`forbiddenKey` を避けると配置が1つも残らないとき null）。
- `static arrangementKey(slots: ArrayLike<number>, matchCount: number): string`: 試合ごとに「ペアAの2人を昇順・ペアBの2人を昇順、2つのペアを昇順」にそろえ、試合を昇順に並べた文字列（コート順・ペアの左右・ペア内の順によらず同じ配置は同じキー）。
- テスト観点: 全探索が最小費用を返す（小さな入力で手計算と一致）、同費用の候補から乱数で選ぶ（種を変えると別の候補が出る）、山登りが早期終了する、上限の回数を超えて評価しない（評価回数の記録で検査）、`forbiddenKey`、`countArrangements`（8人・2コート=315、12人・3コート=155,925、打ち切り）。

## 6. 組み立て `PairingPlanner`（`pairing-planner.ts`）
- `constructor(random: PairingRandom)`
- 型: `PairingFailure = { readonly code: 'NOT_ENOUGH_PARTICIPANTS'; readonly participantCount: number }`、`PairingOutcome = { readonly ok: true; readonly plan: RoundPlan; readonly usedCourts: number } \| { readonly ok: false; readonly failure: PairingFailure }`。
- `plan(context: PairingContext): PairingOutcome`
  1. 参加者数 n が4未満なら `NOT_ENOUGH_PARTICIPANTS`（AC-078。ラウンドは作らない）。
  2. 使うコート数 `c = min(context.courtCount, floor(n/4))`、出場人数 `k = 4c`（AC-077）。
  3. **出場者の候補（①。AC-019・AC-079・AC-080）**: 窓の試合数が最小の人を L（最小+1以上の人を H）とする。`newcomers` が k 人以下なら全員を必須（`required`）、k 人を超えるときは、これまでの全試合数が少ない順（同数なら乱数）に k 人を必須にし、ほかは休みに固定する（出場枠を超える途中参加の扱い。AI決定）。`|L| >= k` なら、必須でない L の人から `pick = k - |required|` 人を選ぶ（H は休み）。`|L| < k` なら L の全員が必須に加わり、不足分を H から選ぶ。これで、どの出場者の選び方でも、ラウンド作成後の窓の試合数の最大と最小の差が1以下に保たれる。
  4. 配置の総数（`PairingSearch.countArrangements`）が `EXHAUSTIVE_LIMIT` 以下なら `searchExhaustive`、超えるなら `searchHillClimb`。
  5. 結果の配置から `RoundPlan` を作る。1試合の4人は `[A1,A2,B1,B2]`。ペア内は名簿順、2つのペアは「名簿順が小さい人を含む方」を A に、試合は「試合内の最小の名簿順」の昇順に並べる（コート1から順。見た目が毎回安定する）。`resting` は参加者のうち出場しない人（名簿順）。
- `redo(context: PairingContext): PairingOutcome`（`context.previous` が非 null のとき。null なら `plan` と同じ）
  1. `plan` と同じ手順で、`forbiddenKey = arrangementKey(previous)` を指定して探索する。
  2. 見つかった配置の費用の先頭3つ（条件）が、`previous` の費用の先頭3つ以下（良いか同じ）なら、その配置を返す（AC-036: 条件を満たす別の候補があるとき、直前と異なる組み合わせになる）。
  3. 別の配置が見つからない、または見つかった配置の条件が悪化するときは、`previous` をそのまま返す（候補が1つしかない、または別の候補が条件を悪化させるとき。AC-036 の「①②を満たす別の候補があるとき」の範囲外）。
- `costOf(context: PairingContext, plan: RoundPlan): PairingCost`: 試験用に、`PairingEvaluator` で評価する。
- 失敗の扱い: ドメインの不変条件違反（`context` の矛盾）は `DomainValidationError`。人数不足は例外にせず `PairingOutcome` で返す。
- 計算量・性能: 評価1回は出場者数（最大100）に比例。評価回数は全探索 ≤ 200,000（出場者12人以下）、山登り ≤ 25,000。100名・25コートで全員が出場する場合は選び方が1通りで、山登りの評価 25,000 回×約400回の配列参照＝約1,000万回で、スマホでも1秒以内の見込み（試験で測る。delta-design-tests.md）。
- テスト観点（固定乱数で決定的に）: AC-019（人数・コート数を変えて複数ラウンドを作り、窓の試合数の差が常に1以下）、AC-022（8人・2コート・条件なし・3ラウンドで、同じ2人が2回ペアにならず、同じ2組が2回対戦しない）、AC-026（男4・女4・2コート・MM_FF・MM_MX・FF_MX をOFF → MM_MM＋FF_FF か MX_MX＋MX_MX）、AC-033（男4人・1コート・MM_MM をOFF でも4人が入る）、AC-077（10人・3コート→2コート・休み2人）、AC-078（3人は失敗）、AC-079・080（5人・1コート・3ラウンド後に1人参加→最初のラウンドで出場、窓の6人の試合数の差が1以下）、AC-087・088、AC-081、AC-085（固定ペアの片方が休み→残った人が条件なしで組まれる）、AC-036（作り直しで別の配置・点数が消える・候補が1つなら同じ）、乱数を変えても保証が崩れない（種を100通り）、性能（100人・25コート）。

## 7. 実装時の補足（変更WF Step10。design-sync-log.md の DS-5）
- `PairingContextBuilder` は、状態を持たない `forNextRound`・`forRedo` の2つを持つ定数オブジェクトで実装した（型と同名。`PairingCost` と同じ流儀）。`pairKey(a, b)`（「小さいID-大きいID」の鍵）を `pairing-context.ts` からエクスポートし、評価・探索が同じ鍵を使う。
- 窓の試合数（`windowGames`）・全試合数（`totalGames`）は、入力の `participants` の人だけを数える（すでに参加者でない人の出場は入れない）。設定の相手・固定ペアは、参加者に含まれる人だけを残す（含まれない固定ペアの相手は null。AC-085 と同じ扱い）。
