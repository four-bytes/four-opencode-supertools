// SPDX-License-Identifier: Apache-2.0
// Copyright (c) 2025-2026 Four Bytes

import type { Plugin } from '@opencode-ai/plugin';
import { define } from '@opencode/plugin/promise/plugin';
import { buildToolMap } from './lib/modules/registry';
import { peekLspRegistry } from './lib/lsp-registry';
import type { ToolLocation, V2ToolEditor } from './lib/v2-adapter';
import { toV2Registration } from './lib/v2-adapter';

const PLUGIN_ID = 'four-opencode-supertools';

const disposeLspRegistry = async (): Promise<void> => {
  await peekLspRegistry()?.dispose();
};

/**
 * V1 entrypoint — OpenCode calls this as a plugin function or via `server`.
 *
 * Still the source of truth for the tool map: the V2 adapter in `setup`
 * rebuilds the same tools from the same `buildToolMap`.
 */
const server: Plugin = async (ctx, options) => {
  const logger = (level: 'warn' | 'info' | 'debug', message: string) => {
    try {
      void ctx?.client?.app
        ?.log({ body: { service: PLUGIN_ID, level, message } })
        ?.catch?.(() => {});
    } catch {
      // never throw from logging
    }
  };

  const tool = await buildToolMap(options, {
    directory: ctx?.directory,
    worktree: ctx?.worktree,
    logger,
  });

  return { tool, dispose: disposeLspRegistry };
};

/**
 * Dual-support default export.
 *
 * - V2 (OpenCode ≥ 2) picks up `setup` and registers the tools via
 *   `ctx.tool.transform`, returning the cleanup that used to be `dispose`.
 * - V1 (OpenCode ≥ 1.18.29) picks up `server` and gets the classic tool map.
 */
export default {
  ...define({
    id: PLUGIN_ID,
    async setup(ctx) {
      const directory = ctx.location?.directory ?? process.cwd();
      const worktree = ctx.location?.project?.directory ?? directory;
      const location: ToolLocation = { directory, worktree };

      const tools = await buildToolMap(
        ctx.options as Record<string, unknown> | undefined,
        location
      );

      await ctx.tool.transform((editor) => {
        const target = editor as unknown as V2ToolEditor;
        for (const [name, definition] of Object.entries(tools)) {
          target.add(toV2Registration(name, definition, location));
        }
      });

      return disposeLspRegistry;
    },
  }),
  server,
};
