import React, { useMemo, useState } from 'react';
import { Download, Search, UserPlus, X } from 'lucide-react';
import { useOpd } from '../../store/opdStore';
import type { BloodGroup, Gender, Patient, TriagePriority } from '../../types/opd';
import { formatShortDate } from '../../utils/clinical';
import { canPerformAction, escapeCsvCell, maskSensitiveId, validatePatientInput } from '../../utils/security';
import { Avatar } from '../Avatar';

const BLOOD_GROUPS: BloodGroup[] = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'Unknown'];

export function PatientsView() {
  const { db, session, registerPatient, checkInToQueue } = useOpd();
  const [search, setSearch] = useState('');
  const [bloodFilter, setBloodFilter] = useState('all');
  const [showRegister, setShowRegister] = useState(false);
  const [selectedPatient, setSelectedPatient] = useState<Patient | null>(null);

  // Registration state
  const [fullName, setFullName] = useState('');
  const [age, setAge] = useState('');
  const [gender, setGender] = useState<Gender>('Male');
  const [phone, setPhone] = useState('');
  const [cnicOrId, setCnicOrId] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [bloodGroup, setBloodGroup] = useState<BloodGroup>('O+');
  const [allergies, setAllergies] = useState('');
  const [emergencyContact, setEmergencyContact] = useState('');
  const [checkInDoctorId, setCheckInDoctorId] = useState('');
  const [checkInPriority, setCheckInPriority] = useState<TriagePriority>('routine');
  const [checkInComplaint, setCheckInComplaint] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  const filteredPatients = useMemo(() => {
    if (!db) return [];
    const q = search.trim().toLowerCase();
    return db.patients.filter((p) => {
      if (bloodFilter !== 'all' && p.bloodGroup !== bloodFilter) return false;
      if (q) {
        const hay = `${p.mrn} ${p.fullName} ${p.phone} ${p.email} ${p.allergies}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [db, search, bloodFilter]);

  if (!db || !session) return null;
  const canRegister = canPerformAction(session.role, 'register_patient');
  const canQueue = canPerformAction(session.role, 'manage_queue');

  function handleRegisterSubmit(e: React.FormEvent) {
    e.preventDefault();
    const validation = validatePatientInput({
      fullName,
      age,
      phone,
      email,
      cnicOrId,
    });
    if (!validation.valid) {
      setErrors(validation.errors);
      return;
    }
    setErrors({});
    const res = registerPatient({
      fullName,
      age: Number(age),
      gender,
      phone,
      cnicOrId,
      email,
      address,
      bloodGroup,
      allergies: allergies.trim() || 'None known',
      emergencyContact,
      checkInDoctorId: checkInDoctorId || undefined,
      checkInPriority,
      checkInComplaint,
    });
    if (!res.ok) {
      setErrors({ general: res.error ?? 'Could not register patient.' });
      return;
    }
    setShowRegister(false);
    setFullName('');
    setAge('');
    setPhone('');
    setCnicOrId('');
    setEmail('');
    setAddress('');
    setAllergies('');
    setEmergencyContact('');
    setCheckInDoctorId('');
    setCheckInComplaint('');
  }

  function handleExportCsv() {
    const header = ['MRN', 'Full Name', 'Age', 'Gender', 'Phone', 'Blood Group', 'Allergies', 'Registered'];
    const rows = filteredPatients.map((p) =>
      [p.mrn, p.fullName, p.age, p.gender, p.phone, p.bloodGroup, p.allergies, p.createdAt]
        .map(escapeCsvCell)
        .join(',')
    );
    const csv = [header.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pulsecare-patients-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const patientVisits = selectedPatient
    ? db.consultations.filter((c) => c.patientId === selectedPatient.id)
    : [];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            Patient Directory
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
            {db.patients.length} registered electronic health records with masked national IDs.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleExportCsv}
            className="h-10 px-4 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111A1E] hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            <span>Export CSV</span>
          </button>
          {canRegister && (
            <button
              type="button"
              onClick={() => {
                setErrors({});
                setShowRegister(true);
              }}
              className="h-10 px-4 rounded-lg bg-[#0B6E69] hover:bg-[#085652] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <UserPlus className="w-4 h-4" />
              <span>Register Patient</span>
            </button>
          )}
        </div>
      </div>

      {/* Search & Filter Bar */}
      <div className="bg-white dark:bg-[#111A1E] border border-slate-200 dark:border-slate-800 rounded-xl p-3 sm:p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by MRN, name, phone, or allergy..."
            aria-label="Search patients"
            className="w-full h-10 pl-9 pr-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1215] text-sm focus:outline-none focus:ring-2 focus:ring-[#0B6E69]/40"
          />
        </div>
        <select
          value={bloodFilter}
          onChange={(e) => setBloodFilter(e.target.value)}
          aria-label="Filter by blood group"
          className="h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1215] text-sm sm:w-40 focus:outline-none focus:ring-2 focus:ring-[#0B6E69]/40"
        >
          <option value="all">All Blood Groups</option>
          {BLOOD_GROUPS.map((bg) => (
            <option key={bg} value={bg}>{bg}</option>
          ))}
        </select>
      </div>

      {/* Directory Table */}
      <div className="bg-white dark:bg-[#111A1E] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        {filteredPatients.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">No patients match your search</p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Adjust search terms or register a new patient.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-4">MRN</th>
                  <th className="py-3 px-4">Patient</th>
                  <th className="py-3 px-4 hidden md:table-cell">Contact</th>
                  <th className="py-3 px-4 hidden lg:table-cell">National ID</th>
                  <th className="py-3 px-4">Blood</th>
                  <th className="py-3 px-4 hidden sm:table-cell">Allergies</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                {filteredPatients.map((p) => (
                  <tr
                    key={p.id}
                    className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors"
                  >
                    <td className="py-3.5 px-4 font-mono text-xs font-semibold text-[#0B6E69] dark:text-[#6EE7DF] tabular-nums whitespace-nowrap">
                      {p.mrn}
                    </td>
                    <td className="py-3.5 px-4">
                      <button
                        type="button"
                        onClick={() => setSelectedPatient(p)}
                        className="flex items-center gap-3 text-left group"
                      >
                        <Avatar name={p.fullName} size="sm" />
                        <div>
                          <p className="font-semibold text-slate-900 dark:text-white group-hover:text-[#0B6E69] dark:group-hover:text-[#6EE7DF]">
                            {p.fullName}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {p.age} yrs · {p.gender}
                          </p>
                        </div>
                      </button>
                    </td>
                    <td className="py-3.5 px-4 hidden md:table-cell">
                      <p className="font-mono text-xs text-slate-800 dark:text-slate-200 tabular-nums">{p.phone}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate max-w-[180px]">{p.email || '—'}</p>
                    </td>
                    <td className="py-3.5 px-4 hidden lg:table-cell font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      {maskSensitiveId(p.cnicOrId)}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs font-semibold text-slate-800 dark:text-slate-200 whitespace-nowrap">
                      {p.bloodGroup}
                    </td>
                    <td className="py-3.5 px-4 hidden sm:table-cell text-xs">
                      <span className={p.allergies !== 'None known' ? 'text-red-700 dark:text-red-400 font-medium' : 'text-slate-500 dark:text-slate-400'}>
                        {p.allergies}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setSelectedPatient(p)}
                        className="h-8 px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        Profile
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Register Patient Modal */}
      {showRegister && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Register new patient">
          <div className="absolute inset-0 bg-slate-950/50 backdrop-blur-xs" onClick={() => setShowRegister(false)} />
          <div className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-white dark:bg-[#111A1E] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-xl">
            <div className="flex items-center justify-between mb-5">
              <div>
                <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">Register New Patient</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">MRN is assigned automatically upon saving.</p>
              </div>
              <button
                type="button"
                onClick={() => setShowRegister(false)}
                aria-label="Close registration modal"
                className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleRegisterSubmit} noValidate className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="p-name" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Full Name *
                  </label>
                  <input
                    id="p-name"
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g., Hassan Afridi"
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1215] text-sm"
                  />
                  {errors.fullName && <p role="alert" className="text-[11px] text-red-700 dark:text-red-400 mt-1">{errors.fullName}</p>}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="p-age" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Age (yrs) *
                    </label>
                    <input
                      id="p-age"
                      type="number"
                      min={0}
                      max={130}
                      value={age}
                      onChange={(e) => setAge(e.target.value)}
                      placeholder="32"
                      className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1215] text-sm"
                    />
                    {errors.age && <p role="alert" className="text-[11px] text-red-700 dark:text-red-400 mt-1">{errors.age}</p>}
                  </div>
                  <div>
                    <label htmlFor="p-gender" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Gender
                    </label>
                    <select
                      id="p-gender"
                      value={gender}
                      onChange={(e) => setGender(e.target.value as Gender)}
                      className="w-full h-10 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1215] text-sm"
                    >
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label htmlFor="p-phone" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Phone Number *
                  </label>
                  <input
                    id="p-phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="0300-5550199"
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1215] text-sm"
                  />
                  {errors.phone && <p role="alert" className="text-[11px] text-red-700 dark:text-red-400 mt-1">{errors.phone}</p>}
                </div>

                <div>
                  <label htmlFor="p-cnic" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    CNIC / National ID (masked in lists)
                  </label>
                  <input
                    id="p-cnic"
                    type="text"
                    value={cnicOrId}
                    onChange={(e) => setCnicOrId(e.target.value)}
                    placeholder="17301-1234567-1"
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1215] text-sm"
                  />
                </div>

                <div>
                  <label htmlFor="p-email" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Email
                  </label>
                  <input
                    id="p-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Optional"
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1215] text-sm"
                  />
                  {errors.email && <p role="alert" className="text-[11px] text-red-700 dark:text-red-400 mt-1">{errors.email}</p>}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="p-blood" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Blood Group
                    </label>
                    <select
                      id="p-blood"
                      value={bloodGroup}
                      onChange={(e) => setBloodGroup(e.target.value as BloodGroup)}
                      className="w-full h-10 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1215] text-sm"
                    >
                      {BLOOD_GROUPS.map((bg) => (
                        <option key={bg} value={bg}>{bg}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="p-allergy" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Known Allergies
                    </label>
                    <input
                      id="p-allergy"
                      type="text"
                      value={allergies}
                      onChange={(e) => setAllergies(e.target.value)}
                      placeholder="None known"
                      className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1215] text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="p-address" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Address
                  </label>
                  <input
                    id="p-address"
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Street, Area, City"
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1215] text-sm"
                  />
                </div>

                <div>
                  <label htmlFor="p-emergency" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Emergency Contact
                  </label>
                  <input
                    id="p-emergency"
                    type="text"
                    value={emergencyContact}
                    onChange={(e) => setEmergencyContact(e.target.value)}
                    placeholder="Phone & relation"
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1215] text-sm"
                  />
                </div>
              </div>

              {/* Optional immediate queue check-in */}
              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
                <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                  Optional: Check directly into live OPD queue
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <select
                    aria-label="Assign doctor for immediate check-in"
                    value={checkInDoctorId}
                    onChange={(e) => setCheckInDoctorId(e.target.value)}
                    className="h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1215] text-xs"
                  >
                    <option value="">Skip queue check-in</option>
                    {db.doctors.map((d) => (
                      <option key={d.id} value={d.id}>{d.name} ({d.department})</option>
                    ))}
                  </select>
                  <select
                    aria-label="Triage priority"
                    value={checkInPriority}
                    onChange={(e) => setCheckInPriority(e.target.value as TriagePriority)}
                    disabled={!checkInDoctorId}
                    className="h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1215] text-xs disabled:opacity-50"
                  >
                    <option value="routine">Routine</option>
                    <option value="urgent">Urgent</option>
                    <option value="emergency">Emergency</option>
                  </select>
                  <input
                    type="text"
                    value={checkInComplaint}
                    onChange={(e) => setCheckInComplaint(e.target.value)}
                    disabled={!checkInDoctorId}
                    placeholder="Chief complaint"
                    aria-label="Chief complaint"
                    className="h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1215] text-xs disabled:opacity-50"
                  />
                </div>
              </div>

              {errors.general && (
                <p role="alert" className="text-xs font-medium text-red-700 dark:text-red-400">
                  {errors.general}
                </p>
              )}

              <div className="flex items-center justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setShowRegister(false)}
                  className="h-10 px-4 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="h-10 px-5 rounded-lg bg-[#0B6E69] hover:bg-[#085652] text-white text-xs font-semibold"
                >
                  Save Patient Record
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Patient Detail Drawer */}
      {selectedPatient && (
        <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label={`Profile for ${selectedPatient.fullName}`}>
          <div className="absolute inset-0 bg-slate-950/50 backdrop-blur-xs" onClick={() => setSelectedPatient(null)} />
          <div className="relative w-full max-w-lg bg-white dark:bg-[#111A1E] border-l border-slate-200 dark:border-slate-800 h-full overflow-y-auto p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-3.5">
                <Avatar name={selectedPatient.fullName} size="lg" />
                <div>
                  <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                    {selectedPatient.fullName}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    <span className="font-mono text-[#0B6E69] dark:text-[#6EE7DF]">{selectedPatient.mrn}</span>
                    <span className="mx-1.5">·</span>
                    <span>{selectedPatient.age} yrs, {selectedPatient.gender}</span>
                    <span className="mx-1.5">·</span>
                    <span className="font-mono font-semibold">{selectedPatient.bloodGroup}</span>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedPatient(null)}
                aria-label="Close patient profile"
                className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {selectedPatient.allergies !== 'None known' && (
              <div className="mt-4 p-3 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/60 text-xs text-red-800 dark:text-red-300">
                <span className="font-semibold">Allergy alert:</span> {selectedPatient.allergies}
              </div>
            )}

            <dl className="mt-5 grid grid-cols-2 gap-4 text-xs pb-5 border-b border-slate-200 dark:border-slate-800">
              <div>
                <dt className="text-slate-500 dark:text-slate-400">Phone</dt>
                <dd className="font-mono text-slate-900 dark:text-white mt-0.5">{selectedPatient.phone}</dd>
              </div>
              <div>
                <dt className="text-slate-500 dark:text-slate-400">Masked National ID</dt>
                <dd className="font-mono text-slate-900 dark:text-white mt-0.5">{maskSensitiveId(selectedPatient.cnicOrId)}</dd>
              </div>
              <div>
                <dt className="text-slate-500 dark:text-slate-400">Email</dt>
                <dd className="text-slate-900 dark:text-white mt-0.5 break-all">{selectedPatient.email || '—'}</dd>
              </div>
              <div>
                <dt className="text-slate-500 dark:text-slate-400">Emergency Contact</dt>
                <dd className="text-slate-900 dark:text-white mt-0.5">{selectedPatient.emergencyContact || '—'}</dd>
              </div>
              <div className="col-span-2">
                <dt className="text-slate-500 dark:text-slate-400">Address</dt>
                <dd className="text-slate-900 dark:text-white mt-0.5">{selectedPatient.address || '—'}</dd>
              </div>
            </dl>

            {canQueue && (
              <div className="mt-4">
                <button
                  type="button"
                  onClick={() => {
                    const firstAvail = db.doctors.find((d) => d.available) ?? db.doctors[0];
                    checkInToQueue(selectedPatient.id, firstAvail.id, 'routine', 'OPD Follow-up');
                    setSelectedPatient(null);
                  }}
                  className="w-full h-10 rounded-lg bg-[#0B6E69] hover:bg-[#085652] text-white text-xs font-semibold"
                >
                  Quick Check-In to Live Queue
                </button>
              </div>
            )}

            <div className="mt-6">
              <h4 className="font-display text-sm font-bold text-slate-900 dark:text-white mb-3">
                Visit & Prescription History ({patientVisits.length})
              </h4>
              {patientVisits.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">No recorded consultations yet.</p>
              ) : (
                <div className="space-y-3">
                  {patientVisits.map((v) => (
                    <div key={v.id} className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/30">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-slate-900 dark:text-white">{v.diagnosis}</span>
                        <span className="font-mono text-slate-500 dark:text-slate-400">{formatShortDate(v.createdAt)}</span>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{v.doctorName} · {v.department}</p>
                      <p className="text-xs font-mono text-slate-600 dark:text-slate-300 mt-2 tabular-nums">
                        BP {v.vitals.bpSystolic}/{v.vitals.bpDiastolic} · HR {v.vitals.heartRate} · Temp {v.vitals.temperatureF}°F · SpO2 {v.vitals.spo2}%
                      </p>
                      {v.medications.length > 0 && (
                        <ul className="mt-2 pt-2 border-t border-slate-200/70 dark:border-slate-700/60 space-y-1 text-xs text-slate-700 dark:text-slate-300">
                          {v.medications.map((m) => (
                            <li key={m.id}>{m.name} {m.dosage} — {m.frequency} ({m.duration})</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
