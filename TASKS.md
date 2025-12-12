# TASKS.md — Work Plan & Command Scripts (Copy/Paste to Codex)

This repo is developed under **PROMPT.md** + **FluxSync_APS_Master_Spec.md**.

---

## 0) First message to Codex (Kickoff)
Copy this into Codex:

```
Read and follow ./FluxSync_APS_Master_Spec.md (v2.1) as the single source of truth.
Also follow ./PROMPT.md rules and ./ACCEPTANCE.md checklist.

Phase 1 (foundation only, NO UI):
1) Create src/lib/types.ts exactly per spec.
2) Create src/lib/mockDataGenerator.ts with deterministic seed support and rules:
   - setup insertion between different productCode
   - rush insertion causing baselineStart vs startHour diffs
   - at least 2 moved tasks + 1 impacted order + 1 aiInsight per run
3) Create src/lib/ai/AIAdapter.ts and src/lib/ai/FakeAIAdapter.ts:
   - answers must be grounded in SimulationResult (metricsDelta, impactedOrders, bottlenecks, moved tasks)
   - return clickable citations with taskIds/resourceIds
Before coding, output:
- file tree you will create in Phase 1
- pseudocode for mockDataGenerator + FakeAIAdapter
Then implement Phase 1 file-by-file.
```

---

## 1) Phase 2 message to Codex (State + Layout Shell)
```
Phase 2:
Implement:
- src/store/useSimulationStore.ts
- src/components/layout/AppShell.tsx
Store must include: mode, scenario, controls, baseline (immutable), simulation, ui, ai messages.
AppShell must implement: Sticky Header + Left Controls + Center Canvas + Right Insights using Tailwind grid.
Use placeholders for visualization components for now.
After completion, list files changed and how to run the app.
```

---

## 2) Phase 3 message to Codex (UI + Wiring + Demo Loop)
```
Phase 3:
Implement components and wire them to Zustand:
- KPI cards
- Gantt (Ghost layer + rush stripes)
- Heatmap (soft scale + bottleneck)
- ImpactList
- AICopilotPanel (4 chips, citations, tradeoffs)
Add:
- Highlight + scroll-into-view from citations/impact list into Gantt
- AI Recommend Plan button: apply suggestedControls -> auto-run -> post AI message with tradeoffs + citations
- Export Report: download Markdown (KPIs + impacted orders + AI summary)
After completion, verify the full ACCEPTANCE.md checklist and report any failed items with fixes.
```

---

## 3) Bugfix-only message template (No refactor)
Use this when something is wrong and you want surgical fixes:

```
Bugfix only. Do NOT refactor unrelated code.

Issue:
<describe the exact failing acceptance item>

Constraints:
- Keep diffs minimal
- Change only what is required to fix the issue
- Return: files changed + why + how to verify
```

---

## 4) Self-check message (Codex checks itself)
```
Do a self-check against ./ACCEPTANCE.md.
List every checklist item as PASS/FAIL with a one-line justification.
For any FAIL items, propose the smallest fix plan (no refactor), then implement fixes.
```
