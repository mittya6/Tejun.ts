import readline from 'readline/promises';

/**
 * 番号選択の入力を、選択肢のインデックスに変換する
 *
 * 空入力は先頭（1番）を選んだものとみなす。
 *
 * @param input 入力された文字列
 * @param count 選択肢の数
 * @returns 選択肢のインデックス（0始まり）。範囲外・数値以外なら undefined
 */
export function parseSelection(input: string, count: number): number | undefined {
  const trimmed = input.trim();
  if (trimmed === '') return 0;
  if (!/^\d+$/.test(trimmed)) return undefined;
  const index = Number(trimmed) - 1;
  return index >= 0 && index < count ? index : undefined;
}

/**
 * 番号付きの選択肢を表示し、ユーザーに1つ選ばせる
 *
 * 正しい番号が入力されるまで繰り返し尋ねる。
 *
 * @param question 質問文
 * @param choices 選択肢
 * @returns 選ばれた選択肢
 */
export async function selectOption(question: string, choices: readonly string[]): Promise<string> {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  try {
    console.log(`\n${question}`);
    choices.forEach((choice, i) => console.log(`  ${i + 1}) ${choice}`));
    for (;;) {
      const answer = await rl.question(
        `番号を入力してください [1-${choices.length}]（Enterで1）: `,
      );
      const index = parseSelection(answer, choices.length);
      if (index !== undefined) return choices[index];
      console.log('  正しい番号を入力してください。');
    }
  } finally {
    rl.close();
  }
}
