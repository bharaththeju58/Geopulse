import {
  Activity,
  Bot,
  Compass,
  FolderKanban,
  GitCompare,
  LayoutDashboard,
  Map,
  PanelLeftClose,
  PanelLeftOpen,
  X,
} from 'lucide-react';
import type { BackendHealthStatus, PageId } from '../types';

export interface NavItem {
  id: PageId;
  label: string;
  icon: typeof LayoutDashboard;
}

export const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'map', label: 'Urban Map', icon: Map },
  { id: 'scenarios', label: 'Scenario Library', icon: FolderKanban },
  { id: 'results', label: 'Simulation Results', icon: Activity },
  { id: 'comparison', label: 'Plan Comparison', icon: GitCompare },
  { id: 'advisor', label: 'AI Advisor', icon: Bot },
];

interface SidebarProps {
  activePage: PageId;
  onNavigate: (page: PageId) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  draftFeatureCount: number;
  savedProposalCount: number;
  backendHealth: BackendHealthStatus;
}

export function Sidebar({
  activePage,
  onNavigate,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  draftFeatureCount,
  savedProposalCount,
  backendHealth,
}: SidebarProps) {
  const handleSelect = (page: PageId) => {
    onNavigate(page);
    onCloseMobile();
  };

  const backendBadgeLabel = backendHealth.connected
    ? backendHealth.databaseConnected
      ? 'PostGIS Ready'
      : 'API Degraded'
    : 'API Offline';

  const backendToneClass = backendHealth.connected
    ? backendHealth.databaseConnected
      ? 'text-emerald-300'
      : 'text-amber-300'
    : 'text-amber-300';

  const sidebarContent = (isMobile: boolean) => {
    const isCompact = !isMobile && collapsed;

    return (
      <div className="flex flex-col h-full bg-slate-900 text-slate-100 select-none">
        {/* Brand header */}
        <div className="flex items-center justify-between h-16 px-4 border-b border-slate-800 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-blue-600 text-white flex items-center justify-center shrink-0">
              <Compass className="w-5 h-5" />
            </div>
            {!isCompact && (
              <div className="min-w-0">
                <span className="block text-base font-bold tracking-tight text-white truncate">
                  GeoPulse
                </span>
                <span className="block text-xs text-slate-400 truncate">
                  Coimbatore GIS
                </span>
              </div>
            )}
          </div>

          {isMobile ? (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close navigation menu"
              className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            >
              <X className="w-5 h-5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="hidden lg:inline-flex p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            >
              {collapsed ? (
                <PanelLeftOpen className="w-4 h-4" />
              ) : (
                <PanelLeftClose className="w-4 h-4" />
              )}
            </button>
          )}
        </div>

        {/* Navigation links */}
        <nav
          aria-label="Primary navigation"
          className="flex-1 overflow-y-auto px-3 py-4 space-y-1"
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                aria-current={isActive ? 'page' : undefined}
                title={isCompact ? item.label : undefined}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                  isActive
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                } ${isCompact ? 'justify-center px-2' : ''}`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                {!isCompact && <span className="truncate">{item.label}</span>}
                {!isCompact && item.id === 'map' && draftFeatureCount > 0 && (
                  <span className="ml-auto text-xs font-mono-tabular text-blue-200">
                    {draftFeatureCount}
                  </span>
                )}
                {!isCompact && item.id === 'comparison' && savedProposalCount > 0 && (
                  <span className="ml-auto text-xs font-mono-tabular text-slate-300">
                    {savedProposalCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Application status & footer */}
        <div className="p-3 border-t border-slate-800 space-y-3 shrink-0">
          {!isCompact ? (
            <div className="rounded-lg bg-slate-800/70 px-3 py-2.5 text-xs space-y-1">
              <div className="flex items-center justify-between text-slate-300 font-medium">
                <span>Spatial Engine</span>
                <span className={backendToneClass}>{backendBadgeLabel}</span>
              </div>
              <p className="text-slate-400 leading-relaxed">
                {backendHealth.connected
                  ? backendHealth.databaseConnected
                    ? `PostGIS ${backendHealth.postgisVersion ?? 'active'} · FastAPI connected.`
                    : 'FastAPI reached, but PostgreSQL/PostGIS is not connected.'
                  : 'FastAPI not detected at /api. Run uvicorn locally for PostGIS calculations.'}
              </p>
            </div>
          ) : (
            <div
              className="flex justify-center py-1 text-xs text-slate-400"
              title={`Spatial Engine: ${backendBadgeLabel}`}
            >
              GIS
            </div>
          )}

          <footer className="text-xs text-slate-500 px-1 truncate">
            {isCompact ? 'EPSG:4326' : 'Coimbatore Study Area · EPSG:4326'}
          </footer>
        </div>
      </div>
    );
  };

  return (
    <>
      {/* Desktop persistent sidebar */}
      <aside
        className={`hidden lg:block shrink-0 border-r border-slate-800 sticky top-0 h-screen transition-all duration-200 ${
          collapsed ? 'w-[72px]' : 'w-64'
        }`}
      >
        {sidebarContent(false)}
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/60"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-68 max-w-[85vw] h-full shadow-xl">
            {sidebarContent(true)}
          </aside>
        </div>
      )}
    </>
  );
}
