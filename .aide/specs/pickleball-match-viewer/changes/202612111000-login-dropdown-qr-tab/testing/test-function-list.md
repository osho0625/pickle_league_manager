# 動作確認対象機能リスト

> 変更WF: 202612111000-login-dropdown-qr-tab（pickleball-match-viewer）。根拠: 変更要求の受入基準 AC-001〜AC-047（change-requirements.md）と差分設計（delta-design.md と分割ファイル）。プロダクト仕様書（deliverable-specs）はこのプロジェクトに存在しないため、「対応する仕様の項目」は AC の番号で示す（FN-/SP- ID なし）。
> 正式なものとの対応: 正式な AI用動作確認試験書（`.aide/specs/pickleball-match-viewer/testing/test-function-list.md`）は存在しないため、すべて「正式なものなし」。
> 試験書のファイル名は機能IDを使う（`test-{機能ID}-test-plan.md`）。確認環境: GitHub Actions 上の使い捨て Supabase＋vite preview＋Playwright（本番への書き込みなし）。運営PINの実値は書かない。

| # | 機能ID | 機能名 | 機能概要 | 対応する仕様の項目 | 正式なものとの対応 |
|---|---|---|---|---|---|
| 1 | login-team-select | 運営ログインのチーム選択 | ログイン画面のチームIDの入力欄を、表示名の選択欄に置き換える。一覧は誰でも取得でき（表示名とIDだけ）、PINなしではログインできない。読み込み中・失敗・0件の表示と再読み込み、前回チームの初期選択を含む | AC-001〜AC-012, AC-043, AC-044 | 正式なものなし |
| 2 | practice-court-default | 練習のコート数の初期値 | 練習「試合」のコート数の入力欄の初期値を常に3にする。人数が足りないときは組める数だけ、入力値は保持される | AC-013〜AC-017 | 正式なものなし |
| 3 | qr-tab | 「QR」タブ | 交流戦の「共有」を「QR」に改名し、イベントなし・読み込み中・失敗でもURLとQRを出す。練習の下部タブにも「QR」を追加し、記憶にも含める | AC-018〜AC-031 | 正式なものなし |
| 4 | admin-header-paddle | 運営ヘッダーのパドル | 運営ヘッダーの左端にパドルを置く。5秒以内10回タップで開発者ページ、普段は何も起きない。幅 320px でもヘッダーが収まる | AC-032〜AC-039 | 正式なものなし |
| 5 | regression | 回帰確認 | 公開ページ・運営の既存機能・配信物の検査・自動検査・公開手順書の順序・PIN非記載 | AC-040〜AC-042, AC-045〜AC-047（AC-009・AC-041 の確認を含む） | 正式なものなし |

## 試験項目一覧
- login-team-select: LTS-01〜LTS-10
- practice-court-default: CRT-01〜CRT-03
- qr-tab: QRT-01〜QRT-08
- admin-header-paddle: PDL-01〜PDL-04
- regression: REG-01〜REG-04

## AC→試験項目の対応（漏れ確認）
AC-001/002/011: LTS-01 ／ AC-003: LTS-03 ／ AC-004: LTS-02 ／ AC-005: LTS-05 ／ AC-006: LTS-06 ／ AC-007: LTS-09 ／ AC-008: LTS-04, LTS-10 ／ AC-009: LTS-03, LTS-05, REG-02 ／ AC-010: LTS-08 ／ AC-012: LTS-07 ／ AC-013: CRT-01 ／ AC-014/017: CRT-02 ／ AC-015/016: CRT-03 ／ AC-018: QRT-01 ／ AC-019/024: QRT-02 ／ AC-020/022: QRT-03 ／ AC-021: QRT-04 ／ AC-023/030: QRT-08 ／ AC-025/026/029: QRT-05 ／ AC-027: QRT-06 ／ AC-028/031: QRT-07 ／ AC-032/033/038: PDL-01 ／ AC-034: PDL-02 ／ AC-035: PDL-02, PDL-03 ／ AC-036/039: PDL-04 ／ AC-037: PDL-03 ／ AC-040/042: REG-01 ／ AC-041: REG-02 ／ AC-043: LTS-09 ／ AC-044: LTS-10（適用後データの表示保持・旧版の画面の動作を含む） ／ AC-017: CRT-02（作成済みラウンド不変の手順を含む）／ AC-045: REG-03 ／ AC-046/047: REG-04。AC-001〜047 すべて、1つ以上の試験項目で確かめられる。
