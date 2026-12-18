
import {
  Activity,
  ArrowRight,
  Building2,
  Droplets,
  GitCompare,
  Map,
  TrainFront,
  Plus,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { SCENARIO_DEFINITIONS } from '../data/scenarios';
import { createScenario, fetchBackendScenarios } from '../services/api';
import type { PageId, ScenarioDefinition } from '../types';

interface ScenariosProps {
  selectedScenarioId: string | null;
  onSelectScenario: (scenario: ScenarioDefinition) => void;
  onLoadPlanToMap: (scenario: ScenarioDefinition, planKey: 'planAPayload' | 'planBPayload') => void;
  onSimulatePlan: (scenario: ScenarioDefinition, planKey: 'planAPayload' | 'planBPayload') => Promise<void>;
  onCompareScenario: (scenario: ScenarioDefinition) => Promise<void>;
  busyAction: string | null;
  onNavigate: (page: PageId) => void;
}

const SCENARIO_ICONS: Record<string, typeof TrainFront> = {
  'scenario-1': TrainFront,
  'scenario-2': Building2,
  'scenario-3': Droplets,
};

export function Scenarios({
  selectedScenarioId,
  onSelectScenario,
  onLoadPlanToMap,
  onSimulatePlan,
  onCompareScenario,
  busyAction,
  onNavigate,
}: ScenariosProps) {
  const [scenarios, setScenarios] = useState<ScenarioDefinition[]>(SCENARIO_DEFINITIONS);
  const [activeDetail, setActiveDetail] = useState<ScenarioDefinition>(
    () => SCENARIO_DEFINITIONS.find(s => s.id === selectedScenarioId) ?? SCENARIO_DEFINITIONS[0],
  );
  const [showCreate, setShowCreate] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const detailRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const selected = scenarios.find(s => s.id === selectedScenarioId);
    if (selected) setActiveDetail(selected);
  }, [selectedScenarioId, scenarios]);

  const loadScenarios = async () => {
    try {
      const saved = await fetchBackendScenarios();

      const custom = saved.map((item, index) => {
        const planA = item.planA as ScenarioDefinition['planA'] | undefined;
        const planB = item.planB as ScenarioDefinition['planB'] | undefined;

        return {
          ...item,
          id: String(item.id ?? `saved-${index}`),
          number: 'SAVED',
          title: String(item.title ?? item.name ?? 'Saved Scenario'),
          description: String(item.description ?? ''),
          category: String(item.category ?? 'Custom Scenario'),
          objective: String(item.objective ?? item.description ?? ''),
          studyFocus: String(item.studyFocus ?? 'Custom study'),
          requiredDatasets: Array.isArray(item.requiredDatasets)
            ? item.requiredDatasets as string[]
            : [],
          planA: planA ?? {
            label: 'Plan A',
            title: 'Plan A',
            summary: 'Draw your first proposal on the Urban Map.',
            focusGeometryType: 'Development zone',
            stationNotes: 'Add stations if required.',
          },
          planB: planB ?? {
            label: 'Plan B',
            title: 'Plan B',
            summary: 'Draw your alternative proposal on the Urban Map.',
            focusGeometryType: 'Transit corridor',
            stationNotes: 'Add stations if required.',
          },
          simulationStatus: 'pending_backend' as const,
        } as ScenarioDefinition;
      });

      setScenarios([
        ...SCENARIO_DEFINITIONS,
        ...custom.filter(s => !SCENARIO_DEFINITIONS.some(d => d.id === s.id)),
      ]);
    } catch {
      setMessage('Could not load saved scenarios. Check backend connection.');
    }
  };

  useEffect(() => {
    void loadScenarios();
  }, []);

  const handleSelect = (scenario: ScenarioDefinition) => {
    setActiveDetail(scenario);
    onSelectScenario(scenario);

    window.setTimeout(() => {
      detailRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      });
    }, 50);
  };

  const handleCreate = async () => {
    if (!title.trim()) {
      setMessage('Enter a scenario name.');
      return;
    }

    setSaving(true);
    setMessage('');

    try {
      const created = await createScenario({
        title: title.trim(),
        description: description.trim(),
        category: 'Custom Scenario',
        objective: description.trim(),
        studyFocus: 'Custom study',
        requiredDatasets: [],
      });

      const newScenario: ScenarioDefinition = {
        id: String(created.id),
        number: 'NEW',
        title: String(created.title),
        description: String(created.description ?? ''),
        category: 'Custom Scenario',
        objective: String(created.objective ?? ''),
        studyFocus: 'Custom study',
        requiredDatasets: [],
        planA: {
          label: 'Plan A',
          title: 'Plan A',
          summary: 'Draw your first proposal on the Urban Map.',
          focusGeometryType: 'Development zone',
          stationNotes: 'Add stations if required.',
        },
        planB: {
          label: 'Plan B',
          title: 'Plan B',
          summary: 'Draw your alternative proposal on the Urban Map.',
          focusGeometryType: 'Transit corridor',
          stationNotes: 'Add stations if required.',
        },
        simulationStatus: 'pending_backend',
      };

      setScenarios(previous => [...previous, newScenario]);
      handleSelect(newScenario);
      setTitle('');
      setDescription('');
      setShowCreate(false);
      setMessage('Scenario saved successfully.');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not save scenario.');
    } finally {
      setSaving(false);
    }
  };

  const canCompare = Boolean(
    activeDetail.planAPayload && activeDetail.planBPayload
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Scenario Library</h2>
          <p className="text-xs text-slate-500">Predefined and saved custom scenarios</p>
        </div>

        <button
          type="button"
          onClick={() => setShowCreate(true)}
          className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
        >
          <Plus size={15} /> Create New Scenario
        </button>
      </div>

      {message && (
        <div className="rounded-lg border border-slate-200 p-3 text-sm text-slate-700">
          {message}
        </div>
      )}

      {showCreate && (
        <section className="rounded-xl border border-blue-200 bg-white p-5 space-y-3">
          <div className="flex justify-between items-center">
            <h3 className="font-bold text-slate-900">Create New Scenario</h3>
            <button type="button" onClick={() => setShowCreate(false)} aria-label="Cancel creation">
              <X size={18} />
            </button>
          </div>

          <input
            value={title}
            onChange={e => setTitle(e.target.value)}
            placeholder="Enter scenario name"
            className="w-full rounded-lg border border-slate-300 p-3 text-sm"
          />

          <textarea
            value={description}
            onChange={e => setDescription(e.target.value)}
            placeholder="Describe your scenario"
            className="w-full rounded-lg border border-slate-300 p-3 text-sm"
            rows={3}
          />

          <div className="flex gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleCreate()}
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Save Scenario'}
            </button>

            <button
              type="button"
              onClick={() => {
                setShowCreate(false);
                setTitle('');
                setDescription('');
              }}
              className="rounded-lg border px-4 py-2 text-sm"
            >
              Cancel
            </button>
          </div>
        </section>
      )}

      <section className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {scenarios.map(scenario => {
          const Icon = SCENARIO_ICONS[scenario.id] ?? Building2;
          const isSelected = activeDetail.id === scenario.id;

          return (
            <article
              key={scenario.id}
              className={`bg-white rounded-xl p-5 shadow-xs flex flex-col justify-between gap-4 border ${
                isSelected ? 'border-blue-500 ring-1 ring-blue-500/20' : 'border-slate-200'
              }`}
            >
              <div className="space-y-3">
                <div className="flex justify-between gap-3">
                  <div>
                    <p className="text-xs text-slate-500">
                      {scenario.number} · {scenario.category}
                    </p>
                    <h3 className="font-bold text-slate-900">{scenario.title}</h3>
                  </div>
                  <Icon size={20} className="text-blue-600" />
                </div>

                <p className="text-xs text-slate-600">{scenario.description}</p>
              </div>

              <button
                type="button"
                onClick={() => handleSelect(scenario)}
                className="rounded-lg border px-3 py-2 text-xs font-semibold hover:bg-slate-50"
              >
                Inspect Details
              </button>
            </article>
          );
        })}
      </section>

      <section
        ref={detailRef}
        className="bg-white border border-slate-200 rounded-xl p-6 space-y-5 scroll-mt-6"
      >
        <div className="flex flex-wrap justify-between gap-3 border-b pb-4">
          <div>
            <p className="text-xs text-blue-700">
              {activeDetail.number} · {activeDetail.studyFocus}
            </p>
            <h2 className="text-lg font-bold">{activeDetail.title}</h2>
            <p className="text-sm text-slate-600">{activeDetail.objective}</p>
          </div>

          <button
            type="button"
            disabled={Boolean(busyAction) || !canCompare}
            onClick={() => void onCompareScenario(activeDetail)}
            title={!canCompare ? 'Both plans need proposal geometry before comparison.' : 'Compare Plan A and Plan B'}
            className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white disabled:opacity-40"
          >
            <GitCompare className="inline mr-2" size={14} />
            Compare A vs B
          </button>
        </div>

        {(['planAPayload', 'planBPayload'] as const).map((key, index) => {
          const plan = index === 0 ? activeDetail.planA : activeDetail.planB;
          const label = index === 0 ? 'Plan A' : 'Plan B';

          return (
            <div key={key} className="rounded-xl border p-4 space-y-3">
              <h3 className="font-bold">{label}: {plan.title}</h3>
              <p className="text-sm text-slate-600">{plan.summary}</p>

              {activeDetail[key] ? (
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => onLoadPlanToMap(activeDetail, key)}
                    className="rounded-lg border px-3 py-2 text-xs"
                  >
                    <Map className="inline mr-1" size={14} /> Load to Map
                  </button>

                  <button
                    type="button"
                    disabled={Boolean(busyAction)}
                    onClick={() => void onSimulatePlan(activeDetail, key)}
                    className="rounded-lg bg-blue-600 px-3 py-2 text-xs text-white disabled:opacity-50"
                  >
                    <Activity className="inline mr-1" size={14} /> Simulate {label}
                  </button>
                </div>
              ) : (
                <p className="text-xs text-slate-500">
                  Draw this plan on the Urban Map before running a simulation.
                </p>
              )}
            </div>
          );
        })}

        {!canCompare && (
          <p className="text-xs text-amber-700">
            Comparison is unavailable because this scenario does not yet contain saved Plan A and Plan B geometry.
          </p>
        )}

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => onNavigate('map')}
            className="text-xs font-semibold text-blue-600 hover:underline"
          >
            Open Urban Map <ArrowRight className="inline" size={14} />
          </button>

          <button
            type="button"
            onClick={() => onNavigate('results')}
            className="text-xs font-semibold text-blue-600 hover:underline"
          >
            View Simulation Results
          </button>
        </div>
      </section>
    </div>
  );
}
