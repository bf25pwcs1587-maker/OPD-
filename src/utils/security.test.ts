import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canAccessSection,
  canPerformAction,
  computeAuditEntryHash,
  escapeCsvCell,
  formatInvoiceNumber,
  formatMrn,
  formatTokenNumber,
  hashPassword,
  isValidEmail,
  isValidPhone,
  maskSensitiveId,
  sanitizeText,
  validatePasswordStrength,
  validatePatientInput,
  verifyAuditChain,
  verifyPassword,
} from './security';
import type { AuditLogEntry } from '../types/opd';

test('RBAC restricts admin-only modules from lower-privilege roles', () => {
  assert.equal(canAccessSection('admin', 'security'), true);
  assert.equal(canAccessSection('doctor', 'security'), false);
  assert.equal(canAccessSection('receptionist', 'consultations'), false);
  assert.equal(canAccessSection('pharmacist', 'pharmacy'), true);
  assert.equal(canAccessSection('patient', 'patients'), false);
  assert.equal(canPerformAction('receptionist', 'collect_payment'), true);
  assert.equal(canPerformAction('patient', 'register_patient'), false);
  assert.equal(canPerformAction('doctor', 'create_consultation'), true);
  assert.equal(canPerformAction('pharmacist', 'create_consultation'), false);
});

test('Formatting helpers produce consistent MRN, token, and invoice IDs', () => {
  assert.equal(formatMrn(42), 'PC-0042');
  assert.equal(formatTokenNumber('Cardiology', 7), 'CA-007');
  assert.match(formatInvoiceNumber(12), /^INV-\d{4}-0012$/);
});

test('Input sanitization and patient validation catch invalid entries', () => {
  assert.equal(sanitizeText('  Alice\u0000 Smith  '), 'Alice Smith');
  assert.equal(isValidEmail('dr.sana@pulsecare.org'), true);
  assert.equal(isValidEmail('bad-email'), false);
  assert.equal(isValidPhone('+92 300 5550199'), true);
  assert.equal(isValidPhone('123'), false);

  const invalid = validatePatientInput({
    fullName: 'A',
    age: 200,
    phone: '12',
    email: 'nope',
  });
  assert.equal(invalid.valid, false);
  assert.ok(invalid.errors.fullName);
  assert.ok(invalid.errors.age);
  assert.ok(invalid.errors.phone);
  assert.ok(invalid.errors.email);

  const valid = validatePatientInput({
    fullName: 'Zainab Tariq',
    age: 34,
    phone: '03001234567',
    email: 'zainab@example.com',
  });
  assert.equal(valid.valid, true);
});

test('Password strength checker enforces minimum length and complexity', () => {
  assert.equal(validatePasswordStrength('short').valid, false);
  assert.equal(validatePasswordStrength('onlyletters').valid, false);
  assert.equal(validatePasswordStrength('PulseCare2026').valid, true);
});

test('PBKDF2 password hashing verifies matching password and rejects wrong password', async () => {
  const salt = 'test-salt-pulsecare';
  const hash = await hashPassword('ClinicPass9', salt);
  assert.equal(hash.length, 64);
  assert.equal(await verifyPassword('ClinicPass9', salt, hash), true);
  assert.equal(await verifyPassword('WrongPass9', salt, hash), false);
});

test('SHA-256 audit hash chain validates integrity and detects tampering', async () => {
  const e1Base: Omit<AuditLogEntry, 'hash'> = {
    id: 'aud_1',
    timestamp: '2026-12-18T08:00:00.000Z',
    actorId: 'usr_1',
    actorName: 'Talha Mahmood',
    actorRole: 'admin',
    action: 'LOGIN',
    resource: 'auth',
    resourceId: 'usr_1',
    summary: 'Admin signed in',
    severity: 'info',
    prevHash: 'GENESIS',
  };
  const e1: AuditLogEntry = { ...e1Base, hash: await computeAuditEntryHash(e1Base) };

  const e2Base: Omit<AuditLogEntry, 'hash'> = {
    id: 'aud_2',
    timestamp: '2026-12-18T08:05:00.000Z',
    actorId: 'usr_1',
    actorName: 'Talha Mahmood',
    actorRole: 'admin',
    action: 'PATIENT_CREATED',
    resource: 'patients',
    resourceId: 'pat_1',
    summary: 'Registered patient PC-1001',
    severity: 'info',
    prevHash: e1.hash,
  };
  const e2: AuditLogEntry = { ...e2Base, hash: await computeAuditEntryHash(e2Base) };

  const validResult = await verifyAuditChain([e2, e1]);
  assert.equal(validResult.valid, true);
  assert.equal(validResult.checkedCount, 2);

  // Tamper with summary
  const tampered: AuditLogEntry = { ...e2, summary: 'Tampered entry' };
  const tamperedResult = await verifyAuditChain([tampered, e1]);
  assert.equal(tamperedResult.valid, false);
  assert.equal(tamperedResult.brokenAtId, 'aud_2');
});

test('CSV export neutralizes formula injection and ID masking conceals prefix', () => {
  assert.equal(escapeCsvCell('=CMD("calc")'), `"'=CMD(""calc"")"`);
  assert.equal(escapeCsvCell('Normal'), '"Normal"');
  assert.equal(maskSensitiveId('17301-1234567-9'), '••••-•••-67-9');
});
