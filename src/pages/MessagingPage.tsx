import React, { useMemo, useRef, useState } from 'react';
import { Paperclip, Send, UserPlus } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { PortalLayout } from '../components/PortalLayout';

export function MessagingPage() {
  const {
    threads,
    selectedThreadId,
    navigate,
    sendMessage,
    escalateToOwner,
    showToast,
  } = useApp();
  const [search, setSearch] = useState('');
  const [draft, setDraft] = useState('');
  const [attachmentName, setAttachmentName] = useState<string | undefined>(undefined);
  const attachRef = useRef<HTMLInputElement>(null);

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

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeThread || (!draft.trim() && !attachmentName)) return;
    sendMessage(
      activeThread.id,
      draft.trim() || `Attached file: ${attachmentName}`,
      attachmentName
    );
    setDraft('');
    setAttachmentName(undefined);
  };

  return (
    <PortalLayout title="Messages & Order Support">
      <div className="bg-surface-container-lowest border border-outline-variant rounded-2xl overflow-hidden grid grid-cols-1 md:grid-cols-12 min-h-[600px]">
        {/* Threads List */}
        <div className="md:col-span-4 border-b md:border-b-0 md:border-r border-outline-variant flex flex-col">
          <div className="p-4 border-b border-outline-variant">
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search conversations..."
              className="w-full px-3.5 py-2 rounded-[10px] bg-surface-container-low border border-outline-variant text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-brand-sky/30"
            />
          </div>
          <div className="divide-y divide-surface-variant overflow-y-auto">
            {filteredThreads.map((thread) => {
              const active = thread.id === activeThread?.id;
              const lastMsg = thread.messages[thread.messages.length - 1];
              return (
                <button
                  key={thread.id}
                  type="button"
                  onClick={() => navigate('messaging', { threadId: thread.id })}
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
        </div>

        {/* Active Conversation */}
        {activeThread ? (
          <div className="md:col-span-8 flex flex-col justify-between min-h-[480px]">
            <div className="p-4 sm:p-5 border-b border-outline-variant flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <h2 className="text-sm font-semibold text-on-surface truncate">
                  {activeThread.orderId
                    ? `Order ${activeThread.orderId} · ${activeThread.title}`
                    : activeThread.title}
                </h2>
                <p className="text-xs text-on-surface-variant">{activeThread.subtitle}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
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

            <div className="flex-1 p-5 flex flex-col gap-4 overflow-y-auto bg-surface-container-low max-h-[440px]">
              {activeThread.messages.map((msg) => {
                const isCustomer = msg.sender === 'customer';
                return (
                  <div
                    key={msg.id}
                    className={`max-w-md rounded-xl p-3.5 flex flex-col gap-1 ${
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
                    <p className="text-sm leading-relaxed">{msg.text}</p>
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
            </div>

            <form
              onSubmit={handleSend}
              className="p-4 border-t border-outline-variant bg-surface flex items-center gap-3"
            >
              <input
                ref={attachRef}
                type="file"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    setAttachmentName(file.name);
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
                placeholder={
                  attachmentName
                    ? `Attached ${attachmentName} — add a note...`
                    : 'Write a message about this order...'
                }
                className="flex-1 min-w-0 px-4 py-2.5 rounded-[10px] bg-surface-container-low border border-outline-variant text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-brand-sky/30"
              />
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-[10px] bg-primary text-on-primary text-sm font-semibold whitespace-nowrap shrink-0 hover:opacity-90 transition-opacity"
              >
                <span>Send</span>
                <Send className="w-4 h-4" aria-hidden="true" />
              </button>
            </form>
          </div>
        ) : (
          <div className="md:col-span-8 flex items-center justify-center p-10 text-sm text-on-surface-variant">
            Select a conversation to view messages.
          </div>
        )}
      </div>
    </PortalLayout>
  );
}
