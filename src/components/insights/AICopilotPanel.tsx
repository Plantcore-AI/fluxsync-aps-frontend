'use client';

import { useMemo, useState } from 'react';

import type { AiAnswer, AiCitation, AiIntent } from '@/lib/ai/AIAdapter';
import { useSimulationStore } from '@/store/useSimulationStore';

function CitationButton(props: { citation: AiCitation; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={props.onClick}
      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-left text-sm text-slate-700 hover:bg-slate-50"
      title="Click to highlight & scroll"
    >
      {props.citation.label}
    </button>
  );
}

function AnswerBlock(props: { answer: AiAnswer; onCitationClick: (c: AiCitation) => void }) {
  return (
    <div className="mt-2 space-y-3">
      <div className="text-sm font-medium text-slate-900">{props.answer.summary}</div>

      {props.answer.bullets?.length ? (
        <div>
          <div className="text-xs font-medium uppercase tracking-wider text-slate-500">Notes</div>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-700">
            {props.answer.bullets.map((b) => (
              <li key={b}>{b}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {props.answer.tradeoffs?.length ? (
        <div>
          <div className="text-xs font-medium uppercase tracking-wider text-slate-500">Tradeoffs</div>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-700">
            {props.answer.tradeoffs.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {props.answer.citations?.length ? (
        <div className="space-y-2">
          <div className="text-xs font-medium uppercase tracking-wider text-slate-500">Citations</div>
          {props.answer.citations.map((c) => (
            <CitationButton key={c.label} citation={c} onClick={() => props.onCitationClick(c)} />
          ))}
        </div>
      ) : null}

      {props.answer.suggestedControls ? (
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700">
          <div className="text-xs font-medium uppercase tracking-wider text-slate-500">Suggested Controls</div>
          <div className="mt-2 grid grid-cols-2 gap-2 text-sm">
            {props.answer.suggestedControls.strategy ? (
              <div>
                <span className="text-slate-500">strategy:</span> {props.answer.suggestedControls.strategy}
              </div>
            ) : null}
            {props.answer.suggestedControls.bufferPercent != null ? (
              <div>
                <span className="text-slate-500">bufferPercent:</span> {props.answer.suggestedControls.bufferPercent}%
              </div>
            ) : null}
            {props.answer.suggestedControls.lockVip != null ? (
              <div>
                <span className="text-slate-500">lockVip:</span> {String(props.answer.suggestedControls.lockVip)}
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function AICopilotPanel() {
  const ai = useSimulationStore((s) => s.ai);
  const ui = useSimulationStore((s) => s.ui);
  const askAi = useSimulationStore((s) => s.askAi);
  const focusEvidence = useSimulationStore((s) => s.focusEvidence);

  const [question, setQuestion] = useState('');

  const chips = useMemo(
    () =>
      [
        { label: '为什么这些订单延期？', intent: 'explain_delays' as const },
        { label: '如何不影响 VIP 也能插单？', intent: 'suggest_plan' as const },
        { label: '怎么把换线降到最低？', intent: 'summarize_tradeoffs' as const },
        { label: '哪个资源是瓶颈，为什么？', intent: 'explain_bottleneck' as const },
      ] satisfies Array<{ label: string; intent: AiIntent }>,
    [],
  );

  const onSend = async () => {
    const trimmed = question.trim();
    if (!trimmed) return;
    setQuestion('');
    await askAi({ intent: 'custom', question: trimmed });
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex items-center justify-between">
        <div className="text-xs font-medium uppercase tracking-wider text-slate-500">AI Copilot</div>
        <div className="text-xs text-slate-500">{ai.isGenerating ? 'Generating…' : 'Fake adapter'}</div>
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        {chips.map((c) => (
          <button
            key={c.intent}
            type="button"
            className="rounded-full border border-slate-200 bg-white px-3 py-1 text-sm hover:bg-slate-50 disabled:opacity-50"
            onClick={() => askAi({ intent: c.intent })}
            disabled={ai.isGenerating || ui.isSimulating}
          >
            {c.label}
          </button>
        ))}
      </div>

      <div className="mt-4 flex gap-2">
        <input
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Ask AI about this plan..."
          className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500"
          disabled={ai.isGenerating}
        />
        <button
          type="button"
          onClick={() => onSend()}
          className="rounded-lg bg-blue-600 px-3 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          disabled={ai.isGenerating || !question.trim()}
        >
          Send
        </button>
      </div>

      <div className="mt-4 space-y-3">
        {ai.messages.length ? (
          ai.messages.slice(-8).map((m) => (
            <div
              key={m.id}
              className={`rounded-xl border p-3 ${
                m.role === 'user' ? 'border-blue-100 bg-blue-50/40' : 'border-slate-200 bg-slate-50'
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="text-xs font-medium uppercase tracking-wider text-slate-500">
                  {m.role} · {m.intent}
                </div>
                <div className="text-xs text-slate-400">{new Date(m.createdAt).toLocaleTimeString()}</div>
              </div>

              {m.text ? <div className="mt-1 text-sm text-slate-700">{m.text}</div> : null}

              {m.answer ? (
                <AnswerBlock
                  answer={m.answer}
                  onCitationClick={(c) => focusEvidence({ taskIds: c.taskIds, resourceIds: c.resourceIds })}
                />
              ) : null}
            </div>
          ))
        ) : (
          <div className="text-sm text-slate-600">先 Run 仿真，再点 chips 获取带证据引用的解释。</div>
        )}
      </div>
    </div>
  );
}

