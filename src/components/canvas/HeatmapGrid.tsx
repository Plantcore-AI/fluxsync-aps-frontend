'use client';

import { useMemo } from 'react';

import type { Resource, Task } from '@/lib/types';
import { useSimulationStore } from '@/store/useSimulationStore';

function endHour(task: Pick<Task, 'startHour' | 'duration'>): number {
  return task.startHour + task.duration;
}

function overlapHours(aStart: number, aEnd: number, bStart: number, bEnd: number): number {
  return Math.max(0, Math.min(aEnd, bEnd) - Math.max(aStart, bStart));
}

function utilColor(util: number): string {
  const u = Math.max(0, Math.min(1, util));
  if (u <= 0.001) return 'hsl(210 70% 97%)';

  if (u <= 0.7) {
    const t = u / 0.7;
    const light = 96 - t * 34; // 96 -> 62
    return `hsl(210 85% ${light}%)`;
  }

  const t = (u - 0.7) / 0.3; // 0..1
  const hue = 210 - t * 200; // 210 -> 10
  const light = 62 - t * 12; // 62 -> 50
  return `hsl(${hue} 85% ${light}%)`;
}

function computeBuckets(resources: Resource[], bucketHours: number) {
  const makespan = Math.max(0, ...resources.flatMap((r) => r.tasks.map((t) => endHour(t))));
  const horizonEnd = Math.max(bucketHours, Math.ceil(makespan));
  const bucketCount = Math.max(1, Math.ceil(horizonEnd / bucketHours));

  const rows = resources.map((resource) => {
    const buckets = Array.from({ length: bucketCount }).map((_, i) => {
      const start = i * bucketHours;
      const end = start + bucketHours;
      const busy = resource.tasks.reduce((sum, task) => sum + overlapHours(task.startHour, endHour(task), start, end), 0);
      const util = Math.max(0, Math.min(1, busy / bucketHours / Math.max(1, resource.capacity)));
      return { start, end, util };
    });
    const avgUtil = buckets.reduce((sum, b) => sum + b.util, 0) / buckets.length;
    return { resource, buckets, avgUtil };
  });

  const bottleneck = [...rows].sort((a, b) => b.avgUtil - a.avgUtil)[0]?.resource.id ?? null;
  return { rows, bucketCount, bottleneck, bucketHours };
}

export function HeatmapGrid() {
  const baseline = useSimulationStore((s) => s.baseline);
  const simulation = useSimulationStore((s) => s.simulation);
  const ui = useSimulationStore((s) => s.ui);
  const focusEvidence = useSimulationStore((s) => s.focusEvidence);

  const resources = simulation?.resources ?? baseline;

  const { rows, bucketCount, bottleneck, bucketHours } = useMemo(() => computeBuckets(resources, 4), [resources]);

  return (
    <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="flex items-center justify-between px-4 py-3">
        <div>
          <div className="text-xs font-medium uppercase tracking-wider text-slate-500">Heatmap</div>
          <div className="text-sm text-slate-600">Utilization per resource / time bucket</div>
        </div>
        <div className="text-xs text-slate-500">{bucketHours}h buckets • Soft HSL scale</div>
      </div>

      <div className="overflow-auto border-t border-slate-200" style={{ maxHeight: 320 }}>
        <div className="min-w-max">
          <div className="sticky top-0 z-10 flex border-b border-slate-200 bg-white">
            <div className="sticky left-0 z-20 w-44 border-r border-slate-200 bg-white px-3 py-2 text-xs font-medium uppercase tracking-wider text-slate-500">
              Resource
            </div>
            <div className="flex">
              {Array.from({ length: bucketCount }).map((_, i) => (
                <div
                  key={i}
                  className="w-10 border-r border-slate-100 px-2 py-2 text-center text-xs tabular-nums text-slate-400"
                  title={`Hours ${i * bucketHours}–${(i + 1) * bucketHours}`}
                >
                  {i * bucketHours}
                </div>
              ))}
            </div>
          </div>

          {rows.map(({ resource, buckets }) => {
            const isBottleneck = bottleneck === resource.id;
            const isHighlighted = ui.highlightedResourceIds.includes(resource.id);
            return (
              <div
                key={resource.id}
                className={`flex border-b border-slate-100 ${isBottleneck ? 'bg-red-50/30' : ''}`}
              >
                <button
                  type="button"
                  onClick={() => focusEvidence({ resourceIds: [resource.id] })}
                  className={`sticky left-0 z-10 flex w-44 items-center justify-between gap-2 border-r border-slate-200 px-3 py-2 text-left text-sm ${
                    isHighlighted ? 'bg-amber-50' : 'bg-white'
                  }`}
                  title="Click to highlight this resource"
                >
                  <div className="font-medium text-slate-900">{resource.name}</div>
                  {isBottleneck ? (
                    <div className="rounded-full border border-red-200 bg-red-50 px-2 py-0.5 text-xs font-medium text-red-700">
                      Bottleneck
                    </div>
                  ) : null}
                </button>
                <div className="flex">
                  {buckets.map((b, idx) => (
                    <div
                      key={idx}
                      className="h-9 w-10 border-r border-slate-50"
                      style={{ backgroundColor: utilColor(b.util) }}
                      title={`${resource.id} • ${b.start}–${b.end}h • ${(b.util * 100).toFixed(0)}%`}
                    />
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

