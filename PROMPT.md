# PROMPT.md — FluxSync APS (Codex Execution Contract)

You are implementing this repo strictly based on **./FluxSync_APS_Master_Spec.md** (Master Spec v2.1).
Treat the spec as the **single source of truth**.

## Language Preference (Developer Communication)

- All explanations, plans, self-checks, acceptance results, and discussions with the developer must be in **Simplified Chinese**.
- Code (file names, identifiers, types, comments) must remain in **English** unless explicitly required by the spec.
- If unsure, prefer Chinese for communication and English for code.

## Non‑negotiable rules
1) **No invention**: Do not add features that are not explicitly in the spec.  
2) **No big refactors**: After the first working end-to-end demo, avoid broad rewrites. Prefer **small, surgical fixes**.  
   - Only refactor widely if there is a severe issue (security, correctness, cannot run, architecture dead-end).  
   - If a refactor is required, explain the reason and keep the diff minimal.
3) **Implementation order (must follow)**
   A. `src/lib/types.ts`  
   B. `src/lib/mockDataGenerator.ts` (seeded, deterministic)  
   C. `src/lib/ai/AIAdapter.ts` + `src/lib/ai/FakeAIAdapter.ts` (grounded answers with citations)  
   D. `src/store/useSimulationStore.ts`  
   E. `src/components/layout/AppShell.tsx`  
   F. `KPI + Gantt + Insights + Heatmap` (wired)  
   G. **Highlight + scroll-into-view** from citations/impact list  
   H. **Export Report** (Markdown download)
4) **AI Copilot requirements (must)**
   - Has **4 chips** (as in spec)
   - Every AI answer includes **tradeoffs** and **clickable citations**
   - Clicking a citation highlights tasks/resources **and scrolls them into view** in the Gantt
5) **AI Recommend Plan (must)**
   - Returns `suggestedControls`
   - Applies controls → **auto-run simulation**
   - Posts an AI message with **tradeoffs + citations**
6) **Determinism (must)**
   - Mock data generator accepts a `seed` and produces stable outputs for the same seed.
7) **Ambiguity rule**
   - If the spec is ambiguous, make the smallest reasonable assumption and add a short `// NOTE:` comment.

## Output format after each batch of work
After each phase or bugfix, respond with:
- What you changed (bullet list)
- Files changed (list)
- How to test (exact steps)
- Any known limitations / TODOs (keep short)

## Final deliverable
- App runs with `pnpm dev` (or `npm run dev`) with **zero TypeScript errors**
- Meets **ACCEPTANCE.md** checklist
