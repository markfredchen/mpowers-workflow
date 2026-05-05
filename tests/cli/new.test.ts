import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdirSync, writeFileSync, rmSync, existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { sanitizeSprintId } from '../../src/core/config.js';
import { parseStory } from '../../src/core/story.js';

let tempDir: string;

beforeEach(() => {
  tempDir = mkdtempSync(join(tmpdir(), 'mpowers-new-test-'));
});

afterEach(() => {
  rmSync(tempDir, { recursive: true, force: true });
});

describe('new story', () => {
  it('validates sprint ID format', () => {
    expect(() => sanitizeSprintId('sprint-001')).not.toThrow();
    expect(() => sanitizeSprintId('sprint-123')).not.toThrow();
  });

  it('rejects invalid sprint IDs', () => {
    expect(() => sanitizeSprintId('../hack')).toThrow();
    expect(() => sanitizeSprintId('sprint-1')).toThrow();
  });

  it('generates story file content with correct frontmatter', () => {
    mkdirSync(join(tempDir, 'sprints', 'sprint-001', 'stories'), { recursive: true });

    const content = `---
id: US-TEST-001
title: "Test Story"
status: pending
sprint: sprint-001
priority: medium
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
Test
`;
    const filePath = join(tempDir, 'sprints', 'sprint-001', 'stories', 'US-TEST-001.md');
    writeFileSync(filePath, content);

    const story = parseStory(filePath);
    expect(story.frontmatter.id).toBe('US-TEST-001');
    expect(story.frontmatter.schema_version).toBe(1);
  });
});
