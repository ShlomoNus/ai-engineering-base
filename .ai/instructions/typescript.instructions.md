---
description: TypeScript conventions for all TypeScript projects
applyTo: "**/*.ts,**/*.tsx,**/*.mts,**/*.cts"
---
# TypeScript

- Follow the project's configured target, module resolution and strict compiler settings.
- Prefer inference for local values, clear types for shared boundaries, unknown over any for untrusted data, and narrowing/validation before access.
- Model domain invariants with discriminated unions and small cohesive interfaces when they clarify behavior. Avoid speculative abstractions and unsafe casts.
- Keep types close to usage; extract shared types when they represent a real contract.
- Respect ESM/CJS and import conventions already established; do not migrate them without a requirement.
- Write behavior-focused tests using the repository's existing framework; run the applicable pnpm typecheck and test scripts.
