import React, { useCallback, useEffect, useState } from 'react';
import { KeyRound, ShieldCheck, Users } from 'lucide-react';
import { useOpd } from '../../store/opdStore';
import { ROLE_LABELS } from '../../utils/security';
import {
  listLocalTeamMembers,
  rotateLocalTeamPassword,
  setLocalMemberPassword,
} from '../../utils/teamAuthFallback';
import type { UserRole } from '../../types/opd';

interface MemberRow {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  title: string;
  isLeader: boolean;
  hasCustomPassword: boolean;
}

export function TeamAccessPanel() {
  const { authToken, authMode, isGroupLeader, authEnvLocked } = useOpd();
  const [members, setMembers] = useState<MemberRow[]>([]);
  const [editingEmail, setEditingEmail] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [sharedPassword, setSharedPassword] = useState('');
  const [statusMsg, setStatusMsg] = useState<{ text: string; tone: 'ok' | 'err' } | null>(null);
  const [busy, setBusy] = useState(false);

  const loadMembers = useCallback(async () => {
    if (!authToken || !isGroupLeader) return;
    if (authMode === 'local') {
      setMembers(listLocalTeamMembers());
      return;
    }
    try {
      const res = await fetch('/api/auth/members', {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (!res.ok) return;
      const data = (await res.json()) as { members?: MemberRow[] };
      if (Array.isArray(data.members)) setMembers(data.members);
    } catch {
      // ignore transient error
    }
  }, [authMode, authToken, isGroupLeader]);

  useEffect(() => {
    void loadMembers();
  }, [loadMembers]);

  if (!isGroupLeader || !authToken) return null;

  async function saveMemberPassword(email: string, clearCustom = false) {
    setStatusMsg(null);
    setBusy(true);
    try {
      if (authMode === 'local') {
        const res = await setLocalMemberPassword(email, newPassword, clearCustom);
        if (!res.ok) {
          setStatusMsg({ text: res.error ?? 'Could not update password.', tone: 'err' });
          return;
        }
        setEditingEmail(null);
        setNewPassword('');
        setStatusMsg({
          text: clearCustom
            ? `Reset ${email} to use the shared team password.`
            : `Saved personal password for ${email}. Share it privately with them.`,
          tone: 'ok',
        });
        await loadMembers();
        return;
      }
      const res = await fetch('/api/auth/member-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify(clearCustom ? { email, clearCustom: true } : { email, password: newPassword }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setStatusMsg({ text: data.error ?? 'Could not update password.', tone: 'err' });
        return;
      }
      setEditingEmail(null);
      setNewPassword('');
      setStatusMsg({
        text: clearCustom
          ? `Reset ${email} to use the shared team password.`
          : `Saved personal password for ${email}. Share it privately with them.`,
        tone: 'ok',
      });
      await loadMembers();
    } finally {
      setBusy(false);
    }
  }

  async function rotateSharedPassword(e: React.FormEvent) {
    e.preventDefault();
    setStatusMsg(null);
    setBusy(true);
    try {
      if (authMode === 'local') {
        const res = await rotateLocalTeamPassword(sharedPassword);
        if (!res.ok) {
          setStatusMsg({ text: res.error ?? 'Could not update shared password.', tone: 'err' });
          return;
        }
        setSharedPassword('');
        setStatusMsg({ text: 'Shared team access password updated.', tone: 'ok' });
        return;
      }
      const res = await fetch('/api/auth/team-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ password: sharedPassword }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setStatusMsg({ text: data.error ?? 'Could not update shared password.', tone: 'err' });
        return;
      }
      setSharedPassword('');
      setStatusMsg({ text: 'Shared team access password updated.', tone: 'ok' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="bg-white dark:bg-[#111A1E] border border-teal-200/80 dark:border-teal-900/60 rounded-xl p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-teal-500 to-cyan-600 text-white flex items-center justify-center shrink-0">
            <Users className="w-4 h-4" />
          </div>
          <div>
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Authorized Group Access (6 Members)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Only these 6 accounts can sign in. Assign personal passwords or rotate the shared team passcode.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
          <ShieldCheck className="w-4 h-4" />
          <span>Allowlist Enforced</span>
        </div>
      </div>

      {statusMsg && (
        <p
          role="status"
          className={`text-xs font-medium rounded-lg px-3 py-2 border ${
            statusMsg.tone === 'ok'
              ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-200'
              : 'bg-red-50 dark:bg-red-950/30 border-red-200 dark:border-red-900 text-red-800 dark:text-red-200'
          }`}
        >
          {statusMsg.text}
        </p>
      )}

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] text-slate-500">
              <th className="py-2 pr-4">Member</th>
              <th className="py-2 px-3">Assigned Login Email</th>
              <th className="py-2 px-3">Role</th>
              <th className="py-2 px-3">Password Mode</th>
              <th className="py-2 pl-3 text-right">Manage</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {members.map((m) => (
              <tr key={m.email}>
                <td className="py-2.5 pr-4 font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                  {m.name}
                  {m.isLeader ? <span className="ml-1.5 text-[11px] text-teal-700 dark:text-teal-300 font-medium">(Leader)</span> : null}
                </td>
                <td className="py-2.5 px-3 font-mono text-[11px] text-slate-600 dark:text-slate-300 whitespace-nowrap">
                  {m.email}
                </td>
                <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                  {ROLE_LABELS[m.role]}
                </td>
                <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                  {m.hasCustomPassword ? 'Personal password' : 'Shared team password'}
                </td>
                <td className="py-2.5 pl-3 text-right whitespace-nowrap">
                  {editingEmail === m.email ? (
                    <div className="inline-flex items-center gap-1.5">
                      <input
                        type="password"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="Min 8 chars + digit"
                        className="h-8 w-36 px-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#091117] text-xs"
                      />
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void saveMemberPassword(m.email)}
                        className="h-8 px-2.5 rounded bg-[#0B6E69] text-white font-semibold"
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => { setEditingEmail(null); setNewPassword(''); }}
                        className="h-8 px-2 rounded border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => { setEditingEmail(m.email); setNewPassword(''); setStatusMsg(null); }}
                        className="h-7 px-2.5 rounded border border-slate-300 dark:border-slate-700 hover:border-teal-500 text-[11px] font-semibold inline-flex items-center gap-1"
                      >
                        <KeyRound className="w-3 h-3" />
                        <span>{m.hasCustomPassword ? 'Change' : 'Set Personal'}</span>
                      </button>
                      {m.hasCustomPassword && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void saveMemberPassword(m.email, true)}
                          className="h-7 px-2 rounded border border-slate-200 dark:border-slate-700 text-[11px] text-slate-500 hover:text-slate-800 dark:hover:text-white"
                        >
                          Reset
                        </button>
                      )}
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {!authEnvLocked ? (
        <form onSubmit={rotateSharedPassword} className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center gap-2.5">
          <label htmlFor="rotate-team-pw" className="text-xs font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap">
            Rotate shared team password:
          </label>
          <input
            id="rotate-team-pw"
            type="password"
            value={sharedPassword}
            onChange={(e) => setSharedPassword(e.target.value)}
            placeholder="New password (min 8 chars + number)"
            className="h-9 flex-1 max-w-xs px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#091117] text-xs"
          />
          <button
            type="submit"
            disabled={busy || sharedPassword.length < 8}
            className="h-9 px-3.5 rounded-lg bg-[#0B6E69] hover:bg-[#085652] disabled:opacity-50 text-white text-xs font-semibold"
          >
            Update Shared Password
          </button>
        </form>
      ) : (
        <p className="pt-3 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
          Shared team passcode is locked via environment secret <span className="font-mono">TEAM_ACCESS_PASSCODE</span>. Update it in Secrets to rotate.
        </p>
      )}
    </section>
  );
}
