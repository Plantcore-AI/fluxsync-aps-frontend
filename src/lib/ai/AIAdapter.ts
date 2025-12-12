import { SimulationResult } from '@/lib/types';

export type AiIntent =
  | 'explain_delays'
  | 'explain_bottleneck'
  | 'suggest_plan'
  | 'summarize_tradeoffs'
  | 'custom';

export interface AiCitation {
  label: string; // e.g., "Order #1024 delayed 1.5d"
  taskIds?: string[];
  resourceIds?: string[];
  metricKeys?: string[]; // e.g., ["setupTimeLoss", "onTimeRate"]
}

export interface AiAnswer {
  id: string;
  intent: AiIntent;
  summary: string; // one-sentence
  bullets: string[]; // short points
  tradeoffs: string[]; // explicit costs
  citations: AiCitation[]; // clickable -> highlight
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
    baselineHash: string; // for traceability
    uiContext?: { selectedTaskId?: string };
  }) => Promise<AiAnswer>;
}

