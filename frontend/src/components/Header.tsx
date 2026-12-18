import { Bell, ChevronRight, Menu, UserCheck, X } from 'lucide-react';
import { useState } from 'react';
import type { AppNotification, PageId } from '../types';

export interface PageHeaderMeta {
  title: string;
  description: string;
  breadcrumb: string;
}

export const PAGE_META: Record<PageId, PageHeaderMeta> = {
  dashboard: {
    title: 'Urban Planning Overview',
    description:
      'Monitor geographical data, development proposals and spatial impact analysis across Coimbatore.',
    breadcrumb: 'Dashboard',
  },
  map: {
    title: 'Coimbatore Urban Map',
    description:
      'Inspect the Coimbatore study area, toggle analytical layers, and draw temporary proposal geometries.',
    breadcrumb: 'Urban Map',
  },
  scenarios: {
    title: 'Scenario Library',
    description:
      'Explore three preloaded Coimbatore demonstration scenarios comparing Plan A and Plan B alternatives.',
    breadcrumb: 'Scenario Library',
  },
  results: {
    title: 'Simulation Results',
    description:
      'Review social, mobility, environmental, and natural hazard impact metrics with full provenance.',
    breadcrumb: 'Simulation Results',
  },
  comparison: {
    title: 'Plan A vs Plan B',
    description:
      'Compare alternative development proposals and understand their spatial impact trade-offs.',
    breadcrumb: 'Plan Comparison',
  },
  advisor: {
    title: 'AI Urban Planning Advisor',
    description:
      'Understand spatial impact results and explore evidence-based mitigation strategies.',
    breadcrumb: 'AI Advisor',
  },
};

interface HeaderProps {
  activePage: PageId;
  onOpenMobileMenu: () => void;
  notifications: AppNotification[];
  onDismissNotification: (id: string) => void;
}

export function Header({
  activePage,
  onOpenMobileMenu,
  notifications,
  onDismissNotification,
}: HeaderProps) {
  const [notifOpen, setNotifOpen] = useState(false);
  const meta = PAGE_META[activePage];

  return (
    <header className="bg-white border-b border-slate-200 px-4 sm:px-6 py-3.5 shrink-0 relative z-30">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open navigation menu"
            className="lg:hidden p-2 -ml-1 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 shrink-0"
          >
            <Menu className="w-5 h-5" />
          </button>

          <div className="min-w-0">
            <nav
              aria-label="Breadcrumb"
              className="flex items-center gap-1.5 text-xs text-slate-500 mb-0.5"
            >
              <span>GeoPulse</span>
              <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span className="font-medium text-slate-700 truncate">{meta.breadcrumb}</span>
            </nav>
            <h1 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight truncate">
              {meta.title}
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 truncate hidden md:block">
              {meta.description}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <div className="hidden sm:flex items-center gap-2 text-xs font-medium text-slate-700 px-3 py-1.5 rounded-lg bg-slate-100 whitespace-nowrap">
            <UserCheck className="w-4 h-4 text-blue-600 shrink-0" />
            <span>Open Demo · No Login Required</span>
          </div>

          <div className="relative">
            <button
              type="button"
              onClick={() => setNotifOpen((prev) => !prev)}
              aria-label={`Workspace notices (${notifications.length})`}
              aria-expanded={notifOpen}
              className="relative p-2 rounded-lg border border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              <Bell className="w-4 h-4" />
              {notifications.length > 0 && (
                <span className="sr-only">{notifications.length} unread notices</span>
              )}
            </button>

            {notifOpen && (
              <div
                role="dialog"
                aria-label="Workspace notices"
                className="absolute right-0 mt-2 w-80 max-w-[90vw] bg-white border border-slate-200 rounded-xl shadow-lg p-4 space-y-3 z-40"
              >
                <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                  <span className="text-sm font-semibold text-slate-900">
                    Workspace Notices
                  </span>
                  <button
                    type="button"
                    onClick={() => setNotifOpen(false)}
                    aria-label="Close notices"
                    className="p-1 rounded-md text-slate-400 hover:text-slate-700"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {notifications.length === 0 ? (
                  <p className="text-xs text-slate-500 py-2">
                    No active workspace notices.
                  </p>
                ) : (
                  <ul className="space-y-2.5">
                    {notifications.map((notice) => (
                      <li
                        key={notice.id}
                        className="text-xs border border-slate-100 rounded-lg p-2.5 bg-slate-50 flex items-start justify-between gap-2"
                      >
                        <div className="space-y-0.5">
                          <p className="font-semibold text-slate-800">{notice.title}</p>
                          <p className="text-slate-600 leading-relaxed">{notice.detail}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => onDismissNotification(notice.id)}
                          aria-label={`Dismiss ${notice.title}`}
                          className="p-1 text-slate-400 hover:text-slate-700 shrink-0"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
