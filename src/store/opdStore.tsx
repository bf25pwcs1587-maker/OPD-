import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type {
  ActiveSession,
  Appointment,
  AuditLogEntry,
  BloodGroup,
  Consultation,
  Gender,
  Invoice,
  InvoiceLineItem,
  LabOrder,
  LabOrderStatus,
  MedicationItem,
  NavSection,
  OpdDatabase,
  Patient,
  PaymentMethod,
  QueueEntry,
  QueueStatus,
  TriagePriority,
  UserRole,
  Vitals,
} from '../types/opd';
import { buildSeedDatabase } from '../data/seed';
import { hasAppointmentConflict, LAB_TEST_CATALOG } from '../utils/clinical';
import {
  OpdRecordFactory,
  QueueStateMachine,
  VaultStorageAdapter,
} from '../utils/patterns';
import {
  canAccessSection,
  canPerformAction,
  computeAuditEntryHash,
  generateId,
  isValidEmail,
  sanitizeText,
  validatePasswordStrength,
  validatePatientInput,
} from '../utils/security';
import {
  isLocalTeamConfigured,
  isMissingApiResponse,
  loginLocalTeamMember,
  setupLocalTeamPassword,
} from '../utils/teamAuthFallback';

const STORAGE_KEY = 'pulsecare_opd_db_v1';
const THEME_KEY = 'pulsecare_opd_theme';
const SESSION_TIMEOUT_MS = 15 * 60 * 1000; // 15-minute idle lock
const vaultAdapter = new VaultStorageAdapter(STORAGE_KEY);

interface ActionResult<T = void> {
  ok: boolean;
  error?: string;
  data?: T;
}

interface RegisterPatientPayload {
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
  checkInDoctorId?: string;
  checkInPriority?: TriagePriority;
  checkInComplaint?: string;
}

interface CreateConsultationPayload {
  patientId: string;
  doctorId: string;
  queueEntryId?: string;
  vitals: Vitals;
  chiefComplaint: string;
  diagnosis: string;
  clinicalNotes: string;
  followUpDate: string;
  medications: MedicationItem[];
  labTestsRequested: string[];
  discountPercent?: number;
}

interface BookAppointmentPayload {
  patientId: string;
  doctorId: string;
  date: string;
  slot: string;
  reason: string;
}

interface ToastMessage {
  id: string;
  text: string;
  tone: 'success' | 'error' | 'info';
}

interface OpdContextValue {
  ready: boolean;
  db: OpdDatabase | null;
  session: ActiveSession | null;
  activeSection: NavSection;
  selectedConsultQueueId: string | null;
  darkMode: boolean;
  triageMode: 'priority_first' | 'strict_fifo';
  setTriageMode: (mode: 'priority_first' | 'strict_fifo') => void;
  toast: ToastMessage | null;
  dismissToast: () => void;
  toggleDarkMode: () => void;
  navigate: (section: NavSection) => void;
  openConsultationForQueue: (queueId: string) => void;
  authConfigured: boolean | null;
  authEnvLocked: boolean;
  authMode: 'server' | 'local';
  authToken: string | null;
  isGroupLeader: boolean;
  setupTeamAccess: (password: string) => Promise<ActionResult>;
  signInWithCredentials: (email: string, password: string) => Promise<ActionResult>;
  switchWorkspaceRole: (role: UserRole) => void;
  signOut: () => void;
  registerPatient: (payload: RegisterPatientPayload) => ActionResult<Patient>;
  updatePatient: (id: string, updates: Partial<Pick<Patient, 'fullName' | 'age' | 'gender' | 'phone' | 'email' | 'address' | 'bloodGroup' | 'allergies' | 'emergencyContact'>>) => ActionResult;
  checkInToQueue: (patientId: string, doctorId: string, priority: TriagePriority, complaint: string, appointmentId?: string) => ActionResult<QueueEntry>;
  updateQueueStatus: (queueId: string, status: QueueStatus) => ActionResult;
  bookAppointment: (payload: BookAppointmentPayload) => ActionResult<Appointment>;
  updateAppointmentStatus: (id: string, status: Appointment['status']) => ActionResult;
  checkInAppointment: (appointmentId: string) => ActionResult<QueueEntry>;
  createConsultation: (payload: CreateConsultationPayload) => ActionResult<{ consultation: Consultation; invoice: Invoice }>;
  collectPayment: (invoiceId: string, method: PaymentMethod, amount?: number) => ActionResult;
  dispensePrescription: (consultationId: string) => ActionResult;
  restockPharmacyItem: (itemId: string, addQty: number) => ActionResult;
  updateLabOrder: (orderId: string, status: LabOrderStatus, result?: string) => ActionResult;
  toggleDoctorAvailability: (doctorId: string) => ActionResult;
  exportBackupJson: () => string;
  importBackupJson: (jsonText: string) => ActionResult;
  resetDemoData: () => Promise<ActionResult>;
}

const OpdContext = createContext<OpdContextValue | null>(null);

function loadStoredDb(): OpdDatabase | null {
  return vaultAdapter.load();
}

function saveStoredDb(db: OpdDatabase): void {
  vaultAdapter.save(db);
}

export function OpdProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [db, setDb] = useState<OpdDatabase | null>(null);
  // Active server-verified session token lives strictly in React memory — never localStorage/sessionStorage
  const [session, setSession] = useState<ActiveSession | null>(null);
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [authConfigured, setAuthConfigured] = useState<boolean | null>(null);
  const [authEnvLocked, setAuthEnvLocked] = useState(false);
  const [authMode, setAuthMode] = useState<'server' | 'local'>('server');
  const [isGroupLeader, setIsGroupLeader] = useState(false);
  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [selectedConsultQueueId, setSelectedConsultQueueId] = useState<string | null>(null);
  const [triageMode, setTriageMode] = useState<'priority_first' | 'strict_fifo'>('priority_first');
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(THEME_KEY) === 'dark';
    } catch {
      return false;
    }
  });

  const toastTimer = useRef<number | null>(null);
  const auditQueueRef = useRef<Promise<void>>(Promise.resolve());
  const dbRef = useRef<OpdDatabase | null>(null);
  dbRef.current = db;

  const notify = useCallback((text: string, tone: ToastMessage['tone'] = 'success') => {
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    setToast({ id: generateId('toast'), text, tone });
    toastTimer.current = window.setTimeout(() => setToast(null), 4000);
  }, []);

  const dismissToast = useCallback(() => setToast(null), []);

  // Sync dark mode class onto <html>
  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) root.classList.add('dark');
    else root.classList.remove('dark');
    try {
      window.localStorage.setItem(THEME_KEY, darkMode ? 'dark' : 'light');
    } catch {
      // ignore
    }
  }, [darkMode]);

  const toggleDarkMode = useCallback(() => setDarkMode((d) => !d), []);

  // Hydrate local clinic store & open directly as Talha Mahmood (no password required)
  useEffect(() => {
    let cancelled = false;
    async function init() {
      let loaded = loadStoredDb();
      if (!loaded) {
        loaded = await buildSeedDatabase();
        saveStoredDb(loaded);
      }
      if (cancelled) return;
      setDb(loaded);
      const now = Date.now();
      setAuthMode('local');
      setAuthConfigured(true);
      setAuthEnvLocked(false);
      setAuthToken('open-workspace');
      setIsGroupLeader(true);
      setSession({
        userId: 'team_talha',
        name: 'Talha Mahmood',
        email: 'talha@pulsecare.opd',
        role: 'admin',
        title: 'Group Leader & Lead Architect',
        department: 'Administration & Security',
        sessionToken: 'open-workspace',
        startedAt: now,
        lastActivityAt: now,
      });
      setReady(true);
    }
    init();
    return () => {
      cancelled = true;
    };
  }, []);

  // Append a SHA-256 hash-chained audit entry asynchronously (serialized via promise queue)
  const appendAudit = useCallback(
    (
      actor: { id: string; name: string; role: UserRole },
      action: string,
      resource: string,
      resourceId: string,
      summary: string,
      severity: AuditLogEntry['severity'] = 'info'
    ) => {
      auditQueueRef.current = auditQueueRef.current.then(async () => {
        const current = dbRef.current;
        if (!current) return;
        const prevHash = current.auditLogs[0]?.hash ?? 'GENESIS';
        const base: Omit<AuditLogEntry, 'hash'> = {
          id: generateId('aud'),
          timestamp: new Date().toISOString(),
          actorId: actor.id,
          actorName: actor.name,
          actorRole: actor.role,
          action,
          resource,
          resourceId,
          summary: sanitizeText(summary, 280),
          severity,
          prevHash,
        };
        const hash = await computeAuditEntryHash(base);
        const entry: AuditLogEntry = { ...base, hash };
        setDb((prev) => {
          if (!prev) return prev;
          const next: OpdDatabase = {
            ...prev,
            auditLogs: [entry, ...prev.auditLogs].slice(0, 500),
          };
          saveStoredDb(next);
          return next;
        });
      });
    },
    []
  );

  const commitDb = useCallback((updater: (prev: OpdDatabase) => OpdDatabase) => {
    setDb((prev) => {
      if (!prev) return prev;
      const next = updater(prev);
      saveStoredDb(next);
      return next;
    });
  }, []);

  const navigate = useCallback(
    (section: NavSection) => {
      if (session && !canAccessSection(session.role, section)) {
        notify('Your current role does not have permission for this module.', 'error');
        return;
      }
      setActiveSection(section);
    },
    [session, notify]
  );

  const openConsultationForQueue = useCallback(
    (queueId: string) => {
      if (session && !canAccessSection(session.role, 'consultations')) {
        notify('Only physicians and admins can open the consultation workbench.', 'error');
        return;
      }
      setSelectedConsultQueueId(queueId);
      setActiveSection('consultations');
    },
    [session, notify]
  );

  const applyVerifiedServerSession = useCallback(
    (
      token: string,
      user: {
        id: string;
        name: string;
        email: string;
        role: UserRole;
        title: string;
        department: string;
        isLeader?: boolean;
        linkedDoctorId?: string;
      },
      auditNote: string
    ) => {
      const now = Date.now();
      setAuthToken(token);
      setIsGroupLeader(Boolean(user.isLeader));
      setSession({
        userId: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        title: user.title,
        department: user.department,
        linkedDoctorId: user.linkedDoctorId,
        sessionToken: token,
        startedAt: now,
        lastActivityAt: now,
      });
      setActiveSection('dashboard');
      appendAudit(
        { id: user.id, name: user.name, role: user.role },
        'LOGIN',
        'auth',
        user.id,
        auditNote,
        'security'
      );
    },
    [appendAudit]
  );

  const setupTeamAccess = useCallback(
    async (password: string): Promise<ActionResult> => {
      const pwCheck = validatePasswordStrength(password);
      if (!pwCheck.valid) return { ok: false, error: pwCheck.message };
      if (authMode === 'local') {
        const localRes = await setupLocalTeamPassword(password);
        if (!localRes.ok || !localRes.token || !localRes.user) {
          return { ok: false, error: localRes.error ?? 'Could not initialize local team lock.' };
        }
        setAuthConfigured(true);
        applyVerifiedServerSession(
          localRes.token,
          localRes.user,
          `${localRes.user.name} locked PulseCare OPD with PBKDF2-SHA256 browser vault credentials.`
        );
        notify('Workspace locked for your 6-member team.');
        return { ok: true };
      }
      try {
        const res = await fetch('/api/auth/setup', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ password }),
        });
        if (isMissingApiResponse(res)) {
          setAuthMode('local');
          const localRes = await setupLocalTeamPassword(password);
          if (!localRes.ok || !localRes.token || !localRes.user) {
            return { ok: false, error: localRes.error ?? 'Could not initialize local team lock.' };
          }
          setAuthConfigured(true);
          applyVerifiedServerSession(
            localRes.token,
            localRes.user,
            `${localRes.user.name} locked PulseCare OPD with PBKDF2-SHA256 browser vault credentials.`
          );
          notify('Workspace locked for your 6-member team.');
          return { ok: true };
        }
        const data = (await res.json().catch(() => ({}))) as {
          error?: string;
          token?: string;
          user?: {
            id: string;
            name: string;
            email: string;
            role: UserRole;
            title: string;
            department: string;
            isLeader?: boolean;
            linkedDoctorId?: string;
          };
        };
        if (!res.ok || !data.token || !data.user) {
          return { ok: false, error: data.error ?? 'Could not initialize team lock.' };
        }
        setAuthConfigured(true);
        applyVerifiedServerSession(
          data.token,
          data.user,
          `${data.user.name} locked PulseCare OPD with a server-side scrypt team password.`
        );
        notify('Workspace locked for your 6-member team.');
        return { ok: true };
      } catch {
        setAuthMode('local');
        const localRes = await setupLocalTeamPassword(password);
        if (!localRes.ok || !localRes.token || !localRes.user) {
          return { ok: false, error: localRes.error ?? 'Could not reach the authentication server.' };
        }
        setAuthConfigured(true);
        applyVerifiedServerSession(
          localRes.token,
          localRes.user,
          `${localRes.user.name} locked PulseCare OPD with PBKDF2-SHA256 browser vault credentials.`
        );
        notify('Workspace locked for your 6-member team.');
        return { ok: true };
      }
    },
    [applyVerifiedServerSession, authMode, notify]
  );

  const signInWithCredentials = useCallback(
    async (email: string, password: string): Promise<ActionResult> => {
      const cleanEmail = email.trim().toLowerCase();
      if (!isValidEmail(cleanEmail) || password.length === 0) {
        return { ok: false, error: 'Please enter a valid team email address and password.' };
      }
      if (authMode === 'local') {
        const localRes = await loginLocalTeamMember(cleanEmail, password);
        if (!localRes.ok || !localRes.token || !localRes.user) {
          appendAudit(
            { id: 'anonymous', name: cleanEmail, role: 'patient' },
            localRes.status === 429 ? 'LOGIN_LOCKED' : 'LOGIN_FAILED',
            'auth',
            'local_vault',
            localRes.status === 429
              ? `Blocked sign-in attempt for ${cleanEmail} (lockout active).`
              : `Rejected unauthorized sign-in attempt for ${cleanEmail}.`,
            'warning'
          );
          return { ok: false, error: localRes.error ?? 'Access denied. Invalid team credentials.' };
        }
        applyVerifiedServerSession(
          localRes.token,
          localRes.user,
          `${localRes.user.name} authenticated via PBKDF2-SHA256 browser vault credentials.`
        );
        notify(`Welcome back, ${localRes.user.name}.`);
        return { ok: true };
      }
      try {
        const res = await fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: cleanEmail, password }),
        });
        if (isMissingApiResponse(res)) {
          // Static host without server.ts: switch to browser vault mode (never on 401/403/429!)
          setAuthMode('local');
          setAuthConfigured(isLocalTeamConfigured());
          if (!isLocalTeamConfigured()) {
            return {
              ok: false,
              error: 'No password has been set on this browser yet. Please create your private team password first.',
            };
          }
          const localRes = await loginLocalTeamMember(cleanEmail, password);
          if (!localRes.ok || !localRes.token || !localRes.user) {
            return { ok: false, error: localRes.error ?? 'Access denied. Invalid team credentials.' };
          }
          applyVerifiedServerSession(
            localRes.token,
            localRes.user,
            `${localRes.user.name} authenticated via PBKDF2-SHA256 browser vault credentials.`
          );
          notify(`Welcome back, ${localRes.user.name}.`);
          return { ok: true };
        }
        const contentType = res.headers.get('content-type') ?? '';
        const isJson = contentType.includes('application/json');
        const data = isJson
          ? ((await res.json().catch(() => ({}))) as {
              error?: string;
              token?: string;
              user?: {
                id: string;
                name: string;
                email: string;
                role: UserRole;
                title: string;
                department: string;
                isLeader?: boolean;
                linkedDoctorId?: string;
              };
            })
          : {};
        if (!res.ok || !isJson || !data.token || !data.user) {
          appendAudit(
            { id: 'anonymous', name: cleanEmail, role: 'patient' },
            res.status === 429 ? 'LOGIN_LOCKED' : 'LOGIN_FAILED',
            'auth',
            'server_gate',
            res.status === 429
              ? `Blocked sign-in attempt for ${cleanEmail} (server lockout active).`
              : `Rejected unauthorized sign-in attempt for ${cleanEmail}.`,
            'warning'
          );
          return {
            ok: false,
            error: data.error ?? `Access denied (HTTP ${res.status}). Invalid team credentials.`,
          };
        }
        applyVerifiedServerSession(
          data.token,
          data.user,
          `${data.user.name} authenticated via server-verified scrypt credentials.`
        );
        notify(`Welcome back, ${data.user.name}.`);
        return { ok: true };
      } catch {
        return { ok: false, error: 'Could not reach the authentication server.' };
      }
    },
    [appendAudit, applyVerifiedServerSession, authMode, notify]
  );

  const switchWorkspaceRole = useCallback(
    (role: UserRole) => {
      const profiles: Record<
        UserRole,
        { id: string; name: string; email: string; title: string; department: string; isLeader: boolean; linkedDoctorId?: string; linkedPatientId?: string }
      > = {
        admin: {
          id: 'team_talha',
          name: 'Talha Mahmood',
          email: 'talha@pulsecare.opd',
          title: 'Group Leader & Lead Architect',
          department: 'Administration & Security',
          isLeader: true,
        },
        doctor: {
          id: 'team_hooria',
          name: 'Hooria Bibi',
          email: 'hooria@pulsecare.opd',
          title: 'Clinical Workflow Engineer',
          department: 'General Medicine',
          isLeader: false,
          linkedDoctorId: 'doc_sana',
        },
        receptionist: {
          id: 'team_manzar',
          name: 'Manzar',
          email: 'manzar@pulsecare.opd',
          title: 'Queue & Systems Engineer',
          department: 'Reception & Triage',
          isLeader: false,
        },
        pharmacist: {
          id: 'team_shifa',
          name: 'Shifa',
          email: 'shifa@pulsecare.opd',
          title: 'Billing & Operations Developer',
          department: 'Pharmacy & Diagnostics',
          isLeader: false,
        },
        patient: {
          id: 'pat_portal',
          name: 'Usman Raza',
          email: 'patient@pulsecare.opd',
          title: 'Outpatient Portal View',
          department: 'Outpatient',
          isLeader: false,
          linkedPatientId: 'pat_1001',
        },
      };
      const p = profiles[role];
      const now = Date.now();
      setIsGroupLeader(p.isLeader);
      setSession({
        userId: p.id,
        name: p.name,
        email: p.email,
        role,
        title: p.title,
        department: p.department,
        linkedDoctorId: p.linkedDoctorId,
        linkedPatientId: p.linkedPatientId,
        sessionToken: 'open-workspace',
        startedAt: now,
        lastActivityAt: now,
      });
      setActiveSection('dashboard');
      notify(`Switched workspace to ${p.name} (${role}).`, 'info');
    },
    [notify]
  );

  const signOut = useCallback(() => {
    switchWorkspaceRole('admin');
  }, [switchWorkspaceRole]);

  const registerPatient = useCallback(
    (payload: RegisterPatientPayload): ActionResult<Patient> => {
      if (!session || !canPerformAction(session.role, 'register_patient')) {
        return { ok: false, error: 'Insufficient permissions to register patients.' };
      }
      const check = validatePatientInput(payload);
      if (!check.valid) {
        return { ok: false, error: Object.values(check.errors)[0] };
      }
      const current = dbRef.current;
      if (!current) return { ok: false, error: 'Store unavailable.' };

      const nowIso = new Date().toISOString();
      const newPatient = OpdRecordFactory.createPatient({
        mrnSeq: current.counters.mrn,
        fullName: payload.fullName,
        age: payload.age,
        gender: payload.gender,
        phone: payload.phone,
        cnicOrId: payload.cnicOrId,
        email: payload.email,
        address: payload.address,
        bloodGroup: payload.bloodGroup,
        allergies: payload.allergies,
        emergencyContact: payload.emergencyContact,
        nowIso,
      });

      let createdQueue: QueueEntry | undefined;
      let nextTokenSeq = current.counters.token;
      if (payload.checkInDoctorId) {
        const doc = current.doctors.find((d) => d.id === payload.checkInDoctorId);
        if (doc) {
          createdQueue = OpdRecordFactory.createQueueEntry({
            tokenSeq: nextTokenSeq,
            patient: newPatient,
            doctorId: doc.id,
            doctorName: doc.name,
            department: doc.department,
            room: doc.room,
            priority: payload.checkInPriority ?? 'routine',
            complaint: payload.checkInComplaint ?? 'OPD Consultation',
            nowIso,
          });
          nextTokenSeq += 1;
        }
      }

      commitDb((prev) => ({
        ...prev,
        patients: [newPatient, ...prev.patients],
        queue: createdQueue ? [createdQueue, ...prev.queue] : prev.queue,
        counters: {
          ...prev.counters,
          mrn: prev.counters.mrn + 1,
          token: nextTokenSeq,
        },
      }));

      appendAudit(
        { id: session.userId, name: session.name, role: session.role },
        'PATIENT_CREATED',
        'patients',
        newPatient.id,
        `Registered patient ${newPatient.fullName} (${newPatient.mrn})${createdQueue ? ` & issued token ${createdQueue.tokenNumber}` : ''}.`,
        'info'
      );

      notify(
        createdQueue
          ? `Registered ${newPatient.fullName} (${newPatient.mrn}) · Token ${createdQueue.tokenNumber}`
          : `Registered ${newPatient.fullName} (${newPatient.mrn})`
      );
      return { ok: true, data: newPatient };
    },
    [appendAudit, commitDb, notify, session]
  );

  const updatePatient = useCallback(
    (
      id: string,
      updates: Partial<
        Pick<
          Patient,
          'fullName' | 'age' | 'gender' | 'phone' | 'email' | 'address' | 'bloodGroup' | 'allergies' | 'emergencyContact'
        >
      >
    ): ActionResult => {
      if (!session || !canPerformAction(session.role, 'edit_patient')) {
        return { ok: false, error: 'Insufficient permissions to edit patient records.' };
      }
      commitDb((prev) => ({
        ...prev,
        patients: prev.patients.map((p) =>
          p.id === id
            ? {
                ...p,
                fullName: updates.fullName ? sanitizeText(updates.fullName, 100) : p.fullName,
                age: typeof updates.age === 'number' && Number.isFinite(updates.age) ? Math.max(0, Math.min(130, updates.age)) : p.age,
                gender: updates.gender ?? p.gender,
                phone: updates.phone ? sanitizeText(updates.phone, 24) : p.phone,
                email: updates.email !== undefined ? sanitizeText(updates.email, 120) : p.email,
                address: updates.address !== undefined ? sanitizeText(updates.address, 200) : p.address,
                bloodGroup: updates.bloodGroup ?? p.bloodGroup,
                allergies: updates.allergies !== undefined ? sanitizeText(updates.allergies, 160) : p.allergies,
                emergencyContact:
                  updates.emergencyContact !== undefined
                    ? sanitizeText(updates.emergencyContact, 80)
                    : p.emergencyContact,
                updatedAt: new Date().toISOString(),
              }
            : p
        ),
      }));
      appendAudit(
        { id: session.userId, name: session.name, role: session.role },
        'PATIENT_UPDATED',
        'patients',
        id,
        `Updated medical profile for patient record ${id}.`,
        'info'
      );
      notify('Patient record updated.');
      return { ok: true };
    },
    [appendAudit, commitDb, notify, session]
  );

  const checkInToQueue = useCallback(
    (
      patientId: string,
      doctorId: string,
      priority: TriagePriority,
      complaint: string,
      appointmentId?: string
    ): ActionResult<QueueEntry> => {
      if (!session || !canPerformAction(session.role, 'manage_queue')) {
        return { ok: false, error: 'Insufficient permissions to add patients to the queue.' };
      }
      const current = dbRef.current;
      if (!current) return { ok: false, error: 'Store unavailable.' };
      const patient = current.patients.find((p) => p.id === patientId);
      const doctor = current.doctors.find((d) => d.id === doctorId);
      if (!patient || !doctor) return { ok: false, error: 'Select a valid patient and doctor.' };

      const entry = OpdRecordFactory.createQueueEntry({
        tokenSeq: current.counters.token,
        patient,
        doctorId: doctor.id,
        doctorName: doctor.name,
        department: doctor.department,
        room: doctor.room,
        priority,
        complaint: complaint || 'General OPD Consultation',
        appointmentId,
      });

      commitDb((prev) => ({
        ...prev,
        queue: [entry, ...prev.queue],
        appointments: appointmentId
          ? prev.appointments.map((a) => (a.id === appointmentId ? { ...a, status: 'checked_in' } : a))
          : prev.appointments,
        counters: { ...prev.counters, token: prev.counters.token + 1 },
      }));

      appendAudit(
        { id: session.userId, name: session.name, role: session.role },
        'QUEUE_CHECKIN',
        'queue',
        entry.id,
        `Issued token ${entry.tokenNumber} (${priority}) for ${patient.fullName} with ${doctor.name}.`,
        priority === 'emergency' ? 'warning' : 'info'
      );
      notify(`Token ${entry.tokenNumber} issued for ${patient.fullName}.`);
      return { ok: true, data: entry };
    },
    [appendAudit, commitDb, notify, session]
  );

  const updateQueueStatus = useCallback(
    (queueId: string, status: QueueStatus): ActionResult => {
      if (!session || !canPerformAction(session.role, 'manage_queue')) {
        return { ok: false, error: 'Insufficient permissions to update queue status.' };
      }
      const current = dbRef.current;
      const target = current?.queue.find((q) => q.id === queueId);
      if (!target) return { ok: false, error: 'Queue entry not found.' };

      const transition = QueueStateMachine.canTransition(target.status, status);
      if (!transition.allowed) {
        return { ok: false, error: transition.reason ?? 'Invalid queue status transition.' };
      }

      const nowIso = new Date().toISOString();
      commitDb((prev) => ({
        ...prev,
        queue: prev.queue.map((q) => {
          if (q.id !== queueId) return q;
          return {
            ...q,
            status,
            calledAt: status === 'in_consultation' ? nowIso : q.calledAt,
            completedAt: status === 'completed' ? nowIso : q.completedAt,
          };
        }),
      }));

      appendAudit(
        { id: session.userId, name: session.name, role: session.role },
        'QUEUE_STATUS',
        'queue',
        queueId,
        `Token ${target.tokenNumber} (${target.patientName}) changed to ${status.replace('_', ' ')}.`,
        'info'
      );
      notify(`Token ${target.tokenNumber} marked ${status.replace('_', ' ')}.`);
      return { ok: true };
    },
    [appendAudit, commitDb, notify, session]
  );

  const bookAppointment = useCallback(
    (payload: BookAppointmentPayload): ActionResult<Appointment> => {
      if (!session || !canPerformAction(session.role, 'manage_appointments')) {
        return { ok: false, error: 'Insufficient permissions to book appointments.' };
      }
      const current = dbRef.current;
      if (!current) return { ok: false, error: 'Store unavailable.' };
      const patient = current.patients.find((p) => p.id === payload.patientId);
      const doctor = current.doctors.find((d) => d.id === payload.doctorId);
      if (!patient || !doctor) return { ok: false, error: 'Please select a valid patient and doctor.' };
      if (!payload.date || !payload.slot) return { ok: false, error: 'Please select both date and time slot.' };
      if (hasAppointmentConflict(current.appointments, doctor.id, payload.date, payload.slot)) {
        return { ok: false, error: `${doctor.name} is already booked at ${payload.slot} on ${payload.date}.` };
      }

      const appointment: Appointment = {
        id: generateId('apt'),
        patientId: patient.id,
        patientName: patient.fullName,
        mrn: patient.mrn,
        doctorId: doctor.id,
        doctorName: doctor.name,
        department: doctor.department,
        date: payload.date,
        slot: payload.slot,
        reason: sanitizeText(payload.reason, 200) || 'Scheduled OPD Visit',
        status: 'scheduled',
        createdAt: new Date().toISOString(),
      };

      commitDb((prev) => ({
        ...prev,
        appointments: [appointment, ...prev.appointments],
      }));
      appendAudit(
        { id: session.userId, name: session.name, role: session.role },
        'APPOINTMENT_BOOKED',
        'appointments',
        appointment.id,
        `Booked ${patient.fullName} with ${doctor.name} on ${payload.date} at ${payload.slot}.`,
        'info'
      );
      notify(`Appointment booked for ${patient.fullName} (${payload.date} · ${payload.slot}).`);
      return { ok: true, data: appointment };
    },
    [appendAudit, commitDb, notify, session]
  );

  const updateAppointmentStatus = useCallback(
    (id: string, status: Appointment['status']): ActionResult => {
      if (!session || !canPerformAction(session.role, 'manage_appointments')) {
        return { ok: false, error: 'Insufficient permissions.' };
      }
      commitDb((prev) => ({
        ...prev,
        appointments: prev.appointments.map((a) => (a.id === id ? { ...a, status } : a)),
      }));
      appendAudit(
        { id: session.userId, name: session.name, role: session.role },
        'APPOINTMENT_STATUS',
        'appointments',
        id,
        `Appointment ${id} updated to ${status}.`,
        'info'
      );
      notify(`Appointment marked ${status.replace('_', ' ')}.`);
      return { ok: true };
    },
    [appendAudit, commitDb, notify, session]
  );

  const checkInAppointment = useCallback(
    (appointmentId: string): ActionResult<QueueEntry> => {
      const current = dbRef.current;
      const apt = current?.appointments.find((a) => a.id === appointmentId);
      if (!apt) return { ok: false, error: 'Appointment not found.' };
      return checkInToQueue(apt.patientId, apt.doctorId, 'routine', apt.reason, apt.id);
    },
    [checkInToQueue]
  );

  const createConsultation = useCallback(
    (payload: CreateConsultationPayload): ActionResult<{ consultation: Consultation; invoice: Invoice }> => {
      if (!session || !canPerformAction(session.role, 'create_consultation')) {
        return { ok: false, error: 'Only doctors and admins can finalize consultations.' };
      }
      const current = dbRef.current;
      if (!current) return { ok: false, error: 'Store unavailable.' };
      const patient = current.patients.find((p) => p.id === payload.patientId);
      const doctor = current.doctors.find((d) => d.id === payload.doctorId);
      if (!patient || !doctor) return { ok: false, error: 'Select a valid patient and doctor.' };
      if (!sanitizeText(payload.diagnosis, 200)) {
        return { ok: false, error: 'Primary diagnosis is required before issuing a prescription.' };
      }

      const nowIso = new Date().toISOString();
      const validMeds = payload.medications
        .filter((m) => sanitizeText(m.name, 80).length > 0)
        .map((m) => ({
          ...m,
          id: m.id || generateId('med'),
          name: sanitizeText(m.name, 80),
          dosage: sanitizeText(m.dosage, 40) || 'As directed',
          frequency: sanitizeText(m.frequency, 50) || 'Once daily',
          duration: sanitizeText(m.duration, 40) || '5 days',
          instructions: sanitizeText(m.instructions, 120),
          quantity: Math.max(1, Math.round(Number(m.quantity) || 1)),
          unitPrice: Math.max(0, Number(m.unitPrice) || 0),
        }));

      const consultation: Consultation = {
        id: generateId('con'),
        queueEntryId: payload.queueEntryId,
        patientId: patient.id,
        patientName: patient.fullName,
        mrn: patient.mrn,
        doctorId: doctor.id,
        doctorName: doctor.name,
        department: doctor.department,
        vitals: payload.vitals,
        chiefComplaint: sanitizeText(payload.chiefComplaint, 200) || 'OPD Visit',
        diagnosis: sanitizeText(payload.diagnosis, 200),
        clinicalNotes: sanitizeText(payload.clinicalNotes, 600),
        followUpDate: payload.followUpDate,
        medications: validMeds,
        labTestsRequested: payload.labTestsRequested,
        prescriptionStatus: validMeds.length > 0 ? 'pending' : 'dispensed',
        createdAt: nowIso,
      };

      const lineItems: InvoiceLineItem[] = [
        {
          description: `${doctor.department} Consultation`,
          category: 'consultation',
          quantity: 1,
          unitPrice: doctor.fee,
        },
        ...validMeds.map((m) => ({
          description: `${m.name} ${m.dosage} (×${m.quantity})`,
          category: 'pharmacy' as const,
          quantity: m.quantity,
          unitPrice: m.unitPrice,
        })),
      ];

      const newLabOrders: LabOrder[] = [];
      for (const testName of payload.labTestsRequested) {
        const catalog = LAB_TEST_CATALOG.find((t) => t.name === testName);
        const price = catalog?.price ?? 1000;
        newLabOrders.push({
          id: generateId('lab'),
          patientId: patient.id,
          patientName: patient.fullName,
          mrn: patient.mrn,
          doctorName: doctor.name,
          consultationId: consultation.id,
          testName,
          category: catalog?.category ?? 'Diagnostics',
          status: 'ordered',
          referenceRange: catalog?.referenceRange ?? 'See lab sheet',
          orderedAt: nowIso,
          price,
        });
        lineItems.push({
          description: testName,
          category: 'lab',
          quantity: 1,
          unitPrice: price,
        });
      }

      const invoice = OpdRecordFactory.createInvoice({
        invoiceSeq: current.counters.invoice,
        patient,
        doctorName: doctor.name,
        consultationId: consultation.id,
        items: lineItems,
        discountPercent: payload.discountPercent ?? 0,
        taxPercent: 0,
        nowIso,
      });

      commitDb((prev) => ({
        ...prev,
        consultations: [consultation, ...prev.consultations],
        invoices: [invoice, ...prev.invoices],
        labOrders: [...newLabOrders, ...prev.labOrders],
        queue: payload.queueEntryId
          ? prev.queue.map((q) =>
              q.id === payload.queueEntryId
                ? { ...q, status: 'completed', completedAt: nowIso }
                : q
            )
          : prev.queue,
        counters: { ...prev.counters, invoice: prev.counters.invoice + 1 },
      }));

      appendAudit(
        { id: session.userId, name: session.name, role: session.role },
        'RX_ISSUED',
        'consultations',
        consultation.id,
        `Issued Rx (${validMeds.length} meds, ${newLabOrders.length} labs) & invoice ${invoice.invoiceNumber} for ${patient.fullName}.`,
        'info'
      );

      notify(`Consultation saved · Invoice ${invoice.invoiceNumber} generated.`);
      return { ok: true, data: { consultation, invoice } };
    },
    [appendAudit, commitDb, notify, session]
  );

  const collectPayment = useCallback(
    (invoiceId: string, method: PaymentMethod, amount?: number): ActionResult => {
      if (!session || !canPerformAction(session.role, 'collect_payment')) {
        return { ok: false, error: 'Only receptionists and admins can collect payments.' };
      }
      const current = dbRef.current;
      const inv = current?.invoices.find((i) => i.id === invoiceId);
      if (!inv) return { ok: false, error: 'Invoice not found.' };
      const payAmount = amount !== undefined ? Math.max(0, Math.round(amount)) : inv.totalAmount - inv.amountPaid;
      const newPaid = Math.min(inv.totalAmount, inv.amountPaid + payAmount);
      const newStatus: Invoice['status'] = newPaid >= inv.totalAmount ? 'paid' : newPaid > 0 ? 'partial' : 'unpaid';

      commitDb((prev) => ({
        ...prev,
        invoices: prev.invoices.map((item) =>
          item.id === invoiceId
            ? {
                ...item,
                amountPaid: newPaid,
                status: newStatus,
                paymentMethod: method,
                paidAt: newStatus === 'paid' ? new Date().toISOString() : item.paidAt,
              }
            : item
        ),
      }));

      appendAudit(
        { id: session.userId, name: session.name, role: session.role },
        'PAYMENT_COLLECTED',
        'invoices',
        invoiceId,
        `Collected PKR ${payAmount.toLocaleString()} (${method.replace('_', ' ')}) for ${inv.invoiceNumber}.`,
        'info'
      );
      notify(`Payment recorded for ${inv.invoiceNumber}.`);
      return { ok: true };
    },
    [appendAudit, commitDb, notify, session]
  );

  const dispensePrescription = useCallback(
    (consultationId: string): ActionResult => {
      if (!session || !canPerformAction(session.role, 'dispense_rx')) {
        return { ok: false, error: 'Insufficient permissions to dispense medications.' };
      }
      const current = dbRef.current;
      const con = current?.consultations.find((c) => c.id === consultationId);
      if (!con) return { ok: false, error: 'Prescription not found.' };
      if (con.prescriptionStatus === 'dispensed') return { ok: false, error: 'Already dispensed.' };

      const nowIso = new Date().toISOString();
      commitDb((prev) => {
        const updatedStock = prev.pharmacyStock.map((stock) => {
          const match = con.medications.find(
            (m) => m.name.toLowerCase() === stock.name.toLowerCase()
          );
          if (!match) return stock;
          return {
            ...stock,
            stockQty: Math.max(0, stock.stockQty - match.quantity),
          };
        });
        return {
          ...prev,
          pharmacyStock: updatedStock,
          consultations: prev.consultations.map((c) =>
            c.id === consultationId
              ? { ...c, prescriptionStatus: 'dispensed', dispensedAt: nowIso, dispensedBy: session.name }
              : c
          ),
        };
      });

      appendAudit(
        { id: session.userId, name: session.name, role: session.role },
        'RX_DISPENSED',
        'pharmacy',
        consultationId,
        `Dispensed prescription (${con.medications.length} items) for ${con.patientName} (${con.mrn}).`,
        'info'
      );
      notify(`Prescription dispensed for ${con.patientName}.`);
      return { ok: true };
    },
    [appendAudit, commitDb, notify, session]
  );

  const restockPharmacyItem = useCallback(
    (itemId: string, addQty: number): ActionResult => {
      if (!session || !canPerformAction(session.role, 'dispense_rx')) {
        return { ok: false, error: 'Insufficient permissions to update inventory.' };
      }
      const safeQty = Math.max(1, Math.min(2000, Math.round(addQty)));
      commitDb((prev) => ({
        ...prev,
        pharmacyStock: prev.pharmacyStock.map((item) =>
          item.id === itemId ? { ...item, stockQty: item.stockQty + safeQty } : item
        ),
      }));
      appendAudit(
        { id: session.userId, name: session.name, role: session.role },
        'INVENTORY_RESTOCK',
        'pharmacy',
        itemId,
        `Added +${safeQty} units to pharmacy item ${itemId}.`,
        'info'
      );
      notify(`Stock updated (+${safeQty} units).`);
      return { ok: true };
    },
    [appendAudit, commitDb, notify, session]
  );

  const updateLabOrder = useCallback(
    (orderId: string, status: LabOrderStatus, result?: string): ActionResult => {
      if (!session || !canPerformAction(session.role, 'update_lab')) {
        return { ok: false, error: 'Insufficient permissions to update lab orders.' };
      }
      commitDb((prev) => ({
        ...prev,
        labOrders: prev.labOrders.map((order) =>
          order.id === orderId
            ? {
                ...order,
                status,
                result: result !== undefined ? sanitizeText(result, 240) : order.result,
                completedAt: status === 'completed' ? new Date().toISOString() : order.completedAt,
              }
            : order
        ),
      }));
      appendAudit(
        { id: session.userId, name: session.name, role: session.role },
        'LAB_UPDATED',
        'lab',
        orderId,
        `Lab order ${orderId} set to ${status}${result ? ' with result recorded' : ''}.`,
        'info'
      );
      notify('Lab order updated.');
      return { ok: true };
    },
    [appendAudit, commitDb, notify, session]
  );

  const toggleDoctorAvailability = useCallback(
    (doctorId: string): ActionResult => {
      if (!session || !canPerformAction(session.role, 'toggle_doctor_status')) {
        return { ok: false, error: 'Insufficient permissions.' };
      }
      const doc = dbRef.current?.doctors.find((d) => d.id === doctorId);
      if (!doc) return { ok: false, error: 'Doctor not found.' };
      commitDb((prev) => ({
        ...prev,
        doctors: prev.doctors.map((d) => (d.id === doctorId ? { ...d, available: !d.available } : d)),
      }));
      appendAudit(
        { id: session.userId, name: session.name, role: session.role },
        'DOCTOR_AVAILABILITY',
        'doctors',
        doctorId,
        `${doc.name} availability switched to ${!doc.available ? 'Available' : 'Off Duty'}.`,
        'info'
      );
      notify(`${doc.name} marked ${!doc.available ? 'Available' : 'Off Duty'}.`);
      return { ok: true };
    },
    [appendAudit, commitDb, notify, session]
  );

  const exportBackupJson = useCallback((): string => {
    const current = dbRef.current;
    if (!current) return '{}';
    // Strip password hashes and salts from downloadable backups if desired? Keep structure intact for restore
    if (session) {
      appendAudit(
        { id: session.userId, name: session.name, role: session.role },
        'BACKUP_EXPORT',
        'vault',
        'snapshot',
        `Exported JSON backup (${current.patients.length} patients, ${current.consultations.length} consults).`,
        'security'
      );
    }
    return JSON.stringify(current, null, 2);
  }, [appendAudit, session]);

  const importBackupJson = useCallback(
    (jsonText: string): ActionResult => {
      if (!session || !canPerformAction(session.role, 'manage_backup')) {
        return { ok: false, error: 'Only admins can restore backups.' };
      }
      try {
        const parsed = JSON.parse(jsonText) as OpdDatabase;
        if (!parsed || !Array.isArray(parsed.patients) || !Array.isArray(parsed.doctors) || !Array.isArray(parsed.auditLogs)) {
          return { ok: false, error: 'Invalid PulseCare OPD backup file structure.' };
        }
        saveStoredDb(parsed);
        setDb(parsed);
        notify('Backup restored successfully.');
        return { ok: true };
      } catch {
        return { ok: false, error: 'Could not parse backup JSON file.' };
      }
    },
    [notify, session]
  );

  const resetDemoData = useCallback(async (): Promise<ActionResult> => {
    if (!session || !canPerformAction(session.role, 'reset_data')) {
      return { ok: false, error: 'Only admins can reset demo data.' };
    }
    const fresh = await buildSeedDatabase();
    saveStoredDb(fresh);
    setDb(fresh);
    notify('Demo clinic data restored to initial state.', 'info');
    return { ok: true };
  }, [notify, session]);

  const value = useMemo<OpdContextValue>(
    () => ({
      ready,
      db,
      session,
      activeSection,
      selectedConsultQueueId,
      darkMode,
      triageMode,
      setTriageMode,
      toast,
      dismissToast,
      toggleDarkMode,
      navigate,
      openConsultationForQueue,
      authConfigured,
      authEnvLocked,
      authMode,
      authToken,
      isGroupLeader,
      setupTeamAccess,
      signInWithCredentials,
      switchWorkspaceRole,
      signOut,
      registerPatient,
      updatePatient,
      checkInToQueue,
      updateQueueStatus,
      bookAppointment,
      updateAppointmentStatus,
      checkInAppointment,
      createConsultation,
      collectPayment,
      dispensePrescription,
      restockPharmacyItem,
      updateLabOrder,
      toggleDoctorAvailability,
      exportBackupJson,
      importBackupJson,
      resetDemoData,
    }),
    [
      ready,
      db,
      session,
      activeSection,
      selectedConsultQueueId,
      darkMode,
      triageMode,
      toast,
      dismissToast,
      toggleDarkMode,
      navigate,
      openConsultationForQueue,
      authConfigured,
      authEnvLocked,
      authMode,
      authToken,
      isGroupLeader,
      setupTeamAccess,
      signInWithCredentials,
      switchWorkspaceRole,
      signOut,
      registerPatient,
      updatePatient,
      checkInToQueue,
      updateQueueStatus,
      bookAppointment,
      updateAppointmentStatus,
      checkInAppointment,
      createConsultation,
      collectPayment,
      dispensePrescription,
      restockPharmacyItem,
      updateLabOrder,
      toggleDoctorAvailability,
      exportBackupJson,
      importBackupJson,
      resetDemoData,
    ]
  );

  return <OpdContext.Provider value={value}>{children}</OpdContext.Provider>;
}

export function useOpd(): OpdContextValue {
  const ctx = useContext(OpdContext);
  if (!ctx) throw new Error('useOpd must be used inside OpdProvider');
  return ctx;
}
