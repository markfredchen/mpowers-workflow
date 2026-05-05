import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdirSync, rmSync, existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { execSync } from 'node:child_process';

let tempDir: string;
const CLI = join(__dirname, '..', '..', 'src', 'cli', 'index.ts');

function run(args: string, cwd: string): string {
  return execSync(`npx tsx "${CLI}" ${args}`, { cwd, encoding: 'utf-8', timeout: 15000 });
}

beforeEach(() => {
  tempDir = mkdtempSync(join(tmpdir(), 'mpowers-init-test-'));
});

afterEach(() => {
  rmSync(tempDir, { recursive: true, force: true });
});

describe('mpowers init', () => {
  it('scaffolds project directories', () => {
    run('init --tool claude-code', tempDir);
    expect(existsSync(join(tempDir, '.mpowers'))).toBe(true);
    expect(existsSync(join(tempDir, '.mpowers', 'config.yaml'))).toBe(true);
    expect(existsSync(join(tempDir, '.mpowers', 'state.json'))).toBe(true);
    expect(existsSync(join(tempDir, 'docs'))).toBe(true);
    expect(existsSync(join(tempDir, 'sprints'))).toBe(true);
    expect(existsSync(join(tempDir, 'agents'))).toBe(true);
    expect(existsSync(join(tempDir, 'backlog'))).toBe(true);
  });

  it('writes valid config.yaml', () => {
    run('init --tool claude-code', tempDir);
    const content = readFileSync(join(tempDir, '.mpowers', 'config.yaml'), 'utf-8');
    expect(content).toContain('project_name');
    expect(content).toContain('claude-code');
  });

  it('writes valid state.json', () => {
    run('init --tool claude-code', tempDir);
    const content = JSON.parse(readFileSync(join(tempDir, '.mpowers', 'state.json'), 'utf-8'));
    expect(content.current_phase).toBe('design');
    expect(content.tool).toBe('claude-code');
  });

  it('generates CLAUDE.md with mpowers section', () => {
    run('init --tool claude-code', tempDir);
    const content = readFileSync(join(tempDir, 'CLAUDE.md'), 'utf-8');
    expect(content).toContain('mpowers-workflow');
  });

  it('appends to existing CLAUDE.md', () => {
    const existing = '# My Project\nExisting content\n';
    require('node:fs').writeFileSync(join(tempDir, 'CLAUDE.md'), existing);
    run('init --tool claude-code', tempDir);
    const content = readFileSync(join(tempDir, 'CLAUDE.md'), 'utf-8');
    expect(content).toContain('Existing content');
    expect(content).toContain('mpowers-workflow');
  });

  it('fails on existing .mpowers directory', () => {
    mkdirSync(join(tempDir, '.mpowers'));
    expect(() => run('init --tool claude-code', tempDir)).toThrow();
  });

  it('fails on unsupported tool', () => {
    expect(() => run('init --tool cursor', tempDir)).toThrow();
  });
});

describe('mpowers init --demo', () => {
  it('generates demo design doc and story', () => {
    run('init --tool claude-code --demo', tempDir);
    expect(existsSync(join(tempDir, 'docs', 'design', 'design.md'))).toBe(true);
    expect(existsSync(join(tempDir, 'sprints', 'sprint-001', 'stories', 'US-001-demo.md'))).toBe(true);
    expect(existsSync(join(tempDir, 'sprints', 'sprint-001', 'plan.md'))).toBe(true);

    const state = JSON.parse(readFileSync(join(tempDir, '.mpowers', 'state.json'), 'utf-8'));
    expect(state.current_phase).toBe('implement');
    expect(state.current_sprint).toBe('sprint-001');
    expect(state.stories['US-001-demo']).toBeDefined();
  });
});
