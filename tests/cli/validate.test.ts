import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdirSync, writeFileSync, rmSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { execSync } from 'node:child_process';

let tempDir: string;
const CLI = join(__dirname, '..', '..', 'src', 'cli', 'index.ts');

function run(args: string, cwd: string): string {
  return execSync(`npx tsx "${CLI}" ${args}`, { cwd, encoding: 'utf-8', timeout: 15000 });
}

function runMayFail(args: string, cwd: string): { stdout: string; exitCode: number } {
  try {
    const stdout = execSync(`npx tsx "${CLI}" ${args}`, { cwd, encoding: 'utf-8', timeout: 15000, stdio: ['pipe', 'pipe', 'pipe'] });
    return { stdout, exitCode: 0 };
  } catch (e: any) {
    return { stdout: (e.stdout || '') + (e.stderr || ''), exitCode: e.status ?? 1 };
  }
}

beforeEach(() => {
  tempDir = mkdtempSync(join(tmpdir(), 'mpowers-validate-test-'));
});

afterEach(() => {
  rmSync(tempDir, { recursive: true, force: true });
});

describe('mpowers validate', () => {
  it('passes on valid demo project', () => {
    run('init --tool claude-code --demo', tempDir);
    const output = run('validate', tempDir);
    expect(output).toContain('All checks passed');
  });

  it('fails on uninitialized project', () => {
    const result = runMayFail('validate', tempDir);
    expect(result.exitCode).not.toBe(0);
    expect(result.stdout).toContain('Not a mpowers project');
  });

  it('reports invalid story files', () => {
    run('init --tool claude-code --demo', tempDir);
    writeFileSync(join(tempDir, 'sprints', 'sprint-001', 'stories', 'bad.md'), `---
status: invalid_status
---
bad story
`);
    const result = runMayFail('validate', tempDir);
    expect(result.stdout).toContain('bad.md');
  });

  it('reconciles state from frontmatter', () => {
    run('init --tool claude-code --demo', tempDir);
    const output = run('validate', tempDir);
    expect(output).toContain('state.json reconciled');
  });
});
