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

beforeEach(() => {
  tempDir = mkdtempSync(join(tmpdir(), 'mpowers-lifecycle-'));
});

afterEach(() => {
  rmSync(tempDir, { recursive: true, force: true });
});

describe('Init → Validate → Status lifecycle', () => {
  it('completes full command chain', () => {
    const initOutput = run('init --tool claude-code --demo', tempDir);
    expect(initOutput).toContain('initialized successfully');

    const validateOutput = run('validate', tempDir);
    expect(validateOutput).toContain('All checks passed');

    const statusOutput = run('status', tempDir);
    expect(statusOutput).toContain('Implement');
    expect(statusOutput).toContain('sprint-001');
    expect(statusOutput).toContain('0/1');
  });
});
