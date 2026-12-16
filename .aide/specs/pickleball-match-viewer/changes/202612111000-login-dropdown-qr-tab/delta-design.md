# 差分設計書: ログインのチーム選択・練習のコート数・QRタブ・運営ヘッダーのパドル

> 変更WF 202612111000-login-dropdown-qr-tab のフェーズ2 Step2（mode: phase4）。分割構成: このファイルは索引と全体の俯瞰（設計方針・インターフェース影響サマリ・更新が必要な設計資料）。各項目の before／after／変更理由は分割ファイル（下の索引）に書いた。
> 入力: change-requirements.md（REQ-C-001〜006・AC-001〜047・解釈 I-1〜I-12・懸念 C-1〜C-4）・impact-analysis.md（フェーズ1の軽量版）・approach.md・設計系共通スキルの差分（delta-*.md 7本）。質問25の事前承認により、未確定の点は設計判断（DD-*）として決めた（変更したくなったときの起点）。実装コードは含まない。
> 全行読んだ入力: change-requirements.md・impact-analysis.md・approach.md・change-progress.md、変更対象の src（render-login・login-state・ui-state・main・handlers・handler-actions・handler-support・handler-dispatch・render-admin-app・render-share・render-tab-bars・practice-ui-state・render-practice・render-practice-play・handler-practice-play・handler-practice・screen-memory・routing・icon-button・公開側の paddle-icon・paddle-tap-counter・render-header・team-reader・supabase-team-reader・team・team-display-name）、`scripts/lib/dist-check.mjs`・`scripts/smoke-prod-rpc.mjs`・`scripts/run-db-tests.mjs`、pgTAP 01・10、change-task-planner-prompt.md・change-delta-designer-prompt.md・各設計系スキルの SKILL.md。範囲読み・検索のみ: `admin.css`（1〜125行・330〜400行・838〜878行）・`admin-session.ts`（1〜80行）・`mode-service.ts`（1〜70行）・`pairing-planner.ts`・`practice-record-round-service.ts`（コート数の行を検索）・`20261210100000_team_mode.sql`（1〜140行・505〜565行・1640〜1930行。get_team・権限・dev_list_teams・teams 表）・`admin-layout.browser.test.ts`（527〜617行）・既存の設計書（user-requirements.md の該当行・gui-design.md と program-structure.md と infra-interface-design.md の見出しと該当行・system-requirements.md の該当行・ubiquitous-language.md の該当行）・tests/（呼び出し元の件数検索）。

## 設計方針
1. **追加は新しいファイル、変更は項目・表・条件の1つ足し**（OCP）。チーム一覧は新しいポート・実装・サービス・DB の関数で足し、既存の `TeamReader`・`get_team`・公開ページは変えない。
2. **認証の中核（トークン・失敗ロック・`team_login`）に触れない**。ログイン画面の入力欄の取り方だけを変える。`ui.teamIdInput` の名前・型を維持し、ログイン後の処理・試験の多くをそのまま使う。
3. **公開ページは変更しない**。新しい関数名・実装のファイル名を公開ページの配信物に含めないことを `check:dist` の規則で固定する。
4. **DB は追加のみ・先に本番へ適用**（旧版は新しい関数を使わない）。表の権限は緩めず、返す列を2つに固定した SECURITY DEFINER の関数1本。
5. **公開ページの部品は複製**（運営ページから import しない既存の規則）。複製の同一性を試験で固定する。
6. **コート数の「足りないときは組める数だけ」は既存のペア決めが担う**。入力欄の初期値だけを変える。
7. **試験は幾何的な不変条件で検査する**（CI のフォント差で絶対幅が変わるため）。1つの試験ファイル・1つの CSS ファイル・1つの `render-admin-app.ts` は、1つの親タスクだけが書く（並列作業での衝突回避）。

## 修正対象の差分設計
詳細は分割ファイルを参照:
- [delta-design-login-screen.md](./delta-design-login-screen.md) — ログイン画面のチーム選択（`login-state`・`render-login`・`handler-login`・`handlers`・`handler-dispatch`・`handler-actions`・`render-admin-app` の `loginScreen`・CSS の選択欄）。REQ-C-001。設計判断 DD-LG-1〜11
- [delta-design-qr-tabs.md](./delta-design-qr-tabs.md) — 「QR」タブ（交流戦の改名・イベントなしでも表示・練習への追加。`practice-ui-state`・`render-tab-bars`・`screen-memory`・`render-share`・`render-practice`・`render-admin-app` の本文の出し分け）。REQ-C-003・004。DD-QR-1〜9
- [delta-design-court-default.md](./delta-design-court-default.md) — 練習のコート数の初期値を常に3に（`render-practice-play`・`handler-practice-play`）。REQ-C-002。DD-CT-1〜3
- [delta-design-header-paddle.md](./delta-design-header-paddle.md) の §4・§5 — 運営ヘッダーへのパドルの追加と、幅 320px の寸法（`render-admin-app` の `header`・`admin.css`）。REQ-C-005。DD-PD-1〜7
- [delta-design-team-choice-layers.md](./delta-design-team-choice-layers.md) の §4〜6 — `AdminServices`・`main.ts`・`ui-state.ts` への結線
- [delta-design-db-team-choices.md](./delta-design-db-team-choices.md) の §3・§4 — `scripts/lib/dist-check.mjs`・`scripts/smoke-prod-rpc.mjs`
- [delta-design-tests-rollout.md](./delta-design-tests-rollout.md) — 試験の方針・所有者・公開の順序・前の変更WFのレビューで出た注意点への対応。REQ-C-006

## 新規追加の設計
- [delta-design-db-team-choices.md](./delta-design-db-team-choices.md) — マイグレーション12本目（`list_team_choices()`）と pgTAP `14_team_choices.test.sql`。DD-DB-1〜9
- [delta-design-team-choice-layers.md](./delta-design-team-choice-layers.md) — ポート `TeamChoiceReader`・読み取り実装 `SupabaseTeamChoiceReader`（`toTeamChoices`）・サービス `TeamChoiceService`。DD-TC-1〜10
- [delta-design-header-paddle.md](./delta-design-header-paddle.md) の §1〜3 — 運営ページ側のパドルの部品（`paddle-tap-counter.ts`・`paddle-icon.svg`・`paddle-icon.ts`。公開側の複製）

## インターフェース影響サマリ
全呼び出し元は、`src/`・`tests/`・`scripts/`・`mockups/`・`supabase/tests/`・`docs/` の全ファイルをスクリプトで検索した（語ごとの該当ファイルと件数。Step6 の影響範囲再精査で再確認する）。

| 変更 | 種別 | 呼び出し元（検索結果） | 後方互換 |
|---|---|---|---|
| `describeLogin` の `LoginExtra`: `teamIdInput?: string` → `teamSelected?: boolean`（運営ページの `login-state.ts`） | シグネチャ変更 | `render-admin-app.ts`（2）・`handlers.ts`（2）。試験: `login-state.test.ts`（34）・`render-login.browser.test.ts`（3）。**開発者ページの `describeLogin`（`presentation/dev/messages.ts`・`dev/handlers.ts`）は別の関数で影響なし** | なし（破壊的） |
| `renderLogin`/`LoginProps`（`teamIdInput` 削除・`teams`・`selectedTeamId` 追加）・`TEAM_ID_INPUT_ID` → `TEAM_SELECT_ID` | シグネチャ変更 | `render-admin-app.ts`（2）。試験: `render-login.browser.test.ts`（29・4）。入力欄のセレクタ `#team-id-input` を使う試験: `handlers.browser.test.ts`（2）・`handlers.integration.browser.test.ts`（4）。**開発者ページの `LoginProps`（`dev/render-login.ts`）は別の型で影響なし** | なし |
| `defaultCourtCount` の削除・`DEFAULT_COURT_COUNT` の追加 | シグネチャ変更 | `handler-practice-play.ts`・`render-practice-play.ts` のみ（試験は import していない）。入力欄の値を見る試験: `render-practice-play.browser.test.ts`（2）・`handlers.browser.test.ts`（`courtCountInput`・2）・`practice-ui-state.test.ts`（1） | なし |
| `PRACTICE_VIEWS`／管理側の `PracticeView` に `'share'` を追加（`Record<PracticeView,…>`・`switch` の網羅が型で強制される） | 型の拡張 | `render-tab-bars.ts`（ラベルの表）・`render-practice.ts`（`renderBody`）・`screen-memory.ts`・`handler-practice.ts`・`practice-ui-state.ts`。試験: `practice-ui-state.test.ts`（14）・`render-tab-bars.browser.test.ts`（3）・`screen-memory.browser.test.ts`（10）・`handler-practice.browser.test.ts`（2）・`render-practice.browser.test.ts`（3）・`all-screens-theme.browser.test.ts`（3）。**公開ページの `PracticeView`（`domain/ports/practice-view-reader.ts` など）は別の型で影響なし** | コンパイルで検出 |
| `PRACTICE_TAB_ITEMS` が3項目 → 4項目、`MATCH_TAB_LABELS.share` の表示名「共有」→「QR」 | 値の変更 | 試験: `render-tab-bars.browser.test.ts`（12・8）・`admin-layout.browser.test.ts`（7・6）・`practice-flow.browser.test.ts`（2）。`render-admin-app.ts` は項目の一覧をそのまま使う | 試験の期待値の更新 |
| `PracticeRenderInput` に `publicUrl: string`（必須）を追加 | シグネチャ変更 | `render-admin-app.ts`（`practiceScreen`）。試験: `render-practice.browser.test.ts`（12）・`practice-screens.browser.test.ts`（5）・`practice-flow.browser.test.ts`（4）・`admin-layout.browser.test.ts`（3） | なし（試験の呼び出しに引数を足す） |
| `AdminServices` に `teamChoices: TeamChoiceService`（必須）を追加 | シグネチャ変更 | `main.ts`・`handlers.ts`・`handler-support.ts`・`tests/support/admin-handler-kit.ts`（`createHandlerKit` を使う試験は9ファイル。kit に既定を足せば変更不要）・`handlers.integration.browser.test.ts`（3） | kit の既定で吸収 |
| `AdminRenderContext` に `teamChoices?`（任意）を追加 | 追加 | `renderAdminApp` の呼び出し（`render-admin-app.browser.test.ts` 116 ほか）は変更不要 | あり |
| `renderShareSections` の新設（`renderShare` は同じ戻り） | 追加 | `renderShare` の呼び出し（`render-admin-app.ts`・`handler-actions.browser.test.ts`（4）・`render-share.browser.test.ts`（14））は変更不要 | あり |
| `VIEWER_FORBIDDEN_CONTENT`・`VIEWER_FORBIDDEN_SOURCES` に規則を追加 | 追加 | `scripts/lib/dist-check.mjs` のみ（`check-dist.mjs`・試験は配列を読むだけ） | あり |
| `TeamReader`・`get_team` | **変更なし** | 16ファイル（公開ページ・運営の `ModeService` ほか）。影響なし | — |
| 公開ページ（`presentation/viewer`・`application/viewer`） | **変更なし** | — | — |

## 更新が必要な設計資料（Step12 の設計書反映の対象。このWFでは直接変更しない）
- `user-requirements.md`: UR-045・055・056・064・066・067 の改訂と用語の追従（[delta-user-requirements.md](./delta-user-requirements.md)）。新しい UR 番号はなし
- `system-requirements.md`・`dev-environment.md`: `teams` の行・セキュリティの記述・公開の順序・マイグレーション12本・pgTAP のファイル数（[delta-system-requirements.md](./delta-system-requirements.md)）
- `gui-design.md`: 2.6・2.7・2.12・2.15・2.17・3章・4章（[delta-gui-design.md](./delta-gui-design.md)）。`usecases/`: UC-011・012・013・028・029・041・046・050・052・053 と `usecase-list.md`・`usecase-analysis.md` の表記（「共有」→「QR」・「チームIDを入力」→「チームを選ぶ」・ヘッダーの部品・コート数の初期値）
- `object-design-shared-logic-domain.md`・`object-design-shared-logic-infrastructure.md`・`object-design-admin-page-application.md`・`function-spec-admin-page.md`・`program-design-index.md`（[delta-object-design.md](./delta-object-design.md)）
- `layered-architecture.md`・`ubiquitous-language.md`（[delta-ddd-modeling.md](./delta-ddd-modeling.md)）
- `infra-interface-design.md`・`function-spec-supabase-schema-and-rpc.md`（[delta-infra-interface.md](./delta-infra-interface.md)）
- `program-structure.md`（[delta-program-structure.md](./delta-program-structure.md)）
- `testing/manual-test-plan.md`（動作確認の項目の追加。Step11 で作成する試験書が根拠）・`pending-issues.md`・`doc-index.md`
- `docs/operations-checklist.md`（実装タスク D-007 が更新する。ログインの手順・12本目・公開の順序）

## 設計系共通スキルの差分設計結果（広範囲変更のため mode: delta で作成した7本）
[delta-user-requirements.md](./delta-user-requirements.md)・[delta-system-requirements.md](./delta-system-requirements.md)・[delta-gui-design.md](./delta-gui-design.md)・[delta-object-design.md](./delta-object-design.md)・[delta-ddd-modeling.md](./delta-ddd-modeling.md)・[delta-infra-interface.md](./delta-infra-interface.md)・[delta-program-structure.md](./delta-program-structure.md)。

## 受入基準との対応
| AC | 設計 | AC | 設計 |
|---|---|---|---|
| AC-001〜006 | login-screen（DD-LG-1〜7・9）・team-choice-layers | AC-025〜031 | qr-tabs（DD-QR-2・4・5・8）・§1〜5 |
| AC-007 | db（DD-DB-3）・login-screen | AC-032〜039 | header-paddle（DD-PD-1〜7） |
| AC-008 | login-screen（DD-LG-8）・db（§1 セキュリティ） | AC-040・041 | （公開ページ・他機能は変更なし）tests-rollout §5 |
| AC-009 | （ログイン後は変更なし） | AC-042 | db §3（dist-check）・team-choice-layers（置き場所） |
| AC-010 | login-screen（DD-LG-4・5・§6） | AC-043 | db §2（pgTAP の権限・直接 SELECT の拒否） |
| AC-011 | db（DD-DB-4） | AC-044 | db（DD-DB-7）・infra（§5） |
| AC-012 | login-screen（DD-LG-9）・team-choice-layers（DD-TC-6〜8） | AC-045 | tests-rollout §1・§2 |
| AC-013〜017 | court-default（DD-CT-1〜3） | AC-046 | tests-rollout §4・infra §5 |
| AC-018〜024 | qr-tabs（DD-QR-1・3・6・7） | AC-047 | （PIN の値を書かない。全分割ファイルで遵守） |

## 未決・懸念事項（ユーザー報告用。進行は止めない）
1. **（DD-LG-5）閉じた選択欄では、幅 320px で20文字の表示名が末尾で切れる**。開いたときの端末の選択画面と、選択欄の下の「選択中: <全文>」で補う。ネイティブの `select` の見え方は端末で異なるため、実機での確認が要る。
2. **（DD-LG-8）誤ったPINの文言は「チームIDまたはPINが正しくありません」のまま**（AC-008）。チームを選ぶ画面では「チームまたはPIN」のほうが自然。要件どおり変えない。
3. **（C-2）同じ表示名のチームは区別できない**（要求どおり。選んだ行のチームでログインする）。本番のチーム数は未確認（現在は `kpc-yokohama` の1チームの見込み）。
4. **（C-3・I-9）モードが未確定の画面（取得に失敗した場合など）には QR の入口がない**（下部タブがないため）。「常に」の厳密な意味では例外が残る。
5. **（DD-PD-7・C-4）幅 320px のヘッダーでチーム名に残る幅は約61px**（全角3〜4文字＋「…」）。幅 360px 以下だけ、余白と間隔を詰める。全文は `title`・`aria-label` で確認できる。実機の確認が要る。
6. **（DD-CT-2）記録される `court_count` は入力した数（3）で、参加者が少ないとき組んだ試合数より大きくなりうる**（従来も運営が大きい数を入れたときに同じ）。表示・DB の検査に影響しないことを試験で確認する。
7. **本番のDB適用（`PROD_DB_URL`）は手元の PC の資格情報が要る**。公開まで進める担当が使えるかをフェーズ2の外で確認する（approach.md の懸念）。
8. **ウェーブ途中の全体の型検査**: 呼び出し側が後のウェーブで更新されるため、ウェーブ3〜4 の途中は全体の `typecheck`・`lint`・結線の試験が一時的に通らない（delta-task-list.md の運用ルール）。最終ウェーブの完了後・Step11 工程①で全体を確認する。

## 完了条件の自己チェック（DONE 報告前）
| 項目 | 結果 |
|---|---|
| delta-design.md が作成され、分割した場合は索引に各分割ファイルのリンクと一行サマリがある | ✅ |
| 設計方針・新規追加・既存変更・GUI差分・インターフェース影響サマリ・更新が必要な設計資料が記載 | ✅（GUI差分は delta-gui-design.md と login-screen・qr-tabs・header-paddle） |
| 既存変更の各項目に before・after・変更理由 | ✅ |
| シグネチャ変更の全呼び出し元を検索して記載 | ✅（上の表。Step6 で再確認） |
| 既存設計書を直接変更していない | ✅ |
| 実装コードを書いていない | ✅ |
