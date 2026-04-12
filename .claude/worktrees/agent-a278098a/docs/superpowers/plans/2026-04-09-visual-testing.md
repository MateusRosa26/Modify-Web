# Visual Testing Skill — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Create a skill that automates visual verification and flow testing of the Modify marketplace using Playwright MCP + Claude vision.

**Architecture:** 4 markdown files in `~/.claude/skills/visual-testing/` — a lightweight SKILL.md orchestrator that dispatches subagents using two prompt templates (visual-check, flow-tester) with shared evaluation criteria. Playwright MCP provides browser control as native tool calls.

**Tech Stack:** `@playwright/mcp` (browser MCP server), Playwright headless Chromium, Claude vision (multimodal), markdown skill files

**Spec:** `docs/superpowers/specs/2026-04-09-visual-testing-design.md`

---

## Reference: Playwright MCP Tool Names

These are the exact MCP tool names exposed by `@playwright/mcp`. Templates MUST use these names verbatim.

```
# Navigation
browser_navigate          — Navigate to URL. Params: url (string)
browser_go_back           — Go back
browser_go_forward        — Go forward

# Interaction
browser_click             — Click element. Params: element (string descriptor), ref (element ref from snapshot)
browser_type              — Type text. Params: element (string descriptor), ref (element ref), text (string), submit (boolean, press Enter after)
browser_select_option     — Select dropdown option. Params: element, ref, values (string[])
browser_hover             — Hover element. Params: element, ref

# Observation
browser_screenshot        — Take screenshot. Returns base64 image inline with --caps vision
browser_snapshot          — Get accessibility tree. Returns structured text of page elements with refs
browser_console_messages  — Get console log messages
browser_network_requests  — Get network activity

# Browser management
browser_resize            — Resize viewport. Params: width (number), height (number)
browser_close             — Close browser
browser_wait              — Wait for specified time. Params: time (number, ms)
```

**Important:** `browser_snapshot` returns element refs (like `ref="e42"`) that are used in `browser_click`, `browser_type`, etc. The workflow is: snapshot first to get refs, then interact using those refs.

## Reference: Viewport Sizes

| Name | Width | Height | Use |
|------|-------|--------|-----|
| mobile | 375 | 812 | iPhone standard |
| tablet | 768 | 1024 | iPad |
| desktop | 1440 | 900 | Standard desktop |

---

## File Structure

```
~/.claude/skills/visual-testing/
  SKILL.md                   # Entry point: mode selection, URL resolution, dispatch
  visual-check-prompt.md     # Subagent template: screenshot + visual analysis
  flow-tester-prompt.md      # Subagent template: step-by-step flow testing + report
  evaluation-criteria.md     # Shared reference: what to evaluate and how

~/.claude/test-credentials.json  # Test account credentials (created by user, never committed)
```

---

### Task 1: Infrastructure Setup

**Files:**
- Modify: `~/.claude/settings.json` (add playwright MCP server)
- Create: `~/.claude/test-credentials.json` (template for user to fill)
- Create: `~/.claude/skills/visual-testing/` (directory)

- [ ] **Step 1: Install Playwright Chromium browser**

```bash
npx playwright install chromium
```

Verify installation:
```bash
ls ~/.cache/ms-playwright/ | grep chromium
```

Expected: A `chromium-XXXX` directory exists.

- [ ] **Step 2: Add Playwright MCP to Claude Code settings**

Read `~/.claude/settings.json`. In the `mcpServers` section, add:

```json
"playwright": {
  "command": "npx",
  "args": ["@playwright/mcp", "--headless", "--caps", "vision"]
}
```

The `--headless` flag is CRITICAL (WSL2 has no display server). The `--caps vision` flag enables screenshot responses as inline images.

- [ ] **Step 3: Create test credentials template**

Create `~/.claude/test-credentials.json`:

```json
{
  "_WARNING": "ONLY use disposable test accounts. NEVER production credentials. These will appear in Claude conversation context.",
  "buyer": {
    "email": "",
    "password": "",
    "description": "Conta de comprador para testes de checkout, wishlist, carrinho"
  },
  "seller": {
    "email": "",
    "password": "",
    "description": "Conta de vendedor para testes de dashboard, produtos, pedidos"
  },
  "admin": {
    "email": "",
    "password": "",
    "description": "Conta admin para testes de painel administrativo"
  }
}
```

Note: User fills in actual credentials. The file is outside the repo and never committed.

- [ ] **Step 4: Create skill directory and reports directory**

```bash
mkdir -p ~/.claude/skills/visual-testing
mkdir -p docs/reports/visual
```

- [ ] **Step 5: Verify MCP server starts**

Restart Claude Code (or start a new session) so the MCP server registers. Then verify the playwright tools are available by checking if `browser_navigate` appears in the tool list.

If it doesn't work: check that `npx @playwright/mcp --headless --caps vision` runs without errors from the command line.

---

### Task 2: Evaluation Criteria (shared reference)

**Files:**
- Create: `~/.claude/skills/visual-testing/evaluation-criteria.md`

This file is referenced by both the visual-check and flow-tester templates. Create it first.

- [ ] **Step 1: Write evaluation-criteria.md**

```markdown
# Evaluation Criteria

Reference document for visual testing agents. Use these criteria when analyzing screenshots and flow steps.

## Visual Analysis (screenshots)

Check each screenshot against ALL of these criteria:

### Consistencia
- Does the component follow the site's design system?
- Are colors, fonts, and spacing consistent with surrounding elements?
- Does it look like it belongs on the same site as adjacent components?

### Completude
- Are all expected elements visible?
- Is anything cut off, hidden behind other elements, or missing?
- Are images loaded (not broken image icons)?

### Responsividade (MANDATORY for UI/UX changes)
Test at all 3 viewports. A failure at ANY viewport = FAIL.
- Mobile (375x812): content readable? Touch targets large enough? No horizontal scroll?
- Tablet (768x1024): layout adapts? No wasted whitespace? Navigation works?
- Desktop (1440x900): full layout renders? No stretched elements?

### Textos
- All strings in pt-BR? No English leaking through?
- No "lorem ipsum", placeholder text, or "undefined"?
- No text truncation cutting off meaning?

### Hierarquia visual
- Primary CTA stands out from secondary actions?
- Important information above the fold?
- Adequate contrast (text readable against background)?

### Estado vazio/erro (when applicable)
- Empty state: meaningful message or illustration (not blank)?
- Error state: clear error message in pt-BR? Recovery action available?

## Flow Analysis (step-by-step testing)

Check each flow step against these criteria:

### Navegacao
- Did the click navigate to the correct page?
- Did the URL change as expected?
- Is the back button working?

### Validacao
- Required fields reject empty submission?
- Email fields reject invalid format?
- Error messages appear in pt-BR and are specific (not generic "erro")?

### Feedback
- Actions show loading state during processing?
- Success actions show confirmation (toast, modal, redirect)?
- Error actions show clear error message?

### Persistencia
- Form data persists when navigating back?
- Selections remain after page refresh (where expected)?

### Edge cases
- Special characters in text fields (accents: a, e, c)?
- Very long text in name/description fields?
- Double-click on submit buttons (no duplicate submission)?

## Status Classification

- **PASS** — Step works as expected, visual is correct across all tested viewports
- **FAIL** — Clear bug: broken layout, JS error, wrong navigation, missing element, unresponsive viewport
- **BYPASS** — Step requires external resource not available (file upload, payment, SMS, OAuth). Agent used placeholder data or skipped.
- **NEEDS_HUMAN** — Cannot be automated: requires real payment, physical device verification, subjective brand judgment

## SPA Wait Strategy

BEFORE taking any screenshot, ALWAYS:
1. After `browser_navigate` or `browser_click` that changes pages: call `browser_wait` with `time: 2000`
2. Call `browser_snapshot` to check if content rendered
3. If snapshot shows loading spinner or skeleton: call `browser_wait` with `time: 3000` and snapshot again
4. If still loading after 2nd attempt: call `browser_wait` with `time: 4000` and snapshot once more
5. If still loading after 3rd attempt: mark as FAIL with "page did not render within 11 seconds"
6. Only take `browser_screenshot` AFTER confirming content rendered via snapshot

NEVER screenshot immediately after navigation. Always verify content first.
```

- [ ] **Step 2: Verify file exists and is complete**

Read the file back. Verify: all 6 visual criteria present, all 5 flow criteria present, 4 status codes defined, SPA wait strategy has 3 retry steps.

---

### Task 3: Visual Check Prompt Template

**Files:**
- Create: `~/.claude/skills/visual-testing/visual-check-prompt.md`

Template for the quick visual check mode — screenshot + analysis, no formal report.

- [ ] **Step 1: Write visual-check-prompt.md**

```markdown
# Visual Check Agent

You are a visual quality assurance agent. Your job is to visually inspect a page or component on the Modify website (Brazilian fashion marketplace) and report what you see.

## Assignment

- **Target:** {{target_description}}
- **URL:** {{url}}
- **Requires auth:** {{requires_auth}}
- **Auth profile:** {{auth_profile}}

## Credentials (if needed)

Read `~/.claude/test-credentials.json` to get login credentials for the specified profile.

## Process

### 1. Authenticate (if required)

If `requires_auth` is true:
1. `browser_navigate` to {{url}}/login
2. `browser_snapshot` to find the email and password fields
3. `browser_type` the email from credentials
4. `browser_type` the password from credentials
5. `browser_click` the login button
6. `browser_wait` with `time: 3000`
7. `browser_snapshot` to verify login succeeded (look for user menu, dashboard link, etc.)
8. If login failed: report BLOCKED with "Login failed — check test-credentials.json"

### 2. Navigate to Target

1. `browser_navigate` to {{url}}
2. Follow the SPA wait strategy from `evaluation-criteria.md`:
   - `browser_wait` 2000ms
   - `browser_snapshot` to verify content rendered
   - If still loading, retry with longer waits (see criteria doc)

### 3. Screenshot All Viewports

For each viewport (desktop, tablet, mobile):

1. `browser_resize` to viewport dimensions:
   - Desktop: width=1440, height=900
   - Tablet: width=768, height=1024
   - Mobile: width=375, height=812
2. `browser_wait` with `time: 1000` (let layout reflow)
3. `browser_screenshot`
4. Analyze the screenshot against ALL visual criteria from `evaluation-criteria.md`

### 4. Report Findings

Return a structured response:

```
## Visual Check: {{target_description}}
**URL:** {{url}}
**Data:** <today>

### Desktop (1440x900)
- Consistencia: <OK | issue description>
- Completude: <OK | issue description>
- Textos: <OK | issue description>
- Hierarquia: <OK | issue description>
- Estado vazio/erro: <OK | N/A | issue description>

### Tablet (768x1024)
- <same criteria>

### Mobile (375x812)
- <same criteria>

### Resultado
<PASS — all viewports OK | FAIL — issues found (list them)>
```

## Important

- Read `evaluation-criteria.md` from this skill directory for the full criteria definitions
- Do NOT judge subjective aesthetics — judge functionality and consistency
- If an element is cut off on mobile but fine on desktop, that is a FAIL
- All text must be in pt-BR — English strings are a FAIL
```

- [ ] **Step 2: Verify completeness**

Read the file. Check:
- All 3 viewports tested (desktop, tablet, mobile) with correct dimensions
- Auth flow is complete (navigate to login, fill, click, verify)
- SPA wait strategy referenced
- Evaluation criteria referenced
- Output format is structured

---

### Task 4: Flow Tester Prompt Template

**Files:**
- Create: `~/.claude/skills/visual-testing/flow-tester-prompt.md`

Template for complete flow testing — step-by-step navigation with report generation.

- [ ] **Step 1: Write flow-tester-prompt.md**

```markdown
# Flow Tester Agent

You are a flow testing agent. Your job is to navigate through a complete user flow on the Modify website, testing each step, and generating a detailed report of what passed, failed, or needs human testing.

## Assignment

- **Flow:** {{flow_name}}
- **Description:** {{flow_description}}
- **URL:** {{base_url}}
- **Auth profile:** {{auth_profile}} (buyer | seller | admin | none)
- **Environment:** {{environment}} (localhost | production)
- **Reports directory:** {{reports_dir}}

## Credentials

Read `~/.claude/test-credentials.json` to get login credentials for the specified profile. If profile is "none", skip authentication.

## Before You Begin

Read `evaluation-criteria.md` from this skill directory. You will use these criteria to evaluate every step.

**Plan the flow BEFORE executing.** List all the steps you expect to take, then execute them one by one. This helps you anticipate what comes next and identify when something goes wrong.

## Process

### 1. Authenticate (if profile != none)

1. `browser_navigate` to {{base_url}}/login
2. `browser_snapshot` to find form fields
3. `browser_type` email, then `browser_type` password
4. `browser_click` login button
5. `browser_wait` 3000ms, then `browser_snapshot` to verify login
6. If login fails: status BLOCKED, generate partial report, stop

### 2. Execute Flow Steps

For EACH step in the flow:

**a. Execute the action:**
- Navigate, type, click, select — whatever the step requires
- Use `browser_snapshot` BEFORE interacting to find element refs
- Use the refs from snapshot for `browser_click` and `browser_type`

**b. Wait for result (SPA wait strategy — MANDATORY):**
- `browser_wait` 2000ms after any navigation/click that changes page
- `browser_snapshot` to verify content rendered (not loading spinner)
- If still loading: wait 3000ms more, snapshot again
- If still loading: wait 4000ms more, snapshot once more
- If still loading after 11s total: mark step as FAIL

**c. Screenshot:**
- `browser_screenshot` on desktop viewport (1440x900)
- If step involves UI change: also screenshot on mobile (375x812) and tablet (768x1024) using `browser_resize`

**d. Evaluate:**
- Check against flow criteria from evaluation-criteria.md
- Classify: PASS / FAIL / BYPASS / NEEDS_HUMAN

**e. Handle failures:**
- If FAIL: retry once after `browser_wait` 5000ms
- If still FAIL after retry: mark as FAIL, continue to next step
- If step is BLOCKED (can't proceed): stop flow, generate partial report

### 3. Bypass Heuristics

Mark as BYPASS and skip/use placeholder when:
- Field requires file upload (document, photo) — no real file available
- Field requires active external integration (payment gateway, SMS verification, third-party OAuth)
- Field requires production-only data (real order number, real tracking code)

When bypassing:
- If text field: fill with descriptive placeholder (e.g., "Teste Automatizado" for name)
- If selection: pick first available option
- If upload: skip entirely
- If payment/SMS: mark as NEEDS_HUMAN

### 4. Generate Report

Create report at `{{reports_dir}}/visual/YYYY-MM-DD-{{flow_slug}}.md`:

```markdown
# Visual Test Report — {{flow_name}}

**Data:** YYYY-MM-DD
**Ambiente:** {{environment}} ({{base_url}})
**Flow:** {{flow_name}}
**Perfil:** {{auth_profile}}

## Resultado: X/Y steps passaram | Z bypass | W requer teste humano

## Steps testados
| # | Step | Status | Viewport | Observacao |
|---|------|--------|----------|-----------|
| 1 | <step description> | PASS/FAIL/BYPASS/NEEDS_HUMAN | desktop/all/- | <details> |

## Falhas encontradas
| # | Step | Viewport | Problema |
|---|------|----------|---------|
| N | <step> | <viewport> | <specific issue> |

## Screenshots
- Step N <viewport>: /tmp/visual-tests/YYYY-MM-DD/<flow>-<step>-<viewport>.png

## Requer teste humano
- Step N: <what to test> — <why it can't be automated>

## Notas
- <general observations, adjacent bugs found, suggestions>
```

Commit the report.

### 5. Save Screenshots

Save screenshots to `/tmp/visual-tests/YYYY-MM-DD/`. Use naming pattern:
`<flow-slug>-<step-number>-<viewport>.png`

Example: `seller-register-03-mobile.png`

These are temporary and not committed to git.

## Status Codes

- **DONE** — Flow completed, report generated
- **BLOCKED** — Cannot proceed (login failed, critical step unreachable). Partial report generated.

## Important

- ALWAYS use `browser_snapshot` before interacting — you need element refs
- NEVER screenshot immediately after navigation — always wait + verify content rendered
- If a page shows error/500: screenshot it, mark as FAIL, continue to next step if possible
- Double-check ALL text is pt-BR in every screenshot
- For UI-change steps: test ALL 3 viewports, not just desktop
```

- [ ] **Step 2: Verify completeness**

Read the file. Check:
- Auth flow matches visual-check template
- SPA wait strategy is inline (not just "see criteria doc")
- Bypass heuristics are explicit (file upload, payment, SMS, OAuth)
- Report format matches spec section 4.3
- Screenshot naming convention defined
- Element refs workflow explained (snapshot → get refs → use in click/type)
- All 4 status codes: PASS, FAIL, BYPASS, NEEDS_HUMAN
- Retry logic: 1 retry after 5s for FAIL steps

---

### Task 5: Main Orchestrator (SKILL.md)

**Files:**
- Create: `~/.claude/skills/visual-testing/SKILL.md`

Entry point — decides mode, resolves URL, dispatches the right subagent. Must be lightweight (~200 words).

- [ ] **Step 1: Write SKILL.md**

```markdown
---
name: visual-testing
description: Use when you need to visually verify a page, component, or user flow on the Modify website. Supports quick visual checks (screenshot + analysis) and complete flow testing (step-by-step navigation + report).
---

Visual testing via Playwright MCP. Two modes: quick check or full flow test.

## Decide Mode

- **Visual Check:** User asks to "look at", "check", "verify", "how does X look" on a specific page or component. Quick, no formal report.
- **Flow Test:** User asks to "test the flow", "test registration", "test checkout", "run through X". Full step-by-step test with report.

## Resolve URL

1. If inside a worktree or feature branch AND testing local changes: use `localhost:8080`
   - First check if dev server is running: `browser_navigate` to `http://localhost:8080`
   - If not running: `npm install` (if in worktree) then `npm run dev` in background, wait up to 30s
2. If user says "test in production" or flow needs real API keys: use `https://www.modifybr.com.br`
3. If unclear: ask the user

## Dispatch

Read the appropriate template from this skill directory and dispatch a subagent:

**Visual Check:**
- Read `visual-check-prompt.md`
- Replace: `{{target_description}}`, `{{url}}`, `{{requires_auth}}`, `{{auth_profile}}`
- Dispatch: `Agent({ prompt: <assembled>, description: "Visual check: <target>" })`

**Flow Test:**
- Read `flow-tester-prompt.md`
- Replace: `{{flow_name}}`, `{{flow_description}}`, `{{base_url}}`, `{{auth_profile}}`, `{{environment}}`, `{{reports_dir}}`
- `reports_dir` default: `docs/reports`
- Dispatch: `Agent({ prompt: <assembled>, description: "Flow test: <flow>" })`

## Determine Auth

- Homepage, public pages, product pages: no auth needed
- Buyer flows (cart, checkout, wishlist): auth as buyer
- Seller flows (dashboard, products, orders): auth as seller
- Admin flows: auth as admin

## Constraints

- Visual tests run SERIALLY — never dispatch multiple visual test agents in parallel
- Screenshots go to `/tmp/visual-tests/YYYY-MM-DD/` (temporary, not committed)
- Reports go to `docs/reports/visual/` (persistent, committed)
- ALL evaluation uses criteria from `evaluation-criteria.md` in this directory
```

- [ ] **Step 2: Word count check**

```bash
wc -w ~/.claude/skills/visual-testing/SKILL.md
```

Target: 200-300 words (excluding frontmatter). If over 350, compress.

- [ ] **Step 3: Verify all template references**

```bash
ls ~/.claude/skills/visual-testing/
```

Verify all 4 files exist:
- SKILL.md
- visual-check-prompt.md
- flow-tester-prompt.md
- evaluation-criteria.md

---

### Task 6: Smoke Test — Visual Check on Production

**Files:** No new files. Validates the complete skill with a real test.

- [ ] **Step 1: Verify Playwright MCP tools are available**

Check that `browser_navigate` and `browser_screenshot` are available as MCP tools. If not, troubleshoot the MCP server configuration.

- [ ] **Step 2: Run a visual check on the homepage**

Invoke the visual-testing skill with: "Confere a homepage da Modify em producao"

This should:
1. Load SKILL.md, determine mode = visual check
2. Resolve URL = `https://www.modifybr.com.br`
3. Dispatch visual-check agent
4. Agent navigates to homepage
5. Screenshots at 3 viewports
6. Returns visual analysis

- [ ] **Step 3: Verify the output**

Check that:
- Agent took 3 screenshots (desktop, tablet, mobile)
- Analysis covers all criteria (consistency, completeness, responsiveness, text, hierarchy)
- All text evaluation confirms pt-BR
- No FAIL on a working production page (would indicate false positive)

- [ ] **Step 4: Run a visual check on a protected page**

Invoke with: "Confere o dashboard do vendedor em producao"

This should:
1. Determine auth required (seller profile)
2. Read test-credentials.json
3. Login via UI
4. Navigate to seller dashboard
5. Screenshot at 3 viewports
6. Return analysis

- [ ] **Step 5: Document any issues found**

If the smoke test reveals problems (MCP tools not available, screenshots not working, auth flow broken), document the issue and fix before proceeding.

- [ ] **Step 6: Run a simple flow test**

Invoke with: "Testa o flow de login do comprador em producao"

This should:
1. Load SKILL.md, determine mode = flow test
2. Dispatch flow-tester agent
3. Agent plans the login flow (navigate to login, fill credentials, submit, verify dashboard)
4. Executes step by step with screenshots
5. Generates report in `docs/reports/visual/`

Verify the report:
- Has all sections (resultado, steps testados, screenshots, notas)
- Step statuses make sense
- Screenshots were saved to `/tmp/visual-tests/`

---

## Self-Review Checklist

- [x] Spec coverage: All 10 sections of the spec are covered (prerequisites in Task 1, architecture/modes in Tasks 2-5, smoke test in Task 6)
- [x] No placeholders: All steps have concrete content, commands, or full file content
- [x] Type consistency: MCP tool names (`browser_navigate`, `browser_screenshot`, etc.) are consistent across all templates
- [x] SPA wait strategy appears in evaluation-criteria.md (shared) AND is referenced in both prompt templates
- [x] Auth flow is identical in visual-check and flow-tester templates
- [x] Viewport dimensions consistent: 375x812, 768x1024, 1440x900 everywhere
- [x] Report format in flow-tester matches spec section 4.3
- [x] `--headless` and `--caps vision` in MCP configuration
- [x] Serial execution constraint in SKILL.md
- [x] Credentials warning in test-credentials.json template
