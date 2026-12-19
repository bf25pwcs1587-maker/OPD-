import { useState } from 'react';
import { AlertTriangle, BookOpen, Code2, Download, GitBranch, Layers, ShieldAlert, Sparkles } from 'lucide-react';
import {
  A2_ADR_001,
  A2_ANTI_PATTERNS,
  A2_ANTICIPATED_ISSUES,
  A2_ARCH_COMPARISON,
  A2_DESIGN_PATTERNS,
  A2_TRENDS,
} from '../../data/assignments';
import { UmlPatternDiagram } from './UmlPatternDiagram';

const PATTERN_CATEGORY_STYLES: Record<'Creational' | 'Structural' | 'Behavioral', string> = {
  Creational: 'text-teal-700 dark:text-teal-300',
  Structural: 'text-blue-700 dark:text-blue-300',
  Behavioral: 'text-violet-700 dark:text-violet-300',
};

const TREND_STYLES: Record<'Adopt Now' | 'Adopt Later' | 'Not Adopt', string> = {
  'Adopt Now': 'text-emerald-700 dark:text-emerald-400',
  'Adopt Later': 'text-amber-700 dark:text-amber-400',
  'Not Adopt': 'text-slate-500 dark:text-slate-400',
};

export function AssignmentTwoTab() {
  const [activePatternId, setActivePatternId] = useState(A2_DESIGN_PATTERNS[0].id);
  const [downloading, setDownloading] = useState(false);
  const [downloadNote, setDownloadNote] = useState('');
  const selectedPattern =
    A2_DESIGN_PATTERNS.find((p) => p.id === activePatternId) ?? A2_DESIGN_PATTERNS[0];

  const handleDownloadPdf = async () => {
    setDownloading(true);
    setDownloadNote('');
    try {
      const pdfUrl = '/PulseCare_OPD_Assignment_2_Talha_Mahmood_25PWCS1587.pdf';
      const res = await fetch(pdfUrl);
      if (!res.ok) throw new Error('PDF not found');
      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = 'PulseCare_OPD_Assignment_2_Talha_Mahmood_25PWCS1587.pdf';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.setTimeout(() => URL.revokeObjectURL(blobUrl), 5000);
      setDownloadNote('Download started — check your Downloads folder.');
    } catch {
      setDownloadNote('Could not trigger download here. Use Print / Save PDF above or open the app in a new tab.');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Submission Cover Card */}
      <section className="rounded-2xl bg-gradient-to-r from-[#0F766E] via-[#2563EB] to-[#7C3AED] text-white p-6 shadow-md flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="space-y-2">
          <p className="text-xs font-semibold text-teal-100 uppercase tracking-wider">
            Assignment #2 — Architecture, Design Patterns & Implementation Playbook
          </p>
          <h3 className="font-display text-xl sm:text-2xl font-bold">
            PulseCare OPD — Software Design Report
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 text-xs">
            <div className="rounded-xl bg-white/15 border border-white/20 px-3.5 py-2.5 backdrop-blur-xs">
              <p className="text-teal-100 text-[11px]">Submitted By</p>
              <p className="font-bold text-white text-sm">Talha Mahmood</p>
            </div>
            <div className="rounded-xl bg-white/15 border border-white/20 px-3.5 py-2.5 backdrop-blur-xs">
              <p className="text-teal-100 text-[11px]">Roll Number</p>
              <p className="font-mono font-bold text-white text-sm">25PWCS1587</p>
            </div>
            <div className="rounded-xl bg-white/15 border border-white/20 px-3.5 py-2.5 backdrop-blur-xs">
              <p className="text-teal-100 text-[11px]">Submitted To</p>
              <p className="font-bold text-white text-sm">Mam Aisha Javed</p>
            </div>
          </div>
          {downloadNote && (
            <p role="status" className="text-xs font-medium text-teal-100 pt-1">
              {downloadNote}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={handleDownloadPdf}
          disabled={downloading}
          className="no-print self-start lg:self-center h-11 px-5 rounded-xl bg-white text-[#0F766E] hover:bg-teal-50 disabled:opacity-75 text-xs font-bold inline-flex items-center gap-2 whitespace-nowrap shrink-0 shadow-sm transition-colors cursor-pointer"
        >
          <Download className="w-4 h-4" />
          <span>{downloading ? 'Preparing PDF...' : 'Download Assignment #2 PDF'}</span>
        </button>
      </section>

      {/* Part A: Architectural Pattern & ADR-001 */}
      <section className="bg-white dark:bg-[#111A22] border border-slate-200/90 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs">
        <div className="px-6 py-4 border-b border-slate-200/80 dark:border-slate-800 bg-gradient-to-r from-teal-50/80 via-white to-blue-50/70 dark:from-teal-950/25 dark:via-[#111A22] dark:to-blue-950/20 flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-teal-500 to-cyan-600 text-white flex items-center justify-center shrink-0">
            <Layers className="w-4 h-4" />
          </div>
          <div>
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Part A — Architectural Pattern Comparison
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Three evaluated candidates tailored to PulseCare OPD quality requirements
            </p>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 text-[11px] font-semibold text-slate-500">
                <th className="py-3 px-4">Pattern</th>
                <th className="py-3 px-4">Strengths for PulseCare OPD</th>
                <th className="py-3 px-4">Weaknesses / Trade-offs</th>
                <th className="py-3 px-4">Fit Verdict</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {A2_ARCH_COMPARISON.map((row, idx) => (
                <tr
                  key={row.pattern}
                  className={
                    idx === 0
                      ? 'bg-teal-50/40 dark:bg-teal-950/15'
                      : 'hover:bg-slate-50/60 dark:hover:bg-slate-800/30'
                  }
                >
                  <td className="py-3.5 px-4 font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                    {row.pattern}
                  </td>
                  <td className="py-3.5 px-4 text-slate-600 dark:text-slate-300 leading-relaxed min-w-[200px]">
                    {row.strengths}
                  </td>
                  <td className="py-3.5 px-4 text-slate-600 dark:text-slate-300 leading-relaxed min-w-[200px]">
                    {row.weaknesses}
                  </td>
                  <td className="py-3.5 px-4 text-slate-700 dark:text-slate-200 font-medium min-w-[180px]">
                    {row.fit}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* ADR-001 */}
        <div className="p-6 border-t border-slate-200/80 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-900/20">
          <div className="flex flex-wrap items-center gap-2 mb-3">
            <span className="font-mono text-xs font-bold text-indigo-600 dark:text-indigo-400">
              {A2_ADR_001.id}
            </span>
            <h4 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              {A2_ADR_001.title}
            </h4>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs leading-relaxed">
            <div>
              <p className="font-semibold text-slate-900 dark:text-white mb-1">Context</p>
              <p className="text-slate-600 dark:text-slate-300">{A2_ADR_001.context}</p>
            </div>
            <div>
              <p className="font-semibold text-slate-900 dark:text-white mb-1">Options Considered</p>
              <ul className="list-disc list-inside text-slate-600 dark:text-slate-300 space-y-0.5">
                {A2_ADR_001.options.map((opt) => (
                  <li key={opt}>{opt}</li>
                ))}
              </ul>
            </div>
            <div>
              <p className="font-semibold text-teal-700 dark:text-teal-300 mb-1">Decision</p>
              <p className="text-slate-700 dark:text-slate-200">{A2_ADR_001.decision}</p>
            </div>
            <div>
              <p className="font-semibold text-slate-900 dark:text-white mb-1">Consequences</p>
              <p className="text-slate-600 dark:text-slate-300">{A2_ADR_001.consequences}</p>
            </div>
          </div>
        </div>
      </section>

      {/* Part B: Interactive 5 Design Patterns + UML Class Diagrams */}
      <section className="bg-white dark:bg-[#111A22] border border-slate-200/90 dark:border-slate-800 rounded-2xl p-6 shadow-xs space-y-5">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-500 to-indigo-600 text-white flex items-center justify-center shrink-0">
            <Code2 className="w-4 h-4" />
          </div>
          <div>
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Part B — Five Implemented Design Patterns & UML Diagrams
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Select any pattern to inspect its real project classes, UML diagram, and rejected alternative
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 no-print">
          {A2_DESIGN_PATTERNS.map((pat) => {
            const active = pat.id === selectedPattern.id;
            return (
              <button
                key={pat.id}
                type="button"
                onClick={() => setActivePatternId(pat.id)}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-all border ${
                  active
                    ? 'bg-gradient-to-r from-[#0F766E] to-[#2563EB] text-white border-transparent shadow-sm'
                    : 'bg-slate-50 dark:bg-slate-900/50 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-teal-400'
                }`}
              >
                {pat.name}
              </button>
            );
          })}
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-[#0B1218] p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <span className="font-mono text-xs font-bold text-indigo-600 dark:text-indigo-400 mr-2">
                {selectedPattern.id}
              </span>
              <h4 className="inline font-display text-base font-bold text-slate-900 dark:text-white">
                {selectedPattern.name}
              </h4>
            </div>
            <span className={`text-xs font-semibold ${PATTERN_CATEGORY_STYLES[selectedPattern.category]}`}>
              {selectedPattern.category} Pattern · <span className="font-mono">{selectedPattern.filePath}</span>
            </span>
          </div>

          <div className="bg-white dark:bg-[#111A22] rounded-lg border border-slate-200/80 dark:border-slate-800 p-3 overflow-x-auto">
            <UmlPatternDiagram type={selectedPattern.umlType} />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs leading-relaxed">
            <div>
              <p className="font-semibold text-slate-900 dark:text-white mb-1">Project Problem Solved</p>
              <p className="text-slate-600 dark:text-slate-300">{selectedPattern.problemSolved}</p>
            </div>
            <div>
              <p className="font-semibold text-rose-700 dark:text-rose-400 mb-1">Rejected Alternative & Why</p>
              <p className="text-slate-600 dark:text-slate-300">{selectedPattern.rejectedAlternative}</p>
            </div>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            <span className="font-semibold text-slate-700 dark:text-slate-200">Classes / Symbols:</span>{' '}
            <span className="font-mono">{selectedPattern.realClasses.join(', ')}</span>
          </p>
        </div>

        {/* Two Anti-Patterns Avoided */}
        <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2 mb-3">
            <ShieldAlert className="w-4 h-4 text-rose-600 dark:text-rose-400" />
            <h4 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              Two Anti-Patterns Actively Avoided
            </h4>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            {A2_ANTI_PATTERNS.map((ap) => (
              <div
                key={ap.name}
                className="rounded-xl p-4 bg-rose-50/50 dark:bg-rose-950/15 border border-rose-200/70 dark:border-rose-900/40"
              >
                <p className="font-display font-bold text-rose-800 dark:text-rose-300 mb-1">{ap.name}</p>
                <p className="text-slate-600 dark:text-slate-300 leading-relaxed mb-2">
                  <span className="font-semibold text-slate-800 dark:text-slate-100">Risk:</span> {ap.risk}
                </p>
                <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                  <span className="font-semibold text-emerald-700 dark:text-emerald-400">Prevention:</span> {ap.howAvoided}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Part C: Implementation Playbook & Anticipated Issues */}
      <section className="bg-white dark:bg-[#111A22] border border-slate-200/90 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs">
        <div className="px-6 py-4 border-b border-slate-200/80 dark:border-slate-800 bg-gradient-to-r from-violet-50/80 via-white to-amber-50/60 dark:from-violet-950/25 dark:via-[#111A22] dark:to-amber-950/15 flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-violet-500 to-fuchsia-600 text-white flex items-center justify-center shrink-0">
            <GitBranch className="w-4 h-4" />
          </div>
          <div>
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Part C — Implementation Playbook & Anticipated Issues
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Coding standard, Git workflow, and 6 risks across all 5 engineering categories
            </p>
          </div>
        </div>

        <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-5 border-b border-slate-100 dark:border-slate-800 text-xs leading-relaxed">
          <div className="rounded-xl p-4 bg-indigo-50/50 dark:bg-indigo-950/15 border border-indigo-200/60 dark:border-indigo-900/40">
            <p className="font-display font-bold text-indigo-800 dark:text-indigo-300 mb-1.5 flex items-center gap-1.5">
              <BookOpen className="w-3.5 h-3.5" /> Coding Standard
            </p>
            <p className="text-slate-700 dark:text-slate-300">
              <strong>TypeScript Strict Mode + ESLint / Airbnb React Naming</strong>: PascalCase components and types, camelCase functions, UPPER_SNAKE_CASE constants, pure side-effect-free logic inside <span className="font-mono">src/utils/</span>, and zero <span className="font-mono">any</span> escapes.
            </p>
          </div>
          <div className="rounded-xl p-4 bg-teal-50/50 dark:bg-teal-950/15 border border-teal-200/60 dark:border-teal-900/40">
            <p className="font-display font-bold text-teal-800 dark:text-teal-300 mb-1.5 flex items-center gap-1.5">
              <GitBranch className="w-3.5 h-3.5" /> Version Control Workflow (GitHub Flow)
            </p>
            <p className="text-slate-700 dark:text-slate-300">
              Short-lived branches (<span className="font-mono">feat/queue-strategy</span>, <span className="font-mono">fix/login-lockout</span>), <strong>Conventional Commits</strong> (<span className="font-mono">feat:</span>, <span className="font-mono">fix:</span>, <span className="font-mono">test:</span>), and PR review by Talha Mahmood or Anum after <span className="font-mono">tsc --noEmit</span> and unit tests pass.
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 text-[11px] font-semibold text-slate-500">
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4">Anticipated Issue</th>
                <th className="py-3 px-4">Likely Cause</th>
                <th className="py-3 px-4">Impact</th>
                <th className="py-3 px-4">Preventive Practice</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {A2_ANTICIPATED_ISSUES.map((item) => (
                <tr key={item.issue} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
                  <td className="py-3 px-4 font-semibold text-violet-700 dark:text-violet-300 whitespace-nowrap">
                    <span className="inline-flex items-center gap-1">
                      <AlertTriangle className="w-3 h-3 shrink-0" />
                      {item.category}
                    </span>
                  </td>
                  <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white min-w-[160px]">{item.issue}</td>
                  <td className="py-3 px-4 text-slate-600 dark:text-slate-300 min-w-[150px]">{item.cause}</td>
                  <td className="py-3 px-4 text-slate-600 dark:text-slate-300 min-w-[150px]">{item.impact}</td>
                  <td className="py-3 px-4 text-emerald-800 dark:text-emerald-300 min-w-[190px]">{item.prevention}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Part D: Current Implementation Trends */}
      <section className="bg-white dark:bg-[#111A22] border border-slate-200/90 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs">
        <div className="px-6 py-4 border-b border-slate-200/80 dark:border-slate-800 bg-gradient-to-r from-emerald-50/70 via-white to-cyan-50/60 dark:from-emerald-950/20 dark:via-[#111A22] dark:to-cyan-950/20 flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center shrink-0">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Part D — Evaluation of Current Implementation Trends
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Three adopted immediately, one deferred, one intentionally not adopted
            </p>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 text-[11px] font-semibold text-slate-500">
                <th className="py-3 px-4">Trend</th>
                <th className="py-3 px-4">What It Is</th>
                <th className="py-3 px-4">Decision</th>
                <th className="py-3 px-4">PulseCare OPD Justification</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {A2_TRENDS.map((t) => (
                <tr key={t.trend} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
                  <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white whitespace-nowrap">{t.trend}</td>
                  <td className="py-3 px-4 text-slate-600 dark:text-slate-300 min-w-[200px]">{t.whatItIs}</td>
                  <td className={`py-3 px-4 font-bold whitespace-nowrap ${TREND_STYLES[t.decision]}`}>{t.decision}</td>
                  <td className="py-3 px-4 text-slate-600 dark:text-slate-300 min-w-[220px]">{t.reason}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
