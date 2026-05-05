import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse as parseYaml } from 'yaml';
import { MpowersError } from './errors.js';
import type { ProjectConfig, GateTransition, GateCheckRule, Phase } from '../types.js';

const SPRINT_ID_PATTERN = /^sprint-\d{3}$/;
const PATH_SEPARATOR_PATTERN = /[/\\]/;

const VALID_TOOLS = ['claude-code'];
const VALID_PHASES: Phase[] = ['design', 'plan', 'implement', 'review'];

export function sanitizeSprintId(id: string): string {
  if (!SPRINT_ID_PATTERN.test(id)) {
    throw new MpowersError(
      `Invalid sprint ID: "${id}"`,
      'Sprint IDs must match the pattern sprint-NNN (e.g., sprint-001)',
      'Use a valid sprint ID like sprint-001, sprint-002, etc.'
    );
  }
  return id;
}

export function sanitizePathVar(name: string, value: string): string {
  if (PATH_SEPARATOR_PATTERN.test(value)) {
    throw new MpowersError(
      `Path separator found in ${name}: "${value}"`,
      'Path separators are not allowed in interpolation variables to prevent path traversal',
      `Remove / or \\ from the ${name} value`
    );
  }
  return value;
}

export function resolveTemplatePath(template: string, vars: Record<string, string>): string {
  let resolved = template;
  for (const [key, value] of Object.entries(vars)) {
    const sanitized = sanitizePathVar(key, value);
    resolved = resolved.replace(`{${key}}`, sanitized);
  }
  return resolved;
}

export function loadConfig(projectRoot: string): ProjectConfig {
  const configPath = join(projectRoot, '.mpowers', 'config.yaml');
  let raw: string;
  try {
    raw = readFileSync(configPath, 'utf-8');
  } catch {
    throw new MpowersError(
      'Cannot read config.yaml',
      `File not found at ${configPath}`,
      'Run "mpowers init" to initialize the project'
    );
  }

  let parsed: unknown;
  try {
    parsed = parseYaml(raw);
  } catch (e) {
    throw new MpowersError(
      'Cannot parse config.yaml',
      `YAML parse error: ${e instanceof Error ? e.message : String(e)}`,
      'Check config.yaml for syntax errors'
    );
  }

  return validateConfig(parsed);
}

export function validateConfig(raw: unknown): ProjectConfig {
  if (!raw || typeof raw !== 'object') {
    throw new MpowersError(
      'Invalid config.yaml',
      'Config must be a YAML object',
      'Check config.yaml format against the documentation'
    );
  }

  const config = raw as Record<string, unknown>;

  if (typeof config.project_name !== 'string' || !config.project_name) {
    throw new MpowersError(
      'Missing project_name in config.yaml',
      'project_name is required',
      'Add "project_name: my-project" to config.yaml'
    );
  }

  if (typeof config.tool !== 'string' || !VALID_TOOLS.includes(config.tool)) {
    throw new MpowersError(
      `Invalid tool: "${config.tool}"`,
      `Supported tools: ${VALID_TOOLS.join(', ')}`,
      'Set tool to "claude-code" in config.yaml'
    );
  }

  if (typeof config.version !== 'number') {
    throw new MpowersError(
      'Missing version in config.yaml',
      'Config version is required for schema migration',
      'Add "version: 1" to config.yaml'
    );
  }

  const phases = config.phases as Phase[] | undefined;
  if (!Array.isArray(phases) || phases.length === 0) {
    throw new MpowersError(
      'Missing or empty phases in config.yaml',
      'At least one phase must be defined',
      'Add phases: [design, plan, implement, review]'
    );
  }
  for (const phase of phases) {
    if (!VALID_PHASES.includes(phase)) {
      throw new MpowersError(
        `Invalid phase: "${phase}"`,
        `Valid phases: ${VALID_PHASES.join(', ')}`,
        `Remove or replace "${phase}" in the phases list`
      );
    }
  }

  const gates = config.gates as Record<string, GateCheckRule[]> | undefined;
  if (!gates || typeof gates !== 'object') {
    throw new MpowersError(
      'Missing gates in config.yaml',
      'Gate rules must be defined for phase transitions',
      'Add gates section with transition rules'
    );
  }

  return {
    project_name: config.project_name,
    tool: config.tool,
    version: config.version,
    phases: phases,
    gates: gates as Record<GateTransition, GateCheckRule[]>,
  };
}
