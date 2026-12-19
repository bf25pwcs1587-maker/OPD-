import { useState } from 'react';
import { BookMarked, CheckCircle2, FileText, Layers, Printer, Shield, Users } from 'lucide-react';
import { CITATIONS } from '../../data/assignments';
import { PROJECT_TEAM } from '../../data/seed';
import { Avatar } from '../Avatar';
import { AssignmentThreeTab } from '../assignments/AssignmentThreeTab';
import { AssignmentTwoTab } from '../assignments/AssignmentTwoTab';

type HubTab = 'overview' | 'a2' | 'a3' | 'citations';

const TABS: Array<{ id: HubTab; label: string }> = [
  { id: 'overview', label: 'Team & Overview' },
  { id: 'a2', label: 'Assignment #2: Design' },
  { id: 'a3', label: 'Assignment #3: Testing' },
  { id: 'citations', label: 'AI Statement & Citations' },
];

const REQUIREMENTS = [
  { id: 'FR-01', module: 'Patient EHR', desc: 'Registration with auto-MRN, input validation, blood group, allergy flags, and masked national IDs.', status: 'Implemented' },
  { id: 'FR-02', module: 'Triage Queue', desc: 'Real-time priority/FIFO strategy sorting, state lifecycle guard, wait estimator, and printable token slips.', status: 'Implemented' },
  { id: 'FR-03', module: 'Appointments', desc: 'Doctor/date/slot booking with automated double-booking conflict prevention and one-click check-in.', status: 'Implemented' },
  { id: 'FR-04', module: 'Consultations', desc: 'Vitals entry with abnormal clinical threshold alerts, dynamic e-prescription builder, and lab orders.', status: 'Implemented' },
  { id: 'FR-05', module: 'Billing Ledger', desc: 'Auto-generated itemized invoices with clamped discounts, multi-method payment collection, and receipts.', status: 'Implemented' },
  { id: 'FR-06', module: 'Pharmacy & Lab', desc: 'Dispensing queue that decrements stock, low-stock restock controls, and diagnostic result publishing.', status: 'Implemented' },
  { id: 'NFR-01', module: 'Security', desc: 'Salted PBKDF2-SHA256 authentication, 3-attempt lockout, memory-only session token, 15-min idle lock, and 5-role RBAC.', status: 'Verified' },
  { id: 'NFR-02', module: 'Integrity', desc: 'Append-only SHA-256 hash-chained audit trail with live verification and CSV formula neutralization.', status: 'Verified' },
];

const MEMBER_ACCENTS = [
  'text-teal-700 dark:text-teal-300',
  'text-blue-700 dark:text-blue-300',
  'text-rose-700 dark:text-rose-300',
  'text-violet-700 dark:text-violet-300',
  'text-emerald-700 dark:text-emerald-300',
  'text-amber-700 dark:text-amber-300',
];

export function ProjectTeamView() {
  const [activeTab, setActiveTab] = useState<HubTab>('overview');

  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-gradient-to-r from-[#0F766E] via-[#2563EB] to-[#7C3AED] text-white p-6 sm:p-8 shadow-lg shadow-indigo-900/15 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-teal-100">
            University Software Engineering Semester Project
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold mt-1 text-balance">
            PulseCare OPD — Architecture & Assignment Hub
          </h2>
          <p className="text-sm text-blue-50/95 mt-2 max-w-2xl leading-relaxed">
            Interactive engineering dossier for our 6-member team covering Assignment #2 (Architecture, GoF Patterns, Playbook & Trends) and Assignment #3 (Testing Strategy, V-Model, 18 Test Cases & Traceability).
          </p>
        </div>
        <button
          type="button"
          onClick={() => window.print()}
          className="no-print self-start sm:self-center h-10 px-4 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 backdrop-blur-xs transition-colors"
        >
          <Printer className="w-4 h-4" />
          <span>Print / Save PDF</span>
        </button>
      </div>

      {/* Segmented Hub Tabs */}
      <div className="no-print flex items-center gap-1.5 p-1.5 bg-white dark:bg-[#111A22] border border-slate-200/90 dark:border-slate-800 rounded-xl shadow-xs overflow-x-auto">
        {TABS.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-4 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-all ${
                active
                  ? 'bg-gradient-to-r from-[#0F766E] to-[#2563EB] text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {activeTab === 'overview' && (
        <>
          {/* Team Members Grid */}
          <section className="bg-white dark:bg-[#111A22] border border-slate-200/90 dark:border-slate-800 rounded-2xl p-6 shadow-xs">
            <div className="flex items-center gap-2.5 mb-5">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-violet-500 to-fuchsia-600 text-white flex items-center justify-center">
                <Users className="w-4 h-4" />
              </div>
              <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Group Members & Module Ownership
              </h3>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-6">
              {PROJECT_TEAM.map((member, idx) => (
                <article
                  key={member.name}
                  className="pb-5 border-b border-slate-100 dark:border-slate-800/80 last:border-b-0 lg:nth-[-n+3]:border-b lg:nth-[n+4]:border-b-0 lg:nth-[n+4]:pb-0"
                >
                  <div className="flex items-center gap-3">
                    <Avatar name={member.name} size="md" />
                    <div className="min-w-0">
                      <h4 className="font-display text-sm font-bold text-slate-900 dark:text-white truncate">
                        {member.name}
                      </h4>
                      <p className={`text-xs font-semibold ${MEMBER_ACCENTS[idx % MEMBER_ACCENTS.length]}`}>
                        {member.role}
                      </p>
                    </div>
                  </div>
                  <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 mt-3">
                    {member.moduleFocus}
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-1.5 leading-relaxed">
                    {member.responsibilities}
                  </p>
                </article>
              ))}
            </div>
          </section>

          {/* Colorful Architecture & ERD Diagrams */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <section className="bg-white dark:bg-[#111A22] border border-slate-200/90 dark:border-slate-800 rounded-2xl p-6 shadow-xs">
              <div className="flex items-center gap-2.5 mb-4">
                <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-teal-500 to-cyan-600 text-white flex items-center justify-center">
                  <Layers className="w-4 h-4" />
                </div>
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Layered System Architecture
                </h3>
              </div>
              <svg viewBox="0 0 460 250" className="w-full h-auto" role="img" aria-label="PulseCare OPD 4-layer architecture diagram">
                <rect x="20" y="14" width="420" height="44" rx="10" fill="#CCFBF1" stroke="#0D9488" strokeWidth="1.5" />
                <text x="230" y="34" textAnchor="middle" fontSize="12" fontWeight="700" fill="#0F766E">Presentation Layer (React 19 + Tailwind CSS)</text>
                <text x="230" y="49" textAnchor="middle" fontSize="10" fill="#134E4A">Responsive Desktop Sidebar · Mobile Bottom Tabs · Printable Slips & Rx</text>

                <line x1="230" y1="58" x2="230" y2="74" stroke="#64748B" strokeWidth="1.5" />

                <rect x="20" y="74" width="420" height="44" rx="10" fill="#DBEAFE" stroke="#2563EB" strokeWidth="1.5" />
                <text x="230" y="94" textAnchor="middle" fontSize="12" fontWeight="700" fill="#1D4ED8">Security & Access Control Layer</text>
                <text x="230" y="109" textAnchor="middle" fontSize="10" fill="#1E3A8A">5-Role RBAC Gate · PBKDF2-SHA256 · 3-Attempt Lockout · Idle Lock</text>

                <line x1="230" y1="118" x2="230" y2="134" stroke="#64748B" strokeWidth="1.5" />

                <rect x="20" y="134" width="420" height="44" rx="10" fill="#EDE9FE" stroke="#7C3AED" strokeWidth="1.5" />
                <text x="230" y="154" textAnchor="middle" fontSize="12" fontWeight="700" fill="#6D28D9">Pure Domain & GoF Patterns Layer (Unit Tested)</text>
                <text x="230" y="169" textAnchor="middle" fontSize="10" fill="#4C1D95">Factory · Strategy · State Machine · Vitals Alerts · Invoice Math</text>

                <line x1="230" y1="178" x2="230" y2="194" stroke="#64748B" strokeWidth="1.5" />

                <rect x="20" y="194" width="420" height="44" rx="10" fill="#0F172A" />
                <text x="230" y="214" textAnchor="middle" fontSize="12" fontWeight="700" fill="#FFFFFF">VaultStorageAdapter & SHA-256 Audit Chain</text>
                <text x="230" y="229" textAnchor="middle" fontSize="10" fill="#99F6E4">OpdStoragePort · Local Vault · JSON Backup / CSV Safe Export</text>
              </svg>
            </section>

            <section className="bg-white dark:bg-[#111A22] border border-slate-200/90 dark:border-slate-800 rounded-2xl p-6 shadow-xs">
              <div className="flex items-center gap-2.5 mb-4">
                <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-500 to-indigo-600 text-white flex items-center justify-center">
                  <Shield className="w-4 h-4" />
                </div>
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Core Entity Relationships (ERD)
                </h3>
              </div>
              <svg viewBox="0 0 460 250" className="w-full h-auto" role="img" aria-label="PulseCare OPD Entity Relationship Diagram">
                <line x1="125" y1="54" x2="185" y2="54" stroke="#64748B" strokeWidth="1.5" />
                <line x1="285" y1="54" x2="335" y2="54" stroke="#64748B" strokeWidth="1.5" />
                <line x1="235" y1="78" x2="235" y2="112" stroke="#0D9488" strokeWidth="2" />
                <line x1="235" y1="158" x2="105" y2="190" stroke="#10B981" strokeWidth="1.5" />
                <line x1="235" y1="158" x2="235" y2="190" stroke="#F43F5E" strokeWidth="1.5" />
                <line x1="235" y1="158" x2="365" y2="190" stroke="#7C3AED" strokeWidth="1.5" />

                <rect x="20" y="30" width="105" height="48" rx="9" fill="#DBEAFE" stroke="#2563EB" strokeWidth="1.5" />
                <text x="72" y="51" textAnchor="middle" fontSize="11" fontWeight="700" fill="#1D4ED8">Patient</text>
                <text x="72" y="66" textAnchor="middle" fontSize="9" fill="#1E3A8A">PK: id · MRN</text>

                <rect x="185" y="30" width="100" height="48" rx="9" fill="#FEF3C7" stroke="#D97706" strokeWidth="1.5" />
                <text x="235" y="51" textAnchor="middle" fontSize="11" fontWeight="700" fill="#B45309">QueueEntry</text>
                <text x="235" y="66" textAnchor="middle" fontSize="9" fill="#78350F">Token · Priority</text>

                <rect x="335" y="30" width="105" height="48" rx="9" fill="#E0F2FE" stroke="#0284C7" strokeWidth="1.5" />
                <text x="387" y="51" textAnchor="middle" fontSize="11" fontWeight="700" fill="#0369A1">Doctor</text>
                <text x="387" y="66" textAnchor="middle" fontSize="9" fill="#0C4A6E">Dept · Fee · Room</text>

                <rect x="160" y="112" width="150" height="46" rx="9" fill="#CCFBF1" stroke="#0D9488" strokeWidth="1.5" />
                <text x="235" y="132" textAnchor="middle" fontSize="11" fontWeight="700" fill="#0F766E">Consultation & Rx</text>
                <text x="235" y="147" textAnchor="middle" fontSize="9" fill="#134E4A">Vitals · Diagnosis · Meds</text>

                <rect x="45" y="190" width="120" height="44" rx="9" fill="#D1FAE5" stroke="#059669" strokeWidth="1.5" />
                <text x="105" y="209" textAnchor="middle" fontSize="11" fontWeight="700" fill="#047857">Invoice</text>
                <text x="105" y="224" textAnchor="middle" fontSize="9" fill="#064E3B">Items · Paid Status</text>

                <rect x="180" y="190" width="110" height="44" rx="9" fill="#FFE4E6" stroke="#E11D48" strokeWidth="1.5" />
                <text x="235" y="209" textAnchor="middle" fontSize="11" fontWeight="700" fill="#BE123C">LabOrder</text>
                <text x="235" y="224" textAnchor="middle" fontSize="9" fill="#881337">Test · Result</text>

                <rect x="305" y="190" width="125" height="44" rx="9" fill="#EDE9FE" stroke="#7C3AED" strokeWidth="1.5" />
                <text x="367" y="209" textAnchor="middle" fontSize="11" fontWeight="700" fill="#6D28D9">AuditLogEntry</text>
                <text x="367" y="224" textAnchor="middle" fontSize="9" fill="#4C1D95">prevHash → SHA-256</text>
              </svg>
            </section>
          </div>

          {/* SRS Requirements Traceability Table */}
          <section className="bg-white dark:bg-[#111A22] border border-slate-200/90 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs">
            <div className="px-6 py-4 border-b border-slate-200/80 dark:border-slate-800 bg-gradient-to-r from-violet-50/70 via-white to-teal-50/60 dark:from-violet-950/20 dark:via-[#111A22] dark:to-teal-950/20">
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Core SRS Implementation Summary
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 text-[11px] font-semibold text-slate-500">
                    <th className="py-3 px-4">ID</th>
                    <th className="py-3 px-4">Module</th>
                    <th className="py-3 px-4">Specification</th>
                    <th className="py-3 px-4 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {REQUIREMENTS.map((req) => (
                    <tr key={req.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
                      <td className="py-3 px-4 font-mono font-bold text-indigo-600 dark:text-indigo-400 whitespace-nowrap">
                        {req.id}
                      </td>
                      <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                        {req.module}
                      </td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-300">
                        {req.desc}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-semibold">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>{req.status}</span>
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      {activeTab === 'a2' && <AssignmentTwoTab />}
      {activeTab === 'a3' && <AssignmentThreeTab />}

      {activeTab === 'citations' && (
        <div className="space-y-6">
          <section className="bg-white dark:bg-[#111A22] border border-slate-200/90 dark:border-slate-800 rounded-2xl p-6 shadow-xs space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-teal-500 to-emerald-600 text-white flex items-center justify-center shrink-0">
                <FileText className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Academic AI Usage Statement (Template — Personalize Before Submission)
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Transparency disclosure documenting where AI tools assisted coursework and how the team verified outputs
                </p>
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs leading-relaxed">
              <div className="rounded-xl p-4 bg-teal-50/60 dark:bg-teal-950/20 border border-teal-200/70 dark:border-teal-900/40">
                <p className="font-display font-bold text-teal-800 dark:text-teal-300 mb-1.5">Tools Used</p>
                <p className="text-slate-700 dark:text-slate-300">
                  AI-assisted coding workspace tools were used during prototyping and coursework drafting to accelerate TypeScript UI scaffolding, inline SVG diagrams, and test boilerplate.
                </p>
              </div>
              <div className="rounded-xl p-4 bg-blue-50/60 dark:bg-blue-950/20 border border-blue-200/70 dark:border-blue-900/40">
                <p className="font-display font-bold text-blue-800 dark:text-blue-300 mb-1.5">Where AI Was Used / Not Used</p>
                <p className="text-slate-700 dark:text-slate-300">
                  <strong>Used for:</strong> Responsive Tailwind layouts, SVG class/V-Model diagrams, and initial unit-test scaffolding.<br />
                  <strong>Not used for:</strong> Final architectural sign-off, clinical policy rules, or unverified security logic.
                </p>
              </div>
              <div className="rounded-xl p-4 bg-violet-50/60 dark:bg-violet-950/20 border border-violet-200/70 dark:border-violet-900/40">
                <p className="font-display font-bold text-violet-800 dark:text-violet-300 mb-1.5">Team Review & Edits</p>
                <p className="text-slate-700 dark:text-slate-300">
                  Group members (Talha Mahmood, Manzar, Maryam Iqbal, Hooria Bibi, Shifa, and Anum) must review every ADR rationale, PBKDF2/lockout test assertion, and risk rating, and update this statement with exact prompts/edits before submitting.
                </p>
              </div>
            </div>
          </section>

          <section className="bg-white dark:bg-[#111A22] border border-slate-200/90 dark:border-slate-800 rounded-2xl p-6 shadow-xs">
            <div className="flex items-center gap-2.5 mb-4">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-500 to-violet-600 text-white flex items-center justify-center shrink-0">
                <BookMarked className="w-4 h-4" />
              </div>
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                References & Standards Cited
              </h3>
            </div>
            <ol className="list-decimal list-inside space-y-2.5 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
              {CITATIONS.map((cite) => (
                <li key={cite}>{cite}</li>
              ))}
            </ol>
          </section>
        </div>
      )}
    </div>
  );
}

