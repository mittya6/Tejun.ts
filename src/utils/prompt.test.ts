import { describe, it, expect } from 'vitest';
import { parseSelection } from './prompt';

describe('parseSelection', () => {
  it('番号を0始まりのインデックスに変換する（前後の空白は除く）', () => {
    expect(parseSelection('1', 3)).toBe(0);
    expect(parseSelection(' 3 ', 3)).toBe(2);
  });

  it('空入力は先頭を選んだものとみなす', () => {
    expect(parseSelection('', 3)).toBe(0);
  });

  it('範囲外・数値以外の入力は undefined を返す', () => {
    expect(parseSelection('0', 3)).toBeUndefined();
    expect(parseSelection('4', 3)).toBeUndefined();
    expect(parseSelection('abc', 3)).toBeUndefined();
    expect(parseSelection('1.5', 3)).toBeUndefined();
    expect(parseSelection('-1', 3)).toBeUndefined();
  });
});
