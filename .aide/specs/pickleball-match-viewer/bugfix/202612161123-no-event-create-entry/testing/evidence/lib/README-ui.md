# lib/admin-ui.mjs の関数一覧（README の下書き）

変更WF 202612081900-practice-simplify-header の新仕様用。旧仕様（上部タブ `.top-tab`・⚙の行内展開・ドラムロール `setDrum`・成績タブ・作り直し/入れ替えボタン）の関数は含まない。
すべて `page`（Playwright の Page）を第1引数に取る。PIN は `login` / `loginAndSettle` の引数でだけ扱い、戻り値・ログには出さない。
共通部品は O（202612081030）から流用: `harness.mjs`（createRecorder・newDevice・waitUntil ほか）、`seed.mjs`（createFreshTeam・createTeam・randomPin・randomTeamId・readSeedFromEnv・setDevPin）、`db.mjs`（seedMatchEvent・runCli・clearDbTestResidue・readMode・setMode）、`cli-checks.mjs`（expectCliPass・vitestBrowser・vitestUnit）。

## 定数
| 名前 | 内容 |
|---|---|
| `PRACTICE_BOTTOM` | `['試合','名簿','対戦設定']`（練習の下部タブ） |
| `MATCH_BOTTOM` | `['進行','編集','取込','設定','共有']` |
| `UNSYNCED_NOTICE` | 通信できないときの切替の通知文 |
| `NO_EVENT_ADMIN` | 「現在のイベントがありません」 |
| `HEADER_FORBIDDEN_TEXTS` | ヘッダーに出てはいけない文字（運営・モード切替・現在ラウンド・試合表の更新・最終更新） |
| `SETTING_SECTIONS` | ⚙の見出し（ペアにしない／対戦させない／必ずペアにする）→ ボタンの data-action |
| `MODAL_SELECTOR` | `#practice-modal` |

## 開く・ログイン・ログアウト
| 関数 | 引数 → 戻り値 |
|---|---|
| `openAdmin(page, hash?)` | 運営ページを開く（ログイン画面かヘッダーが出るまで待つ） |
| `reloadAdmin(page)` | 再読み込み |
| `isLoginScreen(page)` / `isAdminScreen(page)` | → boolean |
| `loginMessage(page)` | ログイン画面のメッセージ or null |
| `login(page, teamId, pin)` | → `{ ok, message }` |
| `settle(page)` | 切替の選択が決まり、読み込み中が消えるまで待つ |
| `loginAndSettle(page, teamId, pin)` | login＋settle（失敗は例外） |
| `clickLogout(page)` | ヘッダーのログアウトのアイコン `#admin-logout` を押すだけ |
| `logout(page)` | 押して、確認 DLG-10 が出たら「ログアウトする」まで押し、ログイン画面まで待つ |

## ヘッダー（3部品）と切替
| 関数 | 引数 → 戻り値 |
|---|---|
| `headerInfo(page)` | → `{ rect, position, background, color, text, children[{tag,className,text,rect}], interactive[{tag,className,id,text,ariaLabel,rect}] }`（children は header 直下） |
| `headerText(page)` | ヘッダーの見える文字 |
| `teamNameInfo(page)` | `.team-name` → `{ text,title,ariaLabel,overflow,textOverflow,whiteSpace,fontSize,width,height,scrollWidth,clientWidth,truncated }` |
| `logoutInfo(page)` | `.header-logout` → `{ id,ariaLabel,visibleText,hasSvg,svgHidden,width,height,rect }` |
| `modeOptions(page)` | 切替の選択肢 `[{ mode,text,pressed,mark('✓ ' or ''),background,color,borderColor,width,height,left,right,top,bottom }]` |
| `modeToggleGroup(page)` | → `{ role, ariaLabel }` |
| `selectedMode(page)` | → `'practice' / 'match' / null` |
| `modeOptionHitTargets(page)` | 各選択肢の中心に当たる要素 `[{ mode, hitMode }]` |
| `clickMode(page, mode)` | 切替を押す（待ちは固定 0.5 秒） |
| `switchMode(page, mode)` | 押して、選択中になり読み込み中が消えるまで待つ |
| `topTabCount(page)` / `tablistCount(page)` | 旧上部タブ `nav.top-tabs` の数（新仕様 0）／ `[role=tablist]` の数（新仕様 1） |

## 下部タブ・画面の共通
`bottomTabs` / `bottomLabels` / `selectedBottom` / `clickBottom(page, text)` / `openBottom(page, text)`、`hasHorizontalScroll` / `horizontalScroll`、`mainText` / `bodyText`、`noticeText`（p.notice）、`confirmDialogText`（`#admin-dialog[open]` のみ。練習のモーダルは含まない）、`openDialogCount`（開いている dialog の総数）、`activeInfo`（フォーカス中の要素 `{tag,id,ariaLabel,text,insideModal,insideDialog}`）、`bottomMemory`、`hashOf`、`setHash(page, '#/events')`、`scrollY`、`scrollToBottom`、`canScroll`。

## 矩形・色の補助
`rectsOverlap(a,b)`、`verticalGap(a,b)`、`horizontalGap(a,b)`、`parseColor(css)`→[r,g,b,a]、`luminance(css)`、`contrastRatio(cssA, cssB)`、`styleOf(page, selector, pseudo?)`→`{color,backgroundColor,borderColor,borderWidth,content,fontSize,position,display}`、`tap(page, selector)`（タッチのタップ。phone 端末用）。

## 練習: 名簿
| 関数 | 内容 |
|---|---|
| `fillAddForm(page, name, gender)` | 追加フォームに入力（「追加」は押さない）。gender は '男'/'女'/'未設定' |
| `addMember(page, name, gender)` | 追加して一覧に出るまで待つ |
| `addError(page)` | `#practice-member-error` の文字 or null |
| `addFormRects(page)` | 追加フォームの部品の矩形 `{ form,label,input,genderGroup,genders[],add,labelText,addText }` |
| `genderState(page, 'add'｜'edit')` | 性別ボタンの状態 `[{gender,text,pressed}]` |
| `rosterRows(page)` | `[{ name,badge,participating,top,height }]`（上から） |
| `rosterNames(page)` / `rosterCounts(page)` | 名前の一覧／`{ total, participating, text }` |
| `toggleOf(page, name)` / `isParticipating(page, name)` | 参加トグル（aria-label「〇〇の参加」） |
| `importCsv(page, filePath)` / `importSummary(page)` | CSV 取込と結果の文字 |
| `seedRoster(page, [[name, gender, participate]...])` | 名簿を開いて追加・参加を揃える |
| `waitSaved(page, ms?)` / `saveStatusText(page)` | 保存の完了待ち／保存状態バー `#practice-save-status` の文字 |
| `gearButton(page, name)` / `editButton(page, name)` | ⚙（aria-label「〇〇の対戦設定」）・✐（「〇〇を修正」）の locator |

## 練習: ⚙・✐のモーダル（`#practice-modal`、`data-modal-kind` = settings / edit）
| 関数 | 内容 |
|---|---|
| `modalState(page)` | 開いていなければ null。`{ kind,role,ariaModal,labelledbyText,title,isModal,rect,viewport,background,color,backdropBackground,bodyScroll{scrollHeight,clientHeight,scrollWidth,clientWidth,scrollTop,overflowY},footerRect,closeRect,closeText,pageScrollY,pageScrollWidth,openDialogs }` |
| `isModalOpen(page)` | boolean |
| `openGear(page, name)` / `openEdit(page, name)` | ⚙／✐を押して開くまで待つ |
| `openByKeyboard(page, locator)` | locator にフォーカスして Enter |
| `closeModalByButton(page)` | 「閉じる」`#practice-modal-close` |
| `closeModalByEsc(page)` | Esc |
| `closeModalByBackdrop(page)` | 外側（画面上端付近）をマウスでクリック（pointerdown・click とも背景） |
| `closeModalByBackdropTap(page)` | 同じ場所を指でタップ（phone 端末用） |
| `dragFromInputToBackdrop(page, selector)` | 入力欄で押し始め、背景で離す（モーダルは閉じないのが期待） |
| `modalHeadings(page)` / `modalText(page)` / `modalNote(page)` | h2・h4 の一覧／本文の文字／注記 |
| `modalSwitches(page)` | ペアの種類のスイッチ `[{ kind,text,pressed,after('✓ 許可'/'✕ 禁止'),height }]` |
| `toggleSwitch(page, '男子ペア'｜'女子ペア'｜'ミックスペア')` | スイッチを押す |
| `sectionButtons(page, 見出し)` / `pressSectionName(page, 見出し, 名前)` | 見出し（SETTING_SECTIONS のキー）の下の名前ボタン `[{name,pressed,height}]`／押す |
| `fixedClearCount(page)` / `clickFixedClear(page)` | 「固定ペアを解除」の数／押す |
| `modalError(page)` / `modalErrorStyle(page)` | ⚙の矛盾の理由（`p.err`）／✐は `editError(page)`（`#practice-edit-error`） |
| `editNameValue(page)` / `fillEditName(page, text)` / `pickEditGender(page, gender)` / `clickEditSave(page)` | ✐の名前・性別・保存 |
| `inlineExpansionCount(page)` | 名簿の行の下の展開（旧仕様）の数。新仕様 0 |
| `tabThrough(page, n, shift?)` | Tab を n 回押し、そのつどの `activeInfo` を返す |

## 練習: 試合（作り直し・入れ替えのボタンはない。名前を2回タップして入れ替える）
| 関数 | 内容 |
|---|---|
| `startRound(page)` | 「次の試合を組む」を押してラウンドが増えるまで待つ |
| `latestRoundSnapshot(page)` | `{ round, courts[{court,left[],right[]}], resting[], selected[] }`（最新ラウンドの名前は `button[data-action=practice-swap-pick]`、`aria-pressed=true` が1人目） |
| `tapName(page, name)` / `swapByTapping(page, first, second)` | 名前ボタンを1回／2回続けてタップ |
| `legacyRoundOpsCount(page)` | 旧「作り直し」「入れ替え」「取消」ボタンの数。新仕様 0 |

## 公開ページ
`openViewer(page, teamId)`、`viewerState(page)`（`'practice'`＝`main.practice-main`、`'match'`＝`header.viewer-header`、`'unpublished'`、`'noevent'`、`'pending'`。練習の表示に「今日の試合・通算成績」の切替はない）、`waitViewer(page, expected, timeout?)`、`timeUntilViewer(page, expected, timeout?)`→秒、`holdViewer(page, expected, ms?)`、`viewerHasModeSwitch(page)`。

## 注意
- 練習の「成績」タブは一時停止中（下部タブにない）。旧 `standingsRows` は削除した。
- 名簿の削除は確認なし。ゴミ箱は aria-label「〇〇を名簿から削除」。
- 表示名（チーム名）は DB で 1〜20 文字。

---

# lib/play-ui.mjs の関数一覧（追加分。admin-ui.mjs の既存関数は変更していない）

練習の試合・公開ページ・回帰確認の試験（practice-play-pairs.mjs・viewer-practice-no-result.mjs・regression.mjs）が使う。PIN は扱わない。

## 準備
| 名前 | 内容 |
|---|---|
| `TEN` / `TEN_MEMBERS` | 試験書の10人（山口〜加藤）／全員参加の `[名前, 性別, 参加]` |
| `openPractice(env, label, { kind, members, screen })` | 専用チームを作り、新しい端末でログインして「練習」の画面を開く。`env = { seed, browser, contexts }`。→ `{ team, ctx, page }` |
| `makeRounds(page, n)` | 「試合」で「次の試合を組む」を n 回押し、保存完了まで待つ |
| `setCourtCount(page, text)` / `roundErrorText(page)` | コート数の入力／「次の試合を組む」の失敗の理由 |

## 「試合」画面の観察
| 名前 | 内容 |
|---|---|
| `latestNameButtons(page)` | 最新ラウンドの名前ボタン `[{ name,pressed,mark,borderWidth,borderColor,height,lines,clipped,... }]`（mark は選択中の「✓」） |
| `pastRounds(page)` / `openPastRound(page, n)` | 過去ラウンド（折りたたみ）の状態／見出しを押して開く |
| `playButtonTexts(page)` | `#practice-panel` 内の名前ボタン以外のボタンの文字 |
| `resultUiScan(page)` | 結果の部品・文字の有無 `{ drums, numberInputs, words }` |
| `tabbarMetrics(page)` | 下部タブバーの位置・各項目の矩形・省略・色・当たり判定 |
| `rectOfSelector(page, sel)` / `rectOfLast(page, sel)` | 最初／最後の要素の矩形 |
| `setGrayscale(page, on)` | 白黒表示（achromatopsia）の切替 |
| `describeSnapshot(snapshot)` | `latestRoundSnapshot` の要約文字 |

## DB の補助確認
`practiceMatchRows(teamId)`（試合の記録）、`injectPracticeScores(teamId, roundNo?)`（点数を直接入れる。以前の版の結果つき記録の再現）、`rowPlayers(row)`。

## 公開ページ（練習）
`viewerPractice(page)`（見出し・表の列と行・休み・自分のカード・ボタン・切替の数）、`viewerCourts(view)` / `adminCourts(snapshot)`（比較用の形）、`viewerRestNames(view)`、`waitViewerPractice(page, predicate, { timeout })`（条件を満たすまで待ち、秒数を返す）。

## 色・CLI
`contrastAudit(page)`（文字のコントラスト比・操作部品の枠か塗りの比・背景の輝度）、`cachedCliPass(it, key, label, command, args, options, expectFiles)`（同じ key のコマンド結果を使い回す）、`gitRead(args)`・`findBaseRef()`（読み取り専用の git）。
