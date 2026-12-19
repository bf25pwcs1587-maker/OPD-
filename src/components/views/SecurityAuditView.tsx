import React, { useRef, useState } from 'react';
import { CheckCircle2, Download, Lock, RotateCcw, ShieldAlert, ShieldCheck, Upload } from 'lucide-react';
import { useOpd } from '../../store/opdStore';
import { formatShortTime } from '../../utils/clinical';
import { ROLE_LABELS, ROLE_PERMISSIONS, verifyAuditChain, type AuditVerificationResult } from '../../utils/security';
import type { UserRole } from '../../types/opd';
import { TeamAccessPanel } from './TeamAccessPanel';

const ROLES_LIST: UserRole[] = ['admin', 'doctor', 'receptionist', 'pharmacist', 'patient'];

export function SecurityAuditView() {
  const { db, exportBackupJson, importBackupJson, resetDemoData, signOut } = useOpd();
  const [verifyResult, setVerifyResult] = useState<AuditVerificationResult | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [severityFilter, setSeverityFilter] = useState<'all' | 'info' | 'warning' | 'security'>('all');
  const [confirmReset, setConfirmReset] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  if (!db) return null;

  const filteredLogs = db.auditLogs.filter(
    (log) => severityFilter === 'all' || log.severity === severityFilter
  );

  async function handleVerifyChain() {
    setVerifying(true);
    try {
      const result = await verifyAuditChain(db!.auditLogs);
      setVerifyResult(result);
    } finally {
      setVerifying(false);
    }
  }

  function handleExportBackup() {
    const json = exportBackupJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pulsecare-opd-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleImportFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        importBackupJson(reader.result);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            Security & Tamper-Evident Audit Log
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
            Every clinical mutation appends a SHA-256 hash-chained entry linked to the previous record.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleVerifyChain}
            disabled={verifying}
            className="h-10 px-4 rounded-lg bg-[#0B6E69] hover:bg-[#085652] text-white text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>{verifying ? 'Verifying...' : 'Verify Chain Integrity'}</span>
          </button>
          <button
            type="button"
            onClick={signOut}
            className="h-10 px-4 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <Lock className="w-3.5 h-3.5" />
            <span>Lock Session</span>
          </button>
        </div>
      </div>

      {/* Integrity Verification Result */}
      {verifyResult && (
        <div
          role="status"
          className={`p-4 rounded-xl border flex items-start gap-3 text-sm ${
            verifyResult.valid
              ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900 text-emerald-900 dark:text-emerald-200'
              : 'bg-red-50 dark:bg-red-950/30 border-red-200 dark:border-red-900 text-red-900 dark:text-red-200'
          }`}
        >
          {verifyResult.valid ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
          ) : (
            <ShieldAlert className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
          )}
          <div>
            <p className="font-semibold">
              {verifyResult.valid
                ? `Audit chain verified — ${verifyResult.checkedCount} consecutive entries intact`
                : 'Integrity violation detected'}
            </p>
            <p className="text-xs opacity-90 mt-0.5">
              {verifyResult.valid
                ? 'Every SHA-256 content hash and previous-link pointer matches from genesis to latest event.'
                : verifyResult.reason}
            </p>
          </div>
        </div>
      )}

      {/* Safeguards Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-[#111A1E] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-500">Credential Hashing</p>
          <p className="font-display text-sm font-bold text-slate-900 dark:text-white mt-1">Server scrypt</p>
          <p className="text-[11px] text-slate-500 mt-0.5">6-member strict allowlist</p>
        </div>
        <div className="bg-white dark:bg-[#111A1E] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-500">Session Storage</p>
          <p className="font-display text-sm font-bold text-slate-900 dark:text-white mt-1">Memory Only</p>
          <p className="text-[11px] text-slate-500 mt-0.5">15 min inactivity auto-lock</p>
        </div>
        <div className="bg-white dark:bg-[#111A1E] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-500">Input Protection</p>
          <p className="font-display text-sm font-bold text-slate-900 dark:text-white mt-1">Schema & CSV Safe</p>
          <p className="text-[11px] text-slate-500 mt-0.5">ID masking & formula guard</p>
        </div>
        <div className="bg-white dark:bg-[#111A1E] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-500">Recorded Events</p>
          <p className="font-mono text-xl font-bold text-slate-900 dark:text-white tabular-nums mt-0.5">{db.auditLogs.length}</p>
          <p className="text-[11px] text-slate-500 mt-0.5">Append-only chain</p>
        </div>
      </div>

      {/* Group Leader only: 6-member authorized access management */}
      <TeamAccessPanel />

      {/* Audit Log Table */}
      <section className="bg-white dark:bg-[#111A1E] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
            Immutable Event Log
          </h3>
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800/70 rounded-lg">
            {(['all', 'security', 'warning', 'info'] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setSeverityFilter(s)}
                className={`px-2.5 py-1 rounded text-xs font-medium transition-colors ${
                  severityFilter === s
                    ? 'bg-white dark:bg-[#111A1E] text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {s[0].toUpperCase() + s.slice(1)}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                <th className="py-2.5 px-4">Time</th>
                <th className="py-2.5 px-4">Actor</th>
                <th className="py-2.5 px-4">Action</th>
                <th className="py-2.5 px-4">Summary</th>
                <th className="py-2.5 px-4 hidden lg:table-cell">SHA-256 Digest</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {filteredLogs.slice(0, 30).map((log) => (
                <tr key={log.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                  <td className="py-3 px-4 font-mono text-slate-500 tabular-nums whitespace-nowrap">
                    {formatShortTime(log.timestamp)}
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    <p className="font-semibold text-slate-900 dark:text-white">{log.actorName}</p>
                    <p className="text-[11px] text-slate-500">{ROLE_LABELS[log.actorRole]}</p>
                  </td>
                  <td className="py-3 px-4 font-mono text-[11px] whitespace-nowrap text-slate-700 dark:text-slate-300">
                    {log.action}
                  </td>
                  <td className="py-3 px-4 text-slate-700 dark:text-slate-300 min-w-[220px]">
                    {log.summary}
                  </td>
                  <td className="py-3 px-4 hidden lg:table-cell font-mono text-[11px] text-slate-500 whitespace-nowrap">
                    {log.hash.slice(0, 14)}…
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* RBAC Matrix */}
      <section className="bg-white dark:bg-[#111A1E] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
        <h3 className="font-display text-base font-bold text-slate-900 dark:text-white mb-1">
          Role-Based Access Control (RBAC) Matrix
        </h3>
        <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
          Active module authorization enforced by the application store and navigation router.
        </p>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] text-slate-500">
                <th className="py-2 pr-4">Role</th>
                <th className="py-2 px-3">Authorized Modules</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {ROLES_LIST.map((role) => (
                <tr key={role}>
                  <td className="py-2.5 pr-4 font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                    {ROLE_LABELS[role]}
                  </td>
                  <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300">
                    {ROLE_PERMISSIONS[role].map((m) => m[0].toUpperCase() + m.slice(1)).join(' · ')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Backup & Recovery Controls */}
      <section className="bg-white dark:bg-[#111A1E] border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
            Local Vault Backup & Restore
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Download a full JSON snapshot or restore a verified clinic dataset.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportBackup}
            className="h-9 px-3.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export JSON</span>
          </button>
          <input ref={fileRef} type="file" accept="application/json" onChange={handleImportFile} className="hidden" />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="h-9 px-3.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Restore JSON</span>
          </button>
          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="h-9 px-3.5 rounded-lg border border-red-200 dark:border-red-900 text-red-700 dark:text-red-400 text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Demo Data</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={async () => {
                await resetDemoData();
                setConfirmReset(false);
                setVerifyResult(null);
              }}
              className="h-9 px-3.5 rounded-lg bg-red-700 text-white text-xs font-semibold"
            >
              Confirm Reset
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
