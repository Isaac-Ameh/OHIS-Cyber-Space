import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileText,
  HelpCircle,
  MessageSquare,
  Receipt,
  Send,
  ThumbsUp,
  Upload,
  UserCheck,
  X,
  XCircle,
} from 'lucide-react';
import { formatNaira } from '../../data/seed';
import { ORDER_STAGES, type OrderFile, type OrderItem } from '../../data/types';

export interface AssignableStaffOption {
  clerkUserId: string;
  fullName: string;
  role: 'owner' | 'staff';
  specialties?: string[];
  activeCount: number;
}

interface OrderDetailDrawerProps {
  order: OrderItem;
  isOwner: boolean;
  currentUserId?: string;
  staffMembers: AssignableStaffOption[];
  onClose: () => void;
  onAssignOrder: (orderId: string, assigneeUserId: string | null) => Promise<boolean>;
  onClaimOrder: (orderId: string) => Promise<boolean>;
  onOpenOrderChat?: (orderId: string) => void;
  onIssueQuote: (orderId: string, amount: number, note?: string) => Promise<void>;
  onApproveOrder: (orderId: string, note?: string) => Promise<void>;
  onDeclineOrder: (orderId: string, reason: string) => Promise<boolean>;
  onRequestMoreInfo: (orderId: string, note: string) => Promise<boolean>;
  onSetStage: (orderId: string, stageIndex: number, detail?: string) => Promise<void>;
  onUploadDeliverable: (orderId: string, deliverableName: string, rawFile?: File) => Promise<boolean>;
  onDownloadFile: (orderId: string, file: OrderFile) => Promise<void>;
  onSendReminder: (orderId: string) => void;
}

export function OrderDetailDrawer({
  order,
  isOwner,
  currentUserId,
  staffMembers,
  onClose,
  onAssignOrder,
  onClaimOrder,
  onOpenOrderChat,
  onIssueQuote,
  onApproveOrder,
  onDeclineOrder,
  onRequestMoreInfo,
  onSetStage,
  onUploadDeliverable,
  onDownloadFile,
  onSendReminder,
}: OrderDetailDrawerProps) {
  const [assigning, setAssigning] = useState(false);
  const [quoteAmount, setQuoteAmount] = useState(String(order.amount ?? 15000));
  const [quoteNote, setQuoteNote] = useState('');
  const [quoting, setQuoting] = useState(false);

  const [approving, setApproving] = useState(false);
  const [showInfoBox, setShowInfoBox] = useState(false);
  const [infoPrompt, setInfoPrompt] = useState('');
  const [sendingInfoReq, setSendingInfoReq] = useState(false);

  const [showDeclineBox, setShowDeclineBox] = useState(false);
  const [declineReason, setDeclineReason] = useState('');
  const [declining, setDeclining] = useState(false);

  const [selectedStage, setSelectedStage] = useState<number>(order.stageIndex);
  const [stageNote, setStageNote] = useState('');
  const [updatingStage, setUpdatingStage] = useState(false);

  const [deliverRawFile, setDeliverRawFile] = useState<File | null>(null);
  const [deliverError, setDeliverError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const deliverInputRef = useRef<HTMLInputElement>(null);

  const inputFiles = order.files.filter((f) => f.kind === 'input');
  const deliverableFiles = order.files.filter((f) => f.kind === 'deliverable');
  const isDeclined = order.statusLabel === 'Declined';
  const outstanding =
    order.amount !== null ? Math.max(0, order.amount - order.paidAmount) : 0;

  const handleQuoteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Number(quoteAmount.replace(/[^0-9]/g, ''));
    if (!Number.isFinite(parsed) || parsed < 100) return;
    setQuoting(true);
    try {
      await onIssueQuote(order.id, parsed, quoteNote.trim() || undefined);
      setQuoteNote('');
    } finally {
      setQuoting(false);
    }
  };

  const handleApprove = async () => {
    setApproving(true);
    try {
      await onApproveOrder(order.id);
    } finally {
      setApproving(false);
    }
  };

  const handleRequestInfoSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!infoPrompt.trim()) return;
    setSendingInfoReq(true);
    try {
      const ok = await onRequestMoreInfo(order.id, infoPrompt.trim());
      if (ok) {
        setInfoPrompt('');
        setShowInfoBox(false);
      }
    } finally {
      setSendingInfoReq(false);
    }
  };

  const handleDeclineSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!declineReason.trim()) return;
    setDeclining(true);
    try {
      const ok = await onDeclineOrder(order.id, declineReason.trim());
      if (ok) {
        setDeclineReason('');
        setShowDeclineBox(false);
      }
    } finally {
      setDeclining(false);
    }
  };

  const handleStageSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setUpdatingStage(true);
    try {
      await onSetStage(order.id, selectedStage, stageNote.trim() || undefined);
      setStageNote('');
    } finally {
      setUpdatingStage(false);
    }
  };

  const handleDeliverableSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deliverRawFile) {
      setDeliverError('Please choose a real file from your device before publishing.');
      return;
    }
    setDeliverError(null);
    setUploading(true);
    try {
      const ok = await onUploadDeliverable(order.id, deliverRawFile.name, deliverRawFile);
      if (ok) {
        setDeliverRawFile(null);
        if (deliverInputRef.current) deliverInputRef.current.value = '';
      } else {
        setDeliverError('Upload did not complete. Please check the file and try again.');
      }
    } finally {
      setUploading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#0B192C]/45 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={`Order details for ${order.id}`}
    >
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />
      <aside className="relative z-10 w-full max-w-xl bg-white h-[100dvh] border-l border-slate-200 shadow-2xl flex flex-col">
        {/* Drawer Header */}
        <div className="px-4 sm:px-6 py-4 border-b border-slate-200 bg-[#F8FBFE] flex items-start justify-between gap-3 sm:gap-4">
          <div className="min-w-0">
            <p className="font-mono text-xs font-semibold text-[#00668A]">
              {order.id}
              {order.quotationModeSnapshot ? ` · ${order.quotationModeSnapshot}` : ''}
            </p>
            <h3 className="font-display text-lg font-bold text-[#0B192C] truncate mt-0.5">
              {order.serviceTitle}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {order.customerName} · {order.speed}
              {order.complexityTier ? ` · ${order.complexityTier} Scope` : ''}
              {order.pageCount && order.pageCount > 1 ? ` · ${order.pageCount} pages` : ''} ·{' '}
              {order.createdAt}
            </p>
          </div>
          <button
            type="button"
            aria-label="Close order drawer"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-[#0B192C] shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
          {/* Summary Metrics */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 p-4 rounded-xl bg-[#F8FBFE] border border-slate-200">
            <div>
              <p className="text-[11px] font-medium text-slate-500">Quoted</p>
              <p className="font-mono text-sm font-bold text-[#0B192C] tabular-nums mt-0.5">
                {order.amount !== null ? formatNaira(order.amount) : 'Pending'}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-medium text-slate-500">Paid / Balance</p>
              <p className="font-mono text-sm font-bold text-[#16A34A] tabular-nums mt-0.5">
                {formatNaira(order.paidAmount)}
                {outstanding > 0 && (
                  <span className="block text-[11px] text-[#D97706] font-medium">
                    Bal: {formatNaira(outstanding)}
                  </span>
                )}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-medium text-slate-500">Stage &amp; Revisions</p>
              <p className="text-xs font-semibold text-[#00668A] mt-0.5">
                {order.stageIndex}/10 · {order.statusLabel}
              </p>
              <p className="text-[11px] text-slate-500 font-mono tabular-nums mt-0.5">
                Rev: {order.revisionsUsed ?? 0}/{order.includedRevisions ?? 2}
              </p>
            </div>
          </div>

          {/* Order Assignment & Live Chat Dispatch Bar */}
          <div className="p-4 rounded-xl border border-slate-200 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0 space-y-1 flex-1">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                <UserCheck className="w-3.5 h-3.5 text-[#00668A]" aria-hidden="true" />
                <span>Assigned Handler</span>
              </p>
              {isOwner ? (
                <select
                  aria-label={`Assign order ${order.id}`}
                  disabled={assigning}
                  value={order.assignedToUserId ?? ''}
                  onChange={async (e) => {
                    const nextVal = e.target.value || null;
                    setAssigning(true);
                    try {
                      await onAssignOrder(order.id, nextVal);
                    } finally {
                      setAssigning(false);
                    }
                  }}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-[#F8FBFE] text-xs font-semibold text-[#0B192C] focus:border-[#00668A] focus:outline-none disabled:opacity-55"
                >
                  <option value="">Unassigned Queue (Open for Staff)</option>
                  {staffMembers.map((m) => (
                    <option key={m.clerkUserId} value={m.clerkUserId}>
                      {m.fullName} · {m.role === 'owner' ? 'Owner' : 'Staff'} ({m.activeCount}{' '}
                      active)
                      {m.specialties && m.specialties.length > 0
                        ? ` — ${m.specialties.slice(0, 2).join(', ')}`
                        : ''}
                    </option>
                  ))}
                </select>
              ) : (
                <div className="flex flex-wrap items-center gap-2.5 pt-0.5">
                  <span className="text-xs font-semibold text-[#0B192C]">
                    {order.assignedToUserId
                      ? order.assignedToUserId === currentUserId
                        ? 'Assigned to you'
                        : order.assignedToName || 'Assigned'
                      : 'Unassigned Queue'}
                  </span>
                  {!order.assignedToUserId && (
                    <button
                      type="button"
                      disabled={assigning}
                      onClick={async () => {
                        setAssigning(true);
                        try {
                          await onClaimOrder(order.id);
                        } finally {
                          setAssigning(false);
                        }
                      }}
                      className="px-3 py-1.5 rounded-lg bg-[#00668A] text-white text-xs font-semibold hover:bg-[#00516E] disabled:opacity-55"
                    >
                      {assigning ? 'Claiming...' : 'Claim Order'}
                    </button>
                  )}
                </div>
              )}
            </div>

            {onOpenOrderChat && (
              <button
                type="button"
                onClick={() => onOpenOrderChat(order.id)}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-[#F8FBFE] text-xs font-semibold text-[#0B192C] hover:border-[#00668A] hover:text-[#00668A] whitespace-nowrap shrink-0"
              >
                <MessageSquare className="w-3.5 h-3.5 text-[#00668A]" aria-hidden="true" />
                <span>Open Order Chat</span>
              </button>
            )}
          </div>

          {/* Active Notices (Declined or Action Required) */}
          {isDeclined && (
            <div className="rounded-xl bg-red-50 border border-red-200 p-4 text-xs text-red-900 space-y-1">
              <p className="font-bold flex items-center gap-1.5">
                <XCircle className="w-4 h-4 text-red-600" aria-hidden="true" />
                <span>Order Declined</span>
              </p>
              <p>{order.declineReason || 'Declined by administration.'}</p>
            </div>
          )}

          {!isDeclined && order.actionRequiredBy === 'customer' && order.actionRequiredNote && (
            <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 text-xs text-amber-950 space-y-1">
              <p className="font-bold flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4 text-amber-700" aria-hidden="true" />
                <span>Waiting on Customer</span>
              </p>
              <p>{order.actionRequiredNote}</p>
            </div>
          )}

          {/* Owner Decision Controls: Approve / Request Info / Decline */}
          {!isDeclined && order.stageIndex < 10 && (
            <div className="p-4 rounded-xl border border-slate-200 bg-white space-y-3">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Owner Request Decision &amp; Follow-up
              </h4>
              <div className="flex flex-wrap gap-2">
                {order.stageIndex <= 4 && (
                  <button
                    type="button"
                    disabled={approving}
                    onClick={() => void handleApprove()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 disabled:opacity-55 transition-colors"
                  >
                    <ThumbsUp className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{approving ? 'Approving...' : 'Approve Request'}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setShowInfoBox((v) => !v);
                    setShowDeclineBox(false);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-sky-200 bg-[#F0F9FF] text-[#00668A] text-xs font-semibold hover:bg-[#E0F2FE] transition-colors"
                >
                  <HelpCircle className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Request Additional Info</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowDeclineBox((v) => !v);
                    setShowInfoBox(false);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-red-200 bg-red-50 text-red-700 text-xs font-semibold hover:bg-red-100 transition-colors"
                >
                  <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Decline Request</span>
                </button>
              </div>

              {showInfoBox && (
                <form
                  onSubmit={handleRequestInfoSubmit}
                  className="pt-2 border-t border-slate-100 space-y-2.5"
                >
                  <textarea
                    rows={2}
                    required
                    value={infoPrompt}
                    onChange={(e) => setInfoPrompt(e.target.value)}
                    placeholder="Ask the customer for missing files, portal credentials, or clarification..."
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs text-[#0B192C] focus:border-[#00668A] focus:outline-none"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowInfoBox(false)}
                      className="px-3 py-1.5 rounded-lg text-xs text-slate-500 hover:bg-slate-100"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={sendingInfoReq || !infoPrompt.trim()}
                      className="px-3.5 py-1.5 rounded-lg bg-[#00668A] text-white text-xs font-semibold hover:bg-[#00516E] disabled:opacity-50"
                    >
                      {sendingInfoReq ? 'Sending...' : 'Notify Customer'}
                    </button>
                  </div>
                </form>
              )}

              {showDeclineBox && (
                <form
                  onSubmit={handleDeclineSubmit}
                  className="pt-2 border-t border-slate-100 space-y-2.5"
                >
                  <textarea
                    rows={2}
                    required
                    value={declineReason}
                    onChange={(e) => setDeclineReason(e.target.value)}
                    placeholder="Provide a polite, clear reason for declining this request..."
                    className="w-full px-3 py-2 rounded-lg border border-red-300 text-xs text-[#0B192C] focus:border-red-500 focus:outline-none"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowDeclineBox(false)}
                      className="px-3 py-1.5 rounded-lg text-xs text-slate-500 hover:bg-slate-100"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={declining || !declineReason.trim()}
                      className="px-3.5 py-1.5 rounded-lg bg-red-600 text-white text-xs font-semibold hover:bg-red-700 disabled:opacity-50"
                    >
                      {declining ? 'Declining...' : 'Confirm Decline'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}

          {/* Customer Brief & Add-ons */}
          <div className="space-y-2">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Customer Brief &amp; Options
            </h4>
            <div className="p-4 rounded-xl border border-slate-200 bg-white space-y-2.5">
              <p className="text-sm text-[#0B192C] leading-relaxed whitespace-pre-wrap">
                {order.notes || 'No additional instructions provided.'}
              </p>
              {order.addonsSelected.length > 0 && (
                <p className="text-xs text-slate-500 pt-2 border-t border-slate-100">
                  Selected add-ons:{' '}
                  <span className="text-[#0B192C] font-medium">
                    {order.addonsSelected.join(' · ')}
                  </span>
                </p>
              )}
            </div>
          </div>

          {/* Customer Input Files & Deliverables */}
          <div className="space-y-3">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Private Order Files ({order.files.length})
            </h4>
            {order.files.length === 0 ? (
              <p className="text-xs text-slate-500 p-3.5 rounded-xl border border-slate-200 bg-slate-50">
                No files uploaded on this order yet.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 overflow-hidden">
                {[...inputFiles, ...deliverableFiles].map((file) => (
                  <div
                    key={file.id}
                    className="px-4 py-3 flex items-center justify-between gap-3 bg-white"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <FileText className="w-4 h-4 text-[#00668A] shrink-0" aria-hidden="true" />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#0B192C] truncate">{file.name}</p>
                        <p className="text-[11px] text-slate-500 tabular-nums">
                          {file.kind === 'deliverable' ? 'Deliverable' : 'Customer Upload'} ·{' '}
                          {file.sizeLabel} · {file.uploadedAt}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void onDownloadFile(order.id, file)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-[#00668A] hover:bg-[#F0F9FF] shrink-0"
                    >
                      <Download className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Download</span>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Issue / Revise Quotation */}
          <form
            onSubmit={handleQuoteSubmit}
            className="p-4 rounded-xl border border-slate-200 bg-[#F8FBFE] space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Receipt className="w-4 h-4 text-[#00668A]" aria-hidden="true" />
                <h4 className="text-xs font-semibold uppercase tracking-wider text-[#0B192C]">
                  {order.amount === null ? 'Issue Formal Quotation' : 'Send Revised Quotation'}
                </h4>
              </div>
              {order.statusLabel === 'Awaiting Payment' && (
                <button
                  type="button"
                  onClick={() => onSendReminder(order.id)}
                  className="text-xs font-semibold text-[#00668A] hover:underline"
                >
                  Send Payment Reminder
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <input
                type="number"
                min={100}
                step={100}
                required
                value={quoteAmount}
                onChange={(e) => setQuoteAmount(e.target.value)}
                aria-label="Quotation amount in Naira"
                className="px-3 py-2 rounded-lg border border-slate-300 bg-white font-mono text-sm tabular-nums text-[#0B192C] focus:border-[#00668A] focus:outline-none"
              />
              <input
                type="text"
                value={quoteNote}
                onChange={(e) => setQuoteNote(e.target.value)}
                placeholder="Scope / line item description..."
                className="sm:col-span-2 px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs text-[#0B192C] focus:border-[#00668A] focus:outline-none"
              />
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={quoting}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#00668A] text-white text-xs font-semibold hover:bg-[#00516E] disabled:opacity-55"
              >
                <Send className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{quoting ? 'Sending...' : 'Issue Quotation'}</span>
              </button>
            </div>
          </form>

          {/* Upload Deliverable */}
          <form
            onSubmit={handleDeliverableSubmit}
            className="p-4 rounded-xl border border-slate-200 bg-white space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Upload className="w-4 h-4 text-[#00668A]" aria-hidden="true" />
                <h4 className="text-xs font-semibold uppercase tracking-wider text-[#0B192C]">
                  Upload Completed Deliverable
                </h4>
              </div>
              {deliverableFiles.length > 0 && (
                <span className="text-[11px] font-semibold text-emerald-700">
                  {deliverableFiles.length} file{deliverableFiles.length === 1 ? '' : 's'} uploaded
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500">
              Select the finished document from your device. It will be stored privately and unlocked for the customer to download and review (Stage 7).
            </p>
            <input
              ref={deliverInputRef}
              type="file"
              onChange={(e) => {
                const file = e.target.files?.[0] ?? null;
                setDeliverRawFile(file);
                if (file) setDeliverError(null);
              }}
              className="block w-full text-xs text-slate-600 file:mr-3 file:px-3 file:py-1.5 file:rounded-lg file:border file:border-slate-300 file:bg-[#F8FBFE] file:text-xs file:font-semibold file:text-[#0B192C]"
            />
            {deliverRawFile && (
              <p className="text-xs text-emerald-700 font-medium truncate">
                Ready to upload: <span className="font-mono">{deliverRawFile.name}</span> (
                {deliverRawFile.size < 1024 * 1024
                  ? `${Math.max(1, Math.round(deliverRawFile.size / 1024))} KB`
                  : `${(deliverRawFile.size / (1024 * 1024)).toFixed(1)} MB`}
                )
              </p>
            )}
            {deliverError && (
              <p className="text-xs font-medium text-red-600">{deliverError}</p>
            )}
            <div className="flex items-center justify-end gap-2">
              <button
                type="submit"
                disabled={uploading || !deliverRawFile}
                className="px-4 py-2 rounded-lg bg-[#0B192C] text-white text-xs font-semibold whitespace-nowrap hover:bg-[#00668A] disabled:opacity-45 disabled:cursor-not-allowed transition-colors"
              >
                {uploading ? 'Uploading & Publishing...' : 'Upload & Publish Deliverable'}
              </button>
            </div>
          </form>

          {/* 10-Stage Workflow Control */}
          <form
            onSubmit={handleStageSubmit}
            className="p-4 rounded-xl border border-slate-200 bg-white space-y-3"
          >
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#00668A]" aria-hidden="true" />
              <h4 className="text-xs font-semibold uppercase tracking-wider text-[#0B192C]">
                Update Order Stage (1–10)
              </h4>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <select
                value={selectedStage}
                onChange={(e) => setSelectedStage(Number(e.target.value))}
                className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-medium text-[#0B192C] focus:border-[#00668A] focus:outline-none"
              >
                {ORDER_STAGES.map((stageName, idx) => (
                  <option key={stageName} value={idx + 1}>
                    {idx + 1}. {stageName}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={stageNote}
                onChange={(e) => setStageNote(e.target.value)}
                placeholder="Optional timeline note for customer..."
                className="px-3 py-2 rounded-lg border border-slate-300 text-xs text-[#0B192C] focus:border-[#00668A] focus:outline-none"
              />
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={updatingStage}
                className="px-4 py-2 rounded-lg border border-slate-300 bg-[#F8FBFE] text-xs font-semibold text-[#0B192C] hover:border-[#00668A] hover:text-[#00668A] disabled:opacity-55"
              >
                {updatingStage ? 'Updating...' : 'Save Stage Update'}
              </button>
            </div>
          </form>

          {/* Recent Timeline */}
          <div className="space-y-2.5">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Activity History
            </h4>
            <div className="space-y-2">
              {order.timeline
                .slice()
                .reverse()
                .map((ev, idx) => (
                  <div
                    key={`${ev.stage}-${idx}`}
                    className="p-3 rounded-lg border border-slate-100 bg-[#F8FBFE]/70 flex items-start justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#0B192C]">
                        Stage {ev.stage} · {ev.title}
                      </p>
                      <p className="text-xs text-slate-600 mt-0.5">{ev.detail}</p>
                    </div>
                    <span className="text-[11px] font-mono text-slate-400 whitespace-nowrap shrink-0 tabular-nums">
                      {ev.timestamp}
                    </span>
                  </div>
                ))}
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
}
