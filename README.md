# Tejun.ts

![Tejun.ts](./logo/logo.png "Tejun.ts")

**Markdownで書いて、HTML・Excel・PDFで配る。**

Tejun.ts は、テキスト（Markdown）で書いた手順書を、**HTML**・**Excel**・**PDF** の手順書に変換するツールです。

## こんな困りごとを解決します

- Excelの手順書で、セルの結合や画像の位置合わせに時間を取られる
- 手順書を直したのに、どこを変えたのか後から分からない
- 「読む用」と「作業記録用」で、同じ手順書を2回作っている

Tejun.ts なら、手順書はテキストで書くだけです。見た目はツールが整えます。

## できること

![Tejun.ts](./logo/explain.webp "Tejun.ts")

| 出力 | 特徴 |
| --- | --- |
| **HTML** | 画像も含めて1ファイルにまとまります。メールやチャットで送れば、ブラウザでそのまま読めます。目次付きです。 |
| **Excel** | 「チェック・実施日・実行者」の列が付きます。作業記録やエビデンスとしてそのまま使えます。 |
| **PDF** | 印刷・配布向けのA4のPDFです。ページ番号・しおり・目次が付きます。 |

ほかにも、次のような良さがあります。

- **変更履歴が追える:** 中身はテキストなので、Gitで「いつ・どこを直したか」を管理できます。
- **見た目を変えられる:** 用意されたデザインから選んだり、社内の書式に合わせたテンプレートを作ったりできます。

## はじめかた（5分）

スターターキットを使えば、コマンドを覚えなくても始められます。

### 1. Node.js を入れる

[Node.js](https://nodejs.org/) の **24 以上** をインストールします（インストール済みなら不要です）。

### 2. スターターキットをダウンロードする

[starter-kit.zip](https://github.com/mittya6/Tejun.ts/releases/latest/download/starter-kit.zip) をダウンロードし、好きな場所に展開します。

```text
starter-kit/
├─ 手順書サンプル.md   … 書き方の説明付きのサンプル
├─ images/             … 画像の置き場所
├─ 変換.bat            … ダブルクリックで変換
└─ 出力例/             … サンプルを変換したHTML・Excel・PDF
```

まずは `出力例/` のファイルを開いて、完成形を見てみてください。

### 3. 変換.bat をダブルクリックする

フォルダ内の `.md` ファイルが変換され、`output/` フォルダにHTMLとExcelができます。

> [!NOTE]
> 初回はツールのダウンロードがあるため、少し時間がかかります。

1つのファイルだけ変換したいときは、`.md` ファイルを `変換.bat` にドラッグ＆ドロップします。

### 4. 自分の手順書を書く

`手順書サンプル.md` をコピーして書き換え、もう一度 `変換.bat` をダブルクリックします。

**コピーして、書き換えて、ダブルクリック。** これだけです。

## 手順書の書き方

見出し（`#`）の数で、手順書の構造を表します。

````markdown
---
title: "共有フォルダをネットワークドライブに割り当てる手順"
date: "2026/09/28"
update: "2026/09/28"
author: "山田"
---

この手順書では、社内の共有フォルダを Z ドライブとして使えるようにする方法を説明します。

# ネットワークドライブの割り当て

## ドライブを割り当てる

1. コマンドプロンプトで次のコマンドを入力し、**Enter** キーを押します。
   ```
   net use Z: \\fileserver\share /persistent:yes
   ```

> **期待値**
> 「コマンドは正常に終了しました。」と表示されること。

## エクスプローラーで確認する

1. エクスプローラーを開き、**Z:** ドライブをダブルクリックします。

> **期待値**
> 共有フォルダの中身が表示されること。
> ![エクスプローラーの画面](./images/sample.png)
````

| 書き方 | 意味 |
| --- | --- |
| 先頭の `---` で囲んだ部分 | 手順書の情報。`title`（タイトル）、`date`（作成日）、`update`（更新日）、`author`（作成者）など |
| 最初の `#` より前の文章 | 前書き（概要） |
| `# 見出し` | 大項目 |
| `## 見出し` | 手順。1つの `##` がExcelの1行になります |
| `##` の直後の文章・リスト | 操作手順 |
| `>` で始まる行（引用） | 期待される結果。1行目の「**期待値**」は出力されません |

書くときのポイントは次のとおりです。

- `title` は必ず書いてください（ない場合は最初の `#` がタイトルになります）。
- `date` を省略すると、変換した日の日付が入ります。
- 画像は `![説明](./images/ファイル名.png)` のように、Markdownファイルからの相対パスで書きます。
  - HTMLでは、画像がファイルの中に埋め込まれます。
  - Excelでは、画像がその文章の下に貼り付けられます（PNG・JPEG・GIF・WebPに対応）。
- コマンドなどは ```` ``` ```` で囲むと、コードとして見分けやすく表示されます。

実際の例は [starter-kit/](starter-kit/) にあります。

## もっと使いこなす

### コマンドで使う

`変換.bat` の中身は `tejun` コマンドです。コマンドを直接使うと、出力形式やデザインを選べます。

インストールせずに使う場合は、次のように実行します。

```bash
npx github:mittya6/Tejun.ts ./procedure.md
```

インストールして使う場合は、次のように実行します。

```bash
npm install git+https://github.com/mittya6/Tejun.ts.git
npx tejun ./procedure.md
```

ターミナルで実行すると、出力形式とテンプレート（デザイン）を番号で選ぶ画面が出ます。Enterだけ押すと、一番上の選択肢になります。

```text
出力形式を選択してください
  1) html
  2) excel
  3) pdf
番号を入力してください [1-3]（Enterで1）:
```

毎回選ぶのが面倒なときは、オプションで指定します。`-f` に指定できる形式は1つです。HTMLとExcelの両方が欲しいときは、形式ごとにコマンドを実行してください。

```bash
# HTMLを ./output に出力する
tejun ./procedure.md -f html -t default -o ./output

# デザイン「official」でExcelを出力する
tejun ./procedure.md -f excel -t official

# PDFを出力する
tejun ./procedure.md -f pdf -t default

# docs フォルダ（サブフォルダも含む）のMarkdownをまとめて変換する
tejun "docs/**/*.md" -f html -t default
```

#### オプション一覧

| オプション | 説明 | 省略したとき |
| --- | --- | --- |
| `-f, --format <format>` | 出力形式。`html` / `excel` / `pdf` のどれか1つ | 選択画面が出ます |
| `-t, --template <name\|file>` | テンプレート。プリセット名（例: `official`）またはファイル（`.html` / `.xlsx`） | 選択画面が出ます |
| `-o, --out <directory>` | 出力先フォルダ | `./output` |
| `-n, --name <property>` | 出力ファイル名に使うFront Matterの項目（例: `meta.filename`） | 入力ファイル名を使います |
| `--browser <path>` | PDF出力に使うブラウザ（Edge / Chrome）のパス | 自動で探します |

> [!NOTE]
> パイプやバッチなど、選択画面を出せない環境で `-f` / `-t` を省略すると、HTMLを既定のテンプレートで出力します。

#### 用意されているテンプレート（プリセット）

| 出力形式 | プリセット名 |
| --- | --- |
| HTML・PDF | `default`, `bold`, `editorial`, `official`, `sidebar`, `simple`, `slide`, `terminal` |
| Excel | `default`, `official` |

最新の一覧は `tejun -h` で確認できます。

<details>
<summary>細かい仕様</summary>

- **複数ファイル・ワイルドカード**
  - ファイルは複数指定でき、ワイルドカード（`*` / `**` / `?` / `[]` / `{}`）も使えます。PowerShellやコマンドプロンプトでも使えます。
  - 対象は `.md` / `.markdown` だけです。`node_modules` フォルダの中は、パターンに `node_modules` を書かない限り探しません。
  - 1つも一致しない場合はエラーになります。
  - 途中で変換に失敗しても、残りのファイルは変換を続けます。最後に失敗したファイルを表示し、終了コード1で終わります。
- **出力ファイル名**
  - 入力ファイル名の拡張子を `.html` / `.xlsx` / `.pdf` へ変えた名前になります。
  - `-n meta.filename` と指定すると、Front Matterの `filename` の値がファイル名になります（例: `filename: サーバー構築手順_v1`）。値が空の場合や、ファイル名に使えない文字（`/ \ : * ? " < > |`）を含む場合はエラーになります。
- **テンプレート**
  - PDFはHTMLのテンプレートを使います。
  - `-t` にファイルを指定する場合、拡張子は出力形式に合わせます（HTML・PDFは `.html`、Excelは `.xlsx`）。合わない場合はエラーになります。
  - `-t` の値に拡張子もパス区切り（`/` `\`）もない場合は、プリセット名として扱います。出力する形式のプリセットがない場合はエラーになります。
- **PDF出力**
  - PCにインストール済みの Edge または Chrome を使ってPDFを作ります。見つからない場合は `--browser` でパスを指定してください。
  - A4縦で、ページ番号（`1 / 10`）としおりが付きます。
  - 既定のテンプレートでは、前書きの後にクリックで移動できる目次が入ります。大項目（`#`）ごとに改ページし、手順（`##`）が途中で切れないようにします（1ページに収まらない手順は途中で改ページされます）。
  - テンプレート内のJavaScriptは実行されません。

</details>

### テンプレートを自作する

[templates/default.html](templates/default.html) や [templates/default.xlsx](templates/default.xlsx) をコピーして編集し、`-t` で指定します。

```bash
tejun ./procedure.md -f excel -t ./my-template.xlsx
```

書き方は [テンプレートリファレンス](spec/template_reference.md) を参照してください。

## 開発者向け

```bash
git clone https://github.com/mittya6/Tejun.ts.git
cd Tejun.ts
npm install           # 依存関係のインストールとビルド
npm run dev -- ./starter-kit/手順書サンプル.md -o ./output   # ビルドせずに実行
npm run test          # テスト
npm run lint          # ESLint
npm run format:check  # Prettierのチェック
```

`npm link` すると `tejun` コマンドとして使えます。

| ディレクトリ | 内容 |
| --- | --- |
| `src/parser/` | Markdownの解析 |
| `src/template/` | テンプレート変数の置き換え |
| `src/generators/` | HTML・Excel・PDFの生成 |
| `src/commands/` | CLIコマンドの処理 |
| `templates/` | プリセットのテンプレート |
| `starter-kit/` | 配布用のスターターキット |
| `spec/` | 仕様書 |
