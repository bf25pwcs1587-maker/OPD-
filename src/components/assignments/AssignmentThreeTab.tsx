import { useState } from 'react';
import { CheckCircle2, ClipboardCheck, Download, ShieldCheck, Target, TestTube2, TrendingUp } from 'lucide-react';
import {
  A3_ACCEPTANCE_CRITERIA,
  A3_ENTRY_EXIT,
  A3_METRICS,
  A3_PRODUCT_RISKS,
  A3_STAGE_PLAN,
  A3_STRATEGY_DECISIONS,
  A3_TEST_CASES,
  A3_TRACEABILITY,
} from '../../data/assignments';
import { VModelDiagram } from './UmlPatternDiagram';

const RISK_PRIORITY_STYLES: Record<'Critical' | 'High' | 'Medium', string> = {
  Critical: 'text-rose-700 dark:text-rose-400 font-bold',
  High: 'text-amber-700 dark:text-amber-400 font-bold',
  Medium: 'text-blue-700 dark:text-blue-400 font-semibold',
};

const TECHNIQUE_FILTERS: Array<'All' | 'EP' | 'BVA' | 'Decision Table' | 'State Transition'> = [
  'All',
  'EP',
  'BVA',
  'Decision Table',
  'State Transition',
];

export function AssignmentThreeTab() {
  const [techFilter, setTechFilter] = useState<'All' | 'EP' | 'BVA' | 'Decision Table' | 'State Transition'>('All');
  const [downloading, setDownloading] = useState(false);
  const [downloadNote, setDownloadNote] = useState('');

  const filteredCases =
    techFilter === 'All'
      ? A3_TEST_CASES
      : A3_TEST_CASES.filter((tc) => tc.technique === techFilter);

  const handleDownloadPdf = async () => {
    setDownloading(true);
    setDownloadNote('');
    try {
      const pdfUrl = '/PulseCare_OPD_Assignment_3_Talha_Mahmood_25PWCS1587.pdf';
      const res = await fetch(pdfUrl);
      if (!res.ok) throw new Error('PDF not found');
      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = 'PulseCare_OPD_Assignment_3_Talha_Mahmood_25PWCS1587.pdf';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.setTimeout(() => URL.revokeObjectURL(blobUrl), 5000);
      setDownloadNote('Download started — check your Downloads folder.');
    } catch {
      setDownloadNote('Could not trigger download here. Use Print / Save PDF above or open the PDF link in a new tab.');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Submission Cover Card */}
      <section className="rounded-2xl bg-gradient-to-r from-[#2563EB] via-[#7C3AED] to-[#0F766E] text-white p-6 shadow-md flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="space-y-2">
          <p className="text-xs font-semibold text-indigo-100 uppercase tracking-wider">
            Assignment #3 — Testing Strategy & Stage-Wise Testing Plan
          </p>
          <h3 className="font-display text-xl sm:text-2xl font-bold">
            PulseCare OPD — Quality Assurance Report
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 text-xs">
            <div className="rounded-xl bg-white/15 border border-white/20 px-3.5 py-2.5 backdrop-blur-xs">
              <p className="text-indigo-100 text-[11px]">Submitted By</p>
              <p className="font-bold text-white text-sm">Talha Mahmood</p>
            </div>
            <div className="rounded-xl bg-white/15 border border-white/20 px-3.5 py-2.5 backdrop-blur-xs">
              <p className="text-indigo-100 text-[11px]">Roll Number</p>
              <p className="font-mono font-bold text-white text-sm">25PWCS1587</p>
            </div>
            <div className="rounded-xl bg-white/15 border border-white/20 px-3.5 py-2.5 backdrop-blur-xs">
              <p className="text-indigo-100 text-[11px]">Submitted To</p>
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
          className="no-print self-start lg:self-center h-11 px-5 rounded-xl bg-white text-[#6D28D9] hover:bg-violet-50 disabled:opacity-75 text-xs font-bold inline-flex items-center gap-2 whitespace-nowrap shrink-0 shadow-sm transition-colors cursor-pointer"
        >
          <Download className="w-4 h-4" />
          <span>{downloading ? 'Preparing PDF...' : 'Download Assignment #3 PDF'}</span>
        </button>
      </section>

      {/* Part A: Testing Strategy Decisions & Risk Matrix */}
      <section className="bg-white dark:bg-[#111A22] border border-slate-200/90 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs">
        <div className="px-6 py-4 border-b border-slate-200/80 dark:border-slate-800 bg-gradient-to-r from-indigo-50/80 via-white to-teal-50/70 dark:from-indigo-950/25 dark:via-[#111A22] dark:to-teal-950/20 flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-500 to-blue-600 text-white flex items-center justify-center shrink-0">
            <Target className="w-4 h-4" />
          </div>
          <div>
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Part A — Testing Strategy Decisions (7 Choices)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Combined risk-based & requirements-based strategy anchored on the Test Pyramid
            </p>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 text-[11px] font-semibold text-slate-500">
                <th className="py-3 px-4">Decision</th>
                <th className="py-3 px-4">Options Considered</th>
                <th className="py-3 px-4">Chosen Approach</th>
                <th className="py-3 px-4">PulseCare OPD Justification</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {A3_STRATEGY_DECISIONS.map((d) => (
                <tr key={d.decision} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
                  <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white whitespace-nowrap">{d.decision}</td>
                  <td className="py-3 px-4 text-slate-500 dark:text-slate-400 min-w-[180px]">{d.options}</td>
                  <td className="py-3 px-4 font-semibold text-teal-700 dark:text-teal-300 min-w-[180px]">{d.chosen}</td>
                  <td className="py-3 px-4 text-slate-600 dark:text-slate-300 min-w-[220px]">{d.justification}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* 7 Product Risks */}
        <div className="border-t border-slate-200/80 dark:border-slate-800">
          <div className="px-6 py-3 bg-rose-50/50 dark:bg-rose-950/15 flex items-center gap-2 border-b border-slate-100 dark:border-slate-800">
            <ShieldCheck className="w-4 h-4 text-rose-600 dark:text-rose-400" />
            <h4 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              Prioritized Product Risk Register (7 Risks)
            </h4>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 text-[11px] font-semibold text-slate-500">
                  <th className="py-2.5 px-4">ID</th>
                  <th className="py-2.5 px-4">Risk Description</th>
                  <th className="py-2.5 px-4">Likelihood</th>
                  <th className="py-2.5 px-4">Impact</th>
                  <th className="py-2.5 px-4">Priority</th>
                  <th className="py-2.5 px-4">Testing Focus</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {A3_PRODUCT_RISKS.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
                    <td className="py-2.5 px-4 font-mono font-bold text-indigo-600 dark:text-indigo-400 whitespace-nowrap">{r.id}</td>
                    <td className="py-2.5 px-4 font-medium text-slate-900 dark:text-white min-w-[200px]">{r.risk}</td>
                    <td className="py-2.5 px-4 text-slate-600 dark:text-slate-300 whitespace-nowrap">{r.likelihood}</td>
                    <td className="py-2.5 px-4 text-slate-600 dark:text-slate-300 whitespace-nowrap">{r.impact}</td>
                    <td className={`py-2.5 px-4 whitespace-nowrap ${RISK_PRIORITY_STYLES[r.priority]}`}>{r.priority}</td>
                    <td className="py-2.5 px-4 text-slate-600 dark:text-slate-300 min-w-[200px]">{r.testingFocus}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Part B: V-Model Diagram & 7-Stage Testing Plan */}
      <section className="bg-white dark:bg-[#111A22] border border-slate-200/90 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs">
        <div className="px-6 py-4 border-b border-slate-200/80 dark:border-slate-800 bg-gradient-to-r from-violet-50/80 via-white to-cyan-50/70 dark:from-violet-950/25 dark:via-[#111A22] dark:to-cyan-950/20 flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-violet-500 to-cyan-600 text-white flex items-center justify-center shrink-0">
            <ClipboardCheck className="w-4 h-4" />
          </div>
          <div>
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Part B — V-Model & Stage-Wise Testing Plan (7 Lifecycle Stages)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Shift-left verification mapping every development stage to its test level
            </p>
          </div>
        </div>
        <div className="p-5 bg-slate-50/40 dark:bg-[#0B1218] border-b border-slate-100 dark:border-slate-800">
          <div className="max-w-3xl mx-auto">
            <VModelDiagram />
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 text-[11px] font-semibold text-slate-500">
                <th className="py-3 px-4">Stage</th>
                <th className="py-3 px-4">Owner</th>
                <th className="py-3 px-4">Activities</th>
                <th className="py-3 px-4">Tool / Technique</th>
                <th className="py-3 px-4">Project Example</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {A3_STAGE_PLAN.map((s) => (
                <tr key={s.stage} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
                  <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white whitespace-nowrap">{s.stage}</td>
                  <td className="py-3 px-4 text-teal-700 dark:text-teal-300 font-medium whitespace-nowrap">{s.owner}</td>
                  <td className="py-3 px-4 text-slate-600 dark:text-slate-300 min-w-[190px]">{s.activities}</td>
                  <td className="py-3 px-4 text-slate-600 dark:text-slate-300 min-w-[150px]">{s.toolOrTechnique}</td>
                  <td className="py-3 px-4 text-slate-700 dark:text-slate-200 min-w-[190px]">{s.example}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Part C: 18 Formal Test Cases + Given-When-Then ACs */}
      <section className="bg-white dark:bg-[#111A22] border border-slate-200/90 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs">
        <div className="px-6 py-4 border-b border-slate-200/80 dark:border-slate-800 bg-gradient-to-r from-emerald-50/80 via-white to-blue-50/60 dark:from-emerald-950/20 dark:via-[#111A22] dark:to-blue-950/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center shrink-0">
              <TestTube2 className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Part C — Formal Test Cases (TC-01 to TC-18)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Executable in <span className="font-mono">src/utils/patterns.test.ts</span> using EP, BVA, Decision Table & State Transition
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 no-print">
            {TECHNIQUE_FILTERS.map((tech) => (
              <button
                key={tech}
                type="button"
                onClick={() => setTechFilter(tech)}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  techFilter === tech
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                {tech}
              </button>
            ))}
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 text-[11px] font-semibold text-slate-500">
                <th className="py-2.5 px-4">ID</th>
                <th className="py-2.5 px-4">Feature</th>
                <th className="py-2.5 px-4">Technique</th>
                <th className="py-2.5 px-4">Input / Action</th>
                <th className="py-2.5 px-4">Expected Result</th>
                <th className="py-2.5 px-4 text-right">Req</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredCases.map((tc) => (
                <tr key={tc.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
                  <td className="py-2.5 px-4 font-mono font-bold text-indigo-600 dark:text-indigo-400 whitespace-nowrap">{tc.id}</td>
                  <td className="py-2.5 px-4 font-medium text-slate-900 dark:text-white whitespace-nowrap">{tc.feature}</td>
                  <td className="py-2.5 px-4 font-semibold text-teal-700 dark:text-teal-300 whitespace-nowrap">{tc.technique}</td>
                  <td className="py-2.5 px-4 text-slate-600 dark:text-slate-300 font-mono text-[11px] min-w-[200px]">{tc.input}</td>
                  <td className="py-2.5 px-4 text-slate-700 dark:text-slate-200 min-w-[200px]">{tc.expected}</td>
                  <td className="py-2.5 px-4 text-right font-mono text-slate-500 dark:text-slate-400 whitespace-nowrap">{tc.reqId}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Given-When-Then Acceptance Criteria */}
        <div className="p-6 border-t border-slate-200/80 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-900/20">
          <h4 className="font-display text-sm font-bold text-slate-900 dark:text-white mb-3">
            Given–When–Then Acceptance Criteria (4 BDD Scenarios)
          </h4>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs leading-relaxed">
            {A3_ACCEPTANCE_CRITERIA.map((ac) => (
              <div
                key={ac.id}
                className="rounded-xl p-4 bg-white dark:bg-[#111A22] border border-slate-200/90 dark:border-slate-800"
              >
                <p className="font-display font-bold text-slate-900 dark:text-white mb-1.5">
                  <span className="font-mono text-emerald-600 dark:text-emerald-400 mr-2">{ac.id}</span>
                  {ac.title}
                </p>
                <p className="text-slate-600 dark:text-slate-300">
                  <strong className="text-indigo-700 dark:text-indigo-300">Given</strong> {ac.given}
                </p>
                <p className="text-slate-600 dark:text-slate-300 mt-0.5">
                  <strong className="text-amber-700 dark:text-amber-300">When</strong> {ac.when}
                </p>
                <p className="text-slate-600 dark:text-slate-300 mt-0.5">
                  <strong className="text-emerald-700 dark:text-emerald-300">Then</strong> {ac.then}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Part D: Requirements Traceability Matrix + Entry/Exit + Metrics */}
      <section className="bg-white dark:bg-[#111A22] border border-slate-200/90 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs">
        <div className="px-6 py-4 border-b border-slate-200/80 dark:border-slate-800 bg-gradient-to-r from-amber-50/70 via-white to-violet-50/60 dark:from-amber-950/20 dark:via-[#111A22] dark:to-violet-950/20 flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-amber-500 to-orange-600 text-white flex items-center justify-center shrink-0">
            <TrendingUp className="w-4 h-4" />
          </div>
          <div>
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Part D — Full Traceability Matrix, Entry/Exit & Metrics
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Note: FR-07 (SMS/Email Reminders) is explicitly marked Deferred with no automated test
            </p>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 text-[11px] font-semibold text-slate-500">
                <th className="py-2.5 px-4">Req ID</th>
                <th className="py-2.5 px-4">Module</th>
                <th className="py-2.5 px-4">Requirement</th>
                <th className="py-2.5 px-4">Linked Test Cases</th>
                <th className="py-2.5 px-4 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {A3_TRACEABILITY.map((row) => (
                <tr
                  key={row.reqId}
                  className={
                    row.status === 'Deferred (No Test)'
                      ? 'bg-amber-50/50 dark:bg-amber-950/15'
                      : 'hover:bg-slate-50/60 dark:hover:bg-slate-800/30'
                  }
                >
                  <td className="py-2.5 px-4 font-mono font-bold text-indigo-600 dark:text-indigo-400 whitespace-nowrap">{row.reqId}</td>
                  <td className="py-2.5 px-4 font-semibold text-slate-900 dark:text-white whitespace-nowrap">{row.module}</td>
                  <td className="py-2.5 px-4 text-slate-600 dark:text-slate-300">{row.description}</td>
                  <td className="py-2.5 px-4 font-mono text-[11px] text-slate-600 dark:text-slate-300">
                    {row.testCases.length > 0 ? row.testCases.join(', ') : '— None (planned v2) —'}
                  </td>
                  <td className="py-2.5 px-4 text-right whitespace-nowrap font-semibold">
                    {row.status === 'Covered' ? (
                      <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Covered
                      </span>
                    ) : (
                      <span className="text-amber-700 dark:text-amber-400">Deferred (No Test)</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="p-6 border-t border-slate-200/80 dark:border-slate-800 grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div>
            <h4 className="font-display text-sm font-bold text-slate-900 dark:text-white mb-3">
              Entry & Exit Criteria
            </h4>
            <div className="space-y-3 text-xs">
              {A3_ENTRY_EXIT.map((e) => (
                <div key={e.level} className="pb-3 border-b border-slate-100 dark:border-slate-800 last:border-b-0 last:pb-0">
                  <p className="font-bold text-slate-900 dark:text-white">{e.level}</p>
                  <p className="text-slate-600 dark:text-slate-300 mt-0.5">
                    <span className="font-semibold text-blue-700 dark:text-blue-300">Entry:</span> {e.entry}
                  </p>
                  <p className="text-slate-600 dark:text-slate-300 mt-0.5">
                    <span className="font-semibold text-emerald-700 dark:text-emerald-400">Exit:</span> {e.exit}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div>
            <h4 className="font-display text-sm font-bold text-slate-900 dark:text-white mb-3">
              Three Quality Metrics
            </h4>
            <div className="space-y-3 text-xs">
              {A3_METRICS.map((m) => (
                <div
                  key={m.name}
                  className="rounded-xl p-3.5 bg-slate-50/80 dark:bg-slate-900/50 border border-slate-200/80 dark:border-slate-800"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <p className="font-bold text-slate-900 dark:text-white">{m.name}</p>
                    <span className="font-mono font-bold text-teal-700 dark:text-teal-300">{m.target}</span>
                  </div>
                  <p className="text-slate-600 dark:text-slate-300 mt-1">{m.why}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
