// SPDX-License-Identifier: Apache-2.0
// Copyright (c) 2025-2026 Four Bytes

import { describe, expect, it } from 'bun:test';
import { parseColour, quantizeKey } from '../src/lib/imagelab/colour.ts';

describe('parseColour functional notation', () => {
  it('rejects numeric tokens with trailing text', () => {
    expect(() => parseColour('rgb(12abc,0,0)')).toThrow(/invalid colour/);
    expect(() => parseColour('rgb(12px,0,0)')).toThrow(/invalid colour/);
    expect(() => parseColour('rgba(0,0,0,0.5x)')).toThrow(/invalid colour/);
    expect(() => parseColour('rgb(1e,0,0)')).toThrow(/invalid colour/);
    expect(() => parseColour('rgb(0x10,0,0)')).toThrow(/invalid colour/);
  });

  it('rejects non-finite numeric tokens', () => {
    expect(() => parseColour('rgb(Infinity,0,0)')).toThrow(/invalid colour/);
    expect(() => parseColour('rgb(0,NaN,0)')).toThrow(/invalid colour/);
  });

  it('accepts complete numeric and percentage tokens', () => {
    expect(parseColour('rgb(12.5, 0, 0)')).toEqual({ r: 13, g: 0, b: 0, a: 255 });
    expect(parseColour('rgb(10%, 0, 0)')).toEqual({ r: 26, g: 0, b: 0, a: 255 });
  });

  it('treats percentage alpha as a byte value instead of unit alpha', () => {
    expect(parseColour('rgba(0,0,0,0.2%)')).toEqual({ r: 0, g: 0, b: 0, a: 1 });
    expect(parseColour('rgba(0,0,0,50%)')).toEqual({ r: 0, g: 0, b: 0, a: 128 });
    expect(parseColour('rgba(0,0,0,100%)')).toEqual({ r: 0, g: 0, b: 0, a: 255 });
  });

  it('keeps unit alpha semantics for decimal values', () => {
    expect(parseColour('rgba(0,0,0,0.5)')).toEqual({ r: 0, g: 0, b: 0, a: 128 });
    expect(parseColour('rgba(0,0,0,128)')).toEqual({ r: 0, g: 0, b: 0, a: 128 });
  });
});

describe('parseColour named colours', () => {
  it('resolves own named colours', () => {
    expect(parseColour('RED')).toEqual({ r: 255, g: 0, b: 0, a: 255 });
    expect(parseColour('grey')).toEqual({ r: 128, g: 128, b: 128, a: 255 });
  });

  it('does not resolve inherited property names', () => {
    for (const name of ['constructor', 'toString', '__proto__', 'hasOwnProperty']) {
      expect(() => parseColour(name)).toThrow(/invalid colour/);
    }
  });
});

describe('quantizeKey', () => {
  it('is collision-free across the whole 3-bit grid', () => {
    const bits = 3;
    const levels = (1 << bits) - 1;
    const sample = (digit: number) => Math.round((digit / levels) * 255);
    const keys = new Set<number>();
    for (let r = 0; r <= levels; r++) {
      for (let g = 0; g <= levels; g++) {
        for (let b = 0; b <= levels; b++) {
          keys.add(quantizeKey({ r: sample(r), g: sample(g), b: sample(b), a: 255 }, bits));
        }
      }
    }
    expect(keys.size).toBe((levels + 1) ** 3);
  });

  it('keeps boundary-adjacent buckets distinct', () => {
    const level = (digit: number) => Math.round((digit / 7) * 255);
    const redOne = quantizeKey({ r: level(1), g: 0, b: 0, a: 255 }, 3);
    const greenSeven = quantizeKey({ r: 0, g: level(7), b: 0, a: 255 }, 3);
    expect(redOne).not.toBe(greenSeven);
  });

  it('encodes alpha in the key', () => {
    const opaque = quantizeKey({ r: 10, g: 20, b: 30, a: 255 }, 5);
    const translucent = quantizeKey({ r: 10, g: 20, b: 30, a: 128 }, 5);
    const transparent = quantizeKey({ r: 10, g: 20, b: 30, a: 0 }, 5);
    expect(new Set([opaque, translucent, transparent]).size).toBe(3);
  });
});
