# BUGFIX_PROTOCOL.md — How We Fix Problems (Surgical Mode)

Use this file to keep Codex from doing big rewrites.

## Rules
- Fix only the reported issue(s).
- Do not rename files, move directories, or re-architect.
- Do not change formatting across the codebase.
- If a refactor seems necessary, STOP and explain why, then propose the minimal refactor.

## Required output for every bugfix
1) Root cause (1–3 lines)
2) Patch summary (bullet list)
3) Files changed
4) Steps to verify (exact UI clicks / commands)

## Preferred patterns
- Add small helper functions instead of changing many call sites
- Keep types stable; avoid cascading changes
- If adding state: keep it in Zustand store; avoid new global singletons
