// SPDX-License-Identifier: Apache-2.0
// Copyright (c) 2025-2026 Four Bytes

import { describe, expect, it } from 'bun:test';
import { drawText, textWidth } from '../src/lib/imagelab/font.ts';
import { createImage } from '../src/lib/imagelab/image.ts';

const WHITE = { r: 255, g: 255, b: 255, a: 255 };

function render(text: string, width = 12, height = 9) {
  const image = createImage(width, height);
  drawText(image, 0, 0, text, WHITE);
  return Array.from(image.data);
}

describe('textWidth', () => {
  it('counts Unicode code points rather than UTF-16 units', () => {
    expect(textWidth('')).toBe(0);
    expect(textWidth('A')).toBe(5);
    expect(textWidth('AB')).toBe(11);
    expect(textWidth('😀')).toBe(5);
    expect(textWidth('ß')).toBe(5);
  });
});

describe('drawText glyph selection', () => {
  it('renders unsupported Unicode as exactly one fallback glyph', () => {
    expect(render('ß')).toEqual(render('?'));
    expect(render('😀')).toEqual(render('?'));
  });

  it('still uppercases supported ASCII letters', () => {
    expect(render('a', 6)).toEqual(render('A', 6));
    expect(render('z', 6)).toEqual(render('Z', 6));
  });

  it('lays out one advance per code point', () => {
    // A Japanese character is a single code point and a single fallback glyph.
    expect(textWidth('あ')).toBe(textWidth('?'));
    expect(render('あ', 6)).toEqual(render('?', 6));
  });
});
