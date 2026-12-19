import React, { useState } from 'react';
import {
  Activity,
  ArrowRight,
  CalendarPlus,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Moon,
  Pill,
  ShieldCheck,
  Stethoscope,
  Sun,
  UserCheck,
  Users,
} from 'lucide-react';
import { HERO_CLINIC_IMAGE, PROJECT_TEAM } from '../data/seed';
import { useOpd } from '../store/opdStore';
import { Avatar } from './Avatar';

const PROTECTED_MODULES = [
  {
    label: 'Admin & Security',
    desc: 'Audit log chain, RBAC rules & team access control',
    gradient: 'from-teal-500 to-cyan-600',
    icon: ShieldCheck,
  },
  {
    label: 'Physician Workbench',
    desc: 'Consultations, vitals alerts & e-prescriptions',
    gradient: 'from-violet-500 to-indigo-600',
    icon: Stethoscope,
  },
  {
    label: 'Front Desk & Queue',
    desc: 'Registration, priority triage tokens & billing',
    gradient: 'from-blue-500 to-sky-600',
    icon: UserCheck,
  },
  {
    label: 'Pharmacy & Lab',
    desc: 'Dispensing ledger, stock alerts & diagnostic results',
    gradient: 'from-rose-500 to-pink-600',
    icon: Pill,
  },
];

interface AuthScreenProps {
  onOpenPublicBooking: () => void;
}

export function AuthScreen({ onOpenPublicBooking }: AuthScreenProps) {
  const { authConfigured, authEnvLocked, authMode, setupTeamAccess, signInWithCredentials, darkMode, toggleDarkMode } = useOpd();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [heroFailed, setHeroFailed] = useState(false);

  const needsSetup = authConfigured === false && !authEnvLocked;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      if (needsSetup) {
        if (password !== confirmPassword) {
          setError('Passwords do not match. Please re-enter carefully.');
          return;
        }
        const res = await setupTeamAccess(password);
        if (!res.ok) setError(res.error ?? 'Could not complete lock setup.');
        return;
      }
      const res = await signInWithCredentials(email, password);
      if (!res.ok) setError(res.error ?? 'Access denied. Invalid team credentials.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F2F7FA] app-canvas dark:bg-[#091117] text-slate-900 dark:text-slate-100">
      {/* Clean 3-Zone Top Bar */}
      <header className="relative flex items-center justify-between gap-6 px-6 lg:px-10 h-16 border-b border-slate-200/80 dark:border-slate-800 bg-white/90 dark:bg-[#0E171E]/90 backdrop-blur-md">
        <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-teal-500 via-cyan-600 to-blue-600 text-white flex items-center justify-center shadow-sm">
            <Activity className="w-4 h-4" />
          </div>
          <span className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white">
            PulseCare OPD
          </span>
        </div>
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300">
          <a href="#workspace-access" className="hover:text-teal-700 dark:hover:text-teal-300 transition-colors whitespace-nowrap shrink-0">
            Private Portal
          </a>
          <a href="#protected-modules" className="hover:text-blue-700 dark:hover:text-blue-300 transition-colors whitespace-nowrap shrink-0">
            Protected Modules
          </a>
          <a href="#project-group" className="hover:text-violet-700 dark:hover:text-violet-300 transition-colors whitespace-nowrap shrink-0">
            Authorized Group
          </a>
        </nav>
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onOpenPublicBooking}
            className="h-9 px-3.5 rounded-lg bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-sm whitespace-nowrap transition-all"
          >
            <CalendarPlus className="w-3.5 h-3.5" />
            <span>Book Appointment</span>
          </button>
          <button
            type="button"
            onClick={toggleDarkMode}
            aria-label={darkMode ? 'Switch to light theme' : 'Switch to dark theme'}
            className="w-9 h-9 flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60 text-slate-600 dark:text-amber-300 hover:border-teal-400 transition-colors shrink-0"
          >
            {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
        <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-gradient-to-r from-teal-500 via-blue-500 to-violet-500" />
      </header>

      {/* Main Split Hero */}
      <main id="workspace-access" className="flex-1 w-full max-w-[1360px] mx-auto px-5 sm:px-8 lg:px-10 py-8 lg:py-11">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
          {/* Left Editorial Visual Column */}
          <div className="lg:col-span-7 flex flex-col gap-6">
            <div className="relative rounded-2xl overflow-hidden bg-gradient-to-br from-teal-800 via-cyan-900 to-indigo-950 min-h-[290px] sm:min-h-[370px] lg:flex-1 shadow-lg shadow-cyan-900/15">
              {!heroFailed ? (
                <img
                  src={HERO_CLINIC_IMAGE}
                  alt="PulseCare Outpatient Department reception atrium"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroFailed(true)}
                  className="absolute inset-0 w-full h-full object-cover"
                />
              ) : null}
              <div className="absolute inset-0 bg-gradient-to-tr from-[#062E2C]/92 via-[#0A3D5C]/65 to-[#4C1D95]/35" />
              <div className="relative z-10 h-full flex flex-col justify-end p-6 sm:p-9">
                <p className="text-xs font-semibold text-teal-200 tracking-wide mb-2">
                  Private 6-Member Team Workspace
                </p>
                <h1 className="font-display text-[clamp(1.85rem,3vw,2.65rem)] font-bold text-white leading-[1.14] tracking-tight text-balance max-w-xl">
                  Outpatient care, locked strictly for authorized team members.
                </h1>
                <p className="mt-3 text-sm sm:text-[15px] text-cyan-50/95 max-w-lg leading-relaxed">
                  PulseCare OPD connects triage queues, electronic health records, consultations, billing, pharmacy, and diagnostics behind server-verified group access controls.
                </p>
                <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-teal-100/95">
                  <span>Server scrypt Verification</span>
                  <span aria-hidden="true">·</span>
                  <span>3-Attempt Lockout</span>
                  <span aria-hidden="true">·</span>
                  <span>No Public Registration</span>
                  <span aria-hidden="true">·</span>
                  <span>SHA-256 Audit Chain</span>
                </div>
              </div>
            </div>

            {/* Colorful Stat Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
              <div className="bg-white/90 dark:bg-[#111A22] border border-teal-200/80 dark:border-teal-900/60 rounded-xl p-4 shadow-xs">
                <p className="font-mono text-2xl font-bold text-teal-600 dark:text-teal-400 tabular-nums">6</p>
                <p className="text-xs font-medium text-slate-600 dark:text-slate-400 mt-0.5">Authorized Members</p>
              </div>
              <div className="bg-white/90 dark:bg-[#111A22] border border-violet-200/80 dark:border-violet-900/60 rounded-xl p-4 shadow-xs">
                <p className="font-mono text-2xl font-bold text-violet-600 dark:text-violet-400 tabular-nums">0</p>
                <p className="text-xs font-medium text-slate-600 dark:text-slate-400 mt-0.5">Public Sign-Ups</p>
              </div>
              <div className="bg-white/90 dark:bg-[#111A22] border border-blue-200/80 dark:border-blue-900/60 rounded-xl p-4 shadow-xs">
                <p className="font-mono text-2xl font-bold text-blue-600 dark:text-blue-400 tabular-nums">3 / 15m</p>
                <p className="text-xs font-medium text-slate-600 dark:text-slate-400 mt-0.5">Brute-Force Lockout</p>
              </div>
              <div className="bg-white/90 dark:bg-[#111A22] border border-emerald-200/80 dark:border-emerald-900/60 rounded-xl p-4 shadow-xs">
                <p className="font-mono text-2xl font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">scrypt</p>
                <p className="text-xs font-medium text-slate-600 dark:text-slate-400 mt-0.5">Server Hash Guard</p>
              </div>
            </div>
          </div>

          {/* Right Locked Auth Card */}
          <div className="lg:col-span-5 bg-white dark:bg-[#111A22] border border-slate-200/90 dark:border-slate-800 rounded-2xl overflow-hidden shadow-lg shadow-slate-900/5 flex flex-col justify-between">
            <div className="h-1.5 bg-gradient-to-r from-teal-500 via-cyan-500 to-blue-600" />
            <div className="p-6 sm:p-8 flex-1 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-4 mb-6">
                  <div>
                    <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                      {needsSetup ? 'Set private team password' : 'Authorized team sign in'}
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      {needsSetup
                        ? 'One-time setup for Group Leader Talha Mahmood to lock this workspace.'
                        : 'Restricted to the 6 approved PulseCare OPD group members only.'}
                    </p>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-teal-50 to-cyan-100 dark:from-teal-950 dark:to-cyan-900/60 flex items-center justify-center shrink-0">
                    {needsSetup ? (
                      <KeyRound className="w-5 h-5 text-teal-700 dark:text-teal-300" />
                    ) : (
                      <Lock className="w-5 h-5 text-teal-700 dark:text-teal-300" />
                    )}
                  </div>
                </div>

                <form onSubmit={handleSubmit} className="space-y-4">
                  {needsSetup ? (
                    <div className="rounded-xl bg-teal-50/90 dark:bg-teal-950/40 border border-teal-200/80 dark:border-teal-900/60 p-3.5 text-xs text-teal-900 dark:text-teal-200 leading-relaxed">
                      Choose a strong private password (at least 8 characters with letters and numbers). Once saved, outsiders cannot access the workspace or re-run this setup. You can also assign separate passwords to each of the 6 members inside Security &amp; Audit.
                    </div>
                  ) : (
                    <div>
                      <label htmlFor="auth-email" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                        Authorized team email
                      </label>
                      <input
                        id="auth-email"
                        type="email"
                        autoComplete="username"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="Enter your assigned team email"
                        className="w-full h-11 px-3.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#091117] text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500/40 focus:border-teal-600"
                      />
                    </div>
                  )}

                  <div>
                    <label htmlFor="auth-password" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                      {needsSetup ? 'Create team access password' : 'Password'}
                    </label>
                    <div className="relative">
                      <input
                        id="auth-password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete={needsSetup ? 'new-password' : 'current-password'}
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder={needsSetup ? 'Min 8 chars with letters & numbers' : 'Enter your private password'}
                        className="w-full h-11 pl-3.5 pr-11 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#091117] text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500/40 focus:border-teal-600"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((s) => !s)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-0 top-0 h-11 w-11 flex items-center justify-center text-slate-500 hover:text-teal-700 dark:hover:text-teal-300"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  {needsSetup && (
                    <div>
                      <label htmlFor="auth-confirm-password" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                        Confirm team password
                      </label>
                      <input
                        id="auth-confirm-password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        required
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Re-enter your team password"
                        className="w-full h-11 px-3.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#091117] text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500/40 focus:border-teal-600"
                      />
                    </div>
                  )}

                  {error && (
                    <p role="alert" className="text-xs font-medium text-red-700 dark:text-red-400 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-lg px-3 py-2">
                      {error}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full h-11 rounded-lg bg-gradient-to-r from-teal-600 via-cyan-600 to-blue-600 hover:from-teal-700 hover:to-blue-700 disabled:opacity-60 text-white text-sm font-semibold flex items-center justify-center gap-2 shadow-md shadow-teal-700/20 transition-all"
                  >
                    <span>
                      {busy
                        ? 'Verifying...'
                        : needsSetup
                          ? 'Lock Workspace & Sign In'
                          : 'Verify & Enter Workspace'}
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </form>

                <div className="mt-5 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200/80 dark:border-slate-800 px-3.5 py-3 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {needsSetup
                    ? 'Tip: For permanent protection across container restarts, you can also set TEAM_ACCESS_PASSCODE in project Secrets.'
                    : 'Need access? Public registration and quick role switches are disabled. Contact Group Leader Talha Mahmood for your assigned credentials.'}
                </div>
                <button
                  type="button"
                  onClick={onOpenPublicBooking}
                  className="mt-4 w-full h-10 rounded-lg border border-emerald-300 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/30 hover:bg-emerald-100/80 dark:hover:bg-emerald-950/50 text-emerald-800 dark:text-emerald-200 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
                >
                  <CalendarPlus className="w-4 h-4" />
                  <span>Are you a patient? Book Appointment Online</span>
                </button>
              </div>

              <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center gap-2.5 text-xs text-slate-600 dark:text-slate-400">
                <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>
                  {authMode === 'local'
                    ? 'Locked in this browser using salted PBKDF2-SHA256 hashing and in-memory sessions.'
                    : 'Verified server-side with salted scrypt hashing and in-memory session tokens.'}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Non-Clickable Protected Modules Overview */}
        <section id="protected-modules" className="mt-10 pt-8 border-t border-slate-200/80 dark:border-slate-800">
          <div className="mb-5">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Protected Clinical Modules
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              All clinical records and tools stay hidden until an authorized group member signs in.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {PROTECTED_MODULES.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.label}
                  className="p-4 rounded-xl bg-white/90 dark:bg-[#111A22] border border-slate-200/90 dark:border-slate-800"
                >
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <div className={`w-9 h-9 rounded-lg bg-gradient-to-br ${item.gradient} text-white flex items-center justify-center shadow-sm`}>
                      <Icon className="w-4 h-4" />
                    </div>
                    <Lock className="w-4 h-4 text-slate-400" />
                  </div>
                  <span className="font-display text-sm font-bold text-slate-900 dark:text-white">
                    {item.label}
                  </span>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 leading-snug">{item.desc}</p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Authorized 6-Member Team Bar (no emails or secrets exposed publicly) */}
        <section id="project-group" className="mt-10 pt-8 border-t border-slate-200/80 dark:border-slate-800">
          <div className="flex items-center gap-2 mb-5">
            <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-violet-500 to-fuchsia-600 text-white flex items-center justify-center">
              <Users className="w-3.5 h-3.5" />
            </div>
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Authorized Software Engineering Group (6 Members)
            </h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {PROJECT_TEAM.map((member) => (
              <div
                key={member.name}
                className="flex items-center gap-3 p-3.5 rounded-xl bg-white/90 dark:bg-[#111A22] border border-slate-200/80 dark:border-slate-800"
              >
                <Avatar name={member.name} size="md" />
                <div className="min-w-0">
                  <div className="flex items-baseline gap-2 flex-wrap">
                    <span className="font-display text-sm font-bold text-slate-900 dark:text-white">
                      {member.name}
                    </span>
                    <span className="text-[11px] font-medium text-teal-700 dark:text-teal-300">
                      {member.isLeader ? 'Group Leader' : member.role}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 truncate">
                    {member.moduleFocus}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
