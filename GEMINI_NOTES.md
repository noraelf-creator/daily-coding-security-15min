# GEMINI_NOTES.md

## 作成・実装した内容

「15分で学ぶ コーディング＆セキュリティ」PWA を、ビルド不要・サーバー不要・相対パス完結の静的ファイルのみで構築しました。`data/curriculum.json` は変更していません。

### 作成ファイル一覧

- `index.html`: `<html lang="ja">`、iOS Safari スタンドアロン向けメタタグ、厳格な CSP (`default-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; object-src 'none'`)、相対パスのマニフェスト／アイコン参照、下部タブナビゲーションを備えた SPA シェル。
- `styles.css`: モバイルファースト（本文 17px、行間 1.75）、`prefers-color-scheme` によるライト／ダーク両対応、`env(safe-area-inset-*)` 対応、44px 以上のタップ領域、横スクロール可能なコードブロック・テーブル、ネイティブ `<progress>` スタイリング（インライン `style` 属性不使用で CSP 完全準拠）、外部フォント不使用。
- `md.js`: `document.createElement` / `createTextNode` / `textContent` のみで DOM を組み立てる安全な Markdown レンダラー。見出し（`#`〜`####`）、段落、太字、斜体（`service_role` 等の単語内アンダースコア誤変換を防止）、インラインコード、言語ラベル付きフェンスコードブロック、箇条書き／番号付きリスト（1段階ネスト対応）、引用、パイプテーブル、水平線、リンク（`http:`/`https:` のみ `target="_blank" rel="noopener noreferrer"`、それ以外はプレーンテキスト）に対応。
- `app.js`: ES2020 バニラ JS によるハッシュルーティング（`#/`、`#/day/N`、`#/review`、`#/list`、`#/settings`）、ローカル日付ベースのストリーク計算、カテゴリ別の動的集計、クイズ判定・解説（`aria-live="polite"`）・復習リスト連携、厳格なスキーマ検証付きインポート／エクスポート／リセット、`localStorage` キー `cs15.progress.v1` の破損耐性読み込み、Service Worker 登録（`./sw.js`, scope `./`）。
- `sw.js`: キャッシュ名 `cs15-v1` の Service Worker。アプリシェルと `./data/curriculum.json` をプリキャッシュし、アクティベート時に旧キャッシュを削除。同一オリジン GET に対して cache-first で応答し、オフライン時のナビゲーションは `./index.html` にフォールバック。
- `manifest.webmanifest`: `start_url: "./"`、`scope: "./"`、`display: "standalone"`、`lang: "ja"`、192 / 512 / 512 maskable アイコン定義。
- `icons/icon.svg`: 角丸四角形＋盾モチーフ＋「15」テキストの 512×512 SVG ソース（バイナリ PNG は未生成）。
- `README.md`: アプリ概要、開き方、iPhone のホーム画面への追加手順、プライバシー説明（日本語）。

## 検証結果

- `node --check` により `app.js` / `md.js` / `sw.js` の構文エラーがないことを確認。
- Node.js 上の軽量モック DOM テストで、`data/curriculum.json` 全50レッスンの本文（5,235 DOM ノード、4 テーブル、233 リンク）がエラーなくレンダリングされること、`javascript:` / `data:` URL や `<script>` タグが無害化されること、ストリーク計算・日付検証・進捗インポートの厳格バリデーションが仕様どおり動作することを確認。
- 静的チェックにより、`eval` / `new Function` / `innerHTML` / `outerHTML` / `insertAdjacentHTML` / `document.write` / HTML インライン `style` 属性 / `/` 始まりの絶対パス / 外部リソース参照が存在しないことを確認。

## 判断した点・補足事項

1. **未生成 PNG アイコンの Service Worker プリキャッシュ扱い**
   - PNG アイコン（`icon-192.png`、`icon-512.png`、`icon-maskable-512.png`、`apple-touch-icon.png`）はメンテナー側で `icons/icon.svg` から生成する前提のため、現時点では存在しません。`cache.addAll()` に含めると PNG 生成前の環境で Service Worker のインストール全体が失敗するため、`sw.js` ではコアファイルを `cache.addAll()` で必須キャッシュしつつ、PNG アイコン群は `Promise.allSettled()` で個別にキャッシュする構成にしました。PNG 配置後は自動的にプリキャッシュされます。
2. **復習画面（`#/review`）で正解した直後の表示**
   - 正解時にその場で即座にカードを削除すると解説が読めなくなるため、`localStorage` 上の記録と残り問題数カウンター／ナビバッジは即座に更新して復習リストから外しつつ、画面上では「正解！復習リストから外れました。」と解説を読める状態にしてあります（次回 `#/review` を開いたときには表示されません）。
3. **実機 Safari での目視確認について**
   - ネットワーク・ブラウザ起動を行わない制約のため、実機 iPhone Safari でのレンダリングとスタンドアロン起動確認は未実施です。メンテナー側で PNG アイコン生成後にご確認ください。
