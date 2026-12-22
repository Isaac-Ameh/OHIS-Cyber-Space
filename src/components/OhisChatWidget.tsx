import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Headset,
  MessageSquare,
  RotateCcw,
  Send,
  UserPlus,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';

interface UiMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
}

const STARTER_PROMPTS = [
  'Help me choose the right service',
  'What are your starting prices?',
  'How do quotations and Paystack work?',
  'I need a custom request quote',
];

function timeLabel(): string {
  return new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

function makeWelcomeMessage(): UiMessage {
  return {
    id: 'ohis-welcome',
    role: 'assistant',
    content:
      "Hello! I'm OHIS, the AI customer representative for OHIS Cyber Space.\n\nTell me what you need help with—whether it's an online registration, professional CV, project formatting, graphic design, website, or data analysis—and I'll guide you to the right service, starting price, and next steps.",
    timestamp: timeLabel(),
  };
}

function FormattedMessageText({ text }: { text: string }) {
  const blocks = text.split('\n');
  return (
    <div className="space-y-1.5">
      {blocks.map((line, index) => {
        const trimmed = line.trim();
        if (!trimmed) {
          return <div key={index} className="h-1" aria-hidden="true" />;
        }
        if (trimmed.startsWith('- ') || trimmed.startsWith('• ')) {
          return (
            <div key={index} className="flex items-start gap-2">
              <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-[#0284C7] shrink-0" aria-hidden="true" />
              <span>{trimmed.slice(2)}</span>
            </div>
          );
        }
        return <p key={index}>{trimmed}</p>;
      })}
    </div>
  );
}

export function OhisChatWidget() {
  const { services, navigate, escalateToOwner, showToast } = useApp();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<UiMessage[]>(() => [makeWelcomeMessage()]);
  const [draft, setDraft] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lastFailedPrompt, setLastFailedPrompt] = useState<string | null>(null);

  const listEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const hasUserMessages = messages.some((m) => m.role === 'user');

  useEffect(() => {
    if (open) {
      listEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [messages, isLoading, open]);

  useEffect(() => {
    if (!open) return;
    const focusTimer = window.setTimeout(() => inputRef.current?.focus(), 120);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  // Surface a helpful link if OHIS's latest reply mentions one of the catalogue services
  const suggestedService = useMemo(() => {
    const lastAssistant = [...messages].reverse().find((m) => m.role === 'assistant' && m.id !== 'ohis-welcome');
    if (!lastAssistant) return null;
    const lower = lastAssistant.content.toLowerCase();
    return (
      services.find((srv) => {
        const nameLower = srv.name.toLowerCase();
        if (lower.includes(nameLower)) return true;
        if (srv.id === 'srv-registrations' && (lower.includes('jamb') || lower.includes('waec') || lower.includes('registration'))) {
          return true;
        }
        if (srv.id === 'srv-cv' && (lower.includes('cv') || lower.includes('resume'))) {
          return true;
        }
        if (srv.id === 'srv-project-compilation' && (lower.includes('project compilation') || lower.includes('formatting'))) {
          return true;
        }
        if (srv.id === 'srv-python-data' && (lower.includes('python') || lower.includes('data analysis'))) {
          return true;
        }
        return false;
      }) ?? null
    );
  }, [messages, services]);

  const sendToOhis = async (textToSend: string, reuseExistingUserMessage = false) => {
    const trimmed = textToSend.trim();
    if (!trimmed || isLoading) return;

    setErrorMsg(null);
    setLastFailedPrompt(null);

    const nextMessages: UiMessage[] = reuseExistingUserMessage
      ? messages
      : [
          ...messages,
          {
            id: `u-${Date.now()}`,
            role: 'user',
            content: trimmed,
            timestamp: timeLabel(),
          },
        ];

    if (!reuseExistingUserMessage) {
      setMessages(nextMessages);
      setDraft('');
    }

    // Build validated payload (skip synthetic welcome banner, keep recent 14 turns)
    const apiMessages = nextMessages
      .filter((m) => m.id !== 'ohis-welcome')
      .slice(-14)
      .map((m) => ({ role: m.role, content: m.content }));

    setIsLoading(true);
    try {
      const response = await fetch('/api/ohis-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: apiMessages }),
      });

      const data = (await response.json().catch(() => ({}))) as {
        reply?: string;
        error?: string;
      };

      if (!response.ok || !data.reply) {
        throw new Error(
          data.error ||
            'OHIS could not respond right now. Please try again or reach OHIS Cyber Space at 0911 338 0413.'
        );
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: data.reply!.trim(),
          timestamp: timeLabel(),
        },
      ]);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Network error contacting OHIS. Please check your connection and try again.';
      setErrorMsg(msg);
      setLastFailedPrompt(trimmed);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendToOhis(draft);
  };

  const handleReset = () => {
    setMessages([makeWelcomeMessage()]);
    setErrorMsg(null);
    setLastFailedPrompt(null);
    setDraft('');
  };

  const handleEscalate = async () => {
    const recentUserNotes = messages
      .filter((m) => m.role === 'user')
      .slice(-3)
      .map((m) => m.content)
      .join(' | ');

    const summary = recentUserNotes
      ? `Escalated from OHIS chat: "${recentUserNotes.slice(0, 240)}"`
      : 'Customer requested human support via OHIS chat widget.';

    const targetThreadId = await escalateToOwner(
      'Support Escalation via OHIS',
      summary,
      'thread-ai-data'
    );
    setOpen(false);
    navigate('messaging', { threadId: targetThreadId || 'thread-ai-data' });
    showToast('Connected your chat summary to OHIS Cyber Space human support.', 'success');
  };

  return (
    <div className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-50 flex flex-col items-end">
      {/* Expanded Chat Window */}
      {open && (
        <section
          role="dialog"
          aria-modal="false"
          aria-label="Chat with OHIS, AI Customer Representative for OHIS Cyber Space"
          className="mb-3 w-[calc(100vw-2rem)] sm:w-[400px] max-h-[min(620px,calc(100vh-6.5rem))] rounded-2xl bg-white border border-sky-200/90 shadow-[0_24px_60px_-18px_rgba(11,25,44,0.32)] flex flex-col overflow-hidden"
        >
          {/* Header */}
          <header className="bg-[#0B192C] text-white px-4 py-3.5 flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-[#38BDF8] text-[#0B192C] flex items-center justify-center shrink-0 font-display font-bold text-base">
                O
              </div>
              <div className="min-w-0">
                <h2 className="font-display text-base font-bold leading-tight text-white truncate">
                  OHIS
                </h2>
                <p className="text-[11px] text-sky-200/90 leading-tight mt-0.5 truncate">
                  AI Customer Rep · OHIS Cyber Space
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={handleReset}
                title="Start a new conversation"
                aria-label="Start a new conversation"
                className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close chat with OHIS"
                className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </header>

          {/* Messages Feed */}
          <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3.5 bg-[#F8FBFE]">
            {messages.map((msg) => {
              const isUser = msg.role === 'user';
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[86%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
                      isUser
                        ? 'bg-[#00668A] text-white rounded-br-md'
                        : 'bg-white border border-sky-100 text-[#0F172A] rounded-bl-md shadow-[0_2px_10px_-6px_rgba(11,25,44,0.12)]'
                    }`}
                  >
                    {!isUser && (
                      <p className="text-[11px] font-semibold text-[#00668A] mb-1">OHIS</p>
                    )}
                    <FormattedMessageText text={msg.content} />
                  </div>
                  <span className="mt-1 px-1 text-[10px] text-slate-400">{msg.timestamp}</span>
                </div>
              );
            })}

            {/* Starter Prompts before first customer message */}
            {!hasUserMessages && !isLoading && (
              <div className="pt-1 space-y-2">
                <p className="text-[11px] font-medium text-slate-500 px-0.5">
                  Quick questions to get started:
                </p>
                <div className="flex flex-wrap gap-2">
                  {STARTER_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => void sendToOhis(prompt)}
                      className="text-left text-xs font-medium px-3 py-2 rounded-xl bg-white border border-sky-200/90 text-[#0B192C] hover:border-[#00668A] hover:bg-[#F0F9FF] hover:text-[#00668A] transition-colors"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Contextual Service Quick-Jump */}
            {suggestedService && !isLoading && !errorMsg && (
              <div className="pt-1 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    navigate('service-details', { serviceId: suggestedService.id });
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg bg-[#E0F2FE] text-[#00668A] hover:bg-[#BAE6FD]/80 transition-colors"
                >
                  <span>View {suggestedService.name}</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    navigate('request', { serviceId: suggestedService.id });
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-[#0B192C] hover:border-[#00668A] hover:text-[#00668A] transition-colors"
                >
                  <span>Start Request</span>
                </button>
              </div>
            )}

            {/* Loading Indicator */}
            {isLoading && (
              <div className="flex items-start">
                <div className="rounded-2xl rounded-bl-md bg-white border border-sky-100 px-3.5 py-2.5 text-xs text-slate-500 flex items-center gap-2">
                  <span className="font-semibold text-[#00668A]">OHIS</span>
                  <span>is typing...</span>
                </div>
              </div>
            )}

            {/* Inline Error Banner (No Fake Fallback Replies) */}
            {errorMsg && (
              <div
                role="alert"
                className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-950 space-y-2"
              >
                <div className="flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
                  <p className="leading-relaxed">{errorMsg}</p>
                </div>
                {lastFailedPrompt && (
                  <button
                    type="button"
                    onClick={() => void sendToOhis(lastFailedPrompt, true)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-amber-300 font-semibold text-amber-900 hover:bg-amber-100 transition-colors"
                  >
                    <RotateCcw className="w-3 h-3" aria-hidden="true" />
                    <span>Try again</span>
                  </button>
                )}
              </div>
            )}

            <div ref={listEndRef} />
          </div>

          {/* Human Support Escalation Bar */}
          <div className="px-4 py-2 bg-[#F0F9FF] border-t border-sky-100 flex items-center justify-between gap-2 shrink-0">
            <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-600">
              <Headset className="w-3.5 h-3.5 text-[#00668A] shrink-0" aria-hidden="true" />
              <span>Need a human specialist?</span>
            </span>
            <button
              type="button"
              onClick={handleEscalate}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#00668A] hover:text-[#0B192C] transition-colors whitespace-nowrap"
            >
              <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Escalate to Human Support</span>
            </button>
          </div>

          {/* Composer */}
          <form
            onSubmit={handleSubmit}
            className="p-3 bg-white border-t border-slate-200/80 flex items-center gap-2 shrink-0"
          >
            <label className="flex-1 min-w-0">
              <span className="sr-only">Message OHIS</span>
              <input
                ref={inputRef}
                type="text"
                maxLength={1200}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                disabled={isLoading}
                placeholder="Ask OHIS about services, pricing, or orders..."
                className="w-full px-3.5 py-2.5 rounded-[10px] bg-[#F8FAFC] border border-slate-200 text-sm text-[#0F172A] placeholder:text-slate-400 focus:bg-white focus:border-[#00668A] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]/30 disabled:opacity-60 transition-colors"
              />
            </label>
            <button
              type="submit"
              disabled={isLoading || !draft.trim()}
              aria-label="Send message to OHIS"
              className="inline-flex items-center justify-center w-10 h-10 rounded-[10px] bg-[#00668A] text-white hover:bg-[#00516E] disabled:opacity-45 disabled:hover:bg-[#00668A] transition-colors shrink-0"
            >
              <Send className="w-4 h-4" aria-hidden="true" />
            </button>
          </form>
        </section>
      )}

      {/* Floating Launcher Button */}
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-label={
          open
            ? 'Minimize chat with OHIS'
            : 'Chat with OHIS, AI Customer Representative for OHIS Cyber Space'
        }
        className="group inline-flex items-center gap-2.5 pl-3 pr-4 py-2.5 rounded-2xl bg-[#0B192C] text-white border border-sky-400/30 shadow-[0_14px_34px_-10px_rgba(11,25,44,0.48)] hover:bg-[#00668A] hover:-translate-y-0.5 transition-all duration-200"
      >
        <span className="inline-flex items-center justify-center w-8 h-8 rounded-xl bg-[#38BDF8] text-[#0B192C] shrink-0 transition-transform duration-200 group-hover:scale-105">
          {open ? (
            <X className="w-4 h-4" aria-hidden="true" />
          ) : (
            <MessageSquare className="w-4 h-4" aria-hidden="true" />
          )}
        </span>
        <span className="flex flex-col text-left leading-tight">
          <span className="text-sm font-semibold whitespace-nowrap">
            {open ? 'Close Chat' : 'Chat with OHIS'}
          </span>
          {!open && (
            <span className="text-[11px] text-sky-200/90 whitespace-nowrap">
              OHIS Cyber Space Support
            </span>
          )}
        </span>
      </button>
    </div>
  );
}
