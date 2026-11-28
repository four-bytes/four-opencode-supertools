// SPDX-License-Identifier: Apache-2.0
// Copyright (c) 2025-2026 Four Bytes

import { existsSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';

// Nearest directory at or above `dir` that holds a Cargo.toml; cargo runs from there.
export function findCargoRootFromDir(dir: string): string | null {
  let current = resolve(dir);
  for (;;) {
    if (existsSync(join(current, 'Cargo.toml'))) return current;
    const parent = dirname(current);
    if (parent === current) return null;
    current = parent;
  }
}

// Nearest directory above the file that holds a Cargo.toml; cargo runs from there.
export function findCargoRoot(filePath: string): string | null {
  return findCargoRootFromDir(dirname(resolve(filePath)));
}

// Parse `cargo metadata --format-version 1 --no-deps` output for the workspace root.
// Clippy reports diagnostic paths relative to this root, not to the crate root.
export function parseCargoWorkspaceRoot(metadataJson: string): string | null {
  try {
    const metadata = JSON.parse(metadataJson) as { workspace_root?: unknown };
    return typeof metadata.workspace_root === 'string' ? metadata.workspace_root : null;
  } catch {
    return null;
  }
}

export const CARGO_METADATA_ARGS = ['cargo', 'metadata', '--format-version', '1', '--no-deps'];

// `cargo test --test <name>` selector for integration tests under <root>/tests/, else no filter.
export function cargoTestArgs(cargoRoot: string, testFile: string): string[] {
  const testsDir = join(resolve(cargoRoot), 'tests');
  const absFile = resolve(testFile);
  if (dirname(absFile) === testsDir && absFile.endsWith('.rs')) {
    return ['--test', basename(absFile, '.rs')];
  }
  return [];
}
