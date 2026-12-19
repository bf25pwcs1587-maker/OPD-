import type {
  Appointment,
  InvoiceLineItem,
  QueueEntry,
  TriagePriority,
  Vitals,
} from '../types/opd';

export const PRIORITY_WEIGHT: Record<TriagePriority, number> = {
  emergency: 0,
  urgent: 1,
  routine: 2,
};

/**
 * Sorts waiting OPD queue entries deterministically:
 * 1. In Consultation first
 * 2. Waiting entries by triage priority (emergency > urgent > routine), then FIFO check-in time
 * 3. Completed / Skipped / Cancelled last
 */
export function sortQueueEntries(entries: QueueEntry[]): QueueEntry[] {
  const statusRank: Record<QueueEntry['status'], number> = {
    in_consultation: 0,
    waiting: 1,
    skipped: 2,
    completed: 3,
    cancelled: 4,
  };

  return [...entries].sort((a, b) => {
    const rankDiff = statusRank[a.status] - statusRank[b.status];
    if (rankDiff !== 0) return rankDiff;
    if (a.status === 'waiting') {
      const pDiff = PRIORITY_WEIGHT[a.priority] - PRIORITY_WEIGHT[b.priority];
      if (pDiff !== 0) return pDiff;
    }
    return a.checkedInAt.localeCompare(b.checkedInAt);
  });
}

export function getNextWaitingEntry(
  entries: QueueEntry[],
  doctorId?: string
): QueueEntry | undefined {
  const waiting = entries.filter(
    (e) => e.status === 'waiting' && (!doctorId || e.doctorId === doctorId)
  );
  return sortQueueEntries(waiting)[0];
}

export function estimateWaitMinutes(
  entry: QueueEntry,
  allEntries: QueueEntry[],
  avgConsultMinutes = 12
): number {
  if (entry.status !== 'waiting') return 0;
  const ahead = sortQueueEntries(
    allEntries.filter((e) => e.doctorId === entry.doctorId && e.status === 'waiting')
  );
  const idx = ahead.findIndex((e) => e.id === entry.id);
  const hasActive = allEntries.some(
    (e) => e.doctorId === entry.doctorId && e.status === 'in_consultation'
  );
  const basePosition = idx === -1 ? 0 : idx;
  return (basePosition + (hasActive ? 1 : 0)) * avgConsultMinutes;
}

export interface VitalAlert {
  field: keyof Vitals;
  label: string;
  level: 'warning' | 'critical';
  message: string;
}

/**
 * Evaluates patient vitals against standard adult outpatient reference thresholds.
 */
export function analyzeVitals(vitals: Vitals): VitalAlert[] {
  const alerts: VitalAlert[] = [];

  if (vitals.bpSystolic >= 180 || vitals.bpDiastolic >= 120) {
    alerts.push({
      field: 'bpSystolic',
      label: 'Blood Pressure',
      level: 'critical',
      message: `Hypertensive crisis (${vitals.bpSystolic}/${vitals.bpDiastolic} mmHg)`,
    });
  } else if (vitals.bpSystolic >= 140 || vitals.bpDiastolic >= 90) {
    alerts.push({
      field: 'bpSystolic',
      label: 'Blood Pressure',
      level: 'warning',
      message: `Elevated BP (${vitals.bpSystolic}/${vitals.bpDiastolic} mmHg)`,
    });
  } else if (vitals.bpSystolic < 90 || vitals.bpDiastolic < 60) {
    alerts.push({
      field: 'bpSystolic',
      label: 'Blood Pressure',
      level: 'warning',
      message: `Hypotension (${vitals.bpSystolic}/${vitals.bpDiastolic} mmHg)`,
    });
  }

  if (vitals.spo2 < 90) {
    alerts.push({
      field: 'spo2',
      label: 'SpO2',
      level: 'critical',
      message: `Severe hypoxia (${vitals.spo2}%)`,
    });
  } else if (vitals.spo2 < 94) {
    alerts.push({
      field: 'spo2',
      label: 'SpO2',
      level: 'warning',
      message: `Low oxygen saturation (${vitals.spo2}%)`,
    });
  }

  if (vitals.temperatureF >= 103) {
    alerts.push({
      field: 'temperatureF',
      label: 'Temperature',
      level: 'critical',
      message: `High-grade fever (${vitals.temperatureF}°F)`,
    });
  } else if (vitals.temperatureF >= 100.4) {
    alerts.push({
      field: 'temperatureF',
      label: 'Temperature',
      level: 'warning',
      message: `Fever detected (${vitals.temperatureF}°F)`,
    });
  } else if (vitals.temperatureF < 95) {
    alerts.push({
      field: 'temperatureF',
      label: 'Temperature',
      level: 'warning',
      message: `Low temperature (${vitals.temperatureF}°F)`,
    });
  }

  if (vitals.heartRate > 120 || vitals.heartRate < 45) {
    alerts.push({
      field: 'heartRate',
      label: 'Heart Rate',
      level: 'critical',
      message: `Abnormal heart rate (${vitals.heartRate} bpm)`,
    });
  } else if (vitals.heartRate > 100 || vitals.heartRate < 55) {
    alerts.push({
      field: 'heartRate',
      label: 'Heart Rate',
      level: 'warning',
      message: `Borderline heart rate (${vitals.heartRate} bpm)`,
    });
  }

  return alerts;
}

export interface InvoiceTotals {
  subtotal: number;
  discountAmount: number;
  taxableAmount: number;
  taxAmount: number;
  totalAmount: number;
}

export function calculateInvoiceTotals(
  items: InvoiceLineItem[],
  discountPercent = 0,
  taxPercent = 0
): InvoiceTotals {
  const safeDiscount = Math.max(0, Math.min(100, Number.isFinite(discountPercent) ? discountPercent : 0));
  const safeTax = Math.max(0, Math.min(50, Number.isFinite(taxPercent) ? taxPercent : 0));

  const subtotal = items.reduce((sum, item) => {
    const qty = Math.max(0, Number.isFinite(item.quantity) ? item.quantity : 0);
    const price = Math.max(0, Number.isFinite(item.unitPrice) ? item.unitPrice : 0);
    return sum + qty * price;
  }, 0);

  const discountAmount = Math.round(subtotal * (safeDiscount / 100));
  const taxableAmount = Math.max(0, subtotal - discountAmount);
  const taxAmount = Math.round(taxableAmount * (safeTax / 100));
  const totalAmount = taxableAmount + taxAmount;

  return {
    subtotal: Math.round(subtotal),
    discountAmount,
    taxableAmount,
    taxAmount,
    totalAmount,
  };
}

export function hasAppointmentConflict(
  appointments: Appointment[],
  doctorId: string,
  date: string,
  slot: string,
  excludeId?: string
): boolean {
  return appointments.some(
    (apt) =>
      apt.id !== excludeId &&
      apt.doctorId === doctorId &&
      apt.date === date &&
      apt.slot === slot &&
      apt.status !== 'cancelled'
  );
}

export function formatCurrency(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `PKR ${safe.toLocaleString('en-US')}`;
}

export function formatShortTime(iso: string): string {
  try {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return '—';
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '—';
  }
}

export function formatShortDate(iso: string): string {
  try {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return iso || '—';
    return date.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
  } catch {
    return iso || '—';
  }
}

export function getTodayDateString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export const LAB_TEST_CATALOG: Array<{ name: string; category: string; referenceRange: string; price: number }> = [
  { name: 'Complete Blood Count (CBC)', category: 'Hematology', referenceRange: 'WBC 4.5-11.0 ×10³/µL', price: 1200 },
  { name: 'Fasting Blood Glucose', category: 'Biochemistry', referenceRange: '70-99 mg/dL', price: 500 },
  { name: 'HbA1c', category: 'Biochemistry', referenceRange: '< 5.7%', price: 1800 },
  { name: 'Lipid Profile', category: 'Biochemistry', referenceRange: 'Total < 200 mg/dL', price: 2400 },
  { name: '12-Lead ECG', category: 'Cardiology', referenceRange: 'Sinus rhythm 60-100 bpm', price: 1500 },
  { name: 'Chest X-Ray (PA View)', category: 'Radiology', referenceRange: 'Clear lung fields', price: 2200 },
  { name: 'Liver Function Test (LFT)', category: 'Biochemistry', referenceRange: 'ALT 7-56 U/L', price: 1600 },
  { name: 'Urinalysis Routine', category: 'Microbiology', referenceRange: 'Negative protein/glucose', price: 600 },
];
