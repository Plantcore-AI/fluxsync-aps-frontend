'use client';

import { useState } from 'react';

import { HeatmapGrid } from '@/components/canvas/HeatmapGrid';
import { SimulationGanttChart } from '@/components/canvas/SimulationGanttChart';
import { AICopilotPanel } from '@/components/insights/AICopilotPanel';
import { ImpactList } from '@/components/insights/ImpactList';
import { KpiCards } from '@/components/kpi/KpiCards';
import { useSimulationStore } from '@/store/useSimulationStore';

export function AppShell() {
  const mode = useSimulationStore((s) => s.mode);
  const scenario = useSimulationStore((s) => s.scenario);
  const controls = useSimulationStore((s) => s.controls);
  const simulation = useSimulationStore((s) => s.simulation);
  const ui = useSimulationStore((s) => s.ui);
  const ai = useSimulationStore((s) => s.ai);

  const setMode = useSimulationStore((s) => s.setMode);
  const setScenario = useSimulationStore((s) => s.setScenario);
  const setControls = useSimulationStore((s) => s.setControls);
  const setFrozenWindow = useSimulationStore((s) => s.setFrozenWindow);
  const run = useSimulationStore((s) => s.run);
  const reset = useSimulationStore((s) => s.reset);
  const recommendPlan = useSimulationStore((s) => s.recommendPlan);
  const exportReport = useSimulationStore((s) => s.exportReport);
  const clearFocus = useSimulationStore((s) => s.clearFocus);

  const metrics = simulation?.metrics;
  const metricsDelta = simulation?.metricsDelta;

  const sandboxClasses =
    mode === 'sandbox' ? 'ring-2 ring-amber-400 ring-offset-0' : 'ring-0';

  const [frozenStart, setFrozenStart] = useState<string>('');
  const [frozenEnd, setFrozenEnd] = useState<string>('');

  return (
    <div className={`min-h-screen bg-gradient-to-br from-slate-50 via-white to-blue-50 text-slate-900 ${sandboxClasses}`}>
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/80 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-xl bg-blue-600" />
            <div>
              <div className="text-sm font-semibold">FluxSync APS</div>
              <div className="text-xs text-slate-500">AI-driven Scheduling Decision Center (Demo)</div>
            </div>
            {mode === 'sandbox' ? (
              <div className="ml-2 rounded-full border border-amber-300 bg-amber-50 px-3 py-1 text-xs font-medium text-amber-700">
                Sandbox Mode
              </div>
            ) : null}
          </div>

          <div className="flex items-center gap-3">
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <span className="text-xs font-medium uppercase tracking-wider text-slate-500">Mode</span>
              <select
                className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-sm"
                value={mode}
                onChange={(e) => setMode(e.target.value as typeof mode)}
              >
                <option value="production">production</option>
                <option value="sandbox">sandbox</option>
              </select>
            </label>

            <label className="flex items-center gap-2 text-sm text-slate-700">
              <span className="text-xs font-medium uppercase tracking-wider text-slate-500">Scenario</span>
              <select
                className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-sm"
                value={scenario}
                onChange={(e) => setScenario(e.target.value as typeof scenario)}
              >
                <option value="rush">rush</option>
                <option value="breakdown">breakdown</option>
                <option value="materialDelay">materialDelay</option>
              </select>
            </label>

            <button
              type="button"
              onClick={() => run()}
              className="rounded-full bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
              disabled={ui.isSimulating}
            >
              {ui.isSimulating ? 'Running...' : 'Run'}
            </button>
            <button
              type="button"
              onClick={() => reset()}
              className="rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              disabled={ui.isSimulating}
            >
              Reset
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-4 py-6">
        <div className="grid grid-cols-12 gap-4">
          <aside className="col-span-12 space-y-4 md:col-span-3">
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="text-xs font-medium uppercase tracking-wider text-slate-500">Controls</div>
              <div className="mt-4 space-y-4">
                <label className="block">
                  <div className="text-sm font-medium text-slate-700">Strategy</div>
                  <select
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
                    value={controls.strategy}
                    onChange={(e) => setControls({ strategy: e.target.value as typeof controls.strategy })}
                  >
                    <option value="FIFO">FIFO</option>
                    <option value="MIN_SETUP">MIN_SETUP</option>
                    <option value="AI_OPT">AI_OPT</option>
                  </select>
                </label>

                <label className="block">
                  <div className="flex items-center justify-between">
                    <div className="text-sm font-medium text-slate-700">Buffer Percent</div>
                    <div className="text-sm tabular-nums text-slate-600">{controls.bufferPercent}%</div>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={20}
                    step={1}
                    className="mt-2 w-full"
                    value={controls.bufferPercent}
                    onChange={(e) => setControls({ bufferPercent: Number(e.target.value) })}
                  />
                </label>

                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    className="h-4 w-4 rounded border-slate-300"
                    checked={controls.lockVip}
                    onChange={(e) => setControls({ lockVip: e.target.checked })}
                  />
                  <div className="text-sm text-slate-700">Lock VIP</div>
                </label>

                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <div className="text-xs font-medium uppercase tracking-wider text-slate-500">Frozen Zone (hours)</div>
                  <div className="mt-2 flex gap-2">
                    <input
                      value={frozenStart}
                      onChange={(e) => setFrozenStart(e.target.value)}
                      placeholder="start"
                      className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1 text-sm"
                    />
                    <input
                      value={frozenEnd}
                      onChange={(e) => setFrozenEnd(e.target.value)}
                      placeholder="end"
                      className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1 text-sm"
                    />
                  </div>
                  <div className="mt-2 flex gap-2">
                    <button
                      type="button"
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm hover:bg-slate-50"
                      onClick={() => {
                        const start = Number(frozenStart);
                        const end = Number(frozenEnd);
                        if (Number.isFinite(start) && Number.isFinite(end) && end > start) {
                          setFrozenWindow({ startHour: start, endHour: end });
                        }
                      }}
                      disabled={ui.isSimulating}
                    >
                      Apply
                    </button>
                    <button
                      type="button"
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm hover:bg-slate-50"
                      onClick={() => {
                        setFrozenStart('');
                        setFrozenEnd('');
                        setFrozenWindow(undefined);
                      }}
                      disabled={ui.isSimulating}
                    >
                      Clear
                    </button>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => recommendPlan()}
                  className="w-full rounded-full bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                  disabled={ui.isSimulating || ai.isGenerating}
                >
                  AI Recommend Plan
                </button>
              </div>
            </div>

            {ui.error ? (
              <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{ui.error}</div>
            ) : null}

            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="text-xs font-medium uppercase tracking-wider text-slate-500">Actions</div>
              <div className="mt-3 space-y-2">
                <button
                  type="button"
                  onClick={() => exportReport()}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                  disabled={ui.isSimulating}
                >
                  Generate Report
                </button>
                <button
                  type="button"
                  onClick={() => clearFocus()}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 hover:bg-slate-50"
                >
                  Clear Highlights
                </button>
                <button
                  type="button"
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-400"
                  disabled
                >
                  Dispatch Schedule (Mock)
                </button>
              </div>
            </div>
          </aside>

          <main className="col-span-12 space-y-4 md:col-span-6">
            <KpiCards metrics={metrics ?? null} metricsDelta={metricsDelta} isLoading={ui.isSimulating} />
            <SimulationGanttChart />
            <HeatmapGrid />
          </main>

          <section className="col-span-12 space-y-4 md:col-span-3">
            <ImpactList />
            <AICopilotPanel />
          </section>
        </div>
      </div>
    </div>
  );
}
