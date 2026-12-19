import React, { useMemo, useState } from 'react';
import { Clock, Plus, Printer, Search, Stethoscope, X } from 'lucide-react';
import { useOpd } from '../../store/opdStore';
import type { QueueEntry, QueueStatus, TriagePriority } from '../../types/opd';
import { estimateWaitMinutes, formatShortTime } from '../../utils/clinical';
import { PriorityFirstTriageStrategy, StrictFifoTriageStrategy, TriageQueueSorter } from '../../utils/patterns';
import { canPerformAction } from '../../utils/security';

const PRIORITY_STYLES: Record<TriagePriority, string> = {
  emergency: 'text-red-700 dark:text-red-400 font-semibold',
  urgent: 'text-amber-700 dark:text-amber-400 font-semibold',
  routine: 'text-slate-600 dark:text-slate-400',
};

const STATUS_FILTERS: Array<{ id: 'all' | QueueStatus; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'waiting', label: 'Waiting' },
  { id: 'in_consultation', label: 'In Consult' },
  { id: 'completed', label: 'Completed' },
  { id: 'skipped', label: 'Skipped' },
];

export function QueueView() {
  const { db, session, triageMode, setTriageMode, checkInToQueue, updateQueueStatus, openConsultationForQueue } = useOpd();
  const [statusFilter, setStatusFilter] = useState<'all' | QueueStatus>('all');
  const [deptFilter, setDeptFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [slipEntry, setSlipEntry] = useState<QueueEntry | null>(null);

  // Add-to-queue form
  const [patientId, setPatientId] = useState('');
  const [doctorId, setDoctorId] = useState('');
  const [priority, setPriority] = useState<TriagePriority>('routine');
  const [complaint, setComplaint] = useState('');
  const [formError, setFormError] = useState('');

  const departments = useMemo(
    () => Array.from(new Set(db?.doctors.map((d) => d.department) ?? [])),
    [db]
  );

  const sorter = useMemo(
    () =>
      new TriageQueueSorter(
        triageMode === 'priority_first' ? new PriorityFirstTriageStrategy() : new StrictFifoTriageStrategy()
      ),
    [triageMode]
  );

  const filteredQueue = useMemo(() => {
    if (!db || !session) return [];
    const isPatient = session.role === 'patient';
    const q = search.trim().toLowerCase();
    return sorter.order(
      db.queue.filter((entry) => {
        if (isPatient && entry.patientId !== session.linkedPatientId) return false;
        if (statusFilter !== 'all' && entry.status !== statusFilter) return false;
        if (deptFilter !== 'all' && entry.department !== deptFilter) return false;
        if (q) {
          const hay = `${entry.tokenNumber} ${entry.patientName} ${entry.mrn} ${entry.doctorName} ${entry.complaint}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
    );
  }, [db, session, sorter, statusFilter, deptFilter, search]);

  if (!db || !session) return null;

  const canManage = canPerformAction(session.role, 'manage_queue');
  const canConsult = canPerformAction(session.role, 'create_consultation');

  function handleCheckIn(e: React.FormEvent) {
    e.preventDefault();
    setFormError('');
    if (!patientId) {
      setFormError('Please select a patient.');
      return;
    }
    if (!doctorId) {
      setFormError('Please select a doctor.');
      return;
    }
    if (complaint.trim().length < 3) {
      setFormError('Please enter a brief chief complaint (at least 3 characters).');
      return;
    }
    const res = checkInToQueue(patientId, doctorId, priority, complaint);
    if (!res.ok) {
      setFormError(res.error ?? 'Could not issue token.');
      return;
    }
    if (res.data) setSlipEntry(res.data);
    setShowAdd(false);
    setPatientId('');
    setDoctorId('');
    setPriority('routine');
    setComplaint('');
  }

  function handleCallNext() {
    const next = sorter.order(db!.queue.filter((e) => e.status === 'waiting'))[0];
    if (!next) return;
    updateQueueStatus(next.id, 'in_consultation');
  }

  const waitingTotal = db.queue.filter((e) => e.status === 'waiting').length;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            Live OPD Queue
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
            {triageMode === 'priority_first'
              ? 'Priority-First strategy: Emergency, Urgent, then Routine FIFO.'
              : 'Strict FIFO strategy: ordered strictly by arrival time.'}
          </p>
        </div>
        {canManage && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCallNext}
              disabled={waitingTotal === 0}
              className="h-10 px-4 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111A1E] hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 text-xs font-semibold text-slate-800 dark:text-slate-100 whitespace-nowrap"
            >
              Call Next ({waitingTotal})
            </button>
            <button
              type="button"
              onClick={() => setShowAdd(true)}
              className="h-10 px-4 rounded-lg bg-[#0B6E69] hover:bg-[#085652] text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>Issue Token</span>
            </button>
          </div>
        )}
      </div>

      {/* Filters Toolbar */}
      <div className="bg-white dark:bg-[#111A1E] border border-slate-200 dark:border-slate-800 rounded-xl p-3 sm:p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800/70 rounded-lg overflow-x-auto">
          {STATUS_FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setStatusFilter(f.id)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                statusFilter === f.id
                  ? 'bg-white dark:bg-[#111A1E] text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          <div className="relative flex-1 sm:w-56">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search token or patient"
              aria-label="Search queue"
              className="w-full h-9 pl-9 pr-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1215] text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0B6E69]/40"
            />
          </div>
          <select
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            aria-label="Filter by department"
            className="h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1215] text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-[#0B6E69]/40"
          >
            <option value="all">All Departments</option>
            {departments.map((d) => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>
          <select
            value={triageMode}
            onChange={(e) => setTriageMode(e.target.value as 'priority_first' | 'strict_fifo')}
            aria-label="Select triage sorting strategy"
            className="h-9 px-3 rounded-lg border border-teal-300 dark:border-teal-800 bg-teal-50/70 dark:bg-teal-950/30 text-xs font-semibold text-teal-800 dark:text-teal-200 focus:outline-none focus:ring-2 focus:ring-[#0B6E69]/40"
          >
            <option value="priority_first">Strategy: Priority First</option>
            <option value="strict_fifo">Strategy: Strict FIFO</option>
          </select>
        </div>
      </div>

      {/* Queue List Table (Desktop) / Cards (Mobile) */}
      <div className="bg-white dark:bg-[#111A1E] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        {filteredQueue.length === 0 ? (
          <div className="p-12 text-center">
            <Clock className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">No matching queue tokens</p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Try clearing your filter or issue a new walk-in token.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-4">Token</th>
                  <th className="py-3 px-4">Patient</th>
                  <th className="py-3 px-4 hidden md:table-cell">Doctor & Room</th>
                  <th className="py-3 px-4">Priority</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 hidden sm:table-cell text-right">Wait / Time</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                {filteredQueue.map((entry) => {
                  const waitMins = estimateWaitMinutes(entry, db.queue);
                  return (
                    <tr key={entry.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                      <td className="py-3.5 px-4 font-mono font-semibold text-slate-900 dark:text-white tabular-nums whitespace-nowrap">
                        {entry.tokenNumber}
                      </td>
                      <td className="py-3.5 px-4 min-w-[160px]">
                        <p className="font-semibold text-slate-900 dark:text-white">{entry.patientName}</p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate max-w-[240px]">
                          <span className="font-mono">{entry.mrn}</span> · {entry.complaint}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 hidden md:table-cell">
                        <p className="text-slate-800 dark:text-slate-200 text-xs font-medium">{entry.doctorName}</p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {entry.department} · {entry.room}
                        </p>
                      </td>
                      <td className={`py-3.5 px-4 text-xs whitespace-nowrap ${PRIORITY_STYLES[entry.priority]}`}>
                        {entry.priority[0].toUpperCase() + entry.priority.slice(1)}
                      </td>
                      <td className="py-3.5 px-4 text-xs whitespace-nowrap text-slate-700 dark:text-slate-300">
                        {entry.status === 'in_consultation'
                          ? 'In consultation'
                          : entry.status[0].toUpperCase() + entry.status.slice(1)}
                      </td>
                      <td className="py-3.5 px-4 hidden sm:table-cell text-right font-mono text-xs text-slate-600 dark:text-slate-400 tabular-nums whitespace-nowrap">
                        {entry.status === 'waiting' ? `~${waitMins} min` : formatShortTime(entry.checkedInAt)}
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {canConsult && (entry.status === 'in_consultation' || entry.status === 'waiting') && (
                            <button
                              type="button"
                              onClick={() => {
                                if (entry.status === 'waiting') updateQueueStatus(entry.id, 'in_consultation');
                                openConsultationForQueue(entry.id);
                              }}
                              aria-label={`Consult ${entry.patientName}`}
                              className="h-8 px-2.5 rounded-lg bg-[#0B6E69] hover:bg-[#085652] text-white text-xs font-medium inline-flex items-center gap-1"
                            >
                              <Stethoscope className="w-3.5 h-3.5" />
                              <span className="hidden sm:inline">Consult</span>
                            </button>
                          )}
                          {canManage && entry.status === 'waiting' && (
                            <button
                              type="button"
                              onClick={() => updateQueueStatus(entry.id, 'skipped')}
                              className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              Skip
                            </button>
                          )}
                          {canManage && entry.status === 'skipped' && (
                            <button
                              type="button"
                              onClick={() => updateQueueStatus(entry.id, 'waiting')}
                              className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              Re-queue
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setSlipEntry(entry)}
                            aria-label={`Print token slip for ${entry.tokenNumber}`}
                            className="h-8 w-8 rounded-lg border border-slate-200 dark:border-slate-700 inline-flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            <Printer className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Issue Token Modal */}
      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Issue OPD Token">
          <div className="absolute inset-0 bg-slate-950/50 backdrop-blur-xs" onClick={() => setShowAdd(false)} />
          <div className="relative w-full max-w-md bg-white dark:bg-[#111A1E] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">Issue Walk-In Token</h3>
              <button
                type="button"
                onClick={() => setShowAdd(false)}
                aria-label="Close modal"
                className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCheckIn} className="space-y-4">
              <div>
                <label htmlFor="q-patient" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Patient
                </label>
                <select
                  id="q-patient"
                  value={patientId}
                  onChange={(e) => setPatientId(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1215] text-sm"
                >
                  <option value="">Select patient...</option>
                  {db.patients.map((p) => (
                    <option key={p.id} value={p.id}>{p.fullName} ({p.mrn})</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="q-doctor" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Consulting Doctor
                </label>
                <select
                  id="q-doctor"
                  value={doctorId}
                  onChange={(e) => setDoctorId(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1215] text-sm"
                >
                  <option value="">Select doctor...</option>
                  {db.doctors.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} · {d.department} ({d.room})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="q-priority" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Triage Priority
                </label>
                <select
                  id="q-priority"
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as TriagePriority)}
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1215] text-sm"
                >
                  <option value="routine">Routine</option>
                  <option value="urgent">Urgent (High Fever / Acute Pain)</option>
                  <option value="emergency">Emergency (Immediate Escalation)</option>
                </select>
              </div>
              <div>
                <label htmlFor="q-complaint" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Chief Complaint
                </label>
                <textarea
                  id="q-complaint"
                  rows={2}
                  value={complaint}
                  onChange={(e) => setComplaint(e.target.value)}
                  placeholder="Brief symptoms or visit reason"
                  className="w-full p-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1215] text-sm"
                />
              </div>
              {formError && (
                <p role="alert" className="text-xs font-medium text-red-700 dark:text-red-400">
                  {formError}
                </p>
              )}
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAdd(false)}
                  className="h-10 px-4 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="h-10 px-5 rounded-lg bg-[#0B6E69] hover:bg-[#085652] text-white text-xs font-semibold"
                >
                  Issue Token
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Printable Token Slip Modal */}
      {slipEntry && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="OPD Token Slip">
          <div className="absolute inset-0 bg-slate-950/50 backdrop-blur-xs no-print" onClick={() => setSlipEntry(null)} />
          <div className="relative w-full max-w-sm bg-white dark:bg-[#111A1E] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 text-center shadow-xl">
            <p className="font-display text-sm font-bold text-slate-900 dark:text-white">PulseCare OPD</p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{slipEntry.department} · {slipEntry.room}</p>
            <div className="my-5 py-5 border-y border-dashed border-slate-300 dark:border-slate-700">
              <p className="text-xs text-slate-500 dark:text-slate-400">Token Number</p>
              <p className="font-mono text-4xl font-bold text-[#0B6E69] dark:text-[#6EE7DF] tabular-nums mt-1">
                {slipEntry.tokenNumber}
              </p>
              <p className="text-sm font-semibold text-slate-900 dark:text-white mt-3">{slipEntry.patientName}</p>
              <p className="font-mono text-xs text-slate-500 dark:text-slate-400">{slipEntry.mrn}</p>
            </div>
            <div className="text-xs text-slate-600 dark:text-slate-400 space-y-1">
              <p><span className="font-medium text-slate-800 dark:text-slate-200">Doctor:</span> {slipEntry.doctorName}</p>
              <p><span className="font-medium text-slate-800 dark:text-slate-200">Priority:</span> {slipEntry.priority.toUpperCase()}</p>
              <p><span className="font-medium text-slate-800 dark:text-slate-200">Check-in:</span> {formatShortTime(slipEntry.checkedInAt)}</p>
            </div>
            <div className="mt-6 flex items-center justify-center gap-2 no-print">
              <button
                type="button"
                onClick={() => window.print()}
                className="h-9 px-4 rounded-lg bg-[#0B6E69] text-white text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print Slip</span>
              </button>
              <button
                type="button"
                onClick={() => setSlipEntry(null)}
                className="h-9 px-4 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
