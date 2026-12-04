# GEMINI_NOTES_ART.md

## 実装した内容

2つ目の講座「絵の理論15分：色彩・構図・解剖学・見せ方」（`data/art-curriculum.json`、全40回）を追加し、既存の「コーディング＆セキュリティ」（`data/curriculum.json`、全65回）と安全に切り替えられるようにしました。`data/curriculum.json`、`data/art-curriculum.json`、`index.html`、`md.js` は変更していません。

### 変更したファイル一覧

- `app.js`
  - 講座定義 `COURSES`（`cs15` / `art15`）を追加し、各講座のデータURL（`dataUrl`）・進捗保存キー（`cs15.progress.v1` / `art15.progress.v1`）・表示名（`label`）をペアで管理。
  - 選択中講座IDの保存キー `study15.activeCourse` を追加（未設定・不正値・プロトタイプキー等は安全に `'cs15'` へフォールバック）。
  - `loadProgress(courseId, data)` / `saveProgress(courseId, nextProgress)` が必ず対象講座の `storageKey` のみを読み書きするよう分離し、別講座のデータで他講座の進捗を検証・上書きしない設計に変更。さらに非同期読み込みのレース防止（連番チェック）および fetch 失敗時の状態保全を実装。
  - ホーム画面上部と設定画面に講座切り替えUI（セグメントボタン）を配置し、切り替え後は選択講座のデータと進捗を読み込んで `#/` に遷移・再描画し、ヘッダー（`.brand-title`）と `document.title` に現在の講座名を表示。
  - 講座切り替え時に一覧のカテゴリ絞り込み（`currentListFilter`）を `'all'` にリセット。
  - 復習・一覧・統計・エクスポート（ファイル名 `${courseId}-progress-YYYY-MM-DD.json`）・インポート・リセット（確認文に講座名を表示）が、表示中の講座だけを対象とするよう対応。
  - 課題メモの見出しを、カリキュラムのトップレベルに `task_note_label` があればそれを使用（art15 は `'💡 コツ・注意'`）、なければ `'⚠️ 安全メモ'` にフォールバックするよう変更。
  - botter講座カードの表示を `cs15` 講座のときのみに限定。
  - 既知カテゴリ配列 `KNOWN_CATEGORIES` に `drawing` / `anatomy` / `color` / `composition` / `presentation` を追加（未知カテゴリは従来どおり既定スタイルへフォールバック）。
- `styles.css`
  - 講座切り替えUI（`.course-switcher` / `.course-switch-btn`、タップ領域 44px 以上、ライト／ダーク両対応）のスタイルを追加。
  - art 講座の5カテゴリ（`drawing` / `anatomy` / `color` / `composition` / `presentation`）用の CSS 変数（背景・文字・ドット色、ライト／ダーク両対応）と `.badge-*` / `.cat-dot-*` スタイルを追加。
  - `.day-chip` / `.minutes-chip` / `.badge` と `.badge-botter` の共通スタイル指定を整理し、全バッジの見た目を統一。
- `sw.js`
  - `CACHE_NAME` を `'cs15-v4'` に更新。
  - `CORE_ASSETS` に `'./data/art-curriculum.json'` を追加（ネットワーク優先の仕組みはそのまま維持）。
- `README.md`
  - 「絵の理論講座（40回）」の節を追加し、講座の切り替え方および進捗が講座ごとに別保存されることを記載。

## 確かめた内容

1. **構文チェック**
   - `node --check app.js` / `node --check md.js` / `node --check sw.js` がすべてエラーなく通過することを確認。
2. **Markdown レンダリング確認**
   - Node.js 上のモック DOM を使い、既存 `md.js` で `data/art-curriculum.json` 全40回の本文をレンダリングし、見出し（`h3` 199件）・表（`table` 9件）・太字（`strong` 377件）・リンク（`a` 145件）・リスト（`ul` 71件、`ol` 16件）がエラーおよび未解釈記法ゼロで描画されることを確認。
3. **既存進捗保護・講座切り替え E2E テスト（Node.js モック DOM / Storage / Fetch）**
   - `cs15.progress.v1` に Day 1 / Day 51 / Day 65 の完了記録・回答記録・学習日を保存した状態で起動し、`art15` へ切り替えても `cs15.progress.v1` が1バイトも変化しないことを確認。
   - `art15` でクイズ回答・レッスン完了・エクスポート（`art15-progress-YYYY-MM-DD.json`）・リセット（確認文に講座名あり）を行っても `art15.progress.v1` のみが更新され、`cs15.progress.v1` が無傷であることを確認。
   - `art15.progress.v1` に破損した JSON を入れて `art15` を読み込んでも、`art15.progress.v1` のみが初期化され、`cs15.progress.v1` は保護されることを確認。
   - `cs15` へ切り替えて戻ったときに、元の完了記録（3 / 65）や復習待ち問題（Day 51）がそのまま残っていることを確認。
   - `study15.activeCourse` の未設定・不正値（`""`, `"invalid"`, `"__proto__"`, `"constructor"`, `"toString"`）がすべて `'cs15'` にフォールバックすること、設定画面から切り替えると `#/` に戻ること、切り替え時の `fetch` 失敗で元の講座状態が壊れないことを確認。
   - `cs15` でのみ botter 講座カードが表示され、`art15` では表示されないこと、課題メモの見出しが `cs15` では `'⚠️ 安全メモ'`、`art15` では `'💡 コツ・注意'` になることを確認。
4. **セキュリティ・コントラスト・未変更ファイル確認**
   - `app.js` / `md.js` / `sw.js` / `index.html` に `innerHTML` / `outerHTML` / `insertAdjacentHTML` / `document.write` / `eval` / `new Function` / インライン `style` が存在せず、`index.html` の CSP が変更されていないことを確認。
   - 追加した5カテゴリ色および講座切替アクティブ色のライト／ダーク両モードでのコントラスト比を計算し、すべて 6.37:1 以上（WCAG AA 4.5:1 以上）を満たすことを確認。
   - `git status` / `git diff --stat` で `data/curriculum.json` と `data/art-curriculum.json` が未変更であること、commit / push を行っていないことを確認。

DONE