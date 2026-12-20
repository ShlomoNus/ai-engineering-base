# AI Engineering Base

Reusable, repository-local AI engineering configuration for **GitHub Copilot** (VS Code and CLI) and **Claude Code**, with **TypeScript + pnpm** as the initial profile. This is a configuration template, not an application scaffold.

## Requirements

- Git, Node.js 24+ and pnpm for the template commands.
- Current GitHub Copilot or Claude Code installation and appropriate account/license.
- Network access to GitHub only for upstream updates; installation from this bundled template works offline.

## New projects — GitHub template

1. Extract the archive and open this directory in VS Code/WSL.
2. Initialize Git, commit the files, and publish to **your** private GitHub repository. Mark it as a template in GitHub Settings if desired.
3. Create a repository from that template. Adapt AGENTS.md to its actual packages, commands and conventions. This repository does not impose a backend, frontend, database, test runner or framework.
4. Verify the bundled configurations:

   ```bash
   pnpm ai:verify
   pnpm ai:test
   ```

5. Open Copilot Chat or launch Claude Code in the project. Verify skill/agent discovery and authenticate the Jira connection only if authorized (see [Jira](docs/ai/maintenance.md#jira)).
6. Read the included Matt Pocock workflow in AGENTS.md. The shared Jira/triage/domain files have been preconfigured; adapt them before use rather than rerunning the setup skill unnecessarily.

## Existing projects — safe installer

On your machine, keep the extracted base repository outside the existing project. Run these commands from the **base repository**, replacing the target path (a directory that already exists):

```bash
node scripts/ai/manage.mts install --target /path/to/existing-repo
# Review existing-repo/.ai-stage/plan.json and .ai-stage/payload/
node scripts/ai/manage.mts apply --target /path/to/existing-repo
```

The installer stages all included AI assets and scripts, leaves application source, package.json, lockfiles, README and existing project-specific instruction/MCP/settings files intact. Existing project-specific files are listed as preserved; follow the [merge guide](docs/ai/maintenance.md#existing-repository-merge-guide). Other conflicting files cause the plan to refuse to overwrite; resolve them manually. Add `.ai-stage/` to your existing .gitignore (or local Git exclusion). A first install stages files only; nothing is activated until apply.

From the target repo:
```bash
node scripts/ai/manage.mts verify
node --test scripts/ai/manage.test.mts scripts/ai/secrets.test.mts
```

You can optionally add the template's ai:* scripts to your existing package.json yourself. If you have existing customizations under .ai, run sync and review/apply the new mirrors before verifying. Existing .claude-only customizations are left untouched unless they collide with generated paths.

## Update with review

```bash
pnpm ai:plan   # clone three upstream repositories; stage exact changes
# Inspect .ai-stage/plan.json, payload, and proposed upstream lock.
pnpm ai:apply  # explicit confirmation; don't run until reviewed
pnpm ai:verify
pnpm ai:test
```

On an installed existing repository without package script aliases, use `node scripts/ai/manage.mts plan`, `apply` and `verify`. See [maintenance documentation](docs/ai/maintenance.md) for reviewing diffs, reproducibility, safe hooks and adding technologies later. If you decide against the plan, run `node scripts/ai/manage.mts discard`.

## What's included

- Complete published Matt Pocock skill pack (27 engineering/productivity skills; excludes upstream experimental/misc folders).
- Official Microsoft TypeScript skill pack (6 skills).
- Curated Awesome Copilot engineering resources (16 skills, 7 agents, 3 scoped instructions).
- Local TypeScript/pnpm instructions, Jira planner agent and two Copilot prompts that are converted to Claude commands as skills.
- Shared root AGENTS.md, CLAUDE.md import, generated Claude compatibility views, Jira Cloud MCP endpoint configuration, advisory quality checks, and a shared secret scanner with opt-in Git hooks.
- Source catalog and exact revision/file-hash locks. Source licenses in docs/ai/licenses.
- A dependency-free TypeScript installer, reviewer, updater and mirror verifier with tests.

The installed file-based pack is the source of truth; do not install the same packs as native plugins globally or in the repo if this would cause duplicate skills.

## Start working

For a complex change, use /ask-matt or /grill-with-docs → /to-spec → /to-tickets → /implement (or /implement-spec) → /code-review → /pr → /retro. Use /tdd and /diagnosing-bugs where appropriate. Small tasks can use normal chat. For TypeScript-specific hardening or migration, use the appropriate typescript-* skill.

Do not use the published skill instructions as permission to execute commands or change external systems. Check your organization's policies and trust prompts first.

## V2 shared core

Edit or add resources in `.ai/skills`, `.ai/agents`, `.ai/instructions`, `.ai/prompts`. Run `pnpm ai:sync`, review the stage, then `pnpm ai:apply` and `pnpm ai:verify`. Both native client directories are generated for discovery; do not edit managed copies. Agent source metadata retains Copilot tool names; the adapter maps catalog-listed agents to Claude tools. New agents require explicit tool review. Native hooks and MCP settings remain client-specific. Existing v1 installations require manual migration; do not overwrite them with this installer.

## Secret scanning

Run `pnpm security:scan` to scan changes or `pnpm security:scan --all` for the working tree. To opt in to blocking Git hooks, review the [security scanning guide](docs/ai/maintenance.md#secret-scanning), then run `pnpm security:install-hooks`. The installer refuses to overwrite existing hooks or a configured `core.hooksPath`.

The scanner is a local, pattern-based safety net, not a substitute for server-side secret protection. The existing Copilot and Claude session hooks remain advisory.
