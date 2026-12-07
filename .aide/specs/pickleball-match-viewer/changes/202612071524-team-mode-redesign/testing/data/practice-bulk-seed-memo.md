# 試験データ投入メモ: 練習の1万試合保持（TP-033・TP-034・TP-037）
- 変更WF: 202612071524-team-mode-redesign
- 対象読者: 開発者（試験者ではない）。試験者へ試験を渡す前に、この手順で試験専用環境を準備する。
- 対象試験: test-practice-play-test-plan.md の TP-033（9,999試合）、TP-034（10,000試合）、TP-037（旧版の端末内データ）。
- 試験専用環境（ローカル Supabase）以外では実行しない。本番・実環境のチームには絶対に流さない。
- PIN の実値はこのメモに書かない。運営PINは「運営PIN（別途伝達）」、開発者PINは「開発者PIN（別途伝達）」。

## 1. 前提（実スキーマの根拠）
- 練習の試合は `public.practice_rounds`（主キー team_id, play_date, round_no）と `public.practice_matches`（主キー team_id, id。外部キーで rounds を参照）。supabase/migrations/20261210100000_team_mode.sql の I-4・I-5。
- 制約: round_no は 1〜200、court_no は 1〜25、court_count は 1〜25、結果は両方 NULL か両方 0〜30。同一 (team_id, play_date, round_no, court_no) は重複不可。
- 保存 RPC `practice_save_round` は、日付が「今日 −7日〜今日 +1日」の外だと拒否する（OUT_OF_RANGE）。そのため過去の大量データは RPC では入れられず、SQL の直接 INSERT で入れる。
- 保持の挙動（AC-138）: `practice_save_round` は保存後に総試合数が 10,000 を超えると、play_date → round_no → court_no の昇順で古い試合から超過分を削除する。
- テーブルは RLS で API から直接触れない。SQL は postgres ロールで実行する（ローカル Supabase の DB へ psql などで接続する。接続先は `supabase status` の DB URL で確認する）。

## 2. 対象チーム
- 試験専用環境の試験用チームを2つ使う。チームIDは予約語に当たらない次の2つを使う。
  - 対象チーム: `pm-bulk-a`（表示名 例: 一万試合チーム）。TP-033・TP-034・TP-037 で運営ログインするチーム。
  - 別チーム: `pm-bulk-b`（表示名 例: 別チーム）。TP-034 で「他チームは不変」を確認するためのチーム。
- 作り方: 開発者ページ（開発者PIN 別途伝達）の「チーム作成」で上記2チームを作り、運営PINを設定する。運営PINは試験者へ別途伝える。
  - 開発者ページを使わない場合は、`public.dev_create_team(開発者PIN, チームID, 表示名, 運営PIN)` を SQL で呼んでもよい（teams・app_state・PIN が同時に作られる）。
- チームが無いと下の SQL は外部キーエラーになる。必ず先に作る。
- 名簿の登録: TP-033/034 は運営画面で「次の試合を組む」を押すため（参加者4人以上が必要、TP-002）、pm-bulk-a の名簿に参加者を8人以上（男女混在）登録し、参加ONにしておく。運営画面の名簿から入力するか、開発者が public.practice_members に投入する（列は 20261210100000_team_mode.sql の定義に合わせる）。名簿の名前は、4 章の投入データの名前（山田・最古A など）と重ならない名前にする。

## 3. 投入する内容（固定値）
| 項目 | 値 |
|---|---|
| 対象チーム `pm-bulk-a` の件数 | TP-033 用: 9,999 件 ／ TP-034 用: 10,000 件 |
| 別チーム `pm-bulk-b` の件数 | 3 件（2026-01-01 のラウンド1、コート1〜3） |
| 日付の範囲 | 2026-01-01 から 10 日間（1日 100 ラウンド × 10 コート = 1,000 件/日） |
| 最古の試合 | 2026-01-01、ラウンド 1、コート 1 |
| 最古の試合の出場者 | 最古A・最古B ／ 最古C・最古D（この4名はこの1試合にしか出ない） |
| 最古の試合の結果 | 最古A・最古B が 21 対 15 で勝ち（最古A・B は 1勝0敗 得点21 失点15、最古C・D は 0勝1敗 得点15 失点21） |
| 最古以外の試合 | 山田・佐藤 ／ 田中・伊藤 と 鈴木・高橋 ／ 渡辺・中村 が交互。結果は 11 対 9（チーム1側の勝ち） |
| 試験者に見せる通算成績 | 最古A〜D の4名は、最古の試合が消えると成績一覧から消える |
- 日付は今日（JST）から7日より前なので、TP-034 で新しく組むラウンド（今日）は常に最新になり、最古は 2026-01-01 のラウンド1・コート1 のままである。
- 件数の最後の試合（10,000 件目）は 2026-01-10 のラウンド 100・コート 10。9,999 件の場合はコート 10 の1件だけが無い。

## 4. 投入 SQL
そのまま `psql` で流せる。チームIDを変える場合は3か所（`'pm-bulk-a'`。rounds 投入・matches 投入・app_state 更新）を置換する。再投入のときは、先に 5 章の削除を行う。
### 4.1 対象チーム: 9,999 件（TP-033 用）
```sql
begin;
-- 件数を変える場合は、下の 1 か所の 9998（`generate_series(0, 9998)`）を変える（10,000 件なら 9999）。
insert into public.practice_rounds (team_id, play_date, round_no, court_count, rest_names)
select 'pm-bulk-a', date '2026-01-01' + d, r, 10, array[]::text[]
  from generate_series(0, 9) as d, generate_series(1, 100) as r;
insert into public.practice_matches
  (team_id, id, play_date, round_no, court_no, p1a, p1b, p2a, p2b, score1, score2)
select 'pm-bulk-a', gen_random_uuid(),
       date '2026-01-01' + (n / 1000), ((n % 1000) / 10) + 1, (n % 10) + 1,
       case when n = 0 then '最古A' when n % 2 = 0 then '山田' else '鈴木' end,
       case when n = 0 then '最古B' when n % 2 = 0 then '佐藤' else '高橋' end,
       case when n = 0 then '最古C' when n % 2 = 0 then '田中' else '渡辺' end,
       case when n = 0 then '最古D' when n % 2 = 0 then '伊藤' else '中村' end,
       case when n = 0 then 21 else 11 end,
       case when n = 0 then 15 else 9 end
  from generate_series(0, 9998) as n;
update public.app_state set practice_revision = practice_revision + 1, updated_at = now()
 where team_id = 'pm-bulk-a';
commit;
```
### 4.2 対象チーム: 10,000 件（TP-034 用）
TP-033 の試験後、データを入れ直す。5 章で対象チームの記録を削除してから、4.1 の SQL の `generate_series(0, 9998)` を `generate_series(0, 9999)` に変えて流す。
### 4.3 別チーム: 3 件
```sql
begin;
insert into public.practice_rounds (team_id, play_date, round_no, court_count, rest_names)
values ('pm-bulk-b', date '2026-01-01', 1, 3, array[]::text[]);
insert into public.practice_matches
  (team_id, id, play_date, round_no, court_no, p1a, p1b, p2a, p2b, score1, score2)
select 'pm-bulk-b', gen_random_uuid(), date '2026-01-01', 1, c,
       '別甲' || c, '別乙' || c, '別丙' || c, '別丁' || c, 11, 5
  from generate_series(1, 3) as c;
update public.app_state set practice_revision = practice_revision + 1, updated_at = now()
 where team_id = 'pm-bulk-b';
commit;
```

## 5. 投入前後の確認・やり直し
```sql
-- 件数の確認（期待: pm-bulk-a が投入した件数、pm-bulk-b が 3）
select team_id, count(*) from public.practice_matches
 where team_id in ('pm-bulk-a', 'pm-bulk-b') group by team_id order by team_id;
-- 最古の試合の確認（期待: 2026-01-01 / 1 / 1 / 最古A 最古B 最古C 最古D / 21 / 15）
select play_date, round_no, court_no, p1a, p1b, p2a, p2b, score1, score2
  from public.practice_matches where team_id = 'pm-bulk-a'
 order by play_date, round_no, court_no limit 1;
-- やり直し（対象チームの練習記録を全削除。試合はラウンドの削除で連鎖して消える）
delete from public.practice_rounds where team_id = 'pm-bulk-a';
```

## 6. 準備完了の判断基準
次をすべて満たしたとき、TP-033/034 の準備完了とする。
1. 対象チームと別チームが開発者ページで作成済みで、運営PINで運営ログインできる。
2. 5 章の件数確認が、TP-033 は 9,999 件、TP-034 は 10,000 件、別チームは 3 件になっている。
3. 最古の試合の確認 SQL が 3 章の値と一致する。
4. 対象チーム pm-bulk-a の名簿に参加者が8人以上（男女混在）登録され、参加ONになっている。
5. 対象チームで運営ログインし、練習画面の成績に 最古A〜D（最古A・B が 1勝0敗、最古C・D が 0勝1敗）が表示される。
6. 次章の「試験者に渡す情報」を試験者へ渡した。
- 1つでも満たさない場合は準備未完了。試験書の運用（8 章）に従い「未実施（準備待ち）」とする。

## 7. 試験者に渡す情報
- 対象チームID `pm-bulk-a`、別チームID `pm-bulk-b`、運営PIN（別途伝達。このメモには書かない）。
- 最古の試合: 2026-01-01 ラウンド1 コート1、最古A・最古B 対 最古C・最古D、21 対 15。
- 最古の試合に関わる4名の通算成績の控え（投入直後）: 最古A・最古B は 1勝0敗 得点21 失点15、最古C・最古D は 0勝1敗 得点15 失点21。
- 別チーム `pm-bulk-b` の記録: 3 試合（別甲1〜3 など、結果 11 対 5）。TP-034 の前後で変わらないことを確認する。
- 現在の投入件数（TP-033 は 9,999 件、TP-034 は 10,000 件）。
- TP-037 用: 旧版データの内容（9 章で控えた旧名簿・旧ラウンド）と、サーバー側に入れた別の内容（名簿・ラウンド）。

## 8. 試験書の運用（メモ未準備のとき）
- このメモに従った準備が完了していない間は、TP-033・TP-034・TP-037 の「状態」を「未実施（準備待ち）」とし、確認結果欄に「準備待ち: 試験データ投入メモ未実施」と記録する。不合格にしない。
- 準備完了後に試験を実施し、通常の結果（合格／不合格）へ更新する。

## 9. TP-037 用: 旧版データの作り方
旧版（チーム機能の前）の練習は、端末の localStorage（キー接頭辞 `pickle.practice.`、運営ページの旧データは `pickle.practice.session.v1` と `pickle.practice.settings.v1`）に保存されていた。新版は起動時にこれらを削除し、読み込まない（src/infrastructure/admin/legacy-storage-cleaner.ts）。
1. 旧版を使っていたスマホがあれば、それをそのまま使う（旧データが残っている端末）。端末内に残っていることを確認するだけで作業は不要。
2. 無い場合は、旧版のビルドで旧データを作る。
   1. 旧版の最後のコミットは `6c6403c`（チーム対応の最初のコミット `7d348ab` の直前の docs コミット）。別の作業ディレクトリに `git worktree add ../pickle-old 6c6403c` で取り出し、`npm install` のあと `npm run dev` で起動する。
   2. 旧版の運営ページ（例: `http://localhost:5173/admin.html`。実際のURLは起動時の表示で確認する）で練習の名簿とラウンドを入力し、端末内に保存する。名簿とラウンドの内容を控える。
   3. 旧版の開発サーバーを止め、同じブラウザ（同じオリジン＝同じホストとポート）のまま、新版を `npm run dev` で同じポートで起動する。ポートが違うと保存領域が別になり旧データが引き継がれない。
   4. F12 の「アプリケーション」→ローカルストレージで、`pickle.practice.` で始まるキーが残っていることを確認する（新版の運営ページを開く前に確認する。開くと削除される）。
3. サーバー側（対象チーム `pm-bulk-a`）には、旧データと異なる名簿・ラウンドを入れておく（運営画面から入力してよい。名前を旧データと変える）。TP-033・034 の大量データのチームを使う場合は、成績の表示が大きいため、別の試験用チームを作って使ってよい。
4. 旧名簿・旧ラウンドの内容と、サーバーに入れた内容を控え、7 章の情報として試験者へ渡す。
