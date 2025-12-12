import type { AIAdapter, AiAnswer, AiCitation, AiIntent } from '@/lib/ai/AIAdapter';
import type { Resource, SimulationMetrics, SimulationResult, Task } from '@/lib/types';

function endHour(task: Pick<Task, 'startHour' | 'duration'>): number {
  return task.startHour + task.duration;
}

function formatMetricDelta(key: keyof SimulationMetrics, delta: number): string {
  const sign = delta > 0 ? '+' : '';
  if (key === 'onTimeRate' || key === 'stabilityScore') return `${key}: ${sign}${delta.toFixed(2)} pts`;
  return `${key}: ${sign}${delta.toFixed(2)}h`;
}

function pickMovedTasks(simulation: SimulationResult, limit = 4): Task[] {
  const moved: Task[] = [];
  for (const resource of simulation.resources) {
    for (const task of resource.tasks) {
      if (task.type !== 'production') continue;
      if (task.baselineStart == null) continue;
      moved.push(task);
    }
  }

  moved.sort((a, b) => {
    const da = Math.abs(a.startHour - (a.baselineStart as number));
    const db = Math.abs(b.startHour - (b.baselineStart as number));
    return db - da;
  });

  return moved.slice(0, limit);
}

function computeBottleneck(simulation: SimulationResult): { resourceId: string; util: number; topTaskIds: string[] } | null {
  const makespan = Math.max(
    0,
    ...simulation.resources.flatMap((r) => r.tasks.map((t) => endHour(t))),
  );
  if (makespan <= 0) return null;

  const ranked = simulation.resources
    .map((resource) => {
      const busy = resource.tasks.reduce((sum, t) => sum + t.duration, 0);
      const util = busy / makespan;
      const topTasks = resource.tasks
        .filter((t) => t.type === 'production')
        .slice()
        .sort((a, b) => endHour(b) - endHour(a))
        .slice(0, 3)
        .map((t) => t.id);
      return { resourceId: resource.id, util, topTaskIds: topTasks };
    })
    .sort((a, b) => b.util - a.util);

  return ranked[0] ?? null;
}

function makeMetricCitations(metricsDelta: SimulationResult['metricsDelta']): AiCitation[] {
  return (Object.entries(metricsDelta) as Array<[keyof SimulationMetrics, number]>)
    .filter(([, v]) => v != null && Math.abs(v) > 0.01)
    .slice(0, 3)
    .map(([key, delta]) => ({
      label: formatMetricDelta(key, delta),
      metricKeys: [key],
    }));
}

function uniq<T>(items: T[]): T[] {
  return Array.from(new Set(items));
}

function flattenResources(resources: Resource[]): { tasks: Task[]; resources: Resource[] } {
  const tasks: Task[] = [];
  for (const resource of resources) {
    tasks.push(...resource.tasks);
  }
  return { tasks, resources };
}

export class FakeAIAdapter implements AIAdapter {
  async ask(args: {
    intent: AiIntent;
    question?: string;
    simulation: SimulationResult | null;
    baselineHash: string;
    uiContext?: { selectedTaskId?: string };
  }): Promise<AiAnswer> {
    if (!args.simulation) {
      return {
        id: `ai:${args.baselineHash}:${args.intent}:no_sim`,
        intent: args.intent,
        summary: '请先运行一次仿真（Run）以生成可解释结果。',
        bullets: ['当前没有 SimulationResult，因此无法给出证据引用。'],
        tradeoffs: [],
        citations: [],
      };
    }

    const simulation = args.simulation;
    const movedTasks = pickMovedTasks(simulation, 4);
    const bottleneck = computeBottleneck(simulation);
    const impacts = simulation.impactedOrders.slice(0, 3);
    const metricAnchorResourceId = bottleneck?.resourceId ?? simulation.resources[0]?.id;
    const metricAnchorTaskIds =
      bottleneck?.topTaskIds?.length
        ? bottleneck.topTaskIds
        : movedTasks[0]
          ? [movedTasks[0].id]
          : undefined;
    const metricCitations = makeMetricCitations(simulation.metricsDelta).map((c) => ({
      ...c,
      resourceIds: c.resourceIds ?? (metricAnchorResourceId ? [metricAnchorResourceId] : undefined),
      taskIds: c.taskIds ?? metricAnchorTaskIds,
    }));

    const citations: AiCitation[] = [];
    const tradeoffs: string[] = [];

    for (const [k, v] of Object.entries(simulation.metricsDelta) as Array<[keyof SimulationMetrics, number]>) {
      if (v == null || Math.abs(v) <= 0.01) continue;
      tradeoffs.push(formatMetricDelta(k, v));
    }

    if (args.intent === 'explain_delays') {
      for (const impact of impacts) {
        citations.push({
          label: `${impact.orderId} delayed ${impact.delayDays}d`,
          taskIds: impact.evidence?.taskIds,
          resourceIds: impact.evidence?.resourceIds,
          metricKeys: impact.evidence?.metricKeys,
        });
      }

      for (const t of movedTasks) {
        const deltaH = (t.baselineStart != null ? t.startHour - t.baselineStart : 0).toFixed(2);
        citations.push({
          label: `${t.id} moved ${deltaH}h on ${t.resourceId}`,
          taskIds: [t.id],
          resourceIds: uniq([t.resourceId, t.baselineResourceId].filter(Boolean) as string[]),
        });
      }

      citations.push(...metricCitations);

      const top = impacts[0];
      return {
        id: `ai:${args.baselineHash}:${args.intent}`,
        intent: args.intent,
        summary: top
          ? `主要延期来自急单插入后产生的整体后移：${top.orderId} 延期 ${top.delayDays}d。`
          : '存在任务位移与瓶颈累积，导致部分订单延期。',
        bullets: [
          impacts.length
            ? `Impacted orders: ${impacts.map((i) => `${i.orderId} (+${i.delayDays}d)`).join(', ')}`
            : 'No impacted orders detected in impactedOrders (check simulation rules).',
          movedTasks.length
            ? `Top moved tasks: ${movedTasks.map((t) => t.id).join(', ')}`
            : 'No moved tasks detected (baselineStart missing).',
          bottleneck ? `Bottleneck resource: ${bottleneck.resourceId} (util ${(bottleneck.util * 100).toFixed(0)}%)` : 'No bottleneck detected.',
        ],
        tradeoffs: tradeoffs.length ? tradeoffs : ['No significant KPI deltas detected.'],
        citations,
      };
    }

    if (args.intent === 'explain_bottleneck') {
      if (bottleneck) {
        citations.push({
          label: `${bottleneck.resourceId} utilization ${(bottleneck.util * 100).toFixed(0)}%`,
          resourceIds: [bottleneck.resourceId],
          taskIds: bottleneck.topTaskIds,
          metricKeys: ['makespan', 'setupTimeLoss'],
        });
      }
      citations.push(...metricCitations);

      return {
        id: `ai:${args.baselineHash}:${args.intent}`,
        intent: args.intent,
        summary: bottleneck
          ? `瓶颈资源是 ${bottleneck.resourceId}，利用率 ${(bottleneck.util * 100).toFixed(0)}%。`
          : '当前没有明显瓶颈资源（或缺少数据）。',
        bullets: [
          bottleneck ? `Top tasks on bottleneck: ${bottleneck.topTaskIds.join(', ')}` : 'No bottleneck tasks available.',
          '瓶颈通常由：急单插入、换线增多、以及任务后移叠加造成。',
        ],
        tradeoffs: tradeoffs.length ? tradeoffs : ['No significant KPI deltas detected.'],
        citations,
      };
    }

    if (args.intent === 'summarize_tradeoffs') {
      citations.push(...metricCitations);
      if (impacts[0]) {
        citations.push({
          label: `${impacts[0].orderId} delayed ${impacts[0].delayDays}d`,
          taskIds: impacts[0].evidence?.taskIds,
          resourceIds: impacts[0].evidence?.resourceIds,
        });
      }

      return {
        id: `ai:${args.baselineHash}:${args.intent}`,
        intent: args.intent,
        summary: '本次方案的核心权衡来自 KPI 变化与受影响订单。',
        bullets: [
          ...tradeoffs.slice(0, 4),
          impacts.length ? `Impacted: ${impacts.map((i) => i.orderId).join(', ')}` : 'No impacted orders.',
        ].filter(Boolean),
        tradeoffs: tradeoffs.length ? tradeoffs : ['No significant KPI deltas detected.'],
        citations,
      };
    }

    if (args.intent === 'suggest_plan') {
      const suggestedControls = {
        strategy: 'MIN_SETUP' as const,
        bufferPercent: 10,
        lockVip: true,
      };

      if (bottleneck) {
        citations.push({
          label: `Target bottleneck: ${bottleneck.resourceId}`,
          resourceIds: [bottleneck.resourceId],
          taskIds: bottleneck.topTaskIds,
        });
      }
      citations.push(...metricCitations);

      return {
        id: `ai:${args.baselineHash}:${args.intent}`,
        intent: args.intent,
        summary: '建议切到 Min-Setup 并锁定 VIP，以降低换线与关键订单风险。',
        bullets: [
          '将策略切换为 MIN_SETUP（减少相邻产品切换带来的 setup）。',
          '开启 lockVip，避免 VIP 订单被挤占。',
          '设置 bufferPercent=10 作为保守缓冲（可能拉长 makespan）。',
        ],
        tradeoffs: tradeoffs.length ? tradeoffs : ['可能会增加 makespan，但可降低换线波动。'],
        citations,
        suggestedControls,
      };
    }

    const selectedTaskId = args.uiContext?.selectedTaskId;
    const { tasks } = flattenResources(simulation.resources);
    const selected = selectedTaskId ? tasks.find((t) => t.id === selectedTaskId) : undefined;

    if (selected) {
      citations.push({
        label: `Selected: ${selected.id} on ${selected.resourceId}`,
        taskIds: [selected.id],
        resourceIds: [selected.resourceId],
      });
    }
    citations.push(...metricCitations);

    return {
      id: `ai:${args.baselineHash}:${args.intent}`,
      intent: args.intent,
      summary: selected
        ? `围绕任务 ${selected.id} 的解释需要结合其位移与所在线体负载。`
        : '我只能基于当前 SimulationResult 进行解释与引用。',
      bullets: [
        selected?.baselineStart != null
          ? `${selected.id} moved ${(selected.startHour - selected.baselineStart).toFixed(2)}h`
          : selected
            ? `${selected.id} has no baseline diff fields`
            : 'No selected task; ask about delays/bottleneck for grounded answers.',
        impacts.length ? `Impacted: ${impacts.map((i) => i.orderId).join(', ')}` : 'No impacted orders.',
      ],
      tradeoffs: tradeoffs.length ? tradeoffs : ['No significant KPI deltas detected.'],
      citations,
    };
  }
}
