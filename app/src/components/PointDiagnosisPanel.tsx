import { useEffect, useMemo, useRef, useState } from 'react';
import { Bot, ChevronDown, DoorOpen, Download, Sparkles } from 'lucide-react';
import { queryAIAdvisor, type ExternalLLMConfig } from '../engine/aiAdvisor';
import { downloadPointDiagnosis } from '../engine/exportPointDiagnosis';
import { diagnosePoint, POINT_REPORT_SCOPE, pointAdvisorBrief, type PointDiagnosis } from '../engine/pointAdvisor';
import { BASELINE_PARAMS, runSimulation, type StoreComparison } from '../engine/simulation';
import type { TrafficProfile } from '../data/parkPlanning';

interface Props {
  comparison: StoreComparison;
  viewMode: 'baseline' | 'simulated';
  trafficProfile: TrafficProfile;
  llmConfig: ExternalLLMConfig;
  onEnter?: () => void;
}

interface ModelRequest {
  report: PointDiagnosis;
  status: 'loading' | 'error' | 'done';
  text?: string;
}

export function PointDiagnosisPanel({ comparison, viewMode, trafficProfile, llmConfig, onEnter }: Props) {
  const [expanded, setExpanded] = useState(false);
  const [modelRequest, setModelRequest] = useState<ModelRequest>();
  const requestRef = useRef<AbortController | null>(null);
  const { store, currentBaseline, currentSimulated } = comparison;
  const visibleMetrics = viewMode === 'baseline' ? currentBaseline : currentSimulated;
  const report = useMemo(() => diagnosePoint(store, visibleMetrics.hour, {
    metrics: visibleMetrics,
    label: viewMode === 'baseline' ? '当前基准' : '当前推演',
  }, trafficProfile), [store, visibleMetrics, viewMode, trafficProfile]);

  useEffect(() => () => requestRef.current?.abort(), [report, llmConfig]);

  if (!report) return null;

  const model = modelRequest?.report === report ? modelRequest : undefined;
  const modelNote = model?.status === 'done' ? model.text : undefined;
  const canUseModel = Boolean(llmConfig.apiKey.trim() && llmConfig.endpoint.trim());

  async function requestModel(currentReport: PointDiagnosis) {
    requestRef.current?.abort();
    const controller = new AbortController();
    requestRef.current = controller;
    setModelRequest({ report: currentReport, status: 'loading' });
    const result = await queryAIAdvisor(
      pointAdvisorBrief(currentReport),
      runSimulation(currentReport.hour, BASELINE_PARAMS, trafficProfile),
      llmConfig,
      AbortSignal.any([controller.signal, AbortSignal.timeout(12_000)]),
    );
    if (!controller.signal.aborted) {
      setModelRequest(result.source === 'llm'
        ? { report: currentReport, status: 'done', text: result.answer }
        : { report: currentReport, status: 'error' });
    }
  }

  return (
    <aside
      aria-label="AI 点位诊断"
      className="pointer-events-auto absolute bottom-20 left-1/2 z-30 w-[calc(100%_-_1.5rem)] max-w-xl -translate-x-1/2 rounded-xl border border-cyan-400/45 bg-slate-950/95 text-left shadow-2xl backdrop-blur-md"
    >
      <div className="flex items-start justify-between gap-2 px-3 pt-3 sm:px-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold text-cyan-300">
            <Bot aria-hidden="true" className="size-3.5" /> AI 点位诊断
            <span className="text-slate-400">· {report.zone} · 模拟</span>
          </div>
          <h2 className="mt-0.5 text-sm font-bold text-white">{store.code} · {store.name}</h2>
        </div>
        {onEnter && <button
          type="button"
          onClick={onEnter}
          title={store.isLandmark ? '参观 [E]' : '推门进店体验 [E]'}
          className="flex shrink-0 items-center gap-1 rounded-md border border-amber-500/45 px-2 py-1.5 text-[11px] font-semibold text-amber-200 hover:bg-amber-500/20"
        >
          <DoorOpen aria-hidden="true" className="size-3.5" /> {store.isLandmark ? '参观' : '进店'} [E]
        </button>}
      </div>
      <div className="px-3 pt-1 sm:px-4">
        <p className="text-[11px] text-cyan-100">{report.summary}</p>
        <p className="mt-1 text-xs leading-relaxed text-slate-300"><span className="font-semibold text-amber-200">痛点假设</span> · {report.pain}</p>
      </div>

      {expanded && (
        <div id="point-diagnosis-details" className="mt-2 max-h-[min(42vh,24rem)] space-y-3 overflow-y-auto overscroll-contain border-t border-slate-800 px-3 pt-3 text-xs leading-relaxed text-slate-300 sm:px-4">
          <dl className="grid gap-2 sm:grid-cols-2">
            {report.dimensions.map(({ label, detail }) => (
              <div key={label} className="rounded-lg border border-slate-800 bg-slate-900/60 px-2.5 py-2">
                <dt className="font-semibold text-cyan-200">{label}</dt>
                <dd>{detail}</dd>
              </div>
            ))}
          </dl>
          <section>
            <h3 className="font-semibold text-cyan-200">优先行动</h3>
            <ol className="mt-0.5 list-decimal space-y-0.5 pl-4">
              {report.actions.map((action) => <li key={action}>{action}</li>)}
            </ol>
          </section>
          <section>
            <h3 className="font-semibold text-cyan-200">方案推演</h3>
            <p>{report.scenario}</p>
            <p className="text-slate-400">{report.scenarioNote}</p>
            <table className="mt-1 w-full text-left tabular-nums">
              <thead className="text-slate-400"><tr><th scope="col">指标</th><th scope="col">基准</th><th scope="col">建议方案</th></tr></thead>
              <tbody>
                {report.metrics.map(({ label, before, after }) => (
                  <tr key={label} className="border-t border-slate-800">
                    <th scope="row" className="py-0.5 pr-2 font-normal">{label}</th>
                    <td className="pr-2">{before}</td><td className="text-emerald-200">{after}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
          <section>
            <h3 className="font-semibold text-cyan-200">现场验证</h3>
            <p>{report.validation}</p>
          </section>
          {canUseModel && (
            <div className="border-t border-slate-800 pt-2">
              <button
                type="button"
                onClick={() => requestModel(report)}
                disabled={model?.status === 'loading'}
                className="inline-flex items-center gap-1 rounded-md border border-violet-500/45 px-2 py-1 font-semibold text-violet-200 hover:bg-violet-500/15 disabled:opacity-50"
              >
                <Sparkles aria-hidden="true" className="size-3.5" />
                {model?.status === 'loading' ? '模型补充中…' : '请外部模型补充建议'}
              </button>
              {model?.status === 'error' && <p role="status" className="mt-1 text-amber-200">外部模型暂未返回，仍可导出离线诊断。</p>}
              {modelNote && <p className="mt-1 whitespace-pre-wrap break-words">{modelNote}</p>}
            </div>
          )}
          <p className="pb-2 text-[11px] text-slate-400">{POINT_REPORT_SCOPE}</p>
        </div>
      )}

      <div className="mt-2 flex flex-wrap justify-between gap-1 border-t border-slate-800 px-3 py-2 sm:px-4">
        <button
          type="button"
          aria-expanded={expanded}
          aria-controls={expanded ? 'point-diagnosis-details' : undefined}
          onClick={() => setExpanded(!expanded)}
          className="flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold text-cyan-200 hover:bg-cyan-400/10"
        >
          <ChevronDown aria-hidden="true" className={`size-3.5 ${expanded ? 'rotate-180' : ''}`} />
          {expanded ? '收起完整方案' : '查看完整方案'}
        </button>
        <button
          type="button"
          onClick={() => downloadPointDiagnosis(report, modelNote)}
          className="flex items-center gap-1 rounded-md bg-cyan-200 px-2.5 py-1 text-xs font-bold text-cyan-950 hover:bg-cyan-100"
        >
          <Download aria-hidden="true" className="size-3.5" /> 导出诊断报告
        </button>
      </div>
    </aside>
  );
}
