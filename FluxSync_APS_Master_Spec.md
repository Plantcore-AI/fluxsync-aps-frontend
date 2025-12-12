# FluxSync APS: AI 驱动排产决策中心 — 前端全案开发规格书（Master Spec）
**项目名称**：FluxSync APS (Advanced Planning & Scheduling)  
**版本**：v2.1（Demo-Ready + AI Copilot Enhanced）  
**推荐 Repo 名**：`fluxsync-aps-frontend`  
**适用对象**：Senior Frontend Developer / AI Coding Assistant (Cursor/Copilot)

---

## 目录
1. 产品愿景与设计哲学  
2. 核心用户角色与交互路径  
3. 信息架构与页面布局  
4. UI/UX 设计规范（Design System）  
5. 技术架构与数据模型  
6. 核心组件实现参考（Gold Standard）  
7. 组件交互细节与状态流转  
8. AI Copilot（演示版）与 LLM Adapter 合同  
9. Mock 数据生成策略（可演示、可解释、可复现）  
10. Demo 剧本与“可落地方案之一”的展示要点  
11. 性能、工程化、观测与风控策略  
12. 给 AI 助手（Codex/Cursor）的唯一启动指令（强约束版）

---

## 1. 产品愿景与设计哲学（Vision & Philosophy）

**FluxSync APS** 是一个**人机协作（Human-in-the-loop）**的智能决策支持系统（DSS）。  
核心价值不是“全自动黑盒排产”，而是围绕 **Diff（差异）** 与 **What-if（仿真）**，让计划员在极短时间内理解：

- **变化了什么**（哪些任务移动、哪些资源迁移、哪些订单被牺牲）  
- **代价是什么**（KPI 变化、延误清单、换线损失、稳定性）  
- **是否可接受**（锁定约束、策略偏好、运营目标）

### 1.1 三大核心设计支柱
#### 1) 透明性（Transparency / XAI）
- **原则**：AI 不是黑盒；任何关键变更必须可解释、可追溯。
- **实现**：当 AI 建议推迟订单或换资源时，UI 必须呈现自然语言归因，例如：  
  - “因原料 A 缺货（ETA 推迟至 12/18），订单 #1024 推迟 1.5 天”  
  - “为降低 Line 1 换线次数，将款式 X 的工序从 Line 1 移至 Line 2”

#### 2) 对比性（Comparability / Ghost Concept）
- **原则**：排产员关心“变化”，而不是“结果数字本身”。
- **实现**：所有核心视图必须围绕 **Baseline（基准） vs Simulation（仿真）** 展开。
- **视觉**：使用 **Ghost Layer（幽灵图层）** 表示原计划（灰色虚线框），新计划覆盖其上（实色块），一眼看到位移与资源迁移。

#### 3) 响应力（Responsiveness）
- **原则**：复杂计算必须有明确反馈；“等待”也要可理解。
- **实现**：
  - 计算中：骨架屏（Skeleton）/ Loading 状态、进度提示（可选）
  - 计算后：通过 Framer Motion 动画展示任务块移动轨迹（强调“变化路径”）

---

## 2. 核心用户角色与交互路径（User Stories）

### 角色 A：PMC 计划员（交付 / 承诺）
- **痛点**：销售塞急单，问“能不能接？接了会晚几天？”
- **交互路径（CTP：Capable-to-Promise）**：
  1. **输入**：点击「急单模拟」，导入 Excel（或粘贴表格），系统解析出 N 个急单  
  2. **配置**：勾选「锁定 VIP 客户订单」（避免关键订单被挤掉）  
  3. **仿真**：点击 Run  
  4. **决策**：KPI 面板显示延期订单数从 0 → 3；打开「受影响清单」，发现均为低优先级客户  
  5. **行动**：点击「生成承诺报告」导出 PDF/Markdown（前端先 Mock 导出）

### 角色 B：生产主管（落地 / 效率）
- **痛点**：排产方案太碎，导致产线频繁换型（Changeover/Setup），效率低
- **交互路径（Optimization）**：
  1. **监控**：在热力图看到 Line 2 出现大量换线块（灰色块）  
  2. **调整**：策略从 `FIFO` 切换为 `Min-Setup（最小换线优先）`  
  3. **对比**：甘特图刷新，任务聚类，换线时间显著减少  
  4. **确认**：虽个别订单晚半天，但整体产能提升 15%，确认下发

---

## 3. 信息架构（Information Architecture）

应用采用 **“全屏仪表盘 + 粘性侧栏”** 布局，最大化甘特图可视区域。

### 3.1 布局结构（Layout）
- **Top（Sticky Header）**
  - 工厂/车间选择、日期、全局状态  
  - **仿真模式开关**：[正式环境] ↔ [仿真沙箱（黄边框警示）]
- **Left（Controls，20%）**：输入与参数配置（可折叠）
- **Center（Canvas，60%）**：核心可视化区（甘特 / 热力图）
- **Right（Insights，20%）**：解释与影响列表、操作按钮 + AI Copilot

### 3.2 详细组件规划
#### A. 左侧控制区（Controls）
- 场景选择器：`Select`（急单插入 / 机器故障 / 原料延迟）
- 冻结窗口（Frozen Zone）：`DateRangePicker`（高亮不可动日期）
- 策略配置：`RadioGroup`（FIFO / Min-Setup / AI 综合最优）
- 急单池：`MiniTable`（拖拽排序、优先级标注）
- 参数滑块：`Slider`（缓冲产能比例 0–20%）
- **AI 推荐按钮（必须）**：`AI Recommend Plan`（一键推荐 + 自动 Run + 自动解释）

#### B. 中间画布区（Canvas）
- **Hero KPI Cards（顶部悬浮）**
  - 指标：`Makespan`, `OTD`, `Setup Loss`, `Stability`
  - 设计：主数值 + Delta 徽标 + Sparkline（迷你趋势）
- **Tab 1：双层差异甘特图（Diff Gantt）**
  - Ghost Layer：灰色虚线框（baselineStart）
  - Active Layer：实色块（startHour）
  - Rush Indicator：急单使用 **CSS 斜纹** 填充
  - Link Line：选中任务时，连线表示“原位 → 新位”（大数据时可降级）
- **Tab 2：资源热力图（Heatmap）**
  - 使用 HSL 色阶（浅蓝 → 深蓝 → 红）而非简单红绿
  - Hover 显示具体负载数值与主要任务

#### C. 右侧洞察区（Insights）
- 影响列表（Impact List）：延期“牺牲者订单”清单
- AI 解释（XAI）：自然语言解释 + “证据引用”
- 操作栏：`[重置] [保存草稿] [生成报告] [下发排产（Primary）]`
- **AI Copilot（必须）**：对话式解释与建议（见第 8 章）

---

## 4. UI/UX 设计规范（Design System）

**基调**：纯浅色系（Clean Slate），拒绝深色模式，强调数据的清晰层级。

### 4.1 配色（Tailwind）
- 背景：
  - App：`bg-slate-50` 或 `bg-gradient-to-br from-slate-50 via-white to-blue-50`
  - Card：`bg-white shadow-sm border border-slate-200`
- 主色：
  - Action：`bg-blue-600 hover:bg-blue-700`
  - Focus：`ring-blue-500`
- 语义色（严格执行）：
  - Ghost：`border-slate-300 border-dashed bg-slate-50 opacity-60`
  - Active：`bg-blue-500`（正常），`bg-indigo-500`（高负荷）
  - Rush：`bg-amber-500` + CSS 斜纹
  - Setup：`bg-slate-200 text-slate-500`
  - Danger：`text-red-600 bg-red-50` 或 `AlertCircle`

### 4.2 组件形态
- Geometry：卡片 `rounded-xl`，按钮 `rounded-full`
- Typography：
  - 数字：`tabular-nums`
  - 标签：`text-xs font-medium uppercase tracking-wider`
- Motion：任务块移动使用 `layoutId`（Framer Motion）

### 4.3 Demo 可信度细节（强建议）
- 所有“AI 输出”必须**可点选证据**并联动高亮甘特图任务/资源行
- 所有 KPI 必须有 delta（无 delta 会像静态报表）

---

## 5. 技术架构与数据模型（Tech Stack）

### 5.1 技术栈
- Framework：Next.js 14+（App Router）
- Language：TypeScript（Strict）
- State：Zustand（仿真状态流转）
- UI：Shadcn/ui（Radix）
- Styling：Tailwind + `clsx` + `tailwind-merge`
- Icons：`lucide-react`（`strokeWidth={1.5}`）
- Charts：Recharts（KPI），自定义 SVG/Grid（Gantt）
- Utils：`date-fns`

### 5.2 核心数据模型（TypeScript Interfaces）
```ts
// src/lib/types.ts

export type TaskType = 'production' | 'setup' | 'maintenance';
export type TaskStatus = 'normal' | 'late' | 'early';

export interface Task {
  id: string;
  name: string;
  resourceId: string;

  // hours relative to a horizon start (e.g., day 0 00:00)
  startHour: number;
  duration: number;

  type: TaskType;

  isRush?: boolean;
  isLocked?: boolean;
  status: TaskStatus;

  // Diff fields for Ghost Layer
  baselineStart?: number;
  baselineResourceId?: string;

  // Optional: for richer mock explanations
  orderId?: string;
  productCode?: string;
  customerName?: string;
  dueHour?: number;              // for late/OTD calc
}

export interface Resource {
  id: string;
  name: string;
  group: string;
  capacity: number;
  tasks: Task[];
}

export interface ImpactedOrder {
  orderId: string;
  customerName: string;
  delayDays: number;
  reason: string;
  evidence?: {
    taskIds?: string[];
    resourceIds?: string[];
    metricKeys?: string[];
  };
}

export interface SimulationMetrics {
  makespan: number;
  setupTimeLoss: number;
  onTimeRate: number;
  stabilityScore: number;
}

export interface SimulationResult {
  metrics: SimulationMetrics;
  metricsDelta: Partial<Record<keyof SimulationMetrics, number>>;
  resources: Resource[];
  impactedOrders: ImpactedOrder[];
  aiInsights: string[];
}
```

---

## 6. 核心组件实现参考（Gold Standard）

> 本章为示例代码与渲染标准。实际工程建议拆分更细的组件以利于 memo/virtualization。

### 6.1 组件 A：双层差异甘特图（`SimulationGanttChart.tsx`）
**必须实现**：Ghost Layer、Rush Pattern、Sticky Labels、Time Axis、可滚动 Canvas。  
（示例代码略，沿用 v2.0 版本）

### 6.2 组件 B：柔和热力图（`HeatmapGrid.tsx`）
**必须实现**：HSL 逻辑（不刺眼）、瓶颈告警、Hover Tooltip。  
（示例代码略，沿用 v2.0 版本）

---

## 7. 组件交互细节与状态流转（必读）

### 7.1 全局状态（Zustand）建议拆分
- `mode`: `'production' | 'sandbox'`
- `scenario`: `'rush' | 'breakdown' | 'materialDelay'`
- `controls`: 冻结窗、策略、缓冲比例、急单池排序、锁定规则
- `baseline`: 基准排程（immutable）
- `simulation`: 仿真结果（SimulationResult | null）
- `ui`: 选中任务、hover、是否正在计算、错误信息、面板展开状态
- `ai`: chat messages、正在生成、最后一次推荐方案

### 7.2 关键交互行为（必须严格一致）

#### A) 进入仿真模式（Sandbox）
- Header 切换：`mode = production/sandbox`
- sandbox 下：页面外框黄边提示
- sandbox 下：所有“下发排产”按钮二次确认（先 Mock）

#### B) 冻结窗口（Frozen Zone）
- 冻结窗内任务：
  - UI：锁图标
  - 交互：不可拖动、不可被策略迁移（Mock 算法也必须遵守）
  - 数据：`task.isLocked = true`

#### C) 任务选择（Task Selection）
- 单击任务：右侧显示该任务解释与影响
- 若任务移动（baselineStart != startHour）：
  - 显示 Ghost Block
  - 显示连线（可选）
  - Insights 展示“移动原因”与“移动后果”
- **联动要求（必须）**：右侧证据点击 → 甘特高亮 `taskIds` / `resourceIds`

#### D) 策略切换（Strategy）
- 切换策略不自动运行；用户点击 Run 执行一次仿真
- Run 时：
  - `ui.isSimulating = true` → Skeleton
  - 计算完成写入 `simulation`，置 `ui.isSimulating = false`

---

## 8. AI Copilot（演示版）与 LLM Adapter 合同（必须）

本章用于保证“AI 排产”体验在 Demo 阶段可展示，且后续可无痛接入真实大模型。

### 8.1 AI Copilot 面板（必须）
**组件**：`src/components/insights/AICopilotPanel.tsx`

**UI 元素**
- Chat 记录区（bubble）
- 输入框：`Ask AI about this plan...`
- 快捷 chips（至少 4 个）：
  - “为什么这些订单延期？”
  - “如何不影响 VIP 也能插单？”
  - “怎么把换线降到最低？”
  - “哪个资源是瓶颈，为什么？”

**交互规则**
- AI 回复必须“有证据”，并可点选联动高亮：
  - evidence item 点击 → 高亮任务块与资源行（并滚动定位）
- AI 回复必须包含“代价（tradeoff）”：
  - 例如：换线减少 1.2h，但某订单延后 0.5d

### 8.2 LLM Adapter 合同（可替换 fake → real）
**目录**
- `src/lib/ai/AIAdapter.ts`（接口定义）
- `src/lib/ai/FakeAIAdapter.ts`（演示实现）
- 未来替换为 `OpenAIAdapter.ts` / `QwenAdapter.ts` 等（不影响 UI）

**接口**
```ts
// src/lib/ai/AIAdapter.ts
import { SimulationResult } from '@/lib/types';

export type AiIntent =
  | 'explain_delays'
  | 'explain_bottleneck'
  | 'suggest_plan'
  | 'summarize_tradeoffs'
  | 'custom';

export interface AiCitation {
  label: string;                 // e.g., "Order #1024 delayed 1.5d"
  taskIds?: string[];
  resourceIds?: string[];
  metricKeys?: string[];         // e.g., ["setupTimeLoss", "onTimeRate"]
}

export interface AiAnswer {
  id: string;
  intent: AiIntent;
  summary: string;               // one-sentence
  bullets: string[];             // short points
  tradeoffs: string[];           // explicit costs
  citations: AiCitation[];       // clickable -> highlight
  suggestedControls?: Partial<{
    strategy: 'FIFO' | 'MIN_SETUP' | 'AI_OPT';
    bufferPercent: number;
    lockVip: boolean;
  }>;
}

export interface AIAdapter {
  ask: (args: {
    intent: AiIntent;
    question?: string;
    simulation: SimulationResult | null;
    baselineHash: string;        // for traceability
    uiContext?: { selectedTaskId?: string; };
  }) => Promise<AiAnswer>;
}
```

### 8.3 FakeAIAdapter（演示版必须“可解释”）
**原则**：不是随机句子；必须“从结果中抽证据 → 套模板 → 生成可点选引用”。  
**证据来源（最小集合）**
- `metricsDelta`
- `impactedOrders`（及其 evidence.taskIds/resourceIds）
- bottleneck 资源（热力图最高 util 或 setupLoss 最大）
- moved tasks top N（baselineStart vs startHour 差异最大的）

---

## 9. Mock 数据生成策略（Mocking Strategy）

目标：演示必须“像真的”。数据必须体现：
1) 真实换线（setup）  
2) 急单插入导致位移（diff）  
3) 可解释的影响清单（impactedOrders）与解释（aiInsights）

### 9.1 必须实现的三条逻辑
- **逻辑 1：Setup 插入**  
  相邻任务 `productCode` 不同 → 插入 `type='setup'` 任务块  
- **逻辑 2：Rush 插入**  
  急单强制提前排入最早可用区间；被挤占任务整体后移 → 产生 Diff  
- **逻辑 3：Ghost 生成**  
  baseline 深拷贝；仿真后对比 start/resource 变化 → 写入 baselineStart/baselineResourceId

### 9.2 强制要求（为演示服务）
- 支持 `seed`（可复现）
- 每次仿真至少产生：
  - 2 个 moved tasks
  - 1 个 impacted order
  - 1 条 AI insight（带引用）

### 9.3 建议文件与 API
- `src/lib/mockDataGenerator.ts`
  - `generateBaseline(seed): Resource[]`
  - `runSimulation(baseline, controls): SimulationResult`
  - `deriveImpacts(simulation): ImpactedOrder[]`
  - `deriveInsights(simulation): string[]`

---

## 10. Demo 剧本与“可落地方案之一”的展示要点（建议照此演示）

> 目标：让客户在 3–5 分钟内看懂“这是 AI 排产，不是报表”。

### 10.1 Demo 剧本（推荐）
**场景：销售插入急单（CTP）**
1. 切到 Sandbox（黄边框提示）
2. 导入急单（或点击“加载急单示例”）
3. 打开“锁定 VIP”
4. 点击 Run
5. KPI：OTD 下降、延期订单数上升、Setup Loss 上升/下降（至少有 2 项变化）
6. 打开 Impact List：展示 3 个“牺牲者订单”（带 reason）
7. 点击其中一条 → 甘特高亮相关任务 → 显示 Ghost 位移
8. 在 AI Copilot 点 “为什么延期？” → AI 输出含 citations → 点击 citation 进一步高亮
9. 点击 “AI Recommend Plan” → 自动切换策略/缓冲 → 自动 Run → AI 输出 tradeoffs（强调“可控代价”）
10. 点击 “生成报告” 导出（Mock）→ 交付给销售/老板

### 10.2 “可落地方案之一”必须表达清楚的边界
- 这是“决策中心”，不承诺一次性替代现有 ERP/MES
- 初期可用 **规则 + 启发式 + 仿真** 做“可解释的建议”，先跑通闭环
- 大模型接入的价值在：
  - 把复杂差异解释成可读的业务语言
  - 帮用户提出“下一步动作”（建议参数/策略/锁定规则）
  - 自动生成对外报告（承诺/风险/权衡）

### 10.3 可落地扩展点（写进路线更像真产品）
- 支持“审批流”（保存草稿 → 主管确认 → 下发）
- 支持“版本对比”（保存多个仿真方案 A/B/C）
- 支持“审计追踪”（谁在何时改了什么参数，AI 给了什么建议）

---

## 11. 性能、工程化、观测与风控策略（Production-like）

### 11.1 渲染性能（甘特图是核心瓶颈）
- 行虚拟化（Resource rows）：`react-virtual` 或简化版
- 时间轴窗口化：horizon > 24h 时必须窗口渲染
- 布局计算 memo：left/width 缓存，TaskBlock `React.memo`
- hover/tooltip 节流：`requestAnimationFrame` / throttle
- **大数据降级（必须）**：taskCount > 3000
  - 默认隐藏 label，仅 hover 展示
  - 默认关闭 link line，选中才显示
  - KPI sparkline 降采样

### 11.2 可观测性（演示也要“像能上线”）
- 事件埋点（Mock 也要打）：
  - `simulation_run`, `strategy_change`, `ai_ask`, `ai_recommend`, `export_report`
- 错误边界：
  - 仿真失败 → Alert + 保留 baseline
  - AI 生成失败 → 回退到规则解释（fallback）

### 11.3 风控与可信表达（避免“AI 胡说”观感）
- 所有 AI 输出必须显示“依据：指标/订单/资源引用”
- AI 回复必须包含 tradeoffs（不能只有好处）
- 在 Sandbox 明确提示“仅用于仿真，不等于最终下发计划”

---

## 12. 给 AI 助手（Codex/Cursor）的唯一启动指令（强约束版）

> **System Context:**  
> You are the Lead Frontend Architect for "FluxSync APS", a next-gen manufacturing decision dashboard.  
>
> **Task:**  
> Scaffold the application based on the "FluxSync APS Master Spec v2.1".  
>
> **Strict Execution Rules:**  
> 1) **Mock Data First**: Create `src/lib/mockDataGenerator.ts` before any UI. The data must realistically demonstrate "Changeovers" (setup tasks) and "Schedule Shifts" (baselineStart vs startHour). Must support deterministic `seed`.  
> 2) **Visual Style**: Use `bg-slate-50` for the app background. NO Dark Mode. Use `lucide-react` icons with `strokeWidth={1.5}`.  
> 3) **Gantt Logic**: MUST implement **Ghost Layer** (dashed box) and `STRIPED_PATTERN` for rush orders.  
> 4) **Layout**: Implement "Sticky Header + Left Controls + Center Canvas + Right Insights" using Tailwind Grid.  
> 5) **State**: Use Zustand to manage baseline + simulation + UI state; keep baseline immutable.  
> 6) **AI Copilot Required**: Implement `AICopilotPanel` powered by an adapter interface `AIAdapter`. Provide `FakeAIAdapter` that generates answers grounded in `SimulationResult` (metricsDelta, impactedOrders, bottlenecks, moved tasks). Clicking citations must highlight tasks/resources in the Gantt and scroll into view.  
> 7) **AI Recommend Action**: Add an “AI Recommend Plan” button that returns `suggestedControls`, triggers Run automatically, and posts a chat answer explaining action + tradeoffs with citations.  
> 8) **Export**: Implement a mock “Generate Report” export (Markdown string download) containing KPI + impacted orders + AI summary.  
>
> **Directory Structure to Create:**  
> - `src/components/layout/AppShell.tsx`  
> - `src/components/dashboard/KPICards.tsx`  
> - `src/components/visualization/GanttChart.tsx`  
> - `src/components/visualization/Heatmap.tsx`  
> - `src/components/insights/ImpactList.tsx`  
> - `src/components/insights/AICopilotPanel.tsx`  
> - `src/lib/types.ts`  
> - `src/lib/mockDataGenerator.ts`  
> - `src/lib/ai/AIAdapter.ts`  
> - `src/lib/ai/FakeAIAdapter.ts`  
> - `src/store/useSimulationStore.ts`  
> - `src/app/page.tsx`  
>
> **Begin by defining the TypeScript interfaces and the mock data generator. Then implement the AIAdapter + FakeAIAdapter, then the layout shell, and finally the Gantt + KPI + Insights.**  

