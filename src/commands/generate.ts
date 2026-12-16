import fs from 'fs';
import path from 'path';
import { parseMarkdown } from '../parser/markdownParser';
import { findNodePaths } from '../parser/docTree';
import { generateHtml } from '../generators/htmlGenerator';
import { generateExcel } from '../generators/excelGenerator';
import { generatePdf } from '../generators/pdfGenerator';
import { ParseError, GeneratorError } from '../utils/errors';

/** 出力形式 */
export type OutputFormat = 'html' | 'excel' | 'pdf';

/** 指定できる出力形式 */
export const OUTPUT_FORMATS: readonly OutputFormat[] = ['html', 'excel', 'pdf'];

/** generate コマンドに渡されるオプション */
export interface GenerateOptions {
  format: OutputFormat;
  out: string;
  template?: string;
  /** 出力ファイル名に使うFront Matterのプロパティ（例: `meta.filename`） */
  name?: string;
  /** PDF出力に使うブラウザ（Edge / Chrome）の実行ファイルのパス */
  browser?: string;
}

/**
 * 値が出力形式かどうかを判定する
 *
 * @param value 判定する文字列
 * @returns 出力形式なら true
 */
function isOutputFormat(value: string): value is OutputFormat {
  return (OUTPUT_FORMATS as readonly string[]).includes(value);
}

/**
 * `--format` の値を出力形式に変換する
 *
 * @param value `--format` に指定された値（例: `pdf`）
 * @returns 出力形式
 * @throws ParseError 出力形式のいずれでもない場合（カンマ区切りの複数指定を含む）
 */
export function parseFormat(value: string): OutputFormat {
  const format = value.trim().toLowerCase();
  if (!isOutputFormat(format)) {
    throw new ParseError(
      `--format には ${OUTPUT_FORMATS.join(' / ')} のいずれか1つを指定してください: ${value}`,
    );
  }
  return format;
}

/** `--name` で指定するプロパティの接頭辞 */
const META_PREFIX = 'meta.';

/** ファイル名に使えない文字（Windowsの禁止文字・パス区切り・制御文字） */
const INVALID_FILENAME_CHARS = /[<>:"/\\|?*\x00-\x1f]/;

/**
 * `--name` で指定されたFront Matterのプロパティから、出力ファイル名（拡張子なし）を決定する
 *
 * @param meta Front Matterの全プロパティ
 * @param nameProperty `meta.プロパティ名` 形式のプロパティ指定
 * @returns 出力ファイル名（拡張子なし）
 * @throws ParseError 指定形式が不正、値が未定義・空、またはファイル名に使えない文字を含む場合
 */
export function resolveOutputBaseName(meta: Record<string, string>, nameProperty: string): string {
  if (!nameProperty.startsWith(META_PREFIX) || nameProperty.length === META_PREFIX.length) {
    throw new ParseError(
      `--name には meta.プロパティ名 の形式で指定してください（例: meta.filename）: ${nameProperty}`,
    );
  }
  const key = nameProperty.slice(META_PREFIX.length);
  const value = meta[key]?.trim();
  if (!value) {
    throw new ParseError(`Front Matterにファイル名のプロパティ「${key}」が定義されていません。`);
  }
  if (INVALID_FILENAME_CHARS.test(value) || value === '.' || value === '..') {
    throw new ParseError(`プロパティ「${key}」の値はファイル名に使用できません: ${value}`);
  }
  return value;
}

/** プリセットテンプレートを置くディレクトリ */
const PRESET_TEMPLATE_DIR = path.join(__dirname, '..', '..', 'templates');

/** パス区切り文字 */
const PATH_SEPARATOR = /[/\\]/;

/** ログに表示する出力形式の名前 */
const FORMAT_LABEL: Record<OutputFormat, string> = { html: 'HTML', excel: 'Excel', pdf: 'PDF' };

/** 出力形式ごとに使うテンプレートの拡張子 */
const TEMPLATE_EXT: Record<OutputFormat, '.html' | '.xlsx'> = {
  html: '.html',
  excel: '.xlsx',
  pdf: '.html',
};

/** 出力形式ごとに、`--template` にファイルとして指定できる拡張子 */
const TEMPLATE_FILE_EXTS: Record<OutputFormat, readonly string[]> = {
  html: ['.html', '.htm'],
  excel: ['.xlsx'],
  pdf: ['.html', '.htm'],
};

/**
 * ファイル名の一覧から、指定した出力形式のテンプレートがあるプリセット名を求める
 *
 * @param fileNames プリセットディレクトリ内のファイル名
 * @param format 出力形式
 * @returns プリセット名（拡張子を除くファイル名）の昇順一覧
 */
export function selectPresetNames(fileNames: readonly string[], format: OutputFormat): string[] {
  return fileNames
    .filter((f) => path.extname(f) === TEMPLATE_EXT[format])
    .map((f) => path.parse(f).name)
    .sort((a, b) => a.localeCompare(b));
}

/**
 * プリセットディレクトリから、指定した出力形式で使えるプリセット名を取得する（サブフォルダは除く）
 *
 * @param format 出力形式
 * @returns プリセット名の昇順一覧
 */
export function listPresetTemplates(format: OutputFormat): string[] {
  const fileNames = fs
    .readdirSync(PRESET_TEMPLATE_DIR, { withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => entry.name);
  return selectPresetNames(fileNames, format);
}

/**
 * `--template` の値がプリセット名（拡張子もパス区切りもない値）かどうかを判定する
 *
 * @param template `--template` に指定された値
 * @returns プリセット名なら true
 */
export function isPresetName(template: string): boolean {
  return path.extname(template) === '' && !PATH_SEPARATOR.test(template);
}

/**
 * プリセット名から、指定した拡張子のテンプレートファイルのパスを求める
 *
 * @param name プリセット名（例: `simple`）
 * @param ext テンプレートの拡張子（`.html` または `.xlsx`）
 * @returns テンプレートファイルのパス
 * @throws GeneratorError プリセットのテンプレートファイルが存在しない場合
 */
function resolvePresetPath(name: string, ext: '.html' | '.xlsx'): string {
  const presetPath = path.join(PRESET_TEMPLATE_DIR, `${name}${ext}`);
  if (!fs.existsSync(presetPath)) {
    throw new GeneratorError(
      `プリセット「${name}」の${ext}テンプレートが見つかりません: ${presetPath}`,
    );
  }
  return presetPath;
}

/**
 * `--template` の値から、出力形式で使うテンプレートファイルのパスを決定する
 *
 * プリセット名なら `templates/<名前>.html`（HTML・PDF）または `templates/<名前>.xlsx`（Excel）を使う。
 *
 * @param template `--template` に指定された値
 * @param format 出力形式
 * @returns テンプレートファイルのパス。未指定なら undefined（既定テンプレートを使う）
 * @throws GeneratorError プリセットが見つからない、またはファイルの拡張子が出力形式と合わない場合
 */
export function resolveTemplatePath(
  template: string | undefined,
  format: OutputFormat,
): string | undefined {
  if (!template) return undefined;
  if (isPresetName(template)) return resolvePresetPath(template, TEMPLATE_EXT[format]);

  const exts = TEMPLATE_FILE_EXTS[format];
  if (!exts.includes(path.extname(template).toLowerCase())) {
    throw new GeneratorError(
      `${format} の出力には ${exts.join(' / ')} のテンプレートを指定してください: ${template}`,
    );
  }
  return template;
}

/**
 * generate コマンドの実行本体
 *
 * Markdownファイルを解析し、指定フォーマットのファイルを生成する。
 * 画像処理・テンプレート適用を含む全処理を担当する。
 *
 * @param inputFile 変換対象のMarkdownファイルパス
 * @param options CLIオプション
 */
export async function runGenerate(inputFile: string, options: GenerateOptions): Promise<void> {
  const resolvedInput = path.resolve(inputFile);

  // 入力ファイルの存在確認
  if (!fs.existsSync(resolvedInput)) {
    throw new ParseError(`入力ファイルが見つかりません: ${resolvedInput}`);
  }

  const ext = path.extname(resolvedInput).toLowerCase();
  if (ext !== '.md' && ext !== '.markdown') {
    throw new ParseError(
      `入力ファイルはMarkdown形式（.md / .markdown）である必要があります: ${resolvedInput}`,
    );
  }

  // Markdownの読み込みと解析
  const content = await fs.promises.readFile(resolvedInput, 'utf-8');
  const doc = parseMarkdown(content);
  const outputBaseName = options.name ? resolveOutputBaseName(doc.meta, options.name) : undefined;

  console.log(`\n📄  ${doc.title}`);
  console.log(
    `    ステップ数: ${findNodePaths(doc.root, '##').length}  /  出力先: ${path.resolve(options.out)}\n`,
  );

  const outputDir = path.resolve(options.out);
  const templatePath = resolveTemplatePath(options.template, options.format);

  let outPath: string;
  switch (options.format) {
    case 'html':
      outPath = await generateHtml(doc, resolvedInput, outputDir, templatePath, outputBaseName);
      break;
    case 'excel':
      outPath = await generateExcel(doc, resolvedInput, outputDir, templatePath, outputBaseName);
      break;
    case 'pdf':
      outPath = await generatePdf(
        doc,
        resolvedInput,
        outputDir,
        templatePath,
        outputBaseName,
        options.browser,
      );
      break;
  }

  console.log(`  ✅  ${FORMAT_LABEL[options.format]}: ${outPath}`);
  console.log('\n✨  生成完了\n');
}
