import type { Gender, UserRole } from '../types/opd';
import { SEED_DOCTORS } from '../data/seed';
import { isLoginLocked, type LockoutState, MAX_FAILED_LOGIN_ATTEMPTS, recordFailedLogin } from './patterns';
import { generateId, generateSessionToken, hashPassword, sanitizeText, validatePasswordStrength, verifyPassword } from './security';

const LOCAL_TEAM_AUTH_KEY = 'pulsecare_opd_team_auth_v1';
const LOCAL_LOCKOUT_KEY = 'pulsecare_opd_lockout_v1';
const LOCAL_PUBLIC_APTS_KEY = 'pulsecare_opd_public_apts_v1';

export interface AuthorizedTeamMember {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  title: string;
  department: string;
  isLeader: boolean;
  linkedDoctorId?: string;
}

export const AUTHORIZED_TEAM_MEMBERS: AuthorizedTeamMember[] = [
  {
    id: 'team_talha',
    name: 'Talha Mahmood',
    email: 'talha@pulsecare.opd',
    role: 'admin',
    title: 'Group Leader & Lead Architect',
    department: 'Administration & Security',
    isLeader: true,
  },
  {
    id: 'team_manzar',
    name: 'Manzar',
    email: 'manzar@pulsecare.opd',
    role: 'receptionist',
    title: 'Queue & Systems Engineer',
    department: 'Reception & Triage',
    isLeader: false,
  },
  {
    id: 'team_maryam',
    name: 'Maryam Iqbal',
    email: 'maryam@pulsecare.opd',
    role: 'doctor',
    title: 'EHR & Data Validation Lead',
    department: 'Medical Records & EHR',
    isLeader: false,
    linkedDoctorId: 'doc_sana',
  },
  {
    id: 'team_hooria',
    name: 'Hooria Bibi',
    email: 'hooria@pulsecare.opd',
    role: 'doctor',
    title: 'Clinical Workflow Engineer',
    department: 'General Medicine',
    isLeader: false,
    linkedDoctorId: 'doc_sana',
  },
  {
    id: 'team_shifa',
    name: 'Shifa',
    email: 'shifa@pulsecare.opd',
    role: 'pharmacist',
    title: 'Billing & Operations Developer',
    department: 'Pharmacy & Diagnostics',
    isLeader: false,
  },
  {
    id: 'team_anum',
    name: 'Anum',
    email: 'anum@pulsecare.opd',
    role: 'admin',
    title: 'UI/UX & Quality Assurance Lead',
    department: 'Quality Assurance',
    isLeader: false,
  },
];

interface StoredCredential {
  salt: string;
  hash: string;
}

interface LocalTeamAuthState {
  teamPassword?: StoredCredential;
  memberPasswords: Record<string, StoredCredential>;
}

export interface LocalPublicAppointment {
  id: string;
  referenceCode: string;
  fullName: string;
  age: number;
  gender: Gender;
  phone: string;
  allergies: string;
  doctorId: string;
  doctorName: string;
  department: string;
  room: string;
  fee: number;
  date: string;
  slot: string;
  reason: string;
  status: 'scheduled' | 'checked_in' | 'cancelled';
  createdAt: string;
}

export function isMissingApiResponse(res: Response): boolean {
  const ct = res.headers.get('content-type') ?? '';
  const isJson = ct.includes('application/json');
  return !isJson && (res.status === 404 || res.status === 405 || res.status === 200);
}

function readLocalTeamAuth(): LocalTeamAuthState {
  try {
    const raw = window.localStorage.getItem(LOCAL_TEAM_AUTH_KEY);
    if (!raw) return { memberPasswords: {} };
    const parsed = JSON.parse(raw) as Partial<LocalTeamAuthState>;
    return {
      teamPassword:
        parsed.teamPassword && typeof parsed.teamPassword.salt === 'string' && typeof parsed.teamPassword.hash === 'string'
          ? parsed.teamPassword
          : undefined,
      memberPasswords: parsed.memberPasswords && typeof parsed.memberPasswords === 'object' ? parsed.memberPasswords : {},
    };
  } catch {
    return { memberPasswords: {} };
  }
}

function writeLocalTeamAuth(state: LocalTeamAuthState): void {
  window.localStorage.setItem(LOCAL_TEAM_AUTH_KEY, JSON.stringify(state));
}

function readLockoutMap(): Record<string, LockoutState> {
  try {
    const raw = window.localStorage.getItem(LOCAL_LOCKOUT_KEY);
    return raw ? (JSON.parse(raw) as Record<string, LockoutState>) : {};
  } catch {
    return {};
  }
}

function writeLockoutMap(map: Record<string, LockoutState>): void {
  window.localStorage.setItem(LOCAL_LOCKOUT_KEY, JSON.stringify(map));
}

export function isLocalTeamConfigured(): boolean {
  return Boolean(readLocalTeamAuth().teamPassword);
}

export async function setupLocalTeamPassword(
  password: string
): Promise<{ ok: boolean; error?: string; token?: string; user?: AuthorizedTeamMember }> {
  const current = readLocalTeamAuth();
  if (current.teamPassword) {
    return { ok: false, error: 'Team password is already set on this browser. Please sign in.' };
  }
  const check = validatePasswordStrength(password);
  if (!check.valid) return { ok: false, error: check.message };
  const salt = generateId('salt');
  const hash = await hashPassword(password, salt);
  writeLocalTeamAuth({ teamPassword: { salt, hash }, memberPasswords: {} });
  return {
    ok: true,
    token: generateSessionToken(),
    user: AUTHORIZED_TEAM_MEMBERS[0],
  };
}

export async function loginLocalTeamMember(
  email: string,
  password: string
): Promise<{ ok: boolean; status: number; error?: string; token?: string; user?: AuthorizedTeamMember }> {
  const cleanEmail = email.trim().toLowerCase();
  const state = readLocalTeamAuth();
  if (!state.teamPassword) {
    return { ok: false, status: 403, error: 'Workspace lock has not been initialized on this browser yet.' };
  }

  const lockMap = readLockoutMap();
  const lockState = lockMap[cleanEmail] ?? { failedAttempts: 0, lockedUntil: null };
  const lockCheck = isLoginLocked(lockState);
  if (lockCheck.locked) {
    return {
      ok: false,
      status: 429,
      error: `Access locked after ${MAX_FAILED_LOGIN_ATTEMPTS} failed attempts. Try again in ${lockCheck.remainingMins} minute${lockCheck.remainingMins === 1 ? '' : 's'}.`,
    };
  }

  const member = AUTHORIZED_TEAM_MEMBERS.find((m) => m.email.toLowerCase() === cleanEmail);
  let valid = false;
  if (member) {
    const custom = state.memberPasswords[cleanEmail];
    const cred = custom ?? state.teamPassword;
    valid = await verifyPassword(password, cred.salt, cred.hash);
  } else {
    // Perform hash work anyway to avoid revealing valid emails
    await verifyPassword(password, state.teamPassword.salt, state.teamPassword.hash);
  }

  if (!member || !valid) {
    const nextLock = recordFailedLogin(lockState);
    lockMap[cleanEmail] = nextLock;
    writeLockoutMap(lockMap);
    const nowLocked = isLoginLocked(nextLock);
    if (nowLocked.locked) {
      return {
        ok: false,
        status: 429,
        error: `Access locked for ${nowLocked.remainingMins} minutes after ${MAX_FAILED_LOGIN_ATTEMPTS} failed attempts.`,
      };
    }
    const left = MAX_FAILED_LOGIN_ATTEMPTS - nextLock.failedAttempts;
    return {
      ok: false,
      status: 401,
      error: `Access denied. Invalid team credentials. ${left} attempt${left === 1 ? '' : 's'} remaining before lockout.`,
    };
  }

  delete lockMap[cleanEmail];
  writeLockoutMap(lockMap);
  return {
    ok: true,
    status: 200,
    token: generateSessionToken(),
    user: member,
  };
}

export function listLocalTeamMembers() {
  const state = readLocalTeamAuth();
  return AUTHORIZED_TEAM_MEMBERS.map((m) => ({
    ...m,
    hasCustomPassword: Boolean(state.memberPasswords[m.email.toLowerCase()]),
  }));
}

export async function setLocalMemberPassword(
  email: string,
  password: string,
  clearCustom = false
): Promise<{ ok: boolean; error?: string }> {
  const cleanEmail = email.trim().toLowerCase();
  if (!AUTHORIZED_TEAM_MEMBERS.some((m) => m.email.toLowerCase() === cleanEmail)) {
    return { ok: false, error: 'Member not found in authorized 6-person group.' };
  }
  const state = readLocalTeamAuth();
  if (clearCustom) {
    delete state.memberPasswords[cleanEmail];
  } else {
    const check = validatePasswordStrength(password);
    if (!check.valid) return { ok: false, error: check.message };
    const salt = generateId('salt');
    const hash = await hashPassword(password, salt);
    state.memberPasswords[cleanEmail] = { salt, hash };
  }
  writeLocalTeamAuth(state);
  return { ok: true };
}

export async function rotateLocalTeamPassword(password: string): Promise<{ ok: boolean; error?: string }> {
  const check = validatePasswordStrength(password);
  if (!check.valid) return { ok: false, error: check.message };
  const state = readLocalTeamAuth();
  const salt = generateId('salt');
  const hash = await hashPassword(password, salt);
  state.teamPassword = { salt, hash };
  writeLocalTeamAuth(state);
  return { ok: true };
}

// ---- Public Patient Booking Fallback (only when static host has no /api server) ----
export function getPublicFallbackDoctors() {
  return SEED_DOCTORS.map(({ email: _omit, ...doc }) => doc);
}

export function readLocalPublicAppointments(): LocalPublicAppointment[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_PUBLIC_APTS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? (parsed as LocalPublicAppointment[]) : [];
  } catch {
    return [];
  }
}

export function getLocalBookedSlots(doctorId: string, date: string): string[] {
  return readLocalPublicAppointments()
    .filter((r) => r.doctorId === doctorId && r.date === date && r.status !== 'cancelled')
    .map((r) => r.slot);
}

export function createLocalPublicAppointment(payload: {
  fullName: string;
  age: number;
  gender: Gender;
  phone: string;
  allergies: string;
  doctorId: string;
  date: string;
  slot: string;
  reason: string;
}): { ok: boolean; status: number; error?: string; appointment?: Omit<LocalPublicAppointment, 'id' | 'age' | 'gender' | 'phone' | 'allergies' | 'doctorId' | 'createdAt'> } {
  const doctor = SEED_DOCTORS.find((d) => d.id === payload.doctorId);
  if (!doctor || !doctor.available) {
    return { ok: false, status: 400, error: 'Please select an available physician.' };
  }
  const cleanName = sanitizeText(payload.fullName, 100);
  if (cleanName.length < 2) {
    return { ok: false, status: 400, error: 'Please enter the patient full name.' };
  }
  const records = readLocalPublicAppointments();
  if (records.some((r) => r.doctorId === payload.doctorId && r.date === payload.date && r.slot === payload.slot && r.status !== 'cancelled')) {
    return { ok: false, status: 409, error: 'That time slot is already reserved. Please pick another slot.' };
  }
  const refNum = Math.floor(1000 + Math.random() * 9000);
  const record: LocalPublicAppointment = {
    id: generateId('pub'),
    referenceCode: `APT-${refNum}`,
    fullName: cleanName,
    age: Math.round(payload.age),
    gender: payload.gender,
    phone: sanitizeText(payload.phone, 24),
    allergies: sanitizeText(payload.allergies, 160) || 'None reported',
    doctorId: doctor.id,
    doctorName: doctor.name,
    department: doctor.department,
    room: doctor.room,
    fee: doctor.fee,
    date: payload.date,
    slot: payload.slot,
    reason: sanitizeText(payload.reason, 300) || 'General OPD Consultation',
    status: 'scheduled',
    createdAt: new Date().toISOString(),
  };
  window.localStorage.setItem(LOCAL_PUBLIC_APTS_KEY, JSON.stringify([record, ...records]));
  return {
    ok: true,
    status: 201,
    appointment: {
      referenceCode: record.referenceCode,
      fullName: record.fullName,
      doctorName: record.doctorName,
      department: record.department,
      room: record.room,
      fee: record.fee,
      date: record.date,
      slot: record.slot,
      reason: record.reason,
      status: record.status,
    },
  };
}

export function updateLocalPublicAppointmentStatus(
  id: string,
  status: 'scheduled' | 'checked_in' | 'cancelled'
): void {
  const records = readLocalPublicAppointments();
  const next = records.map((r) => (r.id === id ? { ...r, status } : r));
  window.localStorage.setItem(LOCAL_PUBLIC_APTS_KEY, JSON.stringify(next));
}
