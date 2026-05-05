import { Command } from 'commander';
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import chalk from 'chalk';
import { loadConfig } from '../core/config.js';
import { parseStory, validateStory } from '../core/story.js';
import { reconcileState } from '../core/state.js';
import { formatError } from '../core/errors.js';

export function registerValidateCommand(program: Command): void {
  program
    .command('validate')
    .description('Validate project structure, schemas, and state consistency')
    .action(async () => {
      try {
        const cwd = process.cwd();
        const errors: string[] = [];
        const warnings: string[] = [];

        if (!existsSync(join(cwd, '.mpowers'))) {
          console.error(formatError(
            'Not a mpowers project',
            '.mpowers directory not found',
            'Run "mpowers init" to initialize'
          ));
          process.exit(1);
        }

        console.log(chalk.blue('Validating project...'));

        let config;
        try {
          config = loadConfig(cwd);
          console.log(chalk.green('  ✓ config.yaml valid'));
        } catch (e) {
          errors.push(e instanceof Error ? e.message : String(e));
          console.log(chalk.red('  ✗ config.yaml invalid'));
        }

        const sprintsDir = join(cwd, 'sprints');
        if (existsSync(sprintsDir)) {
          const sprintDirs = readdirSync(sprintsDir, { withFileTypes: true })
            .filter(d => d.isDirectory());

          for (const sprintDir of sprintDirs) {
            const storiesDir = join(sprintsDir, sprintDir.name, 'stories');
            if (!existsSync(storiesDir)) continue;

            const storyFiles = readdirSync(storiesDir).filter(f => f.endsWith('.md'));
            for (const file of storyFiles) {
              const filePath = join(storiesDir, file);
              try {
                const story = parseStory(filePath);
                const storyErrors = validateStory(story);
                if (storyErrors.length > 0) {
                  errors.push(...storyErrors);
                  console.log(chalk.red(`  ✗ ${sprintDir.name}/stories/${file}`));
                } else {
                  console.log(chalk.green(`  ✓ ${sprintDir.name}/stories/${file}`));
                }
              } catch (e) {
                errors.push(e instanceof Error ? e.message : String(e));
                console.log(chalk.red(`  ✗ ${sprintDir.name}/stories/${file} (parse error)`));
              }
            }
          }
        }

        try {
          const state = reconcileState(cwd);
          console.log(chalk.green('  ✓ state.json reconciled from frontmatter'));
          console.log(chalk.dim(`    Phase: ${state.current_phase}, Stories: ${Object.keys(state.stories).length}`));
        } catch (e) {
          errors.push(e instanceof Error ? e.message : String(e));
          console.log(chalk.red('  ✗ state reconciliation failed'));
        }

        console.log('');
        if (errors.length > 0) {
          console.log(chalk.red(`✗ ${errors.length} error(s) found:`));
          for (const err of errors) {
            console.log(chalk.red(`  - ${err}`));
          }
          process.exit(1);
        } else {
          console.log(chalk.green('✓ All checks passed'));
        }
      } catch (e) {
        console.error(formatError(
          'Validation failed',
          e instanceof Error ? e.message : String(e),
          'Check project structure and file permissions'
        ));
        process.exit(1);
      }
    });
}
