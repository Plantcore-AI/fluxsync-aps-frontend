'use client';

import { useEffect, useMemo } from 'react';

import type { Resource, Task, TaskStatus } from '@/lib/types';
import { useSimulationStore } from '@/store/useSimulationStore';

function endHour(task: Pick<Task, 'startHour' | 'duration'>): number {
  return task.startHour + task.duration;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function LockIcon(props: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={props.className ?? 'h-4 w-4'}
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M7 11V8a5 5 0 0 1 10 0v3" />
      <path d="M6 11h12v10H6z" />
    </svg>
  );
}

function statusColor(status: TaskStatus): string {
  if (status === 'late') return 'bg-red-500';
  if (status === 'early') return 'bg-emerald-500';
  return 'bg-blue-500';
}

function taskTitle(task: Task): string {
  const parts = [
    task.id,
    task.orderId ? `Order: ${task.orderId}` : null,
    task.productCode ? `Product: ${task.productCode}` : null,
    task.customerName ? `Customer: ${task.customerName}` : null,
    `Start: ${task.startHour.toFixed(2)}h`,
    `Dur: ${task.duration.toFixed(2)}h`,
    task.dueHour != null ? `Due: ${task.dueHour.toFixed(2)}h` : null,
    task.baselineStart != null ? `Baseline: ${task.baselineStart.toFixed(2)}h` : null,
  ].filter(Boolean);
  return parts.join(' • ');
}

export function SimulationGanttChart() {
  const baseline = useSimulationStore((s) => s.baseline);
  const simulation = useSimulationStore((s) => s.simulation);
  const ui = useSimulationStore((s) => s.ui);
  const scrollTo = useSimulationStore((s) => s.ui.scrollTo);
  const selectTask = useSimulationStore((s) => s.selectTask);

  const resources: Resource[] = simulation?.resources ?? baseline;

  const pxPerHour = 28;
  const rowHeight = 44;
  const labelWidth = 180;

  const horizonEnd = useMemo(() => {
    const maxEnd = Math.max(0, ...resources.flatMap((r) => r.tasks.map((t) => endHour(t))));
    return Math.max(24, Math.ceil(maxEnd + 1));
  }, [resources]);

  const timelineWidth = Math.max(900, horizonEnd * pxPerHour);

  const ghostByResourceId = useMemo(() => {
    const map = new Map<string, Task[]>();
    if (!simulation) return map;
    for (const r of simulation.resources) {
      for (const t of r.tasks) {
        if (t.type !== 'production') continue;
        if (t.baselineStart == null) continue;
        const ghostResource = t.baselineResourceId ?? t.resourceId;
        const list = map.get(ghostResource) ?? [];
        list.push(t);
        map.set(ghostResource, list);
      }
    }
    for (const list of map.values()) {
      list.sort((a, b) => (a.baselineStart as number) - (b.baselineStart as number));
    }
    return map;
  }, [simulation]);

  useEffect(() => {
    const target = scrollTo;
    if (!target) return;

    const elementId =
      target.kind === 'task' ? `gantt-task-${target.id}` : `gantt-resource-${target.id}`;

    const tryScroll = () => {
      const el = document.getElementById(elementId);
      if (!el) return false;
      el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' });
      return true;
    };

    if (tryScroll()) return;
    const handle = window.setTimeout(() => {
      tryScroll();
    }, 60);
    return () => window.clearTimeout(handle);
  }, [scrollTo]);

  const highlightedTasks = new Set(ui.highlightedTaskIds);
  const highlightedResources = new Set(ui.highlightedResourceIds);

  return (
    <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="flex items-center justify-between px-4 py-3">
        <div>
          <div className="text-xs font-medium uppercase tracking-wider text-slate-500">Diff Gantt</div>
          <div className="text-sm text-slate-600">Ghost (baseline) vs Active (simulation)</div>
        </div>
        <div className="text-xs text-slate-500">Scroll • Sticky labels • Rush stripes</div>
      </div>

      <div className="overflow-auto border-t border-slate-200" style={{ maxHeight: 520 }}>
        <div className="min-w-max">
          <div className="sticky top-0 z-20 flex border-b border-slate-200 bg-white">
            <div
              className="sticky left-0 z-30 flex items-center border-r border-slate-200 bg-white px-3 text-xs font-medium uppercase tracking-wider text-slate-500"
              style={{ width: labelWidth, height: 36 }}
            >
              Resource
            </div>
            <div className="relative" style={{ width: timelineWidth, height: 36 }}>
              {Array.from({ length: horizonEnd + 1 }).map((_, h) => {
                const major = h % 4 === 0;
                return (
                  <div
                    key={h}
                    className="absolute top-0 h-full border-l border-slate-100"
                    style={{
                      left: h * pxPerHour,
                      borderLeftColor: major ? 'rgb(226 232 240)' : 'rgb(241 245 249)',
                    }}
                  >
                    {major ? (
                      <div className="absolute left-1 top-1 text-xs tabular-nums text-slate-400">
                        {h}h
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </div>

          {resources.map((resource, rowIndex) => {
            const rowHighlighted = highlightedResources.has(resource.id);
            const ghostTasks = ghostByResourceId.get(resource.id) ?? [];
            return (
              <div
                key={resource.id}
                id={`gantt-resource-${resource.id}`}
                className="flex border-b border-slate-100"
                style={{ height: rowHeight }}
              >
                <div
                  className={`sticky left-0 z-10 flex items-center gap-2 border-r border-slate-200 px-3 text-sm ${
                    rowHighlighted ? 'bg-amber-50' : 'bg-white'
                  }`}
                  style={{ width: labelWidth, height: rowHeight }}
                >
                  <div className="font-medium text-slate-900">{resource.name}</div>
                  <div className="text-xs text-slate-500">{resource.group}</div>
                </div>

                <div
                  className="relative"
                  style={{
                    width: timelineWidth,
                    height: rowHeight,
                    background:
                      rowIndex % 2 === 0 ? 'linear-gradient(#fff,#fff)' : 'linear-gradient(rgb(248 250 252),rgb(248 250 252))',
                  }}
                >
                  {Array.from({ length: horizonEnd + 1 }).map((_, h) => (
                    <div
                      key={h}
                      className="absolute top-0 h-full border-l border-slate-100"
                      style={{ left: h * pxPerHour }}
                    />
                  ))}

                  {ghostTasks.map((t) => {
                    const left = (t.baselineStart as number) * pxPerHour;
                    const width = Math.max(6, t.duration * pxPerHour);
                    return (
                      <div
                        key={`ghost:${t.id}`}
                        className="absolute top-2 z-0 h-9 overflow-hidden rounded-md border border-dashed border-slate-300 bg-slate-50 opacity-60"
                        style={{ left, width }}
                        title={`Baseline • ${taskTitle(t)}`}
                      />
                    );
                  })}

                  {resource.tasks.map((task) => {
                    const left = task.startHour * pxPerHour;
                    const width = Math.max(6, task.duration * pxPerHour);
                    const isSelected = ui.selectedTaskId === task.id;
                    const isHighlighted = highlightedTasks.has(task.id);

                    if (task.type === 'setup') {
                      return (
                        <div
                          key={task.id}
                          className="absolute top-3 z-10 h-7 overflow-hidden rounded-md bg-slate-200 px-2 text-xs leading-7 text-slate-600"
                          style={{ left, width }}
                          title={taskTitle(task)}
                        >
                          Setup
                        </div>
                      );
                    }

                    const base = statusColor(task.status);
                    const highlightRing = isSelected || isHighlighted ? 'ring-2 ring-amber-400' : '';
                    const rushStyle =
                      task.isRush
                        ? {
                            backgroundColor: 'rgb(245 158 11)',
                            backgroundImage:
                              'repeating-linear-gradient(45deg, rgba(255,255,255,0.35) 0, rgba(255,255,255,0.35) 6px, rgba(255,255,255,0) 6px, rgba(255,255,255,0) 12px)',
                          }
                        : undefined;

                    return (
                      <button
                        key={task.id}
                        id={`gantt-task-${task.id}`}
                        type="button"
                        onClick={() => selectTask(task.id)}
                        className={`absolute top-2 z-20 flex h-9 items-center gap-1 overflow-hidden rounded-md px-2 text-left text-xs font-medium text-white shadow-sm ${task.isRush ? '' : base} ${highlightRing}`}
                        style={{
                          left: clamp(left, 0, timelineWidth),
                          width: clamp(width, 6, timelineWidth),
                          ...rushStyle,
                        }}
                        title={taskTitle(task)}
                      >
                        {task.isLocked ? <LockIcon className="h-3.5 w-3.5 text-white/90" /> : null}
                        <span className="truncate">
                          {task.orderId ?? task.id}
                          {task.productCode ? ` · ${task.productCode}` : ''}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
