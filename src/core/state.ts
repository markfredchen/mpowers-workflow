import { readFileSync, writeFileSync, renameSync, readdirSync, existsSync, mkdirSync } from 'node:fs';
import { join, basename } from 'node:path';
import { tmpdir } from 'node:os';
import { MpowersError } from './errors.js';
import { parseStory, validateStory } from './story.js';
import type { ProjectState, Phase, StoryState, PhaseState } from '../types.js';

export function readState(projectRoot: string): ProjectState {
  const statePath = join(projectRoot, '.mpowers', 'state.json');
  let raw: string;
  try {
    raw = readFileSync(statePath, 'utf-8');
  } catch {
    throw new MpowersError(
      'Cannot read state.json',
      `File not found at ${statePath}`,
      'Run "mpowers init" to initialize the project'
    );
  }

  try {
    return JSON.parse(raw) as ProjectState;
  } catch {
    throw new MpowersError(
      'Corrupted state.json',
      'File contains invalid JSON',
      'Run "mpowers validate" to rebuild state from frontmatter'
    );
  }
}

export function writeState(projectRoot: string, state: ProjectState): void {
  const statePath = join(projectRoot, '.mpowers', 'state.json');
  const dir = join(projectRoot, '.mpowers');

  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
  }

  const tempPath = join(dir, `.state.json.${Date.now()}.tmp`);
  const content = JSON.stringify(state, null, 2) + '\n';

  try {
    writeFileSync(tempPath, content, 'utf-8');
    renameSync(tempPath, statePath);
  } catch (e) {
    try { writeFileSync(statePath, content, 'utf-8'); } catch { /* ignore fallback failure */ }
    throw new MpowersError(
      'Failed to write state.json atomically',
      `${e instanceof Error ? e.message : String(e)}`,
      'Check file system permissions for .mpowers/ directory'
    );
  }
}

export function reconcileState(projectRoot: string): ProjectState {
  const sprintsDir = join(projectRoot, 'sprints');
  const stories: Record<string, StoryState> = {};
  const allStatuses: string[] = [];

  if (existsSync(sprintsDir)) {
    const sprintDirs = readdirSync(sprintsDir, { withFileTypes: true })
      .filter(d => d.isDirectory())
      .map(d => d.name);

    for (const sprintDir of sprintDirs) {
      const storiesDir = join(sprintsDir, sprintDir, 'stories');
      if (!existsSync(storiesDir)) continue;

      const storyFiles = readdirSync(storiesDir)
        .filter(f => f.endsWith('.md'));

      for (const storyFile of storyFiles) {
        const filePath = join(storiesDir, storyFile);
        try {
          const parsed = parseStory(filePath);
          const errors = validateStory(parsed);
          if (errors.length === 0) {
            stories[parsed.frontmatter.id] = {
              status: parsed.frontmatter.status,
              tests_passed: parsed.frontmatter.status === 'done',
            };
            allStatuses.push(parsed.frontmatter.status);
          }
        } catch {
          // skip unparseable stories during reconciliation
        }
      }
    }
  }

  let existingState: ProjectState | null = null;
  try {
    existingState = readState(projectRoot);
  } catch {
    // no existing state, build fresh
  }

  const currentPhase = deriveCurrentPhase(projectRoot, allStatuses);

  const state: ProjectState = {
    project: existingState?.project ?? basename(projectRoot),
    tool: existingState?.tool ?? 'claude-code',
    current_phase: currentPhase,
    current_sprint: existingState?.current_sprint ?? null,
    phases: buildPhaseStates(currentPhase),
    gates: existingState?.gates ?? {},
    stories,
  };

  writeState(projectRoot, state);
  return state;
}

function deriveCurrentPhase(projectRoot: string, storyStatuses: string[]): Phase {
  const hasDesign = existsSync(join(projectRoot, 'docs', 'design', 'design.md'));
  if (!hasDesign) return 'design';

  const hasPlan = existsSync(join(projectRoot, 'sprints'));
  const sprintsDir = join(projectRoot, 'sprints');
  let hasSprintPlan = false;
  if (existsSync(sprintsDir)) {
    const dirs = readdirSync(sprintsDir, { withFileTypes: true }).filter(d => d.isDirectory());
    for (const d of dirs) {
      if (existsSync(join(sprintsDir, d.name, 'plan.md'))) {
        hasSprintPlan = true;
        break;
      }
    }
  }

  if (!hasPlan || !hasSprintPlan) return 'plan';

  const allDone = storyStatuses.length > 0 && storyStatuses.every(s => s === 'done');
  if (allDone) return 'review';

  return 'implement';
}

function buildPhaseStates(currentPhase: Phase): Record<Phase, PhaseState> {
  const phases: Phase[] = ['design', 'plan', 'implement', 'review'];
  const currentIdx = phases.indexOf(currentPhase);

  const result: Record<string, PhaseState> = {};
  for (let i = 0; i < phases.length; i++) {
    if (i < currentIdx) {
      result[phases[i]] = { status: 'completed' };
    } else if (i === currentIdx) {
      result[phases[i]] = { status: 'in_progress' };
    } else {
      result[phases[i]] = { status: 'locked' };
    }
  }
  return result as Record<Phase, PhaseState>;
}
