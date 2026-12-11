// SPDX-License-Identifier: Apache-2.0
// Copyright (c) 2025-2026 Four Bytes

import { describe, it, expect, afterEach } from 'bun:test';
import { probeSucceeds, clearProbeCache } from '../src/lib/binary-probe';

describe('probeSucceeds (#162)', () => {
  afterEach(() => clearProbeCache());

  it('is true for a command that exits 0', () => {
    expect(probeSucceeds(['true'])).toBe(true);
  });

  it('is false for a command that exits non-zero', () => {
    expect(probeSucceeds(['false'])).toBe(false);
  });

  it('is false for a binary that does not exist', () => {
    expect(probeSucceeds(['nonexistent-binary-xyz-123', '--version'])).toBe(false);
  });

  it('is false for an empty command', () => {
    expect(probeSucceeds([])).toBe(false);
  });

  it('caches the result within the TTL and re-probes after it', () => {
    const marker = `${process.env.TMPDIR ?? '/tmp'}/probe-cache-${process.pid}-${Date.now()}`;
    const cmd = ['sh', '-c', `test -e ${marker}`];
    expect(probeSucceeds(cmd, 60_000)).toBe(false);
    Bun.spawnSync(['touch', marker]);
    try {
      expect(probeSucceeds(cmd, 60_000)).toBe(false); // cached
      expect(probeSucceeds(cmd, 0)).toBe(true); // TTL 0 → probes again
    } finally {
      Bun.spawnSync(['rm', '-f', marker]);
    }
  });
});
