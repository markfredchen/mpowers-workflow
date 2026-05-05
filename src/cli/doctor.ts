import { Command } from 'commander';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import chalk from 'chalk';
import { formatError } from '../core/errors.js';

interface DoctorCheck {
  name: string;
  check: () => boolean;
  fix: string;
}

export function registerDoctorCommand(program: Command): void {
  program
    .command('doctor')
    .description('Check project structure and configuration')
    .action(async () => {
      const cwd = process.cwd();
      console.log(chalk.blue('mpowers doctor'));
      console.log('');

      const checks: DoctorCheck[] = [
        {
          name: '.mpowers/ directory',
          check: () => existsSync(join(cwd, '.mpowers')),
          fix: 'Run "mpowers init" to initialize',
        },
        {
          name: '.mpowers/config.yaml',
          check: () => existsSync(join(cwd, '.mpowers', 'config.yaml')),
          fix: 'Run "mpowers init" to regenerate config',
        },
        {
          name: '.mpowers/state.json',
          check: () => existsSync(join(cwd, '.mpowers', 'state.json')),
          fix: 'Run "mpowers validate" to rebuild state',
        },
        {
          name: 'docs/ directory',
          check: () => existsSync(join(cwd, 'docs')),
          fix: 'Run "mpowers init" to create docs/',
        },
        {
          name: 'docs/templates/',
          check: () => existsSync(join(cwd, 'docs', 'templates')),
          fix: 'Run "mpowers init" to create templates',
        },
        {
          name: 'sprints/ directory',
          check: () => existsSync(join(cwd, 'sprints')),
          fix: 'Run "mpowers init" to create sprints/',
        },
        {
          name: 'agents/ directory',
          check: () => existsSync(join(cwd, 'agents')),
          fix: 'Run "mpowers init" to create agents/',
        },
        {
          name: 'backlog/ directory',
          check: () => existsSync(join(cwd, 'backlog')),
          fix: 'Run "mpowers init" to create backlog/',
        },
      ];

      let passed = 0;
      let failed = 0;

      for (const check of checks) {
        if (check.check()) {
          console.log(chalk.green(`  ✓ ${check.name}`));
          passed++;
        } else {
          console.log(chalk.red(`  ✗ ${check.name}`));
          console.log(chalk.dim(`    Fix: ${check.fix}`));
          failed++;
        }
      }

      console.log('');
      if (failed > 0) {
        console.log(chalk.red(`✗ ${failed} issue(s) found, ${passed} passed`));
        process.exit(1);
      } else {
        console.log(chalk.green(`✓ All ${passed} checks passed`));
      }
    });
}
