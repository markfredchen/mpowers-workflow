import { existsSync, readFileSync, appendFileSync, mkdirSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { MpowersError } from './errors.js';
import { resolveTemplatePath } from './config.js';
import { parseStory, validateStory } from './story.js';
import { readState } from './state.js';
import type { ProjectConfig, GateTransition, GateCheckRule, GateCheckResult, GateResult } from '../types.js';

export function checkGate(
  transition: GateTransition,
  projectRoot: string,
  config: ProjectConfig,
  options: { force?: boolean } = {}
): GateResult {
  const rules = config.gates[transition];
  if (!rules || rules.length === 0) {
    return { passed: true, forced: false, checks: [] };
  }

  const state = readState(projectRoot);
  const vars: Record<string, string> = {};
  if (state.current_sprint) {
    vars['sprint'] = state.current_sprint;
  }

  const checks: GateCheckResult[] = [];

  for (const rule of rules) {
    const result = evaluateCheck(rule, projectRoot, vars);
    checks.push(result);
  }

  const allPassed = checks.every(c => c.result);

  if (options.force && !allPassed) {
    logForceOverride(projectRoot, transition, checks);
    return { passed: true, forced: true, checks };
  }

  return { passed: allPassed, forced: false, checks };
}

function evaluateCheck(
  rule: GateCheckRule,
  projectRoot: string,
  vars: Record<string, string>
): GateCheckResult {
  switch (rule.check) {
    case 'file_exists': {
      const path = rule.path
        ? resolveTemplatePath(rule.path, vars)
        : '';
      const fullPath = join(projectRoot, path);
      const exists = existsSync(fullPath);
      return {
        name: `file_exists: ${path}`,
        path,
        result: exists,
        message: exists ? undefined : `File not found: ${path}`,
      };
    }

    case 'frontmatter_field': {
      const path = rule.path
        ? resolveTemplatePath(rule.path, vars)
        : '';
      const fullPath = join(projectRoot, path);
      if (!existsSync(fullPath)) {
        return {
          name: `frontmatter_field: ${path}#${rule.field}`,
          path,
          result: false,
          message: `File not found: ${path}`,
        };
      }
      try {
        const story = parseStory(fullPath);
        const fieldValue = (story.frontmatter as unknown as Record<string, unknown>)[rule.field ?? ''];
        const matches = String(fieldValue) === rule.value;
        return {
          name: `frontmatter_field: ${path}#${rule.field}`,
          path,
          result: matches,
          message: matches ? undefined : `Expected ${rule.field}="${rule.value}", got "${fieldValue}"`,
        };
      } catch {
        return {
          name: `frontmatter_field: ${path}#${rule.field}`,
          path,
          result: false,
          message: `Cannot parse frontmatter in ${path}`,
        };
      }
    }

    case 'all_stories_valid': {
      return checkAllStories(projectRoot, vars, (story) => {
        const errors = validateStory(story);
        return errors.length === 0;
      }, 'all_stories_valid');
    }

    case 'all_stories_status': {
      const targetStatus = rule.value ?? 'done';
      return checkAllStories(projectRoot, vars, (story) => {
        return story.frontmatter.status === targetStatus;
      }, `all_stories_status: ${targetStatus}`);
    }

    case 'all_stories_tests_passed': {
      const state = readState(projectRoot);
      const allPassed = Object.values(state.stories).every(s => s.tests_passed);
      return {
        name: 'all_stories_tests_passed',
        result: allPassed,
        message: allPassed ? undefined : 'Not all stories have passing tests',
      };
    }

    default:
      return {
        name: `unknown_check: ${rule.check}`,
        result: false,
        message: `Unknown gate check type: ${rule.check}`,
      };
  }
}

function checkAllStories(
  projectRoot: string,
  vars: Record<string, string>,
  predicate: (story: ReturnType<typeof parseStory>) => boolean,
  checkName: string
): GateCheckResult {
  const sprint = vars['sprint'];
  if (!sprint) {
    return {
      name: checkName,
      result: false,
      message: 'No current sprint set',
    };
  }

  const storiesDir = join(projectRoot, 'sprints', sprint, 'stories');
  if (!existsSync(storiesDir)) {
    return {
      name: checkName,
      result: false,
      message: `Stories directory not found: sprints/${sprint}/stories`,
    };
  }

  const files = readdirSync(storiesDir).filter(f => f.endsWith('.md'));

  if (files.length === 0) {
    return {
      name: checkName,
      result: false,
      message: 'No story files found',
    };
  }

  const failures: string[] = [];
  for (const file of files) {
    try {
      const story = parseStory(join(storiesDir, file));
      if (!predicate(story)) {
        failures.push(file);
      }
    } catch {
      failures.push(file);
    }
  }

  return {
    name: checkName,
    result: failures.length === 0,
    message: failures.length === 0 ? undefined : `Failed stories: ${failures.join(', ')}`,
  };
}

function logForceOverride(
  projectRoot: string,
  transition: GateTransition,
  checks: GateCheckResult[]
): void {
  const historyDir = join(projectRoot, '.mpowers', 'history');
  if (!existsSync(historyDir)) {
    mkdirSync(historyDir, { recursive: true });
  }

  const entry = {
    timestamp: new Date().toISOString(),
    event: 'gate_force_override',
    transition,
    failed_checks: checks.filter(c => !c.result).map(c => ({
      name: c.name,
      message: c.message,
    })),
  };

  const logPath = join(historyDir, 'audit.jsonl');
  appendFileSync(logPath, JSON.stringify(entry) + '\n', 'utf-8');
}
