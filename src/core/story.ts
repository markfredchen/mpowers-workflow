import { readFileSync, writeFileSync } from 'node:fs';
import matter from 'gray-matter';
import { MpowersError } from './errors.js';
import type { StoryFrontmatter, ParsedStory, StoryStatus } from '../types.js';

const VALID_STATUSES: StoryStatus[] = ['pending', 'in_progress', 'testing', 'review', 'done', 'failed'];
const VALID_EFFORTS = ['S', 'M', 'L', 'XL'];
const VALID_PRIORITIES = ['low', 'medium', 'high', 'critical'];

export function parseStory(filePath: string): ParsedStory {
  let raw: string;
  try {
    raw = readFileSync(filePath, 'utf-8');
  } catch {
    throw new MpowersError(
      `Cannot read story file: ${filePath}`,
      'File does not exist or is not readable',
      'Check the file path and permissions'
    );
  }

  if (!raw.trim()) {
    throw new MpowersError(
      `Empty story file: ${filePath}`,
      'Story files must contain YAML frontmatter',
      'Add frontmatter with at least id, title, status, and sprint fields'
    );
  }

  let parsed: matter.GrayMatterFile<string>;
  try {
    parsed = matter(raw);
  } catch (e) {
    throw new MpowersError(
      `Cannot parse frontmatter in ${filePath}`,
      `YAML parse error: ${e instanceof Error ? e.message : String(e)}`,
      'Check the YAML frontmatter syntax between --- delimiters'
    );
  }

  const fm = parsed.data as Partial<StoryFrontmatter>;

  return {
    frontmatter: {
      id: fm.id ?? '',
      title: fm.title ?? '',
      status: fm.status ?? 'pending',
      sprint: fm.sprint ?? '',
      priority: fm.priority ?? 'medium',
      effort: fm.effort ?? 'M',
      schema_version: fm.schema_version ?? 1,
      dependencies: fm.dependencies ?? [],
      assignee: fm.assignee ?? null,
      started_at: fm.started_at ?? null,
      completed_at: fm.completed_at ?? null,
      error_log: fm.error_log ?? null,
      context_sufficiency: fm.context_sufficiency ?? null,
    },
    content: parsed.content,
    filePath,
  };
}

export function validateStory(story: ParsedStory): string[] {
  const errors: string[] = [];
  const { frontmatter, filePath } = story;

  if (!frontmatter.id) {
    errors.push(`${filePath}: missing required field "id"`);
  }
  if (!frontmatter.title) {
    errors.push(`${filePath}: missing required field "title"`);
  }
  if (!frontmatter.sprint) {
    errors.push(`${filePath}: missing required field "sprint"`);
  }
  if (!VALID_STATUSES.includes(frontmatter.status)) {
    errors.push(`${filePath}: invalid status "${frontmatter.status}" (valid: ${VALID_STATUSES.join(', ')})`);
  }
  if (!VALID_EFFORTS.includes(frontmatter.effort)) {
    errors.push(`${filePath}: invalid effort "${frontmatter.effort}" (valid: ${VALID_EFFORTS.join(', ')})`);
  }
  if (!VALID_PRIORITIES.includes(frontmatter.priority)) {
    errors.push(`${filePath}: invalid priority "${frontmatter.priority}" (valid: ${VALID_PRIORITIES.join(', ')})`);
  }
  if (typeof frontmatter.schema_version !== 'number' || frontmatter.schema_version < 1) {
    errors.push(`${filePath}: schema_version must be a positive number`);
  }

  return errors;
}

export function updateStoryFrontmatter(
  filePath: string,
  updates: Partial<StoryFrontmatter>
): void {
  const story = parseStory(filePath);
  const newFrontmatter = { ...story.frontmatter, ...updates };
  const output = matter.stringify(story.content, newFrontmatter);
  writeFileSync(filePath, output, 'utf-8');
}
