import React, { useMemo, useState } from 'react';
import { CalendarDays, Plus, X } from 'lucide-react';
import { useOpd } from '../../store/opdStore';
import { getTodayDateString, hasAppointmentConflict } from '../../utils/clinical';
import { canPerformAction } from '../../utils/security';

export function AppointmentsView() {
  const { db, session, bookAppointment, updateAppointmentStatus, checkInAppointment } = useOpd();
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

  if (!db || !session) return null;
  const isPatient = session.role === 'patient';
  const canCheckIn = canPerformAction(session.role, 'manage_queue');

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
