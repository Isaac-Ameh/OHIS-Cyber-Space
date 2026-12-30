import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, ExternalLink, Loader2, Lock } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useAppAuth } from '../context/AuthBridge';
import { getServiceDefaults } from '../data/pricing';
import { formatNaira } from '../data/seed';
import { PortalLayout } from '../components/PortalLayout';

export function PaymentsPage() {
  const {
    orders,
    services,
    quotations,
    receipts: allReceipts,
    selectedOrderId,
    pendingQuoteForPayment,
    isLiveBackend,
    currentUserProfile,
    approveAndPayOrder,
    verifyPaystackReturn,
    navigate,
  } = useApp();
  const { paystackConfigured } = useAppAuth();

  const scopedOrders = useMemo(
    () =>
      isLiveBackend
        ? currentUserProfile
          ? orders.filter((o) => !o.customerId || o.customerId === currentUserProfile.clerkUserId)
          : []
        : orders,
    [orders, isLiveBackend, currentUserProfile]
  );

  const scopedQuotations = useMemo(
    () =>
      isLiveBackend
        ? currentUserProfile
          ? quotations.filter((q) => !q.customerId || q.customerId === currentUserProfile.clerkUserId)
          : []
        : quotations,
    [quotations, isLiveBackend, currentUserProfile]
  );

  const receipts = useMemo(
    () =>
      isLiveBackend
        ? currentUserProfile
          ? allReceipts.filter((r) => !r.customerId || r.customerId === currentUserProfile.clerkUserId)
          : []
        : allReceipts,
    [allReceipts, isLiveBackend, currentUserProfile]
  );

  const [paymentChoice, setPaymentChoice] = useState<'full' | 'deposit'>('full');
  const [formError, setFormError] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);
  const [verifyingCallback, setVerifyingCallback] = useState(false);
  const verifiedRef = useRef<string | null>(null);

  // Verify Paystack return parameters from both clean query URL (?paystack_ref=...&order_id=...)
  // and hash URL (#/payments?paystack_ref=...&order_id=...)
  useEffect(() => {
    const searchParams = new URLSearchParams(window.location.search);
    const hash = window.location.hash || '';
    const qIdx = hash.indexOf('?');
    const hashParams = qIdx !== -1 ? new URLSearchParams(hash.slice(qIdx + 1)) : new URLSearchParams();

    const ref =
      searchParams.get('paystack_ref') ||
      searchParams.get('reference') ||
      searchParams.get('trxref') ||
      hashParams.get('paystack_ref') ||
      hashParams.get('reference') ||
      hashParams.get('trxref');
    const orderId = searchParams.get('order_id') || hashParams.get('order_id');
    if (!ref || !orderId || verifiedRef.current === ref) return;
    verifiedRef.current = ref;
    setVerifyingCallback(true);
    void verifyPaystackReturn(orderId, ref).finally(() => {
      setVerifyingCallback(false);
      window.history.replaceState({}, '', '/#/payments');
    });
  }, [verifyPaystackReturn]);

  // Identify all payable orders (either unpaid quotation or partially paid balance)
  const payableItems = useMemo(() => {
    const items: {
      orderId: string;
      quoteId?: string;
      serviceId: string;
      serviceTitle: string;
      totalAmount: number;
      paidAmount: number;
      outstanding: number;
      lineItems: { label: string; amount: number }[];
    }[] = [];

    scopedOrders.forEach((order) => {
      if (order.statusLabel === 'Declined' || order.amount === null) return;
      const outstanding = Math.max(0, order.amount - order.paidAmount);
      if (outstanding <= 0) return;
      const quote = scopedQuotations.find((q) => q.orderId === order.id);
      items.push({
        orderId: order.id,
        quoteId: quote?.id,
        serviceId: order.serviceId,
        serviceTitle: order.serviceTitle,
        totalAmount: order.amount,
        paidAmount: order.paidAmount,
        outstanding,
        lineItems: quote?.lineItems ?? [{ label: order.serviceTitle, amount: order.amount }],
      });
    });

    // Also include any pending quote whose order might not yet have amount synced locally
    scopedQuotations
      .filter((q) => q.status === 'Awaiting Approval')
      .forEach((q) => {
        if (!items.some((it) => it.orderId === q.orderId)) {
          items.push({
            orderId: q.orderId,
            quoteId: q.id,
            serviceId: '',
            serviceTitle: q.serviceTitle,
            totalAmount: q.amount,
            paidAmount: 0,
            outstanding: q.amount,
            lineItems: q.lineItems,
          });
        }
      });

    return items;
  }, [scopedOrders, scopedQuotations]);

  const activeItem =
    payableItems.find((i) => i.quoteId && i.quoteId === pendingQuoteForPayment) ??
    payableItems.find((i) => i.orderId === selectedOrderId) ??
    payableItems[0] ??
    null;

  const activeService = useMemo(
    () => (activeItem ? services.find((s) => s.id === activeItem.serviceId) ?? null : null),
    [activeItem, services]
  );

  const depositRules = useMemo(() => {
    if (!activeItem || !activeService || activeItem.paidAmount > 0) {
      return { eligible: false, percent: 50, amount: activeItem?.outstanding ?? 0 };
    }
    const defaults = getServiceDefaults(activeService);
    const depositAmount = Math.round((activeItem.totalAmount * defaults.depositPercent) / 100);
    return {
      eligible: defaults.allowDeposit && depositAmount > 0 && depositAmount < activeItem.totalAmount,
      percent: defaults.depositPercent,
      amount: depositAmount,
    };
  }, [activeItem, activeService]);

  const isBalanceSettlement = Boolean(activeItem && activeItem.paidAmount > 0);
  const effectivePaymentType: 'full' | 'deposit' | 'balance' = isBalanceSettlement
    ? 'balance'
    : depositRules.eligible && paymentChoice === 'deposit'
    ? 'deposit'
    : 'full';
  const amountToPayNow = activeItem
    ? effectivePaymentType === 'deposit'
      ? depositRules.amount
      : activeItem.outstanding
    : 0;

  const isLivePaystack = Boolean(isLiveBackend && paystackConfigured);

  const handlePay = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeItem) return;

    setFormError(null);
    setProcessing(true);
    try {
      const res = await approveAndPayOrder({
        orderId: activeItem.orderId,
        quoteId: activeItem.quoteId,
        method: isLivePaystack ? 'Paystack Card' : 'Demo Payment (Test Mode)',
        amount: amountToPayNow,
        paymentType: effectivePaymentType,
      });

      if (res.redirectUrl) {
        window.location.assign(res.redirectUrl);
        return;
      }

      if (res.receipt) {
        navigate('order-tracking', { orderId: activeItem.orderId });
      }
    } finally {
      setProcessing(false);
    }
  };

  const totalOutstandingAll = payableItems.reduce((sum, it) => sum + it.outstanding, 0);

  return (
    <PortalLayout title="Payments & Digital Receipts">
      <div className="max-w-5xl flex flex-col gap-8">
        {verifyingCallback && (
          <div className="rounded-2xl bg-[#F0F9FF] border border-sky-200 p-5 flex items-center gap-3 text-sm font-semibold text-[#00668A]">
            <Loader2 className="w-5 h-5 animate-spin shrink-0" aria-hidden="true" />
            <span>Verifying your Paystack payment and generating your digital receipt...</span>
          </div>
        )}

        {/* Payable Orders Switcher if multiple */}
        {payableItems.length > 1 && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-on-surface-variant mr-1">
              Select order to pay ({formatNaira(totalOutstandingAll)} total due):
            </span>
            {payableItems.map((item) => {
              const selected = activeItem?.orderId === item.orderId;
              return (
                <button
                  key={item.orderId}
                  type="button"
                  onClick={() =>
                    navigate('payments', { orderId: item.orderId, quoteId: item.quoteId })
                  }
                  className={`px-3 py-1.5 rounded-lg text-xs font-mono font-semibold transition-colors ${
                    selected
                      ? 'bg-primary text-on-primary'
                      : 'bg-surface-container-lowest border border-outline-variant text-on-surface-variant hover:border-brand-sky'
                  }`}
                >
                  {item.orderId} ({formatNaira(item.outstanding)})
                </button>
              );
            })}
          </div>
        )}

        {/* Paystack Checkout */}
        {activeItem ? (
          <section className="bg-surface-container-lowest border border-outline-variant rounded-2xl p-5 sm:p-6 md:p-8 grid grid-cols-1 md:grid-cols-12 gap-6 md:gap-8">
            <form onSubmit={handlePay} className="md:col-span-7 flex flex-col gap-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-headline text-xl sm:text-2xl font-bold text-on-surface">
                  {isLivePaystack ? 'Paystack Secure Checkout' : 'Checkout (Test Mode)'}
                </h2>
                <span
                  className={`inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap ${
                    isLivePaystack ? 'text-success' : 'text-amber-700'
                  }`}
                >
                  {isLivePaystack ? (
                    <>
                      <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Live Paystack</span>
                    </>
                  ) : (
                    <>
                      <AlertCircle className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Paystack Not Linked Yet</span>
                    </>
                  )}
                </span>
              </div>

              {/* Deposit vs Full Payment Option (when permitted by OHIS Cyber Space service rules) */}
              {depositRules.eligible && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setPaymentChoice('full')}
                    className={`p-3.5 rounded-xl border text-left transition-colors ${
                      paymentChoice === 'full'
                        ? 'border-[#00668A] bg-[#F0F9FF]'
                        : 'border-outline-variant bg-surface-container-low hover:border-brand-sky'
                    }`}
                  >
                    <p className="text-xs font-semibold text-on-surface">Full Payment</p>
                    <p className="font-mono text-sm font-bold text-[#00668A] tabular-nums mt-0.5">
                      {formatNaira(activeItem.outstanding)}
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaymentChoice('deposit')}
                    className={`p-3.5 rounded-xl border text-left transition-colors ${
                      paymentChoice === 'deposit'
                        ? 'border-[#00668A] bg-[#F0F9FF]'
                        : 'border-outline-variant bg-surface-container-low hover:border-brand-sky'
                    }`}
                  >
                    <p className="text-xs font-semibold text-on-surface">
                      {depositRules.percent}% Deposit Now
                    </p>
                    <p className="font-mono text-sm font-bold text-[#00668A] tabular-nums mt-0.5">
                      {formatNaira(depositRules.amount)}
                    </p>
                  </button>
                </div>
              )}

              {isLivePaystack ? (
                <div className="p-4 rounded-xl bg-[#F0F9FF] border border-sky-200 space-y-2 text-sm">
                  <p className="font-semibold text-[#0B192C] flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#00668A]" aria-hidden="true" />
                    <span>Hosted Paystack Checkout Ready</span>
                  </p>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Clicking below redirects you to Paystack’s encrypted checkout page where you can pay with Debit Card, Bank Transfer, or USSD. Once completed, you will return here automatically with your verified receipt.
                  </p>
                </div>
              ) : (
                <div className="p-4 sm:p-5 rounded-xl bg-amber-50 border border-amber-200 space-y-2.5 text-sm">
                  <p className="font-semibold text-amber-950 flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 text-amber-700 shrink-0" aria-hidden="true" />
                    <span>Paystack is not linked yet</span>
                  </p>
                  <p className="text-xs text-amber-900 leading-relaxed">
                    Live online payments via Paystack have not been connected yet. You can continue below with a <strong>Demo Payment (Test Mode)</strong> to test the full order tracking, file upload, and delivery experience.
                  </p>
                  <p className="text-[11px] font-semibold text-amber-800 pt-1">
                    Disclaimer: No real money is charged — this test checkout is strictly for testing until live Paystack is activated.
                  </p>
                </div>
              )}

              {formError && <p className="text-xs font-medium text-error">{formError}</p>}

              <div className="space-y-2">
                <button
                  type="submit"
                  disabled={processing}
                  className="w-full inline-flex items-center justify-center gap-2 px-6 py-3 rounded-[10px] bg-primary text-on-primary text-sm font-semibold hover:opacity-90 disabled:opacity-60 transition-opacity"
                >
                  {processing ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      <span>
                        {isLivePaystack
                          ? 'Connecting to Paystack...'
                          : 'Recording Demo Payment...'}
                      </span>
                    </>
                  ) : isLivePaystack ? (
                    <>
                      <span>
                        {isBalanceSettlement
                          ? `Pay Outstanding Balance (${formatNaira(amountToPayNow)})`
                          : effectivePaymentType === 'deposit'
                          ? `Pay ${depositRules.percent}% Deposit (${formatNaira(amountToPayNow)})`
                          : `Pay ${formatNaira(amountToPayNow)} via Paystack`}
                      </span>
                      <ExternalLink className="w-4 h-4" aria-hidden="true" />
                    </>
                  ) : (
                    <span>
                      Continue with Demo Payment ({formatNaira(amountToPayNow)} · Test Mode)
                    </span>
                  )}
                </button>
                {!isLivePaystack && (
                  <p className="text-[11px] text-center text-on-surface-variant">
                    Not real money — for testing only. Real card, transfer &amp; USSD payments open once Paystack is linked.
                  </p>
                )}
              </div>
            </form>

            <div className="md:col-span-5 bg-surface-container rounded-2xl p-5 border border-outline-variant flex flex-col justify-between gap-4">
              <div className="flex flex-col gap-2">
                <p className="text-xs font-semibold text-primary">Order Summary</p>
                <h3 className="text-lg font-semibold text-on-surface">{activeItem.serviceTitle}</h3>
                <p className="font-mono text-xs text-on-surface-variant">
                  Order: {activeItem.orderId}
                  {activeItem.quoteId ? ` · Quote: ${activeItem.quoteId}` : ''}
                </p>
              </div>
              <div className="border-t border-outline-variant pt-4 flex flex-col gap-2 text-sm">
                {activeItem.lineItems.map((line) => (
                  <div key={line.label} className="flex justify-between gap-3">
                    <span className="text-on-surface-variant">{line.label}</span>
                    <span className="tabular-nums shrink-0">{formatNaira(line.amount)}</span>
                  </div>
                ))}
                {activeItem.paidAmount > 0 && (
                  <div className="flex justify-between gap-3 text-success font-medium">
                    <span>Already Paid</span>
                    <span className="tabular-nums shrink-0">
                      -{formatNaira(activeItem.paidAmount)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between font-semibold text-lg pt-3 border-t border-outline-variant">
                  <span>{effectivePaymentType === 'deposit' ? 'Due Now (Deposit)' : 'Total Due'}</span>
                  <span className="text-primary tabular-nums">{formatNaira(amountToPayNow)}</span>
                </div>
                {effectivePaymentType === 'deposit' && (
                  <div className="flex justify-between text-xs text-on-surface-variant">
                    <span>Remaining Balance</span>
                    <span className="tabular-nums">
                      {formatNaira(activeItem.totalAmount - amountToPayNow)}
                    </span>
                  </div>
                )}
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
                All approved quotations and balances are settled. Your digital receipts are listed below.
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
                {receipts.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-5 py-8 text-center text-sm text-on-surface-variant">
                      Your digital receipts will appear here after your first confirmed payment.
                    </td>
                  </tr>
                ) : (
                  receipts.map((rec) => (
                    <tr key={rec.ref}>
                      <td className="px-5 py-4 font-mono text-[13px] whitespace-nowrap">{rec.ref}</td>
                      <td className="px-5 py-4 whitespace-nowrap">
                        {rec.orderId} · {rec.serviceTitle}
                        {rec.paymentType && rec.paymentType !== 'full' ? (
                          <span className="ml-2 text-xs text-primary font-semibold capitalize">
                            ({rec.paymentType})
                          </span>
                        ) : null}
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
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </PortalLayout>
  );
}
