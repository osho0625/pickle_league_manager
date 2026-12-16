# バグ報告

## 報告日
2026-12-16

## バグの症状
運営ページに「みんピク」（チームID ours-pickle）でログインし、交流戦タブを開くと「現在のイベントがありません」が表示される。進行・編集・取込・設定のすべてが使えず、CSV 取り込みもできない。QR タブだけは使える。

## 再現手順
1. 運営ページ（https://osho0625.github.io/pickle_league_manager/admin/）を開く
2. チームで「みんピク」を選び、運営PINでログインする
3. 交流戦モードで、交流戦タブ（進行／編集／取込／設定）を開く

## 期待動作
イベントが無いチームでも、イベントを作成でき、作成後に CSV 取込など交流戦の機能が使える。

## 実際の動作
「現在のイベントがありません」のみが表示される。イベントを新規作成する入口が運営画面に無い。

## 発生頻度
毎回（要確認: みんピク以外にイベントを持たないチームでも同様かは未確認）

## 発生環境・条件
- 本番環境（https://osho0625.github.io/pickle_league_manager/admin/）
- main 0adcb0a（WF 202612111000 公開後）
- 対象チーム: みんピク（ours-pickle）。本番で event:null・current_event_id:null
- 比較: kpc-yokohama には現在イベント「テスト」があり、この症状は出ない前提（要確認: 画面での再確認は未実施）

## 補足情報
- 事前調査（読み取りのみ・済、ユーザー側の情報）:
  - ours-pickle は本番で event:null・current_event_id:null。kpc-yokohama には現在イベント「テスト」あり
  - 「現在のイベントがありません」の表示は render-admin-app.ts 173-174 付近、admin-workspace-fetch.ts 25,39-40 で発生
  - イベント作成ダイアログ openCreateEventDialog（handler-actions.ts 263 付近）・createEventDialog（render-dialog.ts 193 付近）・createEvent（event-admin-service.ts 68 付近）はコードに残るが、画面から到達できない（routing.ts で #/events を既知から外している）
  - 入口を外したのは WF 202612081900（practice-simplify-header）。「交流戦は現在のイベント『テスト』を使い続ける」前提（KPC のみ）だった
  - 直前の WF 202612111000 の退行ではない
  ※上記の事前調査は報告者から受けた情報をそのまま記録したもの。原因分析は別工程で行う。
- ユーザー方針: 案A「NoEvent 画面に『イベントを作る』ボタンを置く」で修正する（バグ修正WF）
- 要確認: エラーメッセージの有無（「現在のイベントがありません」以外）、ブラウザ・端末
