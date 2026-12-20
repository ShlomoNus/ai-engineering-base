# AI Engineering Base: project handoff

## Snapshot and how to use this document

- **Last updated:** 2026-12-20.
- **Git HEAD at audit:** `6c203fc2c394a3d38c0512a01c9c151e9adda9d7`, dated 2026-12-20, subject `first commit`.
- **Worktree:** This document describes the working tree, not just HEAD. The shared secret scanner, its Git adapters and associated changes were uncommitted at the audit; this handoff and its `AGENTS.md` maintenance instruction are also uncommitted. Check `git status --short` and the current revision before relying on this snapshot.
- **Audience and purpose:** A future human or AI assistant can use this file alone to understand the template, continue its improvement, and identify what must be verified against a newer checkout.
- **Authority:** The actual repository, current user request, `AGENTS.md` and applicable scoped instructions override this dated summary. Recheck versions, inventory, working-tree changes and test results after any update.
- **Status vocabulary:** **Implemented** means present in the audited worktree, not necessarily committed or activated. **Partial** means present with explicit gaps. **Proposed** means a recommendation, not an accepted requirement. **Unverified** means the integration or environment was not exercised.
- **Privacy:** Do not add credentials, secret values, sensitive logs, private customer data or authentication details to this document. This file is intended for sharing only after its owner reviews it.

## 1. Purpose, goals and principles

AI Engineering Base is a reusable, repository-local configuration template for AI-assisted software engineering. It is not an application scaffold and does not impose a web framework, database or deployment platform.

Its goals are to provide a vendor-neutral shared AI resource core, discovery by GitHub Copilot and Claude Code, reproducible upstream provenance, safe adoption by existing repositories, and a TypeScript/pnpm engineering baseline. It prefers the Matt Pocock workflow for engineering discovery, domain modeling, specifications, implementation and review; Microsoft TypeScript skills and selected Awesome Copilot resources supplement it.

Key principles:

1. Keep shared resources canonical under `.ai/`; generate client-specific discovery views rather than independently editing them.
2. Keep provider-specific hooks, MCP configuration and client metadata in their native formats. Shared resource files are ordinary files, not symlinks.
3. Preserve existing project customizations. Stage and review installation and updates; do not silently overwrite conflicts.
4. Track upstream Git revisions and per-file hashes; include upstream licenses and review changes before promotion.
5. Keep tools and skills within repository rules and user authorization. Imported text does not grant tool permissions or approval for external changes.
6. Prefer small, behavior-driven changes, strict type boundaries, explicit errors and relevant tests. Do not install dependencies, mutate external systems, push or change permissions without approval.
7. Treat local secret checks and AI instructions as defense in depth, not a security boundary or substitute for server-side controls.

## 2. Technology and environment

| Item | Audited state |
| --- | --- |
| Main implementation language | TypeScript `.mts` files, executed directly as Node ESM; no TypeScript compiler configuration is present. |
| Required runtime | Node.js **24 or later**, as declared in `package.json`. |
| Package manager | pnpm **11.25.0**, declared by `packageManager`; use pnpm, not npm or yarn, for project operations. |
| Package | `ai-engineering-base` version `2.0.0`, private, ESM. |
| Dependencies | The pnpm lockfile has an empty root importer; the core scripts use Node built-ins and Git. Some bundled skills contain Python or shell helpers, which must be reviewed before use. |
| Local validation environment | Linux; Node **24.22.3** from an already installed VS Code server was used for the last full validation. The default shell's Node was **22.23.2**, below the declared requirement. |
| Technology scope | TypeScript and pnpm are the selected baseline. React, Node/Express, PostgreSQL, MongoDB, Elasticsearch, AWS, Docker and advanced testing profiles are examples for possible future adoption, **not installed project profiles**. |

Use the target project's actual Node version, package layout, tsconfig and scripts when applying this base elsewhere. Configure Node 24+ on the `PATH` of every shell or GUI process that runs the template's Git hooks.

## 3. Repository structure and ownership

The tree below shows the complete top-level architecture and the paths of all operational components. Each named canonical skill, agent, instruction and prompt is enumerated in Section 5; their generated counterparts follow the mapping below.

```text
/
├── AGENTS.md                         Shared cross-agent engineering instructions
├── CLAUDE.md                         Imports AGENTS.md and adds Claude guidance
├── README.md                         User-facing overview and workflows
├── package.json, pnpm-lock.yaml      Runtime/package manager and command definitions
├── .gitattributes, .gitignore        Byte/line-ending rules and local exclusions
├── .ai/
│   ├── catalog.json                  Upstream selection and agent tool mappings
│   ├── upstreams.lock.json           Source revisions and imported-file hashes
│   ├── claude.lock.json              Generated Copilot/Claude file hashes
│   ├── quality.json                  Optional project-script checks
│   ├── security.json                 Secret-scan allowlist; uncommitted at audit
│   ├── skills/<skill>/SKILL.md       49 canonical skills plus optional support files
│   ├── agents/*.agent.md             Eight canonical specialist agents
│   ├── instructions/*.instructions.md Five canonical scoped instruction files
│   └── prompts/*.prompt.md           Two canonical explicit prompts
├── .github/
│   ├── copilot-instructions.md       Entry point to shared guidance
│   ├── skills/, agents/, instructions/, prompts/  Generated Copilot views
│   ├── hooks/ai-quality.json         Native Copilot session-end adapter
│   └── workflows/ai-configuration.yml  GitHub Actions validation
├── .claude/
│   ├── skills/, agents/, rules/      Generated Claude compatibility views
│   └── settings.json                 Native Claude Stop adapter
├── .vscode/mcp.json                  VS Code Atlassian MCP configuration
├── .mcp.json                         Claude project Atlassian MCP configuration
├── docs/
│   ├── adr/.gitkeep                  ADR directory; no formal ADRs at audit
│   ├── agents/domain.md              Domain-document discovery conventions
│   ├── agents/issue-tracker.md       Jira policy
│   ├── agents/triage-labels.md       Triage vocabulary mapping
│   └── ai/
│       ├── maintenance.md            Detailed setup, synchronization and security guide
│       ├── CHAT-CONTEXT.md           This handoff
│       └── licenses/                 Three upstream MIT license notices
└── scripts/ai/
    ├── manage.mts, manage.test.mts   Staging, install, update, mirrors and tests
    ├── quality.mts                   Advisory quality and secret-check entry point
    ├── secrets.mts                   Shared secret detection and Git-content scanning
    ├── security-scan.mts             Manual, CI and Git scanner CLI
    ├── install-git-hooks.mts         Opt-in, non-overwriting Git hook installer
    └── secrets.test.mts              Scanner and adapter tests
```

`.ai-stage/` is a temporary ignored review stage created by management commands; `node_modules/`, `.claude/settings.local.json`, local environment files and `.scratch/` are ignored. They are not canonical project assets. The scanner files and `.ai/security.json` are present but untracked at this audit.

Skill support files may include `agents/openai.yaml`, `references/`, `scripts/`, templates and additional Markdown guidance under the same skill directory. These are support assets, not evidence that a native plugin is installed. Important examples are `agent-skill-stack`'s inventory and staging scripts, `diagnosing-bugs/scripts/hitl-loop.template.sh`, `test-gap-audit/scripts/coverage_map.py`, `wizard/template.sh`, security reference directories, and domain-modeling and TDD reference files. Mirroring carries these files to the provider directories.

`.gitattributes` disables text conversion for imported Copilot/Claude assets and licenses to preserve file hashes; `.ai/**` and `scripts/ai/**` use LF. Generated copies must be reviewed and regenerated through the manager, not edited independently.

## 4. Provider integration and resource flow

**Implemented:** The canonical resource tree is `.ai/skills`, `.ai/agents`, `.ai/instructions` and `.ai/prompts`. `scripts/ai/manage.mts` generates `.github/` and `.claude/` discovery views:

```text
.ai canonical resources
  ├─> .github/skills, agents, instructions, prompts
  └─> .claude/skills, agents, rules, prompt-as-skill adapters
```

- **Copilot:** `.github/copilot-instructions.md` points to `AGENTS.md`. `.github/skills`, `.github/agents`, `.github/instructions` and `.github/prompts` provide native resource discovery. `.github/hooks/ai-quality.json` registers an advisory `sessionEnd` command.
- **Claude Code:** `CLAUDE.md` imports `AGENTS.md`. Generated `.claude/skills`, `.claude/agents` and `.claude/rules` provide discovery. `.claude/settings.json` prepares an advisory `Stop` command.
- **Adapters:** Agent tool names are translated according to catalog mappings; agents without a Claude mapping inherit normal client permissions. The converter changes instruction `applyTo` globs to Claude `paths`, removes Copilot-only skill `allowed-tools`, and turns each prompt into a manually invoked Claude skill with model invocation disabled. It handles the repository's simple frontmatter, not arbitrary YAML or all provider features.
- **Intentional duplication:** The same shared resources exist as `.ai` source plus two version-controlled provider mirrors. Claude has two additional generated skills for the two prompts. Copilot versions that also discover `.claude/skills` may display duplicates. This is a discovery compatibility risk, not three independently maintained sources.
- **Unverified:** Actual live Copilot dispatch and Claude Code discovery/Stop behavior were not exercised in this audit. Existing Claude configuration uses Bash-style project-directory expansion, which may need adjustment in a PowerShell-only environment.

## 5. Complete resource inventory

At this snapshot there are **49 canonical skills**: 27 Matt Pocock, 16 Awesome Copilot and six Microsoft TypeScript. Each is at `.ai/skills/<name>/SKILL.md` and has a corresponding generated Copilot and Claude skill. Origins below follow the audited catalog and lock.

### 5.1 Matt Pocock skills: 27

| Skill | Purpose |
| --- | --- |
| `ask-matt` | Route an engineering situation to a suitable skill or flow. |
| `code-review` | Review a change against repository standards and its specification. |
| `codebase-design` | Design deep modules, interfaces and testable seams. |
| `diagnosing-bugs` | Diagnose failures and performance regressions. |
| `domain-modeling` | Develop terminology, glossaries and ADRs. |
| `grill-me` | Interview and stress-test a plan or design. |
| `grill-with-docs` | Explore decisions while updating domain documents. |
| `grilling` | Stress-test an idea through focused questioning. |
| `handoff` | Produce a handoff for another agent. |
| `implement` | Implement work based on a spec or tickets. |
| `implement-spec` | Implement the output of specification and ticket workflows. |
| `improve-codebase-architecture` | Identify module-deepening opportunities. |
| `pr` | Prepare a pull-request body. |
| `prototype` | Build a throwaway logic or UI prototype. |
| `research` | Investigate primary sources and capture findings. |
| `retro` | Retrospect on an engineering session. |
| `setup-matt-pocock-skills` | Set up issue tracker, triage and domain-document conventions. |
| `tdd` | Drive a feature or fix through test-first development. |
| `teach` | Teach a concept or skill within the workspace. |
| `to-questionnaire` | Turn unresolved decisions into a questionnaire. |
| `to-spec` | Synthesize context into an issue-tracker specification. |
| `to-tickets` | Break work into dependency-aware tickets. |
| `triage` | Triage issues or external changes and prepare briefs. |
| `wait-what` | Re-explain an unclear prior response. |
| `wayfinder` | Map multi-session work into decision tickets. |
| `wizard` | Generate an interactive human-operated setup wizard. |
| `writing-for-agents` | Write and maintain agent-consumable guidance. |

Preferred substantial-work flow: `ask-matt` or `grill-with-docs` -> `to-spec` -> `to-tickets` -> `implement`/`implement-spec` -> `code-review` -> `pr` -> `retro`. Small work does not require every step. Jira writes and other external changes still require explicit approval.

### 5.2 Awesome Copilot skills: 16

| Skill | Purpose |
| --- | --- |
| `agent-skill-stack` | Discover, assess and assemble compatible skill sets. |
| `agent-supply-chain` | Inspect agent resource integrity and provenance. |
| `architecture-blueprint-generator` | Generate architecture documentation from a codebase. |
| `code-exemplars-blueprint-generator` | Identify representative code examples and conventions. |
| `create-agentsmd` | Guide creation of repository agent instructions. |
| `documentation-writer` | Apply Diataxis documentation practices. |
| `editorconfig` | Generate project-specific EditorConfig guidance. |
| `folder-structure-blueprint-generator` | Analyze and document directory structures. |
| `git-commit` | Prepare and create reviewed conventional commits when requested. |
| `refactor-method-complexity-reduce` | Reduce a method's cognitive complexity. |
| `secret-scanning` | Guide GitHub secret scanning and push-protection workflows. |
| `security-review` | Review code for security risks and vulnerabilities. |
| `suggest-awesome-github-copilot-agents` | Suggest relevant upstream agents. |
| `suggest-awesome-github-copilot-instructions` | Suggest relevant upstream instructions. |
| `suggest-awesome-github-copilot-skills` | Suggest relevant upstream skills. |
| `test-gap-audit` | Audit gaps and weaknesses in test coverage. |

The `secret-scanning` skill describes GitHub's separate secret-protection tooling; it is not the local shared scanner implementation.

### 5.3 Microsoft TypeScript skills: six

| Skill | Purpose |
| --- | --- |
| `typescript-build-references` | TypeScript project references and build mode. |
| `typescript-project-setup` | Set up a TypeScript project. |
| `typescript-publish-types` | Publish and validate package declarations. |
| `typescript-report-issue` | Prepare a TypeScript issue report. |
| `typescript-strict` | Enable strict TypeScript safely. |
| `typescript-update` | Upgrade TypeScript versions. |

### 5.4 Agents: eight

Canonical paths are `.ai/agents/<name>.agent.md`; generated Copilot files use the same basename and Claude uses `.claude/agents/<name>.md`.

| Agent | Origin | Purpose |
| --- | --- | --- |
| `adr-generator` | Awesome Copilot | Draft architectural decision records. |
| `architecture-reviewer` | Awesome Copilot | Review architecture and scalability. |
| `atlassian-requirements-to-jira` | Awesome Copilot | Transform requirements into Jira epics and stories with approval. |
| `debug` | Awesome Copilot | Diagnose and fix bugs. |
| `jira-planner` | Local | Draft/review Jira specs, tickets and dependencies without default remote writes. |
| `principal-software-engineer` | Awesome Copilot | Provide principal-level engineering guidance. |
| `qa` | Awesome Copilot | Test planning, bug hunting and verification. |
| `security-reviewer` | Awesome Copilot | Security-focused code review. |

Seven upstream agent bodies are adapted using catalog tool mappings. `jira-planner` is local. Tools and model inheritance are provider-specific; they do not authorize actions.

### 5.5 Instructions and prompts

Five canonical scoped instructions live under `.ai/instructions/`:

| File | Applies to |
| --- | --- |
| `agent-skills.instructions.md` | `**/skills/**/SKILL.md` |
| `agents.instructions.md` | `**/*.agent.md` |
| `markdown.instructions.md` | `**/*.md` |
| `pnpm.instructions.md` | package manifests, pnpm lock/workspace files and `.npmrc` |
| `typescript.instructions.md` | TypeScript `.ts`, `.tsx`, `.mts`, `.cts` |

The first three are curated Awesome Copilot resources; pnpm and TypeScript instructions are local. Global guidance is `AGENTS.md`, imported by `CLAUDE.md` and referenced by `.github/copilot-instructions.md`.

Two canonical prompts are `.ai/prompts/jira-ticket.prompt.md` (draft a Jira ticket) and `.ai/prompts/validate-change.prompt.md` (validate a change). Their Copilot versions are in `.github/prompts/`; Claude receives extra manually invoked `.claude/skills/jira-ticket/SKILL.md` and `.claude/skills/validate-change/SKILL.md`.

### 5.6 Hooks, plugins and MCP integrations

| Integration | State and scope |
| --- | --- |
| Copilot hook | `.github/hooks/ai-quality.json`: `sessionEnd`, command `node scripts/ai/quality.mts --hook`, Bash and PowerShell entries, 120-second timeout; advisory. |
| Claude hook | `.claude/settings.json`: `Stop`, invokes the same quality command through project-directory expansion, 120-second timeout; advisory and live behavior unverified. |
| Git hooks | Optional `pre-commit` and `pre-push` installed in Git's default hooks directory by `scripts/ai/install-git-hooks.mts`; not activated in the audited checkout. |
| Native plugins | No tracked native plugin manifest or project plugin installation was found. The updater reads upstream Matt and Microsoft plugin layouts to select vendored skills; that is not a local plugin installation. Global or host-provided plugins were not inventoried. |
| Atlassian MCP | One server named `atlassian`, HTTP endpoint `https://mcp.atlassian.com/v2/mcp`, configured separately in `.vscode/mcp.json` and `.mcp.json`. Neither configuration demonstrates authentication, connectivity, a Jira site or permissions. Copilot CLI may need its own MCP configuration. |

Jira is the designated issue tracker. Project key, actual site, issue types, required fields and transitions are project-specific and unresolved here. `docs/agents/issue-tracker.md` requires approval for remote writes and forbids silently switching to GitHub Issues. `docs/agents/triage-labels.md` defines `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human` and `wontfix`; map these to the actual tracker before use.

## 6. External sources, revisions and licenses

The checked-in `.ai/catalog.json` records selections and initial revisions. `.ai/upstreams.lock.json` records the actual audited source revisions and **136 imported-file hashes**. `.ai/claude.lock.json` records **276 generated-file hashes**, 138 under each provider directory. `ai:verify` checks both locks and recomputes mirrors. Generated files and hashes may change after a reviewed update.

| Source | Pinned Git revision | Selection | License |
| --- | --- | --- | --- |
| [mattpocock/skills](https://github.com/mattpocock/skills) | `6634aff3416b6cd9cc6ac825ab68349096ff35eb` | Published engineering/productivity skills selected from its plugin manifest; 27 at audit. | MIT; `docs/ai/licenses/matt-LICENSE` |
| [github/awesome-copilot](https://github.com/github/awesome-copilot) | `ccf3a00b8ff9e1f885aa0b6d6599d04ec11d226b` | 16 skills, seven adapted agents, three instructions; secret-scanner pattern inspiration. | MIT; `docs/ai/licenses/awesome-LICENSE` |
| [microsoft/typescript-skills](https://github.com/microsoft/typescript-skills) | `35428d815ecb88e60da545d15167c03a9a84d2fd` | Six TypeScript skills discovered from its plugin directory. | MIT; `docs/ai/licenses/typescript-LICENSE` |

The shared scanner adapts suitable patterns from the [Awesome Copilot Secrets Scanner Hook at the pinned revision](https://github.com/github/awesome-copilot/tree/ccf3a00b8ff9e1f885aa0b6d6599d04ec11d226b/hooks/secrets-scanner), with attribution and the included MIT notice. It is maintained locally, not downloaded or executed during scans.

**Supply-chain caveats:** `ai:plan` normally fetches current upstream HEADs for review, then records exact resulting commits and hashes; use `--pinned` to reproduce the current lock. The GitHub workflow uses `actions/checkout@v4` and `actions/setup-node@v4` moving major-version tags, not immutable commit pins. No external source, package registry, client version or runtime plugin inventory was checked for newer releases during this audit.

## 7. Installation, synchronization and maintenance

### New repository from the base

1. Use the base as a template or copy it under your organization's approved process.
2. Adapt `AGENTS.md`, Jira/domain/triage guidance, MCP configuration and this handoff to the actual project.
3. With Node 24+, pnpm and Git available, run `pnpm ai:verify` and `pnpm ai:test`.
4. Review the provider settings and activate only authorized integrations. Git hooks are a separate opt-in.

### Existing repository: stage, review, apply

From the base checkout, using an existing target directory:

```bash
node scripts/ai/manage.mts install --target /path/to/existing-repo
# Review the target's .ai-stage/plan.json and .ai-stage/payload/.
node scripts/ai/manage.mts apply --target /path/to/existing-repo
```

The installer stages files rather than applying immediately, detects conflicts and preserves specified existing instructions, settings, MCP configuration, quality/security policy and domain files. It does not merge them automatically, overwrite the target package manifest or install project dependencies. Reconcile preserved customizations manually. An existing `docs/ai/CHAT-CONTEXT.md` or another unmanaged collision must be reviewed, not overwritten; a copied base handoff must be rewritten to describe the target project.

### Change shared resources or refresh upstreams

1. Edit local canonical `.ai/` resources, not their provider mirrors. Keep imported upstream files pristine unless deliberately taking ownership.
2. Run `pnpm ai:sync` for local mirror changes, or `pnpm ai:plan` to fetch and stage upstream updates. These commands produce `.ai-stage/plan.json` and a payload; `ai:plan` requires network approval and clones upstream repositories without executing their scripts.
3. Review added, changed and deleted paths, permissions, scripts, URLs, licenses, revisions, hashes and staged bytes. `node scripts/ai/manage.mts plan --pinned` reproduces locked source revisions; `--from-local <checkout-parent>` uses clean, matching local source checkouts.
4. Run `pnpm ai:apply` only after review. It rejects changed target or staged content and unmanaged conflicts; it preflights but is not a filesystem transaction. Use `pnpm ai:discard` only to discard the review stage.
5. Run `pnpm ai:verify` and `pnpm ai:test`; verify live client behavior separately where authorized. The source updater does not automatically upgrade local template scripts or policy.

## 8. Complete pnpm command reference

| Command | Purpose |
| --- | --- |
| `pnpm ai:plan` | Fetch selected upstream revisions and stage proposed source/mirror changes for review. |
| `pnpm ai:apply` | Apply a previously reviewed stage after conflict and hash checks. |
| `pnpm ai:verify` | Validate managed hashes, derived mirrors and selected configuration JSON. |
| `pnpm ai:sync` | Stage generated provider mirrors from the current canonical `.ai` resources. |
| `pnpm ai:test` | Run both Node test files for management and secret scanning. |
| `pnpm ai:quality` | Run the manual quality and changes scan; return nonzero on findings/failures. |
| `pnpm ai:install --target <existing-directory>` | Stage an installation into an existing target; the direct `node` form above avoids pnpm argument ambiguity. |
| `pnpm ai:discard` | Discard an existing `.ai-stage/` review stage. |
| `pnpm security:scan` | Scan staged and changed/untracked working-tree content. |
| `pnpm security:scan --all` | Scan tracked and non-ignored untracked working-tree content, suitable for CI. |
| `pnpm security:install-hooks` | Opt in to local Git pre-commit and pre-push protection if no conflicting hooks or hook path exist. |

There are **no** declared project `lint`, `typecheck`, `format:check` or generic `test` scripts at audit. `.ai/quality.json` defaults to no project scripts and disables running them on hooks. Add only appropriate existing, reviewed project scripts when adapting the template; do not invent commands.

## 9. Security architecture

### Single detection implementation

**Implemented in the uncommitted worktree:** `scripts/ai/secrets.mts` is the shared TypeScript scanner. `scripts/ai/quality.mts` calls it for Copilot and Claude advisory checks; `scripts/ai/security-scan.mts` calls it for manual, CI, staged and pre-push modes. The scanner uses Node built-ins and Git, writes no finding log, and emits rule names rather than matched values, excerpts, paths or line numbers.

Its selected rules cover private-key headers, GitHub tokens, AWS access/secret keys, Google API keys, Azure client secrets, Stripe live/restricted keys, npm tokens, Slack tokens/webhooks, SendGrid keys, Twilio keys and JWT-like tokens. It is a pattern detector, not credential validity verification or a comprehensive secret inventory.

### Execution modes and enforcement

- **Changes:** Default manual and advisory scan checks staged blobs and changed/non-ignored untracked working-tree files.
- **All:** `--all` checks tracked and non-ignored untracked working-tree files. CLI exits `0` for no findings, `1` for findings, `2` for scan/configuration errors.
- **Pre-commit:** `--staged` checks added, modified, renamed and type-changed index blobs, not later working-tree edits. Findings and scan failures block the commit when the hook is installed.
- **Pre-push:** `--pre-push` reads Git's ref updates from stdin and checks newly reachable commit trees, including intermediate historical versions. New refs scan all locally reachable history; deletions are skipped. The allowlist from the pushed tip governs that ref's scanned history. Findings and scan failures block the push when installed.
- **AI hooks:** Copilot `sessionEnd` and Claude `Stop` remain advisory; they do not block sessions or replace Git/CI controls.

Activate the Git hooks only after reviewing existing local hooks:

```bash
pnpm security:install-hooks
```

The installer refuses an existing `core.hooksPath` or either existing hook; it does not overwrite or automatically chain them. For an existing hook manager, manually integrate `node scripts/ai/security-scan.mts --staged` and `node scripts/ai/security-scan.mts --pre-push`, propagate nonzero statuses and preserve pre-push stdin for every consumer. If installation fails partway, inspect the hook directory. `--no-verify` can bypass local Git hooks.

### Allowlisting and safety constraints

`.ai/security.json` holds reviewed exceptions keyed by exact repository-relative path, 1-based line, rule, SHA-256 fingerprint and reason. Invalid entries fail scans. Staged scans use the index configuration; working-tree scans use the working-tree configuration. Pushed history uses the pushed tip's configuration, not uncommitted local edits. Existing exceptions are for pinned upstream instructional examples and generated copies. Do not place raw secret values in the policy; low-entropy fingerprints can still be guessable.

Private-key detection matches a header, so an exception for that header can suppress another matching header on the same line. Review exceptions narrowly and rotate actual exposed credentials instead of allowlisting them. See `docs/ai/maintenance.md` for exact behavior.

**Known limits:** Regexes miss unknown, encoded, encrypted, split or obfuscated formats. Ignored untracked files, filenames, commit/tag messages and external Git LFS content are not scanned. Binary content is interpreted as UTF-8 text and is not comprehensively covered. Files and Git command output are capped at 32 MiB; Git commands time out after 120 seconds. Unreadable/oversized files, unsupported path encoding, unresolved index entries, missing remote objects, non-commit refs and submodules can fail closed. Scanning all history for a new ref can be expensive. Server-side secret scanning and push protection remain separate recommended controls.

## 10. Decisions, rationale and completion status

There are **no formal ADRs** under `docs/adr/` at audit; the following are decisions documented in existing instructions, configuration and maintenance guidance, not invented ADRs:

| Decision | Rationale and status |
| --- | --- |
| Vendor-neutral `.ai/` canonical resources with generated provider views | Reduce independent duplication while supporting native client discovery. **Implemented**; clients' live discovery remains unverified. |
| Native hooks and MCP adapters remain provider-specific | Client event/configuration formats differ; share scanner logic instead of pretending formats are identical. **Implemented/prepared**. |
| Local TypeScript + pnpm baseline and no application framework | Reusable starting point without assuming downstream technology. **Implemented**; additional profiles are proposals. |
| Matt workflow preferred, Awesome Copilot curated, TypeScript skills specialized | Limit workflow overlap and preserve specialist capabilities. **Implemented**; some overlap remains. |
| Jira is the designated tracker | Preserve the configured issue workflow and approval boundary. **Configured**; actual Jira connectivity and project mapping unverified. |
| Review-first staged updates with hashes, conflict refusal and included licenses | Make upstream change and existing-project adoption reviewable. **Implemented**; apply is not transactional. |
| Advisory AI hooks, opt-in fail-closed Git adapters, CI-capable shared scan | Avoid blocking AI sessions while offering local gates. **Implemented in worktree**; Git hooks are not automatically installed and can be bypassed. |
| Domain documentation and ADRs created when decisions warrant them | Avoid inventing a domain glossary or formal ADR before a real need. **Documented**; no formal ADR or root glossary exists at audit. |

## 11. Validation and recent changes

### Last recorded validation: 2026-12-20

Using Node **24.22.3** and pnpm **11.25.0** on Linux:

- `pnpm ai:verify`: passed; 136 upstream and 276 generated file hashes verified.
- `pnpm ai:test`: **23 tests passed**, including **12** focused scanner/hook tests.
- `pnpm security:scan --all`: passed, inspecting 448 file versions on the then-current working tree.
- In isolated temporary Git repositories, a clean commit was allowed; a synthetic-secret commit and a local **dry-run** push containing a historical synthetic secret were blocked. No actual repository commit or real push occurred.
- Tests checked that synthetic values were absent from captured scanner/hook stdout and stderr, that scanner errors block Git hooks, and that existing pre-commit/pre-push hooks and a configured `core.hooksPath` were preserved.
- The Copilot configuration and its command were exercised as a process with synthetic session input; this does **not** prove live Copilot event dispatch. Claude Code was not installed or tested.

These are historical results, not a guarantee about later changes. The test suite creates and deletes temporary repositories and fixture commits; its pre-push integration uses a temporary local bare repository and `git push --dry-run`, never a real remote push.

### Recent worktree changes relative to HEAD

At the audit, the worktree contained uncommitted shared scanner, scanner CLI, opt-in hook installer, allowlist, synthetic tests, CI full-scan step, quality-check integration and related README/maintenance updates. `package.json` added `security:scan` and `security:install-hooks` and expanded `ai:test`; the manager preserves an existing target security policy. This document and the new `AGENTS.md` maintenance rule were added afterward. No repository commit or real push occurred during that implementation and validation; later Git status may differ.

## 12. Limitations, overlaps and open questions

**Partial or unverified capabilities:**

1. Native Windows and WSL execution, Git GUI environments, live Copilot hook dispatch, live Claude discovery/hooks and Atlassian MCP authentication/connectivity have not been tested here. A PowerShell-only Claude environment may need a different command format.
2. There is no configured project lint, TypeScript typecheck or formatter, and direct Node type stripping does not typecheck TypeScript. No documentation-specific test is configured.
3. `.github/workflows/ai-configuration.yml` validates on selected AI-related pull-request paths or manual dispatch, not every repository change; its current filters omit some documentation and other root-file changes. CI success in an actual hosted run was not verified.
4. The shared scanner's rule coverage, file and history limits, allowlist risks and bypasses are described in Section 9. It is not equivalent to a dedicated commercial scanner or server-side push protection.
5. Existing-project installation preserves designated settings rather than automatically merging provider hooks, MCP configuration or security exceptions. Existing unmanaged collisions require manual reconciliation.
6. Imported skills can request external actions or include scripts; their presence does not authorize either. Runtime access to tools, client versions, global plugins and actual model compliance were not audited.
7. Source and generated provider copies intentionally duplicate bytes for discovery. Claude prompt adapters add two additional skill names. Some overlapping workflow skills exist, such as `grill-me`/`grilling`, and external/global plugins may add more duplicates; do not remove resources without an explicit decision.
8. Native plugin installation is not configured in this repository. Upstream plugin manifests are inputs to resource selection, not locally installed plugins. Any host-provided plugins are outside this repository audit.
9. The base has no application scaffold, domain glossary, populated ADRs, project-specific Jira mapping or configured framework/database/cloud profiles. Their absence is not proof of a defect.

## 13. Proposed prioritized roadmap and pending decisions

The following are recommendations, **not implemented or approved commitments**:

1. **P0 - Validate security gates in target environments.** Exercise Node 24+, Git for Windows and WSL, clean and blocked commits/pushes, scan errors, existing hook managers and allowlist changes using synthetic fixtures. Confirm server-side protection independently.
2. **P0 - Validate live client integration.** With authorization and installed clients, verify Copilot discovery/session timing and Claude skill/agent/Stop behavior, especially shell and project-path handling. Verify Atlassian connectivity without exposing credentials.
3. **P1 - Harden supply-chain and CI policy.** Decide whether to pin the existing GitHub Actions to reviewed commit SHAs, expand path filters, add cross-platform jobs and validate scanner behavior on representative repository sizes. Review the cost of scanning complete new-ref history.
4. **P1 - Decide a TypeScript quality strategy.** Determine whether a dependency-free typecheck is feasible or an approved TypeScript toolchain and explicit lint/format scripts should be added; do not claim type safety from Node execution alone.
5. **P1 - Improve installation ergonomics.** Evaluate safe, reviewable handling for custom hook managers, existing MCP/settings, target-specific security allowlists and regenerating this handoff in installed projects without overwriting customizations.
6. **P2 - Rationalize discovery and ownership.** Measure real duplicate skill discovery, review overlapping workflows and decide whether client-specific deduplication is needed while retaining the canonical source.
7. **P2 - Add technology profiles only on demand.** Select frameworks, cloud or database guidance when a target project actually uses them. Record resolved architectural decisions and domain terms as needed.
8. **P2 - Maintain this handoff.** After significant changes, refresh the revision, date, inventories, statuses, tests and limitations, and review for sensitive information before uploading it elsewhere.

**Pending owner decisions:** which clients and operating systems are officially supported; whether CI/server-side secret protection is mandatory; accepted scanner false-positive and performance policy; organization-approved Action pins; the Jira site/project/workflow; whether and when to activate hooks; and which additional technology profiles, if any, are required.
