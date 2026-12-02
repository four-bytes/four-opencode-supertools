// SPDX-License-Identifier: Apache-2.0
// Copyright (c) 2025-2026 Four Bytes

import { describe, it, expect, beforeEach, afterEach } from 'bun:test';
import type { PluginInput } from '@opencode-ai/plugin';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import supertools from '../src/four-opencode-supertools';
import { getLspRegistry, peekLspRegistry, resetLspRegistry } from '../src/lib/lsp-registry';
import { mockLspServer } from './helpers';

const FourOpencodeSupertools = supertools.server;

let dir: string;

function write(path: string, content = ''): string {
  const full = join(dir, path);
  mkdirSync(dirname(full), { recursive: true });
  writeFileSync(full, content, 'utf8');
  return full;
}

function pluginContext(): PluginInput {
  return {
    directory: dir,
    worktree: dir,
  } as unknown as PluginInput;
}

beforeEach(() => {
  resetLspRegistry();
  dir = mkdtempSync(join(tmpdir(), 'supertools-plugin-dispose-'));
});

afterEach(() => {
  resetLspRegistry();
  rmSync(dir, { recursive: true, force: true });
});

describe('LSP registry singleton peek', () => {
  it('is null before creation and returns the same instance afterwards', () => {
    expect(peekLspRegistry()).toBeNull();

    const registry = getLspRegistry();
    expect(peekLspRegistry()).toBe(registry);
  });
});

describe('plugin dispose hook', () => {
  it('is returned by the entry and is a no-op without a registry', async () => {
    const hooks = await FourOpencodeSupertools(pluginContext(), {});

    expect(typeof hooks.dispose).toBe('function');
    expect(peekLspRegistry()).toBeNull();

    await hooks.dispose?.();

    expect(peekLspRegistry()).toBeNull();
  });

  it('shuts down a pooled fake LSP client', async () => {
    const marker = join(dir, 'exit.marker');
    const file = write('plugin/main.fake');

    const registry = getLspRegistry(
      [
        {
          id: 'fake',
          command: ['bun', '-e', mockLspServer(marker)],
          languageId: 'fake',
          extensions: ['.fake'],
        },
      ],
      { idleTimeoutMs: -1 }
    );

    const resolved = registry.resolveServer(file, { configRoot: dir });
    expect(resolved).not.toBeNull();
    expect(registry.poolSize).toBe(1);
    expect(existsSync(marker)).toBe(false);

    const hooks = await FourOpencodeSupertools(pluginContext(), {});
    await hooks.dispose?.();

    expect(registry.poolSize).toBe(0);
    expect(existsSync(marker)).toBe(true);
  });
});
