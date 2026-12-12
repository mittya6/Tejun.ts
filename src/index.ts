#!/usr/bin/env node
import { Command } from 'commander';
import {
  runGenerate,
  parseFormats,
  listPresetTemplates,
  OUTPUT_FORMATS,
} from './commands/generate';
import type { GenerateOptions, OutputFormat } from './commands/generate';
import { ParseError, GeneratorError, TemplateError } from './utils/errors';
import { expandInputFiles } from './utils/inputFiles';
import { selectOption } from './utils/prompt';

/** CLIから受け取るオプション（出力形式・テンプレートは未指定なら対話で選ぶ） */
type CliOptions = Omit<GenerateOptions, 'format'> & { format?: OutputFormat[] };

/** 対話で選べないとき（標準入力が端末でない場合）の出力形式 */
const DEFAULT_FORMATS: OutputFormat[] = ['html'];

/**
 * 出力形式・テンプレートが未指定なら、ユーザーに選択させて補う
 *
 * 標準入力が端末でない場合は選択させず、既定の形式・テンプレートを使う。
 *
 * @param options CLIオプション
 * @returns 出力形式・テンプレートを確定したオプション
 */
async function completeOptions(options: CliOptions): Promise<GenerateOptions> {
  if (!process.stdin.isTTY) {
    return { ...options, format: options.format ?? DEFAULT_FORMATS };
  }
  const format =
    options.format ??
    parseFormats(await selectOption('出力形式を選択してください', OUTPUT_FORMATS));
  const template =
    options.template ??
    (await selectOption('テンプレートを選択してください', listPresetTemplates(format)));
  return { ...options, format, template };
}

/**
 * `-h` に表示する、出力形式ごとに選べるテンプレートの一覧を作る
 *
 * @returns ヘルプに追記する文字列
 */
function buildTemplateHelp(): string {
  const lines = OUTPUT_FORMATS.map(
    (f) => `  ${f.padEnd(6)}: ${listPresetTemplates([f]).join(', ')}`,
  );
  return [
    '',
    '選択できるテンプレート（-t に指定するプリセット名）:',
    ...lines,
    '',
    '-f / -t を省略した場合は、起動時に選択肢が表示されます。',
  ].join('\n');
}

/**
 * エラー内容を標準エラー出力に表示する
 *
 * @param err 捕捉したエラー
 */
function reportError(err: unknown): void {
  if (err instanceof ParseError || err instanceof GeneratorError || err instanceof TemplateError) {
    console.error(`\n❌  ${err.name}: ${err.message}\n`);
  } else {
    console.error('\n❌  予期しないエラーが発生しました:');
    console.error(err);
  }
}

const program = new Command();

program
  .name('tejun')
  .description('Tejun.ts — Markdownの手順書をHTML・Excelに自動変換するCLIツール')
  .version('1.0.0')
  .argument(
    '<files...>',
    '変換対象のMarkdownファイルパス（複数指定・ワイルドカード可。例: "docs/*.md"）',
  )
  .option(
    '-f, --format <formats>',
    '出力形式: html | excel | pdf（カンマ区切りで複数指定可。例: html,pdf）',
    (val: string) => {
      try {
        return parseFormats(val);
      } catch (err) {
        reportError(err);
        process.exit(1);
      }
    },
  )
  .option('-o, --out <directory>', '出力先ディレクトリ', './output')
  .option(
    '-t, --template <file|name>',
    'テンプレートファイル（.html または .xlsx）、またはプリセット名（例: simple）',
  )
  .option(
    '-n, --name <property>',
    '出力ファイル名に使うFront Matterのプロパティ（例: meta.filename）',
  )
  .option(
    '--browser <path>',
    'PDF出力に使うブラウザ（Edge / Chrome）の実行ファイルのパス（省略時は自動で探す）',
  )
  .addHelpText('after', buildTemplateHelp)
  .action(async (fileArgs: string[], cliOptions: CliOptions) => {
    let files: string[];
    let options: GenerateOptions;
    try {
      files = await expandInputFiles(fileArgs);
      options = await completeOptions(cliOptions);
    } catch (err) {
      reportError(err);
      process.exit(1);
    }

    // 1ファイルが失敗しても残りのファイルは変換を続ける
    const failed: string[] = [];
    for (const file of files) {
      try {
        await runGenerate(file, options);
      } catch (err) {
        reportError(err);
        failed.push(file);
      }
    }

    if (files.length > 1) {
      console.log(`📚  ${files.length}件中 ${files.length - failed.length}件を変換しました。`);
    }
    if (failed.length > 0) {
      console.error(`❌  変換に失敗したファイル:\n${failed.map((f) => `    ${f}`).join('\n')}\n`);
      process.exit(1);
    }
  });

program.parse();
