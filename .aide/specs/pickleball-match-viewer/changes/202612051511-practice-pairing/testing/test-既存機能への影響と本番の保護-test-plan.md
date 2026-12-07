# 動作確認試験書: 既存の交流戦機能への影響なし・自動生成の範囲・本番の保護と互換
変更WF 202612051511-practice-pairing。作成日 2026-12-07。受入基準は change-requirements.md（REQ-C-016・REQ-C-001〜003・REQ-C-012〜014 の本番側の保護）。
- 実施者「AI」＝ローカルの vite 開発サーバー＋Chrome 幅360px＋偽 Supabase（本番に接続しない）。「リリース時AI」＝本番へ反映したあとにオーケストレータ（AI）が、運営PINを使わずに行う確認。「ユーザー」＝スマホ実機。
- 本番の確認（DB-01〜DB-05）の呼び出しには、運営PINも本番の PIN も使わない。誤った PIN と公開キー（anon）だけを使う。

| 試験ID | 対応AC | 状態・条件 | 確認項目 | 確認手順 | 確認環境 | 期待結果 | 実施者 | 実施方法 | 確認結果 | 試験実施日時 |
|---|---|---|---|---|---|---|---|---|---|---|
| EX-01 | AC-068 | 偽 Supabase に交流戦のイベント（複数ラウンド・参加者）がある。閲覧ページ | 閲覧ページの自分の試合・現在ラウンドの操作と表示が変更前と同じ | 1. 閲覧ページで名前を選ぶ 2. 「自分の試合」を見る 3. 「現在ラウンド」を見る 4. 前後のラウンドに切り替える | 開発環境 | 自分の試合と現在ラウンドが従来どおり表示される。ラウンドの切り替えもできる。タブが3つになったこと以外の違いがない | AI | ブラウザ操作（Playwright・偽Supabase）。evidence/remote.mjs（EX-01.png） | OK: ヘッダー「現在ラウンド R1　10:00」、名前選択→自分の試合、現在ラウンドの全員表示、前後ラウンドの切り替え可。タブは3つ | 2026-12-07 14:08 |
| EX-02 | AC-068 | 運営PINでログインした運営ページ | ログイン・取込・編集・ラウンド切替・設定・共有・イベント管理が従来どおり | 1. 運営PINでログインする 2. 進行でラウンドを切り替える 3. 編集で枠の名前を変える 4. 取込でCSVを取り込む 5. 設定・共有・イベントの管理を開く | 開発環境 | どの操作も従来どおり完了し、従来の表示・通知が出る | AI | ブラウザ操作（Playwright・偽Supabase）。evidence/remote.mjs（EX-02.png） | OK: ログイン(admin_verify_pin)→進行でR2へ切替→編集で枠の名前を「改名太郎」に変更→取込・設定・共有・練習・イベント管理の各画面が開く（import:true,settings:true,share:true,practice:true）。取込のファイル取り込みの実行は未確認（画面の表示まで） | 2026-12-07 14:08 |
| EX-03 | AC-068 | 運営PINでログインし、設定タブで未保存の変更がある | 練習タブへ移ろうとしたとき、従来どおりの確認が出る | 1. 設定タブの項目を変更して保存しない 2. 下部の「練習」を押す | 開発環境 | 未保存の変更がある旨の確認が出る（従来の画面遷移の確認と同じ） | AI | ブラウザ操作（Playwright・偽Supabase）。evidence/remote.mjs（EX-03.png） | OK: 未保存の変更で「練習」を押すと「移動すると、入力した内容は破棄されます」（とどまる／破棄して移動）。とどまると入力は残る | 2026-12-07 14:08 |
| EX-04 | AC-068 | 練習の内容がある状態でログアウトする | ログアウトしても練習の内容は端末に残り、ログイン画面は従来どおり | 1. ログアウトする 2. ログイン画面から「練習（PINなしで使えます）」を押す | 開発環境 | ログイン画面は従来どおり。練習の画面に、さきほどの名簿とラウンドが残っている | AI | ブラウザ操作（Playwright・偽Supabase）。evidence/remote.mjs（EX-04.png） | OK: ログアウト後も端末の練習（名簿8人・1ラウンド）が残り、ログイン画面は従来どおり（運営ログイン） | 2026-12-07 14:08 |
| EX-05 | AC-069 | 作業フォルダ | 変更前に通っていた既存の自動試験が、変更後もすべて通る | 1. 型検査・静的検査・単体試験・実ブラウザ試験・ビルド・公開物の検査を実行する | 開発環境（コマンド実行） | 型検査・静的検査がエラー0件、単体試験・実ブラウザ試験が全件パス、ビルドと公開物の検査が成功と表示される | AI | CLI実行（npm run typecheck／lint／test／test:browser／build／check:dist） | OK（NG→修正→OK。D-113 で性能試験のタイムアウトを修正、D-114 のあとに工程①をやり直し）: typecheck 0件・lint 0件・test 122ファイル2367件全パス・test:browser 67ファイル1665件全パス（全体実行1回目は負荷による既存の不安定〔PENDING-007〕で3件失敗し、うち1件は D-114 に伴う期待文言の更新漏れ。更新後の再実行で全パス）・build 成功・check:dist 成功 | 2026-12-07 14:11 |
| EX-06 | AC-105 | 運営ページ（ログイン済み）の進行・編集・取込・設定・共有の各画面 | 交流戦の試合表を自動で組み合わせる機能がない | 1. 各タブを開き、組み合わせを自動で作るボタンや説明を探す | 開発環境 | どのタブにも、交流戦の試合表を自動で作るボタン・操作がない。自動のペア決めは「練習」の画面の中だけにある | AI | ブラウザ操作（Playwright・偽Supabase）。evidence/remote.mjs（EX-06.png） | OK: 進行・編集・取込・設定・共有・イベント管理のどこにも自動の組み合わせ作成の操作・説明の語（自動で/自動生成/ペア決め 等）がない | 2026-12-07 14:09 |
| EX-07 | AC-105 | 練習の画面 | 自動のペア決めは練習の中だけで使える | 1. 「練習」の「試合」で「試合を始める」を押す 2. ラウンド表示が交流戦の試合表に影響しないことを、進行タブで確かめる | 開発環境 | 練習のラウンドが作られる。進行タブの交流戦の試合表は変わらない | AI | ブラウザ操作（Playwright・偽Supabase）。evidence/remote.mjs（EX-07.png） | OK: 練習で「試合を始める」→1ラウンド作成。進行タブの交流戦の試合表は不変（偽サーバーの試合表JSON同一、運営の書き込みRPC 0回） | 2026-12-07 14:09 |
| DB-01 | AC-050・AC-055・AC-003 | 本番公開後（マイグレーション適用済み）。運営PINは使わない | 練習会のアップロードと削除は、誤った PIN を拒否する | 1. 本番の admin_upload_practice_session を誤った PIN で呼ぶ 2. 本番の admin_delete_practice_session を誤った PIN で呼ぶ | 本番（PIN不使用） | どちらも PIN_INVALID が返り、練習会は増えも減りもしない（一覧の件数が呼び出しの前後で同じ） | リリース時AI | APIコール（誤PINのみ） |  |  |
| DB-02 | AC-048・AC-050 | 同上 | 公開キー（anon）で練習会のテーブルを直接書き換えられない | 1. 公開キーで practice_sessions に INSERT・UPDATE・DELETE を試みる | 本番（PIN不使用） | 3つとも権限がない（permission denied）として拒否され、データは変わらない | リリース時AI | APIコール（公開キー） |  |  |
| DB-03 | AC-053・AC-054・AC-058 | 本番公開後。練習会が0件 | 練習会の一覧・取得・成績の取得が、空の結果を正常に返す | 1. 本番の list_practice_sessions・get_practice_session（存在しない ID）・get_practice_records を公開キーで呼ぶ | 本番（PIN不使用） | 3つとも空の結果（一覧は0件、取得は該当なし、成績は空）で、エラーにならない | リリース時AI | APIコール（公開キー） |  |  |
| DB-04 | AC-068・AC-069 | 本番公開後 | 既存の get_snapshot の応答の形が従来と同じ | 1. 本番の get_snapshot を公開キーで呼び、項目の並び・型を従来の応答と比べる | 本番（PIN不使用） | 項目・型が従来と同じ（api_version 1）で、練習会の項目が増えていない | リリース時AI | APIコール（公開キー） |  |  |
| DB-05 | AC-068 | 作業フォルダ（git） | 既存のマイグレーションが変更されず、練習会の追加分だけが増えている | 1. supabase/migrations の変更を一覧する | 開発環境（コマンド実行） | 既存のマイグレーションのファイルに変更がなく、練習会の追加分の1ファイルだけが新しく増えている | AI | CLI実行（git status --short supabase/migrations） | OK: 既存マイグレーションの変更は0件。新規は 20261205200000_practice_sessions.sql の1ファイルのみ（未追跡） | 2026-12-07 13:37 |
| DB-06 | AC-068 | 実機のスマホ（本番公開後） | 既存の交流戦の閲覧・運営の操作に変わりがない | 1. 閲覧ページで自分の試合・現在ラウンドを見る 2. 運営ページに運営PINでログインし、進行でラウンドを切り替える | 実機・本番（ユーザー） | 従来どおりに表示・操作できる | ユーザー | 実機で確認 |  |  |

## リリース時 AI 実施の結果（2026-12-07、本番 veidurlusytdgczwrlyr、PIN は使っていない）

- 事前: REST で本番データを退避（events 1・roster_members 30・matches 48・app_state 1）。`supabase db push` で 20261205200000 を適用し、`migration list` で Local と Remote が一致。
- DB-01 OK: 誤 PIN でアップロード・削除とも「PIN_INVALID」（各1回。正しい PIN で1回ログインすると失敗回数は 0 に戻る）。
- DB-02 OK: anon は practice_sessions に SELECT のみ（INSERT・UPDATE・DELETE は不可）。RLS 有効。private の補助関数3本は anon から実行できない。
- DB-03 OK: 練習の読み取り3本は空の結果（sessions 0件・session null・records 0件）。
- DB-04 OK: get_snapshot の応答形は従来と同じ（keys・api_version 1・名簿30名・試合48件・大会「テスト」）。

実行ログ:
```
DB-04 get_snapshot HTTP=200 keys=event,roster,matches,api_version,current_event_id api_version=1 roster keys=team1,team2,absent,members members=30 matches=48 event=テスト
DB-03 list_practice_sessions: {"sessions": [], "api_version": 1} HTTP=200
DB-03 get_practice_session: {"session": null, "api_version": 1} HTTP=200
DB-03 get_practice_records: {"records": [], "api_version": 1} HTTP=200
DB-01 admin_upload_practice_session: {"ok": false, "code": "PIN_INVALID", "remaining_attempts": 4} HTTP=200
DB-01 admin_delete_practice_session: {"ok": false, "code": "PIN_INVALID", "remaining_attempts": 3} HTTP=200
DB-02 anon privileges on practice_sessions: SELECT=true INSERT=false UPDATE=false DELETE=false
DB-02 RLS enabled=true
DB-02 private fn anon execute: practice_member_name=false practice_payload_issue=false practice_score_records=false
practice_sessions rows=0
```
