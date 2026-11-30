# Supabase 無料枠の制限と「今ここ」同期方式

## 調査概要
- 調査対象: Supabase Free プランの制限（DB容量・API・Realtime同時接続数・停止ポリシー）と、Realtime / ポーリングによる「今ここ」同期
- 調査日: 2026-11-30
- 調査の背景: 企画書 2.3（現在ラウンドの全員反映）、2.7（保存）、3.5（運用コスト0円）、3.6（実現性）の裏付け。想定規模は最大40名＋運営数名

## 調査結果

### 実現可能性: 可能（Free プランの範囲に収まる）

### 無料枠の主な数値（出典: pricing / realtime limits）
| 項目 | Free の値 | 本件の想定 | 判定 |
|---|---|---|---|
| 費用 | $0/月 | 0円 | 適合 |
| DBサイズ | 500 MB | 1イベント=ラウンド約14×コート6=約84行＋名簿数十行。1年分でも数MB | 余裕あり（試算） |
| APIリクエスト | 無制限（Unlimited API requests） | 閲覧時の再取得・ポーリング | 余裕あり |
| Egress | 5 GB/月 | 画面1回あたり数十KB×40名×数回/イベント | 余裕あり（試算） |
| Realtime 同時接続 | 200 | 最大約50（40名＋運営） | 余裕あり |
| Realtime メッセージ/月 | 200万 | 試算: 1回の変更を40人に配信=40メッセージ。1イベントで変更100回でも約4,000 | 余裕あり（試算） |
| Realtime メッセージ/秒 | 100 | 変更は人手操作で毎秒数件以下 | 余裕あり |
| Realtime ペイロード | 256 KB | 数KB | 余裕あり |
| プロジェクト数 | 2つまで（アクティブ） | 1 | 適合 |
| プロジェクト停止 | 1週間の低活動で停止される | 交流戦の間隔が1週間を超えると停止の可能性 | **要運用対策**（下記） |
| バックアップ | Free はダウンロード不可（自動バックアップなし） | 試合表はCSV/xlsxの元ファイルが残る | 運用でカバー |

### プロジェクト停止ポリシー
- 「Free projects are paused after 1 week of inactivity」（pricing）。「We may pause applications on the Free Plan that exhibit low activity in a 7-day period」（production checklist）。ダッシュボードから復旧できる。Pro にすれば停止しない（本件では採用しない）。
- 対策案（企画書で採用）: 交流戦の前日までに運営が閲覧ページを開いて動作確認する運用チェックリスト。自動ping は採用しない（YAGNI）。「低活動」の厳密な判定基準は公式ページで確認できなかった。

### 「今ここ」同期の方式比較
| 方式 | 仕組み | 長所 | 短所 |
|---|---|---|---|
| A. Realtime（Postgres Changes） | テーブル変更をWebSocketで購読。テーブルを `supabase_realtime` publication に追加し、RLS の SELECT ポリシーで閲覧を許可 | 即時反映。実装が少ない | スマホのバックグラウンドで接続が切れる。購読者ごとに権限チェックが走る（スケールは購読者数に比例） |
| B. ポーリング | 一定間隔で SELECT する | 単純で切断に強い | 反映が間隔分遅れる。リクエスト増（ただし API は無制限） |
| C. 併用（採用案） | Realtime を主、30秒ポーリングと画面復帰時の再取得を保険にする | 即時性と堅牢性の両立 | 実装が少し増える |

- Postgres Changes の公式ベンチマーク（Micro、RLSあり）: 500クライアント・30変更/秒でも p95 228ms。本件（約50クライアント・変更は人手操作）は大きく下回る。
- 補足: Postgres Changes は「購読者×変更数」のメッセージを生む。試合表の一括アップロード（約84行のINSERT）を行頻度で通知すると多数のメッセージになるため、設計WFで「events の revision 列を更新し、クライアントは revision の変化で再取得する」方式（revision方式）を検討する。
- DELETE イベントには RLS が適用されない（公式の注意）。本件は試合表を置換するため、DELETE を通知源にしない設計にする。

## 推奨事項
- Supabase Free プランを採用する（運用コスト0円を満たす）。
- 同期は C（Realtime＋30秒ポーリング＋画面復帰時の再取得）。反映遅延の許容は最大30秒（企画書の成功基準 S3）。
- ブラウザには新方式の公開キー `sb_publishable_...` を使う。公式は anon / service_role キーを2027年初頭に非推奨とすると記載している。
- 未確認事項: スマホブラウザ（iOS Safari 等）でのバックグラウンド時の Realtime 切断挙動は、公式ページでは確認できなかった。設計・実装WFで実機確認する（併用方式により影響を緩和済み）。

## 情報源
- https://supabase.com/pricing （Free: 500MB、API無制限、1週間低活動で停止、2プロジェクト、Realtime 200接続・200万メッセージ/月・256KB）
- https://supabase.com/docs/guides/realtime/limits （Free: 同時接続200、メッセージ100/秒、ペイロード256KB）
- https://supabase.com/docs/guides/realtime/postgres-changes （publication・RLS・DELETEの注意・スケーリング表）
- https://supabase.com/docs/guides/deployment/going-into-prod （Free の停止・バックアップ非提供）
- https://supabase.com/docs/guides/platform/billing-faq （無料プロジェクトは2つ、停止中は課金なし）
- https://supabase.com/docs/guides/api/api-keys （publishable key / anon・service_role の非推奨）
