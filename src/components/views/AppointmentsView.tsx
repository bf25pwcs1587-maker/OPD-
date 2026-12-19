import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { CalendarDays, Globe, Plus, RefreshCw, X } from 'lucide-react';
import { useOpd } from '../../store/opdStore';
import { getTodayDateString, hasAppointmentConflict } from '../../utils/clinical';
import { canPerformAction } from '../../utils/security';
import {
  readLocalPublicAppointments,
  updateLocalPublicAppointmentStatus,
} from '../../utils/teamAuthFallback';
import type { Gender } from '../../types/opd';

interface OnlineAppointmentRequest {
  id: string;
  referenceCode: string;
  fullName: string;
  age: number;
  gender: Gender;
  phone: string;
  allergies: string;
  doctorId: string;
  doctorName: string;
  department: string;
  room: string;
  fee: number;
  date: string;
  slot: string;
  reason: string;
  status: 'scheduled' | 'checked_in' | 'cancelled';
  createdAt: string;
}

export function AppointmentsView() {
  const {
    db,
    session,
    authMode,
    authToken,
    registerPatient,
    checkInToQueue,
    bookAppointment,
    updateAppointmentStatus,
    checkInAppointment,
  } = useOpd();
  const [onlineRequests, setOnlineRequests] = useState<OnlineAppointmentRequest[]>([]);
  const [loadingOnline, setLoadingOnline] = useState(false);
  const [onlineActionBusy, setOnlineActionBusy] = useState<string | null>(null);
  const [onlineError, setOnlineError] = useState('');
  const [showBook, setShowBook] = useState(false);
  const [statusFilter, setStatusFilter] = useState<'all' | 'scheduled' | 'checked_in' | 'cancelled'>('all');

  const [patientId, setPatientId] = useState('');
  const [doctorId, setDoctorId] = useState('');
  const [date, setDate] = useState(getTodayDateString());
  const [slot, setSlot] = useState('');
  const [reason, setReason] = useState('');
  const [formError, setFormError] = useState('');

  const selectedDoctor = useMemo(
    () => db?.doctors.find((d) => d.id === doctorId),
    [db, doctorId]
  );

  const visibleAppointments = useMemo(() => {
    if (!db || !session) return [];
    const isPatient = session.role === 'patient';
    return db.appointments.filter((a) => {
      if (isPatient && a.patientId !== session.linkedPatientId) return false;
      if (statusFilter !== 'all' && a.status !== statusFilter) return false;
      return true;
    });
  }, [db, session, statusFilter]);

  const isPatient = session?.role === 'patient';
  const canCheckIn = session ? canPerformAction(session.role, 'manage_queue') : false;

  const loadOnlineRequests = useCallback(async () => {
    if (!authToken || !canCheckIn) return;
    if (authMode === 'local') {
      setOnlineRequests(readLocalPublicAppointments());
      return;
    }
    setLoadingOnline(true);
    setOnlineError('');
    try {
      const res = await fetch('/api/staff/appointments', {
        headers: { Authorization: `Bearer ${authToken}` },
        cache: 'no-store',
      });
      if (!res.ok) return;
      const data = (await res.json()) as { appointments?: OnlineAppointmentRequest[] };
      if (Array.isArray(data.appointments)) setOnlineRequests(data.appointments);
    } catch {
      setOnlineError('Could not refresh online booking requests.');
    } finally {
      setLoadingOnline(false);
    }
  }, [authMode, authToken, canCheckIn]);

  useEffect(() => {
    void loadOnlineRequests();
  }, [loadOnlineRequests]);

  async function handleOnlineCheckIn(req: OnlineAppointmentRequest) {
    if (!db || !authToken) return;
    setOnlineActionBusy(req.id);
    setOnlineError('');
    try {
      // Find matching existing patient by phone or register them locally
      const cleanPhone = req.phone.replace(/[\s\-+()]/g, '');
      let patient = db.patients.find(
        (p) => p.phone.replace(/[\s\-+()]/g, '') === cleanPhone && p.fullName.toLowerCase() === req.fullName.toLowerCase()
      );
      if (!patient) {
        const reg = registerPatient({
          fullName: req.fullName,
          age: req.age,
          gender: req.gender,
          phone: req.phone,
          bloodGroup: 'Unknown',
          allergies: req.allergies || 'None reported',
        });
        if (!reg.ok || !reg.data) {
          setOnlineError(reg.error ?? 'Could not register patient record.');
          return;
        }
        patient = reg.data;
      }
      const qRes = checkInToQueue(patient.id, req.doctorId, 'routine', `${req.referenceCode}: ${req.reason}`);
      if (!qRes.ok) {
        setOnlineError(qRes.error ?? 'Could not check patient into queue.');
        return;
      }
      if (authMode === 'local') {
        updateLocalPublicAppointmentStatus(req.id, 'checked_in');
      } else {
        await fetch(`/api/staff/appointments/${encodeURIComponent(req.id)}/status`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify({ status: 'checked_in' }),
        });
      }
      await loadOnlineRequests();
    } finally {
      setOnlineActionBusy(null);
    }
  }

  async function handleOnlineCancel(req: OnlineAppointmentRequest) {
    if (!authToken) return;
    setOnlineActionBusy(req.id);
    setOnlineError('');
    try {
      if (authMode === 'local') {
        updateLocalPublicAppointmentStatus(req.id, 'cancelled');
        await loadOnlineRequests();
        return;
      }
      const res = await fetch(`/api/staff/appointments/${encodeURIComponent(req.id)}/status`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ status: 'cancelled' }),
      });
      if (!res.ok) {
        setOnlineError('Could not cancel online booking.');
        return;
      }
      await loadOnlineRequests();
    } finally {
      setOnlineActionBusy(null);
    }
  }

  if (!db || !session) return null;

  function openBookingModal() {
    setFormError('');
    setPatientId(isPatient && session!.linkedPatientId ? session!.linkedPatientId : '');
    setDoctorId(db!.doctors[0]?.id ?? '');
    setDate(getTodayDateString());
    setSlot('');
    setReason('');
    setShowBook(true);
  }

  function handleBook(e: React.FormEvent) {
    e.preventDefault();
    setFormError('');
    if (!patientId || !doctorId || !date || !slot) {
      setFormError('Please select patient, doctor, date, and an open time slot.');
      return;
    }
    const res = bookAppointment({ patientId, doctorId, date, slot, reason });
    if (!res.ok) {
      setFormError(res.error ?? 'Could not book appointment.');
      return;
    }
    setShowBook(false);
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            Appointments Schedule
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
            Real-time conflict checking prevents double-booking any physician slot.
          </p>
        </div>
        <button
          type="button"
          onClick={openBookingModal}
          className="h-10 px-4 rounded-lg bg-[#0B6E69] hover:bg-[#085652] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Book Appointment</span>
        </button>
      </div>

      {/* Online Patient Booking Requests (from public /?book=1 page) */}
      {canCheckIn && (
        <section className="bg-white dark:bg-[#111A1E] border border-teal-200/80 dark:border-teal-900/60 rounded-xl overflow-hidden">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 bg-teal-50/40 dark:bg-teal-950/20">
            <div className="flex items-center gap-2">
              <Globe className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0" />
              <div>
                <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                  Online Patient Booking Requests
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Submitted directly by patients via the public booking page (<span className="font-mono">/?book=1</span>).
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void loadOnlineRequests()}
              disabled={loadingOnline}
              className="h-8 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1215] text-xs font-medium inline-flex items-center gap-1.5 self-start sm:self-auto"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingOnline ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>
          {onlineError && (
            <p role="alert" className="px-5 py-2.5 text-xs font-medium text-red-700 dark:text-red-400 bg-red-50/70 dark:bg-red-950/30 border-b border-red-200/60 dark:border-red-900/60">
              {onlineError}
            </p>
          )}
          {onlineRequests.length === 0 ? (
            <div className="px-5 py-5 text-xs text-slate-500 dark:text-slate-400">
              No online booking requests yet. Share the public booking link (<span className="font-mono">/?book=1</span>) with patients.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    <th className="py-2.5 px-4">Ref / Slot</th>
                    <th className="py-2.5 px-4">Patient</th>
                    <th className="py-2.5 px-4 hidden md:table-cell">Physician</th>
                    <th className="py-2.5 px-4 hidden sm:table-cell">Reason</th>
                    <th className="py-2.5 px-4">Status</th>
                    <th className="py-2.5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {onlineRequests.map((req) => (
                    <tr key={req.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                      <td className="py-3 px-4 whitespace-nowrap">
                        <p className="font-mono text-xs font-bold text-teal-700 dark:text-teal-300">{req.referenceCode}</p>
                        <p className="font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">{req.date} · {req.slot}</p>
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-semibold text-slate-900 dark:text-white">{req.fullName}</p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">{req.age}y {req.gender} · {req.phone}</p>
                      </td>
                      <td className="py-3 px-4 hidden md:table-cell">
                        <p className="text-xs font-medium text-slate-800 dark:text-slate-200">{req.doctorName}</p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">{req.department} · {req.room}</p>
                      </td>
                      <td className="py-3 px-4 hidden sm:table-cell text-xs text-slate-600 dark:text-slate-400 max-w-[200px] truncate">
                        {req.reason}
                      </td>
                      <td className="py-3 px-4 text-xs font-medium whitespace-nowrap text-slate-700 dark:text-slate-300">
                        {req.status === 'checked_in' ? 'Checked in' : req.status === 'cancelled' ? 'Cancelled' : 'Scheduled'}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        {req.status === 'scheduled' && (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={onlineActionBusy === req.id}
                              onClick={() => void handleOnlineCheckIn(req)}
                              className="h-8 px-3 rounded-lg bg-[#0B6E69] hover:bg-[#085652] disabled:opacity-60 text-white text-xs font-medium"
                            >
                              Check In
                            </button>
                            <button
                              type="button"
                              disabled={onlineActionBusy === req.id}
                              onClick={() => void handleOnlineCancel(req)}
                              className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 hover:bg-red-50 hover:text-red-700 dark:hover:bg-red-950/30 dark:hover:text-red-400"
                            >
                              Cancel
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* Filter Segmented Bar */}
      <div className="inline-flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800/70 rounded-lg overflow-x-auto">
        {(['all', 'scheduled', 'checked_in', 'cancelled'] as const).map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setStatusFilter(s)}
            className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
              statusFilter === s
                ? 'bg-white dark:bg-[#111A1E] text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {s === 'all' ? 'All' : s === 'checked_in' ? 'Checked In' : s[0].toUpperCase() + s.slice(1)}
          </button>
        ))}
      </div>

      <div className="bg-white dark:bg-[#111A1E] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        {visibleAppointments.length === 0 ? (
          <div className="p-12 text-center">
            <CalendarDays className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">No appointments in this view</p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Book an appointment to reserve a doctor slot.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-4">Date & Slot</th>
                  <th className="py-3 px-4">Patient</th>
                  <th className="py-3 px-4 hidden md:table-cell">Physician</th>
                  <th className="py-3 px-4 hidden sm:table-cell">Reason</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                {visibleAppointments.map((apt) => (
                  <tr key={apt.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <p className="font-mono text-xs font-semibold text-slate-900 dark:text-white tabular-nums">{apt.date}</p>
                      <p className="font-mono text-xs text-[#0B6E69] dark:text-[#6EE7DF] tabular-nums">{apt.slot}</p>
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="font-semibold text-slate-900 dark:text-white">{apt.patientName}</p>
                      <p className="font-mono text-xs text-slate-500 dark:text-slate-400">{apt.mrn}</p>
                    </td>
                    <td className="py-3.5 px-4 hidden md:table-cell">
                      <p className="text-xs font-medium text-slate-800 dark:text-slate-200">{apt.doctorName}</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">{apt.department}</p>
                    </td>
                    <td className="py-3.5 px-4 hidden sm:table-cell text-xs text-slate-600 dark:text-slate-400 max-w-[220px] truncate">
                      {apt.reason}
                    </td>
                    <td className="py-3.5 px-4 text-xs whitespace-nowrap font-medium text-slate-700 dark:text-slate-300">
                      {apt.status === 'checked_in'
                        ? 'Checked in'
                        : apt.status === 'cancelled'
                          ? 'Cancelled'
                          : apt.status[0].toUpperCase() + apt.status.slice(1)}
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        {canCheckIn && apt.status === 'scheduled' && (
                          <button
                            type="button"
                            onClick={() => checkInAppointment(apt.id)}
                            className="h-8 px-3 rounded-lg bg-[#0B6E69] hover:bg-[#085652] text-white text-xs font-medium"
                          >
                            Check In
                          </button>
                        )}
                        {apt.status === 'scheduled' && (
                          <button
                            type="button"
                            onClick={() => updateAppointmentStatus(apt.id, 'cancelled')}
                            className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 hover:bg-red-50 hover:text-red-700 dark:hover:bg-red-950/30 dark:hover:text-red-400"
                          >
                            Cancel
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Book Appointment Modal */}
      {showBook && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Book Appointment">
          <div className="absolute inset-0 bg-slate-950/50 backdrop-blur-xs" onClick={() => setShowBook(false)} />
          <div className="relative w-full max-w-lg bg-white dark:bg-[#111A1E] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">Book Appointment Slot</h3>
              <button
                type="button"
                onClick={() => setShowBook(false)}
                aria-label="Close modal"
                className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleBook} className="space-y-4">
              <div>
                <label htmlFor="apt-patient" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Patient
                </label>
                <select
                  id="apt-patient"
                  value={patientId}
                  onChange={(e) => setPatientId(e.target.value)}
                  disabled={isPatient}
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1215] text-sm disabled:opacity-70"
                >
                  <option value="">Select patient...</option>
                  {db.patients.map((p) => (
                    <option key={p.id} value={p.id}>{p.fullName} ({p.mrn})</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="apt-doctor" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Physician
                  </label>
                  <select
                    id="apt-doctor"
                    value={doctorId}
                    onChange={(e) => {
                      setDoctorId(e.target.value);
                      setSlot('');
                    }}
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1215] text-sm"
                  >
                    {db.doctors.map((d) => (
                      <option key={d.id} value={d.id}>{d.name} · {d.department}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="apt-date" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Date
                  </label>
                  <input
                    id="apt-date"
                    type="date"
                    value={date}
                    onChange={(e) => {
                      setDate(e.target.value);
                      setSlot('');
                    }}
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1215] text-sm"
                  />
                </div>
              </div>

              {selectedDoctor && (
                <div>
                  <p className="text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
                    Select Available Slot ({selectedDoctor.room})
                  </p>
                  <div className="grid grid-cols-4 gap-2">
                    {selectedDoctor.slots.map((s) => {
                      const booked = hasAppointmentConflict(db.appointments, selectedDoctor.id, date, s);
                      const active = slot === s;
                      return (
                        <button
                          key={s}
                          type="button"
                          disabled={booked}
                          onClick={() => setSlot(s)}
                          className={`h-9 rounded-lg font-mono text-xs tabular-nums border transition-colors ${
                            booked
                              ? 'border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 text-slate-400 line-through cursor-not-allowed'
                              : active
                                ? 'border-[#0B6E69] bg-[#0B6E69] text-white font-semibold'
                                : 'border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:border-[#0B6E69]'
                          }`}
                        >
                          {s}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div>
                <label htmlFor="apt-reason" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Reason for visit
                </label>
                <input
                  id="apt-reason"
                  type="text"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="e.g., Blood pressure review, follow-up"
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1215] text-sm"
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
                  onClick={() => setShowBook(false)}
                  className="h-10 px-4 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="h-10 px-5 rounded-lg bg-[#0B6E69] hover:bg-[#085652] text-white text-xs font-semibold"
                >
                  Confirm Booking
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
