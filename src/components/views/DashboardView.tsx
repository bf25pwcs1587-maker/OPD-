import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Plus,
  ReceiptText,
  Stethoscope,
  TrendingUp,
  UserPlus,
} from 'lucide-react';
import { useOpd } from '../../store/opdStore';
import {
  estimateWaitMinutes,
  formatCurrency,
  formatShortTime,
  sortQueueEntries,
} from '../../utils/clinical';
import { canAccessSection, canPerformAction } from '../../utils/security';

const PRIORITY_TEXT: Record<string, string> = {
  emergency: 'text-rose-600 dark:text-rose-400 font-semibold',
  urgent: 'text-amber-600 dark:text-amber-400 font-semibold',
  routine: 'text-sky-600 dark:text-sky-400 font-medium',
};

const STATUS_LABEL: Record<string, string> = {
  in_consultation: 'In consultation',
  waiting: 'Waiting',
  completed: 'Completed',
  skipped: 'Skipped',
  cancelled: 'Cancelled',
};

const DEPT_COLORS: Record<string, string> = {
  'General Medicine': 'from-teal-500 to-cyan-500',
  Cardiology: 'from-rose-500 to-pink-500',
  Pediatrics: 'from-amber-400 to-orange-500',
  Orthopedics: 'from-blue-500 to-indigo-500',
  Dermatology: 'from-violet-500 to-purple-500',
  'ENT & Allergy': 'from-cyan-500 to-sky-500',
};

export function DashboardView() {
  const { db, session, navigate, openConsultationForQueue, updateQueueStatus } = useOpd();
  if (!db || !session) return null;

  const isPatient = session.role === 'patient';
  const myQueue = isPatient
    ? db.queue.filter((q) => q.patientId === session.linkedPatientId)
    : db.queue;
  const sortedQueue = sortQueueEntries(myQueue);
  const waitingList = sortedQueue.filter((q) => q.status === 'waiting');
  const inConsultList = sortedQueue.filter((q) => q.status === 'in_consultation');
  const completedCount = myQueue.filter((q) => q.status === 'completed').length;

  const relevantInvoices = isPatient
    ? db.invoices.filter((i) => i.patientId === session.linkedPatientId)
    : db.invoices;
  const unpaidCount = relevantInvoices.filter((i) => i.status !== 'paid').length;
  const unpaidTotal = relevantInvoices.reduce(
    (sum, i) => sum + Math.max(0, i.totalAmount - i.amountPaid),
    0
  );
  const revenueCollected = relevantInvoices.reduce((sum, i) => sum + i.amountPaid, 0);

  const lowStockCount = db.pharmacyStock.filter((s) => s.stockQty <= s.reorderLevel).length;
  const pendingRxCount = db.consultations.filter((c) => c.prescriptionStatus === 'pending').length;

  const deptCounts = db.doctors.reduce<Record<string, number>>((acc, doc) => {
    const count =
      db.queue.filter((q) => q.department === doc.department).length +
      db.appointments.filter((a) => a.department === doc.department && a.status === 'scheduled').length;
    acc[doc.department] = Math.max(acc[doc.department] ?? 0, count);
    return acc;
  }, {});
  const deptRows = Object.entries(deptCounts).sort((a, b) => b[1] - a[1]);
  const maxDeptLoad = Math.max(1, ...deptRows.map((d) => d[1]));

  return (
    <div className="space-y-6">
      {/* Vibrant Gradient Welcome Hero Banner */}
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#0F766E] via-[#0284C7] to-[#6D28D9] text-white p-6 sm:p-7 shadow-lg shadow-sky-900/15">
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-end justify-between gap-5">
          <div>
            <p className="text-xs font-medium text-cyan-100">
              {new Date().toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight mt-1 text-balance">
              Good {new Date().getHours() < 12 ? 'morning' : new Date().getHours() < 18 ? 'afternoon' : 'evening'}, {session.name}
            </h2>
            <p className="text-sm text-cyan-50/90 mt-1.5">
              {isPatient
                ? 'View your live OPD token status, upcoming appointments, and clinic invoices.'
                : `${waitingList.length} waiting in queue · ${inConsultList.length} in consultation · ${pendingRxCount} ${pendingRxCount === 1 ? 'prescription' : 'prescriptions'} pending dispensing`}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {canPerformAction(session.role, 'register_patient') && (
              <button
                type="button"
                onClick={() => navigate('patients')}
                className="h-10 px-4 rounded-xl bg-white text-teal-800 hover:bg-cyan-50 text-xs font-bold flex items-center gap-2 shadow-sm transition-colors whitespace-nowrap"
              >
                <UserPlus className="w-4 h-4" />
                <span>Register Patient</span>
              </button>
            )}
            {canAccessSection(session.role, 'appointments') && (
              <button
                type="button"
                onClick={() => navigate('appointments')}
                className="h-10 px-4 rounded-xl bg-white/15 hover:bg-white/25 border border-white/30 text-white text-xs font-semibold flex items-center gap-2 backdrop-blur-xs transition-colors whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                <span>Book Appointment</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Colorful 4-Column KPI Cards */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4" aria-label="Key clinic metrics">
        <div className="bg-gradient-to-br from-amber-50 to-orange-50/60 dark:from-[#1A1710] dark:to-[#111A22] border border-amber-200/80 dark:border-amber-900/50 rounded-2xl p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-amber-800 dark:text-amber-300">
              {isPatient ? 'Active Tokens' : 'Waiting in Queue'}
            </p>
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-amber-400 to-orange-500 text-white flex items-center justify-center shrink-0">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <p className="font-mono text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tabular-nums mt-2">
            {waitingList.length}
          </p>
          <p className="text-xs text-amber-700/90 dark:text-amber-400 mt-1.5">
            {waitingList.filter((q) => q.priority === 'emergency').length} emergency priority
          </p>
        </div>

        <div className="bg-gradient-to-br from-emerald-50 to-teal-50/60 dark:from-[#0D1E1A] dark:to-[#111A22] border border-emerald-200/80 dark:border-emerald-900/50 rounded-2xl p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-emerald-800 dark:text-emerald-300">
              {isPatient ? 'Completed Visits' : 'Consults Completed'}
            </p>
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <p className="font-mono text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tabular-nums mt-2">
            {completedCount}
          </p>
          <p className="text-xs text-emerald-700/90 dark:text-emerald-400 mt-1.5">
            {inConsultList.length} currently active
          </p>
        </div>

        <div className="bg-gradient-to-br from-rose-50 to-pink-50/60 dark:from-[#1F1218] dark:to-[#111A22] border border-rose-200/80 dark:border-rose-900/50 rounded-2xl p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-rose-800 dark:text-rose-300">
              {isPatient ? 'Outstanding' : 'Pending Invoices'}
            </p>
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-rose-500 to-pink-600 text-white flex items-center justify-center shrink-0">
              <ReceiptText className="w-4 h-4" />
            </div>
          </div>
          <p className="font-mono text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tabular-nums mt-3">
            {formatCurrency(unpaidTotal)}
          </p>
          <p className="text-xs text-rose-700/90 dark:text-rose-400 mt-1.5">
            {unpaidCount} unpaid {unpaidCount === 1 ? 'bill' : 'bills'}
          </p>
        </div>

        <div className="bg-gradient-to-br from-blue-50 to-indigo-50/60 dark:from-[#101829] dark:to-[#111A22] border border-blue-200/80 dark:border-blue-900/50 rounded-2xl p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-blue-800 dark:text-blue-300">
              {isPatient ? 'Total Paid' : 'Revenue Collected'}
            </p>
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-500 to-indigo-600 text-white flex items-center justify-center shrink-0">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <p className="font-mono text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tabular-nums mt-3">
            {formatCurrency(revenueCollected)}
          </p>
          <p className="text-xs text-blue-700/90 dark:text-blue-400 mt-1.5">
            {lowStockCount > 0 && !isPatient
              ? `${lowStockCount} low-stock ${lowStockCount === 1 ? 'medicine' : 'medicines'}`
              : `${db.doctors.filter((d) => d.available).length} doctors on duty`}
          </p>
        </div>
      </section>

      {/* Main Split Content */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Live OPD Queue Preview */}
        <section className="lg:col-span-8 bg-white dark:bg-[#111A22] border border-slate-200/90 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs">
          <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-slate-200/80 dark:border-slate-800 bg-gradient-to-r from-teal-50/70 via-white to-blue-50/50 dark:from-teal-950/25 dark:via-[#111A22] dark:to-blue-950/20">
            <div>
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                {isPatient ? 'Your Queue Status' : 'Live OPD Triage Queue'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Ordered by active room, triage priority, and check-in timestamp.
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('queue')}
              className="text-xs font-bold text-teal-700 dark:text-teal-300 hover:underline flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              <span>View all</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {sortedQueue.length === 0 ? (
            <div className="p-10 text-center">
              <Clock className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">No queue tokens yet</p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Check in a patient or book an appointment to start today&apos;s OPD flow.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {sortedQueue.slice(0, 6).map((entry) => {
                const waitMins = estimateWaitMinutes(entry, db.queue);
                return (
                  <div
                    key={entry.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-3.5 hover:bg-sky-50/40 dark:hover:bg-slate-800/30 transition-colors"
                  >
                    <div className="flex items-start sm:items-center gap-4 min-w-0">
                      <span className="font-mono text-sm font-bold text-teal-700 dark:text-teal-300 tabular-nums w-16 shrink-0">
                        {entry.tokenNumber}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                          {entry.patientName}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                          <span className="font-mono">{entry.mrn}</span>
                          <span className="mx-1.5" aria-hidden="true">·</span>
                          <span>{entry.doctorName}</span>
                          <span className="mx-1.5" aria-hidden="true">·</span>
                          <span className={PRIORITY_TEXT[entry.priority]}>
                            {entry.priority[0].toUpperCase() + entry.priority.slice(1)}
                          </span>
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0">
                      <div className="text-left sm:text-right">
                        <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                          {STATUS_LABEL[entry.status]}
                        </p>
                        <p className="font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                          {entry.status === 'waiting'
                            ? waitMins === 0
                              ? 'Next up'
                              : `Est. ${waitMins} min`
                            : formatShortTime(entry.checkedInAt)}
                        </p>
                      </div>

                      {canPerformAction(session.role, 'create_consultation') && entry.status === 'in_consultation' && (
                        <button
                          type="button"
                          onClick={() => openConsultationForQueue(entry.id)}
                          className="h-8 px-3 rounded-lg bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-700 hover:to-indigo-700 text-white text-xs font-semibold flex items-center gap-1.5 shadow-xs whitespace-nowrap"
                        >
                          <Stethoscope className="w-3.5 h-3.5" />
                          <span>Open Consult</span>
                        </button>
                      )}
                      {canPerformAction(session.role, 'manage_queue') && entry.status === 'waiting' && (
                        <button
                          type="button"
                          onClick={() => updateQueueStatus(entry.id, 'in_consultation')}
                          className="h-8 px-3 rounded-lg border border-teal-300 dark:border-teal-700 bg-teal-50 dark:bg-teal-950/30 hover:bg-teal-600 hover:text-white dark:hover:bg-teal-600 text-xs font-semibold text-teal-800 dark:text-teal-300 transition-colors whitespace-nowrap"
                        >
                          Call In
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Right Rail: Colorful Department Load & Recent Activity */}
        <div className="lg:col-span-4 space-y-6">
          <section className="bg-white dark:bg-[#111A22] border border-slate-200/90 dark:border-slate-800 rounded-2xl p-5 shadow-xs">
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Department Load
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 mb-4">
              Combined queue tokens and scheduled visits.
            </p>
            <div className="space-y-3.5">
              {deptRows.map(([dept, count]) => (
                <div key={dept}>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="font-medium text-slate-700 dark:text-slate-300">{dept}</span>
                    <span className="font-mono font-semibold text-slate-600 dark:text-slate-400 tabular-nums">{count}</span>
                  </div>
                  <div className="h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full bg-gradient-to-r ${DEPT_COLORS[dept] ?? 'from-teal-500 to-cyan-500'} transition-all`}
                      style={{ width: count === 0 ? '0%' : `${Math.round((count / maxDeptLoad) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="bg-white dark:bg-[#111A22] border border-slate-200/90 dark:border-slate-800 rounded-2xl p-5 shadow-xs">
            <div className="flex items-center justify-between gap-2 mb-3">
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Recent Activity
              </h3>
              {canAccessSection(session.role, 'security') && (
                <button
                  type="button"
                  onClick={() => navigate('security')}
                  className="text-xs font-bold text-emerald-700 dark:text-emerald-400 hover:underline whitespace-nowrap"
                >
                  Audit log
                </button>
              )}
            </div>
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {db.auditLogs.slice(0, 4).map((log) => (
                <li key={log.id} className="py-2.5 first:pt-0 last:pb-0">
                  <p className="text-xs text-slate-800 dark:text-slate-200 leading-snug">
                    {log.summary}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                    <span className="font-medium text-indigo-700 dark:text-indigo-300">{log.actorName}</span>
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{formatShortTime(log.timestamp)}</span>
                  </p>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}
