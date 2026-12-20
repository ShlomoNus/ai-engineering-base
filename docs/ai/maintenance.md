# AI configuration maintenance

## Canonical and generated paths

| Purpose | Canonical | Claude |
| --- | --- | --- |
| Shared project guidance | AGENTS.md | CLAUDE.md imports AGENTS.md |
| Skills | .github/skills/ | .claude/skills/ (generated) |
| Specialists | .github/agents/*.agent.md | .claude/agents/*.md (generated) |
| Scoped conventions | .github/instructions/*.instructions.md | .claude/rules/*.md (generated) |
| Explicit prompts | .github/prompts/*.prompt.md | .claude/skills/<prompt>/SKILL.md (generated) |
| Hooks | .github/hooks/*.json | .claude/settings.json (separate adapter) |
| Jira MCP | .vscode/mcp.json | .mcp.json |
| Source selection | .ai/catalog.json | compatibility mapping included |
| Import provenance | .ai/upstreams.lock.json | .ai/claude.lock.json |

Claude generated copies are ordinary version-controlled files (not symlinks); they work with Windows Git as well as WSL. Copilot agent bodies are adapted from the indicated upstream by using stable names, explicit tools, no model pin and a shared-permission reminder. Claude metadata is translated rather than pretending Copilot tool names work in Claude. For the Jira MCP specialist, tool availability is inherited from the project to allow its authorized Jira connection; this isn't an approval grant. Scoped instructions translate applyTo globs to paths. Copilot prompts are exposed as manually invoked Claude skills. Claude copies remove a Copilot-only allowed-tools field rather than granting permissions. The converter handles the simple frontmatter formats used by this catalog, not arbitrary YAML or all client-specific features. Review newly introduced metadata. Copilot versions that also discover .claude/skills may show duplicate entries; verify actual discovery in your harness and do not install another copy as a plugin.

Keep imported upstream files pristine; put project-specific guidance in AGENTS.md or a separate local canonical instruction/skill. If you fork a vendor resource intentionally, first remove its mapping from the catalog and take explicit ownership after reviewing the managed-lock changes; do not simply edit the lock to mask drift. Do not edit generated views independently.

For a new local .github skill, instruction, agent or prompt:
```bash
node scripts/ai/manage.mts sync
# review plan.json and payload
node scripts/ai/manage.mts apply
node scripts/ai/manage.mts verify
```

For custom agent-specific tools, extend the adapter mapping deliberately; generic unmapped Claude agents inherit the client's normal permission set. Do not use shared tools lists as a security boundary.

## Review and provenance

The catalog identifies the three repositories and the relevant Awesome Copilot allowlist. It dynamically reads the **published** Matt Pocock plugin skills and Microsoft TypeScript pack; a newly published skill will be visible in the staged update before apply. Neither in-progress Matt skills nor unrelated framework, database and cloud resources are installed. Overlapping Awesome Copilot testing/refactoring/specification workflows were intentionally omitted in favor of Matt Pocock's methodology. The agent authoring and Markdown instructions are scoped; large framework-specific security or code-review instruction sets are not injected globally.

`plan` clones current upstream HEADs into temporary directories and reads files, never runs their scripts, and stages the selected assets together with derived Claude files. The lock tracks exact Git commits and SHA-256 per upstream file. The updater does not dynamically install plugins or third-party packages. Review all new scripts, permissions, external URLs, changed skill behavior and licensing before applying.

- `.ai-stage/plan.json` lists created/updated/deleted files, with before/after hashes.
- `.ai-stage/payload/` contains the exact proposed bytes.
- Compare changed files with `git diff --no-index -- path/to/file .ai-stage/payload/path/to/file`. New files are entirely in the payload. This command may return 1 for differences.
- `apply` refuses if any target or staged content changed since the plan, and if a local or unmanaged file would be overwritten. It preflights all changes before writing; it is not a filesystem transaction. Commit or back up your working tree first.
- `discard` deletes the pending stage, not repository files.
- `verify` detects missing/edited managed upstream files and Claude mirrors and computes the expected mirrors from the canonical tree.
- For a reproducible refresh of the current locked revisions: `node scripts/ai/manage.mts plan --pinned`. To test with pre-cloned clean matching remotes: `node scripts/ai/manage.mts plan --from-local /path/to/checkouts` (folders matt, awesome, typescript). A no-change plan creates no stage; no apply is necessary.
- Template scripts and local policies are not upgraded by upstream plan; distribute changes to your base repo separately. Use Git history to review those changes.

## Existing repository merge guide

The installer never overwrites existing AGENTS.md, CLAUDE.md, copilot-instructions.md, MCP/settings files or Matt issue/domain/triage configuration with different contents. Review the preserved list at install/apply. Compare the originals in the base checkout and merge the needed shared guidance, including the Agent skills subsection. If you already have CLAUDE.md, ensure it imports AGENTS.md or otherwise loads the shared advice without duplication. Merge only the quality hook and authorized MCP server you actually want; do not overwrite existing permissions or server settings.

If a managed resource conflicts, stop. Move your custom content to a distinct non-colliding name or manually reconcile it with the original. Don't automatically overwrite. Add `.ai-stage/` and local credentials/settings to your existing Git ignore rules. Merge the template .gitattributes rules when you already have that file: the exact imported bytes must survive Windows Git checkout without CRLF conversion.

## Jira

The default configuration assumes **Atlassian Cloud**, using the official v2 MCP URL. This is not a credential and no authentication has taken place. If your company uses on-premises Jira, a restricted network, or disallows remote MCP, do not connect to this endpoint. Remove/replace the Atlassian entries with the approved internal MCP server. Never send proprietary code or sensitive project data to unapproved services.

- In VS Code Copilot, review .vscode/mcp.json, start the Atlassian server and complete authorization using your approved account/site. Alternatively install it via the official MCP gallery and avoid duplicate server registrations.
- In Claude Code, review .mcp.json, accept the project MCP configuration only if permitted, then run /mcp and authenticate. Do not save auth tokens in the repo.
- In Copilot CLI, use your client's supported MCP configuration or /mcp command to connect the same approved remote server; .vscode/mcp.json is the VS Code config, not standalone CLI config.
- The Jira project key, actual issue types, required fields and transitions are project-specific. Record them in docs/agents/issue-tracker.md after verification.
- Default triage mappings are in docs/agents/triage-labels.md. Customize to existing Jira conventions before triaging. Changes to remote tickets always require authorization.

Official setup: https://support.atlassian.com/atlassian-ai-gateway/docs/get-started-with-the-atlassian-remote-mcp-server/

## Hooks and quality

The bundled hooks are original cross-platform Node-based advisory checks, using patterns informed by Awesome Copilot's secrets-scanner hook. Copilot uses sessionEnd, and Claude uses Stop. They check Git whitespace, selected high-confidence secret patterns in staged/unstaged changes and small untracked text files, without logging secret values or invoking external scanners. They do not block sessions or guarantee no secrets exist. They do not auto-format, commit, push, upload, install or modify source code.

Automated app scripts are intentionally **not** enabled by default because this template is not yet a real project. Review the actual scripts and then configure .ai/quality.json, e.g.:

```json
{
  "runProjectScriptsOnHook": true,
  "scripts": ["lint", "typecheck", "format:check", "test"]
}
```

Include only commands that exist, finish quickly, are non-interactive and do not perform unrelated mutations. The hook suppresses raw script output; run a failing command manually to investigate. The manual command `node scripts/ai/quality.mts` returns nonzero on failures; a hook reports findings without blocking. For a strict quality gate, use normal CI and a dedicated secret scanner. Never substitute this advisory check for organization security controls.

The included GitHub workflow verifies generated files and runs unit tests when AI configuration changes. It uses standard checkout/setup-node actions; review your organization's approved action revisions. Its permissions are read-only.

## Technology profiles

Only TypeScript and pnpm are selected. Add future React, Node/Express, PostgreSQL, MongoDB, Elasticsearch, AWS, Docker, advanced testing or other recommendations when a repo actually uses them. Add verified skill names/agent mappings/scoped instructions to the catalog or author project-local files; stage and inspect the resulting changes. Don't set framework-specific guidance globally by default.

## Verify the AI clients

1. Run the template verification and unit tests after cloning or updating.
2. In VS Code Copilot, open Chat: Open Customizations (or Configure Skills for older versions). Verify a few named skills e.g. tdd, ask-matt, typescript-strict, security-review and the specialist agents.
3. Start Claude Code from the project root, inspect /context and /agents, and verify /ask-matt and /typescript-strict are visible. Check hook and MCP configuration; do not invoke external actions just to smoke-test.
4. Try a read-only request for architecture or test advice in each harness. If the project has duplicate global plugins, disable one copy rather than managing multiple versions.
5. The tests validate file generation and installer behavior; they do not prove actual model compliance, live Jira access, hook timing on each client version, or universal compatibility with every upstream skill. Agent tool availability and slash-command behavior depend on client and version. Validate on your installed VS Code and Claude Code before relying on them.

## Source attribution

- Matt Pocock: https://github.com/mattpocock/skills — published engineering/productivity skill list from its plugin manifest. docs/agents/domain.md and triage-labels.md derive from its setup skill.
- Awesome Copilot contributors: https://github.com/github/awesome-copilot — selected skills, instructions and source agent bodies, and secret-pattern inspiration: https://github.com/github/awesome-copilot/tree/main/hooks/secrets-scanner
- Microsoft TypeScript team: https://github.com/microsoft/typescript-skills — official TypeScript plugin skill folders.
- Actual imported commits and file digests: .ai/upstreams.lock.json. License copies: docs/ai/licenses/.
- Client formats: https://docs.github.com/en/copilot/reference/customization-cheat-sheet and https://code.claude.com/docs/en/features-overview
