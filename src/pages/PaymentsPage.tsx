import React, { useState } from 'react';
import { Lock } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatNaira } from '../data/seed';
import { PortalLayout } from '../components/PortalLayout';

type MethodTab = 'Paystack Card' | 'Bank Transfer' | 'USSD';

export function PaymentsPage() {
  const {
    quotations,
    receipts,
    pendingQuoteForPayment,
    approveAndPayOrder,
    navigate,
  } = useApp();

  const [method, setMethod] = useState<MethodTab>('Paystack Card');
  const [cardNumber, setCardNumber] = useState('');
  const [expiry, setExpiry] = useState('');
  const [cvv, setCvv] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);

  const pendingQuote =
    quotations.find(
      (q) => q.id === pendingQuoteForPayment && q.status === 'Awaiting Approval'
    ) ?? quotations.find((q) => q.status === 'Awaiting Approval');

  const handlePay = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingQuote) return;
    if (method === 'Paystack Card') {
      const digits = cardNumber.replace(/\s+/g, '');
      if (digits.length < 12) {
        setFormError('Enter a valid card number (at least 12 digits) to continue.');
        return;
      }
      if (!expiry.trim() || cvv.trim().length < 3) {
        setFormError('Please provide both expiry date and 3-digit CVV.');
        return;
      }
    }
    setFormError(null);
    setProcessing(true);
    window.setTimeout(() => {
      approveAndPayOrder({
        orderId: pendingQuote.orderId,
        quoteId: pendingQuote.id,
        method,
        amount: pendingQuote.amount,
      });
      setProcessing(false);
      navigate('order-tracking', { orderId: pendingQuote.orderId });
    }, 450);
  };

  return (
    <PortalLayout title="Payments & Digital Receipts">
      <div className="max-w-5xl flex flex-col gap-8">
        {/* Paystack Checkout */}
        {pendingQuote ? (
          <section className="bg-surface-container-lowest border border-outline-variant rounded-2xl p-6 md:p-8 grid grid-cols-1 md:grid-cols-12 gap-8">
            <form onSubmit={handlePay} className="md:col-span-7 flex flex-col gap-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-headline text-2xl font-bold text-on-surface">
                  Paystack Secure Checkout
                </h2>
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-success whitespace-nowrap">
                  <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>256-bit SSL</span>
                </span>
              </div>

              <div className="flex flex-wrap gap-2" role="group" aria-label="Payment method">
                {(['Paystack Card', 'Bank Transfer', 'USSD'] as MethodTab[]).map((tab) => {
                  const active = method === tab;
                  const label = tab === 'Paystack Card' ? 'Debit Card' : tab;
                  return (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => {
                        setMethod(tab);
                        setFormError(null);
                      }}
                      className={`px-4 py-2 rounded-[10px] text-xs font-semibold border whitespace-nowrap transition-colors ${
                        active
                          ? 'bg-secondary-container text-on-secondary-container border-brand-sky'
                          : 'bg-surface-container-low text-on-surface-variant border-outline-variant hover:border-brand-sky'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>

              {method === 'Paystack Card' && (
                <div className="flex flex-col gap-4">
                  <label className="flex flex-col gap-1.5">
                    <span className="text-xs font-semibold text-on-surface">Card Number</span>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={cardNumber}
                      onChange={(e) => setCardNumber(e.target.value)}
                      placeholder="5399 8300 0000 4218"
                      className="w-full px-3.5 py-2.5 rounded-[10px] bg-surface-container-low border border-outline-variant font-mono text-[13px] focus:border-primary focus:outline-none focus:ring-2 focus:ring-brand-sky/30"
                    />
                  </label>
                  <div className="grid grid-cols-2 gap-4">
                    <label className="flex flex-col gap-1.5">
                      <span className="text-xs font-semibold text-on-surface">Expiry Date</span>
                      <input
                        type="text"
                        value={expiry}
                        onChange={(e) => setExpiry(e.target.value)}
                        placeholder="09 / 28"
                        className="w-full px-3.5 py-2.5 rounded-[10px] bg-surface-container-low border border-outline-variant font-mono text-[13px] focus:border-primary focus:outline-none focus:ring-2 focus:ring-brand-sky/30"
                      />
                    </label>
                    <label className="flex flex-col gap-1.5">
                      <span className="text-xs font-semibold text-on-surface">CVV</span>
                      <input
                        type="password"
                        inputMode="numeric"
                        maxLength={4}
                        value={cvv}
                        onChange={(e) => setCvv(e.target.value)}
                        placeholder="•••"
                        className="w-full px-3.5 py-2.5 rounded-[10px] bg-surface-container-low border border-outline-variant font-mono text-[13px] focus:border-primary focus:outline-none focus:ring-2 focus:ring-brand-sky/30"
                      />
                    </label>
                  </div>
                </div>
              )}

              {method === 'Bank Transfer' && (
                <div className="p-4 rounded-xl bg-surface-container-low border border-outline-variant flex flex-col gap-1.5 text-sm">
                  <p className="font-semibold text-on-surface">Virtual Account Details</p>
                  <p className="text-on-surface-variant">Bank: Wema Bank (Paystack Titan)</p>
                  <p className="font-mono text-base font-semibold text-primary tabular-nums">
                    9940 8122 04
                  </p>
                  <p className="text-xs text-on-surface-variant">
                    Transfer {formatNaira(pendingQuote.amount)} and click confirm below to issue your receipt.
                  </p>
                </div>
              )}

              {method === 'USSD' && (
                <div className="p-4 rounded-xl bg-surface-container-low border border-outline-variant flex flex-col gap-1.5 text-sm">
                  <p className="font-semibold text-on-surface">Dial USSD Code</p>
                  <p className="font-mono text-base font-semibold text-primary tabular-nums">
                    *737*50*{pendingQuote.amount}*842#
                  </p>
                  <p className="text-xs text-on-surface-variant">
                    Complete the prompt on your phone, then click confirm below.
                  </p>
                </div>
              )}

              {formError && <p className="text-xs font-medium text-error">{formError}</p>}

              <button
                type="submit"
                disabled={processing}
                className="w-full inline-flex items-center justify-center gap-2 px-6 py-3 rounded-[10px] bg-primary text-on-primary text-sm font-semibold hover:opacity-90 disabled:opacity-60 transition-opacity"
              >
                {processing
                  ? 'Confirming Payment...'
                  : `Pay ${formatNaira(pendingQuote.amount)} via Paystack`}
              </button>
            </form>

            <div className="md:col-span-5 bg-surface-container rounded-2xl p-5 border border-outline-variant flex flex-col justify-between gap-4">
              <div className="flex flex-col gap-2">
                <p className="text-xs font-semibold text-primary">Order Summary</p>
                <h3 className="text-lg font-semibold text-on-surface">
                  {pendingQuote.serviceTitle}
                </h3>
                <p className="font-mono text-xs text-on-surface-variant">
                  Order: {pendingQuote.orderId} · Quote: {pendingQuote.id}
                </p>
              </div>
              <div className="border-t border-outline-variant pt-4 flex flex-col gap-2 text-sm">
                {pendingQuote.lineItems.map((line) => (
                  <div key={line.label} className="flex justify-between gap-3">
                    <span className="text-on-surface-variant">{line.label}</span>
                    <span className="tabular-nums shrink-0">{formatNaira(line.amount)}</span>
                  </div>
                ))}
                <div className="flex justify-between font-semibold text-lg pt-3 border-t border-outline-variant">
                  <span>Total Due</span>
                  <span className="text-primary tabular-nums">
                    {formatNaira(pendingQuote.amount)}
                  </span>
                </div>
              </div>
            </div>
          </section>
        ) : (
          <section className="bg-surface-container border border-outline-variant rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="font-headline text-2xl font-bold text-on-surface">
                No Pending Payments
              </h2>
              <p className="text-sm text-on-surface-variant mt-0.5">
                All approved quotations are settled. Your digital receipts are listed below.
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('catalogue')}
              className="px-4 py-2.5 rounded-[10px] bg-primary text-on-primary text-sm font-semibold whitespace-nowrap"
            >
              Browse Services
            </button>
          </section>
        )}

        {/* Payment History */}
        <section className="flex flex-col gap-3">
          <h2 className="font-headline text-2xl font-semibold text-on-surface">
            Payment History &amp; Receipts
          </h2>
          <div className="bg-surface-container-lowest border border-outline-variant rounded-2xl overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-surface-container-low border-b border-outline-variant">
                <tr>
                  <th className="px-5 py-3.5 text-xs font-semibold text-on-surface-variant whitespace-nowrap">
                    Receipt Ref
                  </th>
                  <th className="px-5 py-3.5 text-xs font-semibold text-on-surface-variant whitespace-nowrap">
                    Order
                  </th>
                  <th className="px-5 py-3.5 text-xs font-semibold text-on-surface-variant whitespace-nowrap">
                    Method
                  </th>
                  <th className="px-5 py-3.5 text-xs font-semibold text-on-surface-variant whitespace-nowrap text-right">
                    Amount
                  </th>
                  <th className="px-5 py-3.5 text-xs font-semibold text-on-surface-variant whitespace-nowrap">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-variant text-sm">
                {receipts.map((rec) => (
                  <tr key={rec.ref}>
                    <td className="px-5 py-4 font-mono text-[13px] whitespace-nowrap">{rec.ref}</td>
                    <td className="px-5 py-4 whitespace-nowrap">
                      {rec.orderId} · {rec.serviceTitle}
                    </td>
                    <td className="px-5 py-4 text-on-surface-variant whitespace-nowrap">
                      {rec.method}
                    </td>
                    <td className="px-5 py-4 tabular-nums text-right whitespace-nowrap">
                      {formatNaira(rec.amount)}
                    </td>
                    <td className="px-5 py-4 text-xs font-semibold text-success whitespace-nowrap">
                      {rec.status}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </PortalLayout>
  );
}
