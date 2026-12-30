import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Download,
  FileText,
  Info,
  MessageSquare,
  Phone,
  RefreshCw,
  Send,
  Star,
  Upload,
  XCircle,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { buildWhatsAppSupportUrl } from '../data/pricing';
import { formatNaira } from '../data/seed';
import { ORDER_STAGES } from '../data/types';
import { OrderReviewModal } from '../components/OrderReviewModal';
import { PortalLayout } from '../components/PortalLayout';
import { SafeImage } from '../components/SafeImage';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function OrderTrackingPage() {
  const {
    orders,
    receipts,
    threads,
    myReviews,
    selectedOrderId,
    isLiveBackend,
    currentUserProfile,
    navigate,
    uploadOrderFile,
    downloadOrderFile,
    confirmOrderDelivery,
    requestOrderRevision,
    respondOrderInfo,
    uploadReviewPhoto,
    submitOrderReview,
  } = useApp();
  const [revisionNote, setRevisionNote] = useState('');
  const [showRevisionInput, setShowRevisionInput] = useState(false);
  const [infoReply, setInfoReply] = useState('');
  const [sendingInfo, setSendingInfo] = useState(false);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [confirmingDelivery, setConfirmingDelivery] = useState(false);
  const [reviewModalOpen, setReviewModalOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const customerOrders = isLiveBackend
    ? currentUserProfile
      ? orders.filter((o) => !o.customerId || o.customerId === currentUserProfile.clerkUserId)
      : []
    : orders.filter((o) => o.customerName === 'Amina Bello');
  const activeOrder =
    customerOrders.find((o) => o.id === selectedOrderId) ?? customerOrders[0];

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activeOrder) return;
    setUploadingFile(true);
    try {
      await uploadOrderFile(
        activeOrder.id,
        {
          id: `up-${Date.now()}`,
          name: file.name,
          sizeLabel: formatBytes(file.size),
          uploadedAt: 'Just now',
          uploadedBy: 'customer',
          kind: 'input',
        },
        file
      );
    } finally {
      setUploadingFile(false);
      e.target.value = '';
    }
  };

  const handleSendInfoResponse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeOrder || !infoReply.trim()) return;
    setSendingInfo(true);
    try {
      const ok = await respondOrderInfo(activeOrder.id, infoReply.trim());
      if (ok) setInfoReply('');
    } finally {
      setSendingInfo(false);
    }
  };

  if (!activeOrder) {
    return (
      <PortalLayout title="Order Tracking">
        <div className="bg-surface-container-lowest border border-outline-variant rounded-2xl p-10 text-center">
          <p className="text-base text-on-surface-variant">You have no orders yet.</p>
          <button
            type="button"
            onClick={() => navigate('request')}
            className="mt-4 px-5 py-2.5 rounded-[10px] bg-primary text-on-primary text-sm font-semibold"
          >
            Start Your First Request
          </button>
        </div>
      </PortalLayout>
    );
  }

  const inputFiles = activeOrder.files.filter((f) => f.kind === 'input');
  const deliverables = activeOrder.files.filter((f) => f.kind === 'deliverable');
  const isDeclined = activeOrder.statusLabel === 'Declined';
  const canReview = !isDeclined && (activeOrder.stageIndex === 7 || activeOrder.stageIndex === 9);
  const outstanding =
    activeOrder.amount !== null ? Math.max(0, activeOrder.amount - activeOrder.paidAmount) : 0;
  const needsInfoResponse =
    !isDeclined &&
    activeOrder.actionRequiredBy === 'customer' &&
    Boolean(activeOrder.actionRequiredNote) &&
    activeOrder.statusLabel !== 'Awaiting Payment' &&
    activeOrder.stageIndex !== 7 &&
    activeOrder.stageIndex !== 9;

  const orderThread = threads.find((t) => t.orderId === activeOrder.id);
  const orderReceipt = receipts.find((r) => r.orderId === activeOrder.id);
  const isDemoPayment =
    orderReceipt?.provider === 'manual' ||
    orderReceipt?.method === 'Demo Payment (Test Mode)' ||
    Boolean(activeOrder.paystackRef?.startsWith('DEMO-'));
  const isCompleted = !isDeclined && activeOrder.stageIndex >= 10;
  const existingReview = myReviews.find((r) => r.orderId === activeOrder.id);
  const includedRevisions = activeOrder.includedRevisions ?? 2;
  const revisionsUsed = activeOrder.revisionsUsed ?? 0;
  const revisionPolicy =
    activeOrder.revisionPolicy ||
    `Includes up to ${includedRevisions} round${includedRevisions === 1 ? '' : 's'} of reasonable adjustments aligned to your original brief.`;

  const handleConfirmDeliveryClick = async () => {
    setConfirmingDelivery(true);
    try {
      const ok = await confirmOrderDelivery(activeOrder.id);
      if (ok && !existingReview) {
        setReviewModalOpen(true);
      }
    } finally {
      setConfirmingDelivery(false);
    }
  };

  return (
    <PortalLayout title="Order Tracking">
      <div className="flex flex-col gap-6">
        {/* Order Switcher */}
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Select order to track">
          {customerOrders.map((o) => {
            const selected = o.id === activeOrder.id;
            return (
              <button
                key={o.id}
                type="button"
                onClick={() => navigate('order-tracking', { orderId: o.id })}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold font-mono whitespace-nowrap transition-colors ${
                  selected
                    ? 'bg-primary text-on-primary'
                    : 'bg-surface-container-lowest border border-outline-variant text-on-surface-variant hover:border-brand-sky'
                }`}
              >
                {o.id}
              </button>
            );
          })}
        </div>

        {/* Declined Banner */}
        {isDeclined && (
          <section className="rounded-2xl bg-red-50 border border-red-200 p-5 flex items-start gap-3 text-red-900">
            <XCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-1">
              <p className="text-sm font-bold">Request Declined by OHIS Cyber Space</p>
              <p className="text-sm leading-relaxed">
                {activeOrder.declineReason ||
                  'This request could not be accepted as submitted. Please message our team or submit an updated request.'}
              </p>
            </div>
          </section>
        )}

        {/* Action Required: Additional Information Requested */}
        {needsInfoResponse && (
          <section className="rounded-2xl bg-amber-50 border border-amber-200 p-5 sm:p-6 space-y-4">
            <div className="flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-1">
                <p className="text-sm font-bold text-amber-950">
                  Action Required: OHIS Cyber Space Requested Additional Information
                </p>
                <p className="text-sm text-amber-900 leading-relaxed">
                  {activeOrder.actionRequiredNote}
                </p>
              </div>
            </div>

            <form onSubmit={handleSendInfoResponse} className="flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                value={infoReply}
                onChange={(e) => setInfoReply(e.target.value)}
                placeholder="Type your clarification or missing details here..."
                className="flex-1 px-4 py-2.5 rounded-[10px] bg-white border border-amber-300 text-sm text-[#0F172A] focus:border-[#00668A] focus:outline-none"
              />
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-3.5 py-2.5 rounded-[10px] bg-white border border-amber-300 text-xs font-semibold text-amber-950 hover:bg-amber-100"
                >
                  Upload File
                </button>
                <button
                  type="submit"
                  disabled={sendingInfo || !infoReply.trim()}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-[10px] bg-[#00668A] text-white text-xs font-semibold hover:bg-[#00516E] disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{sendingInfo ? 'Sending...' : 'Send Response'}</span>
                </button>
              </div>
            </form>
          </section>
        )}

        {/* Order Header */}
        <section className="bg-surface-container-lowest border border-outline-variant rounded-2xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex flex-col gap-1.5">
            <p className="text-xs font-medium text-on-surface-variant">
              <span className="font-mono text-primary font-semibold">{activeOrder.id}</span>
              {' · '}
              Stage {activeOrder.stageIndex} of 10
              {' · '}
              <span className="text-on-surface font-semibold">{activeOrder.statusLabel}</span>
              {activeOrder.quotationModeSnapshot ? ` · ${activeOrder.quotationModeSnapshot}` : ''}
            </p>
            <h2 className="font-headline text-2xl md:text-3xl font-bold text-on-surface">
              {activeOrder.serviceTitle}
            </h2>
            <p className="text-sm text-on-surface-variant tabular-nums">
              Expected delivery: {activeOrder.expectedDelivery}
              {activeOrder.paidAmount > 0 && outstanding > 0
                ? ` · Paid ${formatNaira(activeOrder.paidAmount)} · Balance ${formatNaira(outstanding)}`
                : activeOrder.paidAmount > 0
                ? isDemoPayment
                  ? ` · Paid ${formatNaira(activeOrder.paidAmount)} (Demo Payment · Test Mode)`
                  : ` · Paid ${formatNaira(activeOrder.paidAmount)} via Paystack`
                : activeOrder.amount !== null
                ? ` · Quoted ${formatNaira(activeOrder.amount)}`
                : ''}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {!isDeclined && outstanding > 0 && (
              <button
                type="button"
                onClick={() => navigate('payments', { orderId: activeOrder.id })}
                className="inline-flex items-center justify-center px-4 py-2.5 rounded-[10px] bg-primary text-on-primary text-sm font-semibold whitespace-nowrap hover:opacity-90"
              >
                {activeOrder.paidAmount > 0
                  ? `Pay Balance ${formatNaira(outstanding)}`
                  : `Pay ${formatNaira(outstanding)}`}
              </button>
            )}
            <button
              type="button"
              onClick={() =>
                navigate('messaging', {
                  orderId: activeOrder.id,
                  threadId: orderThread?.id,
                })
              }
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-[10px] bg-secondary-container text-on-secondary-container border border-outline-variant text-sm font-semibold whitespace-nowrap hover:bg-surface-container-highest transition-colors"
            >
              <MessageSquare className="w-4 h-4" aria-hidden="true" />
              <span>Order Messages</span>
            </button>
            <a
              href={buildWhatsAppSupportUrl(
                `Hello OHIS Cyber Space, I need help regarding my order ${activeOrder.id} (${activeOrder.serviceTitle}).`
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-[10px] bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-semibold whitespace-nowrap hover:bg-emerald-100 transition-colors"
            >
              <Phone className="w-3.5 h-3.5" aria-hidden="true" />
              <span>WhatsApp</span>
            </a>
          </div>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* 10-Stage Timeline */}
          <section className="lg:col-span-7 bg-surface-container-lowest border border-outline-variant rounded-2xl p-6 flex flex-col gap-5">
            <h3 className="text-lg font-semibold text-on-surface">Order Progress (10 Stages)</h3>
            <ol className="flex flex-col gap-4">
              {ORDER_STAGES.map((stageName, idx) => {
                const stageNum = idx + 1;
                const event = [...activeOrder.timeline]
                  .reverse()
                  .find((e) => e.stage === stageNum);
                const isDone =
                  !isDeclined &&
                  (stageNum < activeOrder.stageIndex || activeOrder.stageIndex === 10);
                const isCurrent =
                  !isDeclined &&
                  stageNum === activeOrder.stageIndex &&
                  activeOrder.stageIndex < 10;

                return (
                  <li key={stageName} className="flex items-start gap-3">
                    {isDone ? (
                      <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-success text-on-success shrink-0 mt-0.5">
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      </span>
                    ) : isCurrent ? (
                      <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-primary text-on-primary shrink-0 mt-0.5">
                        <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                      </span>
                    ) : (
                      <span className="inline-flex items-center justify-center w-6 h-6 rounded-full border border-outline-variant bg-surface-container-low text-on-surface-variant shrink-0 mt-0.5 text-xs font-semibold tabular-nums">
                        {stageNum}
                      </span>
                    )}
                    <div>
                      <p
                        className={`text-sm font-semibold ${
                          isCurrent
                            ? 'text-primary'
                            : isDone
                            ? 'text-on-surface'
                            : 'text-on-surface-variant'
                        }`}
                      >
                        {stageName}
                        {isCurrent ? ' (Current Stage)' : ''}
                      </p>
                      <p className="text-xs text-on-surface-variant mt-0.5">
                        {event
                          ? `${event.detail} · ${event.timestamp}`
                          : isDone
                          ? 'Completed'
                          : 'Upcoming stage'}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ol>
          </section>

          {/* Files & Deliverables */}
          <aside className="lg:col-span-5 flex flex-col gap-6">
            <div className="bg-surface-container-lowest border border-outline-variant rounded-2xl p-6 flex flex-col gap-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-lg font-semibold text-on-surface">Submitted Files</h3>
                <button
                  type="button"
                  onClick={() => navigate('my-files')}
                  className="text-xs font-semibold text-primary hover:underline"
                >
                  Open My Files
                </button>
              </div>
              {inputFiles.length === 0 ? (
                <p className="text-sm text-on-surface-variant">No files uploaded yet.</p>
              ) : (
                <div className="flex flex-col gap-2">
                  {inputFiles.map((file) => (
                    <div
                      key={file.id}
                      className="flex items-center justify-between gap-2 p-3 rounded-[10px] bg-surface-container-low border border-outline-variant"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <FileText className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
                        <span className="text-sm text-on-surface truncate">{file.name}</span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-xs text-on-surface-variant tabular-nums">
                          {file.sizeLabel}
                        </span>
                        <button
                          type="button"
                          onClick={() => void downloadOrderFile(activeOrder.id, file)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                        >
                          <Download className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Save</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <input
                ref={fileInputRef}
                type="file"
                className="hidden"
                onChange={handleFileUpload}
              />
              <button
                type="button"
                disabled={uploadingFile || isDeclined}
                onClick={() => fileInputRef.current?.click()}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-[10px] bg-surface-container text-on-secondary-container border border-outline-variant text-sm font-semibold hover:bg-secondary-container disabled:opacity-55 transition-colors"
              >
                <Upload className="w-4 h-4" aria-hidden="true" />
                <span>{uploadingFile ? 'Uploading securely...' : 'Upload Additional Document'}</span>
              </button>
            </div>

            <div className="bg-surface-container-lowest border border-outline-variant rounded-2xl p-6 flex flex-col gap-3">
              <h3 className="text-lg font-semibold text-on-surface">Deliverables &amp; Review</h3>
              {deliverables.length === 0 ? (
                <p className="text-sm leading-relaxed text-on-surface-variant">
                  Your completed files will appear here for review as soon as our specialist uploads them.
                </p>
              ) : (
                <div className="flex flex-col gap-2">
                  {deliverables.map((file) => (
                    <div
                      key={file.id}
                      className="flex items-center justify-between gap-2 p-3 rounded-[10px] bg-surface-container border border-outline-variant"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <FileText className="w-4 h-4 text-success shrink-0" aria-hidden="true" />
                        <span className="text-sm font-medium text-on-surface truncate">
                          {file.name}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => void downloadOrderFile(activeOrder.id, file)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline shrink-0"
                      >
                        <Download className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Save</span>
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* Revision Policy Transparency */}
              <div className="rounded-xl bg-surface-container-low border border-outline-variant/80 p-3.5 text-xs text-on-surface-variant space-y-1">
                <p className="font-semibold text-on-surface flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5">
                    <Info className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                    <span>Revision Policy</span>
                  </span>
                  <span className="font-mono tabular-nums text-primary">
                    {revisionsUsed} / {includedRevisions} used
                  </span>
                </p>
                <p className="leading-relaxed">{revisionPolicy}</p>
              </div>

              {showRevisionInput && (
                <div className="flex flex-col gap-2 pt-1">
                  <textarea
                    rows={2}
                    value={revisionNote}
                    onChange={(e) => setRevisionNote(e.target.value)}
                    placeholder="Describe the changes you would like..."
                    className="w-full px-3 py-2 rounded-[10px] bg-surface-container-low border border-outline-variant text-sm focus:border-primary focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      void requestOrderRevision(activeOrder.id, revisionNote);
                      setRevisionNote('');
                      setShowRevisionInput(false);
                    }}
                    className="px-4 py-2 rounded-[10px] bg-warning text-on-warning text-xs font-semibold"
                  >
                    Send Revision Request
                  </button>
                </div>
              )}

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 sm:gap-3 pt-1">
                <button
                  type="button"
                  disabled={!canReview || confirmingDelivery}
                  onClick={() => void handleConfirmDeliveryClick()}
                  className="flex-1 px-4 py-2.5 sm:py-2 rounded-[10px] bg-primary text-on-primary text-sm font-semibold whitespace-nowrap disabled:opacity-45 disabled:cursor-not-allowed hover:opacity-90 transition-opacity"
                >
                  {confirmingDelivery ? 'Confirming...' : 'Confirm Delivery'}
                </button>
                <button
                  type="button"
                  disabled={!canReview}
                  onClick={() => setShowRevisionInput((v) => !v)}
                  className="flex-1 px-4 py-2.5 sm:py-2 rounded-[10px] bg-surface-container-low border border-outline-variant text-on-surface text-sm font-semibold whitespace-nowrap disabled:opacity-45 disabled:cursor-not-allowed hover:border-brand-sky"
                >
                  Request Revision
                </button>
              </div>
            </div>

            {/* Post-Completion Review Card */}
            {isCompleted && (
              <div className="bg-surface-container-lowest border border-sky-200 rounded-2xl p-6 flex flex-col gap-3.5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-primary">
                      Service Feedback
                    </p>
                    <h3 className="text-base font-semibold text-on-surface mt-0.5">
                      {existingReview ? 'Your Review Was Sent' : 'How was our service?'}
                    </h3>
                  </div>
                  <Star
                    className={`w-5 h-5 shrink-0 ${
                      existingReview ? 'fill-amber-400 text-amber-400' : 'text-primary'
                    }`}
                    aria-hidden="true"
                  />
                </div>

                {existingReview ? (
                  <div className="space-y-3">
                    <div className="flex items-center gap-3">
                      {existingReview.photoUrl && (
                        <SafeImage
                          src={existingReview.photoUrl}
                          alt={existingReview.customerName}
                          className="w-10 h-10 rounded-full object-cover border border-sky-200 shrink-0"
                          fallbackLabel="You"
                        />
                      )}
                      <div>
                        <div className="inline-flex items-center gap-0.5">
                          {[1, 2, 3, 4, 5].map((s) => (
                            <Star
                              key={s}
                              className={`w-3.5 h-3.5 ${
                                s <= existingReview.rating
                                  ? 'fill-amber-400 text-amber-400'
                                  : 'text-slate-300'
                              }`}
                            />
                          ))}
                        </div>
                        <p className="text-[11px] text-on-surface-variant mt-0.5">
                          {existingReview.allowPublicTestimonial
                            ? existingReview.approvedForPublic
                              ? 'Featured publicly in OHIS Cyber Space Testimonials'
                              : 'Allowed for public testimonials (awaiting approval)'
                            : 'Shared privately with the OHIS Cyber Space team'}
                        </p>
                      </div>
                    </div>
                    <p className="text-sm text-on-surface leading-relaxed bg-surface-container-low rounded-xl p-3 border border-outline-variant/70">
                      “{existingReview.comment}”
                    </p>
                    <button
                      type="button"
                      onClick={() => setReviewModalOpen(true)}
                      className="text-xs font-semibold text-primary hover:underline self-start"
                    >
                      Update review or picture
                    </button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <p className="text-sm text-on-surface-variant leading-relaxed">
                      Your order is complete! Share a quick rating, comment, and optional picture so the OHIS Cyber Space team knows how we did.
                    </p>
                    <button
                      type="button"
                      onClick={() => setReviewModalOpen(true)}
                      className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-[10px] bg-primary text-on-primary text-sm font-semibold hover:opacity-90 transition-opacity"
                    >
                      <Star className="w-4 h-4" aria-hidden="true" />
                      <span>Send Review &amp; Picture</span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </aside>
        </div>
      </div>

      {reviewModalOpen && (
        <OrderReviewModal
          orderId={activeOrder.id}
          serviceTitle={activeOrder.serviceTitle}
          existingReview={existingReview}
          onClose={() => setReviewModalOpen(false)}
          onUploadPhoto={uploadReviewPhoto}
          onSubmit={submitOrderReview}
        />
      )}
    </PortalLayout>
  );
}
