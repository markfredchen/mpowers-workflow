import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { parseStory, validateStory } from '../../src/core/story.js';
import { readState } from '../../src/core/state.js';

let tempDir: string;

beforeEach(() => {
  tempDir = mkdtempSync(join(tmpdir(), 'mpowers-edge-'));
});

afterEach(() => {
  rmSync(tempDir, { recursive: true, force: true });
});

describe('Edge cases', () => {
  it('handles empty story file', () => {
    const filePath = join(tempDir, 'empty.md');
    writeFileSync(filePath, '');
    expect(() => parseStory(filePath)).toThrow('Empty story file');
  });

  it('handles story with partial frontmatter', () => {
    const filePath = join(tempDir, 'partial.md');
    writeFileSync(filePath, `---
id: US-PARTIAL
---
some content
`);
    const story = parseStory(filePath);
    expect(story.frontmatter.id).toBe('US-PARTIAL');
    const errors = validateStory(story);
    expect(errors.some(e => e.includes('title'))).toBe(true);
  });

  it('handles malformed YAML in story', () => {
    const filePath = join(tempDir, 'malformed.md');
    writeFileSync(filePath, `---
id: [unclosed array
title: bad yaml
---
content
`);
    expect(() => parseStory(filePath)).toThrow();
  });

  it('handles invalid status values', () => {
    const filePath = join(tempDir, 'bad-status.md');
    writeFileSync(filePath, `---
id: US-BAD
title: Bad
status: nonexistent_status
sprint: sprint-001
schema_version: 1
---
content
`);
    const story = parseStory(filePath);
    const errors = validateStory(story);
    expect(errors.some(e => e.includes('invalid status'))).toBe(true);
  });

  it('handles corrupted state.json', () => {
    mkdirSync(join(tempDir, '.mpowers'), { recursive: true });
    writeFileSync(join(tempDir, '.mpowers', 'state.json'), '{{not valid json}}');
    expect(() => readState(tempDir)).toThrow('Corrupted state.json');
  });
});
