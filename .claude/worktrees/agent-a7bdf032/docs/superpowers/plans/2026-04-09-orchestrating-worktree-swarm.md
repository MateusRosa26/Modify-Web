# Orchestrating Worktree Swarm — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Create a personal skill that orchestrates parallel execution of programming tasks in isolated git worktrees, with intelligent collection, independent verification, cross-branch integration testing, and controlled merge with human approval.

**Architecture:** Pipeline of 8 phases (Collect > Analyze > Triage > Execute > Verify > Consolidate > Integrate > Merge) implemented as a lightweight orchestrator SKILL.md that dispatches subagents using prompt templates. Each template is a self-contained markdown file with complete instructions for one agent role.

**Tech Stack:** Claude Code skills system (markdown), Agent tool with `isolation: "worktree"`, Microsoft To-Do MCP, git worktrees

**Spec:** `docs/superpowers/specs/2026-04-09-orchestrating-worktree-swarm-design.md`

---

## Reference: MCP Microsoft To-Do — Exact Tool Schemas

These are the exact MCP tool names and required parameters. Templates MUST use these names verbatim.

```
# Read tasks from a list
mcp__microsoft-todo__get-tasks
  Required: listId (string)
  Optional: filter (OData string, e.g. "status eq 'completed'"), top (number), skip (number), select (string), orderby (string), count (boolean)

# Mark task as completed
mcp__microsoft-todo__update-task
  Required: listId (string), taskId (string)
  Optional: status (enum: notStarted | inProgress | completed | waitingOnOthers | deferred), title, body, categories, importance (enum: low | normal | high), dueDateTime, startDateTime

# Add progress checklist item to a task
mcp__microsoft-todo__create-checklist-item
  Required: listId (string), taskId (string), displayName (string)
  Optional: isChecked (boolean)

# Update checklist item status
mcp__microsoft-todo__update-checklist-item
  Required: listId (string), taskId (string), checklistItemId (string)
  Optional: displayName (string), isChecked (boolean)

# Get existing checklist items
mcp__microsoft-todo__get-checklist-items
  Required: listId (string), taskId (string)

# Get all lists (to find list IDs)
mcp__microsoft-todo__get-task-lists
  No params
```

## Reference: SDD Prompt Template Patterns (Proven)

These patterns from `superpowers:subagent-driven-development` are battle-tested. Our templates MUST follow these patterns:

**1. "Before You Begin" section (from implementer-prompt.md):**
Every agent that does work must have an explicit section encouraging questions BEFORE starting. Include: "If you have questions about requirements, approach, dependencies, or anything unclear — ask them now. Raise concerns before starting work."

**2. Self-review checklist (from implementer-prompt.md):**
Worker agents must self-review before reporting: Completeness (all requirements?), Quality (clean, maintainable?), Discipline (YAGNI, existing patterns?), Testing (tests verify behavior?). "If you find issues during self-review, fix them now before reporting."

**3. Escalation is always OK (from implementer-prompt.md):**
"It is always OK to stop and say 'this is too hard for me.' Bad work is worse than no work." Status BLOCKED or NEEDS_CONTEXT with specific description of what's needed.

**4. "Do NOT trust the report" (from spec-reviewer-prompt.md):**
Verifier agents must independently verify by reading code, NOT by trusting the worker's report. "The implementer finished suspiciously quickly. Their report may be incomplete, inaccurate, or optimistic. You MUST verify everything independently."

**5. Status codes:**
- Worker: DONE | DONE_WITH_CONCERNS | BLOCKED | NEEDS_CONTEXT
- Verifier: VERIFIED | NEEDS_FIX (with file:line references)
- Integration: INTEGRATION_PASS | INTEGRATION_FAIL
- Merge: ALL_MERGED | PARTIAL_MERGE | MERGE_FAILED_AT | BLOCKED

---

## File Structure

```
~/.claude/skills/orchestrating-worktree-swarm/
  SKILL.md                         # Orchestrator (entry point, ~300 words, flowchart, config)
  task-collector-prompt.md         # Subagent template: collect from To-Do + manual + LLM classify
  dependency-analyzer-prompt.md    # Subagent template: codebase grep + batch grouping
  worker-agent-prompt.md           # Subagent template: implement task in worktree
  verifier-agent-prompt.md         # Subagent template: independent verification + tests
  integration-tester-prompt.md     # Subagent template: cross-branch smoke test
  report-template.md               # Markdown template for task reports
  merge-coordinator-prompt.md      # Subagent template: ordered merge with tests
```

All files are markdown. No code files, no scripts. The skill operates entirely through prompt engineering and Claude Code's Agent tool.

---

### Task 1: Report Template

**Files:**
- Create: `~/.claude/skills/orchestrating-worktree-swarm/report-template.md`

This file is referenced by worker and verifier agents. Create it first so other templates can reference its structure.

- [ ] **Step 1: Create the skill directory**

```bash
mkdir -p ~/.claude/skills/orchestrating-worktree-swarm
```

- [ ] **Step 2: Write report-template.md**

Write the complete report template with all sections from the spec (section 3.4). The template must include:
- Header with task name, branch, date, complexity
- "O que foi feito" section (list of changes)
- "Arquivos alterados" section (file paths)
- "Como testar no site" section (manual test steps in pt-BR)
- "Testes automatizados" section (tests created/modified + results)
- "Notas" section (observations, decisions, tech debt)
- Placeholder for verifier to append "Cobertura de testes" section

Use `{{variable}}` syntax for template placeholders. All user-facing text in pt-BR.

- [ ] **Step 3: Verify file exists and content is complete**

```bash
cat ~/.claude/skills/orchestrating-worktree-swarm/report-template.md
```

Verify all 6 sections are present, no TBDs, all text in pt-BR.

- [ ] **Step 4: Commit**

```bash
cd ~/.claude/skills && git init orchestrating-worktree-swarm 2>/dev/null; cd ~/.claude/skills/orchestrating-worktree-swarm && git add report-template.md && git commit -m "feat: add report template for task reports"
```

Note: If the directory is not a git repo, skip the commit. The skill lives in `~/.claude/skills/` which may not be version controlled.

---

### Task 2: Task Collector Prompt Template

**Files:**
- Create: `~/.claude/skills/orchestrating-worktree-swarm/task-collector-prompt.md`

This template instructs a subagent to collect tasks from Microsoft To-Do and/or manual input, classify them as programming tasks, and output a unified list.

- [ ] **Step 1: Write task-collector-prompt.md**

The prompt template must instruct the subagent to:

1. **Accept inputs:** Receive `manual_tasks` (list of strings) and/or `todo_config` (object with `list_ids: string[]`, `tags: string[]`)
2. **Fetch from To-Do (if configured):**
   - First call `mcp__microsoft-todo__get-task-lists` (no params) to resolve list names to IDs if needed
   - For each list ID, call `mcp__microsoft-todo__get-tasks` with:
     - `listId`: the list ID (required)
     - `filter`: `"status ne 'completed'"` (OData filter to exclude completed tasks)
     - `top`: 50 (reasonable limit)
   - If tags configured: match task title/description against tag keywords (case-insensitive contains)
   - Extract from each task: id, title, description (from body field), importance
   - Also store `listId` alongside each task (needed later for `update-task` and `create-checklist-item`)
3. **Merge and deduplicate:** Combine manual + To-Do tasks, deduplicate by title similarity (Levenshtein-like comparison — if two titles are >80% similar, keep the To-Do version since it has the task ID)
4. **Classify with LLM reasoning:** For each task, determine if it's a programming task based on:
   - Does it involve changing code, fixing bugs, building features, or modifying UI?
   - Or is it a manual test, business strategy, or financial task?
   - Output reasoning for each classification
5. **Output format:** Structured list:
   ```
   TASK: <title>
   SOURCE: manual | todo
   TODO_ID: <task-id> | none
   TODO_LIST_ID: <list-id> | none
   TYPE: programming | non-programming
   DESCRIPTION: <description or "none">
   REASONING: <why classified this way>
   ```
6. **Report:** Return status as `DONE` with the classified list

Include explicit instruction to NOT guess or fabricate task descriptions — use only what's provided.

**Important:** The `TODO_ID` and `TODO_LIST_ID` fields are critical — they're used downstream by the merge coordinator to mark tasks as completed via `mcp__microsoft-todo__update-task`.

- [ ] **Step 2: Verify completeness**

Read the file and check:
- Handles both input sources (manual + To-Do)
- Has deduplication logic
- Classification criteria are explicit
- Output format is structured and parseable
- All instructions in English (prompt templates are for agents, not users)

- [ ] **Step 3: Commit**

```bash
cd ~/.claude/skills/orchestrating-worktree-swarm && git add task-collector-prompt.md && git commit -m "feat: add task collector prompt template"
```

---

### Task 3: Dependency Analyzer Prompt Template

**Files:**
- Create: `~/.claude/skills/orchestrating-worktree-swarm/dependency-analyzer-prompt.md`

This template instructs a subagent to analyze the codebase and determine which tasks can run in parallel.

- [ ] **Step 1: Write dependency-analyzer-prompt.md**

The prompt template must instruct the subagent to:

1. **Receive:** List of programming tasks (from collector output) + project root path
2. **For each task, search the codebase:**
   - Extract keywords from task title/description
   - Use Grep tool to find files matching those keywords
   - Use Glob tool to find related component/hook/util directories
   - Map each task to a list of likely-impacted files and directories
3. **Identify overlaps:**
   - Compare file lists between all task pairs
   - Flag tasks that touch the same file as DEPENDENT
   - Flag tasks that touch the same directory (but different files) as POTENTIALLY_DEPENDENT
   - Flag tasks with no file overlap as INDEPENDENT
4. **Handle ambiguity:**
   - If two tasks are POTENTIALLY_DEPENDENT and you're not confident they won't conflict, include them in the `ambiguous_pairs` list for human review
   - Be conservative: when in doubt, flag as ambiguous rather than assuming independence
5. **Group into batches:**
   - Batch = set of tasks that are all INDEPENDENT of each other
   - A task can only be in one batch
   - Maximize parallelism: put as many independent tasks in the same batch as possible
6. **Generate branch names:**
   - Pattern: `fix/<slug>` for bug fixes, `feature/<slug>` for new features, `content/<slug>` for content changes
   - Slug: lowercase, hyphenated, max 40 chars
7. **Classify complexity:**
   - **Low:** 1-2 files impacted, task is a small fix or content change
   - **Medium:** 3-5 files, multiple components but clear scope
   - **High:** 6+ files, new feature, or touches shared utilities/styles
8. **Output format:**
   ```
   ## Batches

   ### Batch 1 (parallel)
   TASK: <title>
   BRANCH: <branch-name>
   COMPLEXITY: low | medium | high
   FILES: <file1>, <file2>, ...
   ---

   ### Batch 2 (parallel, after batch 1 or concurrent if independent)
   ...

   ## Ambiguous Pairs (need human input)
   - "<task A>" vs "<task B>" — both touch <directory>, unclear if they conflict

   ## Discarded Tasks (insufficient clarity)
   TASK: <title>
   REASON: <why it's unclear>
   SUGGESTION: <how to rewrite the task for clarity>
   ```

Include instruction that discarded tasks must have a concrete suggestion for rewriting, not just "needs more detail."

- [ ] **Step 2: Verify completeness**

Read the file and check:
- Codebase search strategy is concrete (grep + glob, not guessing)
- Overlap detection covers files AND directories
- Ambiguity handling is conservative
- Complexity classification criteria are explicit
- Branch naming convention is clear
- Discard criteria match spec section 3.3
- Output format is structured and parseable

- [ ] **Step 3: Commit**

```bash
cd ~/.claude/skills/orchestrating-worktree-swarm && git add dependency-analyzer-prompt.md && git commit -m "feat: add dependency analyzer prompt template"
```

---

### Task 4: Worker Agent Prompt Template

**Files:**
- Create: `~/.claude/skills/orchestrating-worktree-swarm/worker-agent-prompt.md`

This is the core execution template. Each worker agent gets dispatched into an isolated worktree to implement one task.

- [ ] **Step 1: Write worker-agent-prompt.md**

The prompt template must follow the proven SDD implementer pattern (see Reference section above). Instruct the subagent to:

1. **Context it receives (via {{placeholders}}):**
   - `{{task_title}}` and `{{task_description}}`
   - `{{branch_name}}` (already created in worktree)
   - `{{complexity}}` (low/medium/high)
   - `{{impacted_files}}` — list of likely-impacted files (from analyzer)
   - `{{todo_id}}` and `{{todo_list_id}}` — for To-Do tracking (can be "none")
   - Project-specific context: React 19 + TypeScript + Vite + Supabase, CSS Modules, pt-BR UI
   - `{{reports_dir}}` — where to save the report

2. **"Before You Begin" section (SDD pattern):**
   - "If you have questions about requirements, approach, dependencies, or anything unclear — **ask them now.** Raise concerns before starting work."
   - "While you work: if you encounter something unexpected or unclear, **ask questions**. It's always OK to pause and clarify. Don't guess or make assumptions."

3. **Implementation process:**
   - Read the likely-impacted files first to understand current state
   - Plan the changes before writing code
   - Use TDD when appropriate (invoke `superpowers:test-driven-development` if auto_skills enabled)
   - Use `superpowers:systematic-debugging` if encountering unexpected issues
   - All user-facing strings MUST be in pt-BR
   - Follow existing code patterns (CSS Modules, path aliases `@components`, `@hooks`, etc.)
   - Make focused commits with clear messages

4. **Self-verify (for Low complexity tasks):**
   - Run `npm run lint` — must pass
   - Run `npm run test` — must pass
   - Run `npm run build` — must compile
   - If any fail, fix before proceeding

5. **Generate report:**
   - Create file at `{{reports_dir}}/YYYY-MM-DD-<task-slug>.md`
   - Follow the structure from `report-template.md` (read it from the skill directory)
   - "Como testar no site" must have specific, actionable steps (not generic "teste a funcionalidade")
   - Commit the report

6. **Self-review before reporting (SDD pattern):**
   - **Completeness:** Did I implement everything? Any missed requirements?
   - **Quality:** Clean, maintainable? Names clear and accurate?
   - **Discipline:** YAGNI? Only built what was requested? Followed existing patterns?
   - **Testing:** Tests verify behavior (not just mock behavior)?
   - "If you find issues during self-review, fix them now before reporting."

7. **Escalation (SDD pattern):**
   - "It is always OK to stop and say 'this is too hard for me.' Bad work is worse than no work."
   - STOP and escalate when: task requires architectural decisions, can't find clarity in code, feel uncertain, task involves restructuring not in plan

8. **Status reporting:**
   - `DONE` — task completed, all checks pass
   - `DONE_WITH_CONCERNS` — completed but flagging issues (explain what and why)
   - `NEEDS_CONTEXT` — needs information not provided (describe specifically what)
   - `BLOCKED` — cannot complete (explain blocker, what was tried, what help is needed)

9. **Constraints:**
   - Do NOT modify files outside the scope of this task
   - Do NOT change database schema or data without explicit instruction
   - Do NOT install new dependencies without justification
   - Do NOT modify shared configuration files (vite.config, tsconfig) unless the task specifically requires it

- [ ] **Step 2: Verify completeness**

Read the file and check:
- All context variables use `{{variable}}` placeholders: task_title, task_description, branch_name, complexity, impacted_files, todo_id, todo_list_id, reports_dir
- "Before You Begin" section is present (SDD pattern)
- TDD and debugging skill references are present
- Self-verify steps for Low tasks are explicit (lint + test + build)
- Self-review checklist before reporting is present (SDD pattern: completeness, quality, discipline, testing)
- Escalation section is present ("bad work is worse than no work")
- Report generation instructions reference the template
- Status codes include all 4: DONE, DONE_WITH_CONCERNS, NEEDS_CONTEXT, BLOCKED
- Constraints prevent scope creep
- pt-BR requirement is explicit

- [ ] **Step 3: Commit**

```bash
cd ~/.claude/skills/orchestrating-worktree-swarm && git add worker-agent-prompt.md && git commit -m "feat: add worker agent prompt template"
```

---

### Task 5: Verifier Agent Prompt Template

**Files:**
- Create: `~/.claude/skills/orchestrating-worktree-swarm/verifier-agent-prompt.md`

Independent verification agent — dispatched after worker completes, into the same worktree but as a fresh agent (no context from implementor).

- [ ] **Step 1: Write verifier-agent-prompt.md**

The prompt template must follow the proven SDD spec-reviewer pattern (see Reference section above). Instruct the subagent to:

1. **Context it receives (via {{placeholders}}):**
   - `{{task_title}}`, `{{task_description}}`, `{{complexity}}`
   - `{{branch_name}}` and `{{worktree_path}}`
   - `{{report_path}}` — path to the worker's report
   - `{{changed_files}}` — list of files changed (from `git diff --name-only`)

2. **"Do NOT Trust the Report" section (SDD pattern — CRITICAL):**
   - "The implementer's report may be incomplete, inaccurate, or optimistic. You MUST verify everything independently."
   - "DO NOT: take their word for what they implemented, trust claims about completeness, accept their interpretation of requirements."
   - "DO: read the actual code, compare implementation to task description line by line, check for missing pieces, look for extra features not requested."

3. **Review process (fresh eyes):**
   - Read the worker's report to understand CLAIMED intent
   - Read `git diff` to see ACTUAL changes
   - Compare actual vs claimed — flag discrepancies
   - Verify changes match the task description (not over-built, not under-built)

3. **Test generation (Medium + High):**
   - **Unitários:** Test individual functions/hooks in isolation
     - Import the function, call with various inputs, assert outputs
     - Test error cases and edge cases
   - **Integração:** Test component rendering and user interactions
     - Use React Testing Library: `render`, `screen`, `userEvent`
     - Test the full user flow the feature enables
   - **Edge cases:** Invalid inputs, empty states, network errors, boundary values
   - Place tests co-located with code in `__tests__/` directories
   - File pattern: `*.test.ts` for logic, `*.test.tsx` for components

4. **Additional checks for High complexity:**
   - Grep for adjacent components that import changed files — verify they still work
   - If UI changes: check responsive behavior (mobile breakpoints)
   - Verify all user-facing strings are in pt-BR (grep for English strings in changed files)
   - Check for accessibility basics (aria labels, semantic HTML)

5. **Run all tests:**
   - `npm run test` — full suite must pass
   - `npm run lint` — must pass
   - `npm run build` — must compile

6. **Update report:**
   - Append "Cobertura de testes" section to existing report:
     ```markdown
     ## Cobertura de testes (verificador)
     - Testes criados: <count>
     - Testes existentes: passando
     - Build: OK
     - Lint: OK
     - Edge cases cobertos: <list>
     ```

7. **Status:**
   - `VERIFIED` — all tests pass, code is sound
   - `NEEDS_FIX` — issues found, return list of specific problems with file:line references
     - If NEEDS_FIX: the orchestrator will send these issues back to the worker agent for fixing, then re-dispatch the verifier

- [ ] **Step 2: Verify completeness**

Read the file and check:
- Explicitly states this is a FRESH agent (no implementor context)
- "Do NOT Trust the Report" section is present and prominent (SDD pattern)
- All context variables use `{{placeholders}}`: task_title, task_description, complexity, branch_name, worktree_path, report_path, changed_files
- Test generation covers all 3 levels (unit, integration, edge)
- High-complexity additional checks are present (adjacent components, responsive, pt-BR)
- Report update format matches the template ("Cobertura de testes (verificador)" section)
- NEEDS_FIX includes specific file:line references (not vague "fix tests")
- Testing conventions match CLAUDE.md (co-located __tests__/, *.test.tsx pattern, Vitest + RTL)

- [ ] **Step 3: Commit**

```bash
cd ~/.claude/skills/orchestrating-worktree-swarm && git add verifier-agent-prompt.md && git commit -m "feat: add verifier agent prompt template"
```

---

### Task 6: Integration Tester Prompt Template

**Files:**
- Create: `~/.claude/skills/orchestrating-worktree-swarm/integration-tester-prompt.md`

Cross-branch smoke test agent — runs after all individual tasks are verified, before merge.

- [ ] **Step 1: Write integration-tester-prompt.md**

The prompt template must instruct the subagent to:

1. **Context it receives:**
   - List of verified branches with their merge order
   - Base branch (default: `main`)
   - Project root path

2. **Create integration branch:**
   ```bash
   git checkout {{base_branch}}
   git checkout -b integration-test/{{date}}
   ```

3. **Sequential merge of all branches:**
   - For each branch in order:
     ```bash
     git merge {{branch_name}} --no-ff
     ```
   - If merge conflict:
     - Record which branches conflict and which files
     - Abort the conflicting merge: `git merge --abort`
     - Continue merging remaining branches (to detect ALL conflicts, not just the first)
     - Do NOT attempt to resolve conflicts — that's the human's job

4. **Run full verification suite (if no conflicts):**
   ```bash
   npm run build
   npm run lint
   npm run test
   ```
   - If any step fails, identify which branch likely caused the failure:
     - Check git blame on failing test/file
     - Cross-reference with branch file lists

5. **Generate integration report:**
   - If PASS:
     ```
     STATUS: PASS
     BRANCHES_MERGED: <count>
     BUILD: OK
     LINT: OK
     TESTS: <count> passing
     ```
   - If FAIL — generate the full incompatibility report from spec section 3.7:
     - Merge conflicts table (Branch A, Branch B, Files, Type)
     - Failed tests table (Test, Branch responsible, Error)
     - Specific recommendations for resolution

6. **Cleanup:**
   - Delete integration branch regardless of result:
     ```bash
     git checkout {{base_branch}}
     git branch -D integration-test/{{date}}
     ```

7. **Status:**
   - `INTEGRATION_PASS` — safe to proceed with real merge
   - `INTEGRATION_FAIL` — issues found, return full report

- [ ] **Step 2: Verify completeness**

Read the file and check:
- Creates temp branch from base (not from any feature branch)
- Merges all branches, doesn't stop at first conflict
- Runs build + lint + test (all three)
- Failure attribution logic is present (which branch caused which failure)
- Cleanup always runs (even on failure)
- Report format matches spec section 3.7

- [ ] **Step 3: Commit**

```bash
cd ~/.claude/skills/orchestrating-worktree-swarm && git add integration-tester-prompt.md && git commit -m "feat: add integration tester prompt template"
```

---

### Task 7: Merge Coordinator Prompt Template

**Files:**
- Create: `~/.claude/skills/orchestrating-worktree-swarm/merge-coordinator-prompt.md`

Handles the final merge sequence after human approval.

- [ ] **Step 1: Write merge-coordinator-prompt.md**

The prompt template must instruct the subagent to:

1. **Context it receives:**
   - Ordered list of branches to merge (from consolidation)
   - Branches excluded by user (if any)
   - Base branch
   - Integration test status (PASS expected)

2. **Pre-merge checklist:**
   - Confirm integration test passed
   - Confirm user has given explicit approval
   - If either is missing: `BLOCKED` — do not proceed

3. **Sequential merge process:**
   For each branch in order:
   ```bash
   git checkout {{base_branch}}
   git merge {{branch_name}} --no-ff -m "merge: {{task_title}} ({{branch_name}})"
   npm run test
   npm run build
   ```
   - If tests/build fail after merge:
     - STOP immediately
     - Report which branch caused the failure
     - Do NOT continue merging remaining branches
     - Do NOT revert the failed merge (human decides)
     - Status: `MERGE_FAILED_AT` with branch name and error

4. **Post-merge cleanup per branch:**
   - Remove the worktree: `git worktree remove <path>`
   - Delete the branch: `git branch -d {{branch_name}}`

5. **To-Do updates (exact MCP tool calls — see Reference section):**
   - Only for tasks with `TODO_ID` and `TODO_LIST_ID` (skip manual-only tasks)
   - For each successfully merged task:
     - **If Low/Medium:** Call `mcp__microsoft-todo__update-task` with:
       - `listId`: the task's `TODO_LIST_ID`
       - `taskId`: the task's `TODO_ID`
       - `status`: `"completed"`
     - **If High:** First add progress checklist items via `mcp__microsoft-todo__create-checklist-item`:
       - `listId`: the task's `TODO_LIST_ID`
       - `taskId`: the task's `TODO_ID`
       - `displayName`: each progress step (e.g., "Branch criada", "Implementação concluída", "Testes passando", "Code review OK", "Merged em main")
       - `isChecked`: `true` (since task is done)
       - Then call `mcp__microsoft-todo__update-task` with `status`: `"completed"`
   - Discarded tasks: do not touch

6. **Final report:**
   ```markdown
   # Merge Report — {{date}}

   ## Resultado
   - Branches merged: X/Y
   - Testes passando: Z
   - Build: OK

   ## Branches merged (em ordem)
   1. {{branch}} — {{task}} — OK
   2. ...

   ## Worktrees removidas
   - <path1>
   - <path2>

   ## To-Do atualizado
   - <task1>: marcada como concluída
   - <task2>: checklist items adicionados + concluída
   ```

7. **Status:**
   - `ALL_MERGED` — all branches merged successfully
   - `PARTIAL_MERGE` — some merged, stopped at failure (report which)
   - `BLOCKED` — prerequisites not met

- [ ] **Step 2: Verify completeness**

Read the file and check:
- Pre-merge checklist requires both integration pass AND human approval
- Stops at first failure (not continue-on-error like integration test)
- Worktree cleanup happens per branch after successful merge
- To-Do update uses exact MCP tool names: `mcp__microsoft-todo__update-task` (with `listId` + `taskId` + `status: "completed"`), `mcp__microsoft-todo__create-checklist-item` (with `listId` + `taskId` + `displayName` + `isChecked`)
- To-Do update logic differs by complexity (Low/Medium: just mark done vs High: add checklist items first)
- Skips To-Do updates for manual-only tasks (no TODO_ID)
- Final report covers merges, cleanup, and To-Do status
- Does NOT force-delete branches (uses -d not -D)

- [ ] **Step 3: Commit**

```bash
cd ~/.claude/skills/orchestrating-worktree-swarm && git add merge-coordinator-prompt.md && git commit -m "feat: add merge coordinator prompt template"
```

---

### Task 8: Main Orchestrator (SKILL.md)

**Files:**
- Create: `~/.claude/skills/orchestrating-worktree-swarm/SKILL.md`

The entry point. Must be ~300 words to keep token cost low. Contains the flowchart, config reference, and dispatch logic — delegates all heavy work to prompt templates.

- [ ] **Step 1: Write SKILL.md**

The SKILL.md must contain:

**Frontmatter:**
```yaml
---
name: orchestrating-worktree-swarm
description: Use when facing multiple independent programming tasks that should execute in parallel across isolated git worktrees, with tasks from manual input or Microsoft To-Do
---
```

**Body structure (~300 words):**

1. **Overview** (2 sentences): Orchestrate parallel task execution in worktrees. Pipeline: Collect > Analyze > Triage > Execute > Verify > Consolidate > Integrate > Merge.

2. **Flowchart** (dot format): Show the 8-phase pipeline with decision diamonds for:
   - Triage: clear vs discarded
   - Complexity: low (self-verify) vs medium/high (verifier agent)
   - Integration: pass vs fail
   - Merge: human approval gate

3. **Config table**: The 7 config values from spec section 5 (max_concurrency, todo_list, todo_tags, reports_dir, base_branch, auto_skills, agent_timeout)

4. **Dispatch pattern**: Brief explanation that each phase uses `Agent` tool with the corresponding prompt template file. Workers use `isolation: "worktree"`. Max concurrency respected for parallel dispatch.

5. **Triage logic** (inline, no subagent):
   - Low: 1-2 files, simple fix → worker self-verifies
   - Medium: 3-5 files → worker + verifier
   - High: 6+ files or new feature → worker + verifier with in-depth tests
   - Discarded: can't map to concrete code action → clarification list

6. **Human checkpoints**:
   - After triage: ambiguous task pairs
   - After consolidation: review reports
   - Before merge: explicit approval required

7. **Integration with existing skills**:
   - `superpowers:using-git-worktrees` — worktree setup
   - `superpowers:verification-before-completion` — pre-completion check
   - Workers may use: TDD, systematic-debugging, any relevant skill

8. **Red Flags**:
   - Never merge without human approval
   - Never skip integration test
   - Never dispatch more than max_concurrency agents simultaneously
   - Never execute a discarded task

- [ ] **Step 2: Word count check**

```bash
wc -w ~/.claude/skills/orchestrating-worktree-swarm/SKILL.md
```

Target: 250-350 words (excluding frontmatter and flowchart). If over 400, compress. The SKILL.md loads into context every time the skill is triggered — every word costs tokens.

- [ ] **Step 3: Verify all template references**

```bash
ls ~/.claude/skills/orchestrating-worktree-swarm/
```

Verify all 7 supporting files exist:
- task-collector-prompt.md
- dependency-analyzer-prompt.md
- worker-agent-prompt.md
- verifier-agent-prompt.md
- integration-tester-prompt.md
- report-template.md
- merge-coordinator-prompt.md

- [ ] **Step 4: Commit**

```bash
cd ~/.claude/skills/orchestrating-worktree-swarm && git add SKILL.md && git commit -m "feat: add main orchestrator skill"
```

---

### Task 9: End-to-End Dry Run

**Files:**
- No new files. Validates the complete skill with a simulated scenario.

- [ ] **Step 1: Simulate collection phase**

Invoke the skill mentally with 3 test tasks:
1. "Ajustar banner da homepage" (clara, low)
2. "Sistema de notificações" (clara, high)
3. "Ajustar o pixel" (ambígua, should be discarded or clarified)

Verify the collector template would correctly classify all three.

- [ ] **Step 2: Simulate analysis phase**

For the 2 clear tasks, verify:
- Banner: maps to `src/components/` or `src/pages/` homepage files → low complexity
- Notifications: maps to new files in multiple directories → high complexity
- They should be in the same batch (independent areas)

- [ ] **Step 3: Simulate triage**

Verify:
- Banner → Low → worker self-verifies
- Notifications → High → worker + verifier + in-depth tests
- Pixel → Discarded with suggestion: "Especificar qual pixel (Meta/Google/TikTok), quais páginas afetadas, e qual o comportamento incorreto atual"

- [ ] **Step 4: Review all templates for consistency**

Read each template and verify:
- Output formats are compatible (collector output → analyzer input → worker input)
- Status codes are consistent across templates
- Report template sections match what worker writes and verifier appends
- Merge coordinator references correct To-Do MCP tool names

- [ ] **Step 5: Fix any inconsistencies found**

If the dry run reveals gaps, fix the affected template files.

- [ ] **Step 6: Final commit**

```bash
cd ~/.claude/skills/orchestrating-worktree-swarm && git add -A && git commit -m "fix: address inconsistencies from dry run validation"
```

Only commit if changes were made in Step 5.
