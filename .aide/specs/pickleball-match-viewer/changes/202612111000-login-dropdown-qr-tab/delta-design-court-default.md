# 差分設計: 練習のコート数の初期値を常に3にする

> メインファイル: [delta-design.md](./delta-design.md) の「修正対象の差分設計」より分割。対応する要求: REQ-C-002（AC-013〜AC-017）。組み合わせの作り方（優先順位・条件・途中参加・試合数・履歴の使い方）と作成済みのラウンドは変えない（AC-017）。

## 設計判断
- **DD-CT-1 初期値は定数 `DEFAULT_COURT_COUNT = 3`**。端末に保存しない（I-5）。再読み込み・ログアウト・再ログインで3に戻る。運営が入力欄を変えた値は `ui.practice.courtCountInput` に保持され、画面の描き直しでは3に戻らない（AC-016。現在の仕組み: 入力時に `handlePracticeInput` が値を保持し、空のときだけ既定を出す）。
- **DD-CT-2 「足りないときは組める数だけ使う」はペア決め側が既にしている**（approach.md 3）。`PairingPlanner` は使うコート数を `min(コート数, 参加者数 ÷ 4 の切り捨て)` にする。したがって初期値が3で参加者が8人のとき、2コートで組む（AC-014）。**実装時に、この振る舞いが実際にそうであることを試験で確認する**（8人・初期値 → 2コート、5人 → 1コート、12人以上 → 3コート、3人 → 組まずに人数不足の知らせ）。（読んで確認した事実: `pairing-planner.ts` 84行目が `matchCount = Math.min(context.courtCount, Math.floor(count / PLAYERS_PER_MATCH))`。`practice-record-round-service.ts` の `createNextRound(courtCount)` は `record.appendRound(plan, today, courtCount, ids)` に入力のコート数をそのまま渡すため、記録される `court_count` は「入力した数（3）」で、組んだ試合数より大きくなりうる。従来も運営が大きい数を入れたときに同じ状態になる既存の挙動で、表示・DB の検査に影響しないことを実装時の試験で確認する。）もし `PairingPlanner` の外で `courtCount` の上限が検査されていて拒否される場合は、設計書の不備として差分設計の fix に戻す。
- **DD-CT-3 入力欄の範囲検査（1〜25・整数）は変えない**。空欄は「初期値（3）」として扱う（現在は「参加者数からの既定」として扱っていた）。

## 1. 既存変更: `src/presentation/admin/render-practice-play.ts`
- **before**: `defaultCourtCount(participantCount: number): number`（`min(25, max(1, floor(参加者数 / 4)))`）を export。`renderCourtCount(participantCount, ui)` は入力が空のとき `String(defaultCourtCount(participantCount))` を `value` に入れる。`renderPlay` は `participantCount` を渡す。
- **after**: `export const DEFAULT_COURT_COUNT = 3;` を足し、`defaultCourtCount` を**削除**する。`renderCourtCount(ui)` は入力が空のとき `String(DEFAULT_COURT_COUNT)`。`MIN_PARTICIPANTS`・`MAX_COURTS`・「参加者が4人未満のため…」の案内は維持。
- **理由**: DD-CT-1。参加者数に関わらず常に3（AC-013）。
- **シグネチャ変更の呼び出し元**: `defaultCourtCount` を import しているのは `handler-practice-play.ts`（`courtCountOf`）と試験（`render-practice-play.browser.test.ts` ほか。Step6 で全件検索）。

## 2. 既存変更: `src/presentation/admin/handler-practice-play.ts`
- **before**: `courtCountOf(ctx)` は入力が空のとき `defaultCourtCount(参加者数)` を返す。
- **after**: 入力が空のとき `DEFAULT_COURT_COUNT` を返す（`defaultCourtCount` の import を `DEFAULT_COURT_COUNT` に）。範囲検査（`courtCountValid`）・`startRound`・`redoRound` は変えない。
- **理由**: DD-CT-1。AC-014・015。

## 3. 試験の観点（`tests/presentation/admin/` の既存試験の期待値の更新と追加）
- 初期値: 参加者0人・1人・4人・8人・12人・30人のいずれでも、入力欄の初期値は `3`（AC-013）。
- 「次の試合を組む」: 初期値のまま 12人 → 3コート、8人 → 2コート、5人 → 1コート、3人 → 組まず「人数が足りない」（AC-014）。
- 入力欄を `5` に変えて 20人 → 5コート。変えた値が 参加者数÷4 を超えるとき（8人で `5`）は2コート（AC-015）。範囲外（`0`・`26`・`1.5`）は従来どおり受け付けず理由を示す。
- 入力欄を `5` に変えたあと、他の操作（名簿の参加の切替・同期による描き直し）で値が `3` に戻らない（AC-016）。
- 再読み込み相当（`ui` の作り直し）で `3` に戻る（I-5）。

