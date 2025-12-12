'use client';

import { useSimulationStore } from '@/store/useSimulationStore';

export function ImpactList() {
  const simulation = useSimulationStore((s) => s.simulation);
  const ui = useSimulationStore((s) => s.ui);
  const focusEvidence = useSimulationStore((s) => s.focusEvidence);

  const impacted = simulation?.impactedOrders ?? [];

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex items-center justify-between">
        <div className="text-xs font-medium uppercase tracking-wider text-slate-500">Impact List</div>
        <div className="text-xs text-slate-500">{impacted.length ? `${impacted.length} items` : '—'}</div>
      </div>

      <div className="mt-4 space-y-2">
        {ui.isSimulating ? (
          <div className="space-y-2">
            <div className="h-12 animate-pulse rounded-lg bg-slate-100" />
            <div className="h-12 animate-pulse rounded-lg bg-slate-100" />
            <div className="h-12 animate-pulse rounded-lg bg-slate-100" />
          </div>
        ) : impacted.length ? (
          impacted.map((o) => (
            <button
              key={o.orderId}
              type="button"
              onClick={() => focusEvidence({ taskIds: o.evidence?.taskIds, resourceIds: o.evidence?.resourceIds })}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-left hover:bg-slate-50"
              title="Click to highlight related tasks/resources"
            >
              <div className="flex items-center justify-between">
                <div className="text-sm font-medium text-slate-900">{o.orderId}</div>
                <div className="text-sm tabular-nums text-red-600">+{o.delayDays}d</div>
              </div>
              <div className="mt-1 text-sm text-slate-600">{o.reason}</div>
            </button>
          ))
        ) : (
          <div className="text-sm text-slate-600">Run 后会生成受影响订单清单。</div>
        )}
      </div>
    </div>
  );
}

