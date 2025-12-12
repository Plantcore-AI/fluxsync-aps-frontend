import type {
  ImpactedOrder,
  Resource,
  SimulationMetrics,
  SimulationResult,
  Task,
  TaskStatus,
} from '@/lib/types';

export type SchedulingStrategy = 'FIFO' | 'MIN_SETUP' | 'AI_OPT';

export interface FrozenWindow {
  startHour: number;
  endHour: number;
}

export interface SimulationControls {
  strategy: SchedulingStrategy;
  bufferPercent: number; // 0-20
  lockVip: boolean;
  frozenWindow?: FrozenWindow;
}

type Rng = () => number;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function createSeededRng(seed: string | number): Rng {
  const seedString = typeof seed === 'number' ? String(seed) : seed;
  let h = 2166136261;
  for (let i = 0; i < seedString.length; i += 1) {
    h ^= seedString.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  let state = h >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hoursToDays(hours: number): number {
  return hours / 24;
}

function endHour(task: Pick<Task, 'startHour' | 'duration'>): number {
  return task.startHour + task.duration;
}

function computeSetupDuration(fromProduct: string, toProduct: string): number {
  const key = `${fromProduct}→${toProduct}`;
  let h = 2166136261;
  for (let i = 0; i < key.length; i += 1) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const minutes = 30 + (h >>> 0) % 61; // 30-90
  return minutes / 60;
}

function computeTaskStatus(task: Task): TaskStatus {
  if (task.type !== 'production' || task.dueHour == null) return 'normal';
  const delay = endHour(task) - task.dueHour;
  if (delay > 0.01) return 'late';
  if (delay < -6) return 'early';
  return 'normal';
}

function insertSetupsForProductionSequence(args: {
  resourceId: string;
  productionTasks: Task[];
  startHour: number;
  bufferPercent: number;
  previousProductCode?: string;
  idPrefix: string;
}): Task[] {
  const bufferRatio = clamp(args.bufferPercent, 0, 20) / 100;
  let cursor = args.startHour;
  let setupIndex = 0;
  let prevProductCode = args.previousProductCode;
  const timeline: Task[] = [];

  for (const production of args.productionTasks) {
    const currentProductCode = production.productCode ?? 'UNKNOWN';
    if (prevProductCode && prevProductCode !== currentProductCode) {
      const duration = computeSetupDuration(prevProductCode, currentProductCode);
      timeline.push({
        id: `${args.idPrefix}-SETUP-${setupIndex}`,
        name: `Setup: ${prevProductCode} → ${currentProductCode}`,
        resourceId: args.resourceId,
        startHour: cursor,
        duration,
        type: 'setup',
        status: 'normal',
      });
      setupIndex += 1;
      cursor += duration;
    }

    const cloned: Task = {
      ...production,
      resourceId: args.resourceId,
      startHour: cursor,
    };
    cloned.status = computeTaskStatus(cloned);
    timeline.push(cloned);
    cursor += cloned.duration;

    if (bufferRatio > 0) {
      cursor += cloned.duration * bufferRatio;
    }

    prevProductCode = currentProductCode;
  }

  return timeline;
}

function computeMetrics(resources: Resource[]): SimulationMetrics {
  let makespan = 0;
  let setupTimeLoss = 0;
  const productionTasks: Task[] = [];
  const movedDeltas: number[] = [];

  for (const resource of resources) {
    for (const task of resource.tasks) {
      makespan = Math.max(makespan, endHour(task));
      if (task.type === 'setup') setupTimeLoss += task.duration;
      if (task.type === 'production') productionTasks.push(task);
      if (
        task.type === 'production' &&
        task.baselineStart != null &&
        Number.isFinite(task.baselineStart)
      ) {
        movedDeltas.push(Math.abs(task.startHour - task.baselineStart));
      }
    }
  }

  const totalWithDue = productionTasks.filter((t) => t.dueHour != null).length;
  const onTime = productionTasks.filter(
    (t) => t.dueHour != null && endHour(t) <= (t.dueHour as number) + 0.01,
  ).length;
  const onTimeRate = totalWithDue === 0 ? 100 : (onTime / totalWithDue) * 100;

  const avgMove = movedDeltas.length
    ? movedDeltas.reduce((sum, v) => sum + v, 0) / movedDeltas.length
    : 0;
  const stabilityScore = clamp(100 - avgMove * 6, 0, 100);

  return {
    makespan: Number(makespan.toFixed(2)),
    setupTimeLoss: Number(setupTimeLoss.toFixed(2)),
    onTimeRate: Number(onTimeRate.toFixed(2)),
    stabilityScore: Number(stabilityScore.toFixed(2)),
  };
}

export function generateBaseline(seed: string | number): Resource[] {
  const rng = createSeededRng(seed);
  const resources: Resource[] = [
    { id: 'LINE_1', name: 'Line 1', group: 'Assembly', capacity: 1, tasks: [] },
    { id: 'LINE_2', name: 'Line 2', group: 'Assembly', capacity: 1, tasks: [] },
    { id: 'LINE_3', name: 'Line 3', group: 'Packaging', capacity: 1, tasks: [] },
  ];

  const productCodes = ['P-ALPHA', 'P-BETA', 'P-GAMMA', 'P-DELTA'];
  let orderSequence = 1000;

  for (const resource of resources) {
    const production: Task[] = [];
    let prevProductCode: string | undefined;

    for (let i = 0; i < 9; i += 1) {
      const keepSame = prevProductCode != null && rng() < 0.45;
      const nextProductCode = keepSame
        ? prevProductCode
        : productCodes[Math.floor(rng() * productCodes.length)];

      const duration = 2 + Math.round(rng() * 4); // 2-6 hours
      const orderId = `ORD-${orderSequence}`;
      orderSequence += 1;

      const isVip = resource.id === 'LINE_2' && i === 1;
      const customerName = isVip ? 'VIP Customer' : `Customer ${1 + Math.floor(rng() * 8)}`;

      production.push({
        id: `TASK-${resource.id}-${i}`,
        name: `Job ${orderId}`,
        resourceId: resource.id,
        startHour: 0,
        duration,
        type: 'production',
        status: 'normal',
        isRush: false,
        isLocked: false,
        orderId,
        productCode: nextProductCode,
        customerName,
      });

      prevProductCode = nextProductCode;
    }

    const timeline = insertSetupsForProductionSequence({
      resourceId: resource.id,
      productionTasks: production,
      startHour: 0,
      bufferPercent: 0,
      previousProductCode: undefined,
      idPrefix: `BASE-${resource.id}`,
    });

    for (const task of timeline) {
      if (task.type !== 'production') continue;
      const slack =
        task.id === 'TASK-LINE_1-5' || task.id === 'TASK-LINE_2-5' || task.id === 'TASK-LINE_3-5'
          ? 1 + rng()
          : 4 + Math.round(rng() * 8); // 4-12 hours
      task.dueHour = Number((endHour(task) + slack).toFixed(2));
      task.status = computeTaskStatus(task);
    }

    resource.tasks = timeline;
  }

  return resources;
}

export function deriveImpacts(simulation: Pick<SimulationResult, 'resources' | 'metricsDelta'>): ImpactedOrder[] {
  const tasks: Task[] = [];
  for (const resource of simulation.resources) {
    for (const task of resource.tasks) {
      if (task.type === 'production') tasks.push(task);
    }
  }

  const byOrder = new Map<
    string,
    { orderId: string; customerName: string; maxDelayHours: number; taskIds: string[]; resourceIds: Set<string> }
  >();

  for (const task of tasks) {
    if (!task.orderId || task.dueHour == null) continue;
    const delayHours = Math.max(0, endHour(task) - task.dueHour);
    if (delayHours <= 0.01) continue;

    const existing = byOrder.get(task.orderId) ?? {
      orderId: task.orderId,
      customerName: task.customerName ?? 'Unknown',
      maxDelayHours: 0,
      taskIds: [],
      resourceIds: new Set<string>(),
    };

    existing.maxDelayHours = Math.max(existing.maxDelayHours, delayHours);
    existing.taskIds.push(task.id);
    existing.resourceIds.add(task.resourceId);
    byOrder.set(task.orderId, existing);
  }

  const impacts = Array.from(byOrder.values())
    .sort((a, b) => b.maxDelayHours - a.maxDelayHours)
    .slice(0, 3)
    .map((row): ImpactedOrder => {
      const delayDays = Number(hoursToDays(row.maxDelayHours).toFixed(2));
      return {
        orderId: row.orderId,
        customerName: row.customerName,
        delayDays,
        reason: `Delayed by ${delayDays}d due to rush insertion + changeovers`,
        evidence: {
          taskIds: row.taskIds,
          resourceIds: Array.from(row.resourceIds),
          metricKeys: Object.keys(simulation.metricsDelta) as Array<keyof SimulationMetrics>,
        },
      };
    });

  return impacts;
}

export function deriveInsights(simulation: Pick<SimulationResult, 'resources' | 'impactedOrders' | 'metricsDelta'>): string[] {
  const makespan = Math.max(
    0,
    ...simulation.resources.flatMap((r) => r.tasks.map((t) => endHour(t))),
  );

  const utilization = simulation.resources
    .map((resource) => {
      const busy = resource.tasks.reduce((sum, t) => sum + t.duration, 0);
      const util = makespan > 0 ? busy / makespan : 0;
      return { resourceId: resource.id, util };
    })
    .sort((a, b) => b.util - a.util);

  const bottleneck = utilization[0];
  const topImpact = simulation.impactedOrders[0];

  const metricKeys = Object.entries(simulation.metricsDelta)
    .filter(([, v]) => v != null && Math.abs(v) > 0.01)
    .map(([k]) => k)
    .slice(0, 2);

  const insights: string[] = [];
  if (bottleneck) {
    insights.push(
      `Bottleneck: ${bottleneck.resourceId} util ${(bottleneck.util * 100).toFixed(0)}% (metrics: ${metricKeys.join(
        ', ',
      ) || 'n/a'})`,
    );
  }
  if (topImpact) {
    insights.push(
      `Top impact: ${topImpact.orderId} delayed ${topImpact.delayDays}d (evidence tasks: ${(topImpact.evidence?.taskIds ?? []).join(
        ', ',
      )})`,
    );
  }

  if (insights.length === 0) {
    insights.push('No significant impacts detected in this run.');
  }
  return insights;
}

export function computeBaselineHash(resources: Resource[]): string {
  const parts: string[] = [];
  const sortedResources = [...resources].sort((a, b) => a.id.localeCompare(b.id));
  for (const resource of sortedResources) {
    const sortedTasks = [...resource.tasks].sort((a, b) => a.startHour - b.startHour);
    for (const task of sortedTasks) {
      if (task.type !== 'production') continue;
      parts.push(
        [
          resource.id,
          task.id,
          task.startHour.toFixed(2),
          task.duration.toFixed(2),
          task.productCode ?? '',
          task.orderId ?? '',
        ].join('|'),
      );
    }
  }
  const joined = parts.join('\n');

  let hash = 2166136261;
  for (let i = 0; i < joined.length; i += 1) {
    hash ^= joined.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `b_${(hash >>> 0).toString(16)}`;
}

export function runSimulation(baseline: Resource[], controls: SimulationControls): SimulationResult {
  const baselineMetrics = computeMetrics(baseline);
  const baselineIndex = new Map<string, { startHour: number; resourceId: string }>();
  for (const resource of baseline) {
    for (const task of resource.tasks) {
      if (task.type !== 'production') continue;
      baselineIndex.set(task.id, { startHour: task.startHour, resourceId: task.resourceId });
    }
  }

  const lastLockedEndByResource = new Map<string, number>();
  const isLockedByControls = (task: Task): boolean => {
    if (task.type !== 'production') return false;
    const vipLocked = controls.lockVip && (task.customerName ?? '').toUpperCase().includes('VIP');
    const frozen = controls.frozenWindow;
    const frozenLocked = frozen != null && task.startHour >= frozen.startHour && task.startHour < frozen.endHour;
    return Boolean(task.isLocked) || vipLocked || frozenLocked;
  };

  for (const resource of baseline) {
    const lockedEnd = resource.tasks
      .filter((t) => t.type === 'production')
      .filter((t) => isLockedByControls(t))
      .reduce((maxEnd, t) => Math.max(maxEnd, endHour(t)), 0);
    lastLockedEndByResource.set(resource.id, lockedEnd);
  }

  const targetResourceId =
    [...lastLockedEndByResource.entries()].sort((a, b) => {
      if (a[1] !== b[1]) return a[1] - b[1];
      return a[0].localeCompare(b[0]);
    })[0]?.[0] ?? 'LINE_1';

  const simulatedResources: Resource[] = baseline.map((resource) => {
    const lockedPrefixEnd = lastLockedEndByResource.get(resource.id) ?? 0;
    const prefixTasks = resource.tasks
      .filter((t) => endHour(t) <= lockedPrefixEnd + 1e-6)
      .map((t) => ({
        ...t,
        isLocked: t.type === 'production' ? isLockedByControls(t) : t.isLocked,
      }));

    const suffixBaselineProduction = resource.tasks
      .filter((t) => t.type === 'production' && t.startHour >= lockedPrefixEnd - 1e-6)
      .map((t) => ({
        ...t,
        isLocked: isLockedByControls(t),
        isRush: t.isRush ?? false,
      }));

    const rushTask: Task = {
      id: `TASK-RUSH-${resource.id}`,
      name: 'Rush Order (Inserted)',
      resourceId: resource.id,
      startHour: 0,
      duration: 3,
      type: 'production',
      isRush: true,
      isLocked: false,
      status: 'normal',
      orderId: `ORD-RUSH-${resource.id}`,
      productCode: 'P-RUSH',
      customerName: 'Rush Customer',
      dueHour: 12,
    };

    const willInsertRush = resource.id === targetResourceId;
    const productionToSchedule = willInsertRush ? [rushTask, ...suffixBaselineProduction] : suffixBaselineProduction;

    const reorder = (tasks: Task[]): Task[] => {
      if (controls.strategy === 'FIFO') return tasks;
      const copy = [...tasks];
      copy.sort((a, b) => {
        if (Boolean(a.isRush) !== Boolean(b.isRush)) return a.isRush ? -1 : 1;
        const aCode = a.productCode ?? '';
        const bCode = b.productCode ?? '';
        if (controls.strategy !== 'FIFO' && aCode !== bCode) return aCode.localeCompare(bCode);
        if (controls.strategy === 'AI_OPT') return (a.dueHour ?? 0) - (b.dueHour ?? 0);
        return a.id.localeCompare(b.id);
      });
      return copy;
    };

    const orderedProduction = reorder(productionToSchedule);

    const lastPrefixProduction = [...prefixTasks].reverse().find((t) => t.type === 'production');
    const suffixTimeline = insertSetupsForProductionSequence({
      resourceId: resource.id,
      productionTasks: orderedProduction,
      startHour: lockedPrefixEnd,
      bufferPercent: controls.bufferPercent,
      previousProductCode: lastPrefixProduction?.productCode,
      idPrefix: `SIM-${resource.id}`,
    });

    const tasks = [...prefixTasks, ...suffixTimeline];
    return { ...resource, tasks };
  });

  for (const resource of simulatedResources) {
    for (const task of resource.tasks) {
      if (task.type !== 'production') continue;
      const base = baselineIndex.get(task.id);
      if (!base) continue;
      if (base.startHour !== task.startHour || base.resourceId !== task.resourceId) {
        task.baselineStart = base.startHour;
        task.baselineResourceId = base.resourceId;
      }
      task.status = computeTaskStatus(task);
    }
  }

  const metrics = computeMetrics(simulatedResources);
  const metricsDelta: Partial<Record<keyof SimulationMetrics, number>> = {
    makespan: Number((metrics.makespan - baselineMetrics.makespan).toFixed(2)),
    setupTimeLoss: Number((metrics.setupTimeLoss - baselineMetrics.setupTimeLoss).toFixed(2)),
    onTimeRate: Number((metrics.onTimeRate - baselineMetrics.onTimeRate).toFixed(2)),
    stabilityScore: Number((metrics.stabilityScore - baselineMetrics.stabilityScore).toFixed(2)),
  };

  const impactedOrders = deriveImpacts({ resources: simulatedResources, metricsDelta });
  const aiInsights = deriveInsights({ resources: simulatedResources, impactedOrders, metricsDelta });

  return {
    metrics,
    metricsDelta,
    resources: simulatedResources,
    impactedOrders,
    aiInsights,
  };
}
