import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

const DATA_DIR = path.resolve(__dirname, '.data');
const AUTH_STORE_FILE = path.resolve(DATA_DIR, 'team-auth.json');
const PUBLIC_APTS_FILE = path.resolve(DATA_DIR, 'public-appointments.json');
const SESSION_IDLE_MS = 15 * 60 * 1000;
const SESSION_MAX_MS = 8 * 60 * 60 * 1000;
const MAX_FAILED_ATTEMPTS = 3;
const LOCKOUT_MS = 15 * 60 * 1000;
const BOOKING_RATE_LIMIT_MAX = 5;
const BOOKING_RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;

type UserRole = 'admin' | 'doctor' | 'receptionist' | 'pharmacist' | 'patient';

interface TeamMemberConfig {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  title: string;
  department: string;
  isLeader: boolean;
  linkedDoctorId?: string;
}

interface StoredHashRecord {
  salt: string;
  hash: string;
}

interface PersistedAuthState {
  version: number;
  teamPassword?: StoredHashRecord;
  memberPasswords: Record<string, StoredHashRecord>;
  claimedAt?: string;
}

interface ServerSession {
  tokenHash: string;
  user: TeamMemberConfig;
  startedAt: number;
  lastActivityAt: number;
}

interface LockoutEntry {
  failedAttempts: number;
  lockedUntil: number | null;
}

/**
 * Exact 6 authorized PulseCare OPD semester project members.
 * No public registration and no unlisted accounts are allowed.
 */
const AUTHORIZED_TEAM: TeamMemberConfig[] = [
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

const TEAM_BY_EMAIL = new Map<string, TeamMemberConfig>(
  AUTHORIZED_TEAM.map((member) => [member.email.toLowerCase(), member])
);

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

type PublicAppointmentStatus = 'scheduled' | 'checked_in' | 'cancelled';

interface PublicAppointmentRecord {
  id: string;
  referenceCode: string;
  fullName: string;
  age: number;
  gender: 'Male' | 'Female' | 'Other';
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
  status: PublicAppointmentStatus;
  createdAt: string;
}

const PUBLIC_DOCTORS: PublicDoctor[] = [
  {
    id: 'doc_sana',
    name: 'Dr. Sana Afridi',
    qualification: 'MBBS, FCPS (Medicine)',
    department: 'General Medicine',
    room: 'Room 101',
    fee: 1500,
    schedule: 'Mon – Sat · 08:30 – 15:00',
    slots: ['09:00', '09:30', '10:00', '10:30', '11:00', '11:30', '13:00', '14:00'],
    available: true,
    avatarUrl: '/src/assets/images/doctor_female_portrait_1797661847923.jpg',
    experienceYears: 9,
  },
  {
    id: 'doc_sharma',
    name: 'Dr. A. Sharma',
    qualification: 'MBBS, MD, FCPS (Cardiology)',
    department: 'Cardiology',
    room: 'Room 204',
    fee: 3000,
    schedule: 'Mon – Fri · 09:00 – 16:00',
    slots: ['09:30', '10:30', '11:30', '12:30', '14:00', '15:00'],
    available: true,
    avatarUrl: '/src/assets/images/doctor_cardio_portrait_1797661849056.jpg',
    experienceYears: 18,
  },
  {
    id: 'doc_tariq',
    name: 'Dr. Hamza Tariq',
    qualification: 'MBBS, MS (Orthopedics)',
    department: 'Orthopedics',
    room: 'Room 108',
    fee: 2200,
    schedule: 'Tue – Sat · 10:00 – 17:00',
    slots: ['10:00', '10:30', '11:30', '12:30', '14:30', '15:30', '16:00'],
    available: true,
    avatarUrl: '/src/assets/images/doctor_male_portrait_1797661848086.jpg',
    experienceYears: 11,
  },
  {
    id: 'doc_nida',
    name: 'Dr. Nida Khattak',
    qualification: 'MBBS, DCH, FCPS (Pediatrics)',
    department: 'Pediatrics',
    room: 'Room 105',
    fee: 1800,
    schedule: 'Mon – Sat · 09:00 – 14:30',
    slots: ['09:00', '09:30', '10:00', '11:00', '11:30', '12:00', '13:30'],
    available: true,
    avatarUrl: '/src/assets/images/doctor_peds_portrait_1797661847608.jpg',
    experienceYears: 8,
  },
  {
    id: 'doc_omar',
    name: 'Dr. Omar Farooq',
    qualification: 'MBBS, FCPS (ENT)',
    department: 'ENT & Allergy',
    room: 'Room 202',
    fee: 1700,
    schedule: 'Mon, Wed, Fri · 11:00 – 17:00',
    slots: ['11:00', '11:30', '12:00', '14:00', '15:00', '16:00'],
    available: false,
    experienceYears: 10,
  },
  {
    id: 'doc_zara',
    name: 'Dr. Zara Siddiqui',
    qualification: 'MBBS, FCPS (Dermatology)',
    department: 'Dermatology',
    room: 'Room 206',
    fee: 2000,
    schedule: 'Tue, Thu, Sat · 09:30 – 15:30',
    slots: ['09:30', '10:00', '11:00', '12:00', '13:30', '14:30'],
    available: true,
    experienceYears: 7,
  },
];

const PUBLIC_DOCTOR_BY_ID = new Map<string, PublicDoctor>(
  PUBLIC_DOCTORS.map((doc) => [doc.id, doc])
);

const bookingRateLimits = new Map<string, number[]>();

const sessions = new Map<string, ServerSession>();
const emailLockouts = new Map<string, LockoutEntry>();
const ipLockouts = new Map<string, LockoutEntry>();

let envPasscodeHash: StoredHashRecord | null = null;
const rawEnvPasscode = (process.env.TEAM_ACCESS_PASSCODE ?? '').trim();

function hashPasswordScrypt(password: string, existingSalt?: string): Promise<StoredHashRecord> {
  const salt = existingSalt ?? crypto.randomBytes(16).toString('hex');
  return new Promise((resolve, reject) => {
    crypto.scrypt(password, salt, 64, { N: 16384, r: 8, p: 1 }, (err, derived) => {
      if (err) return reject(err);
      resolve({ salt, hash: derived.toString('hex') });
    });
  });
}

async function verifyPasswordScrypt(password: string, record: StoredHashRecord): Promise<boolean> {
  const candidate = await hashPasswordScrypt(password, record.salt);
  const a = Buffer.from(candidate.hash, 'hex');
  const b = Buffer.from(record.hash, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

function readAuthState(): PersistedAuthState {
  try {
    if (!fs.existsSync(AUTH_STORE_FILE)) {
      return { version: 1, memberPasswords: {} };
    }
    const raw = fs.readFileSync(AUTH_STORE_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<PersistedAuthState>;
    return {
      version: 1,
      teamPassword:
        parsed.teamPassword && typeof parsed.teamPassword.salt === 'string' && typeof parsed.teamPassword.hash === 'string'
          ? parsed.teamPassword
          : undefined,
      memberPasswords: parsed.memberPasswords && typeof parsed.memberPasswords === 'object' ? parsed.memberPasswords : {},
      claimedAt: typeof parsed.claimedAt === 'string' ? parsed.claimedAt : undefined,
    };
  } catch {
    return { version: 1, memberPasswords: {} };
  }
}

function writeAuthState(state: PersistedAuthState): void {
  fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
  const tmpFile = `${AUTH_STORE_FILE}.${crypto.randomBytes(6).toString('hex')}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(state, null, 2), { encoding: 'utf8', mode: 0o600 });
  fs.renameSync(tmpFile, AUTH_STORE_FILE);
}

function readPublicAppointments(): PublicAppointmentRecord[] {
  try {
    if (!fs.existsSync(PUBLIC_APTS_FILE)) return [];
    const raw = fs.readFileSync(PUBLIC_APTS_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as PublicAppointmentRecord[]) : [];
  } catch {
    return [];
  }
}

function writePublicAppointments(records: PublicAppointmentRecord[]): void {
  fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
  const tmpFile = `${PUBLIC_APTS_FILE}.${crypto.randomBytes(6).toString('hex')}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(records, null, 2), { encoding: 'utf8', mode: 0o600 });
  fs.renameSync(tmpFile, PUBLIC_APTS_FILE);
}

function cleanText(input: unknown, maxLength: number): string {
  if (typeof input !== 'string') return '';
  return input.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, maxLength);
}

function isIsoDateString(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function getTodayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

function checkBookingRateLimit(ip: string): boolean {
  const now = Date.now();
  const prev = bookingRateLimits.get(ip) ?? [];
  const recent = prev.filter((ts) => now - ts < BOOKING_RATE_LIMIT_WINDOW_MS);
  if (recent.length >= BOOKING_RATE_LIMIT_MAX) {
    bookingRateLimits.set(ip, recent);
    return false;
  }
  recent.push(now);
  bookingRateLimits.set(ip, recent);
  return true;
}

function requireStaffBookingRole(req: Request, res: Response, next: NextFunction): void {
  const session = getAuthenticatedSession(req);
  if (!session) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }
  const role = session.user.role;
  if (role !== 'admin' && role !== 'receptionist' && role !== 'doctor') {
    res.status(403).json({ error: 'Insufficient permissions to manage appointments.' });
    return;
  }
  (req as Request & { authSession?: ServerSession }).authSession = session;
  next();
}

function validatePasswordStrength(password: string): { valid: boolean; message?: string } {
  if (typeof password !== 'string' || password.length < 8) {
    return { valid: false, message: 'Password must be at least 8 characters long.' };
  }
  if (password.length > 128) {
    return { valid: false, message: 'Password must be 128 characters or fewer.' };
  }
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    return { valid: false, message: 'Password must include both letters and numbers.' };
  }
  return { valid: true };
}

function isTeamConfigured(state: PersistedAuthState): boolean {
  return Boolean(envPasscodeHash || state.teamPassword);
}

function getLockStatus(map: Map<string, LockoutEntry>, key: string): { locked: boolean; remainingMins: number; entry: LockoutEntry } {
  const now = Date.now();
  const entry = map.get(key) ?? { failedAttempts: 0, lockedUntil: null };
  if (entry.lockedUntil && entry.lockedUntil <= now) {
    const reset: LockoutEntry = { failedAttempts: 0, lockedUntil: null };
    map.set(key, reset);
    return { locked: false, remainingMins: 0, entry: reset };
  }
  if (entry.lockedUntil && entry.lockedUntil > now) {
    const remainingMins = Math.max(1, Math.ceil((entry.lockedUntil - now) / 60000));
    return { locked: true, remainingMins, entry };
  }
  return { locked: false, remainingMins: 0, entry };
}

function recordFailure(map: Map<string, LockoutEntry>, key: string): { locked: boolean; remainingMins: number; failedAttempts: number } {
  const current = getLockStatus(map, key).entry;
  const failedAttempts = current.failedAttempts + 1;
  if (failedAttempts >= MAX_FAILED_ATTEMPTS) {
    map.set(key, { failedAttempts, lockedUntil: Date.now() + LOCKOUT_MS });
    return { locked: true, remainingMins: Math.ceil(LOCKOUT_MS / 60000), failedAttempts };
  }
  map.set(key, { failedAttempts, lockedUntil: null });
  return { locked: false, remainingMins: 0, failedAttempts };
}

function getClientIp(req: Request): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.trim().length > 0) {
    return fwd.split(',')[0].trim();
  }
  return req.socket.remoteAddress || 'unknown';
}

function createServerSession(user: TeamMemberConfig): string {
  const rawToken = crypto.randomBytes(32).toString('base64url');
  const tokenHash = sha256Hex(rawToken);
  const now = Date.now();
  sessions.set(tokenHash, {
    tokenHash,
    user,
    startedAt: now,
    lastActivityAt: now,
  });
  return rawToken;
}

function getAuthenticatedSession(req: Request): ServerSession | null {
  const authHeader = req.headers.authorization ?? '';
  if (!authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  if (!token) return null;
  const tokenHash = sha256Hex(token);
  const session = sessions.get(tokenHash);
  if (!session) return null;
  const now = Date.now();
  if (now - session.lastActivityAt > SESSION_IDLE_MS || now - session.startedAt > SESSION_MAX_MS) {
    sessions.delete(tokenHash);
    return null;
  }
  session.lastActivityAt = now;
  return session;
}

function requireAuth(req: Request, res: Response, next: NextFunction): void {
  const session = getAuthenticatedSession(req);
  if (!session) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }
  (req as Request & { authSession?: ServerSession }).authSession = session;
  next();
}

function requireLeader(req: Request, res: Response, next: NextFunction): void {
  const session = getAuthenticatedSession(req);
  if (!session) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }
  if (!session.user.isLeader) {
    res.status(403).json({ error: 'Only Group Leader Talha Mahmood can manage team access.' });
    return;
  }
  (req as Request & { authSession?: ServerSession }).authSession = session;
  next();
}

function sanitizeUserResponse(user: TeamMemberConfig) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    title: user.title,
    department: user.department,
    isLeader: user.isLeader,
    linkedDoctorId: user.linkedDoctorId,
  };
}

async function startServer(): Promise<void> {
  if (rawEnvPasscode.length > 0) {
    envPasscodeHash = await hashPasswordScrypt(rawEnvPasscode);
  }

  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // Baseline security headers
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'same-origin');
    next();
  });

  // Block direct access to private files, dotfiles, and server source
  app.use((req, res, next) => {
    const cleanPath = decodeURIComponent(req.path || '');
    if (
      cleanPath.startsWith('/.data') ||
      cleanPath.startsWith('/.env') ||
      cleanPath.startsWith('/.git') ||
      cleanPath === '/server.ts' ||
      cleanPath === '/server.js' ||
      cleanPath.includes('/.env') ||
      cleanPath.includes('..')
    ) {
      res.status(404).end('Not found');
      return;
    }
    next();
  });

  app.use('/api', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  app.use(express.json({ limit: '64kb' }));

  // Check whether team access password has already been initialized
  app.get('/api/auth/status', (_req, res) => {
    const state = readAuthState();
    res.json({
      configured: isTeamConfigured(state),
      envLocked: Boolean(envPasscodeHash),
      teamCount: AUTHORIZED_TEAM.length,
    });
  });

  // One-time Group Leader setup when TEAM_ACCESS_PASSCODE env var is unset and unclaimed
  app.post('/api/auth/setup', async (req, res) => {
    try {
      const state = readAuthState();
      if (isTeamConfigured(state)) {
        res.status(409).json({ error: 'Team access is already locked. Please sign in with your credentials.' });
        return;
      }
      const password = typeof req.body?.password === 'string' ? req.body.password : '';
      const check = validatePasswordStrength(password);
      if (!check.valid) {
        res.status(400).json({ error: check.message });
        return;
      }
      const hashed = await hashPasswordScrypt(password);
      const nextState: PersistedAuthState = {
        version: 1,
        teamPassword: hashed,
        memberPasswords: {},
        claimedAt: new Date().toISOString(),
      };
      writeAuthState(nextState);

      const leader = AUTHORIZED_TEAM[0];
      const token = createServerSession(leader);
      res.status(201).json({
        token,
        user: sanitizeUserResponse(leader),
      });
    } catch {
      res.status(500).json({ error: 'Could not complete initial team security setup.' });
    }
  });

  // Strict credential sign-in for the 6 authorized group members only
  app.post('/api/auth/login', async (req, res) => {
    try {
      const state = readAuthState();
      if (!isTeamConfigured(state)) {
        res.status(403).json({ error: 'Workspace lock has not been initialized yet.' });
        return;
      }
      const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
      const password = typeof req.body?.password === 'string' ? req.body.password : '';
      if (!email || !password) {
        res.status(400).json({ error: 'Please enter both your team email and password.' });
        return;
      }

      const clientIp = getClientIp(req);
      const ipCheck = getLockStatus(ipLockouts, clientIp);
      if (ipCheck.locked) {
        res.status(429).json({
          error: `Too many failed attempts from this device. Try again in ${ipCheck.remainingMins} minute${ipCheck.remainingMins === 1 ? '' : 's'}.`,
        });
        return;
      }

      const emailCheck = getLockStatus(emailLockouts, email);
      if (emailCheck.locked) {
        res.status(429).json({
          error: `Access locked after ${MAX_FAILED_ATTEMPTS} failed attempts. Try again in ${emailCheck.remainingMins} minute${emailCheck.remainingMins === 1 ? '' : 's'}.`,
        });
        return;
      }

      const member = TEAM_BY_EMAIL.get(email);
      let valid = false;
      if (member) {
        const customHash = state.memberPasswords[member.email.toLowerCase()];
        if (customHash) {
          valid = await verifyPasswordScrypt(password, customHash);
        } else if (envPasscodeHash) {
          valid = await verifyPasswordScrypt(password, envPasscodeHash);
        } else if (state.teamPassword) {
          valid = await verifyPasswordScrypt(password, state.teamPassword);
        }
      } else {
        // Constant-time-like dummy hash work to avoid revealing whether an email is allowlisted
        const dummy = envPasscodeHash ?? state.teamPassword;
        if (dummy) await verifyPasswordScrypt(password, dummy);
      }

      if (!member || !valid) {
        const emailFail = recordFailure(emailLockouts, email);
        const ipFail = recordFailure(ipLockouts, clientIp);
        if (emailFail.locked || ipFail.locked) {
          const mins = Math.max(emailFail.remainingMins, ipFail.remainingMins);
          res.status(429).json({
            error: `Access locked for ${mins} minutes after ${MAX_FAILED_ATTEMPTS} failed attempts.`,
          });
          return;
        }
        const left = MAX_FAILED_ATTEMPTS - Math.max(emailFail.failedAttempts, ipFail.failedAttempts);
        res.status(401).json({
          error: `Access denied. Invalid team credentials. ${left} attempt${left === 1 ? '' : 's'} remaining before lockout.`,
        });
        return;
      }

      emailLockouts.delete(email);
      ipLockouts.delete(clientIp);
      const token = createServerSession(member);
      res.json({
        token,
        user: sanitizeUserResponse(member),
      });
    } catch {
      res.status(500).json({ error: 'Authentication service error.' });
    }
  });

  app.get('/api/auth/me', requireAuth, (req, res) => {
    const authSession = (req as Request & { authSession?: ServerSession }).authSession!;
    res.json({ user: sanitizeUserResponse(authSession.user) });
  });

  app.post('/api/auth/logout', (req, res) => {
    const authHeader = req.headers.authorization ?? '';
    if (authHeader.startsWith('Bearer ')) {
      const token = authHeader.slice(7).trim();
      if (token) sessions.delete(sha256Hex(token));
    }
    res.json({ ok: true });
  });

  // Group Leader only: list the 6 authorized members and password configuration status
  app.get('/api/auth/members', requireLeader, (_req, res) => {
    const state = readAuthState();
    res.json({
      envLocked: Boolean(envPasscodeHash),
      members: AUTHORIZED_TEAM.map((member) => ({
        ...sanitizeUserResponse(member),
        hasCustomPassword: Boolean(state.memberPasswords[member.email.toLowerCase()]),
      })),
    });
  });

  // Group Leader only: assign or update an individual group member's password
  app.post('/api/auth/member-password', requireLeader, async (req, res) => {
    try {
      const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
      const password = typeof req.body?.password === 'string' ? req.body.password : '';
      const clearCustom = Boolean(req.body?.clearCustom);
      const member = TEAM_BY_EMAIL.get(email);
      if (!member) {
        res.status(404).json({ error: 'Member not found in authorized 6-person group.' });
        return;
      }
      const state = readAuthState();
      if (clearCustom) {
        delete state.memberPasswords[email];
      } else {
        const check = validatePasswordStrength(password);
        if (!check.valid) {
          res.status(400).json({ error: check.message });
          return;
        }
        state.memberPasswords[email] = await hashPasswordScrypt(password);
      }
      writeAuthState(state);
      // Revoke active sessions for that member so new credentials take effect immediately
      for (const [key, sess] of sessions.entries()) {
        if (sess.user.email.toLowerCase() === email && !sess.user.isLeader) {
          sessions.delete(key);
        }
      }
      res.json({ ok: true, hasCustomPassword: Boolean(state.memberPasswords[email]) });
    } catch {
      res.status(500).json({ error: 'Could not update member credentials.' });
    }
  });

  // Group Leader only: rotate shared team password (when not overridden by env secret)
  app.post('/api/auth/team-password', requireLeader, async (req, res) => {
    try {
      if (envPasscodeHash) {
        res.status(409).json({
          error: 'Team passcode is locked by environment secret TEAM_ACCESS_PASSCODE. Update it in Secrets instead.',
        });
        return;
      }
      const password = typeof req.body?.password === 'string' ? req.body.password : '';
      const check = validatePasswordStrength(password);
      if (!check.valid) {
        res.status(400).json({ error: check.message });
        return;
      }
      const state = readAuthState();
      state.teamPassword = await hashPasswordScrypt(password);
      writeAuthState(state);
      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: 'Could not rotate team access password.' });
    }
  });

  // ---- PUBLIC PATIENT BOOKING ROUTES (zero private patient records or staff info exposed) ----
  app.get('/api/public/doctors', (_req, res) => {
    res.json({ doctors: PUBLIC_DOCTORS });
  });

  app.get('/api/public/booked-slots', (req, res) => {
    const doctorId = cleanText(req.query.doctorId, 40);
    const date = cleanText(req.query.date, 16);
    if (!doctorId || !PUBLIC_DOCTOR_BY_ID.has(doctorId) || !isIsoDateString(date)) {
      res.status(400).json({ error: 'Invalid doctor or date.' });
      return;
    }
    const records = readPublicAppointments();
    const bookedSlots = records
      .filter((r) => r.doctorId === doctorId && r.date === date && r.status !== 'cancelled')
      .map((r) => r.slot);
    res.json({ bookedSlots });
  });

  app.post('/api/public/appointments', (req, res) => {
    try {
      const clientIp = getClientIp(req);
      if (!checkBookingRateLimit(clientIp)) {
        res.status(429).json({
          error: 'Too many booking requests from this device. Please wait a few minutes and try again.',
        });
        return;
      }

      const fullName = cleanText(req.body?.fullName, 100);
      const ageNum = Number(req.body?.age);
      const genderRaw = cleanText(req.body?.gender, 16);
      const phone = cleanText(req.body?.phone, 24);
      const allergies = cleanText(req.body?.allergies, 160);
      const doctorId = cleanText(req.body?.doctorId, 40);
      const date = cleanText(req.body?.date, 16);
      const slot = cleanText(req.body?.slot, 12);
      const reason = cleanText(req.body?.reason, 300);

      if (fullName.length < 2) {
        res.status(400).json({ error: 'Please enter the patient full name.' });
        return;
      }
      if (!Number.isFinite(ageNum) || ageNum < 0 || ageNum > 130) {
        res.status(400).json({ error: 'Please enter a valid age between 0 and 130.' });
        return;
      }
      const gender: 'Male' | 'Female' | 'Other' =
        genderRaw === 'Female' || genderRaw === 'Other' ? genderRaw : 'Male';
      const phoneDigits = phone.replace(/[\s\-+()]/g, '');
      if (!/^\d{7,15}$/.test(phoneDigits)) {
        res.status(400).json({ error: 'Please enter a valid contact phone number (7–15 digits).' });
        return;
      }

      const doctor = PUBLIC_DOCTOR_BY_ID.get(doctorId);
      if (!doctor) {
        res.status(400).json({ error: 'Please select a valid physician.' });
        return;
      }
      if (!doctor.available) {
        res.status(400).json({ error: 'This physician is currently unavailable for online booking.' });
        return;
      }
      if (!isIsoDateString(date) || date < getTodayIsoDate()) {
        res.status(400).json({ error: 'Please choose today or a future date.' });
        return;
      }
      if (!doctor.slots.includes(slot)) {
        res.status(400).json({ error: 'Selected time slot is not valid for this physician.' });
        return;
      }

      const records = readPublicAppointments();
      const conflict = records.some(
        (r) => r.doctorId === doctorId && r.date === date && r.slot === slot && r.status !== 'cancelled'
      );
      if (conflict) {
        res.status(409).json({
          error: 'That time slot was just reserved by another patient. Please pick another slot.',
        });
        return;
      }

      const refNumber = crypto.randomInt(1000, 9999);
      const record: PublicAppointmentRecord = {
        id: `pub_${Date.now().toString(36)}_${crypto.randomBytes(4).toString('hex')}`,
        referenceCode: `APT-${refNumber}`,
        fullName,
        age: Math.round(ageNum),
        gender,
        phone,
        allergies: allergies || 'None reported',
        doctorId: doctor.id,
        doctorName: doctor.name,
        department: doctor.department,
        room: doctor.room,
        fee: doctor.fee,
        date,
        slot,
        reason: reason || 'General OPD Consultation',
        status: 'scheduled',
        createdAt: new Date().toISOString(),
      };

      writePublicAppointments([record, ...records]);

      // Return ONLY caller's confirmation slip — never list other bookings
      res.status(201).json({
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
      });
    } catch {
      res.status(500).json({ error: 'Could not save appointment request. Please try again.' });
    }
  });

  // ---- AUTHENTICATED STAFF APPOINTMENT ROUTES ----
  app.get('/api/staff/appointments', requireStaffBookingRole, (_req, res) => {
    res.json({ appointments: readPublicAppointments() });
  });

  app.post('/api/staff/appointments/:id/status', requireStaffBookingRole, (req, res) => {
    const id = cleanText(req.params.id, 60);
    const nextStatus = cleanText(req.body?.status, 20) as PublicAppointmentStatus;
    if (nextStatus !== 'scheduled' && nextStatus !== 'checked_in' && nextStatus !== 'cancelled') {
      res.status(400).json({ error: 'Invalid status.' });
      return;
    }
    const records = readPublicAppointments();
    const target = records.find((r) => r.id === id);
    if (!target) {
      res.status(404).json({ error: 'Online appointment request not found.' });
      return;
    }
    const updated = records.map((r) => (r.id === id ? { ...r, status: nextStatus } : r));
    writePublicAppointments(updated);
    res.json({ ok: true, id, status: nextStatus });
  });

  // Reject any unknown /api route with clean JSON 404
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir, { dotfiles: 'ignore' }));
    app.get(/.*/, (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`PulseCare OPD server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start PulseCare OPD server:', err);
  process.exit(1);
});
