import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Headset, Paperclip, RefreshCw, Send, UserPlus, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { PortalLayout } from '../components/PortalLayout';

export function MessagingPage() {
  const {
    threads: allThreads,
    selectedThreadId,
    isLiveBackend,
    currentUserProfile,
    navigate,
    openContactSupport,
    sendMessage,
    syncThreadMessages,
    uploadOrderFile,
    escalateToOwner,
    showToast,
  } = useApp();
  const [search, setSearch] = useState('');
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [syncingNow, setSyncingNow] = useState(false);
  const [mobileShowList, setMobileShowList] = useState<boolean>(!selectedThreadId);
  const [attachmentName, setAttachmentName] = useState<string | undefined>(undefined);
  const [attachmentFile, setAttachmentFile] = useState<File | null>(null);
  const attachRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const threads = useMemo(
    () =>
      isLiveBackend
        ? currentUserProfile
          ? allThreads.filter(
              (t) => !t.customerId || t.customerId === currentUserProfile.clerkUserId
            )
          : []
        : allThreads,
    [allThreads, isLiveBackend, currentUserProfile]
  );

  const filteredThreads = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return threads;
    return threads.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.eyebrow.toLowerCase().includes(q) ||
        t.messages.some((m) => m.text.toLowerCase().includes(q))
    );
  }, [threads, search]);

  const activeThread =
    threads.find((t) => t.id === selectedThreadId) ?? filteredThreads[0] ?? threads[0];
  const activeThreadId = activeThread?.id ?? '';
  const activeMessagesCount = activeThread?.messages.length ?? 0;

  // Visibility-aware live 5-second delta sync + instant refresh on window focus
  useEffect(() => {
    if (!isLiveBackend || !activeThreadId) return;
    void syncThreadMessages(activeThreadId);

    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void syncThreadMessages(activeThreadId);
      }
    }, 5_000);

    const handleResume = () => {
      if (document.visibilityState === 'visible') {
        void syncThreadMessages(activeThreadId);
      }
    };
    window.addEventListener('focus', handleResume);
    document.addEventListener('visibilitychange', handleResume);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', handleResume);
      document.removeEventListener('visibilitychange', handleResume);
    };
  }, [isLiveBackend, activeThreadId, syncThreadMessages]);

  // Auto-scroll smoothly when active thread or message count updates
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [activeThreadId, activeMessagesCount]);

  const handleManualSync = async () => {
    if (!activeThreadId || !isLiveBackend) return;
    setSyncingNow(true);
    try {
      await syncThreadMessages(activeThreadId);
    } finally {
      setSyncingNow(false);
    }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeThread || sending || (!draft.trim() && !attachmentName)) return;
    setSending(true);
    try {
      if (activeThread.orderId && attachmentFile && attachmentName) {
        const sizeKb = Math.max(1, Math.round(attachmentFile.size / 1024));
        await uploadOrderFile(
          activeThread.orderId,
          {
            id: `file-msg-${Date.now()}`,
            name: attachmentName,
            sizeLabel: sizeKb >= 1024 ? `${(sizeKb / 1024).toFixed(1)} MB` : `${sizeKb} KB`,
            uploadedBy: 'customer',
            kind: 'input',
            uploadedAt: 'Just now',
          },
          attachmentFile
        );
      }
      await sendMessage(
        activeThread.id,
        draft.trim() || `Attached file: ${attachmentName}`,
        attachmentName
      );
      setDraft('');
      setAttachmentName(undefined);
      setAttachmentFile(null);
    } finally {
      setSending(false);
    }
  };

  return (
    <PortalLayout title="Messages & Order Support">
      <div className="bg-surface-container-lowest border border-outline-variant rounded-2xl overflow-hidden grid grid-cols-1 md:grid-cols-12 min-h-[520px] md:min-h-[600px]">
        {/* Threads List */}
        <div
          className={`md:col-span-4 border-b md:border-b-0 md:border-r border-outline-variant flex-col ${
            mobileShowList || !activeThread ? 'flex' : 'hidden md:flex'
          }`}
        >
          <div className="p-4 border-b border-outline-variant">
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search conversations..."
              className="w-full px-3.5 py-2.5 sm:py-2 rounded-[10px] bg-surface-container-low border border-outline-variant text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-brand-sky/30"
            />
          </div>
          <div className="divide-y divide-surface-variant overflow-y-auto flex-1 max-h-[420px] md:max-h-none">
            {filteredThreads.map((thread) => {
              const active = thread.id === activeThread?.id;
              const lastMsg = thread.messages[thread.messages.length - 1];
              return (
                <button
                  key={thread.id}
                  type="button"
                  onClick={() => {
                    navigate('messaging', { threadId: thread.id });
                    setMobileShowList(false);
                  }}
                  className={`w-full text-left p-4 flex flex-col gap-1 transition-colors ${
                    active ? 'bg-surface-container' : 'hover:bg-surface-container-low'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`text-xs font-semibold truncate ${
                        thread.orderId ? 'font-mono text-primary' : 'text-primary'
                      }`}
                    >
                      {thread.eyebrow}
                    </span>
                    <span className="text-[11px] text-on-surface-variant whitespace-nowrap shrink-0">
                      {thread.lastUpdated}
                    </span>
                  </div>
                  <p className="text-sm font-semibold text-on-surface truncate">{thread.title}</p>
                  {lastMsg && (
                    <p className="text-xs text-on-surface-variant truncate">{lastMsg.text}</p>
                  )}
                </button>
              );
            })}
          </div>
          <div className="p-3.5 border-t border-outline-variant bg-surface-container-low flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-on-surface-variant">Need direct human support?</span>
            <button
              type="button"
              onClick={() =>
                openContactSupport({
                  topic: activeThread?.orderId
                    ? `Order ${activeThread.orderId} Support`
                    : 'Customer Portal Support',
                })
              }
              className="inline-flex items-center gap-1.5 font-semibold text-primary hover:underline whitespace-nowrap"
            >
              <Headset className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Message Support Desk</span>
            </button>
          </div>
        </div>

        {/* Active Conversation */}
        {activeThread ? (
          <div
            className={`md:col-span-8 flex-col justify-between min-h-[460px] md:min-h-[480px] ${
              mobileShowList ? 'hidden md:flex' : 'flex'
            }`}
          >
            <div className="p-4 sm:p-5 border-b border-outline-variant flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                <button
                  type="button"
                  onClick={() => setMobileShowList(true)}
                  aria-label="Back to conversations"
                  className="md:hidden inline-flex items-center justify-center w-9 h-9 rounded-[10px] border border-outline-variant text-on-surface shrink-0"
                >
                  <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                </button>
                <div className="min-w-0">
                  <h2 className="text-sm font-semibold text-on-surface truncate">
                    {activeThread.orderId
                      ? `Order ${activeThread.orderId} · ${activeThread.title}`
                      : activeThread.title}
                  </h2>
                  <p className="text-xs text-on-surface-variant truncate">
                    {activeThread.assignedTo
                      ? `Handled by ${activeThread.assignedTo}`
                      : activeThread.subtitle}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {isLiveBackend && (
                  <button
                    type="button"
                    aria-label="Check for new messages"
                    onClick={() => void handleManualSync()}
                    disabled={syncingNow}
                    className="inline-flex items-center justify-center w-8 h-8 rounded-[10px] border border-outline-variant text-on-surface-variant hover:text-primary hover:border-brand-sky disabled:opacity-50"
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 ${syncingNow ? 'animate-spin' : ''}`}
                      aria-hidden="true"
                    />
                  </button>
                )}
                {activeThread.isAiThread && (
                  <button
                    type="button"
                    onClick={() =>
                      escalateToOwner(
                        activeThread.title,
                        `Customer requested owner review inside ${activeThread.title}.`,
                        activeThread.id
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] border border-outline-variant text-on-surface text-xs font-semibold hover:border-brand-sky whitespace-nowrap"
                  >
                    <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Escalate to Owner</span>
                  </button>
                )}
                {activeThread.orderId && (
                  <button
                    type="button"
                    onClick={() => navigate('order-tracking', { orderId: activeThread.orderId })}
                    className="px-3 py-1.5 rounded-[10px] bg-surface-container text-primary text-xs font-semibold hover:bg-secondary-container whitespace-nowrap"
                  >
                    View Order
                  </button>
                )}
              </div>
            </div>

            <div className="flex-1 p-4 sm:p-5 flex flex-col gap-3.5 sm:gap-4 overflow-y-auto bg-surface-container-low max-h-[56dvh] md:max-h-[440px]">
              {activeThread.messages.map((msg) => {
                const isCustomer = msg.sender === 'customer';
                return (
                  <div
                    key={msg.id}
                    className={`max-w-[88%] sm:max-w-md rounded-xl p-3.5 flex flex-col gap-1 ${
                      isCustomer
                        ? 'self-end bg-primary text-on-primary'
                        : 'self-start bg-surface-container-lowest border border-outline-variant text-on-surface'
                    }`}
                  >
                    {!isCustomer && (
                      <span className="text-xs font-semibold text-primary">
                        {msg.senderLabel}
                      </span>
                    )}
                    <p className="text-sm leading-relaxed whitespace-pre-wrap">{msg.text}</p>
                    {msg.attachmentName && (
                      <span
                        className={`text-xs font-mono ${
                          isCustomer ? 'opacity-90' : 'text-on-surface-variant'
                        }`}
                      >
                        Attachment: {msg.attachmentName}
                      </span>
                    )}
                    <span
                      className={`text-[11px] ${
                        isCustomer ? 'opacity-80' : 'text-on-surface-variant'
                      }`}
                    >
                      {msg.timestamp}
                    </span>
                  </div>
                );
              })}
              <div ref={messagesEndRef} />
            </div>

            <form
              onSubmit={handleSend}
              className="p-3 sm:p-4 border-t border-outline-variant bg-surface flex flex-col gap-2"
            >
              {attachmentName && (
                <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-surface-container-low border border-outline-variant text-xs">
                  <span className="font-mono text-on-surface truncate">
                    Attached: {attachmentName}
                  </span>
                  <button
                    type="button"
                    aria-label="Remove attachment"
                    onClick={() => {
                      setAttachmentName(undefined);
                      setAttachmentFile(null);
                    }}
                    className="text-on-surface-variant hover:text-on-surface shrink-0"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              )}
              <div className="flex items-center gap-2 sm:gap-3">
                <input
                  ref={attachRef}
                  type="file"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      setAttachmentName(file.name);
                      setAttachmentFile(file);
                      showToast(`Attached ${file.name}.`, 'info');
                    }
                    e.target.value = '';
                  }}
                />
                <button
                  type="button"
                  aria-label="Attach file"
                  onClick={() => attachRef.current?.click()}
                  className="inline-flex items-center justify-center w-10 h-10 rounded-[10px] border border-outline-variant text-on-surface-variant hover:text-primary shrink-0"
                >
                  <Paperclip className="w-4 h-4" />
                </button>
                <input
                  type="text"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  disabled={sending}
                  placeholder={
                    attachmentName
                      ? `Add a note for ${attachmentName}...`
                      : 'Write a message to OHIS Cyber Space...'
                  }
                  className="flex-1 min-w-0 px-3.5 sm:px-4 py-2.5 rounded-[10px] bg-surface-container-low border border-outline-variant text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-brand-sky/30 disabled:opacity-60"
                />
                <button
                  type="submit"
                  disabled={sending || (!draft.trim() && !attachmentName)}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 sm:px-5 py-2.5 rounded-[10px] bg-primary text-on-primary text-sm font-semibold whitespace-nowrap shrink-0 hover:opacity-90 disabled:opacity-50 transition-opacity"
                >
                  <span className="hidden sm:inline">{sending ? 'Sending...' : 'Send'}</span>
                  <Send className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </form>
          </div>
        ) : (
          <div className="md:col-span-8 flex flex-col items-center justify-center p-10 text-center gap-3">
            <p className="text-sm font-semibold text-on-surface">
              {threads.length === 0
                ? 'You have no order conversations yet'
                : 'Select a conversation to view messages'}
            </p>
            <p className="text-xs text-on-surface-variant max-w-sm">
              Order message threads appear automatically when you submit a request, or you can reach
              our human specialists directly anytime inside your portal.
            </p>
            <button
              type="button"
              onClick={() => openContactSupport({ topic: 'Customer Portal Support' })}
              className="mt-1 px-4 py-2 rounded-[10px] bg-primary text-on-primary text-xs font-semibold hover:opacity-90 transition-opacity"
            >
              Contact Human Support
            </button>
          </div>
        )}
      </div>
    </PortalLayout>
  );
}
