# FluxSync APS Frontend（Demo）

FluxSync APS 是一个**人机协作（Human-in-the-loop）**的排产决策支持系统（DSS）前端 Demo。核心不是“黑盒全自动排产”，而是围绕 **Baseline（基准） vs Simulation（仿真）** 的 **Diff（差异）** 与 **What‑if（假设）**，帮助计划员在几分钟内看清：

- **变化了什么**：哪些任务移动/迁移、哪些订单受影响
- **代价是什么**：KPI 的变化（Delta）、换线损失、稳定性变化
- **证据在哪里**：AI 的解释必须可点选 citations，并联动高亮与滚动定位

本仓库严格以 `./FluxSync_APS_Master_Spec.md` 为单一事实来源（v2.1）。

---

## 技术栈

- Next.js（App Router）
- TypeScript（strict）
- Tailwind CSS
- Zustand（全局状态/仿真闭环）

---

## 快速开始

### 环境要求

- Node.js（建议 20+）
- pnpm（推荐）

### 安装 & 运行

```bash
pnpm install
pnpm dev
```

浏览器打开：`http://localhost:3000`

### 常用脚本

```bash
pnpm lint
pnpm build
pnpm start
```

---

## 核心概念

### Baseline vs Simulation

- **Baseline**：基准排程（不可变/immutable），用于对比
- **Simulation**：按当前 controls 运行一次仿真得到的新排程结果
- UI 会用 **Ghost Layer（幽灵图层）** 展示 baseline 位置，用实色块展示 simulation 位置，从而突出“变化”

### 时间单位（Hour）

系统内部统一以 **hour（小时）** 为时间轴单位，且是相对于“排程起点（day0 00:00）”的偏移。

---

## 功能概览（当前已实现）

- **KPI Cards**：展示 KPI 值 + Delta（相对 baseline）
- **Diff Gantt**：双层差异甘特图（Ghost Layer + Active Layer）
  - moved task 显示虚线灰框（baseline）
  - rush 任务显示斜纹样式
  - locked 任务显示锁标识且不可被仿真移动
- **Heatmap**：资源利用率热力图（柔和色阶 + bottleneck 标记 + hover 数值）
- **Impact List**：受影响订单清单（含 reason 文本），可点击联动高亮+滚动定位到甘特图
- **AI Copilot（Fake Adapter）**：
  - 4 个快捷 chips + 输入框
  - 回答基于 `SimulationResult` 抽证据生成（非随机句子）
  - 回答包含 tradeoffs + 可点击 citations（点击后联动高亮+滚动）
- **AI Recommend Plan**：
  - 应用 `suggestedControls` → 自动 Run → 自动追加 AI 消息（含 tradeoffs + citations）
- **Export Report**：
  - 下载 Markdown 报告（KPIs + impacted orders + AI summary）

> 说明：这是前端 Demo，数据与 AI 均为可复现 mock（便于演示与调试）。

---

## 使用方法（推荐 Demo 流程）

1) 切到 **Sandbox Mode**（页面外框会出现黄色提示边）
2) 在左侧 **Controls** 设置参数（策略/缓冲/锁定/冻结窗）
3) 点击 **Run**
   - 进入加载态（Skeleton）
   - 结束后 KPI 更新并显示 Delta；Gantt/Heatmap/ImpactList 刷新
4) 点右侧 **Impact List** 的某条订单
   - 自动高亮关联任务/资源
   - 自动滚动定位到甘特图对应位置
5) 使用右侧 **AI Copilot**
   - 点 chips 获取解释（含 tradeoffs + citations）
   - 点击 citations 会高亮并滚动定位
6) 点击 **AI Recommend Plan**
   - 自动改 controls → 自动 Run → 自动输出解释消息
7) 点击 **Generate Report**
   - 下载 Markdown 报告（可发给销售/老板做“承诺说明”）

---

## Controls 参数说明

> 所有参数位于左侧面板。

| 参数 | 可选值/范围 | 含义 | 备注 |
|---|---|---|---|
| `Mode` | `production` / `sandbox` | 运行模式 | sandbox 会显示黄色边框提示 |
| `Scenario` | `rush` / `breakdown` / `materialDelay` | 场景选择 | 当前 Demo 主要演示 rush 插单；其余为扩展预留 |
| `Strategy` | `FIFO` / `MIN_SETUP` / `AI_OPT` | 排产策略 | `MIN_SETUP` 倾向减少换线；`AI_OPT` 为启发式（Demo） |
| `Buffer Percent` | `0–20` | 缓冲比例 | 在任务后插入缓冲：更保守但可能拉长 makespan |
| `Lock VIP` | `true/false` | 锁定 VIP 订单 | 客户名包含 “VIP” 的任务会被锁定，不允许移动 |
| `Frozen Zone` | `startHour/endHour` | 冻结窗口（小时） | 在窗口内开始的任务会被锁定，不允许移动 |

### 按钮说明

- **Run**：按当前 controls 运行仿真，生成 `SimulationResult`
- **Reset**：清空 simulation，回到 baseline，并清空 AI 消息与高亮
- **AI Recommend Plan**：让 AI 给出 `suggestedControls` 并自动运行 + 输出解释
- **Generate Report**：导出并下载 Markdown 报告
- **Clear Highlights**：清除当前高亮/定位状态
- **Dispatch Schedule (Mock)**：预留入口（当前为禁用占位）

---

## Mock 仿真规则（Demo 可信度）

Mock 数据与仿真逻辑在 `src/lib/mockDataGenerator.ts`，关键演示点：

- **Setup 插入**：相邻 `productCode` 不同 → 自动插入 `type='setup'` 任务块（换线）
- **Rush 插入**：急单会提前插入最早可用区间，被挤占任务整体后移 → 产生 Diff
- **Ghost 生成**：对比 baseline 与 simulation → 写入 `baselineStart/baselineResourceId`
- **可复现**：支持 seed（当前默认 seed：`demo-v2.1`，见 `src/store/useSimulationStore.ts`）

---

## AI Copilot 说明（Fake Adapter）

AI 相关实现：

- 合同接口：`src/lib/ai/AIAdapter.ts`
- 演示实现：`src/lib/ai/FakeAIAdapter.ts`

原则：

- AI 回答必须**从 SimulationResult 抽证据**（metricsDelta / impactedOrders / bottleneck / moved tasks）
- 每条回答必须包含：
  - **tradeoffs**（明确代价）
  - **citations**（可点击引用，包含 taskIds/resourceIds，用于高亮与滚动定位）

---

## 导出报告（Export Report）

点击 **Generate Report** 会下载 Markdown 文件，包含：

- KPIs（含 Delta）
- impacted orders（含 reason + evidence）
- AI summary（优先取最近一条 assistant 消息；否则使用 simulation 的 `aiInsights`）

---

## 目录结构（关键文件）

- `FluxSync_APS_Master_Spec.md`：唯一规格书（单一事实来源）
- `PROMPT.md`：实现约束（对 Codex/协作开发友好）
- `ACCEPTANCE.md`：验收清单（必须通过）
- `BUGFIX_PROTOCOL.md`：Bugfix-only 规则（最小改动）
- `src/store/useSimulationStore.ts`：Zustand store（mode/scenario/controls/baseline/simulation/ui/ai）
- `src/lib/mockDataGenerator.ts`：可复现 mock 基线 + 仿真逻辑（seeded）
- `src/lib/ai/AIAdapter.ts` / `src/lib/ai/FakeAIAdapter.ts`：LLM Adapter 合同 + 演示实现
- `src/components/layout/AppShell.tsx`：三栏布局与核心按钮入口
- `src/components/canvas/SimulationGanttChart.tsx`：Diff Gantt（Ghost/Rush/Locked）
- `src/components/canvas/HeatmapGrid.tsx`：Heatmap（soft scale + bottleneck）
- `src/components/insights/ImpactList.tsx`：Impact List（联动高亮/滚动）
- `src/components/insights/AICopilotPanel.tsx`：AI Copilot（chips/citations/tradeoffs）

---

## 验收自检（ACCEPTANCE）

建议按 `ACCEPTANCE.md` 手工跑一遍 UI 流程，并执行：

```bash
pnpm lint
pnpm build
pnpm dev
```

---

## 开发协作（Codex/规格/验收）

如果你用 Codex/Cursor 继续迭代：

- 规格以 `./FluxSync_APS_Master_Spec.md` 为准
- 实现约束看 `./PROMPT.md`
- 自检清单看 `./ACCEPTANCE.md`
- 修 bug 按 `./BUGFIX_PROTOCOL.md`（只改必要内容，避免大重构）
