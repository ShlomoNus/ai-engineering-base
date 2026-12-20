# Issue tracker: Jira

Jira is the source of truth for specs, tickets and triage. The project key, site, issue types, required fields and workflow transitions are deliberately per-repository; ask for them or discover them through the authorized Jira MCP server. Never infer them from a repository name.

- Read the issue and relevant links first. Draft specifications with acceptance criteria and explicit dependencies.
- For to-spec/to-tickets, present a proposed Jira issue structure and native blocks/is blocked by links; create or update only after user approval. Record returned Jira keys and URLs. Do not create GitHub Issues as a fallback.
- For triage, map the canonical labels from triage-labels.md to existing Jira labels or agreed statuses. Ask before changing issues, labels or statuses.
- For implement/implement-spec, use the Jira key as context; verify blockers and acceptance criteria. Leave transitions, comments, assignment and PR actions for explicit authorization.
- If Jira is unavailable, produce a local draft, label it unsynced and wait for confirmation/connection before writing remotely.
- Never store credentials or customer data in shared AI configuration. Configure the authorized MCP connection separately.
