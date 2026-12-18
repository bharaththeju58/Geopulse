
import { AlertCircle, ArrowRight, Bot, GitCompare, Scale } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { LoadingState } from '../components/LoadingState';
import { MapView } from '../components/MapView';
import type {
  ComparisonResultResponse,
  PageId,
  SavedProposal,
} from '../types';

interface ComparisonProps {
  savedProposals: SavedProposal[];
  activeComparison: ComparisonResultResponse | null;
  onCompareProposals: (planAId: string, planBId: string) => Promise<void>;
  busyAction: string | null;
  onNavigate: (page: PageId) => void;
}

const EMPTY_COMPARE_CHART = [
  { metric: 'Buildings', planA: 0, planB: 0 },
  { metric: 'Pop. Exposure', planA: 0, planB: 0 },
  { metric: 'Access Gain', planA: 0, planB: 0 },
  { metric: 'Green Overlap', planA: 0, planB: 0 },
];

export function Comparison({
  savedProposals,
  activeComparison,
  onCompareProposals,
  busyAction,
  onNavigate,
}: ComparisonProps) {
  const [planAId, setPlanAId] = useState(
    activeComparison?.plan_a.proposal_id ?? savedProposals[0]?.id ?? '',
  );

  const [planBId, setPlanBId] = useState(
    activeComparison?.plan_b.proposal_id ?? savedProposals[1]?.id ?? '',
  );

  const [validationMsg, setValidationMsg] = useState<string | null>(null);

  // Update selections only when a new comparison is loaded.
  // Do not automatically restore selections after Cancel.
  useEffect(() => {
    if (activeComparison) {
      setPlanAId(activeComparison.plan_a.proposal_id);
      setPlanBId(activeComparison.plan_b.proposal_id);
    }
  }, [activeComparison]);

  const planAProposal = savedProposals.find(
    (p) => p.id === planAId,
  );

  const planBProposal = savedProposals.find(
    (p) => p.id === planBId,
  );

  const handleCompare = async () => {
    if (!planAId || !planBId) {
      setValidationMsg('Please select both Plan A and Plan B proposals.');
      return;
    }

    if (planAId === planBId) {
      setValidationMsg('Please select two different proposals.');
      return;
    }

    setValidationMsg(null);
    await onCompareProposals(planAId, planBId);
  };

  const chartData = activeComparison
    ? activeComparison.metrics
        .filter((m) => m.plan_a !== null || m.plan_b !== null)
        .slice(0, 4)
        .map((m) => ({
          metric: m.label.replace('Potentially ', '').slice(0, 18),
          planA: m.plan_a ?? 0,
          planB: m.plan_b ?? 0,
        }))
    : EMPTY_COMPARE_CHART;

  return (
    <div className="space-y-6">

      {/* Proposal Selection */}
      <section
        aria-label="Proposal comparison selector"
        className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-4"
      >
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">

          {/* Plan A */}
          <div className="space-y-1.5">
            <label
              htmlFor="plan-a-select"
              className="block text-xs font-semibold text-slate-800"
            >
              Plan A Proposal
            </label>

            <select
              id="plan-a-select"
              value={planAId}
              onChange={(e) => {
                setPlanAId(e.target.value);
                setValidationMsg(null);
              }}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              <option value="">-- Cancel / Clear Selection --</option>

              {savedProposals.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.name}
                </option>
              ))}
            </select>
          </div>

          {/* Plan B */}
          <div className="space-y-1.5">
            <label
              htmlFor="plan-b-select"
              className="block text-xs font-semibold text-slate-800"
            >
              Plan B Proposal
            </label>

            <select
              id="plan-b-select"
              value={planBId}
              onChange={(e) => {
                setPlanBId(e.target.value);
                setValidationMsg(null);
              }}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              <option value="">-- Cancel / Clear Selection --</option>

              {savedProposals.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.name}
                </option>
              ))}
            </select>
          </div>

          {/* Compare Button */}
          <div>
            <button
              type="button"
              disabled={busyAction === 'compare_plans'}
              onClick={() => void handleCompare()}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 disabled:opacity-50 transition-colors whitespace-nowrap"
            >
              <GitCompare className="w-4 h-4" />
              <span>
                {busyAction === 'compare_plans'
                  ? 'Comparing...'
                  : 'Compare Plans'}
              </span>
            </button>
          </div>
        </div>

        {validationMsg && (
          <div
            role="status"
            className="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900 flex items-start gap-2"
          >
            <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <span>{validationMsg}</span>
          </div>
        )}
      </section>

      {/* Comparison Results */}
      {!activeComparison ? (
        <LoadingState
          variant="pending"
          icon={GitCompare}
          title="No Plan Comparison Executed Yet"
          description="Select two saved proposals above or run a Scenario Plan A vs Plan B comparison from the Scenario Library."
          actionLabel="Explore Scenarios"
          onAction={() => onNavigate('scenarios')}
        />
      ) : (
        <section
          aria-label="Comparison metrics breakdown"
          className="space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-slate-900">
              Side-by-Side Metric Comparison
            </h2>

            <span className="text-xs text-slate-500">
              {activeComparison.plan_a.proposal_name} vs{' '}
              {activeComparison.plan_b.proposal_name}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {activeComparison.metrics.map((metric) => (
              <article
                key={metric.key}
                className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-sm font-semibold text-slate-900">
                    {metric.label}
                  </h3>

                  <span className="text-[11px] text-slate-500 font-mono-tabular">
                    {metric.unit}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="rounded-lg bg-slate-50 border border-slate-200 p-2.5">
                    <p className="text-[11px] font-medium text-blue-700">
                      Plan A
                    </p>
                    <p className="font-mono-tabular font-semibold text-slate-900 mt-1">
                      {metric.plan_a !== null
                        ? Math.round(metric.plan_a).toLocaleString()
                        : 'Unavailable'}
                    </p>
                  </div>

                  <div className="rounded-lg bg-slate-50 border border-slate-200 p-2.5">
                    <p className="text-[11px] font-medium text-emerald-700">
                      Plan B
                    </p>
                    <p className="font-mono-tabular font-semibold text-slate-900 mt-1">
                      {metric.plan_b !== null
                        ? Math.round(metric.plan_b).toLocaleString()
                        : 'Unavailable'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1 border-t border-slate-100">
                  <span className="font-mono-tabular">
                    % Diff:{' '}
                    {metric.pct_diff !== null
                      ? `${metric.pct_diff > 0 ? '+' : ''}${metric.pct_diff.toFixed(1)}%`
                      : 'Unavailable'}
                  </span>

                  <span>
                    {metric.preference === 'higher_is_better'
                      ? 'Higher preferred'
                      : 'Lower preferred'}
                  </span>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* Chart and Maps */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

        <section
          aria-label="Comparison bar chart"
          className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-3"
        >
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              {activeComparison
                ? 'Plan A vs Plan B Chart'
                : 'Visual Comparison Chart'}
            </h2>

            <p className="text-xs text-slate-600 mt-0.5">
              Grouped comparison of calculated spatial impact metrics.
            </p>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={chartData}
                margin={{ top: 10, right: 16, left: 0, bottom: 8 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="metric" tick={{ fontSize: 11, fill: '#475569' }} />
                <YAxis tick={{ fontSize: 11, fill: '#475569' }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="planA" name="Plan A" fill="#2563eb" radius={[4, 4, 0, 0]} />
                <Bar dataKey="planB" name="Plan B" fill="#16a34a" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section
          aria-label="Side-by-side map views"
          className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-3"
        >
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Side-by-Side Geometry Views
            </h2>

            <p className="text-xs text-slate-600 mt-0.5">
              Comparing spatial footprints and corridors across the Coimbatore study extent.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-blue-700 truncate">
                Plan A: {activeComparison?.plan_a.proposal_name ?? planAProposal?.name ?? 'Not selected'}
              </p>

              <MapView
                heightClassName="h-52"
                compact
                showLegend={false}
                staticOverlayGeometry={
                  planAProposal
                    ? {
                        geometry: planAProposal.geometry,
                        color: '#2563eb',
                        label: planAProposal.name,
                      }
                    : null
                }
              />
            </div>

            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-emerald-700 truncate">
                Plan B: {activeComparison?.plan_b.proposal_name ?? planBProposal?.name ?? 'Not selected'}
              </p>

              <MapView
                heightClassName="h-52"
                compact
                showLegend={false}
                staticOverlayGeometry={
                  planBProposal
                    ? {
                        geometry: planBProposal.geometry,
                        color: '#16a34a',
                        label: planBProposal.name,
                      }
                    : null
                }
              />
            </div>
          </div>
        </section>
      </div>

      {/* Trade-Off Analysis */}
      <section
        aria-label="Advantages, disadvantages and trade-offs"
        className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-4"
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-2.5">
            <Scale className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />

            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Trade-Off Analysis &amp; Planner Interpretation
              </h2>

              <p className="text-xs text-slate-600 mt-0.5">
                GeoPulse highlights metric trade-offs without automatically declaring a universal winner.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('advisor')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:text-blue-700 whitespace-nowrap"
          >
            <Bot className="w-3.5 h-3.5" />
            <span>Ask AI Advisor</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-2">
            <h3 className="font-semibold text-blue-800">Plan A Advantages</h3>

            {activeComparison?.interpretation.plan_a_advantages.length ? (
              <ul className="space-y-1 text-slate-700 list-disc pl-4">
                {activeComparison.interpretation.plan_a_advantages.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            ) : (
              <p className="text-slate-600">
                {activeComparison
                  ? 'No metric advantage over Plan B recorded for the available indicators.'
                  : 'Run a comparison to view calculated Plan A advantages.'}
              </p>
            )}
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-2">
            <h3 className="font-semibold text-emerald-800">Plan B Advantages</h3>

            {activeComparison?.interpretation.plan_b_advantages.length ? (
              <ul className="space-y-1 text-slate-700 list-disc pl-4">
                {activeComparison.interpretation.plan_b_advantages.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            ) : (
              <p className="text-slate-600">
                {activeComparison
                  ? 'No metric advantage over Plan A recorded for the available indicators.'
                  : 'Run a comparison to view calculated Plan B advantages.'}
              </p>
            )}
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-2">
            <h3 className="font-semibold text-slate-900">Key Trade-Offs</h3>

            {activeComparison?.interpretation.trade_offs.length ? (
              <ul className="space-y-1 text-slate-700 list-disc pl-4">
                {activeComparison.interpretation.trade_offs.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            ) : (
              <p className="text-slate-600">
                Neutral planner trade-offs appear once Plan A and Plan B metrics are compared.
              </p>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
