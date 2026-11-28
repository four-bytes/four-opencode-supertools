// SPDX-License-Identifier: Apache-2.0
// Copyright (c) 2025-2026 Four Bytes

import { describe, expect, it } from 'bun:test';
import { blit, createImage, getPixel, setPixel } from '../src/lib/imagelab/image.ts';

describe('getPixel / setPixel coordinate validation', () => {
  it('rejects fractional coordinates in getPixel', () => {
    const image = createImage(2, 1);
    expect(() => getPixel(image, 0.5, 0)).toThrow(RangeError);
    expect(() => getPixel(image, 1, 0.5)).toThrow(RangeError);
  });

  it('ignores fractional coordinates in setPixel', () => {
    const image = createImage(2, 1);
    setPixel(image, 0.5, 0, { r: 255, g: 0, b: 0, a: 255 });
    expect(Array.from(image.data)).toEqual(new Array(8).fill(0));
  });

  it('still reads and writes integer coordinates', () => {
    const image = createImage(2, 1);
    setPixel(image, 1, 0, { r: 1, g: 2, b: 3, a: 4 });
    expect(getPixel(image, 1, 0)).toEqual({ r: 1, g: 2, b: 3, a: 4 });
  });
});

describe('blit', () => {
  it('rejects fractional offsets without touching the destination', () => {
    const dest = createImage(2, 2);
    const src = createImage(1, 1, { r: 9, g: 8, b: 7, a: 6 });
    expect(() => blit(dest, src, 0.5, 0)).toThrow(/integer/);
    expect(() => blit(dest, src, 0, 1.5)).toThrow(/integer/);
    expect(Array.from(dest.data)).toEqual(new Array(16).fill(0));
  });

  it('copies at integer offsets and clips negative offsets', () => {
    const dest = createImage(2, 2);
    const src = createImage(1, 1, { r: 9, g: 8, b: 7, a: 6 });
    blit(dest, src, 1, 1);
    expect(getPixel(dest, 1, 1)).toEqual({ r: 9, g: 8, b: 7, a: 6 });

    blit(dest, src, -1, 0);
    expect(getPixel(dest, 0, 0)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
  });
});
