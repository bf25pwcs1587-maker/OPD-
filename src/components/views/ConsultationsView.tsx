import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Plus, Printer, Trash2, X } from 'lucide-react';
import { useOpd } from '../../store/opdStore';
import type { Consultation, MedicationItem, Vitals } from '../../types/opd';
import { analyzeVitals, formatCurrency, formatShortDate, LAB_TEST_CATALOG } from '../../utils/clinical';
import { generateId } from '../../utils/security';

export function ConsultationsView() {
  const { db, session, selectedConsultQueueId, createConsultation } = useOpd();
  const [queueEntryId, setQueueEntryId] = useState<string>('');
  const [patientId, setPatientId] = useState<string>('');
  const [doctorId, setDoctorId] = useState<string>('');
  const [chiefComplaint, setChiefComplaint] = useState('');
  const [diagnosis, setDiagnosis] = useState('');
  const [clinicalNotes, setClinicalNotes] = useState('');
  const [followUpDate, setFollowUpDate] = useState('');
  const [discountPercent, setDiscountPercent] = useState<number>(0);
  const [vitals, setVitals] = useState<Vitals>({
    bpSystolic: 120,
    bpDiastolic: 80,
    heartRate: 76,
    temperatureF: 98.6,
    spo2: 98,
    weightKg: 70,
  });
  const [medications, setMedications] = useState<MedicationItem[]>([
    {
      id: generateId('med'),
      name: '',
      dosage: '500 mg',
      frequency: 'Twice daily',
      duration: '5 days',
      instructions: 'After meals',
      quantity: 10,
      unitPrice: 15,
    },
  ]);
  const [labTestsRequested, setLabTestsRequested] = useState<string[]>([]);
  const [formError, setFormError] = useState('');
  const [printRx, setPrintRx] = useState<Consultation | null>(null);

  useEffect(() => {
    if (!db) return;
    if (selectedConsultQueueId) {
      const q = db.queue.find((item) => item.id === selectedConsultQueueId);
      if (q) {
        setQueueEntryId(q.id);
        setPatientId(q.patientId);
        setDoctorId(q.doctorId);
        setChiefComplaint(q.complaint);
        return;
      }
    }
    if (!patientId) {
      const active = db.queue.find((q) => q.status === 'in_consultation');
      if (active) {
        setQueueEntryId(active.id);
        setPatientId(active.patientId);
        setDoctorId(active.doctorId);
        setChiefComplaint(active.complaint);
      } else if (db.patients[0] && db.doctors[0]) {
        setPatientId(db.patients[0].id);
        setDoctorId(session?.linkedDoctorId ?? db.doctors[0].id);
      }
    }
  }, [db, selectedConsultQueueId, session, patientId]);

  const vitalAlerts = useMemo(() => analyzeVitals(vitals), [vitals]);

  if (!db || !session) return null;

  const selectedPatient = db.patients.find((p) => p.id === patientId);
  const selectedDoctor = db.doctors.find((d) => d.id === doctorId);
  const activeQueueOptions = db.queue.filter(
    (q) => q.status === 'in_consultation' || q.status === 'waiting'
  );

  function addMedicationRow() {
    setMedications((prev) => [
      ...prev,
      {
        id: generateId('med'),
        name: '',
        dosage: '500 mg',
        frequency: 'Once daily',
        duration: '7 days',
        instructions: 'After meal',
        quantity: 7,
        unitPrice: 20,
      },
    ]);
  }

  function updateMed(id: string, patch: Partial<MedicationItem>) {
    setMedications((prev) => prev.map((m) => (m.id === id ? { ...m, ...patch } : m)));
  }

  function removeMed(id: string) {
    setMedications((prev) => prev.filter((m) => m.id !== id));
  }

  function toggleLabTest(name: string) {
    setLabTestsRequested((prev) =>
      prev.includes(name) ? prev.filter((t) => t !== name) : [...prev, name]
    );
  }

  function handleSelectMedicineSuggestion(medId: string, name: string) {
    const stock = db!.pharmacyStock.find((s) => s.name === name);
    if (stock) {
      updateMed(medId, { name: stock.name, dosage: stock.strength, unitPrice: stock.unitPrice });
    } else {
      updateMed(medId, { name });
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError('');
    if (!patientId || !doctorId) {
      setFormError('Please select a patient and consulting physician.');
      return;
    }
    if (diagnosis.trim().length < 2) {
      setFormError('Please enter a primary diagnosis before issuing the prescription.');
      return;
    }
    const res = createConsultation({
      patientId,
      doctorId,
      queueEntryId: queueEntryId || undefined,
      vitals,
      chiefComplaint,
      diagnosis,
      clinicalNotes,
      followUpDate,
      medications,
      labTestsRequested,
      discountPercent,
    });
    if (!res.ok || !res.data) {
      setFormError(res.error ?? 'Could not save consultation.');
      return;
    }
    setPrintRx(res.data.consultation);
    setDiagnosis('');
    setClinicalNotes('');
    setLabTestsRequested([]);
    setQueueEntryId('');
    setMedications([
      {
        id: generateId('med'),
        name: '',
        dosage: '500 mg',
        frequency: 'Twice daily',
        duration: '5 days',
        instructions: 'After meals',
        quantity: 10,
        unitPrice: 15,
      },
    ]);
  }

  const estimatedTotal =
    (selectedDoctor?.fee ?? 0) +
    medications.reduce((sum, m) => sum + (m.name.trim() ? m.quantity * m.unitPrice : 0), 0) +
    labTestsRequested.reduce((sum, name) => sum + (LAB_TEST_CATALOG.find((t) => t.name === name)?.price ?? 1000), 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            Consultation & E-Prescription Workbench
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
            Finalizing a consultation automatically dispatches prescriptions to Pharmacy, orders to Lab, and an invoice to Billing.
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 space-y-5">
          {/* Patient & Queue Picker */}
          <section className="bg-white dark:bg-[#111A1E] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Patient & Visit Context
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label htmlFor="c-queue" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Pull from Active Queue
                </label>
                <select
                  id="c-queue"
                  value={queueEntryId}
                  onChange={(e) => {
                    const id = e.target.value;
                    setQueueEntryId(id);
                    const q = db.queue.find((item) => item.id === id);
                    if (q) {
                      setPatientId(q.patientId);
                      setDoctorId(q.doctorId);
                      setChiefComplaint(q.complaint);
                    }
                  }}
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1215] text-xs"
                >
                  <option value="">Walk-in / Manual select</option>
                  {activeQueueOptions.map((q) => (
                    <option key={q.id} value={q.id}>
                      {q.tokenNumber} · {q.patientName}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="c-patient" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Patient
                </label>
                <select
                  id="c-patient"
                  value={patientId}
                  onChange={(e) => setPatientId(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1215] text-xs"
                >
                  {db.patients.map((p) => (
                    <option key={p.id} value={p.id}>{p.fullName} ({p.mrn})</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="c-doctor" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Physician
                </label>
                <select
                  id="c-doctor"
                  value={doctorId}
                  onChange={(e) => setDoctorId(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1215] text-xs"
                >
                  {db.doctors.map((d) => (
                    <option key={d.id} value={d.id}>{d.name} ({d.department})</option>
                  ))}
                </select>
              </div>
            </div>

            {selectedPatient && selectedPatient.allergies !== 'None known' && (
              <div className="flex items-center gap-2 p-3 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 text-xs text-red-800 dark:text-red-300">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span><strong>Allergy Warning:</strong> {selectedPatient.allergies} — verify medications before prescribing.</span>
              </div>
            )}
          </section>

          {/* Vitals with Real-Time Clinical Threshold Analysis */}
          <section className="bg-white dark:bg-[#111A1E] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Vital Signs
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3">
              <div>
                <label htmlFor="v-sys" className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">BP Sys (mmHg)</label>
                <input id="v-sys" type="number" value={vitals.bpSystolic} onChange={(e) => setVitals({ ...vitals, bpSystolic: Number(e.target.value) })} className="w-full h-10 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1215] font-mono text-sm tabular-nums" />
              </div>
              <div>
                <label htmlFor="v-dia" className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">BP Dia (mmHg)</label>
                <input id="v-dia" type="number" value={vitals.bpDiastolic} onChange={(e) => setVitals({ ...vitals, bpDiastolic: Number(e.target.value) })} className="w-full h-10 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1215] font-mono text-sm tabular-nums" />
              </div>
              <div>
                <label htmlFor="v-hr" className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">Heart Rate</label>
                <input id="v-hr" type="number" value={vitals.heartRate} onChange={(e) => setVitals({ ...vitals, heartRate: Number(e.target.value) })} className="w-full h-10 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1215] font-mono text-sm tabular-nums" />
              </div>
              <div>
                <label htmlFor="v-temp" className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">Temp (°F)</label>
                <input id="v-temp" type="number" step="0.1" value={vitals.temperatureF} onChange={(e) => setVitals({ ...vitals, temperatureF: Number(e.target.value) })} className="w-full h-10 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1215] font-mono text-sm tabular-nums" />
              </div>
              <div>
                <label htmlFor="v-spo2" className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">SpO2 (%)</label>
                <input id="v-spo2" type="number" value={vitals.spo2} onChange={(e) => setVitals({ ...vitals, spo2: Number(e.target.value) })} className="w-full h-10 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1215] font-mono text-sm tabular-nums" />
              </div>
              <div>
                <label htmlFor="v-wt" className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">Weight (kg)</label>
                <input id="v-wt" type="number" value={vitals.weightKg} onChange={(e) => setVitals({ ...vitals, weightKg: Number(e.target.value) })} className="w-full h-10 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1215] font-mono text-sm tabular-nums" />
              </div>
            </div>

            {vitalAlerts.length > 0 && (
              <div className="space-y-1.5 pt-1">
                {vitalAlerts.map((alert) => (
                  <p
                    key={alert.field}
                    className={`text-xs flex items-center gap-2 ${
                      alert.level === 'critical'
                        ? 'text-red-700 dark:text-red-400 font-semibold'
                        : 'text-amber-700 dark:text-amber-400 font-medium'
                    }`}
                  >
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    <span>{alert.level.toUpperCase()}: {alert.message}</span>
                  </p>
                ))}
              </div>
            )}
          </section>

          {/* Assessment & Notes */}
          <section className="bg-white dark:bg-[#111A1E] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Clinical Assessment
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="c-complaint" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Chief Complaint
                </label>
                <input
                  id="c-complaint"
                  type="text"
                  value={chiefComplaint}
                  onChange={(e) => setChiefComplaint(e.target.value)}
                  placeholder="Presenting symptoms"
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1215] text-sm"
                />
              </div>
              <div>
                <label htmlFor="c-diagnosis" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Primary Diagnosis *
                </label>
                <input
                  id="c-diagnosis"
                  type="text"
                  value={diagnosis}
                  onChange={(e) => setDiagnosis(e.target.value)}
                  placeholder="e.g., Acute Viral Pharyngitis"
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1215] text-sm"
                />
              </div>
            </div>
            <div>
              <label htmlFor="c-notes" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Clinical Notes & Advice
              </label>
              <textarea
                id="c-notes"
                rows={3}
                value={clinicalNotes}
                onChange={(e) => setClinicalNotes(e.target.value)}
                placeholder="Lifestyle guidance, precautions, warning signs..."
                className="w-full p-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1215] text-sm"
              />
            </div>
          </section>

          {/* Prescription Builder */}
          <section className="bg-white dark:bg-[#111A1E] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Prescription (Rx)
              </h3>
              <button
                type="button"
                onClick={addMedicationRow}
                className="h-8 px-3 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200 inline-flex items-center gap-1 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Medicine</span>
              </button>
            </div>

            <datalist id="stock-medicines">
              {db.pharmacyStock.map((s) => (
                <option key={s.id} value={s.name}>{s.strength} · {formatCurrency(s.unitPrice)}</option>
              ))}
            </datalist>

            <div className="space-y-3">
              {medications.map((med, idx) => (
                <div key={med.id} className="grid grid-cols-12 gap-2 items-end pb-3 border-b border-slate-100 dark:border-slate-800 last:border-0 last:pb-0">
                  <div className="col-span-12 sm:col-span-4">
                    <label className="block text-[11px] text-slate-500 mb-1">Medicine {idx + 1}</label>
                    <input
                      list="stock-medicines"
                      value={med.name}
                      onChange={(e) => handleSelectMedicineSuggestion(med.id, e.target.value)}
                      placeholder="e.g., Paracetamol"
                      className="w-full h-9 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1215] text-xs"
                    />
                  </div>
                  <div className="col-span-6 sm:col-span-2">
                    <label className="block text-[11px] text-slate-500 mb-1">Strength</label>
                    <input
                      value={med.dosage}
                      onChange={(e) => updateMed(med.id, { dosage: e.target.value })}
                      className="w-full h-9 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1215] text-xs"
                    />
                  </div>
                  <div className="col-span-6 sm:col-span-3">
                    <label className="block text-[11px] text-slate-500 mb-1">Frequency</label>
                    <input
                      value={med.frequency}
                      onChange={(e) => updateMed(med.id, { frequency: e.target.value })}
                      className="w-full h-9 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1215] text-xs"
                    />
                  </div>
                  <div className="col-span-4 sm:col-span-1">
                    <label className="block text-[11px] text-slate-500 mb-1">Qty</label>
                    <input
                      type="number"
                      min={1}
                      value={med.quantity}
                      onChange={(e) => updateMed(med.id, { quantity: Number(e.target.value) })}
                      className="w-full h-9 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1215] font-mono text-xs tabular-nums"
                    />
                  </div>
                  <div className="col-span-5 sm:col-span-1">
                    <label className="block text-[11px] text-slate-500 mb-1">PKR</label>
                    <input
                      type="number"
                      min={0}
                      value={med.unitPrice}
                      onChange={(e) => updateMed(med.id, { unitPrice: Number(e.target.value) })}
                      className="w-full h-9 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1215] font-mono text-xs tabular-nums"
                    />
                  </div>
                  <div className="col-span-3 sm:col-span-1 flex justify-end">
                    <button
                      type="button"
                      onClick={() => removeMed(med.id)}
                      aria-label={`Remove medicine ${idx + 1}`}
                      className="h-9 w-9 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-500 hover:text-red-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Diagnostic Lab Orders */}
          <section className="bg-white dark:bg-[#111A1E] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white mb-3">
              Diagnostic Lab Orders
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {LAB_TEST_CATALOG.map((test) => {
                const checked = labTestsRequested.includes(test.name);
                return (
                  <label
                    key={test.name}
                    className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg border cursor-pointer text-xs transition-colors ${
                      checked
                        ? 'border-[#0B6E69] bg-[#ECF6F5]/70 dark:bg-[#0B6E69]/15'
                        : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleLabTest(test.name)}
                        className="accent-[#0B6E69]"
                      />
                      <span className="font-medium text-slate-800 dark:text-slate-200 truncate">{test.name}</span>
                    </span>
                    <span className="font-mono text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                      {formatCurrency(test.price)}
                    </span>
                  </label>
                );
              })}
            </div>
          </section>
        </div>

        {/* Right Summary & Finalize Panel */}
        <aside className="lg:col-span-4 space-y-5 lg:sticky lg:top-20">
          <div className="bg-white dark:bg-[#111A1E] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Finalize Consultation
            </h3>
            <div className="text-xs space-y-2 pb-4 border-b border-slate-200 dark:border-slate-800">
              <div className="flex justify-between">
                <span className="text-slate-500">Consultation Fee</span>
                <span className="font-mono tabular-nums">{formatCurrency(selectedDoctor?.fee ?? 0)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Medications ({medications.filter((m) => m.name.trim()).length})</span>
                <span className="font-mono tabular-nums">
                  {formatCurrency(medications.reduce((s, m) => s + (m.name.trim() ? m.quantity * m.unitPrice : 0), 0))}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Lab Tests ({labTestsRequested.length})</span>
                <span className="font-mono tabular-nums">
                  {formatCurrency(labTestsRequested.reduce((s, name) => s + (LAB_TEST_CATALOG.find((t) => t.name === name)?.price ?? 1000), 0))}
                </span>
              </div>
              <div className="flex items-center justify-between pt-1">
                <label htmlFor="c-discount" className="text-slate-500">Discount (%)</label>
                <input
                  id="c-discount"
                  type="number"
                  min={0}
                  max={50}
                  value={discountPercent}
                  onChange={(e) => setDiscountPercent(Math.max(0, Math.min(50, Number(e.target.value) || 0)))}
                  className="w-16 h-8 px-2 text-right rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1215] font-mono text-xs tabular-nums"
                />
              </div>
            </div>

            <div className="flex items-baseline justify-between">
              <span className="text-sm font-semibold text-slate-900 dark:text-white">Invoice Total</span>
              <span className="font-mono text-lg font-bold text-[#0B6E69] dark:text-[#6EE7DF] tabular-nums">
                {formatCurrency(Math.round(estimatedTotal * (1 - discountPercent / 100)))}
              </span>
            </div>

            <div>
              <label htmlFor="c-followup" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Follow-up Date (optional)
              </label>
              <input
                id="c-followup"
                type="date"
                value={followUpDate}
                onChange={(e) => setFollowUpDate(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1215] text-xs"
              />
            </div>

            {formError && (
              <p role="alert" className="text-xs font-medium text-red-700 dark:text-red-400">
                {formError}
              </p>
            )}

            <button
              type="submit"
              className="w-full h-11 rounded-lg bg-[#0B6E69] hover:bg-[#085652] text-white text-sm font-semibold transition-colors"
            >
              Complete & Issue Prescription
            </button>
          </div>

          <div className="bg-white dark:bg-[#111A1E] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
            <h4 className="font-display text-sm font-bold text-slate-900 dark:text-white mb-3">
              Recent Prescriptions
            </h4>
            <ul className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {db.consultations.slice(0, 4).map((c) => (
                <li key={c.id} className="py-2.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-800 dark:text-slate-200 truncate">{c.patientName}</p>
                    <p className="text-slate-500 truncate">{c.diagnosis} · {formatShortDate(c.createdAt)}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPrintRx(c)}
                    aria-label={`View prescription for ${c.patientName}`}
                    className="h-7 px-2 rounded border border-slate-200 dark:border-slate-700 text-[11px] font-medium hover:bg-slate-50 dark:hover:bg-slate-800 shrink-0"
                  >
                    Rx
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </form>

      {/* Printable Prescription Preview Modal */}
      {printRx && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Prescription Summary">
          <div className="absolute inset-0 bg-slate-950/50 backdrop-blur-xs no-print" onClick={() => setPrintRx(null)} />
          <div className="relative w-full max-w-xl max-h-[90vh] overflow-y-auto bg-white dark:bg-[#111A1E] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 shadow-2xl">
            <div className="flex items-start justify-between pb-4 border-b border-slate-200 dark:border-slate-800">
              <div>
                <h3 className="font-display text-xl font-bold text-slate-900 dark:text-white">PulseCare OPD</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">Outpatient Prescription · {printRx.doctorName} ({printRx.department})</p>
              </div>
              <button
                type="button"
                onClick={() => setPrintRx(null)}
                aria-label="Close prescription preview"
                className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 no-print"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 py-4 text-xs border-b border-slate-200 dark:border-slate-800">
              <div><span className="text-slate-500">Patient:</span> <strong className="text-slate-900 dark:text-white">{printRx.patientName}</strong></div>
              <div className="text-right"><span className="text-slate-500">MRN:</span> <span className="font-mono font-semibold">{printRx.mrn}</span></div>
              <div><span className="text-slate-500">Diagnosis:</span> <strong className="text-slate-900 dark:text-white">{printRx.diagnosis}</strong></div>
              <div className="text-right"><span className="text-slate-500">Date:</span> <span className="font-mono">{formatShortDate(printRx.createdAt)}</span></div>
            </div>

            <div className="py-4">
              <p className="text-xs font-semibold text-slate-900 dark:text-white mb-2">Medications (Rx)</p>
              {printRx.medications.length === 0 ? (
                <p className="text-xs text-slate-500">No medications prescribed.</p>
              ) : (
                <ul className="space-y-2 text-xs">
                  {printRx.medications.map((m) => (
                    <li key={m.id} className="flex justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-2">
                      <div>
                        <p className="font-semibold text-slate-900 dark:text-white">{m.name} {m.dosage}</p>
                        <p className="text-slate-500">{m.frequency} · {m.duration} {m.instructions ? `· ${m.instructions}` : ''}</p>
                      </div>
                      <span className="font-mono text-slate-600 dark:text-slate-400">×{m.quantity}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {printRx.labTestsRequested.length > 0 && (
              <div className="pb-4 text-xs">
                <p className="font-semibold text-slate-900 dark:text-white mb-1">Lab Investigations</p>
                <p className="text-slate-600 dark:text-slate-400">{printRx.labTestsRequested.join(' · ')}</p>
              </div>
            )}

            {printRx.clinicalNotes && (
              <div className="pb-4 text-xs">
                <p className="font-semibold text-slate-900 dark:text-white mb-1">Advice & Notes</p>
                <p className="text-slate-600 dark:text-slate-400">{printRx.clinicalNotes}</p>
              </div>
            )}

            <div className="mt-4 flex justify-end gap-2 no-print">
              <button
                type="button"
                onClick={() => window.print()}
                className="h-9 px-4 rounded-lg bg-[#0B6E69] text-white text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print Prescription</span>
              </button>
              <button
                type="button"
                onClick={() => setPrintRx(null)}
                className="h-9 px-4 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
