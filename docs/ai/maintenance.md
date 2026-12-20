# AI configuration maintenance

## Canonical and generated paths

| Purpose | Canonical | Claude |
| --- | --- | --- |
| Shared project guidance | AGENTS.md | CLAUDE.md imports AGENTS.md |
| Skills | .ai/skills/ | .github/skills/ and .claude/skills/ (generated) |
| Specialists | .ai/agents/*.agent.md | .github/agents/ and .claude/agents/ (generated) |
| Scoped conventions | .ai/instructions/*.instructions.md | .github/instructions/ and .claude/rules/ (generated) |
| Explicit prompts | .ai/prompts/*.prompt.md | .github/prompts/ and .claude/skills/<prompt>/SKILL.md (generated) |
| Hooks | scripts/ai/ | .github/hooks/*.json and .claude/settings.json (separate adapters) |
| Jira MCP | .vscode/mcp.json | .mcp.json |
| Source selection | .ai/catalog.json | compatibility mapping included |
| Import provenance | .ai/upstreams.lock.json | .ai/claude.lock.json |

Claude generated copies are ordinary version-controlled files (not symlinks); they work with Windows Git as well as WSL. Copilot agent bodies are adapted from the indicated upstream by using stable names, explicit tools, no model pin and a shared-permission reminder. Claude metadata is translated rather than pretending Copilot tool names work in Claude. For the Jira MCP specialist, tool availability is inherited from the project to allow its authorized Jira connection; this isn't an approval grant. Scoped instructions translate applyTo globs to paths. Copilot prompts are exposed as manually invoked Claude skills. Claude copies remove a Copilot-only allowed-tools field rather than granting permissions. The converter handles the simple frontmatter formats used by this catalog, not arbitrary YAML or all client-specific features. Review newly introduced metadata. Copilot versions that also discover .claude/skills may show duplicate entries; verify actual discovery in your harness and do not install another copy as a plugin.

Keep imported upstream files pristine; put project-specific guidance in AGENTS.md or a separate local canonical instruction/skill. If you fork a vendor resource intentionally, first remove its mapping from the catalog and take explicit ownership after reviewing the managed-lock changes; do not simply edit the lock to mask drift. Do not edit generated views independently.

For a new local .ai skill, instruction, agent or prompt:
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

The installer never overwrites existing AGENTS.md, CLAUDE.md, copilot-instructions.md, MCP/settings files, secret allowlist or Matt issue/domain/triage configuration with different contents. Review the preserved list at install/apply. Compare the originals in the base checkout and merge the needed shared guidance, including the Agent skills subsection. If you already have CLAUDE.md, ensure it imports AGENTS.md or otherwise loads the shared advice without duplication. Merge only the quality hook and authorized MCP server you actually want; do not overwrite existing permissions or server settings.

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

The bundled Node-based quality hooks check Git whitespace and invoke the shared secret scanner. Copilot uses `sessionEnd`, and the prepared Claude Code configuration uses `Stop`. Both are advisory: findings or scan errors do not block sessions. Neither hook auto-formats, commits, pushes, uploads or installs anything.

Automated app scripts are intentionally **not** enabled by default because this template is not yet a real project. Review the actual scripts and then configure .ai/quality.json, e.g.:

```json
{
  "runProjectScriptsOnHook": true,
  "scripts": ["lint", "typecheck", "format:check", "test"]
}
```

Include only commands that exist, finish quickly, are non-interactive and do not perform unrelated mutations. The hook suppresses raw script output; run a failing command manually to investigate. The manual command `node scripts/ai/quality.mts` returns nonzero on failures; a hook reports findings without blocking. For a strict quality gate, use normal CI and a dedicated secret scanner. Never substitute this advisory check for organization security controls.

The included GitHub workflow verifies generated files, runs unit tests, and scans the working tree when AI configuration changes. It uses standard checkout/setup-node actions; review your organization's approved action revisions. Its permissions are read-only.

## Secret scanning

The scanner in `scripts/ai/secrets.mts` is the single detection implementation for manual scans, the quality hooks and Git hooks. It adapts selected patterns from [Awesome Copilot's Secrets Scanner](https://github.com/github/awesome-copilot/tree/ccf3a00b8ff9e1f885aa0b6d6599d04ec11d226b/hooks/secrets-scanner), pinned at commit `ccf3a00b8ff9e1f885aa0b6d6599d04ec11d226b`; its MIT notice is in [awesome-LICENSE](licenses/awesome-LICENSE). It also retains the original quality check's patterns. Unlike the upstream script, it does not emit or save matched values or excerpts. Output contains rule names only, not paths or line numbers. Inspect suspected files privately.

### Manual and CI scans

With Node 24+, pnpm and Git installed:

```bash
pnpm security:scan
pnpm security:scan --all
```

The default scans staged file versions plus changed and non-ignored untracked working-tree files. `--all` scans tracked and non-ignored untracked working-tree files, including unchanged files; it is suitable for a checked-out CI workspace. Both read local files only. Exit codes are `0` for no findings, `1` for findings, and `2` for scan/configuration errors. CI should treat both nonzero codes as failure. For example:

```bash
node scripts/ai/security-scan.mts --all
```

An existing-project installation leaves its `package.json` untouched. Use the Node command above, or add the template's `security:scan` and `security:install-hooks` scripts after review.

### Opt in to Git protection

From the repository root:

```bash
pnpm security:install-hooks
```

Or, without package aliases: `node scripts/ai/install-git-hooks.mts`. The installer creates only `pre-commit` and `pre-push` in the default Git hooks directory. It does not change `core.hooksPath` and refuses to proceed if that setting or either hook already exists. If installation fails partway, inspect the hook directory before retrying. No Git hook is activated by the base AI installer itself.

When hooks already exist, keep them and integrate the commands into your existing hook manager or scripts after review:

```sh
# In pre-commit, propagate any nonzero result:
node scripts/ai/security-scan.mts --staged || exit $?

# In pre-push, preserve Git's stdin and propagate any nonzero result:
node scripts/ai/security-scan.mts --pre-push || exit $?
```

If another pre-push hook also consumes stdin, capture it once securely and supply identical input to both checks; do not log it. Do not use `exec` unless this is the last required check.

Pre-commit inspects added, modified, renamed and type-changed **index** blobs, not unstaged edits. Pre-push reads Git's ref updates and inspects every tree in the newly reachable commit range, including intermediate commits whose contents were later removed. New remote refs scan all locally reachable history; deletions do not scan. This can be slow and can expose old findings. A missing remote object, non-commit ref, submodule or other scan error blocks the operation. For each pushed ref, the allowlist from its pushed tip applies to that ref's scanned history. Uncommitted allowlist edits cannot bypass a push.

### Controlled false-positive exceptions

`.ai/security.json` has an `allowlist` array. Every exception requires the exact repository-relative `/`-separated `path`, 1-based `line`, scanner `rule`, lowercase SHA-256 of the exact matched value, and a nonempty `reason`. For AWS secret-key and Azure client-secret assignments, hash only the captured credential value; for other rules hash the entire match. Compute the hash locally from the exact UTF-8 bytes without a trailing newline; do not put real credentials in shell history, logs or the allowlist. Hashes of low-entropy values can themselves disclose information through guessing. Review exceptions as security-sensitive policy changes.

```json
{
  "allowlist": [
    {
      "path": "docs/example.txt",
      "line": 1,
      "rule": "GitHub token",
      "sha256": "0000000000000000000000000000000000000000000000000000000000000000",
      "reason": "Reviewed synthetic example; replace this illustrative digest."
    }
  ]
}
```

The committed entries cover reviewed examples in the pinned upstream security-review skill and its generated mirrors. A private-key rule matches the header, not the entire key; an exception for that header could also suppress a real key beginning on the same line. Keep exceptions narrow, re-review them on upstream updates, and avoid using them for real secrets. The index's configuration controls staged scans; working-tree scans use the working-tree configuration. Invalid entries fail the scan rather than being ignored.

If the existing-project installer preserves an existing `.ai/security.json`, review and manually merge any still-applicable template exceptions. The installer does not replace the target's policy.

### Limitations and maintenance

- Detection is pattern-based: unknown formats, encoded, encrypted, split or otherwise obfuscated secrets may be missed, and valid-looking examples can trigger findings. No validity check or exhaustive history audit is performed.
- Each file/blob and Git command output is limited to 32 MiB, and Git commands time out after 120 seconds. Unreadable files, unsupported non-UTF-8 Git paths, unresolved index entries and submodules fail the scan rather than silently passing. Binary content is searched as UTF-8 text, so arbitrary binary encodings are not reliably covered.
- Ignored untracked files are not included. Filenames, commit messages, tag messages and external LFS objects are not scanned; only LFS pointer files are. New-ref history scanning can be expensive; remote objects absent locally cause a blocking error.
- Client hooks and local Git hooks are bypassable, including with `--no-verify`. Use server-side secret scanning and push protection as independent controls. Rotate exposed credentials; an allowlist is not remediation.
- Node 24+, Git and a POSIX-compatible Git hook shell are required. Windows Git normally supplies its own shell; WSL uses its Linux Node and Git installations. Install dependencies in the environment running Git. Native Windows and individual Copilot/Claude client versions must be verified in their actual environments.
- The `sessionEnd` and `Stop` adapters are client-specific and remain advisory. The tests exercise the Copilot configuration and its command without proving live Copilot dispatch. Claude Code is not required for installation or tests, and live Claude behavior is unverified. The existing Claude command uses Bash-style `$CLAUDE_PROJECT_DIR` expansion; a PowerShell-only hook environment may require a client-specific adjustment.
- Upstream assets and mirrors are maintained through `ai:plan`/`ai:sync`; the scanner is an intentionally adapted local implementation, not an automatically overwritten upstream script. Re-review upstream patterns, licensing, allowlist line numbers and synthetic tests when updating the pinned source.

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
