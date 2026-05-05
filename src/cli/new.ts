import { Command } from 'commander';
import { mkdirSync, writeFileSync, existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import * as readline from 'node:readline';
import chalk from 'chalk';
import { loadConfig, sanitizeSprintId } from '../core/config.js';
import { formatError } from '../core/errors.js';
import type { StoryFrontmatter } from '../types.js';

function prompt(rl: readline.Interface, question: string, defaultValue?: string): Promise<string> {
  const suffix = defaultValue ? ` (${defaultValue})` : '';
  return new Promise((resolve) => {
    rl.question(`${question}${suffix}: `, (answer) => {
      resolve(answer.trim() || defaultValue || '');
    });
  });
}

export function registerNewCommand(program: Command): void {
  const newCmd = program
    .command('new')
    .description('Create new project artifacts');

  newCmd
    .command('story')
    .description('Create a new user story interactively')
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

        const config = loadConfig(cwd);

        const rl = readline.createInterface({
          input: process.stdin,
          output: process.stdout,
        });

        try {
          console.log(chalk.blue('Create a new user story'));
          console.log('');

          const id = await prompt(rl, 'Story ID (e.g., US-001-login)');
          if (!id) {
            console.error(formatError('Story ID is required', 'Cannot create story without an ID', 'Provide a story ID'));
            process.exit(1);
          }

          const title = await prompt(rl, 'Title');
          const sprint = await prompt(rl, 'Sprint', 'sprint-001');
          sanitizeSprintId(sprint);

          const priority = await prompt(rl, 'Priority (low/medium/high/critical)', 'medium');
          const effort = await prompt(rl, 'Effort (S/M/L/XL)', 'M');

          rl.close();

          const storiesDir = join(cwd, 'sprints', sprint, 'stories');
          mkdirSync(storiesDir, { recursive: true });

          const filePath = join(storiesDir, `${id}.md`);
          if (existsSync(filePath)) {
            console.error(formatError(
              `Story file already exists: ${id}.md`,
              'Cannot overwrite existing story',
              'Choose a different story ID'
            ));
            process.exit(1);
          }

          const frontmatter: StoryFrontmatter = {
            id,
            title: title || id,
            status: 'pending',
            sprint,
            priority: priority as StoryFrontmatter['priority'],
            effort: effort as StoryFrontmatter['effort'],
            schema_version: 1,
            dependencies: [],
            assignee: null,
            started_at: null,
            completed_at: null,
            error_log: null,
            context_sufficiency: null,
          };

          const content = generateStoryContent(frontmatter);
          writeFileSync(filePath, content, 'utf-8');

          console.log('');
          console.log(chalk.green(`✓ Created: ${filePath}`));
          console.log(chalk.dim('  Edit the story file to add Context, Acceptance Criteria, and Technical Notes'));
        } finally {
          rl.close();
        }
      } catch (e) {
        console.error(formatError(
          'Failed to create story',
          e instanceof Error ? e.message : String(e),
          'Check project structure and permissions'
        ));
        process.exit(1);
      }
    });
}

function generateStoryContent(fm: StoryFrontmatter): string {
  const lines = [
    '---',
    `id: ${fm.id}`,
    `title: "${fm.title}"`,
    `status: ${fm.status}`,
    `sprint: ${fm.sprint}`,
    `priority: ${fm.priority}`,
    `effort: ${fm.effort}`,
    `schema_version: ${fm.schema_version}`,
    'dependencies: []',
    'assignee: null',
    'started_at: null',
    'completed_at: null',
    'error_log: null',
    'context_sufficiency: null',
    '---',
    '',
    '## Context',
    '',
    '[Describe the feature context. Must be self-contained — a fresh agent should implement without questions.]',
    '',
    '## Acceptance Criteria',
    '',
    '- [ ] ',
    '',
    '## Technical Notes',
    '',
    '[Architecture constraints, API endpoints, data models, file paths to modify]',
    '',
    '## Test Strategy',
    '',
    '### Unit Tests',
    '- ',
    '',
    '### E2E Tests',
    '- ',
    '',
    '## Implementation Notes',
    '',
    '[To be filled by implementing agent]',
    '',
    '## Report',
    '',
    '[To be generated after implementation]',
    '',
  ];
  return lines.join('\n');
}
