import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdirSync, writeFileSync, rmSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { checkGate } from '../../src/core/gate.js';
import { writeState } from '../../src/core/state.js';
import type { ProjectConfig, ProjectState } from '../../src/types.js';

let tempDir: string;

const makeConfig = (gates: ProjectConfig['gates']): ProjectConfig => ({
  project_name: 'test',
  tool: 'claude-code',
  version: 1,
  phases: ['design', 'plan', 'implement', 'review'],
  gates,
});

const makeState = (overrides: Partial<ProjectState> = {}): ProjectState => ({
  project: 'test',
  tool: 'claude-code',
  current_phase: 'design',
  current_sprint: 'sprint-001',
  phases: {
    design: { status: 'in_progress' },
    plan: { status: 'locked' },
    implement: { status: 'locked' },
    review: { status: 'locked' },
  },
  gates: {},
  stories: {},
  ...overrides,
});

beforeEach(() => {
  tempDir = mkdtempSync(join(tmpdir(), 'mpowers-test-'));
  mkdirSync(join(tempDir, '.mpowers'), { recursive: true });
});

afterEach(() => {
  rmSync(tempDir, { recursive: true, force: true });
});

describe('checkGate - blocks transition', () => {
  it('blocks when required file does not exist', () => {
    writeState(tempDir, makeState());
    const config = makeConfig({
      design_to_plan: [{ check: 'file_exists', path: 'docs/design/design.md' }],
      plan_to_implement: [],
      implement_to_review: [],
      review_to_next: [],
    });
    const result = checkGate('design_to_plan', tempDir, config);
    expect(result.passed).toBe(false);
    expect(result.checks[0].result).toBe(false);
  });

  it('blocks when frontmatter field does not match', () => {
    writeState(tempDir, makeState());
    mkdirSync(join(tempDir, 'docs', 'design'), { recursive: true });
    writeFileSync(join(tempDir, 'docs', 'design', 'design.md'), `---
status: draft
---
content
`);
    const config = makeConfig({
      design_to_plan: [{ check: 'frontmatter_field', path: 'docs/design/design.md', field: 'status', value: 'approved' }],
      plan_to_implement: [],
      implement_to_review: [],
      review_to_next: [],
    });
    const result = checkGate('design_to_plan', tempDir, config);
    expect(result.passed).toBe(false);
    expect(result.checks[0].message).toContain('Expected status="approved"');
  });

  it('blocks when not all stories have target status', () => {
    const state = makeState({
      current_sprint: 'sprint-001',
      stories: {
        'US-001': { status: 'done', tests_passed: true },
        'US-002': { status: 'in_progress', tests_passed: false },
      },
    });
    writeState(tempDir, state);

    mkdirSync(join(tempDir, 'sprints', 'sprint-001', 'stories'), { recursive: true });
    writeFileSync(join(tempDir, 'sprints', 'sprint-001', 'stories', 'US-001.md'), `---
id: US-001
title: Done
status: done
sprint: sprint-001
schema_version: 1
---
`);
    writeFileSync(join(tempDir, 'sprints', 'sprint-001', 'stories', 'US-002.md'), `---
id: US-002
title: WIP
status: in_progress
sprint: sprint-001
schema_version: 1
---
`);

    const config = makeConfig({
      design_to_plan: [],
      plan_to_implement: [],
      implement_to_review: [{ check: 'all_stories_status', value: 'done' }],
      review_to_next: [],
    });
    const result = checkGate('implement_to_review', tempDir, config);
    expect(result.passed).toBe(false);
  });

  it('blocks when not all tests passed', () => {
    const state = makeState({
      stories: {
        'US-001': { status: 'done', tests_passed: true },
        'US-002': { status: 'done', tests_passed: false },
      },
    });
    writeState(tempDir, state);

    const config = makeConfig({
      design_to_plan: [],
      plan_to_implement: [],
      implement_to_review: [{ check: 'all_stories_tests_passed' }],
      review_to_next: [],
    });
    const result = checkGate('implement_to_review', tempDir, config);
    expect(result.passed).toBe(false);
  });
});

describe('checkGate - allows transition', () => {
  it('allows when required file exists', () => {
    writeState(tempDir, makeState());
    mkdirSync(join(tempDir, 'docs', 'design'), { recursive: true });
    writeFileSync(join(tempDir, 'docs', 'design', 'design.md'), '---\nstatus: approved\n---\ncontent');

    const config = makeConfig({
      design_to_plan: [{ check: 'file_exists', path: 'docs/design/design.md' }],
      plan_to_implement: [],
      implement_to_review: [],
      review_to_next: [],
    });
    const result = checkGate('design_to_plan', tempDir, config);
    expect(result.passed).toBe(true);
  });

  it('allows when frontmatter matches', () => {
    writeState(tempDir, makeState());
    mkdirSync(join(tempDir, 'docs', 'design'), { recursive: true });
    writeFileSync(join(tempDir, 'docs', 'design', 'design.md'), `---
status: approved
---
content
`);
    const config = makeConfig({
      design_to_plan: [{ check: 'frontmatter_field', path: 'docs/design/design.md', field: 'status', value: 'approved' }],
      plan_to_implement: [],
      implement_to_review: [],
      review_to_next: [],
    });
    const result = checkGate('design_to_plan', tempDir, config);
    expect(result.passed).toBe(true);
  });
});

describe('checkGate - force override', () => {
  it('passes with force even when checks fail', () => {
    writeState(tempDir, makeState());
    const config = makeConfig({
      design_to_plan: [{ check: 'file_exists', path: 'docs/design/design.md' }],
      plan_to_implement: [],
      implement_to_review: [],
      review_to_next: [],
    });
    const result = checkGate('design_to_plan', tempDir, config, { force: true });
    expect(result.passed).toBe(true);
    expect(result.forced).toBe(true);
  });

  it('logs force override to audit trail', () => {
    writeState(tempDir, makeState());
    const config = makeConfig({
      design_to_plan: [{ check: 'file_exists', path: 'docs/design/design.md' }],
      plan_to_implement: [],
      implement_to_review: [],
      review_to_next: [],
    });
    checkGate('design_to_plan', tempDir, config, { force: true });
    const auditPath = join(tempDir, '.mpowers', 'history', 'audit.jsonl');
    expect(existsSync(auditPath)).toBe(true);
  });
});
