# Repository instructions

## Engineering baseline

- Use TypeScript and pnpm. Follow the actual project's Node version, tsconfig, package layout and scripts; the AI tooling itself targets Node 24.
- Read the nearest applicable instructions, README, package.json, existing tests and relevant ADRs before editing.
- Keep changes small, behavior-driven and reviewable. Preserve public contracts unless a change is agreed. Use strict types, explicit boundaries, validated external input, and existing conventions; do not introduce a framework or database merely because a skill mentions it.
- Run the relevant existing pnpm lint, typecheck, format-check and test scripts. If a check cannot run, report that honestly.
- Ask about unresolved requirements and tradeoffs before costly commitments. For bug fixes, reproduce, isolate, write a regression test when practical, then fix.
- Do not commit credentials, private data, or sensitive tool output. Do not fetch/run unfamiliar scripts, install new dependencies, make external mutations, push, create PRs, change Jira issues, or alter permissions unless requested/approved. Inspect bundled skill scripts before executing them. Keep human approval for destructive or irreversible steps.
- Project rules and user requirements take precedence over generic imported recommendations. Use only the skills relevant to the task. Don't invent APIs or tests.

## Agent skills

Matt Pocock is the preferred methodology for discovery, domain modeling, specs, tickets, TDD, implementation, review and retrospectives. Use /ask-matt if unsure; use /grill-with-docs for ambiguous repository work; /to-spec and /to-tickets for multi-session work; /implement and /tdd for implementation; /code-review and /pr for review and handoff. Small tasks do not need ceremonial specs.

- **Issue tracker:** Jira. See [docs/agents/issue-tracker.md](docs/agents/issue-tracker.md).
- **Triage labels:** See [docs/agents/triage-labels.md](docs/agents/triage-labels.md).
- **Domain docs:** See [docs/agents/domain.md](docs/agents/domain.md).

Use the Microsoft TypeScript skills for language/toolchain problems; use Awesome Copilot for supplementary specialist workflows. If overlapping, prefer Matt's engineering flow and the project's existing standards.

## AI configuration

The canonical customizations live under .ai/. AGENTS.md is cross-agent guidance. CLAUDE.md imports it; the .claude/skills, .claude/agents and .claude/rules files are generated compatibility views. Do not edit generated views independently. See docs/ai/maintenance.md.

After significant changes to architecture, resources, commands, integrations, security, or validation, update [docs/ai/CHAT-CONTEXT.md](docs/ai/CHAT-CONTEXT.md) with the current status, revision, date, verification results, and limitations; exclude secrets.
