import { useState } from 'react';
import { ArrowRight, XCircle } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatNaira } from '../data/seed';
import { PortalLayout } from '../components/PortalLayout';

export function QuotationsPage() {
  const { quotations, threads, isLiveBackend, currentUserProfile, navigate, declineQuotation } =
    useApp();
  const [decliningId, setDecliningId] = useState<string | null>(null);
  const [declineNote, setDeclineNote] = useState('');
  const [submittingDecline, setSubmittingDecline] = useState(false);

  const scopedQuotations = isLiveBackend
    ? currentUserProfile
      ? quotations.filter((q) => !q.customerId || q.customerId === currentUserProfile.clerkUserId)
      : []
    : quotations;

  const pending = scopedQuotations.filter((q) => q.status === 'Awaiting Approval');
  const past = scopedQuotations.filter((q) => q.status !== 'Awaiting Approval');

  const handleConfirmDecline = async (quoteId: string) => {
    setSubmittingDecline(true);
    const ok = await declineQuotation(quoteId, declineNote.trim() || undefined);
    setSubmittingDecline(false);
    if (ok) {
      setDecliningId(null);
      setDeclineNote('');
    }
  };

  return (
    <PortalLayout title="Quotations">
      <div className="max-w-5xl flex flex-col gap-6">
        {pending.length === 0 ? (
          <section className="bg-surface-container-lowest border border-outline-variant rounded-2xl p-8 text-center flex flex-col items-center gap-3">
            <h2 className="font-headline text-2xl font-semibold text-on-surface">
              All Caught Up
            </h2>
            <p className="text-sm text-on-surface-variant max-w-md">
              You have no quotations awaiting approval. Start a new service request anytime to
              receive an instant estimate.
            </p>
            <button
              type="button"
              onClick={() => navigate('request')}
              className="mt-1 px-5 py-2.5 rounded-[10px] bg-primary text-on-primary text-sm font-semibold hover:opacity-90"
            >
              Submit New Request
            </button>
          </section>
        ) : (
          pending.map((quote) => {
            const matchingThread = threads.find((t) => t.orderId === quote.orderId);
            const isDeclining = decliningId === quote.id;
            return (
              <section
                key={quote.id}
                className="bg-surface-container-lowest border border-brand-sky rounded-2xl p-6 md:p-8 flex flex-col gap-6"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <p className="text-xs font-medium text-on-surface-variant">
                      <span className="font-mono text-primary font-semibold">{quote.id}</span>
                      {' · '}
                      <span className="text-warning font-semibold">{quote.status}</span>
                      {' · '}
                      <span>{quote.type}</span>
                    </p>
                    <h2 className="font-headline text-2xl md:text-3xl font-bold text-on-surface mt-2">
                      {quote.serviceTitle}
                    </h2>
                    <p className="text-sm text-on-surface-variant mt-0.5">
                      Linked to Order <span className="font-mono">{quote.orderId}</span> · Valid for{' '}
                      {quote.validDays} days
                    </p>
                  </div>
                  <div className="text-left sm:text-right shrink-0">
                    <p className="text-xs font-semibold text-on-surface-variant">Quoted Total</p>
                    <p className="font-headline text-4xl font-bold text-primary tabular-nums">
                      {formatNaira(quote.amount)}
                    </p>
                  </div>
                </div>

                <div className="border-t border-b border-surface-variant py-4 flex flex-col gap-3">
                  {quote.lineItems.map((line) => (
                    <div key={line.label} className="flex justify-between gap-4 text-sm">
                      <span className="text-on-surface-variant">{line.label}</span>
                      <span className="text-on-surface font-medium tabular-nums shrink-0">
                        {formatNaira(line.amount)}
                      </span>
                    </div>
                  ))}
                </div>

                {isDeclining ? (
                  <div className="rounded-xl bg-rose-50/70 border border-rose-200 p-4 space-y-3">
                    <p className="text-sm font-semibold text-rose-900">
                      Decline quotation {quote.id}?
                    </p>
                    <p className="text-xs text-rose-800/90 leading-relaxed">
                      You will not be charged. Share an optional note if you would like OHIS Cyber
                      Space to adjust the scope or offer an alternative package.
                    </p>
                    <textarea
                      rows={2}
                      value={declineNote}
                      onChange={(e) => setDeclineNote(e.target.value)}
                      placeholder="Optional: e.g. I'd prefer standard turnaround instead of express, or reduced page scope..."
                      className="w-full px-3.5 py-2.5 rounded-lg bg-white border border-rose-200 text-sm text-slate-800 focus:border-rose-400 focus:outline-none"
                    />
                    <div className="flex flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        disabled={submittingDecline}
                        onClick={() => void handleConfirmDecline(quote.id)}
                        className="px-4 py-2 rounded-[10px] bg-rose-700 text-white text-xs font-semibold hover:bg-rose-800 disabled:opacity-60 transition-colors"
                      >
                        {submittingDecline ? 'Declining...' : 'Confirm Decline'}
                      </button>
                      <button
                        type="button"
                        disabled={submittingDecline}
                        onClick={() => {
                          setDecliningId(null);
                          setDeclineNote('');
                        }}
                        className="px-4 py-2 rounded-[10px] bg-white border border-slate-200 text-slate-700 text-xs font-semibold hover:bg-slate-50 transition-colors"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center justify-between gap-3">
                    <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() =>
                          navigate('messaging', {
                            orderId: quote.orderId,
                            threadId: matchingThread?.id,
                          })
                        }
                        className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-[10px] bg-surface-container text-on-secondary-container border border-outline-variant text-sm font-semibold whitespace-nowrap hover:bg-secondary-container transition-colors"
                      >
                        Discuss Adjustment
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setDecliningId(quote.id);
                          setDeclineNote('');
                        }}
                        className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-[10px] border border-rose-200 text-rose-700 bg-white text-sm font-semibold whitespace-nowrap hover:bg-rose-50 transition-colors"
                      >
                        <XCircle className="w-4 h-4" aria-hidden="true" />
                        <span>Decline Quote</span>
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        navigate('payments', { orderId: quote.orderId, quoteId: quote.id })
                      }
                      className="inline-flex items-center justify-center gap-2 px-6 py-3 sm:py-2.5 rounded-[10px] bg-primary text-on-primary text-sm font-semibold whitespace-nowrap hover:opacity-90 transition-opacity"
                    >
                      <span>Approve &amp; Pay {formatNaira(quote.amount)}</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                )}
              </section>
            );
          })
        )}

        {/* Previous Quotations */}
        <section className="flex flex-col gap-3">
          <h3 className="text-lg font-semibold text-on-surface">Previous Quotations</h3>
          <div className="bg-surface-container-lowest border border-outline-variant rounded-2xl overflow-x-auto">
            {past.length === 0 ? (
              <p className="px-5 py-6 text-sm text-on-surface-variant">
                No completed or declined quotations yet.
              </p>
            ) : (
              <table className="w-full text-left border-collapse">
                <thead className="bg-surface-container-low border-b border-outline-variant">
                  <tr>
                    <th className="px-5 py-3.5 text-xs font-semibold text-on-surface-variant whitespace-nowrap">
                      Quote ID
                    </th>
                    <th className="px-5 py-3.5 text-xs font-semibold text-on-surface-variant whitespace-nowrap">
                      Service
                    </th>
                    <th className="px-5 py-3.5 text-xs font-semibold text-on-surface-variant whitespace-nowrap">
                      Type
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
                  {past.map((q) => (
                    <tr key={q.id}>
                      <td className="px-5 py-4 font-mono text-[13px] whitespace-nowrap">{q.id}</td>
                      <td className="px-5 py-4 whitespace-nowrap">{q.serviceTitle}</td>
                      <td className="px-5 py-4 text-on-surface-variant whitespace-nowrap">
                        {q.type}
                      </td>
                      <td className="px-5 py-4 tabular-nums text-right whitespace-nowrap">
                        {formatNaira(q.amount)}
                      </td>
                      <td
                        className={`px-5 py-4 text-xs font-semibold whitespace-nowrap ${
                          q.status === 'Declined' ? 'text-rose-700' : 'text-success'
                        }`}
                      >
                        {q.status}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </section>
      </div>
    </PortalLayout>
  );
}
