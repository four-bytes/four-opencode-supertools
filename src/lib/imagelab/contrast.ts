// SPDX-License-Identifier: Apache-2.0
// Copyright (c) 2025-2026 Four Bytes

import { contrastRatio, parseColour } from './colour.ts';

export interface ContrastPair {
  label?: string;
  foreground: string;
  background: string;
}

export interface ContrastEntry {
  label?: string;
  foreground: string;
  background: string;
  ratio: number;
  aa: boolean;
  aaa: boolean;
  largeTextAa: boolean;
  largeTextAaa: boolean;
}

export function contrastEntry(pair: ContrastPair): ContrastEntry {
  const foreground = parseColour(pair.foreground);
  const background = parseColour(pair.background);
  const ratio = contrastRatio(foreground, background);
  return {
    label: pair.label,
    foreground: pair.foreground,
    background: pair.background,
    // Keep the raw ratio: rounding it to two decimals could display 4.5 while
    // `aa` is false for a 4.49… value, contradicting the pass flag.
    ratio,
    aa: ratio >= 4.5,
    aaa: ratio >= 7,
    largeTextAa: ratio >= 3,
    largeTextAaa: ratio >= 4.5,
  };
}

const FOREGROUND_KEYS = new Set([
  'fg',
  'foreground',
  'text',
  'textcolor',
  'textcolour',
  'colour',
  'color',
  'pen',
  'ink',
  'primary',
]);

const BACKGROUND_KEYS = new Set([
  'bg',
  'background',
  'back',
  'paper',
  'surface',
  'backgroundcolor',
  'backgroundcolour',
]);

const MAX_PAIRS = 200;
const MAX_DEPTH = 8;
const MAX_LABEL_SEGMENT = 64;
const MAX_LABEL_LENGTH = 200;
const ELLIPSIS = '…';

function clipText(text: string, max: number): string {
  if (text.length <= max) {
    return text;
  }
  return `${[...text].slice(0, max).join('')}${ELLIPSIS}`;
}

function normalizeKey(key: string): string {
  return key.toLowerCase().replace(/[_-]/g, '');
}

export function collectSkinPairs(json: unknown, defaultBackground: string): ContrastPair[] {
  const pairs: ContrastPair[] = [];

  const walk = (node: unknown, path: string, depth: number): void => {
    if (pairs.length >= MAX_PAIRS || depth > MAX_DEPTH) {
      return;
    }
    if (Array.isArray(node)) {
      for (let index = 0; index < node.length && pairs.length < MAX_PAIRS; index++) {
        walk(node[index], `${path}[${index}]`, depth + 1);
      }
      return;
    }
    if (!node || typeof node !== 'object') {
      return;
    }
    const object = node as Record<string, unknown>;
    const keys = Object.keys(object);

    let background: string | undefined;
    for (const key of keys) {
      const value = object[key];
      if (typeof value === 'string' && BACKGROUND_KEYS.has(normalizeKey(key))) {
        try {
          parseColour(value);
          background = value;
          break;
        } catch {
          // ignore unparseable background values
        }
      }
    }

    for (const key of keys) {
      if (pairs.length >= MAX_PAIRS) {
        return;
      }
      const value = object[key];
      if (typeof value !== 'string' || !FOREGROUND_KEYS.has(normalizeKey(key))) {
        continue;
      }
      try {
        parseColour(value);
      } catch {
        continue;
      }
      pairs.push({
        label: clipText(
          path ? `${path}.${clipText(key, MAX_LABEL_SEGMENT)}` : clipText(key, MAX_LABEL_SEGMENT),
          MAX_LABEL_LENGTH
        ),
        foreground: value,
        background: background ?? defaultBackground,
      });
    }

    for (const key of keys) {
      if (pairs.length >= MAX_PAIRS) {
        return;
      }
      const value = object[key];
      if (value && typeof value === 'object') {
        const segment = clipText(key, MAX_LABEL_SEGMENT);
        walk(value, path ? `${path}.${segment}` : segment, depth + 1);
      }
    }
  };

  walk(json, '', 0);
  return pairs;
}
