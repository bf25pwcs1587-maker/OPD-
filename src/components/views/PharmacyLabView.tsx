import { useState } from 'react';
import { FlaskConical, Pill, Plus } from 'lucide-react';
import { useOpd } from '../../store/opdStore';
import { formatCurrency, formatShortDate } from '../../utils/clinical';
import { canPerformAction } from '../../utils/security';

export function PharmacyLabView() {
  const { db, session, dispensePrescription, restockPharmacyItem, updateLabOrder } = useOpd();
  const [tab, setTab] = useState<'rx' | 'stock' | 'lab'>('rx');
  const [labDrafts, setLabDrafts] = useState<Record<string, string>>({});

  if (!db || !session) return null;
  const canDispense = canPerformAction(session.role, 'dispense_rx');
  const canLab = canPerformAction(session.role, 'update_lab');

  const pendingRx = db.consultations.filter((c) => c.prescriptionStatus === 'pending').length;
  const lowStock = db.pharmacyStock.filter((s) => s.stockQty <= s.reorderLevel).length;
  const pendingLabs = db.labOrders.filter((l) => l.status !== 'completed').length;

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
          Pharmacy & Diagnostics Lab
        </h2>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
          {pendingRx} prescription(s) pending · {lowStock} low-stock item(s) · {pendingLabs} open lab order(s)
        </p>
      </div>

      {/* Segmented View Tabs */}
      <div className="inline-flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800/70 rounded-lg overflow-x-auto">
        <button
          type="button"
          onClick={() => setTab('rx')}
          className={`px-3.5 py-2 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
            tab === 'rx'
              ? 'bg-white dark:bg-[#111A1E] text-slate-900 dark:text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          Dispensing Queue ({pendingRx})
        </button>
        <button
          type="button"
          onClick={() => setTab('stock')}
          className={`px-3.5 py-2 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
            tab === 'stock'
              ? 'bg-white dark:bg-[#111A1E] text-slate-900 dark:text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          Medicine Stock ({db.pharmacyStock.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('lab')}
          className={`px-3.5 py-2 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
            tab === 'lab'
              ? 'bg-white dark:bg-[#111A1E] text-slate-900 dark:text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          Lab Orders ({db.labOrders.length})
        </button>
      </div>

      {/* Tab 1: Prescriptions Dispensing */}
      {tab === 'rx' && (
        <div className="space-y-4">
          {db.consultations.length === 0 ? (
            <div className="bg-white dark:bg-[#111A1E] border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center">
              <Pill className="w-8 h-8 text-slate-300 mx-auto mb-2" />
              <p className="text-sm text-slate-600 dark:text-slate-400">No prescriptions issued yet.</p>
            </div>
          ) : (
            db.consultations.map((con) => (
              <article
                key={con.id}
                className="bg-white dark:bg-[#111A1E] border border-slate-200 dark:border-slate-800 rounded-xl p-5"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
                  <div>
                    <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                      {con.patientName} <span className="font-mono text-xs font-normal text-slate-500">({con.mrn})</span>
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {con.doctorName} · {con.diagnosis} · {formatShortDate(con.createdAt)}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span
                      className={`text-xs font-semibold ${
                        con.prescriptionStatus === 'dispensed'
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-amber-700 dark:text-amber-400'
                      }`}
                    >
                      {con.prescriptionStatus === 'dispensed' ? 'Dispensed' : 'Pending Dispensing'}
                    </span>
                    {canDispense && con.prescriptionStatus === 'pending' && (
                      <button
                        type="button"
                        onClick={() => dispensePrescription(con.id)}
                        className="h-9 px-4 rounded-lg bg-[#0B6E69] hover:bg-[#085652] text-white text-xs font-semibold"
                      >
                        Mark Dispensed
                      </button>
                    )}
                  </div>
                </div>
                <ul className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  {con.medications.map((m) => (
                    <li key={m.id} className="py-2 px-3 rounded-lg bg-slate-50 dark:bg-slate-900/40 flex justify-between gap-3">
                      <span>
                        <strong className="text-slate-900 dark:text-white">{m.name} {m.dosage}</strong>
                        <span className="block text-slate-500">{m.frequency} · {m.duration}</span>
                      </span>
                      <span className="font-mono text-slate-700 dark:text-slate-300 tabular-nums shrink-0">×{m.quantity}</span>
                    </li>
                  ))}
                </ul>
              </article>
            ))
          )}
        </div>
      )}

      {/* Tab 2: Medicine Inventory */}
      {tab === 'stock' && (
        <div className="bg-white dark:bg-[#111A1E] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-4">Medicine</th>
                  <th className="py-3 px-4 hidden sm:table-cell">Category</th>
                  <th className="py-3 px-4 text-right">Stock Qty</th>
                  <th className="py-3 px-4 hidden md:table-cell text-right">Unit Price</th>
                  <th className="py-3 px-4 hidden lg:table-cell">Expiry</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                {db.pharmacyStock.map((item) => {
                  const isLow = item.stockQty <= item.reorderLevel;
                  return (
                    <tr key={item.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                      <td className="py-3.5 px-4">
                        <p className="font-semibold text-slate-900 dark:text-white">{item.name} <span className="font-normal text-xs text-slate-500">{item.strength}</span></p>
                      </td>
                      <td className="py-3.5 px-4 hidden sm:table-cell text-xs text-slate-600 dark:text-slate-400">
                        {item.category}
                      </td>
                      <td className={`py-3.5 px-4 text-right font-mono text-xs tabular-nums whitespace-nowrap ${isLow ? 'text-red-700 dark:text-red-400 font-semibold' : 'text-slate-800 dark:text-slate-200'}`}>
                        {item.stockQty}{isLow ? ' (Low)' : ''}
                      </td>
                      <td className="py-3.5 px-4 hidden md:table-cell text-right font-mono text-xs text-slate-700 dark:text-slate-300 tabular-nums">
                        {formatCurrency(item.unitPrice)}
                      </td>
                      <td className="py-3.5 px-4 hidden lg:table-cell font-mono text-xs text-slate-500 tabular-nums">
                        {item.expiryDate}
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        {canDispense && (
                          <button
                            type="button"
                            onClick={() => restockPharmacyItem(item.id, 50)}
                            className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium inline-flex items-center gap-1 hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>+50</span>
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 3: Lab Orders */}
      {tab === 'lab' && (
        <div className="space-y-3">
          {db.labOrders.length === 0 ? (
            <div className="bg-white dark:bg-[#111A1E] border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center">
              <FlaskConical className="w-8 h-8 text-slate-300 mx-auto mb-2" />
              <p className="text-sm text-slate-600 dark:text-slate-400">No lab orders queued.</p>
            </div>
          ) : (
            db.labOrders.map((order) => (
              <div
                key={order.id}
                className="bg-white dark:bg-[#111A1E] border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="min-w-0">
                  <p className="font-display text-sm font-bold text-slate-900 dark:text-white">
                    {order.testName}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {order.patientName} (<span className="font-mono">{order.mrn}</span>) · {order.category} · Ref: {order.referenceRange}
                  </p>
                  {order.result && (
                    <p className="text-xs font-mono text-[#0B6E69] dark:text-[#6EE7DF] mt-2">
                      Result: {order.result}
                    </p>
                  )}
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 mr-2 whitespace-nowrap">
                    {order.status === 'completed' ? 'Completed' : order.status === 'in_progress' ? 'In progress' : 'Ordered'}
                  </span>
                  {canLab && order.status !== 'completed' && (
                    <>
                      <input
                        type="text"
                        value={labDrafts[order.id] ?? ''}
                        onChange={(e) => setLabDrafts((prev) => ({ ...prev, [order.id]: e.target.value }))}
                        placeholder="Enter finding / result"
                        aria-label={`Result for ${order.testName}`}
                        className="h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1215] text-xs sm:w-48"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const val = (labDrafts[order.id] ?? '').trim() || 'Within normal reference range';
                          updateLabOrder(order.id, 'completed', val);
                        }}
                        className="h-9 px-3.5 rounded-lg bg-[#0B6E69] hover:bg-[#085652] text-white text-xs font-semibold whitespace-nowrap"
                      >
                        Publish Result
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
