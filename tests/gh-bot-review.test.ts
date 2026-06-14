// SPDX-License-Identifier: Apache-2.0
// Copyright (c) 2025-2026 Four Bytes

import { describe, it, expect } from 'bun:test';
import {
  parseCodeRabbit,
  parseCubicDev,
  parseDependabot,
  parseBotContent,
} from '../src/tools/gh-bot-review';

// ────────────────────────────────────────────────────────────────
// Unit tests — parseCodeRabbit
// ────────────────────────────────────────────────────────────────

describe('parseCodeRabbit', () => {
  it('parses peer dependency finding', () => {
    const body = `Verify each finding against current code. Fix only still-valid issues, skip the
rest with a brief reason, keep changes minimal, and validate.

Inline comments:
In \`@package.json\`:
- Line 35: The \`@eslint/js\` dependency at version 10.0.1 requires eslint ^10.0.0 as a peer dependency but eslint ^9.0.0 is installed.`;

    const findings = parseCodeRabbit(body);
    expect(findings).toHaveLength(1);
    expect(findings[0]!.bot).toBe('coderabbitai');
    expect(findings[0]!.type).toBe('peer_dependency');
    expect(findings[0]!.severity).toBe('P1');
    expect(findings[0]!.file).toBe('package.json');
    expect(findings[0]!.line).toBe(35);
    expect(findings[0]!.description).toContain('peer dependency');
    expect(findings[0]!.actionable).toBe(true);
  });

  it('parses security nitpick (pin action to commit hash)', () => {
    const body = `Verify each finding against current code.

Inline comments:
In \`@.github/workflows/pr.yml\`:
- Line 25: Pin action to a full-length commit SHA instead of a tag for supply chain security.`;

    const findings = parseCodeRabbit(body);
    expect(findings).toHaveLength(1);
    expect(findings[0]!.bot).toBe('coderabbitai');
    expect(findings[0]!.type).toBe('security');
    expect(findings[0]!.severity).toBe('P2');
    expect(findings[0]!.file).toBe('.github/workflows/pr.yml');
    expect(findings[0]!.line).toBe(25);
    expect(findings[0]!.description).toContain('Pin action');
    expect(findings[0]!.actionable).toBe(true);
  });

  it('parses meta / finishing touches comment', () => {
    const body = `## 🧑‍💻 Prompt for AI agents (finishing touches)

Let me know if there are any remaining issues or if you'd like me to refine any of the changes further.`;

    const findings = parseCodeRabbit(body);
    expect(findings).toHaveLength(1);
    expect(findings[0]!.bot).toBe('coderabbitai');
    expect(findings[0]!.type).toBe('meta');
    expect(findings[0]!.severity).toBe('info');
    expect(findings[0]!.actionable).toBe(false);
  });

  it('parses multiple findings in same body', () => {
    const body = `Verify each finding:

In \`@package.json\`:
- Line 10: First finding description.
- Line 20: Second finding description.

In \`@src/index.ts\`:
- Line 42: Third finding description.`;

    const findings = parseCodeRabbit(body);
    expect(findings).toHaveLength(3);
    expect(findings[0]!.file).toBe('package.json');
    expect(findings[0]!.line).toBe(10);
    expect(findings[1]!.file).toBe('package.json');
    expect(findings[1]!.line).toBe(20);
    expect(findings[2]!.file).toBe('src/index.ts');
    expect(findings[2]!.line).toBe(42);
  });

  it('returns empty array for empty body', () => {
    const findings = parseCodeRabbit('');
    expect(findings).toHaveLength(0);
  });

  it('returns empty array for non-bot content', () => {
    const findings = parseCodeRabbit('This is a normal human review comment.');
    expect(findings).toHaveLength(0);
  });
});

// ────────────────────────────────────────────────────────────────
// Unit tests — parseCubicDev
// ────────────────────────────────────────────────────────────────

describe('parseCubicDev', () => {
  it('parses a P1 violation', () => {
    const body = `<file name="src/tools/append-file.ts">
<violation number="1" location="src/tools/append-file.ts:48">
P1: after_line: -1 is placed at the wrong position in prepend mode. The logic should check for prepend mode before placing the marker.
</violation>
</file>`;

    const findings = parseCubicDev(body);
    expect(findings).toHaveLength(1);
    expect(findings[0]!.bot).toBe('cubic-dev-ai');
    expect(findings[0]!.type).toBe('bug');
    expect(findings[0]!.severity).toBe('P1');
    expect(findings[0]!.file).toBe('src/tools/append-file.ts');
    expect(findings[0]!.line).toBe(48);
    expect(findings[0]!.description).toContain('after_line: -1');
    expect(findings[0]!.actionable).toBe(true);
  });

  it('parses a P2 violation', () => {
    const body = `<file name="src/tools/gh-pr-review.ts">
<violation number="2" location="src/tools/gh-pr-review.ts:72">
P2: Variable \`body\` is reassigned but not used after reassignment. Consider removing the dead assignment.
</violation>
</file>`;

    const findings = parseCubicDev(body);
    expect(findings).toHaveLength(1);
    expect(findings[0]!.bot).toBe('cubic-dev-ai');
    expect(findings[0]!.type).toBe('bug');
    expect(findings[0]!.severity).toBe('P2');
    expect(findings[0]!.file).toBe('src/tools/gh-pr-review.ts');
    expect(findings[0]!.line).toBe(72);
    expect(findings[0]!.description).toContain('Variable');
    expect(findings[0]!.actionable).toBe(true);
  });

  it('parses multiple violations in same file', () => {
    const body = `<file name="src/index.ts">
<violation number="1" location="src/index.ts:10">
P1: First violation description.
</violation>
<violation number="2" location="src/index.ts:25">
P2: Second violation description.
</violation>
</file>`;

    const findings = parseCubicDev(body);
    expect(findings).toHaveLength(2);
    expect(findings[0]!.severity).toBe('P1');
    expect(findings[0]!.line).toBe(10);
    expect(findings[1]!.severity).toBe('P2');
    expect(findings[1]!.line).toBe(25);
  });

  it('parses violations across multiple files', () => {
    const body = `<file name="src/a.ts">
<violation number="1" location="src/a.ts:5">
P1: Bug in a.ts.
</violation>
</file>
<file name="src/b.ts">
<violation number="2" location="src/b.ts:15">
P2: Warning in b.ts.
</violation>
</file>`;

    const findings = parseCubicDev(body);
    expect(findings).toHaveLength(2);
    expect(findings[0]!.file).toBe('src/a.ts');
    expect(findings[1]!.file).toBe('src/b.ts');
  });

  it('returns empty array for empty body', () => {
    const findings = parseCubicDev('');
    expect(findings).toHaveLength(0);
  });

  it('returns empty array for non-violation content', () => {
    const findings = parseCubicDev('Just some text without violation tags.');
    expect(findings).toHaveLength(0);
  });

  it('handles violation without P1/P2 prefix', () => {
    const body = `<file name="src/tools/foo.ts">
<violation number="1" location="src/tools/foo.ts:99">
Some description without a severity prefix.
</violation>
</file>`;

    const findings = parseCubicDev(body);
    expect(findings).toHaveLength(1);
    expect(findings[0]!.severity).toBe('P2');
    expect(findings[0]!.description).toBe('Some description without a severity prefix.');
  });
});

// ────────────────────────────────────────────────────────────────
// Unit tests — parseDependabot
// ────────────────────────────────────────────────────────────────

describe('parseDependabot', () => {
  it('parses a dependency bump from PR body', () => {
    const body = 'Bumps @eslint/js from 9.0.0 to 10.0.1';

    const findings = parseDependabot(body);
    expect(findings).toHaveLength(1);
    expect(findings[0]!.bot).toBe('dependabot');
    expect(findings[0]!.type).toBe('dependency');
    expect(findings[0]!.severity).toBe('info');
    expect(findings[0]!.description).toBe('Bump @eslint/js from 9.0.0 to 10.0.1');
    expect(findings[0]!.suggestion).toContain('Review changelog');
    expect(findings[0]!.actionable).toBe(true);
  });

  it('parses "Bump" singular form', () => {
    const body = 'Bump typescript from 5.0.0 to 5.7.3';

    const findings = parseDependabot(body);
    expect(findings).toHaveLength(1);
    expect(findings[0]!.description).toBe('Bump typescript from 5.0.0 to 5.7.3');
  });

  it('returns empty array for non-bump content', () => {
    const findings = parseDependabot('This is not a dependency bump message.');
    expect(findings).toHaveLength(0);
  });

  it('returns empty array for empty body', () => {
    const findings = parseDependabot('');
    expect(findings).toHaveLength(0);
  });
});

// ────────────────────────────────────────────────────────────────
// Unit tests — parseBotContent (dispatch)
// ────────────────────────────────────────────────────────────────

describe('parseBotContent', () => {
  it('dispatches to coderabbitai parser for coderabbitai[bot]', () => {
    const body = `In \`@package.json\`:
- Line 5: Some finding.`;

    const findings = parseBotContent(body, 'coderabbitai[bot]');
    expect(findings).toHaveLength(1);
    expect(findings[0]!.bot).toBe('coderabbitai');
  });

  it('dispatches to cubic-dev-ai parser for cubic-dev-ai[bot]', () => {
    const body = `<file name="src/test.ts">
<violation number="1" location="src/test.ts:10">
P1: Bug.
</violation>
</file>`;

    const findings = parseBotContent(body, 'cubic-dev-ai[bot]');
    expect(findings).toHaveLength(1);
    expect(findings[0]!.bot).toBe('cubic-dev-ai');
  });

  it('dispatches to dependabot parser for dependabot[bot]', () => {
    const body = 'Bumps lodash from 4.17.20 to 4.17.21.';

    const findings = parseBotContent(body, 'dependabot[bot]');
    expect(findings).toHaveLength(1);
    expect(findings[0]!.bot).toBe('dependabot');
  });

  it('returns empty array for unknown user', () => {
    const findings = parseBotContent('some content', 'human-user');
    expect(findings).toHaveLength(0);
  });

  it('handles mixed content with coderabbitai prefix match', () => {
    const body = `In \`@file.ts\`:
- Line 1: A finding.`;

    const findings = parseBotContent(body, 'coderabbitai[bot]');
    expect(findings).toHaveLength(1);
  });
});

// ────────────────────────────────────────────────────────────────
// Edge cases
// ────────────────────────────────────────────────────────────────

describe('edge cases', () => {
  it('handles body with very long descriptions', () => {
    const longDesc = 'A'.repeat(1000);
    const body = `In \`@file.ts\`:\n- Line 1: ${longDesc}`;

    const findings = parseCodeRabbit(body);
    expect(findings).toHaveLength(1);
    expect(findings[0]!.description.length).toBe(1000);
  });

  it('handles body with unusual whitespace', () => {
    const body = `In \`@file.ts\`:
   -    Line   42   :   Trailing whitespace content.   `;

    const findings = parseCodeRabbit(body);
    // Unusual spacing between "Line" and the number may not match the pattern
    // Only check that the function doesn't crash
    expect(Array.isArray(findings)).toBe(true);
  });
});
