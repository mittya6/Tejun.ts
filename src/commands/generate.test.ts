import { describe, it, expect, vi, beforeEach } from 'vitest';
import fs from 'fs';
import path from 'path';
import {
  runGenerate,
  resolveOutputBaseName,
  isPresetName,
  resolveTemplatePath,
  parseFormat,
  selectPresetNames,
  listPresetTemplates,
} from './generate';
import { parseMarkdown } from '../parser/markdownParser';
import { generateHtml } from '../generators/htmlGenerator';
import { generateExcel } from '../generators/excelGenerator';
import { generatePdf } from '../generators/pdfGenerator';
import { ParseError, GeneratorError } from '../utils/errors';
import type { ProcedureDocument } from '../parser/types';

vi.mock('fs', () => ({
  default: {
    existsSync: vi.fn(),
    readdirSync: vi.fn(),
    promises: {
      readFile: vi.fn(),
      mkdir: vi.fn(),
    },
  },
}));

vi.mock('../parser/markdownParser', () => ({
  parseMarkdown: vi.fn(),
}));

vi.mock('../generators/htmlGenerator', () => ({
  generateHtml: vi.fn(),
}));

vi.mock('../generators/excelGenerator', () => ({
  generateExcel: vi.fn(),
}));

vi.mock('../generators/pdfGenerator', () => ({
  generatePdf: vi.fn(),
}));

const PRESET_DIR = path.join(__dirname, '..', '..', 'templates');

const SAMPLE_DOC: ProcedureDocument = {
  title: 'サンプル手順書',
  date: '2026/06/24',
  meta: {},
  root: { symbol: 'root', content: '', index: 1, children: [] },
};

describe('runGenerate', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(fs.existsSync).mockReturnValue(true);
    vi.mocked(fs.promises.readFile).mockResolvedValue('# サンプル手順書');
    vi.mocked(parseMarkdown).mockReturnValue(SAMPLE_DOC);
    vi.mocked(generateHtml).mockResolvedValue('/out/sample.html');
    vi.mocked(generateExcel).mockResolvedValue('/out/sample.xlsx');
    vi.mocked(generatePdf).mockResolvedValue('/out/sample.pdf');
  });

  describe('異常系', () => {
    it('入力ファイルが存在しない場合は ParseError をスローする', async () => {
      vi.mocked(fs.existsSync).mockReturnValue(false);
      await expect(runGenerate('missing.md', { format: 'html', out: '.' })).rejects.toThrow(
        ParseError,
      );
    });

    it('拡張子が .md / .markdown 以外の場合は ParseError をスローする', async () => {
      await expect(runGenerate('input.txt', { format: 'html', out: '.' })).rejects.toThrow(
        ParseError,
      );
    });

    it('テンプレートファイルの拡張子が出力形式と合わない場合は GeneratorError をスローし何も生成しない', async () => {
      await expect(
        runGenerate('input.md', { format: 'excel', out: '.', template: 'template.html' }),
      ).rejects.toThrow(GeneratorError);
      expect(generateExcel).not.toHaveBeenCalled();
    });

    it('出力する形式のプリセットファイルがない場合は GeneratorError をスローし何も生成しない', async () => {
      vi.mocked(fs.existsSync).mockImplementation((p) => !String(p).endsWith('nothing.xlsx'));
      await expect(
        runGenerate('input.md', { format: 'excel', out: '.', template: 'nothing' }),
      ).rejects.toThrow(GeneratorError);
      expect(generateExcel).not.toHaveBeenCalled();
    });

    it('--name のプロパティがFront Matterにない場合は ParseError をスローし何も生成しない', async () => {
      await expect(
        runGenerate('input.md', { format: 'html', out: '.', name: 'meta.filename' }),
      ).rejects.toThrow(ParseError);
      expect(generateHtml).not.toHaveBeenCalled();
    });
  });

  describe('正常系', () => {
    it('ステップ数としてH2（##）の数を表示する', async () => {
      const step = (content: string, index: number) => ({
        symbol: '##' as const,
        content,
        index,
        children: [],
      });
      vi.mocked(parseMarkdown).mockReturnValue({
        ...SAMPLE_DOC,
        root: {
          ...SAMPLE_DOC.root,
          children: [
            {
              symbol: '#',
              content: '大項目',
              index: 1,
              children: [step('手順1', 1), step('手順2', 2), step('手順3', 3)],
            },
          ],
        },
      });
      const log = vi.spyOn(console, 'log').mockImplementation(() => undefined);
      await runGenerate('input.md', { format: 'html', out: '.' });
      expect(log.mock.calls.some(([msg]) => String(msg).includes('ステップ数: 3 '))).toBe(true);
      log.mockRestore();
    });

    it('format=html の場合は generateHtml のみを呼び出す', async () => {
      await runGenerate('input.md', { format: 'html', out: '.' });
      expect(generateHtml).toHaveBeenCalledTimes(1);
      expect(generateExcel).not.toHaveBeenCalled();
    });

    it('format=excel の場合は generateExcel のみを呼び出す', async () => {
      await runGenerate('input.md', { format: 'excel', out: '.' });
      expect(generateExcel).toHaveBeenCalledTimes(1);
      expect(generateHtml).not.toHaveBeenCalled();
    });

    it('format=pdf の場合は generatePdf のみを呼び出し、--browser の値を渡す', async () => {
      await runGenerate('input.md', { format: 'pdf', out: '.', browser: 'C:/edge.exe' });
      expect(generatePdf).toHaveBeenCalledWith(
        SAMPLE_DOC,
        expect.any(String),
        expect.any(String),
        undefined,
        undefined,
        'C:/edge.exe',
      );
      expect(generateHtml).not.toHaveBeenCalled();
      expect(generateExcel).not.toHaveBeenCalled();
    });

    it('PDFのみ出力する場合も、.htmlテンプレートがgeneratePdfに渡される', async () => {
      await runGenerate('input.md', { format: 'pdf', out: '.', template: 'my-template.html' });
      expect(vi.mocked(generatePdf).mock.calls[0][3]).toBe('my-template.html');
    });

    it('プリセット名指定時、PDFにはプリセットの.htmlテンプレートが渡される', async () => {
      await runGenerate('input.md', { format: 'pdf', out: '.', template: 'simple' });
      expect(vi.mocked(generatePdf).mock.calls[0][3]).toBe(path.join(PRESET_DIR, 'simple.html'));
    });

    it('.htmlテンプレート指定時、generateHtmlにテンプレートパスが渡される', async () => {
      await runGenerate('input.md', {
        format: 'html',
        out: '.',
        template: 'my-template.html',
      });
      expect(generateHtml).toHaveBeenCalledWith(
        SAMPLE_DOC,
        expect.any(String),
        expect.any(String),
        'my-template.html',
        undefined,
      );
    });

    it('--name 指定時、Front Matterの値が出力ファイル名として渡される', async () => {
      vi.mocked(parseMarkdown).mockReturnValue({ ...SAMPLE_DOC, meta: { filename: '手順書_v1' } });
      await runGenerate('input.md', { format: 'excel', out: '.', name: 'meta.filename' });
      expect(generateExcel).toHaveBeenCalledWith(
        expect.anything(),
        expect.any(String),
        expect.any(String),
        undefined,
        '手順書_v1',
      );
    });

    it('--name 未指定時は出力ファイル名を渡さない', async () => {
      await runGenerate('input.md', { format: 'html', out: '.' });
      expect(vi.mocked(generateHtml).mock.calls[0][4]).toBeUndefined();
    });

    it('プリセット名指定時、出力形式に合うプリセットのテンプレートパスが渡される', async () => {
      await runGenerate('input.md', { format: 'excel', out: '.', template: 'official' });
      expect(vi.mocked(generateExcel).mock.calls[0][3]).toBe(
        path.join(PRESET_DIR, 'official.xlsx'),
      );
    });

    it('.xlsxテンプレート指定時、generateExcelにテンプレートパスが渡される', async () => {
      await runGenerate('input.md', {
        format: 'excel',
        out: '.',
        template: 'my-template.xlsx',
      });
      expect(generateExcel).toHaveBeenCalledWith(
        SAMPLE_DOC,
        expect.any(String),
        expect.any(String),
        'my-template.xlsx',
        undefined,
      );
    });
  });
});

describe('resolveOutputBaseName', () => {
  it('meta.プロパティ名 で指定した値を返す（前後の空白は除く）', () => {
    expect(resolveOutputBaseName({ filename: ' 手順書_v1 ' }, 'meta.filename')).toBe('手順書_v1');
  });

  it('meta. で始まらない指定は ParseError をスローする', () => {
    expect(() => resolveOutputBaseName({ filename: 'a' }, 'filename')).toThrow(ParseError);
    expect(() => resolveOutputBaseName({ filename: 'a' }, 'meta.')).toThrow(ParseError);
  });

  it('値が未定義または空の場合は ParseError をスローする', () => {
    expect(() => resolveOutputBaseName({}, 'meta.filename')).toThrow(ParseError);
    expect(() => resolveOutputBaseName({ filename: '  ' }, 'meta.filename')).toThrow(ParseError);
  });

  it.each(['../evil', 'a/b', 'a\b', 'a:b', 'a*b', 'a?b', '..'])(
    'ファイル名に使えない値 %s は ParseError をスローする',
    (value) => {
      expect(() => resolveOutputBaseName({ filename: value }, 'meta.filename')).toThrow(ParseError);
    },
  );
});

describe('parseFormat', () => {
  it('前後の空白・大文字小文字を整理して出力形式を返す', () => {
    expect(parseFormat('pdf')).toBe('pdf');
    expect(parseFormat(' Excel ')).toBe('excel');
  });

  it.each(['html,excel', 'html,', 'both', 'docx', ''])(
    '不正な値 %s（複数指定を含む）は ParseError をスローする',
    (value) => {
      expect(() => parseFormat(value)).toThrow(ParseError);
    },
  );
});

describe('isPresetName', () => {
  it('拡張子もパス区切りもない値はプリセット名とみなす', () => {
    expect(isPresetName('simple')).toBe(true);
  });

  it('拡張子またはパス区切りを含む値はファイルパスとみなす', () => {
    expect(isPresetName('simple.html')).toBe(false);
    expect(isPresetName('./simple')).toBe(false);
    expect(isPresetName('dir\\simple')).toBe(false);
  });
});

describe('resolveTemplatePath', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(fs.existsSync).mockReturnValue(true);
  });

  it('未指定の場合は undefined（既定テンプレート）を返す', () => {
    expect(resolveTemplatePath(undefined, 'html')).toBeUndefined();
  });

  it('プリセット名の場合、HTML・PDFは.html、Excelは.xlsxのパスを返す', () => {
    expect(resolveTemplatePath('simple', 'html')).toBe(path.join(PRESET_DIR, 'simple.html'));
    expect(resolveTemplatePath('simple', 'pdf')).toBe(path.join(PRESET_DIR, 'simple.html'));
    expect(resolveTemplatePath('simple', 'excel')).toBe(path.join(PRESET_DIR, 'simple.xlsx'));
  });

  it('出力形式のプリセットファイルがない場合は GeneratorError をスローする', () => {
    vi.mocked(fs.existsSync).mockImplementation((p) => !String(p).endsWith('.xlsx'));
    expect(() => resolveTemplatePath('simple', 'excel')).toThrow(GeneratorError);
  });

  it('ファイルパスの拡張子が出力形式と合えば、そのパスを返す', () => {
    expect(resolveTemplatePath('my.xlsx', 'excel')).toBe('my.xlsx');
    expect(resolveTemplatePath('my.HTM', 'pdf')).toBe('my.HTM');
  });

  it.each([
    ['my.xlsx', 'html'],
    ['my.html', 'excel'],
    ['my.docx', 'pdf'],
  ] as const)('ファイル %s を %s に指定すると GeneratorError をスローする', (file, format) => {
    expect(() => resolveTemplatePath(file, format)).toThrow(GeneratorError);
  });
});

describe('selectPresetNames', () => {
  const files = ['simple.xlsx', 'default.html', 'default.xlsx', 'slide.html', 'memo.txt'];

  it('HTML・PDFは.html、Excelは.xlsxのあるプリセット名を昇順で返す', () => {
    expect(selectPresetNames(files, 'html')).toEqual(['default', 'slide']);
    expect(selectPresetNames(files, 'pdf')).toEqual(['default', 'slide']);
    expect(selectPresetNames(files, 'excel')).toEqual(['default', 'simple']);
  });

  it('該当するファイルがない場合は空配列を返す', () => {
    expect(selectPresetNames(['memo.txt'], 'html')).toEqual([]);
  });
});

describe('listPresetTemplates', () => {
  it('プリセットディレクトリのファイルだけを対象にする（サブフォルダは除く）', () => {
    const entry = (name: string, isFile: boolean): fs.Dirent =>
      ({ name, isFile: () => isFile }) as fs.Dirent;
    vi.mocked(fs.readdirSync).mockReturnValue([
      entry('default.html', true),
      entry('old.html', false),
    ] as unknown as ReturnType<typeof fs.readdirSync>);
    expect(listPresetTemplates('html')).toEqual(['default']);
    expect(fs.readdirSync).toHaveBeenCalledWith(PRESET_DIR, { withFileTypes: true });
  });
});
