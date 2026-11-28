// SPDX-License-Identifier: Apache-2.0
// Copyright (c) 2025-2026 Four Bytes

import { describe, expect, it } from 'bun:test';
import { createImage, setPixel } from '../src/lib/imagelab/image.ts';
import { dominantColours, sampleRegion } from '../src/lib/imagelab/palette.ts';

describe('dominantColours', () => {
  it('keeps distinct RGB buckets at shallow quantization depths', () => {
    const image = createImage(2, 1);
    setPixel(image, 0, 0, { r: 255, g: 0, b: 0, a: 255 });
    setPixel(image, 1, 0, { r: 0, g: 255, b: 0, a: 255 });

    const palette = dominantColours(image, { x: 0, y: 0, width: 2, height: 1 }, 8, 1);
    expect(palette).toHaveLength(2);
    expect(palette.map((colour) => colour.hex).sort()).toEqual(['#00ff00', '#ff0000']);
    expect(palette.every((colour) => colour.count === 1 && colour.share === 0.5)).toBe(true);
  });

  it('includes alpha in the bucket key', () => {
    const image = createImage(2, 1);
    setPixel(image, 0, 0, { r: 10, g: 20, b: 30, a: 255 });
    setPixel(image, 1, 0, { r: 10, g: 20, b: 30, a: 0 });

    const palette = dominantColours(image, { x: 0, y: 0, width: 2, height: 1 }, 8, 8);
    expect(palette.map((colour) => colour.hex).sort()).toEqual(['#0a141e', '#0a141e00']);
    expect(palette.every((colour) => colour.count === 1 && colour.share === 0.5)).toBe(true);
  });
});

describe('sampleRegion', () => {
  it('accumulates stats and dominant buckets in one pass', () => {
    const image = createImage(2, 2);
    setPixel(image, 0, 0, { r: 255, g: 0, b: 0, a: 255 });
    setPixel(image, 1, 0, { r: 0, g: 255, b: 0, a: 255 });
    setPixel(image, 0, 1, { r: 0, g: 0, b: 255, a: 255 });
    setPixel(image, 1, 1, { r: 255, g: 255, b: 255, a: 255 });

    // Count raw channel reads: 4 channels x 4 pixels for a single traversal.
    let reads = 0;
    image.data = new Proxy(image.data, {
      get(target, property) {
        if (typeof property === 'string') {
          reads++;
        }
        return Reflect.get(target, property);
      },
    }) as Uint8Array;

    const sample = sampleRegion(image, { x: 0, y: 0, width: 2, height: 2 }, 8);
    expect(reads).toBe(16);
    expect(sample.uniqueColors).toBe(4);
    expect(sample.mean).toBe('#808080');
    expect(sample.dominant).toHaveLength(4);
    expect(sample.dominant.reduce((sum, colour) => sum + colour.count, 0)).toBe(4);
  });
});
