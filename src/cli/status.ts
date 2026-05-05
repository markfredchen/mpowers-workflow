import { Command } from 'commander';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import chalk from 'chalk';
import { readState } from '../core/state.js';
import { loadConfig } from '../core/config.js';
import { formatError } from '../core/errors.js';
import type { Phase, PhaseStatus } from '../types.js';

const PHASE_ICONS: Record<PhaseStatus, string> = {
  completed: '●',
  in_progress: '◐',
  active: '◐',
  locked: '○',
};

const PHASE_COLORS: Record<PhaseStatus, (s: string) => string> = {
  completed: chalk.green,
  in_progress: chalk.yellow,
  active: chalk.yellow,
  locked: chalk.dim,
};

export function registerStatusCommand(program: Command): void {
  program
    .command('status')
    .description('Display current project status')
    .action(async () => {
      try {
        const cwd = process.cwd();

        if (!existsSync(join(cwd, '.mpowers'))) {
          console.error(formatError(
            'Not a mpowers project',
            '.mpowers directory not found',
            'Run "mpowers init" to initialize'
          ));
          process.exit(1);
        }

        const state = readState(cwd);
        let config;
        try {
          config = loadConfig(cwd);
        } catch {
          config = null;
        }

        console.log('');
        console.log(chalk.bold(`  ${state.project}`));
        console.log(chalk.dim(`  Tool: ${state.tool}`));
        if (state.current_sprint) {
          console.log(chalk.dim(`  Sprint: ${state.current_sprint}`));
        }
        console.log('');

        console.log(chalk.bold('  Phases'));
        const phases: Phase[] = ['design', 'plan', 'implement', 'review'];
        for (const phase of phases) {
          const phaseState = state.phases[phase];
          const icon = PHASE_ICONS[phaseState.status];
          const colorFn = PHASE_COLORS[phaseState.status];
          const label = phase.charAt(0).toUpperCase() + phase.slice(1);
          console.log(colorFn(`  ${icon} ${label}`));
        }
        console.log('');

        const storyEntries = Object.entries(state.stories);
        if (storyEntries.length > 0) {
          console.log(chalk.bold('  Stories'));
          const done = storyEntries.filter(([, s]) => s.status === 'done').length;
          const failed = storyEntries.filter(([, s]) => s.status === 'failed').length;
          const inProgress = storyEntries.filter(([, s]) => s.status === 'in_progress').length;
          const pending = storyEntries.filter(([, s]) => s.status === 'pending').length;

          const total = storyEntries.length;
          const barWidth = 20;
          const filledWidth = Math.round((done / total) * barWidth);
          const bar = '█'.repeat(filledWidth) + '░'.repeat(barWidth - filledWidth);
          console.log(chalk.dim(`  [${bar}] ${done}/${total}`));

          if (done > 0) console.log(chalk.green(`    ✓ Done: ${done}`));
          if (inProgress > 0) console.log(chalk.yellow(`    ◐ In Progress: ${inProgress}`));
          if (pending > 0) console.log(chalk.dim(`    ○ Pending: ${pending}`));
          if (failed > 0) console.log(chalk.red(`    ✗ Failed: ${failed}`));
          console.log('');
        }
      } catch (e) {
        console.error(formatError(
          'Cannot display status',
          e instanceof Error ? e.message : String(e),
          'Run "mpowers validate" to check project integrity'
        ));
        process.exit(1);
      }
    });
}
