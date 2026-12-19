import type {
  BloodGroup,
  Gender,
  Invoice,
  InvoiceLineItem,
  OpdDatabase,
  Patient,
  QueueEntry,
  QueueStatus,
  TriagePriority,
} from '../types/opd';
import { calculateInvoiceTotals, PRIORITY_WEIGHT } from './clinical';
import {
  formatInvoiceNumber,
  formatMrn,
  formatTokenNumber,
  generateId,
  sanitizeText,
} from './security';

/* -------------------------------------------------------------------------- */
/* 1. CREATIONAL PATTERN: Factory Method (OpdRecordFactory)                   */
/* -------------------------------------------------------------------------- */

export interface NewPatientParams {
  mrnSeq: number;
  fullName: string;
  age: number;
  gender: Gender;
  phone: string;
  cnicOrId?: string;
  email?: string;
  address?: string;
  bloodGroup: BloodGroup;
  allergies?: string;
  emergencyContact?: string;
  nowIso?: string;
}

export interface NewQueueParams {
  tokenSeq: number;
  patient: Pick<Patient, 'id' | 'fullName' | 'mrn'>;
  doctorId: string;
  doctorName: string;
  department: string;
  room: string;
  priority: TriagePriority;
  complaint: string;
  appointmentId?: string;
  nowIso?: string;
}

export interface NewInvoiceParams {
  invoiceSeq: number;
  patient: Pick<Patient, 'id' | 'fullName' | 'mrn'>;
  doctorName: string;
  consultationId?: string;
  items: InvoiceLineItem[];
  discountPercent?: number;
  taxPercent?: number;
  nowIso?: string;
}

/**
 * Centralizes creation of valid PulseCare OPD domain records so IDs, MRNs,
 * timestamps, and financial totals cannot drift across different views.
 */
export class OpdRecordFactory {
  static createPatient(params: NewPatientParams): Patient {
    const now = params.nowIso ?? new Date().toISOString();
    return {
      id: generateId('pat'),
      mrn: formatMrn(params.mrnSeq),
      fullName: sanitizeText(params.fullName, 100),
      age: Math.round(params.age),
      gender: params.gender,
      phone: sanitizeText(params.phone, 24),
      cnicOrId: sanitizeText(params.cnicOrId ?? '', 30),
      email: sanitizeText(params.email ?? '', 120),
      address: sanitizeText(params.address ?? '', 200),
      bloodGroup: params.bloodGroup,
      allergies: sanitizeText(params.allergies ?? 'None known', 160) || 'None known',
      emergencyContact: sanitizeText(params.emergencyContact ?? '', 80),
      createdAt: now,
      updatedAt: now,
    };
  }

  static createQueueEntry(params: NewQueueParams): QueueEntry {
    const now = params.nowIso ?? new Date().toISOString();
    return {
      id: generateId('q'),
      tokenNumber: formatTokenNumber(params.department, params.tokenSeq),
      patientId: params.patient.id,
      patientName: params.patient.fullName,
      mrn: params.patient.mrn,
      doctorId: params.doctorId,
      doctorName: params.doctorName,
      department: params.department,
      priority: params.priority,
      status: 'waiting',
      complaint: sanitizeText(params.complaint, 200) || 'OPD Consultation',
      room: params.room,
      checkedInAt: now,
      appointmentId: params.appointmentId,
    };
  }

  static createInvoice(params: NewInvoiceParams): Invoice {
    const now = params.nowIso ?? new Date().toISOString();
    const discountPercent = Math.max(0, Math.min(50, params.discountPercent ?? 0));
    const taxPercent = Math.max(0, Math.min(50, params.taxPercent ?? 0));
    const totals = calculateInvoiceTotals(params.items, discountPercent, taxPercent);
    return {
      id: generateId('inv'),
      invoiceNumber: formatInvoiceNumber(params.invoiceSeq),
      patientId: params.patient.id,
      patientName: params.patient.fullName,
      mrn: params.patient.mrn,
      doctorName: params.doctorName,
      consultationId: params.consultationId,
      items: params.items,
      subtotal: totals.subtotal,
      discountPercent,
      taxPercent,
      totalAmount: totals.totalAmount,
      amountPaid: 0,
      status: 'unpaid',
      issuedAt: now,
    };
  }
}

/* -------------------------------------------------------------------------- */
/* 2. STRUCTURAL PATTERN: Adapter (VaultStorageAdapter)                       */
/* -------------------------------------------------------------------------- */

export interface OpdStoragePort {
  load(): OpdDatabase | null;
  save(db: OpdDatabase): boolean;
  clear(): void;
}

/**
 * Adapts browser Web Storage (or an in-memory fallback for tests) to the
 * storage-agnostic OpdStoragePort interface. Decouples UI/domain logic from
 * the persistence engine so Firestore or PostgreSQL can be plugged in later.
 */
export class VaultStorageAdapter implements OpdStoragePort {
  private readonly key: string;
  private readonly backingStore: {
    getItem(key: string): string | null;
    setItem(key: string, value: string): void;
    removeItem(key: string): void;
  } | null;

  constructor(
    key: string,
    backingStore?: {
      getItem(key: string): string | null;
      setItem(key: string, value: string): void;
      removeItem(key: string): void;
    } | null
  ) {
    this.key = key;
    this.backingStore =
      backingStore !== undefined
        ? backingStore
        : typeof window !== 'undefined' && window.localStorage
          ? window.localStorage
          : null;
  }

  load(): OpdDatabase | null {
    if (!this.backingStore) return null;
    try {
      const raw = this.backingStore.getItem(this.key);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as OpdDatabase;
      if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.patients) || !Array.isArray(parsed.accounts)) {
        return null;
      }
      return parsed;
    } catch {
      return null;
    }
  }

  save(db: OpdDatabase): boolean {
    if (!this.backingStore) return false;
    try {
      this.backingStore.setItem(this.key, JSON.stringify(db));
      return true;
    } catch {
      return false;
    }
  }

  clear(): void {
    try {
      this.backingStore?.removeItem(this.key);
    } catch {
      // ignore storage errors
    }
  }
}

/* -------------------------------------------------------------------------- */
/* 3. BEHAVIORAL PATTERN: Strategy (TriageStrategy)                           */
/* -------------------------------------------------------------------------- */

export interface TriageStrategy {
  readonly id: 'priority_first' | 'strict_fifo';
  readonly label: string;
  sort(entries: QueueEntry[]): QueueEntry[];
}

const STATUS_RANK: Record<QueueStatus, number> = {
  in_consultation: 0,
  waiting: 1,
  skipped: 2,
  completed: 3,
  cancelled: 4,
};

export class PriorityFirstTriageStrategy implements TriageStrategy {
  readonly id = 'priority_first' as const;
  readonly label = 'Clinical Priority (Emergency > Urgent > Routine)';

  sort(entries: QueueEntry[]): QueueEntry[] {
    return [...entries].sort((a, b) => {
      const rankDiff = STATUS_RANK[a.status] - STATUS_RANK[b.status];
      if (rankDiff !== 0) return rankDiff;
      if (a.status === 'waiting') {
        const pDiff = PRIORITY_WEIGHT[a.priority] - PRIORITY_WEIGHT[b.priority];
        if (pDiff !== 0) return pDiff;
      }
      return a.checkedInAt.localeCompare(b.checkedInAt);
    });
  }
}

export class StrictFifoTriageStrategy implements TriageStrategy {
  readonly id = 'strict_fifo' as const;
  readonly label = 'Strict Arrival Order (FIFO)';

  sort(entries: QueueEntry[]): QueueEntry[] {
    return [...entries].sort((a, b) => {
      const rankDiff = STATUS_RANK[a.status] - STATUS_RANK[b.status];
      if (rankDiff !== 0) return rankDiff;
      return a.checkedInAt.localeCompare(b.checkedInAt);
    });
  }
}

export class TriageQueueSorter {
  private strategy: TriageStrategy;

  constructor(strategy: TriageStrategy = new PriorityFirstTriageStrategy()) {
    this.strategy = strategy;
  }

  setStrategy(strategy: TriageStrategy): void {
    this.strategy = strategy;
  }

  getStrategy(): TriageStrategy {
    return this.strategy;
  }

  order(entries: QueueEntry[]): QueueEntry[] {
    return this.strategy.sort(entries);
  }
}

/* -------------------------------------------------------------------------- */
/* 4. BEHAVIORAL PATTERN: State (QueueStateMachine)                           */
/* -------------------------------------------------------------------------- */

const ALLOWED_QUEUE_TRANSITIONS: Record<QueueStatus, QueueStatus[]> = {
  waiting: ['in_consultation', 'skipped', 'cancelled'],
  in_consultation: ['completed', 'skipped', 'cancelled'],
  skipped: ['waiting', 'cancelled'],
  completed: [],
  cancelled: [],
};

export interface TransitionCheck {
  allowed: boolean;
  reason?: string;
}

/**
 * Enforces legal lifecycle transitions on OPD queue tokens and prevents
 * terminal states (completed / cancelled) from being modified illegally.
 */
export class QueueStateMachine {
  static getAllowedNextStates(current: QueueStatus): QueueStatus[] {
    return ALLOWED_QUEUE_TRANSITIONS[current] ?? [];
  }

  static canTransition(from: QueueStatus, to: QueueStatus): TransitionCheck {
    if (from === to) {
      return { allowed: true };
    }
    const allowed = ALLOWED_QUEUE_TRANSITIONS[from] ?? [];
    if (allowed.includes(to)) {
      return { allowed: true };
    }
    if (from === 'completed' || from === 'cancelled') {
      return {
        allowed: false,
        reason: `Cannot change token status after it is ${from}.`,
      };
    }
    return {
      allowed: false,
      reason: `Invalid queue transition from ${from} to ${to}.`,
    };
  }
}

/* -------------------------------------------------------------------------- */
/* 5. Security Helper: Login Lockout Policy (Given-When-Then AC-01)           */
/* -------------------------------------------------------------------------- */

export interface LockoutState {
  failedAttempts: number;
  lockedUntil: number | null;
}

export const MAX_FAILED_LOGIN_ATTEMPTS = 3;
export const LOGIN_LOCKOUT_MS = 15 * 60 * 1000;

export function recordFailedLogin(prev: LockoutState, nowMs = Date.now()): LockoutState {
  const attempts = prev.failedAttempts + 1;
  if (attempts >= MAX_FAILED_LOGIN_ATTEMPTS) {
    return {
      failedAttempts: attempts,
      lockedUntil: nowMs + LOGIN_LOCKOUT_MS,
    };
  }
  return { failedAttempts: attempts, lockedUntil: null };
}

export function isLoginLocked(state: LockoutState, nowMs = Date.now()): { locked: boolean; remainingMins: number } {
  if (!state.lockedUntil || nowMs >= state.lockedUntil) {
    return { locked: false, remainingMins: 0 };
  }
  const remainingMins = Math.max(1, Math.ceil((state.lockedUntil - nowMs) / 60000));
  return { locked: true, remainingMins };
}
