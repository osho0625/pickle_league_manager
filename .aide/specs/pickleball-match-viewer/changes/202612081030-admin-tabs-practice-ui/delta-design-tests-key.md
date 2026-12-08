# 差分設計: 試験の更新方針・試験用ダミーの公開キー・旧種別のキュー再送の互換

> メインファイル: [delta-design.md](./delta-design.md) の「修正対象の差分設計」より分割。対応: 全 REQ の受入基準の検証（試験の更新）・REQ-C-016（AC-079〜082）・REQ-C-015（AC-070〜074）。試験の方針は dev-environment.md・実装WFの試験規約（スタブ・ダミー実装を使わない。実ブラウザの Vitest）に従う。

## T-1. 試験の方針
- 新規の試験は、新しいモジュールごとに**専用の試験ファイル**を作る（既存の大きな共有試験ファイルを複数のタスクが同時に書き換えて衝突するのを避けるため）。既存の共有試験ファイルは、旧仕様の記述を新仕様に直す更新を1タスクで行う。
- localStorage は実ブラウザの `localStorage`（`.browser.test.ts`）。サーバー保存（`admin_set_mode`）の成功・失敗・遅延は、`AdminCommandGateway` の**試験用の本物の実装クラス**（`setMode` を成功・失敗・遅延にできる）で再現する。モック・スタブの差し替えライブラリは使わない。
- 幅（360px・320px）の確認は、構造的な条件（要素の `getBoundingClientRect` が親の幅に収まる・横スクロールが出ない・5つの部品の `top` がそろう）で判定する（px の閾値に頼らない。変更WF 202612041629 の S-1 と同じ流儀）。

## T-2. 新規試験（受入基準との対応）
| 試験ファイル | 対象 | 主な観点（AC） |
|---|---|---|
| `tests/infrastructure/admin/local-storage-bottom-screen-memory.browser.test.ts` | `LocalStorageBottomScreenMemory` | 保存→読み出し／チーム別・タブ別の独立（AC-014）／未保存は null（AC-075）／壊れた JSON・型違い・長すぎる値は null／`storage === null` で例外なし／書き込み失敗で例外なし／別の端末の値を見ない（端末の保存領域だけ。AC-077） |
| `tests/presentation/admin/screen-memory.browser.test.ts` | `rememberedMatchScreen`・`rememberedPracticeView`・`rememberScreens` | 許可リスト外は既定（progress・play。AC-075）／変わったときだけ保存／未確定・events・login では保存しない／チームごと |
| `tests/presentation/admin/render-tab-bars.browser.test.ts` | `renderTopTabs`・`renderBottomTabBar` | 上部タブ: `role=tablist`/`tab`・`aria-selected`・選択中の ✓・48px 以上・未確定は両方未選択（AC-001・002）／下部タブバー: 練習4項目の並び（AC-020）・交流戦5項目の不変（AC-025）・`aria-selected`・同じクラス（`.tabbar`）・項目の高さ 56px 以上（AC-021・022）・`PRACTICE_TAB_ITEMS` の並びが `PRACTICE_VIEWS` と一致 |
| `tests/presentation/admin/icon-button.browser.test.ts` | `renderIconButton` | 3種の `aria-label`（名前を含む）・見える文字なし・`aria-hidden` の svg・`data-*`・`aria-expanded`・48px 以上（AC-030〜032） |
| `tests/presentation/admin/handler-tabs.browser.test.ts` | `switchTab`・`entryHash`・`retryModeSync`・`reportModeOutcome` | AC-003・006・007・009・011・013・014・016〜019・076、設定タブ未保存での確認（モード・画面が変わらない／破棄で切り替わる） |
| `tests/presentation/admin/render-practice-roster.browser.test.ts` | `renderRoster` | トグル（`role=switch`・`aria-checked`・文字の入れ替えなし・48px 以上。AC-026〜028）／⚙✐ゴミ箱の並び・`aria-label`・見える文字なし（AC-030・031・035）／「全員を〜」の不在（AC-047）／⚙で行の下に個人設定パネル・相手の候補が名簿の全員（不参加を含む。AC-037・078）／「不参加の設定は残っています」「相手は不参加のため」の不在（AC-045）／矛盾の理由が `role=alert`（AC-040） |
| `tests/presentation/admin/render-practice-member-setting.browser.test.ts` | `renderMemberSetting` | ペア種類・ペアにしない・対戦させない・固定ペア・解除（AC-038）／`others` に全員／`error` の表示 |
| `tests/presentation/admin/render-practice-settings.browser.test.ts` | `renderSettings`（練習） | 対戦種類6つ・初期は許可（AC-043）／人を選ぶ列・個人設定・注記が無い（AC-042・044・045） |
| `tests/presentation/admin/render-practice-round.browser.test.ts` | `renderRoundCard` | 5つの部品が左から 名前A・ドラム・vs・ドラム・名前B の順で同じ行（`top` がそろう。360px・320px。AC-049・051）／ドラムロールと vs が中央（名前の長さを変えても x 位置が同じ。AC-050）／名前の全文が省略されない（`text-overflow` が ellipsis でない・`textContent` が全文。AC-052）／「（点数）」「結果あり」「結果なし」「結果を消す」の不在（AC-053・055・056）／`aria-label`「ペアAの得点」（AC-053）／ドラムロールの操作は既存の drum-roll の試験で担保（AC-054） |
| `tests/presentation/admin/render-save-status.browser.test.ts` | `renderSaveStatus` | Saved・Sending・Loading・Idle で null（AC-060・064）／Pending の文言と再送ボタン（AC-061）／Rejected の文言・破棄・読み込み直し（AC-062）／AwaitingLogin（AC-063）／読み込み失敗 |

## T-3. 既存試験の更新（旧仕様の記述を新仕様へ）
| ファイル | 更新内容 |
|---|---|
| `tests/presentation/admin/render-mode-select.browser.test.ts` | 削除（A-MODE の廃止） |
| `tests/presentation/admin/routing.test.ts` | `parseAdminHash` の新しい引数・規則（delta-object-design.md O-4-7 の表）。`#/mode`・`FreshLogin` の記述を削除。29件の呼び出しを新しい引数順に直す |
| `tests/presentation/admin/render-admin-app.browser.test.ts` | `#/mode`・A-MODE・ヘッダーの「モード切替」・全消去ダイアログを削除。上部タブの存在（全画面。AC-001）・モード未確定の読み込み中・取得失敗のメッセージ・練習画面の下部タブバー・イベント入口の出し分け（AC-006）を追加 |
| `tests/presentation/admin/handlers.browser.test.ts`・`handlers.integration.browser.test.ts`・`tests/support/admin-handler-kit.ts` | `AdminServices.screenMemory` の追加・`parseAdminHash` の呼び出し・全消去・全員参加・ログイン直後の遷移（モード選択→タブの画面）・ハッシュの書き換え・記憶の復元（AC-012・013）・`online` での再試行 |
| `tests/presentation/admin/handler-actions.browser.test.ts`・`handler-dispatch.browser.test.ts` | `clearConfirm*`・`select-mode`・`practice-view` の更新。`switch-tab` の振り分け。`login`・`performLogout` の新しい挙動 |
| `tests/presentation/admin/session-lifecycle.test.ts` | `mode.reset()` への追従 |
| `tests/presentation/admin/ui-state.test.ts` | `modeSaving`・`modeError`・`clearConfirm*` の初期値の削除 |
| `tests/presentation/admin/practice-screens.browser.test.ts` | 名簿（全員参加・文字ボタン）・設定（個人設定）・試合（結果あり/なし・結果を消す）・成績（全消去）・保存状態（保存しました）・画面内の切替の記述を、新仕様の最小の確認（残す観点）に直す。詳細な観点は T-2 の新規試験へ移す |
| `tests/presentation/practice-flow.browser.test.ts` | 練習の一連の流れ（`practice-view`・全員参加・全消去）を、下部タブバー・トグル・⚙・ドラムロールの流れに更新 |
| `tests/presentation/all-screens-theme.browser.test.ts`・`tests/presentation/styles/contrast.test.ts` | 白テーマ・コントラスト（AC-074）。`.practice-tabs` を `.top-tab`・`.icon-btn`・`.toggle__track`・`.toggle__thumb`・`.tabbar button` に差し替え |
| `tests/application/admin/mode-service.browser.test.ts` | O-3 のテスト観点①〜⑨。既存の `restoreFromServer` の17件の期待値を `RestoreResult` に直す |
| `tests/integration/mode-switch.integration.test.ts`・`tests/support/integration-seed.ts`・`tests/integration/practice-autosave.integration.test.ts`・`tests/support/practice-services-kit.ts` | **変更しない**（Step6 で確認）。これらは RPC・アプリケーション層（`admin_set_mode`・`clearAll`）を対象とし、本変更で外す画面側の入口の記述を含まない。Step11 のリグレッションで成功を確認する。初回ログインでの練習の自動選択は、`ModeService` の試験（`setMode` を成功・失敗にできる本物のゲートウェイ実装）と Step11 の動作確認で確認する（影響分析の「中」は「変更なし」に確定） |
| `tests/presentation/admin/session-lifecycle.test.ts` | `mode.reset()` への追従（Step6 で呼び出し元として新規に判明） |

### T-2 への追加（タスク計画で、受入基準の確認を担う新規試験に追加した分）
`tests/presentation/admin/` に: `practice-ui-state.test.ts`（`PRACTICE_VIEWS` の並び・初期値）・`participation-toggle.browser.test.ts`（AC-026〜028）・`practice-messages.test.ts`（`SAVE_TEXT`）・`render-practice-controls.browser.test.ts`（移動した部品の維持）・`render-practice.browser.test.ts`（AC-023・064・066）・`handler-practice-roster.browser.test.ts`・`handler-practice-play.browser.test.ts`・`handler-practice.browser.test.ts`（AC-024・047・056・066・037 と成績の取得の開始・停止）・`admin-layout.browser.test.ts`（幅 360px・320px の構造的な確認。AC-002・021・022・027・032・049〜052。CSS の3タスクで追記する）。
| `tests/infrastructure/supabase/supabase-client-factory.test.ts` | T-4 |

## T-4. 試験用ダミーの公開キーの差し替え（REQ-C-016）
### before
`tests/infrastructure/supabase/supabase-client-factory.test.ts` の6行目: `const PUBLISHABLE_KEY = 'sb_publishable_…'`（末尾に数字の連番を含む。本番の運営PINの一部と偶然一致して、本番切替時の混入検査 `scripts/check-secret-leak.mjs` の「リポジトリのファイル」の項目で検出された）。
### after
`const PUBLISHABLE_KEY = 'sb_publishable_dummy_key_for_unit_test_only';`（数字を1文字も含まない、ダミーと分かる値。形式は `sb_publishable_` で始まる非空の文字列で、`SupabaseClientFactory.create` の検査〔接頭辞〕を満たす）。**差し替え前の値は本書に書かない**。差し替え後の値は実在のキーでも PIN の一部でもない明らかなダミー（条件: `sb_publishable_` で始まる・数字を含まない・ダミーと分かる語を含む）で、上の例のままでよい。
- 回帰防止として、同じ試験ファイルに「`PUBLISHABLE_KEY` が数字を含まない（AC-080）」の試験を1件追加する（`expect(/\d/.test(PUBLISHABLE_KEY)).toBe(false)`）。
- 検証: ①`npx vitest run tests/infrastructure/supabase/supabase-client-factory.test.ts` が成功する（AC-081）。②`node scripts/check-secret-leak.mjs` の「リポジトリのファイル」の項目が OK になる（AC-079）。**②は環境変数 `ADMIN_PIN_VALUE`（本番の運営PIN。8文字以上）が要るため、値を持つユーザーまたはオーケストレータが実行する。値はコマンド履歴・ログ・レポートに残さない**。実行できない環境では、Step11 で「検査を実行できなかった」と記録し、代わりに `tests/`・`scripts/`・`src/`・`.github/` に8文字以上の数字の連続を含むダミーキーが残っていないことを検索で確認する（確認済みの結果: 現時点で8文字以上の数字の連続を含む `sb_publishable_` の値は、差し替え前の当該1件だけ）。
- 過去の git 履歴に残る検出1件は既知の事項として残す（履歴は書き換えない。AC-082）。
- 同じキーを使う他の試験・スクリプト: なし（Grep 済み。`tests/application/viewer/viewer-sync-service.browser.test.ts`・`tests/presentation/dev/*.browser.test.ts`・`tests/presentation/viewer/handlers.browser.test.ts`・`tests/scripts/*.test.ts`・`tests/shared/*.test.ts`・`tests/support/admin-unreachable.ts` のダミーは別の値で、数字の長い連続を含まない）。

## T-5. 旧種別のキュー再送の互換（REQ-C-015・approach.md「残すもの」）
端末の未送信キューに、本変更の前に作られた `setAllParticipation`・`clearResult` の変更が残っていても、通信が戻ったあとに再送できる。そのため次のファイルは**変更しない**: `src/domain/practice/practice-record.ts`・`practice-roster.ts`・`src/application/admin/ports/practice-change.ts`・`practice-command-gateway.ts`・`practice-change-factory.ts`・`practice-change-replayer.ts`・`practice-sync-service.ts`（`clearAll` を含む）・`src/infrastructure/admin/practice-rpc-serializer.ts`・`supabase-practice-command-gateway.ts`・`supabase/migrations/**`・pgTAP。
- 確認の方法（Step10 のタスクで新しい試験は書かない。既存の試験を実行して確認する）: `tests/application/admin/practice/practice-change-factory.test.ts`・`practice-sync-service.test.ts`・`tests/domain/practice/practice-record.test.ts`・`practice-roster.test.ts`・`tests/infrastructure/admin/practice-rpc-serializer.test.ts` が変更なしで成功すること。`tests/support/practice-restore-kit.ts`・`practice-builders.ts` は変更しない。
- UI からこれらの変更を作る入口は削除する（`setAllParticipation`・`clearResult` のハンドラ・ボタン）。ドメインの操作そのものは残る。

## 追補: 設計同期 （設計同期。Step11 動作確認 NG の差し戻し D-044〜D-046 と、ウェーブ実装中の設計との差。詳細は design-sync-log.md の DS 番号）
- DS-12: 試験補助 admin-handler-kit は clearBottomScreenMemory() を export し、createHandlerKit の開始時にも呼ぶ。
- DS-17: PracticeMemberName が '<' を拒否するため、名前のマークアップ（XSS）の試験は入力できず削除した（名前は textContent で入れる実装は変更なし）。
- DS-18: 統合試験の AC-012 は main.ts の onTeamLoggedIn を直接呼べないため、restoreFromServer と hashchange の送出で同じ流れを再現する。
- 追加した試験（D-044〜D-046）: render-practice-round（削除した人・控え）、practice-record・supabase-practice-state-reader・practice-change-factory・practice-record-workspace（作り直し・次のラウンド・replay）、admin-layout（下部タブの高さの差 1px 以内）。
