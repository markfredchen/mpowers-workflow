import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { rmSync } from 'node:fs';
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
  tempDir = mkdtempSync(join(tmpdir(), 'mpowers-status-test-'));
});

afterEach(() => {
  rmSync(tempDir, { recursive: true, force: true });
});

describe('mpowers status', () => {
  it('displays project phases', () => {
    run('init --tool claude-code', tempDir);
    const output = run('status', tempDir);
    expect(output).toContain('Design');
    expect(output).toContain('Plan');
    expect(output).toContain('Implement');
    expect(output).toContain('Review');
  });

  it('shows stories in demo mode', () => {
    run('init --tool claude-code --demo', tempDir);
    const output = run('status', tempDir);
    expect(output).toContain('sprint-001');
    expect(output).toContain('0/1');
  });

  it('fails on uninitialized project', () => {
    const result = runMayFail('status', tempDir);
    expect(result.exitCode).not.toBe(0);
    expect(result.stdout).toContain('Not a mpowers project');
  });

  it('shows tool info', () => {
    run('init --tool claude-code', tempDir);
    const output = run('status', tempDir);
    expect(output).toContain('claude-code');
  });
});
