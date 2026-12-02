// SPDX-License-Identifier: Apache-2.0
// Copyright (c) 2025-2026 Four Bytes

import type { ToolResult } from '@opencode-ai/plugin';

type ObjectToolResult = Exclude<ToolResult, string>;

/**
 * Narrow a ToolResult to its structured branch. Tools return a bare string on
 * some error paths and an object everywhere else; tests that inspect metadata
 * need the object branch with a guaranteed metadata bag.
 */
export function toolObject(
  result: ToolResult
): ObjectToolResult & { metadata: NonNullable<ObjectToolResult['metadata']> } {
  if (typeof result === 'string') {
    throw new Error(`Expected a structured tool result, got a string: ${result}`);
  }
  return { ...result, metadata: result.metadata ?? {} };
}

/** Narrow a ToolResult to a string, unwrapping the object branch's output. */
export function toolString(result: ToolResult): string {
  return typeof result === 'string' ? result : result.output;
}

/**
 * Minimal stdio language server: answers `initialize`/`shutdown`, writes
 * `marker` when it receives `exit`. Used to prove that a dispose path really
 * shut a spawned client down instead of only returning a callable.
 */
export function mockLspServer(marker: string): string {
  return `
const { stdin, stdout } = process;
const fs = require('node:fs');
const marker = ${JSON.stringify(marker)};
let buffer = '';
stdin.setEncoding('utf-8');
stdin.on('data', (chunk) => { buffer += chunk; parse(); });
function parse() {
  while (true) {
    const match = buffer.match(/^Content-Length: (\\d+)\\r\\n\\r\\n/);
    if (!match) break;
    const length = parseInt(match[1], 10);
    const start = match[0].length;
    if (buffer.length < start + length) break;
    const body = buffer.slice(start, start + length);
    buffer = buffer.slice(start + length);
    let msg;
    try { msg = JSON.parse(body); } catch { continue; }
    handle(msg);
  }
}
function send(msg) {
  const json = JSON.stringify(msg);
  stdout.write('Content-Length: ' + Buffer.byteLength(json) + '\\r\\n\\r\\n' + json);
}
function handle(msg) {
  if (msg.method === 'initialize') {
    send({ jsonrpc: '2.0', id: msg.id, result: { capabilities: {} } });
  } else if (msg.method === 'shutdown') {
    send({ jsonrpc: '2.0', id: msg.id, result: null });
  } else if (msg.method === 'exit') {
    fs.writeFileSync(marker, 'exit');
    process.exit(0);
  }
}
`;
}
