import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdirSync, writeFileSync, rmSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { readState, writeState, reconcileState } from '../../src/core/state.js';
import type { ProjectState } from '../../src/types.js';

let tempDir: string;

beforeEach(() => {
  tempDir = mkdtempSync(join(tmpdir(), 'mpowers-test-'));
  mkdirSync(join(tempDir, '.mpowers'), { recursive: true });
});

afterEach(() => {
  rmSync(tempDir, { recursive: true, force: true });
});

const VALID_STATE: ProjectState = {
  project: 'test',
  tool: 'claude-code',
  current_phase: 'design',
  current_sprint: null,
  phases: {
    design: { status: 'in_progress' },
    plan: { status: 'locked' },
    implement: { status: 'locked' },
    review: { status: 'locked' },
  },
  gates: {},
  stories: {},
};

describe('readState', () => {
  it('reads valid state.json', () => {
    writeFileSync(join(tempDir, '.mpowers', 'state.json'), JSON.stringify(VALID_STATE));
    const state = readState(tempDir);
    expect(state.project).toBe('test');
    expect(state.current_phase).toBe('design');
  });

  it('throws on missing state.json', () => {
    expect(() => readState(tempDir)).toThrow('Cannot read state.json');
  });

  it('throws on corrupted state.json', () => {
    writeFileSync(join(tempDir, '.mpowers', 'state.json'), '{invalid json');
    expect(() => readState(tempDir)).toThrow('Corrupted state.json');
  });
});

describe('writeState', () => {
  it('writes state atomically', () => {
    writeState(tempDir, VALID_STATE);
    const statePath = join(tempDir, '.mpowers', 'state.json');
    expect(existsSync(statePath)).toBe(true);
    const content = JSON.parse(readFileSync(statePath, 'utf-8'));
    expect(content.project).toBe('test');
  });

  it('overwrites existing state', () => {
    writeState(tempDir, VALID_STATE);
    const updated = { ...VALID_STATE, current_phase: 'plan' as const };
    writeState(tempDir, updated);
    const content = JSON.parse(readFileSync(join(tempDir, '.mpowers', 'state.json'), 'utf-8'));
    expect(content.current_phase).toBe('plan');
  });

  it('does not leave temp files on success', () => {
    writeState(tempDir, VALID_STATE);
    const mpowersDir = join(tempDir, '.mpowers');
    const files = require('node:fs').readdirSync(mpowersDir);
    const tmpFiles = files.filter((f: string) => f.includes('.tmp'));
    expect(tmpFiles).toEqual([]);
  });
});

describe('reconcileState', () => {
  it('rebuilds state from story frontmatter', () => {
    mkdirSync(join(tempDir, '.mpowers'), { recursive: true });
    writeFileSync(join(tempDir, '.mpowers', 'config.yaml'), `
project_name: test
tool: claude-code
version: 1
phases: [design, plan, implement, review]
gates:
  design_to_plan: []
`);
    writeState(tempDir, VALID_STATE);

    mkdirSync(join(tempDir, 'docs', 'design'), { recursive: true });
    writeFileSync(join(tempDir, 'docs', 'design', 'design.md'), `---
status: approved
---
design content
`);

    mkdirSync(join(tempDir, 'sprints', 'sprint-001', 'stories'), { recursive: true });
    writeFileSync(join(tempDir, 'sprints', 'sprint-001', 'plan.md'), `---
sprint: sprint-001
---
plan
`);
    writeFileSync(join(tempDir, 'sprints', 'sprint-001', 'stories', 'US-001.md'), `---
id: US-001
title: Test
status: done
sprint: sprint-001
priority: high
effort: M
schema_version: 1
dependencies: []
assignee: null
started_at: null
completed_at: null
error_log: null
context_sufficiency: 8
---
content
`);

    const state = reconcileState(tempDir);
    expect(state.stories['US-001']).toBeDefined();
    expect(state.stories['US-001'].status).toBe('done');
    expect(state.stories['US-001'].tests_passed).toBe(true);
  });

  it('handles empty sprints directory', () => {
    writeState(tempDir, VALID_STATE);
    const state = reconcileState(tempDir);
    expect(Object.keys(state.stories)).toEqual([]);
  });

  it('handles missing sprints directory', () => {
    writeState(tempDir, VALID_STATE);
    const state = reconcileState(tempDir);
    expect(state.current_phase).toBe('design');
  });

  it('recovers from corrupted state.json', () => {
    writeFileSync(join(tempDir, '.mpowers', 'state.json'), 'not json');
    const state = reconcileState(tempDir);
    expect(state.project).toBeDefined();
    expect(state.current_phase).toBe('design');
  });
});
