---
description: pnpm dependency and workspace conventions
applyTo: "**/package.json,**/pnpm-lock.yaml,**/pnpm-workspace.yaml,**/.npmrc"
---
# pnpm

Use pnpm, not npm or yarn, for dependency and script operations in pnpm projects. Respect the project's declared packageManager version and lockfile. Prefer pnpm run and pnpm exec for installed tools. In workspaces target the relevant package using filters. Do not change versions, package manager, lockfiles, registry settings or install dependencies without a task-specific reason. Do not use blanket force or disable frozen lockfiles to hide errors.
