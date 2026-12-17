# 差分: プログラム構成（program-structure.md）

> 設計系共通スキル `program-structure-design (mode: delta)` の出力。入力: 既存の program-structure.md（`viewer/` の配置、ファイル一覧の 235・499〜505 行付近）、change-requirements.md・impact-analysis.md、delta-object-design.md。layered-architecture.md の依存規則と整合を確認した。

## 1. 新規ファイル

- **before**: `src/presentation/viewer/` に `render-home.ts  render-round.ts  render-round-nav.ts  render-picker.ts  render-state.ts   交流戦の画面（変更なし）` の行がある。
- **after**: 同じ階層に `render-view-switch.ts`（`renderViewSwitch`・`MATCH_VIEW_ITEMS`・型 `ViewSwitchItem`。交流戦の 2 画面の切替）を追加する。試験: `tests/presentation/viewer/render-view-switch.browser.test.ts`（実装ファイルに 1 対 1）。
- **理由**: 競合しやすい `render-app.ts`・`viewer.css` の編集を最小にし、別 WF の画面追加（別のタブ行）を項目の追加で取り込めるよう、切替部品を専用ファイルに分ける。

## 2. 責務の変更（ファイルの追加・削除なし）

| ファイル | before | after |
|---|---|---|
| `viewer/render-home.ts` | V-HOME（ラウンドカードを含む。変更WF 202612041255） | V-HOME（基準ラウンド 1 枚のカード。切替部品を持たない） |
| `viewer/render-round-nav.ts` | ラウンド切替部品。V-ROUND と V-HOME のラウンドカードで共用 | ラウンド切替部品。V-ROUND（ドロー表）だけが使う |
| `viewer/viewer-home-query.ts`（application） | `HomeRoundCard` に `baseKind`・`navigation` | `HomeRoundCard` は予定 1 件だけ（`RoundBaseKind` 廃止） |
| `viewer/render-app.ts`・`view-text.ts`・`practice-view-text.ts`・`render-practice.ts`・`render-practice-today.ts` | — | 責務は同じ（文言・本文の差し込み・縦並び）。ファイル配置は変えない |

## 3. import ルール

- `render-view-switch.ts` は presentation 層の `dom`・`routing`（型のみ）・`view-text` だけを import する。`render-app.ts` が `render-view-switch.ts` を import する（presentation 内）。application・infrastructure への import は追加しない。
- `render-home.ts` から `render-round-nav` への import を削除する（`render-round.ts` は維持）。
- 既存の import ルール（presentation は `@/infrastructure` を import しない。`main.ts` のみ例外）は変更しない。

## 4. 命名規則

既存の規則（kebab-case のファイル名、`render-` 接頭辞、`*.browser.test.ts`）に従う。

## 5. 配置しないもの

`delta-design-*.md` で扱う CSS の追加は既存の `src/presentation/styles/viewer.css` に収める（新しい CSS ファイルは作らない）。
