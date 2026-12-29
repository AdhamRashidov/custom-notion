import { describe, expect, it } from 'vitest';
import { copyTitle } from './copy-title.js';

describe('copyTitle', () => {
  it("bo'sh raqamni oladi va qo'shimchani takrorlamaydi", () => {
    expect(copyTitle('Reja', ['Reja'])).toBe('Reja (1)');
    expect(copyTitle('Reja', ['Reja', 'Reja (1)'])).toBe('Reja (2)');
    expect(copyTitle('Reja (1)', ['Reja (1)'])).toBe('Reja (2)');
    expect(copyTitle('Reja (2024)', [])).toBe('Reja (1)');
  });

  it("nomsiz sahifa nomsiz qoladi, uzun nom chegaraga sig'adi", () => {
    expect(copyTitle('', [''])).toBe('');
    expect(copyTitle('a'.repeat(500), [])).toHaveLength(500);
  });
});
