import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeVitals,
  calculateInvoiceTotals,
  estimateWaitMinutes,
  getNextWaitingEntry,
  hasAppointmentConflict,
  sortQueueEntries,
} from './clinical';
import type { Appointment, QueueEntry } from '../types/opd';

const baseQueue: QueueEntry[] = [
  {
    id: 'q1',
    tokenNumber: 'GM-001',
    patientId: 'p1',
    patientName: 'Routine First',
    mrn: 'PC-1001',
    doctorId: 'doc_1',
    doctorName: 'Dr. Hina',
    department: 'General Medicine',
    priority: 'routine',
    status: 'waiting',
    complaint: 'Cold',
    room: 'Room 101',
    checkedInAt: '2026-12-18T08:00:00.000Z',
  },
  {
    id: 'q2',
    tokenNumber: 'GM-002',
    patientId: 'p2',
    patientName: 'Emergency Patient',
    mrn: 'PC-1002',
    doctorId: 'doc_1',
    doctorName: 'Dr. Hina',
    department: 'General Medicine',
    priority: 'emergency',
    status: 'waiting',
    complaint: 'Chest tightness',
    room: 'Room 101',
    checkedInAt: '2026-12-18T08:15:00.000Z',
  },
  {
    id: 'q3',
    tokenNumber: 'GM-003',
    patientId: 'p3',
    patientName: 'Urgent Patient',
    mrn: 'PC-1003',
    doctorId: 'doc_1',
    doctorName: 'Dr. Hina',
    department: 'General Medicine',
    priority: 'urgent',
    status: 'waiting',
    complaint: 'High fever',
    room: 'Room 101',
    checkedInAt: '2026-12-18T08:10:00.000Z',
  },
  {
    id: 'q4',
    tokenNumber: 'GM-000',
    patientId: 'p4',
    patientName: 'Active Consult',
    mrn: 'PC-1000',
    doctorId: 'doc_1',
    doctorName: 'Dr. Hina',
    department: 'General Medicine',
    priority: 'routine',
    status: 'in_consultation',
    complaint: 'Follow up',
    room: 'Room 101',
    checkedInAt: '2026-12-18T07:50:00.000Z',
  },
];

test('Queue triage sorting puts in-consultation first, then emergency > urgent > routine', () => {
  const sorted = sortQueueEntries(baseQueue);
  assert.deepEqual(
    sorted.map((q) => q.id),
    ['q4', 'q2', 'q3', 'q1']
  );
  assert.equal(getNextWaitingEntry(baseQueue, 'doc_1')?.id, 'q2');
});

test('Wait time estimation accounts for active consultation and triage position', () => {
  // q4 is active (12m), q2 is first waiting (1 * 12 = 12m), q3 is second waiting (2 * 12 = 24m)
  assert.equal(estimateWaitMinutes(baseQueue[1], baseQueue, 12), 12);
  assert.equal(estimateWaitMinutes(baseQueue[2], baseQueue, 12), 24);
  assert.equal(estimateWaitMinutes(baseQueue[0], baseQueue, 12), 36);
  assert.equal(estimateWaitMinutes(baseQueue[3], baseQueue, 12), 0);
});

test('Vitals analyzer flags critical and warning thresholds accurately', () => {
  const normal = analyzeVitals({
    bpSystolic: 118,
    bpDiastolic: 76,
    heartRate: 72,
    temperatureF: 98.4,
    spo2: 99,
    weightKg: 70,
  });
  assert.equal(normal.length, 0);

  const critical = analyzeVitals({
    bpSystolic: 190,
    bpDiastolic: 122,
    heartRate: 132,
    temperatureF: 103.6,
    spo2: 88,
    weightKg: 70,
  });
  assert.equal(critical.filter((a) => a.level === 'critical').length, 4);
});

test('Invoice calculation applies discount before tax and clamps bounds', () => {
  const totals = calculateInvoiceTotals(
    [
      { description: 'Consultation', category: 'consultation', quantity: 1, unitPrice: 2000 },
      { description: 'Lab Test', category: 'lab', quantity: 2, unitPrice: 500 },
    ],
    10,
    5
  );
  assert.equal(totals.subtotal, 3000);
  assert.equal(totals.discountAmount, 300);
  assert.equal(totals.taxableAmount, 2700);
  assert.equal(totals.taxAmount, 135);
  assert.equal(totals.totalAmount, 2835);
});

test('Appointment conflict detection ignores cancelled bookings', () => {
  const appointments: Appointment[] = [
    {
      id: 'apt_1',
      patientId: 'p1',
      patientName: 'A',
      mrn: 'PC-1001',
      doctorId: 'doc_1',
      doctorName: 'Dr. Hina',
      department: 'General Medicine',
      date: '2026-12-20',
      slot: '10:00',
      reason: 'Checkup',
      status: 'scheduled',
      createdAt: '2026-12-18T08:00:00.000Z',
    },
    {
      id: 'apt_2',
      patientId: 'p2',
      patientName: 'B',
      mrn: 'PC-1002',
      doctorId: 'doc_1',
      doctorName: 'Dr. Hina',
      department: 'General Medicine',
      date: '2026-12-20',
      slot: '11:00',
      reason: 'Checkup',
      status: 'cancelled',
      createdAt: '2026-12-18T08:00:00.000Z',
    },
  ];
  assert.equal(hasAppointmentConflict(appointments, 'doc_1', '2026-12-20', '10:00'), true);
  assert.equal(hasAppointmentConflict(appointments, 'doc_1', '2026-12-20', '11:00'), false);
  assert.equal(hasAppointmentConflict(appointments, 'doc_1', '2026-12-20', '10:00', 'apt_1'), false);
});
