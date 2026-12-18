import {
  Bot,
  Building2,
  Navigation,
  ShieldAlert,
  Sparkles,
  Trees,
} from 'lucide-react';
import { LoadingState } from '../components/LoadingState';
import type {
  AIAdvisorResponse,
  ComparisonResultResponse,
  PageId,
  SimulationResultResponse,
} from '../types';

interface AIAdvisorProps {
  activeSimulation: SimulationResultResponse | null;
  activeComparison: ComparisonResultResponse | null;
  aiAdvice: AIAdvisorResponse | null;
  onGenerateAdvice: () => void;
  busyAction: string | null;
  onNavigate: (page: PageId) => void;
}

export function AIAdvisor({
  activeSimulation,
  activeComparison,
  aiAdvice,
  onGenerateAdvice,
  busyAction,
  onNavigate,
}: AIAdvisorProps) {
  const sim = activeSimulation ?? activeComparison?.plan_a.simulation ?? null;

  const summaryPillars = [
    {
      title: 'Social Exposure',
      icon: Building2,
      tone: 'text-amber-700 bg-amber-50',
      status: sim
        ? `${sim.social.affected_buildings} buildings (${Math.round(sim.social.affected_building_area_sqm).toLocaleString()} m²)`
        : 'Awaiting simulation output',
    },
    {
      title: 'Mobility',
      icon: Navigation,
      tone: 'text-blue-600 bg-blue-50',
      status: sim
        ? `${sim.mobility.proposed_station_count} stations · ${sim.mobility.buffer_distance_m}m buffer`
        : 'Awaiting 500m proximity output',
    },
    {
      title: 'Environment',
      icon: Trees,
      tone: 'text-emerald-700 bg-emerald-50',
      status: sim
        ? `${sim.environment.green_area_affected_percentage.toFixed(2)}% green cover`
        : 'Awaiting green-space & waterbody output',
    },
    {
      title: 'Hazards',
      icon: ShieldAlert,
      tone: 'text-red-700 bg-red-50',
      status: sim
        ? sim.hazards.status === 'available'
          ? `${Math.round(sim.hazards.affected_area_sqm ?? 0).toLocaleString()} m²`
          : 'Unavailable (reported honestly)'
        : 'Awaiting verified hazard status',
    },
  ];

  const hasContext = Boolean(activeSimulation || activeComparison);

  return (
    <div className="space-y-6">
      {/* AI Overview & Trigger */}
      <section
        aria-label="AI advisor overview"
        className="bg-white border border-slate-200 rounded-xl p-6 shadow-xs flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4"
      >
        <div className="space-y-1.5 max-w-3xl">
          <div className="flex items-center gap-2 text-blue-700 text-xs font-semibold">
            <Bot className="w-4 h-4" />
            <span>Evidence-Grounded Mitigation Engine (Gemini via FastAPI)</span>
          </div>
          <h2 className="text-base font-bold text-slate-900">
            {sim
              ? `Mitigation Analysis for "${sim.proposal_name}"`
              : 'Mitigation Recommendations Derived Strictly From PostGIS Results'}
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
            Gemini receives only calculated spatial metrics, explicit unavailability flags, and documented study assumptions from the FastAPI backend—never inventing measurements.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            disabled={busyAction === 'ai_advisor'}
            onClick={onGenerateAdvice}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 disabled:opacity-50 transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
          >
            <Sparkles className="w-4 h-4" />
            <span>
              {busyAction === 'ai_advisor'
                ? 'Generating Recommendations...'
                : 'Generate Recommendations'}
            </span>
          </button>
        </div>
      </section>

      {/* Impact Summary Grid */}
      <section aria-label="Simulation impact summary inputs" className="space-y-3">
        <h2 className="text-base font-semibold text-slate-900">Input Impact Summary</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {summaryPillars.map((pillar) => {
            const Icon = pillar.icon;
            return (
              <div
                key={pillar.title}
                className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs flex items-start gap-3"
              >
                <div
                  className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${pillar.tone}`}
                >
                  <Icon className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-semibold text-slate-900">{pillar.title}</h3>
                  <p className="text-xs text-slate-600 mt-1">{pillar.status}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Recommendations Layout */}
      <section
        aria-label="Mitigation recommendations"
        className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-4"
      >
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Mitigation Recommendations
          </h2>
          <p className="text-xs text-slate-600">
            Structured planning guidance anchored directly to calculated spatial outputs.
          </p>
        </div>

        {aiAdvice ? (
          <div className="space-y-4">
            <div className="rounded-xl bg-blue-50/70 border border-blue-200 p-4 text-xs sm:text-sm text-slate-800 leading-relaxed">
              <p className="font-semibold text-blue-900 mb-1">Executive Synthesis</p>
              <p>{aiAdvice.summary}</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {aiAdvice.recommendations.map((rec, idx) => (
                <article
                  key={`${rec.title}-${idx}`}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2.5 text-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-sm font-bold text-slate-900">{rec.title}</h3>
                    <span className="text-[11px] font-semibold uppercase tracking-wide text-blue-700 shrink-0">
                      {rec.related_metric}
                    </span>
                  </div>
                  <p className="text-slate-700 leading-relaxed">{rec.reason}</p>
                  <div className="rounded-lg bg-white border border-slate-200 p-2.5 space-y-1">
                    <p className="font-semibold text-slate-800">Supporting Evidence</p>
                    <p className="text-slate-600 font-mono-tabular">{rec.supporting_evidence}</p>
                  </div>
                  <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-2.5 space-y-1">
                    <p className="font-semibold text-emerald-900">Suggested Mitigation Action</p>
                    <p className="text-emerald-900/90">{rec.suggested_action}</p>
                  </div>
                </article>
              ))}
            </div>

            {aiAdvice.limitations.length > 0 && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900 space-y-1">
                <p className="font-semibold">AI-Cited Data Limitations</p>
                <ul className="list-disc pl-4 space-y-0.5">
                  {aiAdvice.limitations.map((lim) => (
                    <li key={lim}>{lim}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        ) : (
          <LoadingState
            variant="pending"
            icon={Bot}
            title={
              hasContext
                ? 'Ready to Generate Grounded Recommendations'
                : 'No Simulation Context Selected Yet'
            }
            description={
              hasContext
                ? 'Click Generate Recommendations above to send the active PostGIS simulation or Plan A/B comparison to Gemini through the FastAPI backend.'
                : 'Run a spatial simulation from Urban Map or Scenario Library first, then generate Gemini mitigation recommendations.'
            }
            actionLabel={hasContext ? undefined : 'Open Scenario Library'}
            onAction={hasContext ? undefined : () => onNavigate('scenarios')}
          />
        )}
      </section>

      {/* Data Limitations & Assumptions */}
      <section
        aria-label="Data limitations and assumptions"
        className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-3"
      >
        <h2 className="text-base font-semibold text-slate-900">
          Data Limitations &amp; Analysis Guardrails
        </h2>
        <ul className="space-y-2 text-xs text-slate-600 list-disc pl-5">
          <li>
            <strong>Missing Datasets:</strong> Verified flood-susceptibility and local hazard layers are checked explicitly; unavailable layers are reported honestly rather than substituted with zero.
          </li>
          <li>
            <strong>Waterbody Proximity vs. Flood Risk:</strong> Proximity to lakes or drainage features is treated as environmental sensitivity and never equated with confirmed flood hazard exposure.
          </li>
          <li>
            <strong>Preliminary Estimates Only:</strong> 500m mobility buffers and population overlaps represent early-stage spatial planning estimates, not regulatory clearance or engineering sign-off.
          </li>
        </ul>
      </section>
    </div>
  );
}
