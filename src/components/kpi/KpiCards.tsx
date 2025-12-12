'use client';

import type { SimulationMetrics } from '@/lib/types';

function MetricCard(props: { label: string; value: string; delta?: string }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="text-xs font-medium uppercase tracking-wider text-slate-500">{props.label}</div>
      <div className="mt-1 flex items-baseline gap-2">
        <div className="text-2xl font-semibold tabular-nums text-slate-900">{props.value}</div>
        {props.delta ? (
          <div className="rounded-full bg-slate-50 px-2 py-0.5 text-xs tabular-nums text-slate-600">
            {props.delta}
          </div>
        ) : null}
      </div>
    </div>
  );
}

function SkeletonCard() {
  return (
    <div className="animate-pulse rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="h-3 w-24 rounded bg-slate-100" />
      <div className="mt-3 flex items-baseline gap-2">
        <div className="h-7 w-24 rounded bg-slate-100" />
        <div className="h-5 w-16 rounded-full bg-slate-100" />
      </div>
    </div>
  );
}

function formatMetricValue(key: keyof SimulationMetrics, value: number): string {
  if (key === 'onTimeRate' || key === 'stabilityScore') return `${value.toFixed(1)}%`;
  return `${value.toFixed(1)}h`;
}

function formatMetricDelta(key: keyof SimulationMetrics, delta?: number): string | undefined {
  if (delta == null || Math.abs(delta) < 0.01) return undefined;
  const sign = delta > 0 ? '+' : '';
  if (key === 'onTimeRate' || key === 'stabilityScore') return `${sign}${delta.toFixed(1)} pts`;
  return `${sign}${delta.toFixed(1)}h`;
}

export function KpiCards(props: {
  metrics: SimulationMetrics | null;
  metricsDelta?: Partial<Record<keyof SimulationMetrics, number>>;
  isLoading: boolean;
}) {
  const keys: Array<keyof SimulationMetrics> = [
    'makespan',
    'onTimeRate',
    'setupTimeLoss',
    'stabilityScore',
  ];

  if (props.isLoading) {
    return (
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <SkeletonCard />
        <SkeletonCard />
        <SkeletonCard />
        <SkeletonCard />
      </div>
    );
  }

  if (!props.metrics) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600 shadow-sm">
        点击 Run 生成 KPI + Delta。
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
      {keys.map((k) => (
        <MetricCard
          key={k}
          label={k}
          value={formatMetricValue(k, props.metrics![k])}
          delta={formatMetricDelta(k, props.metricsDelta?.[k])}
        />
      ))}
    </div>
  );
}

