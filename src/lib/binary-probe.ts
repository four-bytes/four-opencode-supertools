// SPDX-License-Identifier: Apache-2.0
// Copyright (c) 2025-2026 Four Bytes

/**
 * Probe whether a command actually runs, not just whether a binary sits on PATH.
 *
 * Why: rustup installs a `rust-analyzer` proxy into ~/.cargo/bin even when the
 * component is missing — `which` finds it, but every call fails with
 * "Unknown binary 'rust-analyzer' in official toolchain" (#162). The proxy
 * takes ~1 s to fail, so results are cached per process for a short TTL.
 */

const PROBE_TIMEOUT_MS = 5_000;
const DEFAULT_TTL_MS = 60_000;

const cache = new Map<string, { ok: boolean; at: number }>();

/** True when `command` exits with 0 within the timeout. Cached for `ttlMs`. */
export function probeSucceeds(command: string[], ttlMs: number = DEFAULT_TTL_MS): boolean {
  if (command.length === 0) return false;
  const key = command.join('\0');
  const hit = cache.get(key);
  const now = Date.now();
  if (hit && now - hit.at < ttlMs) return hit.ok;

  let ok: boolean;
  try {
    const proc = Bun.spawnSync(command, {
      stdout: 'ignore',
      stderr: 'ignore',
      timeout: PROBE_TIMEOUT_MS,
    });
    ok = proc.exitCode === 0;
  } catch {
    ok = false;
  }
  cache.set(key, { ok, at: now });
  return ok;
}

/** Test seam: forget cached probe results. */
export function clearProbeCache(): void {
  cache.clear();
}
