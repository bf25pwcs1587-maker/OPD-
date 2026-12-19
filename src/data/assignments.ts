import type { QueueStatus } from '../types/opd';

export interface ArchComparisonRow {
  pattern: string;
  strengths: string;
  weaknesses: string;
  fit: string;
}

export interface DesignPatternDoc {
  id: string;
  name: string;
  category: 'Creational' | 'Structural' | 'Behavioral';
  realClasses: string[];
  filePath: string;
  problemSolved: string;
  rejectedAlternative: string;
  umlType: 'factory' | 'adapter' | 'facade' | 'strategy' | 'state';
}

export interface AntiPatternDoc {
  name: string;
  risk: string;
  howAvoided: string;
}

export interface AnticipatedIssue {
  category:
    | 'Code quality & technical debt'
    | 'Error handling & logging'
    | 'Security'
    | 'Performance & scalability'
    | 'Team & integration';
  issue: string;
  cause: string;
  impact: string;
  prevention: string;
}

export interface TrendEvaluation {
  trend: string;
  whatItIs: string;
  decision: 'Adopt Now' | 'Adopt Later' | 'Not Adopt';
  reason: string;
}

export interface TestStrategyDecision {
  decision: string;
  options: string;
  chosen: string;
  justification: string;
}

export interface ProductRisk {
  id: string;
  risk: string;
  likelihood: 'High' | 'Medium' | 'Low';
  impact: 'High' | 'Medium' | 'Low';
  priority: 'Critical' | 'High' | 'Medium';
  testingFocus: string;
}

export interface StageTestPlan {
  stage: string;
  owner: string;
  activities: string;
  toolOrTechnique: string;
  output: string;
  example: string;
}

export interface FormalTestCase {
  id: string;
  feature: 'Patient Registration' | 'Live OPD Queue' | 'Billing & Security';
  technique: 'EP' | 'BVA' | 'Decision Table' | 'State Transition';
  input: string;
  expected: string;
  priority: 'High' | 'Medium' | 'Low';
  reqId: string;
}

export interface AcceptanceCriterion {
  id: string;
  title: string;
  given: string;
  when: string;
  then: string;
}

export interface TraceabilityRow {
  reqId: string;
  module: string;
  description: string;
  testCases: string[];
  status: 'Covered' | 'Deferred (No Test)';
}

export const A2_ARCH_COMPARISON: ArchComparisonRow[] = [
  {
    pattern: 'Layered (N-Tier) — Chosen',
    strengths:
      'Clean separation of UI, RBAC/State, pure clinical logic, and storage vault; matches our 6-member team ownership; pure domain layer runs unit tests in <1s without browser overhead.',
    weaknesses:
      'Cross-layer changes (e.g., adding a new Patient field) touch types, validation, store, and UI form; not natively distributed for multi-hospital clusters.',
    fit: 'Best fit for a single-clinic OPD semester project with strict modularity and testability needs.',
  },
  {
    pattern: 'Microservices',
    strengths:
      'Independent scaling of Billing, Pharmacy, and Queue services; fault isolation across hospital branches.',
    weaknesses:
      'Requires Docker orchestration, API gateway, message brokers, and distributed transactions—high DevOps overhead that threatens our semester deadline.',
    fit: 'Over-engineered for a 6-student team targeting a single outpatient clinic deployment.',
  },
  {
    pattern: 'Event-Driven (EDA)',
    strengths:
      'Decoupled async notifications for lab results, SMS reminders, and pharmacy dispensing alerts.',
    weaknesses:
      'Eventual consistency makes billing/queue token numbering harder to debug and test deterministically before release.',
    fit: 'Useful later for notifications, but unsuitable as the primary core for synchronous OPD token & invoice creation.',
  },
];

export const A2_ADR_001 = {
  id: 'ADR-001',
  title: 'Adopt a 4-Layer Architecture with a Storage Adapter Boundary',
  context:
    'PulseCare OPD serves 5 roles (Admin, Physician, Front Desk, Pharmacist/Lab, Patient) across 10 modules on both desktop and mobile. The team needs fast unit testing, clear per-member ownership, zero tight coupling to browser storage, and an easy upgrade path to cloud Firestore/PostgreSQL later.',
  options: [
    '4-Layer Architecture (Presentation → Store/RBAC Facade → Pure Domain & Patterns → VaultStorageAdapter)',
    'Microservices with separate Node containers per OPD department',
    'Pure Event-Driven Pub/Sub architecture across all clinic modules',
  ],
  decision:
    'Adopt the 4-Layer Architecture backed by VaultStorageAdapter (OpdStoragePort). All business rules live in src/utils/ (clinical.ts, security.ts, patterns.ts) with zero React imports.',
  consequences:
    'Positive: 100% deterministic unit tests via node:test, parallel work by 6 team members with minimal merge conflicts, and one-file backend swap later. Trade-off: Single-browser persistence until a cloud adapter is connected; adding fields requires updating the TypeScript model and form validator together.',
};

export const A2_DESIGN_PATTERNS: DesignPatternDoc[] = [
  {
    id: 'DP-01',
    name: 'OpdRecordFactory',
    category: 'Creational',
    realClasses: ['OpdRecordFactory', 'Patient', 'QueueEntry', 'Invoice'],
    filePath: 'src/utils/patterns.ts',
    problemSolved:
      'Patients, queue tokens, and itemized invoices are created from multiple views (Patients, Queue, Appointments, Consultations). Scattering object construction risks inconsistent MRNs (PC-XXXX), missing timestamps, or unsanitized names.',
    rejectedAlternative:
      'Inline object literals inside React modals — rejected because formatting and bounds validation drifted across forms.',
    umlType: 'factory',
  },
  {
    id: 'DP-02',
    name: 'VaultStorageAdapter',
    category: 'Structural',
    realClasses: ['OpdStoragePort', 'VaultStorageAdapter', 'OpdDatabase'],
    filePath: 'src/utils/patterns.ts',
    problemSolved:
      'The team initially declined cloud Firebase setup and uses browser localStorage. Calling window.localStorage directly inside views would tightly couple the entire app to browser storage and break headless Node testing.',
    rejectedAlternative:
      'Direct localStorage.getItem/setItem calls across components — rejected because swapping to Firestore/PostgreSQL would require rewriting every screen.',
    umlType: 'adapter',
  },
  {
    id: 'DP-03',
    name: 'OpdProvider / useOpd()',
    category: 'Structural',
    realClasses: ['OpdProvider', 'useOpd', 'VaultStorageAdapter', 'OpdRecordFactory'],
    filePath: 'src/store/opdStore.tsx',
    problemSolved:
      'A single action like completing a consultation must validate RBAC, save the EHR record, generate a pharmacy queue item, create lab orders, compute an invoice, update queue status, and append a SHA-256 audit log entry.',
    rejectedAlternative:
      'Letting ConsultationsView coordinate 5 separate hooks/services directly — rejected because partial failures leave billing and queue out of sync.',
    umlType: 'facade',
  },
  {
    id: 'DP-04',
    name: 'TriageStrategy',
    category: 'Behavioral',
    realClasses: ['TriageStrategy', 'PriorityFirstTriageStrategy', 'StrictFifoTriageStrategy', 'TriageQueueSorter'],
    filePath: 'src/utils/patterns.ts',
    problemSolved:
      'During emergency surges the OPD sorts Emergency > Urgent > Routine; during calm vaccination clinics staff may prefer strict arrival-time FIFO ordering. Strategy allows swapping algorithms without rewriting queue components.',
    rejectedAlternative:
      'Hard-coded nested if/else comparator inside QueueView.tsx — rejected because adding a new clinic policy requires modifying UI code.',
    umlType: 'strategy',
  },
  {
    id: 'DP-05',
    name: 'QueueStateMachine',
    category: 'Behavioral',
    realClasses: ['QueueStateMachine', 'QueueStatus', 'TransitionCheck'],
    filePath: 'src/utils/patterns.ts',
    problemSolved:
      'OPD tokens follow strict clinical states (waiting → in_consultation → completed). Without state validation, a skipped or completed token could be accidentally reverted or double-billed.',
    rejectedAlternative:
      'Free-form string status updates in setQueue() — rejected because any button could jump directly from completed back to waiting.',
    umlType: 'state',
  },
];

export const A2_ANTI_PATTERNS: AntiPatternDoc[] = [
  {
    name: 'God Class / Monolithic App.tsx',
    risk:
      'Putting all 10 OPD modules, form states, billing math, hashing, and modals inside a single App.tsx causes merge conflicts among our 6 members and makes unit testing impossible.',
    howAvoided:
      'PulseCare OPD splits every screen into src/components/views/*, extracts pure domain logic into src/utils/clinical.ts, security.ts, and patterns.ts, and isolates persistence inside src/store/opdStore.tsx.',
  },
  {
    name: 'Tight Coupling to Database / Storage',
    risk:
      'Directly calling Firebase SDK or localStorage inside JSX views locks PulseCare OPD to one vendor and breaks offline testing or future university server migrations.',
    howAvoided:
      'All persistence passes through the VaultStorageAdapter implementing the OpdStoragePort interface. Changing to PostgreSQL or Firestore only requires adding a new adapter class.',
  },
];

export const A2_ANTICIPATED_ISSUES: AnticipatedIssue[] = [
  {
    category: 'Code quality & technical debt',
    issue: 'Duplicated invoice math & magic triage numbers',
    cause: 'Different members writing consultation, billing, and quick-check-in modals in parallel.',
    impact: 'Totals disagree between Consultation preview and Billing receipt; inconsistent queue order.',
    prevention: 'Single source of truth in clinical.ts (calculateInvoiceTotals, PRIORITY_WEIGHT) + OpdRecordFactory.',
  },
  {
    category: 'Code quality & technical debt',
    issue: 'Rushed UI fixes bypassing form validation before demo day',
    cause: 'Tight semester presentation deadline tempting quick fallbacks for empty inputs.',
    impact: 'Invalid ages, blank phone numbers, or duplicate doctor slots corrupt clinic records.',
    prevention: 'Enforce validatePatientInput() and hasAppointmentConflict() with required unit tests before PR merge.',
  },
  {
    category: 'Error handling & logging',
    issue: 'Swallowed storage quota or JSON parse exceptions',
    cause: 'Browser localStorage failing silently or users uploading malformed JSON backups.',
    impact: 'Staff assume records saved when data was lost or app crashes on startup.',
    prevention: 'VaultStorageAdapter safely validates parsed shape, returns typed ActionResult { ok, error }, and ErrorBoundary catches runtime faults.',
  },
  {
    category: 'Security',
    issue: 'Plaintext credentials, formula-injection CSVs & audit tampering',
    cause: 'Storing raw passwords in browser storage or exporting unescaped patient notes to Excel.',
    impact: 'Credential exposure, spreadsheet macro exploits, and silent alteration of clinical history.',
    prevention: 'Salted PBKDF2-SHA256 hashing, 3-attempt lockout, memory-only session token, escapeCsvCell(), maskSensitiveId(), and SHA-256 hash-chained audit logs.',
  },
  {
    category: 'Performance & scalability',
    issue: 'Unbounded audit log & repeated sorting across full arrays',
    cause: 'Appending thousands of events into a single JSON string serialized on every mutation.',
    impact: 'Slow writes and large localStorage payloads near browser 5MB cap.',
    prevention: 'Cap audit retention window to 500 entries, memoize filtered views with useMemo, and move to paginated server DB in v2.',
  },
  {
    category: 'Team & integration',
    issue: 'Git merge conflicts & inconsistent component styles across 6 members',
    cause: 'Multiple students editing shared CSS/types or using different Tailwind/TS settings.',
    impact: 'Broken builds, inconsistent light/dark colors, and "works on my machine" errors.',
    prevention: 'GitHub Flow feature branches, PR review by Talha Mahmood / Anum, strict tsconfig + tsc --noEmit, and shared design tokens in index.css.',
  },
];

export const A2_TRENDS: TrendEvaluation[] = [
  {
    trend: 'CI/CD Pipelines (GitHub Actions)',
    whatItIs: 'Automated workflows that run TypeScript type-checking, unit tests, and Vite builds on every pull request.',
    decision: 'Adopt Now',
    reason: 'Runs npx tsx --test and npm run build automatically on every PR from our 6-member team, catching regressions before merging to main.',
  },
  {
    trend: 'AI-Assisted Development',
    whatItIs: 'Using LLM coding tools to scaffold UI views, draft unit tests, and spot edge cases.',
    decision: 'Adopt Now',
    reason: 'Used to accelerate Tailwind UI layout, SVG diagrams, and test boilerplate. NOT used to invent medical advice or bypass security review—every line, PBKDF2 hash call, and test assertion is manually reviewed and executed.',
  },
  {
    trend: 'Cloud / Serverless Deployment',
    whatItIs: 'Hosting the compiled SPA on platforms like Vercel, Netlify, or Cloud Run with zero server maintenance.',
    decision: 'Adopt Now',
    reason: 'PulseCare OPD builds to static assets via Vite, enabling instant HTTPS URLs for professor evaluation on desktop and mobile phones.',
  },
  {
    trend: 'Containerization with Docker',
    whatItIs: 'Packaging runtime, dependencies, and services into reproducible containers.',
    decision: 'Adopt Later',
    reason: 'Unnecessary for a static Vite SPA + local vault right now, but planned when introducing a Node/PostgreSQL backend in Semester Project Part II.',
  },
  {
    trend: 'API-First Design (OpenAPI / Swagger)',
    whatItIs: 'Authoring REST contract specs before implementing client and server endpoints.',
    decision: 'Not Adopt',
    reason: 'Current prototype runs client-side through typed TypeScript ports (OpdStoragePort) rather than HTTP REST endpoints; OpenAPI becomes valuable once multi-hospital backend APIs begin.',
  },
];

export const A3_STRATEGY_DECISIONS: TestStrategyDecision[] = [
  {
    decision: 'Overall approach',
    options: 'Risk-based, Requirements-based, Model-based, Exploratory, or Combination',
    chosen: 'Combined Risk-based + Requirements-based',
    justification: 'Clinical safety (vital alerts, allergies, auth lockout, billing accuracy) drives high-risk test depth while every SRS requirement gets mapped verification.',
  },
  {
    decision: 'Test distribution',
    options: 'Test Pyramid (mostly unit), Testing Trophy (mostly integration), Manual-heavy',
    chosen: 'Test Pyramid (70% Unit / 20% Integration / 10% E2E)',
    justification: 'Pure TS domain logic (patterns.ts, clinical.ts, security.ts) executes in ~0.5s with node:test, catching bugs far cheaper than slow UI automation.',
  },
  {
    decision: 'Manual vs. automated',
    options: 'All manual, All automated, Hybrid',
    chosen: 'Hybrid (Automated logic + smoke E2E, Manual print/UX)',
    justification: 'Automate math, validation, hashing, triage sorting, and state transitions; manually inspect printed token slips, Rx readability, and mobile thumb ergonomics.',
  },
  {
    decision: 'Development practice',
    options: 'TDD, BDD (Given–When–Then), Test-after, or Mix',
    chosen: 'Mix (TDD for security/billing rules + BDD acceptance criteria)',
    justification: 'Writing PBKDF2, lockout, and invoice bounds tests first prevents silent regressions; BDD clarifies clinic workflows for non-technical evaluators.',
  },
  {
    decision: 'Box approach',
    options: 'Black-box, White-box, Grey-box',
    chosen: 'White-box (unit) + Black-box (UI/UAT) + Grey-box (audit & storage)',
    justification: 'White-box verifies internal hash-chain & state transitions; Black-box tests real user forms; Grey-box inspects persisted localStorage JSON shape.',
  },
  {
    decision: 'Regression strategy',
    options: 'Retest all, Selective regression, Test prioritization',
    chosen: 'Retest all for unit suite + Prioritized E2E smoke',
    justification: 'Because all unit tests run under 1 second, re-running 100% is free; E2E prioritizes P1 flows (Register → Queue → Consult → Pay).',
  },
  {
    decision: 'Tools stack',
    options: 'Jest, Vitest, node:test + tsx, Playwright, Postman, k6, OWASP ZAP',
    chosen: 'node:test + tsx, tsc --noEmit, Playwright CLI',
    justification: 'Zero extra heavy dependencies for the Node built-in runner; tsc verifies static types; Playwright checks real desktop (1440px) & mobile (390px) rendering.',
  },
];

export const A3_PRODUCT_RISKS: ProductRisk[] = [
  {
    id: 'R-01',
    risk: 'Unauthorized access / role escalation (e.g., patient viewing admin audit logs)',
    likelihood: 'Medium',
    impact: 'High',
    priority: 'Critical',
    testingFocus: 'RBAC permission matrix unit tests & negative route navigation checks across all 5 roles.',
  },
  {
    id: 'R-02',
    risk: 'Incorrect billing math or negative/unbounded discounts causing revenue loss',
    likelihood: 'Medium',
    impact: 'High',
    priority: 'Critical',
    testingFocus: 'Boundary value tests for 0%, 50%, 100%, and negative discount inputs in calculateInvoiceTotals().',
  },
  {
    id: 'R-03',
    risk: 'Illegal queue state jump (e.g., reverting completed token back to waiting)',
    likelihood: 'Medium',
    impact: 'High',
    priority: 'Critical',
    testingFocus: 'Exhaustive State Transition tests on QueueStateMachine across all 5 statuses.',
  },
  {
    id: 'R-04',
    risk: 'Audit log tampering going undetected',
    likelihood: 'Low',
    impact: 'High',
    priority: 'High',
    testingFocus: 'SHA-256 hash-chain tamper injection tests verifying brokenAtId detection.',
  },
  {
    id: 'R-05',
    risk: 'Double-booking a doctor appointment slot during peak hours',
    likelihood: 'High',
    impact: 'Medium',
    priority: 'High',
    testingFocus: 'Decision table conflict tests covering active, cancelled, and rescheduled slots.',
  },
  {
    id: 'R-06',
    risk: 'Invalid patient demographics or blank emergency contact saved',
    likelihood: 'High',
    impact: 'Medium',
    priority: 'High',
    testingFocus: 'Equivalence partitioning & BVA tests on name length, age (0–130), phone digits, and email.',
  },
  {
    id: 'R-07',
    risk: 'Mobile layout overflow hiding Queue/Consult buttons on narrow phones',
    likelihood: 'Medium',
    impact: 'Medium',
    priority: 'Medium',
    testingFocus: 'Playwright 390×844 viewport scrollWidth overflow assertion & manual touch-target review.',
  },
];

export const A3_STAGE_PLAN: StageTestPlan[] = [
  {
    stage: '1. Requirements',
    owner: 'Talha Mahmood & Maryam Iqbal',
    activities: 'Review user stories for ambiguity, testability, and security/privacy constraints; write Given–When–Then acceptance criteria.',
    toolOrTechnique: 'Peer walkthrough checklist & BDD templates',
    output: 'Reviewed SRS with testable acceptance criteria (AC-01 to AC-05)',
    example: 'Clarified that "secure login" specifically means PBKDF2 hashing + 15-min lockout after 3 wrong passwords.',
  },
  {
    stage: '2. Design',
    owner: 'Talha Mahmood & Manzar',
    activities: 'Review 4-layer architecture and ADR-001 against quality attributes; derive draft test cases from State & ERD diagrams.',
    toolOrTechnique: 'Design review + State/Decision-Table modeling',
    output: 'Approved UML diagrams & draft TC-01..TC-18 sheet',
    example: 'Derived illegal completed→waiting token test directly from QueueStateMachine diagram.',
  },
  {
    stage: '3. Implementation',
    owner: 'All 6 Members',
    activities: 'Run static type checking, write unit tests for pure logic & GoF patterns, and review PRs before merge.',
    toolOrTechnique: 'node:test + tsx, tsc --noEmit, GitHub PR reviews',
    output: 'Automated unit test suite (25+ passing assertions)',
    example: 'Hooria Bibi writes vital-sign threshold tests for SpO2 < 90% and BP >= 180/120 mmHg.',
  },
  {
    stage: '4. Integration',
    owner: 'Manzar & Shifa',
    activities: 'Bottom-up integration verifying OpdRecordFactory → VaultStorageAdapter → OpdProvider → React views.',
    toolOrTechnique: 'Incremental interface & storage round-trip tests',
    output: 'Verified integration checklist across 6 internal interfaces',
    example: 'Finalizing a consultation creates linked Consultation, LabOrder, Pharmacy queue, and Invoice atomically.',
  },
  {
    stage: '5. System',
    owner: 'Anum',
    activities: 'Full functional flows, responsive mobile check, dark/light contrast, keyboard accessibility, and CSV/XSS security checks.',
    toolOrTechnique: 'Playwright CLI (1440×900 & 390×844), axe/WCAG checklist',
    output: 'System test report with screenshots & zero console errors',
    example: 'Register Zainab Tariq → reload page → confirm MRN persists and mobile has zero horizontal scroll.',
  },
  {
    stage: '6. Acceptance',
    owner: 'All Team + Lab Instructor',
    activities: 'End-to-end UAT scenarios across all 5 roles with demo walkthrough and live SHA-256 chain verification.',
    toolOrTechnique: 'Scripted UAT role scenarios & sign-off rubric',
    output: 'UAT sign-off sheet verifying all P1 acceptance criteria',
    example: 'Doctor cannot open Security & Audit logs; Receptionist collects payment and prints receipt.',
  },
  {
    stage: '7. Deployment & Maintenance',
    owner: 'Talha Mahmood & Anum',
    activities: 'Smoke test production bundle, verify static asset copying (portraits), schedule regression suite before every patch.',
    toolOrTechnique: 'npm run build smoke test + JSON backup recovery drill',
    output: 'Release checklist & selective/full regression runbook',
    example: 'Export JSON backup → reset demo data → restore backup and confirm audit integrity passes.',
  },
];

export const A3_TEST_CASES: FormalTestCase[] = [
  // Feature 1: Patient Registration (EP + BVA)
  { id: 'TC-01', feature: 'Patient Registration', technique: 'EP', input: 'name="Zainab Tariq", age=28, phone="03005559988"', expected: 'Valid; patient created with unique PC-XXXX MRN', priority: 'High', reqId: 'FR-01' },
  { id: 'TC-02', feature: 'Patient Registration', technique: 'BVA', input: 'name="A" (1 char, below min 2)', expected: 'Rejected with inline fullName error', priority: 'High', reqId: 'FR-01' },
  { id: 'TC-03', feature: 'Patient Registration', technique: 'BVA', input: 'age=0 (lower boundary)', expected: 'Accepted (newborn pediatric patient)', priority: 'Medium', reqId: 'FR-01' },
  { id: 'TC-04', feature: 'Patient Registration', technique: 'BVA', input: 'age=130 (upper boundary)', expected: 'Accepted as valid upper bound', priority: 'Medium', reqId: 'FR-01' },
  { id: 'TC-05', feature: 'Patient Registration', technique: 'BVA', input: 'age=-1 and age=131 (outside bounds)', expected: 'Rejected with age range validation error', priority: 'High', reqId: 'FR-01' },
  { id: 'TC-06', feature: 'Patient Registration', technique: 'EP', input: 'phone="12345" (fewer than 7 digits)', expected: 'Rejected with phone format error', priority: 'High', reqId: 'FR-01' },
  { id: 'TC-07', feature: 'Patient Registration', technique: 'EP', input: 'email="bad-email" (invalid format)', expected: 'Rejected with email validation error', priority: 'Medium', reqId: 'FR-01' },

  // Feature 2: Live OPD Queue (Strategy + State Transition)
  { id: 'TC-08', feature: 'Live OPD Queue', technique: 'Decision Table', input: 'Waiting: Routine(08:00), Urgent(08:10), Emergency(08:15) under PriorityFirst', expected: 'Order: Emergency → Urgent → Routine', priority: 'High', reqId: 'FR-02' },
  { id: 'TC-09', feature: 'Live OPD Queue', technique: 'Decision Table', input: 'Same 3 tokens under StrictFIFO strategy', expected: 'Order: 08:00 → 08:10 → 08:15 (arrival FIFO)', priority: 'Medium', reqId: 'FR-02' },
  { id: 'TC-10', feature: 'Live OPD Queue', technique: 'State Transition', input: 'waiting → in_consultation', expected: 'Transition allowed; calledAt recorded', priority: 'High', reqId: 'FR-02' },
  { id: 'TC-11', feature: 'Live OPD Queue', technique: 'State Transition', input: 'in_consultation → completed', expected: 'Transition allowed; completedAt recorded', priority: 'High', reqId: 'FR-02' },
  { id: 'TC-12', feature: 'Live OPD Queue', technique: 'State Transition', input: 'completed → waiting (illegal rollback)', expected: 'Blocked with terminal-state error message', priority: 'High', reqId: 'FR-02' },
  { id: 'TC-13', feature: 'Live OPD Queue', technique: 'State Transition', input: 'skipped → waiting (re-queue)', expected: 'Allowed; patient re-enters waiting triage', priority: 'Medium', reqId: 'FR-02' },

  // Feature 3: Billing & Security (BVA + Decision Table)
  { id: 'TC-14', feature: 'Billing & Security', technique: 'BVA', input: 'Invoice PKR 3000, discount=0%, tax=0%', expected: 'Total = PKR 3,000', priority: 'High', reqId: 'FR-05' },
  { id: 'TC-15', feature: 'Billing & Security', technique: 'BVA', input: 'Invoice PKR 3000, discount=10%, tax=5%', expected: 'Discount 300 → Taxable 2700 → Tax 135 → Total 2,835', priority: 'High', reqId: 'FR-05' },
  { id: 'TC-16', feature: 'Billing & Security', technique: 'BVA', input: 'discount=-10% or discount=150% (out of bounds)', expected: 'Clamped safely to [0%, 100%]', priority: 'High', reqId: 'FR-05' },
  { id: 'TC-17', feature: 'Billing & Security', technique: 'Decision Table', input: '3 consecutive wrong passwords', expected: 'Account locked for 15 minutes (remainingMins=15)', priority: 'High', reqId: 'NFR-01' },
  { id: 'TC-18', feature: 'Billing & Security', technique: 'EP', input: 'Tamper summary of audit entry #2', expected: 'verifyAuditChain() returns valid=false & brokenAtId', priority: 'High', reqId: 'NFR-02' },
];

export const A3_ACCEPTANCE_CRITERIA: AcceptanceCriterion[] = [
  {
    id: 'AC-01',
    title: 'Brute-force login protection',
    given: 'A registered PulseCare OPD account',
    when: 'A user enters an incorrect password three consecutive times',
    then: 'The account is locked for 15 minutes and further attempts show the remaining lockout duration.',
  },
  {
    id: 'AC-02',
    title: 'Emergency triage escalation',
    given: 'Routine and Urgent patients are already waiting for Dr. A. Sharma',
    when: 'Receptionist checks in an Emergency patient under Priority-First triage',
    then: 'The Emergency token moves immediately to the top of the waiting queue and shows an Emergency label.',
  },
  {
    id: 'AC-03',
    title: 'End-to-end consultation handoff',
    given: 'A physician has an active patient with diagnosis and 2 prescribed medicines',
    when: 'The physician clicks Complete & Issue Prescription',
    then: 'The queue token closes as completed, the Rx enters Pharmacy Pending Queue, and an itemized invoice appears in Billing.',
  },
  {
    id: 'AC-04',
    title: 'Tamper-evident audit verification',
    given: 'At least two clinical actions have been recorded in the audit log',
    when: 'An Admin runs Verify Chain Integrity after any record field is modified externally',
    then: 'The verifier flags the exact entry ID where the SHA-256 hash chain broke.',
  },
];

export const A3_TRACEABILITY: TraceabilityRow[] = [
  { reqId: 'FR-01', module: 'Patient EHR', description: 'Register patients with MRN, validation, blood group, allergy flag, and masked ID', testCases: ['TC-01', 'TC-02', 'TC-03', 'TC-04', 'TC-05', 'TC-06', 'TC-07'], status: 'Covered' },
  { reqId: 'FR-02', module: 'Triage Queue', description: 'Priority/FIFO queue sorting, state lifecycle guard, and printable token slip', testCases: ['TC-08', 'TC-09', 'TC-10', 'TC-11', 'TC-12', 'TC-13'], status: 'Covered' },
  { reqId: 'FR-03', module: 'Appointments', description: 'Doctor/date/slot conflict guard (ignoring cancelled bookings) and queue check-in', testCases: ['clinical.test: conflict guard'], status: 'Covered' },
  { reqId: 'FR-04', module: 'Consultations', description: 'Vitals abnormal threshold alerts, e-prescription builder, and printable Rx', testCases: ['clinical.test: vitals alerts'], status: 'Covered' },
  { reqId: 'FR-05', module: 'Billing Ledger', description: 'Itemized invoice math with clamped discount/tax and multi-method receipts', testCases: ['TC-14', 'TC-15', 'TC-16'], status: 'Covered' },
  { reqId: 'FR-06', module: 'Pharmacy & Lab', description: 'Dispense prescriptions decrementing stock & publish lab findings', testCases: ['Manual UAT'], status: 'Covered' },
  { reqId: 'FR-07', module: 'SMS / Email Reminders', description: 'Automated appointment reminders via SMS/email gateway (planned v2)', testCases: [], status: 'Deferred (No Test)' },
  { reqId: 'NFR-01', module: 'Security & RBAC', description: 'PBKDF2-SHA256 auth, 3-attempt lockout, memory session token, 5-role RBAC', testCases: ['TC-17', 'security.test: RBAC + PBKDF2'], status: 'Covered' },
  { reqId: 'NFR-02', module: 'Audit Integrity', description: 'SHA-256 hash-chained audit trail with live verification & CSV safety', testCases: ['TC-18', 'security.test: chain + CSV'], status: 'Covered' },
  { reqId: 'NFR-03', module: 'Responsiveness', description: 'Desktop 1440px & mobile 390px usable layout with zero horizontal overflow', testCases: ['Playwright R1/R2 visual check'], status: 'Covered' },
];

export const A3_ENTRY_EXIT = [
  {
    level: 'Unit Testing',
    entry: 'Feature module compiles cleanly via tsc --noEmit and follows pure function separation in src/utils/.',
    exit: '100% of unit tests pass via npx tsx --test with zero skipped tests and zero P1 logic defects.',
  },
  {
    level: 'System Testing',
    entry: 'All integrated modules merged to main; production build succeeds via npm run build.',
    exit: '≥95% of test cases pass, zero open Critical/High defects, zero console errors, and mobile 390px overflow = false.',
  },
  {
    level: 'Acceptance Testing (UAT)',
    entry: 'System testing exit met; seeded demo clinic data and 5 role accounts ready for walkthrough.',
    exit: 'All 4 Given–When–Then acceptance criteria signed off by team leader and instructor rubric.',
  },
];

export const A3_METRICS = [
  {
    name: 'Test Pass Rate',
    target: '≥ 95% (System) / 100% (Unit)',
    why: 'Tracks release readiness objectively across our 6-member team before semester presentation day.',
  },
  {
    name: 'Defect Density',
    target: '< 1.0 High/Critical defect per module',
    why: 'Highlights unstable modules (e.g., Consultation→Billing handoff) so QA time focuses where bugs cluster.',
  },
  {
    name: 'Domain Logic Coverage',
    target: '≥ 85% of src/utils/ functions',
    why: 'Ensures critical clinical calculations (vitals alerts, triage priority, invoice bounds, PBKDF2/SHA-256) remain guarded during edits.',
  },
];

export const CITATIONS = [
  'Gamma, E., Helm, R., Johnson, R., & Vlissides, J. (1994). Design Patterns: Elements of Reusable Object-Oriented Software. Addison-Wesley.',
  'Sommerville, I. (2015). Software Engineering (10th ed.). Pearson. (Layered Architecture, V-Model, Requirements Traceability).',
  'ISTQB Foundation Level Syllabus (v4.0). International Software Testing Qualifications Board. (EP, BVA, Decision Table, State Transition).',
  'OWASP Foundation. Application Security Verification Standard (ASVS 4.0) & Password Storage Cheat Sheet (PBKDF2-SHA256).',
  'W3C Web Accessibility Initiative (2023). Web Content Accessibility Guidelines (WCAG) 2.2.',
  'Mozilla Developer Network (MDN). Web Crypto API (SubtleCrypto digest & deriveBits).',
];

export const QUEUE_STATUS_SAMPLE: QueueStatus[] = [
  'waiting',
  'in_consultation',
  'skipped',
  'completed',
  'cancelled',
];
