import React, { useRef, useState } from 'react';
import {
  Check,
  Download,
  FileText,
  MessageSquare,
  RefreshCw,
  Upload,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatNaira } from '../data/seed';
import { ORDER_STAGES } from '../data/types';
import { PortalLayout } from '../components/PortalLayout';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function OrderTrackingPage() {
  const {
    orders,
    selectedOrderId,
    isLiveBackend,
    currentUserProfile,
    navigate,
    uploadOrderFile,
    downloadOrderFile,
    confirmOrderDelivery,
    requestOrderRevision,
  } = useApp();
  const [revisionNote, setRevisionNote] = useState('');
  const [showRevisionInput, setShowRevisionInput] = useState(false);
  const [uploadingFile, setUploadingFile] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const customerOrders = isLiveBackend
    ? currentUserProfile
      ? orders.filter((o) => !o.customerId || o.customerId === currentUserProfile.clerkUserId)
      : orders
    : orders.filter((o) => o.customerName === 'Amina Bello');
  const activeOrder =
    customerOrders.find((o) => o.id === selectedOrderId) ??
    orders.find((o) => o.id === selectedOrderId) ??
    customerOrders[0];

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
  const canReview = activeOrder.stageIndex === 7 || activeOrder.stageIndex === 9;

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

        {/* Order Header */}
        <section className="bg-surface-container-lowest border border-outline-variant rounded-2xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex flex-col gap-1.5">
            <p className="text-xs font-medium text-on-surface-variant">
              <span className="font-mono text-primary font-semibold">{activeOrder.id}</span>
              {' · '}
              Stage {activeOrder.stageIndex} of 10
              {' · '}
              <span className="text-on-surface font-semibold">{activeOrder.statusLabel}</span>
            </p>
            <h2 className="font-headline text-2xl md:text-3xl font-bold text-on-surface">
              {activeOrder.serviceTitle}
            </h2>
            <p className="text-sm text-on-surface-variant tabular-nums">
              Expected delivery: {activeOrder.expectedDelivery}
              {activeOrder.paidAmount > 0
                ? ` · Paid ${formatNaira(activeOrder.paidAmount)} via Paystack`
                : activeOrder.amount !== null
                ? ` · Quoted ${formatNaira(activeOrder.amount)}`
                : ''}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {activeOrder.paidAmount === 0 && activeOrder.amount !== null && (
              <button
                type="button"
                onClick={() => navigate('payments', { orderId: activeOrder.id })}
                className="inline-flex items-center justify-center px-4 py-2.5 rounded-[10px] bg-primary text-on-primary text-sm font-semibold whitespace-nowrap hover:opacity-90"
              >
                Pay {formatNaira(activeOrder.amount)}
              </button>
            )}
            <button
              type="button"
              onClick={() => navigate('messaging', { orderId: activeOrder.id })}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-[10px] bg-secondary-container text-on-secondary-container border border-outline-variant text-sm font-semibold whitespace-nowrap hover:bg-surface-container-highest transition-colors"
            >
              <MessageSquare className="w-4 h-4" aria-hidden="true" />
              <span>Message Team</span>
            </button>
          </div>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* 10-Stage Timeline */}
          <section className="lg:col-span-7 bg-surface-container-lowest border border-outline-variant rounded-2xl p-6 flex flex-col gap-5">
            <h3 className="text-lg font-semibold text-on-surface">Order Progress (10 Stages)</h3>
            <ol className="flex flex-col gap-4">
              {ORDER_STAGES.map((stageName, idx) => {
                const stageNum = idx + 1;
                const event = activeOrder.timeline.find((e) => e.stage === stageNum);
                const isDone =
                  stageNum < activeOrder.stageIndex || activeOrder.stageIndex === 10;
                const isCurrent =
                  stageNum === activeOrder.stageIndex && activeOrder.stageIndex < 10;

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
              <h3 className="text-lg font-semibold text-on-surface">Submitted Files</h3>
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
                        {file.storagePath && (
                          <button
                            type="button"
                            onClick={() => void downloadOrderFile(activeOrder.id, file)}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                          >
                            <Download className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Save</span>
                          </button>
                        )}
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
                disabled={uploadingFile}
                onClick={() => fileInputRef.current?.click()}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-[10px] bg-surface-container text-on-secondary-container border border-outline-variant text-sm font-semibold hover:bg-secondary-container disabled:opacity-55 transition-colors"
              >
                <Upload className="w-4 h-4" aria-hidden="true" />
                <span>{uploadingFile ? 'Uploading securely...' : 'Upload Additional Document'}</span>
              </button>
            </div>

            <div className="bg-surface-container-lowest border border-outline-variant rounded-2xl p-6 flex flex-col gap-3">
              <h3 className="text-lg font-semibold text-on-surface">Deliverables</h3>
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

              {showRevisionInput && (
                <div className="flex flex-col gap-2 pt-2">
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
                      requestOrderRevision(activeOrder.id, revisionNote);
                      setRevisionNote('');
                      setShowRevisionInput(false);
                    }}
                    className="px-4 py-2 rounded-[10px] bg-warning text-on-warning text-xs font-semibold"
                  >
                    Send Revision Request
                  </button>
                </div>
              )}

              <div className="flex items-center gap-3 pt-2">
                <button
                  type="button"
                  disabled={!canReview}
                  onClick={() => confirmOrderDelivery(activeOrder.id)}
                  className="flex-1 px-4 py-2 rounded-[10px] bg-primary text-on-primary text-sm font-semibold whitespace-nowrap disabled:opacity-45 disabled:cursor-not-allowed hover:opacity-90 transition-opacity"
                >
                  Confirm Delivery
                </button>
                <button
                  type="button"
                  disabled={!canReview}
                  onClick={() => setShowRevisionInput((v) => !v)}
                  className="flex-1 px-4 py-2 rounded-[10px] bg-surface-container-low border border-outline-variant text-on-surface text-sm font-semibold whitespace-nowrap disabled:opacity-45 disabled:cursor-not-allowed hover:border-brand-sky"
                >
                  Request Revision
                </button>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </PortalLayout>
  );
}
