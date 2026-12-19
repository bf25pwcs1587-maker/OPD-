import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  Clock,
  Moon,
  Printer,
  Stethoscope,
  Sun,
} from 'lucide-react';
import { useOpd } from '../store/opdStore';
import { getTodayDateString } from '../utils/clinical';
import {
  createLocalPublicAppointment,
  getLocalBookedSlots,
  getPublicFallbackDoctors,
  isMissingApiResponse,
} from '../utils/teamAuthFallback';

interface PublicDoctor {
  id: string;
  name: string;
  qualification: string;
  department: string;
  room: string;
  fee: number;
  schedule: string;
  slots: string[];
  available: boolean;
  avatarUrl?: string;
  experienceYears: number;
}

interface BookingConfirmation {
  referenceCode: string;
  fullName: string;
  doctorName: string;
  department: string;
  room: string;
  fee: number;
  date: string;
  slot: string;
  reason: string;
  status: string;
}

interface PublicBookingScreenProps {
  onBackToLogin: () => void;
}

export function PublicBookingScreen({ onBackToLogin }: PublicBookingScreenProps) {
  const { darkMode, toggleDarkMode } = useOpd();
  const [doctors, setDoctors] = useState<PublicDoctor[]>([]);
  const [loadingDoctors, setLoadingDoctors] = useState(true);
  const [selectedDoctorId, setSelectedDoctorId] = useState('');
  const [date, setDate] = useState(getTodayDateString());
  const [bookedSlots, setBookedSlots] = useState<string[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [slot, setSlot] = useState('');

  const [fullName, setFullName] = useState('');
  const [age, setAge] = useState('');
  const [gender, setGender] = useState<'Male' | 'Female' | 'Other'>('Male');
  const [phone, setPhone] = useState('');
  const [allergies, setAllergies] = useState('');
  const [reason, setReason] = useState('');

  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmation, setConfirmation] = useState<BookingConfirmation | null>(null);

  const today = getTodayDateString();

  useEffect(() => {
    let cancelled = false;
    async function loadDoctors() {
      try {
        const res = await fetch('/api/public/doctors', { cache: 'no-store' });
        if (isMissingApiResponse(res)) {
          const fallback = getPublicFallbackDoctors();
          if (!cancelled) {
            setDoctors(fallback);
            const firstAvail = fallback.find((d) => d.available) ?? fallback[0];
            if (firstAvail) setSelectedDoctorId(firstAvail.id);
          }
          return;
        }
        if (!res.ok) throw new Error('Failed to load doctors');
        const data = (await res.json()) as { doctors?: PublicDoctor[] };
        if (!cancelled && Array.isArray(data.doctors)) {
          setDoctors(data.doctors);
          const firstAvail = data.doctors.find((d) => d.available) ?? data.doctors[0];
          if (firstAvail) setSelectedDoctorId(firstAvail.id);
        }
      } catch {
        const fallback = getPublicFallbackDoctors();
        if (!cancelled) {
          setDoctors(fallback);
          const firstAvail = fallback.find((d) => d.available) ?? fallback[0];
          if (firstAvail) setSelectedDoctorId(firstAvail.id);
        }
      } finally {
        if (!cancelled) setLoadingDoctors(false);
      }
    }
    void loadDoctors();
    return () => {
      cancelled = true;
    };
  }, []);

  const selectedDoctor = useMemo(
    () => doctors.find((d) => d.id === selectedDoctorId) ?? null,
    [doctors, selectedDoctorId]
  );

  useEffect(() => {
    if (!selectedDoctorId || !date) return;
    let cancelled = false;
    async function loadSlots() {
      setLoadingSlots(true);
      try {
        const params = new URLSearchParams({ doctorId: selectedDoctorId, date });
        const res = await fetch(`/api/public/booked-slots?${params.toString()}`, { cache: 'no-store' });
        if (isMissingApiResponse(res)) {
          if (!cancelled) {
            const localSlots = getLocalBookedSlots(selectedDoctorId, date);
            setBookedSlots(localSlots);
            setSlot((prev) => (localSlots.includes(prev) ? '' : prev));
          }
          return;
        }
        if (res.ok) {
          const data = (await res.json()) as { bookedSlots?: string[] };
          if (!cancelled && Array.isArray(data.bookedSlots)) {
            setBookedSlots(data.bookedSlots);
            setSlot((prev) => (data.bookedSlots!.includes(prev) ? '' : prev));
          }
        }
      } catch {
        if (!cancelled) {
          const localSlots = getLocalBookedSlots(selectedDoctorId, date);
          setBookedSlots(localSlots);
        }
      } finally {
        if (!cancelled) setLoadingSlots(false);
      }
    }
    void loadSlots();
    return () => {
      cancelled = true;
    };
  }, [selectedDoctorId, date]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (!selectedDoctor) {
      setError('Please select a physician.');
      return;
    }
    if (!slot) {
      setError('Please pick an open time slot.');
      return;
    }
    setBusy(true);
    try {
      const res = await fetch('/api/public/appointments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName,
          age: Number(age),
          gender,
          phone,
          allergies,
          doctorId: selectedDoctor.id,
          date,
          slot,
          reason,
        }),
      });
      if (isMissingApiResponse(res)) {
        const localRes = createLocalPublicAppointment({
          fullName,
          age: Number(age),
          gender,
          phone,
          allergies,
          doctorId: selectedDoctor.id,
          date,
          slot,
          reason,
        });
        if (!localRes.ok || !localRes.appointment) {
          setError(localRes.error ?? 'Could not complete booking.');
          return;
        }
        setConfirmation(localRes.appointment);
        setBookedSlots((prev) => (prev.includes(slot) ? prev : [...prev, slot]));
        return;
      }
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        appointment?: BookingConfirmation;
      };
      if (!res.ok || !data.appointment) {
        setError(data.error ?? 'Could not complete booking.');
        if (res.status === 409) {
          // Refresh taken slots immediately on conflict
          setBookedSlots((prev) => (prev.includes(slot) ? prev : [...prev, slot]));
          setSlot('');
        }
        return;
      }
      setConfirmation(data.appointment);
      setBookedSlots((prev) => (prev.includes(slot) ? prev : [...prev, slot]));
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  function resetFormForNewBooking() {
    setConfirmation(null);
    setSlot('');
    setFullName('');
    setAge('');
    setPhone('');
    setAllergies('');
    setReason('');
    setError('');
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F2F7FA] app-canvas dark:bg-[#091117] text-slate-900 dark:text-slate-100">
      {/* Clean 3-Zone Header */}
      <header className="relative flex items-center justify-between gap-2 sm:gap-4 px-4 sm:px-5 lg:px-10 h-16 border-b border-slate-200/80 dark:border-slate-800 bg-white/90 dark:bg-[#0E171E]/90 backdrop-blur-md">
        <div className="flex items-center gap-2 sm:gap-2.5 whitespace-nowrap shrink-0">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-teal-500 via-cyan-600 to-blue-600 text-white flex items-center justify-center shadow-sm">
            <Activity className="w-4 h-4" />
          </div>
          <span className="font-display text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-white">
            PulseCare OPD
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onBackToLogin}
            className="h-9 px-2.5 sm:px-3.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/60 hover:border-teal-500 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Activity className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
            <span className="sm:hidden">Dashboard</span>
            <span className="hidden sm:inline">Open Dashboard</span>
          </button>
          <button
            type="button"
            onClick={toggleDarkMode}
            aria-label={darkMode ? 'Switch to light theme' : 'Switch to dark theme'}
            className="w-9 h-9 flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60 text-slate-600 dark:text-amber-300 hover:border-teal-400 shrink-0"
          >
            {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
        <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-gradient-to-r from-emerald-500 via-teal-500 to-blue-500" />
      </header>

      <main className="flex-1 w-full max-w-[1220px] mx-auto px-5 sm:px-8 py-8 lg:py-10">
        {/* Intro Header */}
        <div className="mb-7 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-teal-700 dark:text-teal-300 tracking-wide mb-1">
              Public Patient Appointment Portal
            </p>
            <h1 className="font-display text-[clamp(1.75rem,3vw,2.35rem)] font-bold text-slate-900 dark:text-white leading-tight">
              Book your OPD visit in under a minute
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1.5 max-w-2xl">
              Choose a doctor, pick an open time slot, and confirm your visit. No account required and zero private clinic records are visible on this page.
            </p>
          </div>
          <button
            type="button"
            onClick={onBackToLogin}
            className="text-xs font-semibold text-teal-700 dark:text-teal-300 hover:underline inline-flex items-center gap-1 self-start sm:self-auto"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Dashboard</span>
          </button>
        </div>

        {confirmation ? (
          <section className="max-w-xl mx-auto bg-white dark:bg-[#111A22] border border-emerald-200 dark:border-emerald-900/70 rounded-2xl overflow-hidden shadow-lg">
            <div className="h-1.5 bg-gradient-to-r from-emerald-500 via-teal-500 to-cyan-500" />
            <div className="p-6 sm:p-8">
              <div className="flex items-start gap-3 mb-5">
                <div className="w-11 h-11 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
                </div>
                <div>
                  <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                    Appointment Confirmed
                  </h2>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                    Please show this reference code at the PulseCare OPD front desk when you arrive.
                  </p>
                </div>
              </div>

              <div className="rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 p-4 mb-5">
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Reference Code</p>
                <p className="font-mono text-2xl font-bold text-teal-700 dark:text-teal-300 tracking-wide mt-0.5">
                  {confirmation.referenceCode}
                </p>
              </div>

              <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm mb-6">
                <div>
                  <dt className="text-[11px] text-slate-500 dark:text-slate-400">Patient</dt>
                  <dd className="font-semibold text-slate-900 dark:text-white">{confirmation.fullName}</dd>
                </div>
                <div>
                  <dt className="text-[11px] text-slate-500 dark:text-slate-400">Physician</dt>
                  <dd className="font-semibold text-slate-900 dark:text-white">{confirmation.doctorName}</dd>
                </div>
                <div>
                  <dt className="text-[11px] text-slate-500 dark:text-slate-400">Department &amp; Room</dt>
                  <dd className="font-medium text-slate-800 dark:text-slate-200">
                    {confirmation.department} · {confirmation.room}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] text-slate-500 dark:text-slate-400">Consultation Fee</dt>
                  <dd className="font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
                    PKR {confirmation.fee.toLocaleString()}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] text-slate-500 dark:text-slate-400">Date</dt>
                  <dd className="font-mono font-medium text-slate-800 dark:text-slate-200 tabular-nums">{confirmation.date}</dd>
                </div>
                <div>
                  <dt className="text-[11px] text-slate-500 dark:text-slate-400">Time Slot</dt>
                  <dd className="font-mono font-semibold text-teal-700 dark:text-teal-300 tabular-nums">{confirmation.slot}</dd>
                </div>
              </dl>

              <div className="flex flex-wrap items-center gap-2.5 print:hidden">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="h-10 px-4 rounded-lg bg-[#0B6E69] hover:bg-[#085652] text-white text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <Printer className="w-4 h-4" />
                  <span>Print Slip</span>
                </button>
                <button
                  type="button"
                  onClick={resetFormForNewBooking}
                  className="h-10 px-4 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200"
                >
                  Book Another Visit
                </button>
              </div>
            </div>
          </section>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
            {/* Step 1: Doctor Directory */}
            <section className="lg:col-span-5 space-y-3">
              <div className="flex items-center gap-2 mb-1">
                <Stethoscope className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  1. Choose a Physician
                </h2>
              </div>

              {loadingDoctors ? (
                <div className="p-6 rounded-xl bg-white dark:bg-[#111A22] border border-slate-200 dark:border-slate-800 text-sm text-slate-500">
                  Loading clinic doctors...
                </div>
              ) : (
                <div className="space-y-2.5">
                  {doctors.map((doc) => {
                    const active = doc.id === selectedDoctorId;
                    return (
                      <button
                        key={doc.id}
                        type="button"
                        disabled={!doc.available}
                        onClick={() => {
                          setSelectedDoctorId(doc.id);
                          setSlot('');
                          setError('');
                        }}
                        className={`w-full text-left p-4 rounded-xl border transition-all ${
                          !doc.available
                            ? 'bg-slate-50 dark:bg-slate-900/40 border-slate-200 dark:border-slate-800 opacity-60 cursor-not-allowed'
                            : active
                              ? 'bg-white dark:bg-[#111A22] border-teal-500 ring-2 ring-teal-500/20 shadow-sm'
                              : 'bg-white/90 dark:bg-[#111A22] border-slate-200/90 dark:border-slate-800 hover:border-teal-400'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="font-display text-sm font-bold text-slate-900 dark:text-white">
                              {doc.name}
                            </p>
                            <p className="text-xs text-teal-700 dark:text-teal-300 font-medium mt-0.5">
                              {doc.department} · {doc.room}
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                              {doc.qualification}
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-1">
                              <Clock className="w-3 h-3 shrink-0" />
                              <span>{doc.schedule}</span>
                            </p>
                          </div>
                          <div className="text-right shrink-0">
                            <p className="font-mono text-xs font-bold text-slate-900 dark:text-white tabular-nums">
                              PKR {doc.fee.toLocaleString()}
                            </p>
                            <p className={`text-[11px] mt-1 font-medium ${doc.available ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-500'}`}>
                              {doc.available ? 'Available' : 'Unavailable'}
                            </p>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Step 2 & 3: Slot + Patient Form */}
            <section className="lg:col-span-7 bg-white dark:bg-[#111A22] border border-slate-200/90 dark:border-slate-800 rounded-2xl overflow-hidden shadow-lg shadow-slate-900/5">
              <div className="h-1.5 bg-gradient-to-r from-teal-500 via-cyan-500 to-blue-600" />
              <form onSubmit={handleSubmit} className="p-6 sm:p-7 space-y-5">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <CalendarDays className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                    <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                      2. Pick Date, Time &amp; Patient Details
                    </h2>
                  </div>
                </div>

                {/* Date & Slot Picker */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-start">
                  <div>
                    <label htmlFor="pub-date" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                      Appointment Date
                    </label>
                    <input
                      id="pub-date"
                      type="date"
                      min={today}
                      required
                      value={date}
                      onChange={(e) => {
                        setDate(e.target.value);
                        setSlot('');
                      }}
                      className="w-full h-11 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#091117] text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/40 focus:border-teal-600"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <p className="text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                      Available Slots {loadingSlots ? '(Checking...)' : selectedDoctor ? `· ${selectedDoctor.room}` : ''}
                    </p>
                    {selectedDoctor ? (
                      <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                        {selectedDoctor.slots.map((s) => {
                          const isBooked = bookedSlots.includes(s);
                          const isActive = slot === s;
                          return (
                            <button
                              key={s}
                              type="button"
                              disabled={isBooked}
                              onClick={() => setSlot(s)}
                              className={`h-10 rounded-lg font-mono text-xs tabular-nums border transition-colors ${
                                isBooked
                                  ? 'border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 text-slate-400 line-through cursor-not-allowed'
                                  : isActive
                                    ? 'border-[#0B6E69] bg-[#0B6E69] text-white font-semibold shadow-sm'
                                    : 'border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:border-teal-500'
                              }`}
                            >
                              {s}
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="text-xs text-slate-500">Select an available physician first.</p>
                    )}
                  </div>
                </div>

                {/* Patient Info */}
                <div className="pt-4 border-t border-slate-100 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="sm:col-span-2">
                    <label htmlFor="pub-name" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                      Patient Full Name
                    </label>
                    <input
                      id="pub-name"
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="e.g., Ali Hassan"
                      className="w-full h-11 px-3.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#091117] text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/40 focus:border-teal-600"
                    />
                  </div>
                  <div>
                    <label htmlFor="pub-age" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                      Age (years)
                    </label>
                    <input
                      id="pub-age"
                      type="number"
                      min={0}
                      max={130}
                      required
                      value={age}
                      onChange={(e) => setAge(e.target.value)}
                      placeholder="e.g., 28"
                      className="w-full h-11 px-3.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#091117] text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/40 focus:border-teal-600"
                    />
                  </div>
                  <div>
                    <label htmlFor="pub-gender" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                      Gender
                    </label>
                    <select
                      id="pub-gender"
                      value={gender}
                      onChange={(e) => setGender(e.target.value as 'Male' | 'Female' | 'Other')}
                      className="w-full h-11 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#091117] text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/40 focus:border-teal-600"
                    >
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="pub-phone" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                      Phone Number
                    </label>
                    <input
                      id="pub-phone"
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="e.g., 0300-5551234"
                      className="w-full h-11 px-3.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#091117] text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/40 focus:border-teal-600"
                    />
                  </div>
                  <div>
                    <label htmlFor="pub-allergies" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                      Known Allergies (optional)
                    </label>
                    <input
                      id="pub-allergies"
                      type="text"
                      value={allergies}
                      onChange={(e) => setAllergies(e.target.value)}
                      placeholder="e.g., None or Penicillin"
                      className="w-full h-11 px-3.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#091117] text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/40 focus:border-teal-600"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label htmlFor="pub-reason" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                      Reason for Visit
                    </label>
                    <input
                      id="pub-reason"
                      type="text"
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      placeholder="e.g., Fever and cough for 2 days, routine checkup"
                      className="w-full h-11 px-3.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#091117] text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/40 focus:border-teal-600"
                    />
                  </div>
                </div>

                {error && (
                  <p role="alert" className="text-xs font-medium text-red-700 dark:text-red-400 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-lg px-3 py-2">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={busy || !selectedDoctor || !selectedDoctor.available}
                  className="w-full h-11 rounded-lg bg-gradient-to-r from-teal-600 via-cyan-600 to-blue-600 hover:from-teal-700 hover:to-blue-700 disabled:opacity-60 text-white text-sm font-semibold shadow-md shadow-teal-700/20 transition-all"
                >
                  {busy ? 'Reserving your slot...' : 'Confirm Appointment'}
                </button>

                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                  Your booking request is sent securely to the PulseCare OPD reception desk. No patient records, medical history, or other patients&apos; schedules are shown publicly.
                </p>
              </form>
            </section>
          </div>
        )}
      </main>
    </div>
  );
}
