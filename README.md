# mpowers-workflow

AI Vibe Coding Workflow Framework — gate-controlled 4-phase workflow for AI-assisted development.

## What is mpowers?

mpowers-workflow is a CLI tool that orchestrates AI-assisted development through a structured 4-phase workflow with programmatic gate control. It ensures consistent quality by enforcing phase transitions and using self-contained user story files that any AI agent can implement without asking questions.

```
Design → Plan → Implement → Review
  │         │         │         │
  ▼         ▼         ▼         ▼
 Gate      Gate      Gate      Gate
```

**Core idea:** User story files are the product. Each story contains all context an AI agent needs to implement a feature from scratch — acceptance criteria, technical notes, test strategy. The gate system ensures no phase is skipped.

## Quick Start

```bash
# Install
npm install -g mpowers-workflow

# Initialize with demo content (< 5 minutes to hello world)
mpowers init --tool claude-code --demo

# View project status
mpowers status

# Validate project structure
mpowers validate
```

The `--demo` flag scaffolds a sample design doc, sprint plan, and user story so you can see the full workflow immediately.

## Commands

| Command | Description |
|---------|-------------|
| `mpowers init --tool claude-code` | Initialize project structure |
| `mpowers init --demo` | Initialize with demo content |
| `mpowers validate` | Validate schemas, reconcile state |
| `mpowers status` | Display phase and story progress |
| `mpowers new story` | Create a new user story interactively |
| `mpowers doctor` | Check project structure health |

## How It Works

### 4-Phase Workflow

1. **Design** — Create a design document with problem statement, approach, and success criteria
2. **Plan** — Break the design into self-contained user stories with a sprint plan
3. **Implement** — AI agents implement each story using TDD (tests first, then code)
4. **Review** — Automated review of implementations, sprint report generation

### Gate Control

Each phase transition requires programmatic checks — no AI judgment:

- **Design → Plan:** Design doc exists with `status: approved`
- **Plan → Implement:** Sprint plan exists, all story files pass schema validation
- **Implement → Review:** All stories have `status: done`
- **Review → Next Sprint:** Review report exists

Use `--force` to override gates in emergencies (logged to audit trail).

### Self-Contained User Stories

Each story file contains everything an implementing agent needs:

```yaml
---
id: US-001
title: User Login
status: pending
sprint: sprint-001
priority: high
effort: M
schema_version: 1
---

## Context
[Complete implementation context — agent reads ONLY this file]

## Acceptance Criteria
- [ ] Specific, testable criteria

## Technical Notes
[File paths, APIs, data models, constraints]

## Test Strategy
[What to test and how — agent writes tests FIRST]
```

### Agent Roles

mpowers uses 4 specialized agent roles (in `agents/` directory):

- **Orchestrator** — Coordinates the sprint workflow, spawns sub-agents
- **Planner** — Breaks design docs into self-contained stories
- **Implementer** — TDD implementation from story files
- **Reviewer** — Code review and sprint report generation

## Project Structure

```
your-project/
├── .mpowers/
│   ├── config.yaml          # Project config
│   ├── state.json           # Phase state (derived from frontmatter)
│   └── history/             # Audit log
├── docs/
│   ├── design/design.md     # Design document
│   └── templates/           # Document templates
├── sprints/
│   └── sprint-001/
│       ├── plan.md           # Sprint plan
│       ├── stories/          # User story files
│       └── review.md         # Sprint review
├── agents/                   # Agent role definitions
└── backlog/                  # Backlog items
```

## Platform Requirements

- **Node.js:** >= 20
- **OS:** macOS / Linux (Windows is untested)
- **AI Tool:** Claude Code CLI required for agent orchestration
- **CI:** Not supported in v1 (local development workflow)

## License

MIT
