export type UserRole = 'admin' | 'doctor' | 'receptionist' | 'pharmacist' | 'patient';

export type NavSection =
  | 'dashboard'
  | 'queue'
  | 'patients'
  | 'appointments'
  | 'consultations'
  | 'billing'
  | 'pharmacy'
  | 'doctors'
  | 'security'
  | 'project';

export type TriagePriority = 'emergency' | 'urgent' | 'routine';

export type QueueStatus = 'waiting' | 'in_consultation' | 'completed' | 'skipped' | 'cancelled';

export type AppointmentStatus = 'scheduled' | 'checked_in' | 'completed' | 'cancelled';

export type InvoiceStatus = 'unpaid' | 'partial' | 'paid' | 'refunded';

export type PaymentMethod = 'cash' | 'card' | 'bank_transfer' | 'mobile_wallet';

export type PrescriptionStatus = 'pending' | 'dispensed';

export type LabOrderStatus = 'ordered' | 'in_progress' | 'completed';

export type BloodGroup = 'A+' | 'A-' | 'B+' | 'B-' | 'AB+' | 'AB-' | 'O+' | 'O-' | 'Unknown';

export type Gender = 'Male' | 'Female' | 'Other';

export interface StaffAccount {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  title: string;
  department: string;
  avatarUrl?: string;
  linkedDoctorId?: string;
  linkedPatientId?: string;
  salt: string;
  passwordHash: string;
  createdAt: string;
  lastLoginAt?: string;
}

export interface Doctor {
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
  email: string;
}

export interface Patient {
  id: string;
  mrn: string;
  fullName: string;
  age: number;
  gender: Gender;
  phone: string;
  cnicOrId: string;
  email: string;
  address: string;
  bloodGroup: BloodGroup;
  allergies: string;
  emergencyContact: string;
  createdAt: string;
  updatedAt: string;
}

export interface Vitals {
  bpSystolic: number;
  bpDiastolic: number;
  heartRate: number;
  temperatureF: number;
  spo2: number;
  weightKg: number;
}

export interface QueueEntry {
  id: string;
  tokenNumber: string;
  patientId: string;
  patientName: string;
  mrn: string;
  doctorId: string;
  doctorName: string;
  department: string;
  priority: TriagePriority;
  status: QueueStatus;
  complaint: string;
  room: string;
  checkedInAt: string;
  calledAt?: string;
  completedAt?: string;
  appointmentId?: string;
}

export interface Appointment {
  id: string;
  patientId: string;
  patientName: string;
  mrn: string;
  doctorId: string;
  doctorName: string;
  department: string;
  date: string; // YYYY-MM-DD
  slot: string; // e.g., "09:30"
  reason: string;
  status: AppointmentStatus;
  createdAt: string;
}

export interface MedicationItem {
  id: string;
  name: string;
  dosage: string;
  frequency: string;
  duration: string;
  instructions: string;
  quantity: number;
  unitPrice: number;
}

export interface Consultation {
  id: string;
  queueEntryId?: string;
  patientId: string;
  patientName: string;
  mrn: string;
  doctorId: string;
  doctorName: string;
  department: string;
  vitals: Vitals;
  chiefComplaint: string;
  diagnosis: string;
  clinicalNotes: string;
  followUpDate: string;
  medications: MedicationItem[];
  labTestsRequested: string[];
  prescriptionStatus: PrescriptionStatus;
  dispensedAt?: string;
  dispensedBy?: string;
  createdAt: string;
}

export interface InvoiceLineItem {
  description: string;
  category: 'consultation' | 'pharmacy' | 'lab' | 'procedure';
  quantity: number;
  unitPrice: number;
}

export interface Invoice {
  id: string;
  invoiceNumber: string;
  patientId: string;
  patientName: string;
  mrn: string;
  doctorName: string;
  consultationId?: string;
  items: InvoiceLineItem[];
  subtotal: number;
  discountPercent: number;
  taxPercent: number;
  totalAmount: number;
  amountPaid: number;
  status: InvoiceStatus;
  paymentMethod?: PaymentMethod;
  issuedAt: string;
  paidAt?: string;
}

export interface PharmacyStockItem {
  id: string;
  name: string;
  category: string;
  strength: string;
  stockQty: number;
  reorderLevel: number;
  unitPrice: number;
  expiryDate: string;
}

export interface LabOrder {
  id: string;
  patientId: string;
  patientName: string;
  mrn: string;
  doctorName: string;
  consultationId?: string;
  testName: string;
  category: string;
  status: LabOrderStatus;
  result?: string;
  referenceRange: string;
  orderedAt: string;
  completedAt?: string;
  price: number;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actorId: string;
  actorName: string;
  actorRole: UserRole;
  action: string;
  resource: string;
  resourceId: string;
  summary: string;
  severity: 'info' | 'warning' | 'security';
  prevHash: string;
  hash: string;
}

export interface TeamMember {
  name: string;
  role: string;
  isLeader?: boolean;
  responsibilities: string;
  moduleFocus: string;
}

export interface ActiveSession {
  userId: string;
  name: string;
  email: string;
  role: UserRole;
  title: string;
  department: string;
  linkedDoctorId?: string;
  linkedPatientId?: string;
  sessionToken: string;
  startedAt: number;
  lastActivityAt: number;
}

export interface OpdDatabase {
  version: number;
  accounts: StaffAccount[];
  doctors: Doctor[];
  patients: Patient[];
  queue: QueueEntry[];
  appointments: Appointment[];
  consultations: Consultation[];
  invoices: Invoice[];
  pharmacyStock: PharmacyStockItem[];
  labOrders: LabOrder[];
  auditLogs: AuditLogEntry[];
  counters: {
    mrn: number;
    token: number;
    invoice: number;
  };
}
