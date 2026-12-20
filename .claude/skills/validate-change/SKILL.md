---
name: validate-change
description: "Verify the current change against its requirements and repository checks"
disable-model-invocation: true
---

Review the current diff and acceptance criteria. List the changed behavior and risks. Choose the appropriate existing pnpm typecheck, test, lint and formatting checks; execute them when safe. Run the repository's AI quality script if available. Report actual results, skipped checks and unresolved findings. Do not commit, push or mutate Jira.
