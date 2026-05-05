import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdirSync, writeFileSync, rmSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { parseStory, validateStory, updateStoryFrontmatter } from '../../src/core/story.js';

let tempDir: string;

beforeEach(() => {
  tempDir = mkdtempSync(join(tmpdir(), 'mpowers-test-'));
});

afterEach(() => {
  rmSync(tempDir, { recursive: true, force: true });
});

const VALID_STORY = `---
id: US-001
title: Test Story
status: pending
sprint: sprint-001
priority: high
effort: M
schema_version: 1
dependencies: []
assignee: null
started_at: null
completed_at: null
error_log: null
context_sufficiency: null
---

## Context
Test context
`;

describe('parseStory', () => {
  it('parses valid story file', () => {
    const filePath = join(tempDir, 'story.md');
    writeFileSync(filePath, VALID_STORY);
    const result = parseStory(filePath);
    expect(result.frontmatter.id).toBe('US-001');
    expect(result.frontmatter.title).toBe('Test Story');
    expect(result.frontmatter.status).toBe('pending');
    expect(result.frontmatter.sprint).toBe('sprint-001');
    expect(result.frontmatter.schema_version).toBe(1);
    expect(result.content).toContain('Test context');
  });

  it('throws on missing file', () => {
    expect(() => parseStory(join(tempDir, 'nonexistent.md'))).toThrow('Cannot read story file');
  });

  it('throws on empty file', () => {
    const filePath = join(tempDir, 'empty.md');
    writeFileSync(filePath, '');
    expect(() => parseStory(filePath)).toThrow('Empty story file');
  });

  it('parses story with partial frontmatter using defaults', () => {
    const filePath = join(tempDir, 'partial.md');
    writeFileSync(filePath, `---
id: US-002
title: Partial
status: in_progress
sprint: sprint-001
---

Content here
`);
    const result = parseStory(filePath);
    expect(result.frontmatter.id).toBe('US-002');
    expect(result.frontmatter.priority).toBe('medium');
    expect(result.frontmatter.effort).toBe('M');
    expect(result.frontmatter.schema_version).toBe(1);
  });
});

describe('validateStory', () => {
  it('returns no errors for valid story', () => {
    const filePath = join(tempDir, 'story.md');
    writeFileSync(filePath, VALID_STORY);
    const story = parseStory(filePath);
    const errors = validateStory(story);
    expect(errors).toEqual([]);
  });

  it('returns errors for missing required fields', () => {
    const filePath = join(tempDir, 'bad.md');
    writeFileSync(filePath, `---
status: pending
---
content
`);
    const story = parseStory(filePath);
    const errors = validateStory(story);
    expect(errors.length).toBeGreaterThan(0);
    expect(errors.some(e => e.includes('id'))).toBe(true);
    expect(errors.some(e => e.includes('title'))).toBe(true);
  });

  it('returns errors for invalid status', () => {
    const filePath = join(tempDir, 'bad-status.md');
    writeFileSync(filePath, `---
id: US-003
title: Bad Status
status: invalid_status
sprint: sprint-001
priority: high
effort: M
schema_version: 1
---
content
`);
    const story = parseStory(filePath);
    const errors = validateStory(story);
    expect(errors.some(e => e.includes('invalid status'))).toBe(true);
  });

  it('validates schema_version', () => {
    const filePath = join(tempDir, 'bad-schema.md');
    writeFileSync(filePath, `---
id: US-004
title: Bad Schema
status: pending
sprint: sprint-001
schema_version: 0
---
content
`);
    const story = parseStory(filePath);
    const errors = validateStory(story);
    expect(errors.some(e => e.includes('schema_version'))).toBe(true);
  });
});

describe('updateStoryFrontmatter', () => {
  it('updates frontmatter fields', () => {
    const filePath = join(tempDir, 'update.md');
    writeFileSync(filePath, VALID_STORY);
    updateStoryFrontmatter(filePath, { status: 'done', completed_at: '2026-05-05T00:00:00Z' });
    const updated = parseStory(filePath);
    expect(updated.frontmatter.status).toBe('done');
    expect(updated.frontmatter.completed_at).toBe('2026-05-05T00:00:00Z');
  });
});
