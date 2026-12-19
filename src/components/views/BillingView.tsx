import { useMemo, useState } from 'react';
import { CreditCard, Printer, ReceiptText, X } from 'lucide-react';
import { useOpd } from '../../store/opdStore';
import type { Invoice, PaymentMethod } from '../../types/opd';
import { formatCurrency, formatShortDate } from '../../utils/clinical';
import { canPerformAction } from '../../utils/security';

const STATUS_STYLE: Record<Invoice['status'], string> = {
  paid: 'text-emerald-700 dark:text-emerald-400 font-semibold',
  partial: 'text-amber-700 dark:text-amber-400 font-semibold',
  unpaid: 'text-red-700 dark:text-red-400 font-semibold',
  refunded: 'text-slate-500',
};

export function BillingView() {
  const { db, session, collectPayment } = useOpd();
  const [filter, setFilter] = useState<'all' | 'unpaid' | 'paid'>('all');
  const [payingInvoice, setPayingInvoice] = useState<Invoice | null>(null);
  const [receiptInvoice, setReceiptInvoice] = useState<Invoice | null>(null);
  const [method, setMethod] = useState<PaymentMethod>('cash');

  const visibleInvoices = useMemo(() => {
    if (!db || !session) return [];
    const isPatient = session.role === 'patient';
    return db.invoices.filter((inv) => {
      if (isPatient && inv.patientId !== session.linkedPatientId) return false;
      if (filter === 'unpaid' && inv.status === 'paid') return false;
      if (filter === 'paid' && inv.status !== 'paid') return false;
      return true;
    });
  }, [db, session, filter]);

  if (!db || !session) return null;
  const canCollect = canPerformAction(session.role, 'collect_payment');

  const totalCollected = visibleInvoices.reduce((s, i) => s + i.amountPaid, 0);
  const totalOutstanding = visibleInvoices.reduce((s, i) => s + Math.max(0, i.totalAmount - i.amountPaid), 0);

  function handleConfirmPayment() {
    if (!payingInvoice) return;
    const res = collectPayment(payingInvoice.id, method);
    if (res.ok) {
      const updated = db!.invoices.find((i) => i.id === payingInvoice.id);
      if (updated) {
        setReceiptInvoice({
          ...updated,
          amountPaid: updated.totalAmount,
          status: 'paid',
          paymentMethod: method,
          paidAt: new Date().toISOString(),
        });
      }
      setPayingInvoice(null);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            Billing & Invoices
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
            Automatic itemized invoices generated from consultations, pharmacy, and lab orders.
          </p>
        </div>
      </div>

      {/* Colorful Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-gradient-to-br from-blue-50 to-indigo-50/60 dark:from-[#101829] dark:to-[#111A22] border border-blue-200/80 dark:border-blue-900/50 rounded-2xl p-5">
          <p className="text-xs font-semibold text-blue-800 dark:text-blue-300">Invoices in View</p>
          <p className="font-mono text-2xl font-bold text-slate-900 dark:text-white tabular-nums mt-1">
            {visibleInvoices.length}
          </p>
        </div>
        <div className="bg-gradient-to-br from-emerald-50 to-teal-50/60 dark:from-[#0D1E1A] dark:to-[#111A22] border border-emerald-200/80 dark:border-emerald-900/50 rounded-2xl p-5">
          <p className="text-xs font-semibold text-emerald-800 dark:text-emerald-300">Collected Amount</p>
          <p className="font-mono text-2xl font-bold text-emerald-700 dark:text-emerald-300 tabular-nums mt-1">
            {formatCurrency(totalCollected)}
          </p>
        </div>
        <div className="bg-gradient-to-br from-rose-50 to-pink-50/60 dark:from-[#1F1218] dark:to-[#111A22] border border-rose-200/80 dark:border-rose-900/50 rounded-2xl p-5">
          <p className="text-xs font-semibold text-rose-800 dark:text-rose-300">Outstanding Balance</p>
          <p className="font-mono text-2xl font-bold text-rose-700 dark:text-rose-300 tabular-nums mt-1">
            {formatCurrency(totalOutstanding)}
          </p>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="inline-flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800/70 rounded-lg">
        {(['all', 'unpaid', 'paid'] as const).map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setFilter(f)}
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
              filter === f
                ? 'bg-white dark:bg-[#111A1E] text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {f === 'all' ? 'All Invoices' : f === 'unpaid' ? 'Pending Payment' : 'Paid'}
          </button>
        ))}
      </div>

      {/* Invoices Table */}
      <div className="bg-white dark:bg-[#111A1E] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        {visibleInvoices.length === 0 ? (
          <div className="p-12 text-center">
            <ReceiptText className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">No invoices found</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-4">Invoice #</th>
                  <th className="py-3 px-4">Patient</th>
                  <th className="py-3 px-4 hidden md:table-cell">Issued</th>
                  <th className="py-3 px-4 text-right">Total</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                {visibleInvoices.map((inv) => (
                  <tr key={inv.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                    <td className="py-3.5 px-4 font-mono text-xs font-semibold text-slate-900 dark:text-white tabular-nums whitespace-nowrap">
                      {inv.invoiceNumber}
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="font-semibold text-slate-900 dark:text-white">{inv.patientName}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        <span className="font-mono">{inv.mrn}</span> · {inv.items.length} line item(s)
                      </p>
                    </td>
                    <td className="py-3.5 px-4 hidden md:table-cell font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
                      {formatShortDate(inv.issuedAt)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono text-xs font-semibold text-slate-900 dark:text-white tabular-nums whitespace-nowrap">
                      {formatCurrency(inv.totalAmount)}
                    </td>
                    <td className={`py-3.5 px-4 text-xs whitespace-nowrap ${STATUS_STYLE[inv.status]}`}>
                      {inv.status[0].toUpperCase() + inv.status.slice(1)}
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        {canCollect && inv.status !== 'paid' && (
                          <button
                            type="button"
                            onClick={() => {
                              setMethod('cash');
                              setPayingInvoice(inv);
                            }}
                            className="h-8 px-3 rounded-lg bg-[#0B6E69] hover:bg-[#085652] text-white text-xs font-medium inline-flex items-center gap-1"
                          >
                            <CreditCard className="w-3.5 h-3.5" />
                            <span>Collect</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setReceiptInvoice(inv)}
                          className="h-8 px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          Receipt
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Collect Payment Modal */}
      {payingInvoice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Collect payment">
          <div className="absolute inset-0 bg-slate-950/50 backdrop-blur-xs" onClick={() => setPayingInvoice(null)} />
          <div className="relative w-full max-w-md bg-white dark:bg-[#111A1E] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">Collect Payment</h3>
              <button
                type="button"
                onClick={() => setPayingInvoice(null)}
                aria-label="Close modal"
                className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              {payingInvoice.invoiceNumber} · <strong>{payingInvoice.patientName}</strong>
            </p>
            <div className="my-4 p-4 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 flex items-baseline justify-between">
              <span className="text-xs text-slate-500">Amount Due</span>
              <span className="font-mono text-2xl font-bold text-[#0B6E69] dark:text-[#6EE7DF] tabular-nums">
                {formatCurrency(payingInvoice.totalAmount - payingInvoice.amountPaid)}
              </span>
            </div>
            <div>
              <label htmlFor="pay-method" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Payment Method
              </label>
              <select
                id="pay-method"
                value={method}
                onChange={(e) => setMethod(e.target.value as PaymentMethod)}
                className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1215] text-sm"
              >
                <option value="cash">Cash Counter</option>
                <option value="card">Debit / Credit Card</option>
                <option value="bank_transfer">Bank Transfer</option>
                <option value="mobile_wallet">Mobile Wallet (JazzCash / Easypaisa)</option>
              </select>
            </div>
            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPayingInvoice(null)}
                className="h-10 px-4 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmPayment}
                className="h-10 px-5 rounded-lg bg-[#0B6E69] hover:bg-[#085652] text-white text-xs font-semibold"
              >
                Confirm Payment
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Printable Receipt Modal */}
      {receiptInvoice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Invoice receipt">
          <div className="absolute inset-0 bg-slate-950/50 backdrop-blur-xs no-print" onClick={() => setReceiptInvoice(null)} />
          <div className="relative w-full max-w-lg bg-white dark:bg-[#111A1E] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-2xl">
            <div className="flex items-start justify-between pb-4 border-b border-slate-200 dark:border-slate-800">
              <div>
                <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">PulseCare OPD Receipt</h3>
                <p className="font-mono text-xs text-slate-500">{receiptInvoice.invoiceNumber}</p>
              </div>
              <button
                type="button"
                onClick={() => setReceiptInvoice(null)}
                aria-label="Close receipt"
                className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 no-print"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="py-3 text-xs grid grid-cols-2 gap-2 border-b border-slate-200 dark:border-slate-800">
              <div><span className="text-slate-500">Patient:</span> <strong>{receiptInvoice.patientName}</strong></div>
              <div className="text-right"><span className="text-slate-500">MRN:</span> <span className="font-mono">{receiptInvoice.mrn}</span></div>
              <div><span className="text-slate-500">Physician:</span> {receiptInvoice.doctorName}</div>
              <div className="text-right"><span className="text-slate-500">Status:</span> <strong className="uppercase">{receiptInvoice.status}</strong></div>
            </div>

            <ul className="py-3 divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {receiptInvoice.items.map((item, idx) => (
                <li key={idx} className="py-2 flex justify-between gap-4">
                  <span>{item.description}</span>
                  <span className="font-mono tabular-nums">{formatCurrency(item.quantity * item.unitPrice)}</span>
                </li>
              ))}
            </ul>

            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-1 text-xs">
              <div className="flex justify-between text-slate-500">
                <span>Subtotal</span>
                <span className="font-mono tabular-nums">{formatCurrency(receiptInvoice.subtotal)}</span>
              </div>
              {receiptInvoice.discountPercent > 0 && (
                <div className="flex justify-between text-slate-500">
                  <span>Discount ({receiptInvoice.discountPercent}%)</span>
                  <span className="font-mono tabular-nums">-{formatCurrency(receiptInvoice.subtotal - receiptInvoice.totalAmount)}</span>
                </div>
              )}
              <div className="flex justify-between text-sm font-bold text-slate-900 dark:text-white pt-1">
                <span>Total</span>
                <span className="font-mono tabular-nums">{formatCurrency(receiptInvoice.totalAmount)}</span>
              </div>
              {receiptInvoice.paymentMethod && (
                <p className="text-[11px] text-slate-500 pt-1">
                  Paid via {receiptInvoice.paymentMethod.replace('_', ' ')} · {receiptInvoice.paidAt ? formatShortDate(receiptInvoice.paidAt) : ''}
                </p>
              )}
            </div>

            <div className="mt-5 flex justify-end gap-2 no-print">
              <button
                type="button"
                onClick={() => window.print()}
                className="h-9 px-4 rounded-lg bg-[#0B6E69] text-white text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print Receipt</span>
              </button>
              <button
                type="button"
                onClick={() => setReceiptInvoice(null)}
                className="h-9 px-4 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
