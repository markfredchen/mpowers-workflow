export type Phase = 'design' | 'plan' | 'implement' | 'review';

export type PhaseStatus = 'locked' | 'active' | 'in_progress' | 'completed';

export type StoryStatus = 'pending' | 'in_progress' | 'testing' | 'review' | 'done' | 'failed';

export type Effort = 'S' | 'M' | 'L' | 'XL';

export type Priority = 'low' | 'medium' | 'high' | 'critical';

export type GateTransition =
  | 'design_to_plan'
  | 'plan_to_implement'
  | 'implement_to_review'
  | 'review_to_next';

export interface GateCheckRule {
  check: 'file_exists' | 'frontmatter_field' | 'all_stories_valid' | 'all_stories_status' | 'all_stories_tests_passed';
  path?: string;
  field?: string;
  value?: string;
}

export interface GateCheckResult {
  name: string;
  path?: string;
  result: boolean;
  message?: string;
}

export interface GateResult {
  passed: boolean;
  forced: boolean;
  checks: GateCheckResult[];
}

export interface ProjectConfig {
  project_name: string;
  tool: string;
  version: number;
  phases: Phase[];
  gates: Record<GateTransition, GateCheckRule[]>;
}

export interface PhaseState {
  status: PhaseStatus;
  started_at?: string;
  completed_at?: string;
}

export interface StoryState {
  status: StoryStatus;
  tests_passed: boolean;
}

export interface ProjectState {
  project: string;
  tool: string;
  current_phase: Phase;
  current_sprint: string | null;
  phases: Record<Phase, PhaseState>;
  gates: Record<string, {
    passed: boolean;
    checked_at: string;
    checks: GateCheckResult[];
  }>;
  stories: Record<string, StoryState>;
}

export interface StoryFrontmatter {
  id: string;
  title: string;
  status: StoryStatus;
  sprint: string;
  priority: Priority;
  effort: Effort;
  schema_version: number;
  dependencies: string[];
  assignee: string | null;
  started_at: string | null;
  completed_at: string | null;
  error_log: string | null;
  context_sufficiency: number | null;
}

export interface ParsedStory {
  frontmatter: StoryFrontmatter;
  content: string;
  filePath: string;
}
