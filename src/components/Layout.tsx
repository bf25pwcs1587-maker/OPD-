import React, { useState } from 'react';
import {
  Activity,
  CalendarDays,
  ChevronRight,
  Clock,
  FileText,
  GraduationCap,
  LayoutDashboard,
  Menu,
  Moon,
  Pill,
  ReceiptText,
  ShieldCheck,
  Stethoscope,
  Sun,
  UserRound,
  Users,
  X,
} from 'lucide-react';
import { useOpd } from '../store/opdStore';
import type { NavSection, UserRole } from '../types/opd';
import { canAccessSection, ROLE_LABELS } from '../utils/security';
import { Avatar } from './Avatar';

interface NavItem {
  id: NavSection;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
  group: 'clinical' | 'operations' | 'system';
  activeClass: string;
  iconColor: string;
}

const NAV_ITEMS: NavItem[] = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    shortLabel: 'Home',
    icon: LayoutDashboard,
    group: 'clinical',
    activeClass: 'bg-gradient-to-r from-teal-500 to-cyan-600 text-white shadow-sm shadow-teal-600/20',
    iconColor: 'text-teal-600 dark:text-teal-400',
  },
  {
    id: 'queue',
    label: 'Live Queue',
    shortLabel: 'Queue',
    icon: Clock,
    group: 'clinical',
    activeClass: 'bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow-sm shadow-amber-500/20',
    iconColor: 'text-amber-600 dark:text-amber-400',
  },
  {
    id: 'patients',
    label: 'Patients',
    shortLabel: 'Patients',
    icon: Users,
    group: 'clinical',
    activeClass: 'bg-gradient-to-r from-blue-500 to-cyan-600 text-white shadow-sm shadow-blue-600/20',
    iconColor: 'text-blue-600 dark:text-blue-400',
  },
  {
    id: 'appointments',
    label: 'Appointments',
    shortLabel: 'Schedule',
    icon: CalendarDays,
    group: 'clinical',
    activeClass: 'bg-gradient-to-r from-indigo-500 to-blue-600 text-white shadow-sm shadow-indigo-600/20',
    iconColor: 'text-indigo-600 dark:text-indigo-400',
  },
  {
    id: 'consultations',
    label: 'Consultations',
    shortLabel: 'Consult',
    icon: Stethoscope,
    group: 'clinical',
    activeClass: 'bg-gradient-to-r from-violet-500 to-purple-600 text-white shadow-sm shadow-violet-600/20',
    iconColor: 'text-violet-600 dark:text-violet-400',
  },
  {
    id: 'billing',
    label: 'Billing & Invoices',
    shortLabel: 'Billing',
    icon: ReceiptText,
    group: 'operations',
    activeClass: 'bg-gradient-to-r from-emerald-500 to-teal-600 text-white shadow-sm shadow-emerald-600/20',
    iconColor: 'text-emerald-600 dark:text-emerald-400',
  },
  {
    id: 'pharmacy',
    label: 'Pharmacy & Lab',
    shortLabel: 'Pharmacy',
    icon: Pill,
    group: 'operations',
    activeClass: 'bg-gradient-to-r from-rose-500 to-pink-600 text-white shadow-sm shadow-rose-600/20',
    iconColor: 'text-rose-600 dark:text-rose-400',
  },
  {
    id: 'doctors',
    label: 'Doctors & Roster',
    shortLabel: 'Doctors',
    icon: UserRound,
    group: 'operations',
    activeClass: 'bg-gradient-to-r from-sky-500 to-blue-600 text-white shadow-sm shadow-sky-600/20',
    iconColor: 'text-sky-600 dark:text-sky-400',
  },
  {
    id: 'security',
    label: 'Security & Audit',
    shortLabel: 'Security',
    icon: ShieldCheck,
    group: 'system',
    activeClass: 'bg-gradient-to-r from-emerald-600 to-cyan-700 text-white shadow-sm shadow-emerald-700/20',
    iconColor: 'text-emerald-700 dark:text-emerald-400',
  },
  {
    id: 'project',
    label: 'Project & Team',
    shortLabel: 'Project',
    icon: GraduationCap,
    group: 'system',
    activeClass: 'bg-gradient-to-r from-fuchsia-600 to-violet-600 text-white shadow-sm shadow-violet-600/20',
    iconColor: 'text-fuchsia-600 dark:text-fuchsia-400',
  },
];

export function Layout({
  children,
  onOpenPublicBooking,
}: {
  children: React.ReactNode;
  onOpenPublicBooking?: () => void;
}) {
  const { session, activeSection, navigate, switchWorkspaceRole, darkMode, toggleDarkMode, db, toast, dismissToast } = useOpd();
  const [moreOpen, setMoreOpen] = useState(false);

  if (!session) return null;

  const allowedItems = NAV_ITEMS.filter((item) => canAccessSection(session.role, item.id));
  const currentItem = NAV_ITEMS.find((item) => item.id === activeSection) ?? NAV_ITEMS[0];
  const waitingCount = db?.queue.filter((q) => q.status === 'waiting').length ?? 0;

  const mobilePrimaryIds: NavSection[] = ['dashboard', 'queue', 'patients', 'consultations'];
  const mobilePrimary = mobilePrimaryIds
    .map((id) => allowedItems.find((i) => i.id === id))
    .filter((i): i is NavItem => Boolean(i))
    .slice(0, 4);
  if (mobilePrimary.length < 4) {
    for (const item of allowedItems) {
      if (mobilePrimary.length >= 4) break;
      if (!mobilePrimary.some((m) => m.id === item.id)) mobilePrimary.push(item);
    }
  }
  const mobileOverflow = allowedItems.filter((i) => !mobilePrimary.some((m) => m.id === i.id));

  const renderNavGroup = (title: string, group: NavItem['group']) => {
    const items = allowedItems.filter((i) => i.group === group);
    if (items.length === 0) return null;
    return (
      <div className="mb-5">
        <p className="px-3 mb-1.5 text-[11px] font-semibold text-slate-400 dark:text-slate-500">
          {title}
        </p>
        <ul className="space-y-1">
          {items.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            return (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => navigate(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl text-[13px] font-medium transition-all whitespace-nowrap ${
                    active
                      ? item.activeClass
                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70'
                  }`}
                >
                  <span className="flex items-center gap-2.5 truncate">
                    <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-white' : item.iconColor}`} />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.id === 'queue' && waitingCount > 0 && (
                    <span
                      className={`font-mono text-[11px] font-semibold tabular-nums ${
                        active ? 'text-white' : 'text-amber-700 dark:text-amber-400'
                      }`}
                    >
                      {waitingCount}
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    );
  };

  return (
    <div className="min-h-screen flex bg-[#F2F7FA] app-canvas dark:bg-[#091117] text-slate-900 dark:text-slate-100">
      {/* Desktop Sidebar (248px) */}
      <aside className="hidden lg:flex lg:flex-col w-[248px] shrink-0 bg-white/95 dark:bg-[#0E171E] border-r border-slate-200/80 dark:border-slate-800 sticky top-0 h-screen no-print">
        <div className="h-16 flex items-center gap-2.5 px-5 border-b border-slate-200/80 dark:border-slate-800">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-teal-500 via-cyan-600 to-blue-600 text-white flex items-center justify-center shadow-sm shrink-0">
            <Activity className="w-4 h-4" />
          </div>
          <span className="font-display text-[17px] font-bold tracking-tight bg-gradient-to-r from-teal-700 via-cyan-700 to-blue-700 dark:from-teal-300 dark:via-cyan-300 dark:to-blue-300 bg-clip-text text-transparent whitespace-nowrap">
            PulseCare OPD
          </span>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4" aria-label="Primary navigation">
          {renderNavGroup('Clinical Care', 'clinical')}
          {renderNavGroup('Operations', 'operations')}
          {renderNavGroup('Governance', 'system')}
        </nav>

        <div className="p-3 border-t border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/30">
          <div className="flex items-center gap-2.5 px-2 py-2">
            <Avatar name={session.name} size="sm" />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">{session.name}</p>
              <p className="text-[11px] text-teal-700 dark:text-teal-400 font-medium truncate">{ROLE_LABELS[session.role]}</p>
            </div>
          </div>
          <div className="mt-1.5 px-1">
            <label htmlFor="sidebar-role-switch" className="block text-[10px] font-semibold text-slate-400 uppercase tracking-wide mb-1">
              Switch Role View
            </label>
            <select
              id="sidebar-role-switch"
              value={session.role}
              onChange={(e) => switchWorkspaceRole(e.target.value as UserRole)}
              className="w-full h-8 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#091117] text-xs font-medium text-slate-800 dark:text-slate-200"
            >
              <option value="admin">Clinic Admin (Talha)</option>
              <option value="doctor">Physician (Hooria)</option>
              <option value="receptionist">Front Desk (Manzar)</option>
              <option value="pharmacist">Pharmacy / Lab (Shifa)</option>
              <option value="patient">Patient Portal</option>
            </select>
          </div>
          <div className="mt-2 flex items-center gap-1">
            <button
              type="button"
              onClick={toggleDarkMode}
              className="flex-1 flex items-center justify-center gap-1.5 h-9 rounded-lg text-xs font-medium text-slate-700 dark:text-amber-300 hover:bg-white dark:hover:bg-slate-800 transition-colors"
              aria-label={darkMode ? 'Switch to light theme' : 'Switch to dark theme'}
            >
              {darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              <span>{darkMode ? 'Light' : 'Dark'}</span>
            </button>
            {onOpenPublicBooking && (
              <button
                type="button"
                onClick={onOpenPublicBooking}
                className="flex-1 flex items-center justify-center gap-1.5 h-9 rounded-lg text-xs font-medium text-teal-700 dark:text-teal-300 hover:bg-teal-50 dark:hover:bg-teal-950/40 transition-colors whitespace-nowrap"
              >
                <CalendarDays className="w-3.5 h-3.5" />
                <span>Booking</span>
              </button>
            )}
          </div>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Desktop Top Header with subtle vibrant bottom stripe */}
        <header className="hidden lg:flex relative items-center justify-between gap-8 h-16 px-8 bg-white/90 dark:bg-[#0E171E]/90 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800 sticky top-0 z-20 no-print">
          <div className="flex items-center gap-2 text-sm min-w-0">
            <span className="text-slate-500 dark:text-slate-400 whitespace-nowrap">PulseCare OPD</span>
            <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
            <h1 className="font-display font-bold text-slate-900 dark:text-white truncate">
              {currentItem.label}
            </h1>
          </div>
          <div className="flex items-center gap-4 text-xs text-slate-600 dark:text-slate-300 shrink-0">
            <span className="whitespace-nowrap">
              <strong className="text-slate-800 dark:text-white">{ROLE_LABELS[session.role]}</strong>
              <span className="mx-2 text-slate-300 dark:text-slate-700" aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{new Date().toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' })}</span>
            </span>
            {canAccessSection(session.role, 'patients') && activeSection !== 'patients' && activeSection !== 'dashboard' && (
              <button
                type="button"
                onClick={() => navigate('patients')}
                className="h-9 px-4 rounded-lg bg-gradient-to-r from-teal-600 to-blue-600 hover:from-teal-700 hover:to-blue-700 text-white text-xs font-semibold shadow-sm transition-all whitespace-nowrap shrink-0"
              >
                New Patient
              </button>
            )}
          </div>
          <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-gradient-to-r from-teal-500 via-blue-500 to-violet-500 opacity-80" />
        </header>

        {/* Mobile Sticky Top App Bar (52px) */}
        <header className="lg:hidden sticky top-0 z-30 h-[52px] flex items-center justify-between px-4 bg-white/95 dark:bg-[#0E171E]/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 no-print">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-md bg-gradient-to-br from-teal-500 via-cyan-600 to-blue-600 text-white flex items-center justify-center shrink-0">
              <Activity className="w-4 h-4" />
            </div>
            <span className="font-display text-sm font-bold text-slate-900 dark:text-white truncate">
              {currentItem.label}
            </span>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={toggleDarkMode}
              aria-label={darkMode ? 'Switch to light theme' : 'Switch to dark theme'}
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-slate-600 dark:text-amber-300"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => setMoreOpen(true)}
              aria-label="Open menu"
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-slate-600 dark:text-slate-300"
            >
              <Menu className="w-5 h-5" />
            </button>
          </div>
          <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-gradient-to-r from-teal-500 via-blue-500 to-violet-500" />
        </header>

        {/* Main Scrollable Content */}
        <main className="flex-1 w-full max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-5 lg:py-7 pb-24 lg:pb-10">
          {children}
        </main>
      </div>

      {/* Mobile Fixed Bottom Tab Bar (60px) */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-[60px] bg-white/95 dark:bg-[#0E171E]/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 pb-safe no-print"
      >
        <div className="grid grid-cols-5 h-full items-center">
          {mobilePrimary.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  navigate(item.id);
                  setMoreOpen(false);
                }}
                aria-current={active ? 'page' : undefined}
                className={`flex flex-col items-center justify-center min-h-[44px] h-full gap-0.5 transition-colors ${
                  active ? item.iconColor : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Icon className="w-[19px] h-[19px]" />
                <span className="text-[10px] font-semibold leading-none">{item.shortLabel}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setMoreOpen(true)}
            aria-expanded={moreOpen}
            className={`flex flex-col items-center justify-center min-h-[44px] h-full gap-0.5 transition-colors ${
              mobileOverflow.some((i) => i.id === activeSection)
                ? 'text-violet-600 dark:text-violet-400'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <FileText className="w-[19px] h-[19px]" />
            <span className="text-[10px] font-semibold leading-none">More</span>
          </button>
        </div>
      </nav>

      {/* Mobile Bottom Sheet Drawer */}
      {moreOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex flex-col justify-end no-print" role="dialog" aria-modal="true" aria-label="More modules">
          <div className="absolute inset-0 bg-slate-950/50 backdrop-blur-xs" onClick={() => setMoreOpen(false)} />
          <div className="relative bg-white dark:bg-[#111A22] rounded-t-3xl border-t border-slate-200 dark:border-slate-800 max-h-[82vh] flex flex-col pb-safe">
            <div className="w-10 h-1 rounded-full bg-slate-300 dark:bg-slate-700 mx-auto my-3" />
            <div className="flex items-center justify-between px-5 pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2.5 min-w-0">
                <Avatar name={session.name} size="sm" />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">{session.name}</p>
                  <p className="text-xs text-teal-700 dark:text-teal-400 truncate">{ROLE_LABELS[session.role]}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                aria-label="Close menu"
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="overflow-y-auto px-4 py-3 space-y-1">
              {allowedItems.map((item) => {
                const Icon = item.icon;
                const active = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      navigate(item.id);
                      setMoreOpen(false);
                    }}
                    className={`w-full min-h-[48px] flex items-center gap-3 px-3 rounded-xl text-sm font-medium ${
                      active
                        ? item.activeClass
                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/70'
                    }`}
                  >
                    <Icon className={`w-5 h-5 shrink-0 ${active ? 'text-white' : item.iconColor}`} />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
            <div className="p-4 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
              <div>
                <label htmlFor="mobile-role-switch" className="block text-[10px] font-semibold text-slate-400 uppercase tracking-wide mb-1">
                  Switch Role View
                </label>
                <select
                  id="mobile-role-switch"
                  value={session.role}
                  onChange={(e) => {
                    switchWorkspaceRole(e.target.value as UserRole);
                    setMoreOpen(false);
                  }}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#091117] text-sm font-medium text-slate-800 dark:text-slate-200"
                >
                  <option value="admin">Clinic Admin (Talha)</option>
                  <option value="doctor">Physician (Hooria)</option>
                  <option value="receptionist">Front Desk (Manzar)</option>
                  <option value="pharmacist">Pharmacy / Lab (Shifa)</option>
                  <option value="patient">Patient Portal</option>
                </select>
              </div>
              {onOpenPublicBooking && (
                <button
                  type="button"
                  onClick={() => {
                    setMoreOpen(false);
                    onOpenPublicBooking();
                  }}
                  className="w-full min-h-[46px] flex items-center justify-center gap-2 rounded-xl border border-teal-200 dark:border-teal-800 bg-teal-50/70 dark:bg-teal-950/30 text-sm font-semibold text-teal-700 dark:text-teal-300"
                >
                  <CalendarDays className="w-4 h-4" />
                  <span>Public Patient Booking</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-20 lg:bottom-6 right-4 lg:right-6 z-50 max-w-sm flex items-center gap-3 px-4 py-3 rounded-xl shadow-lg text-sm font-medium no-print ${
            toast.tone === 'error'
              ? 'bg-gradient-to-r from-rose-600 to-red-600 text-white'
              : toast.tone === 'info'
                ? 'bg-gradient-to-r from-indigo-600 to-blue-600 text-white'
                : 'bg-gradient-to-r from-teal-600 to-emerald-600 text-white'
          }`}
        >
          <span className="flex-1">{toast.text}</span>
          <button
            type="button"
            onClick={dismissToast}
            aria-label="Dismiss notification"
            className="opacity-85 hover:opacity-100 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}
