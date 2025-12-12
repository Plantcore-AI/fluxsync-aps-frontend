import { create } from 'zustand';

import type { AiAnswer, AiIntent } from '@/lib/ai/AIAdapter';
import { FakeAIAdapter } from '@/lib/ai/FakeAIAdapter';
import type { Resource, SimulationResult } from '@/lib/types';
import {
  computeBaselineHash,
  generateBaseline,
  runSimulation,
  type FrozenWindow,
  type SimulationControls,
} from '@/lib/mockDataGenerator';

export type AppMode = 'production' | 'sandbox';
export type Scenario = 'rush' | 'breakdown' | 'materialDelay';

export interface UiState {
  isSimulating: boolean;
  error: string | null;
  selectedTaskId: string | null;
  highlightedTaskIds: string[];
  highlightedResourceIds: string[];
  scrollTo:
    | null
    | {
        kind: 'task' | 'resource';
        id: string;
        nonce: number;
      };
}

export interface AiChatMessage {
  id: string;
  role: 'user' | 'assistant';
  createdAt: number;
  intent: AiIntent;
  text?: string;
  answer?: AiAnswer;
}

export interface SimulationStoreState {
  mode: AppMode;
  scenario: Scenario;
  controls: SimulationControls;
  baseline: Resource[];
  baselineHash: string;
  simulation: SimulationResult | null;
  ui: UiState;
  ai: {
    isGenerating: boolean;
    messages: AiChatMessage[];
  };

  setMode: (mode: AppMode) => void;
  setScenario: (scenario: Scenario) => void;
  setControls: (patch: Partial<SimulationControls>) => void;
  setFrozenWindow: (window: FrozenWindow | undefined) => void;

  run: () => Promise<void>;
  reset: () => void;
  selectTask: (taskId: string | null) => void;
  focusEvidence: (args: { taskIds?: string[]; resourceIds?: string[] }) => void;
  clearFocus: () => void;

  askAi: (args: { intent: AiIntent; question?: string }) => Promise<void>;
  recommendPlan: () => Promise<void>;
  clearAi: () => void;
  exportReport: () => void;
}

function deepFreeze<T>(value: T): T {
  if (value && typeof value === 'object') {
    Object.freeze(value);
    for (const child of Object.values(value as Record<string, unknown>)) {
      deepFreeze(child);
    }
  }
  return value;
}

const aiAdapter = new FakeAIAdapter();

const DEFAULT_SEED = 'demo-v2.1';
const baseline = deepFreeze(generateBaseline(DEFAULT_SEED));
const baselineHash = computeBaselineHash(baseline);
const DEFAULT_CONTROLS: SimulationControls = {
  strategy: 'FIFO',
  bufferPercent: 0,
  lockVip: false,
  frozenWindow: undefined,
};

function downloadTextFile(args: { filename: string; content: string; mime: string }) {
  if (typeof window === 'undefined') return;
  const blob = new Blob([args.content], { type: args.mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = args.filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function formatMetricDelta(delta: number): string {
  const sign = delta > 0 ? '+' : '';
  return `${sign}${delta.toFixed(2)}`;
}

function buildMarkdownReport(args: {
  baselineHash: string;
  simulation: SimulationResult | null;
  aiMessages: AiChatMessage[];
}): string {
  const lines: string[] = [];
  lines.push(`# FluxSync APS — Simulation Report`);
  lines.push('');
  lines.push(`- Baseline Hash: \`${args.baselineHash}\``);
  lines.push(`- Generated At: ${new Date().toISOString()}`);
  lines.push('');

  if (!args.simulation) {
    lines.push(`> No simulation result. Please run simulation first.`);
    lines.push('');
    return lines.join('\n');
  }

  const { metrics, metricsDelta, impactedOrders, aiInsights } = args.simulation;
  lines.push(`## KPIs`);
  lines.push('');
  lines.push(`| Metric | Value | Delta |`);
  lines.push(`|---|---:|---:|`);
  for (const key of Object.keys(metrics) as Array<keyof typeof metrics>) {
    const value = metrics[key];
    const delta = metricsDelta[key];
    lines.push(`| ${key} | ${value} | ${delta != null ? formatMetricDelta(delta) : ''} |`);
  }
  lines.push('');

  lines.push(`## Impacted Orders`);
  lines.push('');
  if (!impactedOrders.length) {
    lines.push(`- None`);
  } else {
    for (const o of impactedOrders) {
      lines.push(`- **${o.orderId}** (${o.customerName}): +${o.delayDays}d`);
      lines.push(`  - Reason: ${o.reason}`);
      if (o.evidence?.taskIds?.length) lines.push(`  - Tasks: ${o.evidence.taskIds.join(', ')}`);
      if (o.evidence?.resourceIds?.length) lines.push(`  - Resources: ${o.evidence.resourceIds.join(', ')}`);
    }
  }
  lines.push('');

  lines.push(`## AI Summary`);
  lines.push('');
  const lastAssistant = [...args.aiMessages].reverse().find((m) => m.role === 'assistant' && m.answer);
  if (lastAssistant?.answer) {
    lines.push(`**${lastAssistant.answer.summary}**`);
    lines.push('');
    if (lastAssistant.answer.tradeoffs?.length) {
      lines.push(`Tradeoffs:`);
      for (const t of lastAssistant.answer.tradeoffs) lines.push(`- ${t}`);
      lines.push('');
    }
    if (lastAssistant.answer.bullets?.length) {
      lines.push(`Notes:`);
      for (const b of lastAssistant.answer.bullets) lines.push(`- ${b}`);
      lines.push('');
    }
  } else if (aiInsights?.length) {
    for (const insight of aiInsights) lines.push(`- ${insight}`);
    lines.push('');
  } else {
    lines.push(`- No AI summary available.`);
    lines.push('');
  }

  return lines.join('\n');
}

export const useSimulationStore = create<SimulationStoreState>((set, get) => ({
  mode: 'sandbox',
  scenario: 'rush',
  controls: { ...DEFAULT_CONTROLS },
  baseline,
  baselineHash,
  simulation: null,
  ui: {
    isSimulating: false,
    error: null,
    selectedTaskId: null,
    highlightedTaskIds: [],
    highlightedResourceIds: [],
    scrollTo: null,
  },
  ai: {
    isGenerating: false,
    messages: [],
  },

  setMode: (mode) => set({ mode }),
  setScenario: (scenario) => set({ scenario }),
  setControls: (patch) => set({ controls: { ...get().controls, ...patch } }),
  setFrozenWindow: (window) => set({ controls: { ...get().controls, frozenWindow: window } }),

  run: async () => {
    const { baseline: currentBaseline, controls } = get();
    set({ ui: { ...get().ui, isSimulating: true, error: null } });
    await new Promise((r) => setTimeout(r, 450));

    try {
      const result = runSimulation(currentBaseline, controls);
      set({ simulation: result, ui: { ...get().ui, isSimulating: false } });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Simulation failed';
      set({ ui: { ...get().ui, isSimulating: false, error: message } });
    }
  },

  reset: () =>
    set({
      simulation: null,
      controls: { ...DEFAULT_CONTROLS },
      ui: {
        ...get().ui,
        error: null,
        selectedTaskId: null,
        highlightedTaskIds: [],
        highlightedResourceIds: [],
        scrollTo: null,
      },
      ai: { ...get().ai, isGenerating: false, messages: [] },
    }),

  selectTask: (taskId) => set({ ui: { ...get().ui, selectedTaskId: taskId } }),

  focusEvidence: ({ taskIds, resourceIds }) => {
    const nextTaskIds = taskIds?.filter(Boolean) ?? [];
    const nextResourceIds = resourceIds?.filter(Boolean) ?? [];
    const firstTaskId = nextTaskIds[0];
    const firstResourceId = nextResourceIds[0];
    const current = get().ui.scrollTo;
    const nonce = (current?.nonce ?? 0) + 1;

    set({
      ui: {
        ...get().ui,
        selectedTaskId: firstTaskId ?? get().ui.selectedTaskId,
        highlightedTaskIds: nextTaskIds,
        highlightedResourceIds: nextResourceIds,
        scrollTo: firstTaskId
          ? { kind: 'task', id: firstTaskId, nonce }
          : firstResourceId
            ? { kind: 'resource', id: firstResourceId, nonce }
            : null,
      },
    });
  },

  clearFocus: () =>
    set({
      ui: { ...get().ui, highlightedTaskIds: [], highlightedResourceIds: [], scrollTo: null },
    }),

  askAi: async ({ intent, question }) => {
    const { simulation, baselineHash: bh, ui } = get();
    const now = Date.now();
    const userMessage: AiChatMessage = {
      id: `m:${now}:user`,
      role: 'user',
      createdAt: now,
      intent,
      text: question ?? intent,
    };

    set({
      ai: { ...get().ai, isGenerating: true, messages: [...get().ai.messages, userMessage] },
    });

    try {
      const answer = await aiAdapter.ask({
        intent,
        question,
        simulation,
        baselineHash: bh,
        uiContext: { selectedTaskId: ui.selectedTaskId ?? undefined },
      });

      const assistantMessage: AiChatMessage = {
        id: `m:${now}:assistant`,
        role: 'assistant',
        createdAt: Date.now(),
        intent,
        answer,
      };

      set({
        ai: { isGenerating: false, messages: [...get().ai.messages, assistantMessage] },
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'AI request failed';
      const assistantMessage: AiChatMessage = {
        id: `m:${now}:assistant`,
        role: 'assistant',
        createdAt: Date.now(),
        intent,
        text: `Error: ${message}`,
      };
      set({
        ui: { ...get().ui, error: message },
        ai: { isGenerating: false, messages: [...get().ai.messages, assistantMessage] },
      });
    }
  },

  recommendPlan: async () => {
    const now = Date.now();
    const userMessage: AiChatMessage = {
      id: `m:${now}:user`,
      role: 'user',
      createdAt: now,
      intent: 'suggest_plan',
      text: 'AI Recommend Plan',
    };

    set({
      ai: { ...get().ai, isGenerating: true, messages: [...get().ai.messages, userMessage] },
    });

    try {
      if (!get().simulation) {
        await get().run();
      }

      const firstSim = get().simulation;
      const bh = get().baselineHash;

      const suggestion = await aiAdapter.ask({
        intent: 'suggest_plan',
        simulation: firstSim,
        baselineHash: bh,
        uiContext: { selectedTaskId: get().ui.selectedTaskId ?? undefined },
      });

      if (suggestion.suggestedControls) {
        get().setControls(suggestion.suggestedControls);
      }

      await get().run();

      const secondSim = get().simulation;
      const explanation = await aiAdapter.ask({
        intent: 'summarize_tradeoffs',
        simulation: secondSim,
        baselineHash: bh,
        uiContext: { selectedTaskId: get().ui.selectedTaskId ?? undefined },
      });

      const assistantMessage: AiChatMessage = {
        id: `m:${now}:assistant`,
        role: 'assistant',
        createdAt: Date.now(),
        intent: 'suggest_plan',
        answer: { ...explanation, suggestedControls: suggestion.suggestedControls },
      };

      set({
        ai: { isGenerating: false, messages: [...get().ai.messages, assistantMessage] },
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'AI recommend failed';
      const assistantMessage: AiChatMessage = {
        id: `m:${now}:assistant`,
        role: 'assistant',
        createdAt: Date.now(),
        intent: 'suggest_plan',
        text: `Error: ${message}`,
      };
      set({
        ui: { ...get().ui, error: message },
        ai: { isGenerating: false, messages: [...get().ai.messages, assistantMessage] },
      });
    }
  },

  clearAi: () => set({ ai: { ...get().ai, isGenerating: false, messages: [] } }),

  exportReport: () => {
    const content = buildMarkdownReport({
      baselineHash: get().baselineHash,
      simulation: get().simulation,
      aiMessages: get().ai.messages,
    });
    downloadTextFile({
      filename: `fluxsync-report-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.md`,
      content,
      mime: 'text/markdown',
    });
  },
}));
