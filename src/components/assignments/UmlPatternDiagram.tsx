interface UmlPatternDiagramProps {
  type: 'factory' | 'adapter' | 'facade' | 'strategy' | 'state';
}

export function UmlPatternDiagram({ type }: UmlPatternDiagramProps) {
  if (type === 'factory') {
    return (
      <svg viewBox="0 0 640 210" className="w-full h-auto" role="img" aria-label="UML class diagram for OpdRecordFactory pattern">
        <defs>
          <marker id="arrow-teal" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M 0 0 L 10 5 L 0 10 z" fill="#0D9488" />
          </marker>
        </defs>
        <rect x="20" y="36" width="235" height="132" rx="10" fill="#CCFBF1" stroke="#0D9488" strokeWidth="1.8" />
        <text x="137" y="57" textAnchor="middle" fontSize="11" fontWeight="700" fill="#0F766E">OpdRecordFactory</text>
        <line x1="20" y1="67" x2="255" y2="67" stroke="#0D9488" strokeWidth="1" />
        <text x="34" y="88" fontSize="10" fontFamily="monospace" fill="#134E4A">+ createPatient(params): Patient</text>
        <text x="34" y="108" fontSize="10" fontFamily="monospace" fill="#134E4A">+ createQueueEntry(params): Queue</text>
        <text x="34" y="128" fontSize="10" fontFamily="monospace" fill="#134E4A">+ createInvoice(params): Invoice</text>
        <text x="34" y="152" fontSize="9" fill="#0F766E">Formats MRN, tokens & sanitizes text</text>

        <line x1="255" y1="65" x2="365" y2="42" stroke="#0D9488" strokeWidth="1.6" strokeDasharray="5 3" markerEnd="url(#arrow-teal)" />
        <line x1="255" y1="102" x2="365" y2="102" stroke="#0D9488" strokeWidth="1.6" strokeDasharray="5 3" markerEnd="url(#arrow-teal)" />
        <line x1="255" y1="140" x2="365" y2="162" stroke="#0D9488" strokeWidth="1.6" strokeDasharray="5 3" markerEnd="url(#arrow-teal)" />
        <text x="306" y="45" fontSize="9" fill="#0F766E">«creates»</text>

        <rect x="370" y="16" width="240" height="50" rx="8" fill="#DBEAFE" stroke="#2563EB" strokeWidth="1.6" />
        <text x="490" y="37" textAnchor="middle" fontSize="11" fontWeight="700" fill="#1D4ED8">Patient</text>
        <text x="490" y="54" textAnchor="middle" fontSize="9.5" fontFamily="monospace" fill="#1E3A8A">id, mrn (PC-XXXX), bloodGroup</text>

        <rect x="370" y="78" width="240" height="50" rx="8" fill="#FEF3C7" stroke="#D97706" strokeWidth="1.6" />
        <text x="490" y="99" textAnchor="middle" fontSize="11" fontWeight="700" fill="#B45309">QueueEntry</text>
        <text x="490" y="116" textAnchor="middle" fontSize="9.5" fontFamily="monospace" fill="#78350F">tokenNumber, priority, status=&apos;waiting&apos;</text>

        <rect x="370" y="140" width="240" height="50" rx="8" fill="#D1FAE5" stroke="#059669" strokeWidth="1.6" />
        <text x="490" y="161" textAnchor="middle" fontSize="11" fontWeight="700" fill="#047857">Invoice</text>
        <text x="490" y="178" textAnchor="middle" fontSize="9.5" fontFamily="monospace" fill="#064E3B">invoiceNumber, items[], totalAmount</text>
      </svg>
    );
  }

  if (type === 'adapter') {
    return (
      <svg viewBox="0 0 640 210" className="w-full h-auto" role="img" aria-label="UML class diagram for VaultStorageAdapter pattern">
        <defs>
          <marker id="arrow-blue" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M 0 0 L 10 5 L 0 10 z" fill="#2563EB" />
          </marker>
          <marker id="impl-blue" viewBox="0 0 12 12" refX="10" refY="6" markerWidth="8" markerHeight="8" orient="auto">
            <path d="M 0 0 L 10 6 L 0 12 z" fill="#FFFFFF" stroke="#2563EB" strokeWidth="1.5" />
          </marker>
        </defs>
        <rect x="18" y="64" width="142" height="74" rx="10" fill="#EDE9FE" stroke="#7C3AED" strokeWidth="1.8" />
        <text x="89" y="87" textAnchor="middle" fontSize="11" fontWeight="700" fill="#6D28D9">OpdProvider</text>
        <line x1="18" y1="96" x2="160" y2="96" stroke="#7C3AED" strokeWidth="1" />
        <text x="89" y="116" textAnchor="middle" fontSize="9.5" fill="#4C1D95">Client Store</text>
        <text x="89" y="129" textAnchor="middle" fontSize="9" fontFamily="monospace" fill="#4C1D95">calls port only</text>

        <line x1="160" y1="101" x2="210" y2="101" stroke="#2563EB" strokeWidth="1.6" markerEnd="url(#arrow-blue)" />

        <rect x="215" y="42" width="180" height="118" rx="10" fill="#DBEAFE" stroke="#2563EB" strokeWidth="1.8" />
        <text x="305" y="62" textAnchor="middle" fontSize="9" fontWeight="600" fill="#1D4ED8">«interface»</text>
        <text x="305" y="77" textAnchor="middle" fontSize="11" fontWeight="700" fill="#1D4ED8">OpdStoragePort</text>
        <line x1="215" y1="86" x2="395" y2="86" stroke="#2563EB" strokeWidth="1" />
        <text x="228" y="106" fontSize="10" fontFamily="monospace" fill="#1E3A8A">+ load(): OpdDatabase | null</text>
        <text x="228" y="126" fontSize="10" fontFamily="monospace" fill="#1E3A8A">+ save(db): boolean</text>
        <text x="228" y="146" fontSize="10" fontFamily="monospace" fill="#1E3A8A">+ clear(): void</text>

        <line x1="450" y1="68" x2="397" y2="90" stroke="#2563EB" strokeWidth="1.5" strokeDasharray="4 3" markerEnd="url(#impl-blue)" />
        <line x1="450" y1="154" x2="397" y2="122" stroke="#64748B" strokeWidth="1.3" strokeDasharray="4 3" markerEnd="url(#impl-blue)" />

        <rect x="452" y="22" width="170" height="86" rx="10" fill="#CCFBF1" stroke="#0D9488" strokeWidth="1.8" />
        <text x="537" y="44" textAnchor="middle" fontSize="11" fontWeight="700" fill="#0F766E">VaultStorageAdapter</text>
        <line x1="452" y1="53" x2="622" y2="53" stroke="#0D9488" strokeWidth="1" />
        <text x="464" y="72" fontSize="9.5" fontFamily="monospace" fill="#134E4A">- key: string</text>
        <text x="464" y="88" fontSize="9.5" fontFamily="monospace" fill="#134E4A">- backingStore: Storage</text>
        <text x="464" y="101" fontSize="8.5" fill="#0F766E">Active (localStorage / Mock)</text>

        <rect x="452" y="126" width="170" height="62" rx="10" fill="#F1F5F9" stroke="#64748B" strokeWidth="1.4" strokeDasharray="4 3" />
        <text x="537" y="150" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#334155">CloudDbAdapter (v2)</text>
        <text x="537" y="168" textAnchor="middle" fontSize="9" fill="#64748B">Future PostgreSQL / Firestore</text>
      </svg>
    );
  }

  if (type === 'facade') {
    return (
      <svg viewBox="0 0 640 210" className="w-full h-auto" role="img" aria-label="UML class diagram for OpdProvider Facade pattern">
        <defs>
          <marker id="arrow-violet" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M 0 0 L 10 5 L 0 10 z" fill="#7C3AED" />
          </marker>
        </defs>
        <rect x="18" y="42" width="142" height="126" rx="10" fill="#FCE7F3" stroke="#DB2777" strokeWidth="1.6" />
        <text x="89" y="64" textAnchor="middle" fontSize="11" fontWeight="700" fill="#BE185D">React Views</text>
        <line x1="18" y1="73" x2="160" y2="73" stroke="#DB2777" strokeWidth="1" />
        <text x="89" y="94" textAnchor="middle" fontSize="9.5" fill="#831843">ConsultationsView</text>
        <text x="89" y="112" textAnchor="middle" fontSize="9.5" fill="#831843">QueueView</text>
        <text x="89" y="130" textAnchor="middle" fontSize="9.5" fill="#831843">BillingView</text>
        <text x="89" y="148" textAnchor="middle" fontSize="9.5" fill="#831843">PatientsView</text>

        <line x1="160" y1="105" x2="210" y2="105" stroke="#7C3AED" strokeWidth="1.8" markerEnd="url(#arrow-violet)" />

        <rect x="215" y="34" width="195" height="142" rx="10" fill="#EDE9FE" stroke="#7C3AED" strokeWidth="2" />
        <text x="312" y="54" textAnchor="middle" fontSize="9" fontWeight="600" fill="#6D28D9">«facade»</text>
        <text x="312" y="70" textAnchor="middle" fontSize="11" fontWeight="700" fill="#5B21B6">OpdProvider / useOpd()</text>
        <line x1="215" y1="79" x2="410" y2="79" stroke="#7C3AED" strokeWidth="1" />
        <text x="228" y="98" fontSize="9.5" fontFamily="monospace" fill="#4C1D95">+ registerPatient()</text>
        <text x="228" y="116" fontSize="9.5" fontFamily="monospace" fill="#4C1D95">+ createConsultation()</text>
        <text x="228" y="134" fontSize="9.5" fontFamily="monospace" fill="#4C1D95">+ updateQueueStatus()</text>
        <text x="228" y="152" fontSize="9.5" fontFamily="monospace" fill="#4C1D95">+ collectPayment()</text>

        <line x1="410" y1="62" x2="465" y2="38" stroke="#7C3AED" strokeWidth="1.4" markerEnd="url(#arrow-violet)" />
        <line x1="410" y1="90" x2="465" y2="82" stroke="#7C3AED" strokeWidth="1.4" markerEnd="url(#arrow-violet)" />
        <line x1="410" y1="120" x2="465" y2="128" stroke="#7C3AED" strokeWidth="1.4" markerEnd="url(#arrow-violet)" />
        <line x1="410" y1="148" x2="465" y2="174" stroke="#7C3AED" strokeWidth="1.4" markerEnd="url(#arrow-violet)" />

        <rect x="468" y="18" width="154" height="36" rx="7" fill="#CCFBF1" stroke="#0D9488" strokeWidth="1.4" />
        <text x="545" y="40" textAnchor="middle" fontSize="10" fontWeight="700" fill="#0F766E">OpdRecordFactory</text>

        <rect x="468" y="64" width="154" height="36" rx="7" fill="#DBEAFE" stroke="#2563EB" strokeWidth="1.4" />
        <text x="545" y="86" textAnchor="middle" fontSize="10" fontWeight="700" fill="#1D4ED8">VaultStorageAdapter</text>

        <rect x="468" y="110" width="154" height="36" rx="7" fill="#FEF3C7" stroke="#D97706" strokeWidth="1.4" />
        <text x="545" y="132" textAnchor="middle" fontSize="10" fontWeight="700" fill="#B45309">QueueStateMachine</text>

        <rect x="468" y="156" width="154" height="36" rx="7" fill="#FFE4E6" stroke="#E11D48" strokeWidth="1.4" />
        <text x="545" y="178" textAnchor="middle" fontSize="10" fontWeight="700" fill="#BE123C">SHA-256 Audit Chain</text>
      </svg>
    );
  }

  if (type === 'strategy') {
    return (
      <svg viewBox="0 0 640 210" className="w-full h-auto" role="img" aria-label="UML class diagram for TriageStrategy pattern">
        <defs>
          <marker id="arrow-amber" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M 0 0 L 10 5 L 0 10 z" fill="#D97706" />
          </marker>
          <marker id="impl-amber" viewBox="0 0 12 12" refX="10" refY="6" markerWidth="8" markerHeight="8" orient="auto">
            <path d="M 0 0 L 10 6 L 0 12 z" fill="#FFFFFF" stroke="#D97706" strokeWidth="1.5" />
          </marker>
        </defs>
        <rect x="20" y="54" width="182" height="102" rx="10" fill="#FEF3C7" stroke="#D97706" strokeWidth="1.8" />
        <text x="111" y="76" textAnchor="middle" fontSize="11" fontWeight="700" fill="#B45309">TriageQueueSorter</text>
        <line x1="20" y1="85" x2="202" y2="85" stroke="#D97706" strokeWidth="1" />
        <text x="32" y="105" fontSize="9.5" fontFamily="monospace" fill="#78350F">- strategy: TriageStrategy</text>
        <text x="32" y="124" fontSize="9.5" fontFamily="monospace" fill="#78350F">+ setStrategy(s)</text>
        <text x="32" y="143" fontSize="9.5" fontFamily="monospace" fill="#78350F">+ order(entries): Queue[]</text>

        <line x1="202" y1="105" x2="262" y2="68" stroke="#D97706" strokeWidth="1.6" markerEnd="url(#arrow-amber)" />

        <rect x="266" y="18" width="206" height="72" rx="10" fill="#DBEAFE" stroke="#2563EB" strokeWidth="1.8" />
        <text x="369" y="38" textAnchor="middle" fontSize="9" fontWeight="600" fill="#1D4ED8">«interface»</text>
        <text x="369" y="53" textAnchor="middle" fontSize="11" fontWeight="700" fill="#1D4ED8">TriageStrategy</text>
        <line x1="266" y1="62" x2="472" y2="62" stroke="#2563EB" strokeWidth="1" />
        <text x="369" y="79" textAnchor="middle" fontSize="10" fontFamily="monospace" fill="#1E3A8A">+ sort(entries): QueueEntry[]</text>

        <line x1="265" y1="130" x2="325" y2="92" stroke="#D97706" strokeWidth="1.5" strokeDasharray="4 3" markerEnd="url(#impl-amber)" />
        <line x1="510" y1="130" x2="425" y2="92" stroke="#D97706" strokeWidth="1.5" strokeDasharray="4 3" markerEnd="url(#impl-amber)" />

        <rect x="170" y="130" width="215" height="62" rx="9" fill="#FFE4E6" stroke="#E11D48" strokeWidth="1.6" />
        <text x="277" y="153" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#BE123C">PriorityFirstTriageStrategy</text>
        <text x="277" y="172" textAnchor="middle" fontSize="9" fill="#881337">Emergency &gt; Urgent &gt; Routine FIFO</text>

        <rect x="405" y="130" width="215" height="62" rx="9" fill="#D1FAE5" stroke="#059669" strokeWidth="1.6" />
        <text x="512" y="153" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#047857">StrictFifoTriageStrategy</text>
        <text x="512" y="172" textAnchor="middle" fontSize="9" fill="#064E3B">Arrival timestamp order only</text>
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 640 210" className="w-full h-auto" role="img" aria-label="UML state transition diagram for QueueStateMachine">
      <defs>
        <marker id="arrow-state" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M 0 0 L 10 5 L 0 10 z" fill="#475569" />
        </marker>
      </defs>
      <circle cx="30" cy="84" r="8" fill="#0F172A" />
      <line x1="38" y1="84" x2="72" y2="84" stroke="#475569" strokeWidth="1.6" markerEnd="url(#arrow-state)" />

      <rect x="76" y="58" width="114" height="52" rx="12" fill="#FEF3C7" stroke="#D97706" strokeWidth="1.8" />
      <text x="133" y="88" textAnchor="middle" fontSize="11" fontWeight="700" fill="#B45309">waiting</text>

      <rect x="256" y="58" width="144" height="52" rx="12" fill="#DBEAFE" stroke="#2563EB" strokeWidth="1.8" />
      <text x="328" y="88" textAnchor="middle" fontSize="11" fontWeight="700" fill="#1D4ED8">in_consultation</text>

      <rect x="468" y="28" width="144" height="48" rx="12" fill="#D1FAE5" stroke="#059669" strokeWidth="2.2" />
      <text x="540" y="56" textAnchor="middle" fontSize="11" fontWeight="700" fill="#047857">completed (final)</text>

      <rect x="256" y="146" width="118" height="46" rx="12" fill="#EDE9FE" stroke="#7C3AED" strokeWidth="1.8" />
      <text x="315" y="173" textAnchor="middle" fontSize="11" fontWeight="700" fill="#6D28D9">skipped</text>

      <rect x="468" y="138" width="144" height="48" rx="12" fill="#FFE4E6" stroke="#E11D48" strokeWidth="2.2" />
      <text x="540" y="166" textAnchor="middle" fontSize="11" fontWeight="700" fill="#BE123C">cancelled (final)</text>

      <line x1="190" y1="84" x2="253" y2="84" stroke="#475569" strokeWidth="1.6" markerEnd="url(#arrow-state)" />
      <line x1="400" y1="74" x2="465" y2="54" stroke="#475569" strokeWidth="1.6" markerEnd="url(#arrow-state)" />
      <line x1="133" y1="110" x2="253" y2="162" stroke="#475569" strokeWidth="1.5" markerEnd="url(#arrow-state)" />
      <line x1="256" y1="176" x2="112" y2="112" stroke="#7C3AED" strokeWidth="1.4" strokeDasharray="4 3" markerEnd="url(#arrow-state)" />
      <line x1="374" y1="168" x2="465" y2="164" stroke="#475569" strokeWidth="1.5" markerEnd="url(#arrow-state)" />
      <line x1="400" y1="100" x2="465" y2="148" stroke="#475569" strokeWidth="1.5" markerEnd="url(#arrow-state)" />
      <line x1="328" y1="110" x2="318" y2="143" stroke="#475569" strokeWidth="1.4" markerEnd="url(#arrow-state)" />
      <text x="160" y="164" fontSize="9" fill="#6D28D9">re-queue</text>
      <text x="530" y="106" textAnchor="middle" fontSize="9" fontWeight="600" fill="#BE123C">terminal: no rollback</text>
    </svg>
  );
}

export function VModelDiagram() {
  const boxW = 176;
  const levels = [
    { left: 'Requirements Analysis', right: 'Acceptance Testing (UAT)', lx: 18, rx: 506, y: 22, bgL: '#CCFBF1', strokeL: '#0D9488', txtL: '#0F766E', bgR: '#D1FAE5', strokeR: '#059669', txtR: '#047857' },
    { left: 'System Design (ADR-001)', right: 'System Testing (Playwright)', lx: 58, rx: 466, y: 74, bgL: '#DBEAFE', strokeL: '#2563EB', txtL: '#1D4ED8', bgR: '#E0F2FE', strokeR: '#0284C7', txtR: '#0369A1' },
    { left: 'Module / Pattern Design', right: 'Integration Testing', lx: 98, rx: 426, y: 126, bgL: '#EDE9FE', strokeL: '#7C3AED', txtL: '#6D28D9', bgR: '#FCE7F3', strokeR: '#DB2777', txtR: '#BE185D' },
    { left: 'Pure Domain Specs', right: 'Unit Testing (node:test)', lx: 138, rx: 386, y: 178, bgL: '#FEF3C7', strokeL: '#D97706', txtL: '#B45309', bgR: '#FFE4E6', strokeR: '#E11D48', txtR: '#BE123C' },
  ];

  return (
    <svg viewBox="0 0 700 278" className="w-full h-auto" role="img" aria-label="PulseCare OPD V-Model linking development stages to testing levels">
      {levels.map((lvl) => (
        <g key={lvl.left}>
          <line x1={lvl.lx + boxW} y1={lvl.y + 19} x2={lvl.rx} y2={lvl.y + 19} stroke="#94A3B8" strokeWidth="1.4" strokeDasharray="5 3" />
          <rect x={lvl.lx} y={lvl.y} width={boxW} height="38" rx="8" fill={lvl.bgL} stroke={lvl.strokeL} strokeWidth="1.6" />
          <text x={lvl.lx + boxW / 2} y={lvl.y + 23} textAnchor="middle" fontSize="10.5" fontWeight="700" fill={lvl.txtL}>{lvl.left}</text>
          <rect x={lvl.rx} y={lvl.y} width={boxW} height="38" rx="8" fill={lvl.bgR} stroke={lvl.strokeR} strokeWidth="1.6" />
          <text x={lvl.rx + boxW / 2} y={lvl.y + 23} textAnchor="middle" fontSize="10.5" fontWeight="700" fill={lvl.txtR}>{lvl.right}</text>
        </g>
      ))}
      <path d="M 106 60 L 146 74 M 146 112 L 186 126 M 186 164 L 226 178 M 226 216 L 350 236 L 474 216 M 514 178 L 554 164 M 554 126 L 594 112 M 594 74 L 634 60" fill="none" stroke="#475569" strokeWidth="1.5" />
      <rect x="255" y="232" width="190" height="34" rx="17" fill="#0F172A" />
      <text x="350" y="253" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#99F6E4">TypeScript Implementation</text>
      <text x="106" y="13" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#475569">VERIFICATION (Build Right)</text>
      <text x="594" y="13" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#475569">VALIDATION (Right System)</text>
    </svg>
  );
}
