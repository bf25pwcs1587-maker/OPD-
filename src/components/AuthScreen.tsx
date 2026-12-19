import React, { useState } from 'react';
import {
  Activity,
  ArrowRight,
  Eye,
  EyeOff,
  Lock,
  Moon,
  Pill,
  ShieldCheck,
  Stethoscope,
  Sun,
  UserCheck,
  UserRound,
  Users,
} from 'lucide-react';
import { HERO_CLINIC_IMAGE, PROJECT_TEAM } from '../data/seed';
import { useOpd } from '../store/opdStore';
import type { UserRole } from '../types/opd';
import { Avatar } from './Avatar';

const ROLE_OPTIONS: Array<{
  role: UserRole;
  label: string;
  account: string;
  desc: string;
  gradient: string;
  hoverBorder: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    role: 'admin',
    label: 'Clinic Admin',
    account: 'Talha Mahmood',
    desc: 'Full workspace, security & audit chain',
    gradient: 'from-teal-500 to-cyan-600',
    hoverBorder: 'hover:border-teal-400 dark:hover:border-teal-500',
    icon: ShieldCheck,
  },
  {
    role: 'doctor',
    label: 'Physician',
    account: 'Dr. Sana Afridi',
    desc: 'Consultations, vitals & e-prescriptions',
    gradient: 'from-violet-500 to-indigo-600',
    hoverBorder: 'hover:border-violet-400 dark:hover:border-violet-500',
    icon: Stethoscope,
  },
  {
    role: 'receptionist',
    label: 'Front Desk',
    account: 'Manzar Ali',
    desc: 'Registration, queue tokens & billing',
    gradient: 'from-blue-500 to-sky-600',
    hoverBorder: 'hover:border-blue-400 dark:hover:border-blue-500',
    icon: UserCheck,
  },
  {
    role: 'pharmacist',
    label: 'Pharmacy / Lab',
    account: 'Shifa Khan',
    desc: 'Dispensing, stock & diagnostic reports',
    gradient: 'from-rose-500 to-pink-600',
    hoverBorder: 'hover:border-rose-400 dark:hover:border-rose-500',
    icon: Pill,
  },
  {
    role: 'patient',
    label: 'Patient Portal',
    account: 'Usman Raza',
    desc: 'Appointments, queue wait & invoices',
    gradient: 'from-amber-500 to-orange-500',
    hoverBorder: 'hover:border-amber-400 dark:hover:border-amber-500',
    icon: UserRound,
  },
];

export function AuthScreen() {
  const { signInWithCredentials, quickSignInRole, createLocalAccount, darkMode, toggleDarkMode } = useOpd();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('admin@pulsecare.opd');
  const [password, setPassword] = useState('PulseCare2026');
  const [registerRole, setRegisterRole] = useState<UserRole>('patient');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [heroFailed, setHeroFailed] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res =
        mode === 'login'
          ? await signInWithCredentials(email, password)
          : await createLocalAccount(name, email, password, registerRole);
      if (!res.ok) setError(res.error ?? 'Authentication failed.');
    } finally {
      setBusy(false);
    }
  }

  async function handleQuickRole(role: UserRole) {
    setError('');
    setBusy(true);
    try {
      const res = await quickSignInRole(role);
      if (!res.ok) setError(res.error ?? 'Could not sign in.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F2F7FA] app-canvas dark:bg-[#091117] text-slate-900 dark:text-slate-100">
      {/* Minimal 3-Zone Top Bar with vibrant gradient accent line */}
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
            Access Portal
          </a>
          <a href="#quick-roles" className="hover:text-blue-700 dark:hover:text-blue-300 transition-colors whitespace-nowrap shrink-0">
            Role Workspaces
          </a>
          <a href="#project-group" className="hover:text-violet-700 dark:hover:text-violet-300 transition-colors whitespace-nowrap shrink-0">
            Project Team
          </a>
        </nav>
        <button
          type="button"
          onClick={toggleDarkMode}
          aria-label={darkMode ? 'Switch to light theme' : 'Switch to dark theme'}
          className="w-10 h-10 flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60 text-slate-600 dark:text-amber-300 hover:border-teal-400 transition-colors shrink-0"
        >
          {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>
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
                  University Software Engineering Semester Project
                </p>
                <h1 className="font-display text-[clamp(1.85rem,3vw,2.65rem)] font-bold text-white leading-[1.14] tracking-tight text-balance max-w-xl">
                  Outpatient care, organized from arrival to prescription.
                </h1>
                <p className="mt-3 text-sm sm:text-[15px] text-cyan-50/95 max-w-lg leading-relaxed">
                  PulseCare OPD connects triage queues, electronic health records, doctor consultations, billing, pharmacy, and lab tracking inside one colorful, role-secured workspace.
                </p>
                <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-teal-100/95">
                  <span>PBKDF2 Password Hashing</span>
                  <span aria-hidden="true">·</span>
                  <span>SHA-256 Audit Chain</span>
                  <span aria-hidden="true">·</span>
                  <span>Role-Based Access Control</span>
                  <span aria-hidden="true">·</span>
                  <span>Local Vault Persistence</span>
                </div>
              </div>
            </div>

            {/* Colorful Stat Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
              <div className="bg-white/90 dark:bg-[#111A22] border border-teal-200/80 dark:border-teal-900/60 rounded-xl p-4 shadow-xs">
                <p className="font-mono text-2xl font-bold text-teal-600 dark:text-teal-400 tabular-nums">6</p>
                <p className="text-xs font-medium text-slate-600 dark:text-slate-400 mt-0.5">Clinical Departments</p>
              </div>
              <div className="bg-white/90 dark:bg-[#111A22] border border-violet-200/80 dark:border-violet-900/60 rounded-xl p-4 shadow-xs">
                <p className="font-mono text-2xl font-bold text-violet-600 dark:text-violet-400 tabular-nums">5</p>
                <p className="text-xs font-medium text-slate-600 dark:text-slate-400 mt-0.5">RBAC User Roles</p>
              </div>
              <div className="bg-white/90 dark:bg-[#111A22] border border-blue-200/80 dark:border-blue-900/60 rounded-xl p-4 shadow-xs">
                <p className="font-mono text-2xl font-bold text-blue-600 dark:text-blue-400 tabular-nums">10</p>
                <p className="text-xs font-medium text-slate-600 dark:text-slate-400 mt-0.5">Integrated Modules</p>
              </div>
              <div className="bg-white/90 dark:bg-[#111A22] border border-emerald-200/80 dark:border-emerald-900/60 rounded-xl p-4 shadow-xs">
                <p className="font-mono text-2xl font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">SHA-256</p>
                <p className="text-xs font-medium text-slate-600 dark:text-slate-400 mt-0.5">Audit Chain Integrity</p>
              </div>
            </div>
          </div>

          {/* Right Auth Form Card */}
          <div className="lg:col-span-5 bg-white dark:bg-[#111A22] border border-slate-200/90 dark:border-slate-800 rounded-2xl overflow-hidden shadow-lg shadow-slate-900/5 flex flex-col justify-between">
            <div className="h-1.5 bg-gradient-to-r from-teal-500 via-cyan-500 to-blue-600" />
            <div className="p-6 sm:p-8 flex-1 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-4 mb-6">
                  <div>
                    <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                      {mode === 'login' ? 'Sign in to workspace' : 'Create local account'}
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      Session tokens stay in memory only and lock after 15 min idle.
                    </p>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-teal-50 to-cyan-100 dark:from-teal-950 dark:to-cyan-900/60 flex items-center justify-center shrink-0">
                    <Lock className="w-5 h-5 text-teal-700 dark:text-teal-300" />
                  </div>
                </div>

                {/* Segmented mode switch */}
                <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 dark:bg-slate-800/70 rounded-lg mb-6">
                  <button
                    type="button"
                    onClick={() => { setMode('login'); setError(''); }}
                    className={`py-2 text-xs font-semibold rounded-md transition-colors ${
                      mode === 'login'
                        ? 'bg-white dark:bg-[#111A22] text-teal-700 dark:text-teal-300 shadow-sm'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    onClick={() => { setMode('register'); setError(''); }}
                    className={`py-2 text-xs font-semibold rounded-md transition-colors ${
                      mode === 'register'
                        ? 'bg-white dark:bg-[#111A22] text-blue-700 dark:text-blue-300 shadow-sm'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    Register Account
                  </button>
                </div>

                <form onSubmit={handleSubmit} className="space-y-4">
                  {mode === 'register' && (
                    <div>
                      <label htmlFor="auth-name" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                        Full name
                      </label>
                      <input
                        id="auth-name"
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="e.g., Maryam Iqbal"
                        className="w-full h-11 px-3.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#091117] text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500/40 focus:border-teal-600"
                      />
                    </div>
                  )}

                  <div>
                    <label htmlFor="auth-email" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                      Email address
                    </label>
                    <input
                      id="auth-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="admin@pulsecare.opd"
                      className="w-full h-11 px-3.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#091117] text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500/40 focus:border-teal-600"
                    />
                  </div>

                  <div>
                    <label htmlFor="auth-password" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                      Password
                    </label>
                    <div className="relative">
                      <input
                        id="auth-password"
                        type={showPassword ? 'text' : 'password'}
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="At least 8 chars with letters & digits"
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

                  {mode === 'register' && (
                    <div>
                      <label htmlFor="auth-role" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                        Account role
                      </label>
                      <select
                        id="auth-role"
                        value={registerRole}
                        onChange={(e) => setRegisterRole(e.target.value as UserRole)}
                        className="w-full h-11 px-3.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#091117] text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500/40 focus:border-teal-600"
                      >
                        <option value="patient">Patient Portal</option>
                        <option value="receptionist">Front Desk Receptionist</option>
                        <option value="doctor">Physician</option>
                        <option value="pharmacist">Pharmacist / Lab</option>
                      </select>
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
                    <span>{busy ? 'Verifying...' : mode === 'login' ? 'Enter Clinic Workspace' : 'Create & Enter'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </form>

                {mode === 'login' && (
                  <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
                    Demo credentials pre-filled (<span className="font-mono text-teal-700 dark:text-teal-300">admin@pulsecare.opd</span> / <span className="font-mono text-teal-700 dark:text-teal-300">PulseCare2026</span>).
                  </p>
                )}
              </div>

              <div className="mt-6 pt-5 border-t border-slate-100 dark:border-slate-800 flex items-center gap-2.5 text-xs text-slate-600 dark:text-slate-400">
                <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>Stored locally in your browser with PBKDF2-SHA256 credential hashing.</span>
              </div>
            </div>
          </div>
        </div>

        {/* Vibrant One-Click Role Switcher Strip */}
        <section id="quick-roles" className="mt-10 pt-8 border-t border-slate-200/80 dark:border-slate-800">
          <div className="mb-5">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Explore by Role Workspace
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Each role enforces least-privilege module visibility with its own color-coded workspace.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
            {ROLE_OPTIONS.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.role}
                  type="button"
                  disabled={busy}
                  onClick={() => handleQuickRole(item.role)}
                  className={`text-left p-4 rounded-xl bg-white dark:bg-[#111A22] border border-slate-200/90 dark:border-slate-800 ${item.hoverBorder} shadow-xs hover:shadow-md transition-all group`}
                >
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <div className={`w-9 h-9 rounded-lg bg-gradient-to-br ${item.gradient} text-white flex items-center justify-center shadow-sm`}>
                      <Icon className="w-4 h-4" />
                    </div>
                    <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-slate-700 dark:group-hover:text-white transition-transform group-hover:translate-x-0.5" />
                  </div>
                  <span className="font-display text-sm font-bold text-slate-900 dark:text-white">
                    {item.label}
                  </span>
                  <p className="text-xs font-medium text-slate-600 dark:text-slate-300 mt-0.5">{item.account}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 leading-snug">{item.desc}</p>
                </button>
              );
            })}
          </div>
        </section>

        {/* Colorful Semester Project Team Bar */}
        <section id="project-group" className="mt-10 pt-8 border-t border-slate-200/80 dark:border-slate-800">
          <div className="flex items-center gap-2 mb-5">
            <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-violet-500 to-fuchsia-600 text-white flex items-center justify-center">
              <Users className="w-3.5 h-3.5" />
            </div>
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Software Engineering Project Team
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
