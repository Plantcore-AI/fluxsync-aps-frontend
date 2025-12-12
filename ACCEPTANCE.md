# ACCEPTANCE.md — Demo Acceptance Checklist (Must Pass)

## A. Build & Run
- [ ] `pnpm install` (or npm/yarn) completes without errors
- [ ] `pnpm dev` starts successfully
- [ ] No TypeScript errors in terminal

## B. Layout (Spec IA)
- [ ] Sticky Header exists
- [ ] 3-column layout exists: Left Controls / Center Canvas / Right Insights
- [ ] Sandbox mode toggle visible; sandbox shows yellow warning border (or equivalent)

## C. Simulation Loop
- [ ] Clicking **Run** shows a loading/skeleton state
- [ ] After run completes, KPI values update and show delta (at least 2 metrics change)
- [ ] Reset restores baseline and clears simulation

## D. Gantt (Diff Mode)
- [ ] Ghost Layer: dashed baseline block shown when task moved
- [ ] Active Layer: task block rendered at new position
- [ ] Rush orders use striped pattern
- [ ] Locked tasks show lock icon and cannot be moved by simulation rules

## E. Heatmap
- [ ] Heatmap renders utilization per resource/time bucket
- [ ] Bottleneck state visibly indicated
- [ ] Hover shows numeric value (tooltip or popover)

## F. Impact List → Gantt Linkage
- [ ] Impacted orders list renders with reason text
- [ ] Clicking an impacted order highlights related tasks/resources in Gantt
- [ ] Click also scrolls the Gantt to the highlighted item

## G. AI Copilot
- [ ] Copilot panel exists with input + 4 chips
- [ ] Clicking a chip produces an answer grounded in SimulationResult
- [ ] Answer contains tradeoffs (explicit costs)
- [ ] Answer contains clickable citations
- [ ] Clicking a citation highlights tasks/resources and scrolls into view

## H. AI Recommend Plan
- [ ] Button exists: “AI Recommend Plan” (or equivalent)
- [ ] Clicking it changes controls, auto-runs simulation, posts AI message with citations + tradeoffs

## I. Export Report
- [ ] “Generate Report” exports/downloads a Markdown file
- [ ] Report includes KPIs + impacted orders + AI summary
