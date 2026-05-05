import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { loadConfig, validateConfig, sanitizeSprintId, sanitizePathVar, resolveTemplatePath } from '../../src/core/config.js';

let tempDir: string;

beforeEach(() => {
  tempDir = mkdtempSync(join(tmpdir(), 'mpowers-test-'));
});

afterEach(() => {
  rmSync(tempDir, { recursive: true, force: true });
});

describe('loadConfig', () => {
  it('loads valid config.yaml', () => {
    mkdirSync(join(tempDir, '.mpowers'), { recursive: true });
    writeFileSync(join(tempDir, '.mpowers', 'config.yaml'), `
project_name: test-project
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
`);
    const config = loadConfig(tempDir);
    expect(config.project_name).toBe('test-project');
    expect(config.tool).toBe('claude-code');
    expect(config.version).toBe(1);
    expect(config.phases).toEqual(['design', 'plan', 'implement', 'review']);
  });

  it('throws on missing config file', () => {
    expect(() => loadConfig(tempDir)).toThrow('Cannot read config.yaml');
  });
});

describe('validateConfig', () => {
  it('validates complete config object', () => {
    const config = validateConfig({
      project_name: 'test',
      tool: 'claude-code',
      version: 1,
      phases: ['design', 'plan'],
      gates: { design_to_plan: [] },
    });
    expect(config.project_name).toBe('test');
  });

  it('rejects invalid tool', () => {
    expect(() => validateConfig({
      project_name: 'test',
      tool: 'cursor',
      version: 1,
      phases: ['design'],
      gates: {},
    })).toThrow('Invalid tool');
  });

  it('rejects missing project_name', () => {
    expect(() => validateConfig({
      tool: 'claude-code',
      version: 1,
      phases: ['design'],
      gates: {},
    })).toThrow('Missing project_name');
  });

  it('rejects invalid phase', () => {
    expect(() => validateConfig({
      project_name: 'test',
      tool: 'claude-code',
      version: 1,
      phases: ['design', 'unknown_phase'],
      gates: {},
    })).toThrow('Invalid phase');
  });
});

describe('sanitizeSprintId', () => {
  it('accepts valid sprint IDs', () => {
    expect(sanitizeSprintId('sprint-001')).toBe('sprint-001');
    expect(sanitizeSprintId('sprint-999')).toBe('sprint-999');
  });

  it('rejects invalid sprint IDs', () => {
    expect(() => sanitizeSprintId('sprint-1')).toThrow('Invalid sprint ID');
    expect(() => sanitizeSprintId('../etc/passwd')).toThrow('Invalid sprint ID');
    expect(() => sanitizeSprintId('sprint-0001')).toThrow('Invalid sprint ID');
    expect(() => sanitizeSprintId('')).toThrow('Invalid sprint ID');
  });
});

describe('sanitizePathVar', () => {
  it('rejects path separators', () => {
    expect(() => sanitizePathVar('sprint', 'sprint-001/../../etc')).toThrow('Path separator');
    expect(() => sanitizePathVar('sprint', 'a\\b')).toThrow('Path separator');
  });

  it('accepts clean values', () => {
    expect(sanitizePathVar('sprint', 'sprint-001')).toBe('sprint-001');
  });
});

describe('resolveTemplatePath', () => {
  it('resolves template variables', () => {
    const result = resolveTemplatePath('sprints/{sprint}/plan.md', { sprint: 'sprint-001' });
    expect(result).toBe('sprints/sprint-001/plan.md');
  });

  it('rejects path traversal in variables', () => {
    expect(() => resolveTemplatePath('sprints/{sprint}/plan.md', { sprint: '../etc' }))
      .toThrow('Path separator');
  });
});
