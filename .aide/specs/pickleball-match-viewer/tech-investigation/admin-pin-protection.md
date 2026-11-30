# 運営PIN保護の方式（RLS＋公開キー前提）

## 調査概要
- 調査対象: 公開キーがブラウザに露出する前提で、運営PINを安全に検証し、書き込みを運営だけに限定する方法
- 調査日: 2026-11-30
- 調査の背景: 企画書 2.5（PIN保護）。GitHub Pages の静的フロントにはサーバーが無く、フロントのコードに PIN や秘密を埋め込むと誰でも読める

## 調査結果

### 実現可能性: 可能（Supabase 標準機能のみ。追加サーバー不要）

### 前提（公式の記述）
- 公開キー（publishable key。旧 anon）は「誰でも取得できる」ことが前提。RLS が許す範囲にしか届かない。secret key / service_role は RLS を無視するため、ブラウザには絶対に置かない。
- テーブルを RLS なしで公開すると、grant のある役割は読み書きできる。RLS を有効にし、不要な grant を revoke する（adding policies doesn't remove grants）。
- `SECURITY DEFINER` 関数は作成者（postgres）の権限で動き RLS を無視する。関数は既定で anon を含む全ロールが実行できるため、関数内でチェックする。`set search_path = ''` を付け、スキーマ名を明示する。

### 採用方式（推奨）
1. 全テーブルで RLS を有効化。anon には SELECT のみ grant（閲覧用ポリシー `using (true)`）。INSERT/UPDATE/DELETE の grant は anon から revoke する。
2. 書き込みは、運営用の RPC（`SECURITY DEFINER`、`search_path = ''`）だけが行う。例: 試合表の置換、名前修正、OPEN設定、休憩者の割当、設定変更、現在ラウンド切替、現在イベント選択。各 RPC は引数に PIN を取り、先頭で検証する。
3. PIN は平文で保存しない。pgcrypto の `crypt(pin, gen_salt('bf'))` でハッシュ化し、API に公開しないスキーマ（例: `private`）のテーブルに保存する。検証は `hash = crypt(入力PIN, hash)`（公式例と同形）。bf は意図的に遅い方式でブルートフォース対策になる。
4. 総当たり対策: 検証失敗回数を非公開テーブルに記録し、連続失敗で一定時間ロックする（例: 5回失敗で60秒）。ロックは全体共通（匿名のため個人を識別できない）。攻撃者が運営をロックアウトし続ける恐れはあるが、最大の影響は「1分待つ」で、PINが突破されるよりはるかに安全。
5. 関数の実行権限: `revoke execute ... from public` のうえ、運営用RPCだけを `anon` に grant する（PIN検証が関数内にあるため）。非公開スキーマの関数・テーブルは API に出さない。
6. PIN の初期設定・変更は、開発者が Supabase の SQL Editor で実行する（PIN も SQL もリポジトリに入れない）。PIN はユーザー（運営）が口頭等で共有する。
7. フロントは、入力された PIN をメモリまたは `sessionStorage` に保持し、各 RPC 呼び出しに付ける。通信は HTTPS（Supabase は https）。

### 検討した代替案
| 案 | 評価 |
|---|---|
| フロントに PIN を埋めて比較 | 不可。ソースを見れば誰でも突破できる |
| Supabase Auth（メール/匿名ログイン）＋RLS | 運営の個人アカウント管理が増える。PIN共有の要件と合わない。MVPでは過剰 |
| Edge Function で PIN 検証し secret key で書き込み | 可能だが、関数のデプロイ・管理が増える。Edge Functions は Free で月50万回まで。RPC 方式で足りるため見送り |
| カスタムJWTを発行して RLS で判定 | PIN検証後にJWT署名が必要で、サーバー側コードが必要。見送り |

## 制約・注意（公式の記述より）
- pgcrypto の関数はDBサーバー内で動き、PINは通信上は平文で渡る。HTTPS接続が前提。引数がNULLだと結果がNULLになるため、PIN未入力（NULL）を必ず拒否する（`NULL handling` の注意）。
- 実装難易度: 中。RLS・関数権限・非公開スキーマの設定ミスが最大のリスク。公式は RLS の許可・拒否を検証するテストを `supabase test db`（pgTAP）で書くことを推奨している。設計WFでテスト方針を定める。
- Supabase の関数 API は URL を知っていれば誰でも呼べる。PIN検証とロックが唯一の防御になるため、PINは推測されにくい長さ（8文字以上の英数字を推奨）にする。

## 推奨事項
- 上記「採用方式」を採用する。PINの強度基準と失敗ロックの回数・時間は、設計WFのシステム要件定義で確定する（初期案: 8文字以上、5回失敗で60秒）。
- 本調査は公式ドキュメントと pgcrypto 公式資料に基づく設計案であり、実機での動作検証は未実施。実装WFでの検証項目として handover-notes に記載する。

## 情報源
- https://supabase.com/docs/guides/database/postgres/row-level-security （RLS、grant、anon の扱い）
- https://supabase.com/docs/guides/database/functions （SECURITY DEFINER、search_path、関数の実行権限）
- https://supabase.com/docs/guides/api/api-keys （publishable / secret key の扱い）
- https://www.postgresql.org/docs/current/pgcrypto.html （crypt / gen_salt、bf、NULL処理、セキュリティ上の制限）
- https://supabase.com/pricing （Edge Functions の無料枠）
