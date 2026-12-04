# 変更・不具合対応履歴

## 初回変更
- 日付: 2026-12-04
- 依頼内容: 「アイコンを変えたい。運営用は『運』と書いたアイコンに出来る？」「現在ラウンドでの名前の見え方を、表形式に出来ますか？一つの枠に一つの名前を入れるような感じで、見やすくしてほしい」。閲覧ページ・運営ページにタブ用・ホーム画面用のアイコン（運営用は「運」の字・濃い紺の地、閲覧用はピックルボールの絵・青の地）を付け、現在ラウンド画面のコートごとの組み合わせを、1コート1行・6列（コート｜名前｜名前｜vs｜名前｜名前）・1マス1名前の表にする（「対」は「vs」。休憩者は今のまま。長い名前は省略し、全文は title と DOM で確認できる）（change-requirements.md REQ-C-001〜006、AC-001〜031）
- 変更概要: (1) アイコン: `public/icons/` に PNG 6枚（32・180・192px × 閲覧用・運営用）を置き、`index.html`・`admin/index.html` に `<link rel="icon">`・`<link rel="apple-touch-icon">` を追加。画像は `scripts/make-icons.mjs`（`npm run make:icons`。Playwright で Windows のフォントと図形を描く）と `scripts/lib/icon-design.mjs` から作る。`check:dist` に、アイコンの参照先（base 付き・実在・容量）の検査を追加。(2) 現在ラウンドの表: `renderRound` のコート一覧を `<ul>/<li>` から `<table>` に変更（題・列見出し・行見出しつき。名前のマスは最大2行で省略、OPEN 以外に title＝全文）。`vsText` を「vs」にし、`viewer.css` と `mockups/` を表形式に更新。DB・RPC・application・domain・運営ページの画面は変更なし。（delta-design.md ほか、設計同期 S-1〜S-6）
- 関連ドキュメント: change-requirements.md, delta-design.md

## 追記: CI の lint 失敗と修正
- 日付: 2026-12-04
- 内容: GitHub Actions の「検査とビルド」が lint で失敗した（`testing/evidence/ai-run.mjs:346 'openTitle' is assigned a value but never used`）。試験記録のスクリプトに未使用変数があったため、該当行（`const openTitle = [null];`）を削除した（試験の判定・記録内容は変わらない）。eslint の設定は変更していない。
