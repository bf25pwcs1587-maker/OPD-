import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isLoginLocked,
  OpdRecordFactory,
  PriorityFirstTriageStrategy,
  QueueStateMachine,
  recordFailedLogin,
  StrictFifoTriageStrategy,
  TriageQueueSorter,
  VaultStorageAdapter,
} from './patterns';
import { calculateInvoiceTotals, hasAppointmentConflict } from './clinical';
import { validatePatientInput, verifyAuditChain, computeAuditEntryHash } from './security';
import type { Appointment, AuditLogEntry, OpdDatabase } from '../types/opd';

// TC-01..TC-07: Patient Registration (Equivalence Partitioning & Boundary Value Analysis)
test('TC-01..TC-07: Patient registration EP & BVA boundaries', () => {
  // TC-01 valid EP
  assert.equal(validatePatientInput({ fullName: 'Zainab Tariq', age: 28, phone: '03005559988' }).valid, true);
  // TC-02 name below min 2 chars (BVA)
  assert.ok(validatePatientInput({ fullName: 'A', age: 28, phone: '03005559988' }).errors.fullName);
  // TC-03 age lower bound = 0 (BVA)
  assert.equal(validatePatientInput({ fullName: 'Baby Ali', age: 0, phone: '03005559988' }).valid, true);
  // TC-04 age upper bound = 130 (BVA)
  assert.equal(validatePatientInput({ fullName: 'Elder Khan', age: 130, phone: '03005559988' }).valid, true);
  // TC-05 age out of bounds -1 and 131 (BVA)
  assert.ok(validatePatientInput({ fullName: 'Bad Low', age: -1, phone: '03005559988' }).errors.age);
  assert.ok(validatePatientInput({ fullName: 'Bad High', age: 131, phone: '03005559988' }).errors.age);
  // TC-06 invalid phone EP
  assert.ok(validatePatientInput({ fullName: 'Valid Name', age: 30, phone: '12345' }).errors.phone);
  // TC-07 invalid email EP
  assert.ok(validatePatientInput({ fullName: 'Valid Name', age: 30, phone: '03005559988', email: 'bad-email' }).errors.email);
});

// Creational Pattern: OpdRecordFactory
test('OpdRecordFactory creates consistent Patient, QueueEntry, and Invoice records', () => {
  const patient = OpdRecordFactory.createPatient({
    mrnSeq: 1099,
    fullName: '  Salman Khan  ',
    age: 35,
    gender: 'Male',
    phone: '03005551122',
    bloodGroup: 'A+',
  });
  assert.equal(patient.mrn, 'PC-1099');
  assert.equal(patient.fullName, 'Salman Khan');
  assert.equal(patient.allergies, 'None known');

  const q = OpdRecordFactory.createQueueEntry({
    tokenSeq: 12,
    patient,
    doctorId: 'doc_sana',
    doctorName: 'Dr. Sana Afridi',
    department: 'General Medicine',
    room: 'Room 101',
    priority: 'urgent',
    complaint: 'Fever',
  });
  assert.equal(q.tokenNumber, 'GE-012');
  assert.equal(q.status, 'waiting');

  const inv = OpdRecordFactory.createInvoice({
    invoiceSeq: 55,
    patient,
    doctorName: 'Dr. Sana Afridi',
    items: [{ description: 'Consultation', category: 'consultation', quantity: 1, unitPrice: 1500 }],
    discountPercent: 10,
  });
  assert.match(inv.invoiceNumber, /^INV-\d{4}-0055$/);
  assert.equal(inv.totalAmount, 1350);
  assert.equal(inv.status, 'unpaid');
});

// Structural Pattern: VaultStorageAdapter
test('VaultStorageAdapter isolates storage behind OpdStoragePort and rejects malformed JSON', () => {
  const memory = new Map<string, string>();
  const mockStore = {
    getItem: (k: string) => memory.get(k) ?? null,
    setItem: (k: string, v: string) => { memory.set(k, v); },
    removeItem: (k: string) => { memory.delete(k); },
  };
  const adapter = new VaultStorageAdapter('test_key', mockStore);
  assert.equal(adapter.load(), null);

  memory.set('test_key', '{not-valid-json');
  assert.equal(adapter.load(), null);

  const db = {
    version: 1,
    accounts: [],
    doctors: [],
    patients: [],
    queue: [],
    appointments: [],
    consultations: [],
    invoices: [],
    pharmacyStock: [],
    labOrders: [],
    auditLogs: [],
    counters: { mrn: 1, token: 1, invoice: 1 },
  } as OpdDatabase;
  assert.equal(adapter.save(db), true);
  assert.equal(adapter.load()?.version, 1);
  adapter.clear();
  assert.equal(adapter.load(), null);
});

// TC-08 & TC-09: Behavioral Pattern - TriageStrategy (Decision Table)
test('TC-08 & TC-09: TriageQueueSorter swaps PriorityFirst and StrictFIFO strategies', () => {
  const base = {
    patientId: 'p',
    patientName: 'Test',
    mrn: 'PC-1',
    doctorId: 'd1',
    doctorName: 'Dr. A',
    department: 'General Medicine',
    room: '101',
    complaint: 'Checkup',
    status: 'waiting' as const,
  };
  const entries = [
    { ...base, id: 'r', tokenNumber: 'T1', priority: 'routine' as const, checkedInAt: '2026-12-18T08:00:00Z' },
    { ...base, id: 'u', tokenNumber: 'T2', priority: 'urgent' as const, checkedInAt: '2026-12-18T08:10:00Z' },
    { ...base, id: 'e', tokenNumber: 'T3', priority: 'emergency' as const, checkedInAt: '2026-12-18T08:15:00Z' },
  ];

  const sorter = new TriageQueueSorter(new PriorityFirstTriageStrategy());
  assert.deepEqual(sorter.order(entries).map((x) => x.id), ['e', 'u', 'r']);

  sorter.setStrategy(new StrictFifoTriageStrategy());
  assert.deepEqual(sorter.order(entries).map((x) => x.id), ['r', 'u', 'e']);
});

// TC-10..TC-13: Behavioral Pattern - QueueStateMachine (State Transition)
test('TC-10..TC-13: QueueStateMachine enforces legal lifecycle transitions', () => {
  assert.equal(QueueStateMachine.canTransition('waiting', 'in_consultation').allowed, true);
  assert.equal(QueueStateMachine.canTransition('in_consultation', 'completed').allowed, true);
  assert.equal(QueueStateMachine.canTransition('completed', 'waiting').allowed, false);
  assert.equal(QueueStateMachine.canTransition('cancelled', 'in_consultation').allowed, false);
  assert.equal(QueueStateMachine.canTransition('skipped', 'waiting').allowed, true);
});

// TC-14..TC-16: Billing BVA
test('TC-14..TC-16: Billing discount and tax BVA clamping', () => {
  const items = [{ description: 'Consult', category: 'consultation' as const, quantity: 1, unitPrice: 3000 }];
  assert.equal(calculateInvoiceTotals(items, 0, 0).totalAmount, 3000);
  assert.equal(calculateInvoiceTotals(items, 10, 5).totalAmount, 2835);
  assert.equal(calculateInvoiceTotals(items, -10, 0).totalAmount, 3000);
  assert.equal(calculateInvoiceTotals(items, 150, 0).totalAmount, 0);
});

// TC-17: Login Lockout AC-01 (3 consecutive wrong passwords -> 15 min lock)
test('TC-17 (AC-01): Three consecutive failed logins trigger 15-minute lockout', () => {
  const t0 = 1_700_000_000_000;
  let state = { failedAttempts: 0, lockedUntil: null as number | null };
  state = recordFailedLogin(state, t0);
  assert.equal(isLoginLocked(state, t0).locked, false);
  state = recordFailedLogin(state, t0);
  assert.equal(isLoginLocked(state, t0).locked, false);
  state = recordFailedLogin(state, t0);
  const locked = isLoginLocked(state, t0);
  assert.equal(locked.locked, true);
  assert.equal(locked.remainingMins, 15);
  assert.equal(isLoginLocked(state, t0 + 16 * 60 * 1000).locked, false);
});

// TC-18: Tamper-evident audit chain detection + Appointment conflict
test('TC-18: Tampered audit entry breaks chain verification; cancelled slot permits booking', async () => {
  const base1: Omit<AuditLogEntry, 'hash'> = {
    id: 'a1', timestamp: '2026-12-18T08:00:00Z', actorId: 'u1', actorName: 'Talha', actorRole: 'admin',
    action: 'INIT', resource: 'vault', resourceId: '1', summary: 'Init', severity: 'security', prevHash: 'GENESIS',
  };
  const e1 = { ...base1, hash: await computeAuditEntryHash(base1) };
  const base2: Omit<AuditLogEntry, 'hash'> = {
    id: 'a2', timestamp: '2026-12-18T08:01:00Z', actorId: 'u1', actorName: 'Talha', actorRole: 'admin',
    action: 'RX', resource: 'con', resourceId: '2', summary: 'Original', severity: 'info', prevHash: e1.hash,
  };
  const e2 = { ...base2, hash: await computeAuditEntryHash(base2) };
  const check = await verifyAuditChain([{ ...e2, summary: 'Modified' }, e1]);
  assert.equal(check.valid, false);
  assert.equal(check.brokenAtId, 'a2');

  const apts: Appointment[] = [{
    id: 'apt1', patientId: 'p1', patientName: 'A', mrn: 'PC-1', doctorId: 'd1', doctorName: 'Dr',
    department: 'Cardiology', date: '2026-12-20', slot: '10:00', reason: 'Test', status: 'cancelled', createdAt: '',
  }];
  assert.equal(hasAppointmentConflict(apts, 'd1', '2026-12-20', '10:00'), false);
});
