import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdirSync, writeFileSync, rmSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { loadConfig } from '../../src/core/config.js';
import { writeState, readState, reconcileState } from '../../src/core/state.js';
import { checkGate } from '../../src/core/gate.js';
import { updateStoryFrontmatter } from '../../src/core/story.js';
import type { ProjectState } from '../../src/types.js';

let tempDir: string;

beforeEach(() => {
  tempDir = mkdtempSync(join(tmpdir(), 'mpowers-e2e-'));
});

afterEach(() => {
  rmSync(tempDir, { recursive: true, force: true });
});

describe('Full 4-phase gate transition', () => {
  it('transitions through all phases with gate checks', () => {
    mkdirSync(join(tempDir, '.mpowers', 'history'), { recursive: true });
    mkdirSync(join(tempDir, 'docs', 'design'), { recursive: true });
    mkdirSync(join(tempDir, 'docs', 'templates'), { recursive: true });
    mkdirSync(join(tempDir, 'sprints', 'sprint-001', 'stories'), { recursive: true });
    mkdirSync(join(tempDir, 'backlog'), { recursive: true });
    mkdirSync(join(tempDir, 'agents'), { recursive: true });

    const configYaml = `
project_name: e2e-test
tool: claude-code
version: 1
phases:
  - design
  - plan
  - implement
  - review
gates:
  design_to_plan:
    - check: file_exists
      path: docs/design/design.md
    - check: frontmatter_field
      path: docs/design/design.md
      field: status
      value: approved
  plan_to_implement:
    - check: file_exists
      path: sprints/{sprint}/plan.md
    - check: all_stories_valid
  implement_to_review:
    - check: all_stories_status
      value: done
  review_to_next:
    - check: file_exists
      path: sprints/{sprint}/review.md
`;
    writeFileSync(join(tempDir, '.mpowers', 'config.yaml'), configYaml);

    const initialState: ProjectState = {
      project: 'e2e-test',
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
    };
    writeState(tempDir, initialState);

    const config = loadConfig(tempDir);

    // Gate 1: design → plan (should fail - no design doc)
    let result = checkGate('design_to_plan', tempDir, config);
    expect(result.passed).toBe(false);

    // Create design doc with approved status
    writeFileSync(join(tempDir, 'docs', 'design', 'design.md'), `---
status: approved
---
Design content
`);

    // Gate 1: design → plan (should pass)
    result = checkGate('design_to_plan', tempDir, config);
    expect(result.passed).toBe(true);

    // Create sprint plan + story
    writeFileSync(join(tempDir, 'sprints', 'sprint-001', 'plan.md'), `---
sprint: sprint-001
---
Plan
`);
    writeFileSync(join(tempDir, 'sprints', 'sprint-001', 'stories', 'US-001.md'), `---
id: US-001
title: E2E Story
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
Story content
`);

    // Gate 2: plan → implement (should pass - plan exists, story valid)
    result = checkGate('plan_to_implement', tempDir, config);
    expect(result.passed).toBe(true);

    // Gate 3: implement → review (should fail - story not done)
    result = checkGate('implement_to_review', tempDir, config);
    expect(result.passed).toBe(false);

    // Mark story as done
    updateStoryFrontmatter(join(tempDir, 'sprints', 'sprint-001', 'stories', 'US-001.md'), {
      status: 'done',
      completed_at: new Date().toISOString(),
      context_sufficiency: 8,
    });

    // Reconcile state
    const reconciledState = reconcileState(tempDir);
    expect(reconciledState.stories['US-001'].status).toBe('done');

    // Gate 3: implement → review (should pass now)
    result = checkGate('implement_to_review', tempDir, config);
    expect(result.passed).toBe(true);

    // Create review
    writeFileSync(join(tempDir, 'sprints', 'sprint-001', 'review.md'), `---
sprint: sprint-001
status: completed
---
Review
`);

    // Gate 4: review → next (should pass)
    result = checkGate('review_to_next', tempDir, config);
    expect(result.passed).toBe(true);
  });
});
