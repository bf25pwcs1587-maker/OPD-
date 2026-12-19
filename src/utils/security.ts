import type { AuditLogEntry, NavSection, UserRole } from '../types/opd';

/**
 * Role-based access control permission map.
 * Enforces least privilege across all clinical and administrative modules.
 */
export const ROLE_PERMISSIONS: Record<UserRole, NavSection[]> = {
  admin: [
    'dashboard',
    'queue',
    'patients',
    'appointments',
    'consultations',
    'billing',
    'pharmacy',
    'doctors',
    'security',
    'project',
  ],
  doctor: [
    'dashboard',
    'queue',
    'patients',
    'appointments',
    'consultations',
    'pharmacy',
    'doctors',
    'project',
  ],
  receptionist: [
    'dashboard',
    'queue',
    'patients',
    'appointments',
    'billing',
    'doctors',
    'project',
  ],
  pharmacist: [
    'dashboard',
    'pharmacy',
    'patients',
    'billing',
    'doctors',
    'project',
  ],
  patient: [
    'dashboard',
    'appointments',
    'queue',
    'billing',
    'doctors',
    'project',
  ],
};

export const ROLE_LABELS: Record<UserRole, string> = {
  admin: 'Clinic Admin',
  doctor: 'Physician',
  receptionist: 'Front Desk',
  pharmacist: 'Pharmacist / Lab',
  patient: 'Patient Portal',
};

export function canAccessSection(role: UserRole, section: NavSection): boolean {
  return ROLE_PERMISSIONS[role]?.includes(section) ?? false;
}

export function canPerformAction(
  role: UserRole,
  action:
    | 'register_patient'
    | 'edit_patient'
    | 'manage_queue'
    | 'create_consultation'
    | 'dispense_rx'
    | 'update_lab'
    | 'collect_payment'
    | 'manage_appointments'
    | 'toggle_doctor_status'
    | 'view_audit'
    | 'manage_backup'
    | 'reset_data'
): boolean {
  switch (action) {
    case 'register_patient':
    case 'edit_patient':
    case 'manage_queue':
      return role === 'admin' || role === 'receptionist' || role === 'doctor';
    case 'create_consultation':
      return role === 'admin' || role === 'doctor';
    case 'dispense_rx':
    case 'update_lab':
      return role === 'admin' || role === 'pharmacist' || role === 'doctor';
    case 'collect_payment':
      return role === 'admin' || role === 'receptionist';
    case 'manage_appointments':
      return role === 'admin' || role === 'receptionist' || role === 'doctor' || role === 'patient';
    case 'toggle_doctor_status':
      return role === 'admin' || role === 'doctor';
    case 'view_audit':
    case 'manage_backup':
    case 'reset_data':
      return role === 'admin';
    default:
      return false;
  }
}

/**
 * Generates a unique random ID using crypto.getRandomValues where available.
 */
export function generateId(prefix: string): string {
  const randomBytes = new Uint8Array(6);
  if (typeof globalThis.crypto !== 'undefined' && globalThis.crypto.getRandomValues) {
    globalThis.crypto.getRandomValues(randomBytes);
  } else {
    for (let i = 0; i < randomBytes.length; i++) {
      randomBytes[i] = Math.floor(Math.random() * 256);
    }
  }
  const hex = Array.from(randomBytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  return `${prefix}_${Date.now().toString(36)}_${hex}`;
}

export function generateSessionToken(): string {
  const bytes = new Uint8Array(24);
  if (typeof globalThis.crypto !== 'undefined' && globalThis.crypto.getRandomValues) {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function formatMrn(seq: number): string {
  return `PC-${String(seq).padStart(4, '0')}`;
}

export function formatTokenNumber(department: string, seq: number): string {
  const cleanDept = department.replace(/[^a-zA-Z]/g, '').slice(0, 2).toUpperCase() || 'OP';
  return `${cleanDept}-${String(seq).padStart(3, '0')}`;
}

export function formatInvoiceNumber(seq: number): string {
  const year = new Date().getFullYear();
  return `INV-${year}-${String(seq).padStart(4, '0')}`;
}

/**
 * Normalizes and trims text input to prevent leading/trailing whitespace abuse
 * and enforce length bounds (no raw HTML injection — React escapes output).
 */
export function sanitizeText(value: string, maxLength = 300): string {
  if (typeof value !== 'string') return '';
  return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, maxLength);
}

export function isValidEmail(email: string): boolean {
  const trimmed = email.trim();
  if (trimmed.length < 5 || trimmed.length > 120) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmed);
}

export function isValidPhone(phone: string): boolean {
  const digits = phone.replace(/[\s\-+()]/g, '');
  return /^\d{7,15}$/.test(digits);
}

export function validatePasswordStrength(password: string): { valid: boolean; message?: string } {
  if (password.length < 8) {
    return { valid: false, message: 'Password must be at least 8 characters long.' };
  }
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    return { valid: false, message: 'Password must include both letters and numbers.' };
  }
  return { valid: true };
}

export interface PatientInputValidation {
  valid: boolean;
  errors: Record<string, string>;
}

export function validatePatientInput(input: {
  fullName: string;
  age: number | string;
  phone: string;
  email?: string;
  cnicOrId?: string;
}): PatientInputValidation {
  const errors: Record<string, string> = {};
  const name = sanitizeText(input.fullName, 100);
  if (name.length < 2) {
    errors.fullName = 'Please enter the patient full name (at least 2 characters).';
  }
  const ageNum = typeof input.age === 'string' ? Number(input.age) : input.age;
  if (!Number.isFinite(ageNum) || ageNum < 0 || ageNum > 130) {
    errors.age = 'Age must be a valid number between 0 and 130.';
  }
  if (!isValidPhone(input.phone)) {
    errors.phone = 'Enter a valid contact number (7 to 15 digits).';
  }
  if (input.email && input.email.trim().length > 0 && !isValidEmail(input.email)) {
    errors.email = 'Enter a valid email address or leave blank.';
  }
  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

/**
 * Pure deterministic SHA-256 hex digest using Web Crypto API (with graceful fallback
 * for environments lacking SubtleCrypto).
 */
export async function sha256Hex(message: string): Promise<string> {
  if (typeof globalThis.crypto !== 'undefined' && globalThis.crypto.subtle) {
    const encoded = new TextEncoder().encode(message);
    const buffer = await globalThis.crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(buffer))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Fallback deterministic FNV-1a style 64-hex pad strictly for restricted non-secure contexts
  let h1 = 0xdeadbeef ^ message.length;
  let h2 = 0x41c6ce57 ^ message.length;
  for (let i = 0; i < message.length; i++) {
    const ch = message.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  const p1 = (h1 >>> 0).toString(16).padStart(8, '0');
  const p2 = (h2 >>> 0).toString(16).padStart(8, '0');
  return `${p1}${p2}${p1}${p2}${p1}${p2}${p1}${p2}`;
}

/**
 * Salted PBKDF2-SHA256 password hashing (100,000 iterations) for local vault accounts.
 */
export async function hashPassword(password: string, salt: string): Promise<string> {
  if (typeof globalThis.crypto !== 'undefined' && globalThis.crypto.subtle) {
    const enc = new TextEncoder();
    const keyMaterial = await globalThis.crypto.subtle.importKey(
      'raw',
      enc.encode(password),
      'PBKDF2',
      false,
      ['deriveBits']
    );
    const bits = await globalThis.crypto.subtle.deriveBits(
      {
        name: 'PBKDF2',
        salt: enc.encode(salt),
        iterations: 100000,
        hash: 'SHA-256',
      },
      keyMaterial,
      256
    );
    return Array.from(new Uint8Array(bits))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  return sha256Hex(`${salt}:${password}`);
}

export async function verifyPassword(password: string, salt: string, expectedHash: string): Promise<boolean> {
  const computed = await hashPassword(password, salt);
  if (computed.length !== expectedHash.length) return false;
  // Constant-time string compare
  let diff = 0;
  for (let i = 0; i < computed.length; i++) {
    diff |= computed.charCodeAt(i) ^ expectedHash.charCodeAt(i);
  }
  return diff === 0;
}

/**
 * Canonical payload string for SHA-256 audit log hash-chaining.
 */
export function buildAuditHashInput(entry: Omit<AuditLogEntry, 'hash'>): string {
  return [
    entry.id,
    entry.timestamp,
    entry.actorId,
    entry.actorRole,
    entry.action,
    entry.resource,
    entry.resourceId,
    entry.summary,
    entry.severity,
    entry.prevHash,
  ].join('|');
}

export async function computeAuditEntryHash(entry: Omit<AuditLogEntry, 'hash'>): Promise<string> {
  return sha256Hex(buildAuditHashInput(entry));
}

export interface AuditVerificationResult {
  valid: boolean;
  checkedCount: number;
  brokenAtId?: string;
  reason?: string;
}

/**
 * Verifies cryptographic continuity across the entire append-only audit log
 * (logs are stored newest-first in state, so we verify from oldest to newest).
 */
export async function verifyAuditChain(logs: AuditLogEntry[]): Promise<AuditVerificationResult> {
  if (logs.length === 0) {
    return { valid: true, checkedCount: 0 };
  }
  const chronological = [...logs].sort((a, b) => a.timestamp.localeCompare(b.timestamp));
  let expectedPrev = 'GENESIS';

  for (let i = 0; i < chronological.length; i++) {
    const entry = chronological[i];
    if (i > 0 && entry.prevHash !== expectedPrev) {
      return {
        valid: false,
        checkedCount: i + 1,
        brokenAtId: entry.id,
        reason: `Broken chain link: previous hash does not match entry ${chronological[i - 1].id}.`,
      };
    }
    if (i === 0 && entry.prevHash !== 'GENESIS') {
      return {
        valid: false,
        checkedCount: 1,
        brokenAtId: entry.id,
        reason: 'Genesis entry previous hash mismatch.',
      };
    }
    const { hash, ...rest } = entry;
    const expectedHash = await computeAuditEntryHash(rest);
    if (hash !== expectedHash) {
      return {
        valid: false,
        checkedCount: i + 1,
        brokenAtId: entry.id,
        reason: `Content hash mismatch detected at entry ${entry.id}.`,
      };
    }
    expectedPrev = hash;
  }

  return { valid: true, checkedCount: chronological.length };
}

/**
 * Neutralizes spreadsheet formula injection when exporting CSV data.
 */
export function escapeCsvCell(value: string | number): string {
  const str = String(value ?? '');
  const formulaSafe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${formulaSafe.replace(/"/g, '""')}"`;
}

/**
 * Masks sensitive CNIC / National ID numbers for safe display in lists.
 */
export function maskSensitiveId(id: string): string {
  const clean = id.trim();
  if (clean.length <= 5) return clean || '—';
  const visible = clean.slice(-4);
  return `••••-•••-${visible}`;
}
