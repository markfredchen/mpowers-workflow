import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { rmSync, mkdirSync } from 'node:fs';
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
  tempDir = mkdtempSync(join(tmpdir(), 'mpowers-doctor-test-'));
});

afterEach(() => {
  rmSync(tempDir, { recursive: true, force: true });
});

describe('mpowers doctor', () => {
  it('passes on fully initialized project', () => {
    run('init --tool claude-code', tempDir);
    const output = run('doctor', tempDir);
    expect(output).toContain('All 8 checks passed');
  });

  it('fails on uninitialized project', () => {
    const result = runMayFail('doctor', tempDir);
    expect(result.exitCode).not.toBe(0);
  });

  it('detects missing directories', () => {
    mkdirSync(join(tempDir, '.mpowers'));
    const result = runMayFail('doctor', tempDir);
    expect(result.exitCode).not.toBe(0);
    expect(result.stdout).toContain('issue(s) found');
  });
});
