import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  ChevronLeft,
  MessageCircle,
  MessageSquare,
  RotateCcw,
  Send,
  UserPlus,
  X,
} from 'lucide-react';
import { OhisMark } from './OhisMark';
import { useApp } from '../context/AppContext';
import { buildWhatsAppSupportUrl } from '../data/pricing';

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

const NUDGE_DISMISSED_KEY = 'ohis_nudge_dismissed_v1';
const WIDGET_TUCKED_KEY = 'ohis_widget_tucked_v1';
const AUTO_POPUP_DELAY_MS = 12_000;
const SCROLL_TRIGGER_RATIO = 0.66; // Entering the final third of the page

function readSessionFlag(key: string): boolean {
  try {
    return window.sessionStorage.getItem(key) === '1';
  } catch {
    return false;
  }
}

function writeSessionFlag(key: string, value: boolean): void {
  try {
    if (value) {
      window.sessionStorage.setItem(key, '1');
    } else {
      window.sessionStorage.removeItem(key);
    }
  } catch {
    // Ignore storage unavailability
  }
}

function timeLabel(): string {
  return new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

function makeWelcomeMessage(): UiMessage {
  return {
    id: 'ohis-welcome',
    role: 'assistant',
    content:
      "Hello! I'm **OHIS**, the AI customer representative for **OHIS Cyber Space**.\n\nTell me what you need help with—such as an online registration, professional CV, project formatting, graphic design, website, or data analysis—and I'll guide you to the right service, starting price, and next steps.",
    timestamp: timeLabel(),
  };
}

/**
 * Safely parses inline markdown (**bold**, *italic*, `code`) into React elements
 * without ever using raw HTML injection.
 */
function renderInlineMarkdown(text: string, isUser: boolean): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  const tokenRegex = /(\*\*[^*\n]+\*\*|__[^_\n]+__|`[^`\n]+`|\*[^*\n]+\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let keyIdx = 0;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (
      (token.startsWith('**') && token.endsWith('**')) ||
      (token.startsWith('__') && token.endsWith('__'))
    ) {
      nodes.push(
        <strong
          key={`b-${keyIdx++}`}
          className={isUser ? 'font-semibold text-white' : 'font-semibold text-[#0B192C]'}
        >
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('`') && token.endsWith('`')) {
      nodes.push(
        <code
          key={`c-${keyIdx++}`}
          className={
            isUser
              ? 'font-mono text-[12px] px-1.5 py-0.5 rounded bg-white/15 text-white'
              : 'font-mono text-[12px] px-1.5 py-0.5 rounded bg-[#F0F9FF] text-[#00668A] border border-sky-100'
          }
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      nodes.push(
        <em key={`i-${keyIdx++}`} className="italic">
          {token.slice(1, -1)}
        </em>
      );
    } else {
      nodes.push(token);
    }
    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return nodes;
}

function isTableSeparatorLine(line: string): boolean {
  const trimmed = line.trim();
  return /^\|?(\s*:?-+:?\s*\|)+\s*:?-+:?\s*\|?$/.test(trimmed);
}

function parseTableRow(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((cell) => cell.trim());
}

function FormattedMessageText({ text, isUser = false }: { text: string; isUser?: boolean }) {
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  const elements: React.ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const trimmed = lines[i].trim();

    // Blank spacer line
    if (!trimmed) {
      i += 1;
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      elements.push(
        <hr
          key={`hr-${i}`}
          className={isUser ? 'border-white/20 my-1.5' : 'border-sky-100 my-1.5'}
        />
      );
      i += 1;
      continue;
    }

    // Markdown table block
    if (
      trimmed.includes('|') &&
      i + 1 < lines.length &&
      isTableSeparatorLine(lines[i + 1])
    ) {
      const headers = parseTableRow(trimmed);
      const rows: string[][] = [];
      i += 2;
      while (i < lines.length && lines[i].trim().includes('|') && !isTableSeparatorLine(lines[i])) {
        rows.push(parseTableRow(lines[i]));
        i += 1;
      }
      elements.push(
        <div
          key={`tbl-${i}`}
          className="my-1.5 overflow-x-auto rounded-xl border border-sky-100 bg-[#F8FBFE]"
        >
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-[#E0F2FE]/60 text-[#0B192C]">
                {headers.map((head, hIdx) => (
                  <th key={hIdx} className="px-2.5 py-1.5 font-semibold border-b border-sky-100">
                    {renderInlineMarkdown(head, false)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, rIdx) => (
                <tr key={rIdx} className="border-b last:border-b-0 border-sky-100/80">
                  {row.map((cell, cIdx) => (
                    <td key={cIdx} className="px-2.5 py-1.5 text-[#0F172A] align-top">
                      {renderInlineMarkdown(cell, false)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      continue;
    }

    // Headings (#, ##, ###, ####)
    const headingMatch = trimmed.match(/^#{1,4}\s+(.+)$/);
    if (headingMatch) {
      elements.push(
        <h3
          key={`h-${i}`}
          className={
            isUser
              ? 'text-[13px] font-bold text-white pt-1'
              : 'text-[13px] font-bold text-[#0B192C] pt-1 tracking-[-0.01em]'
          }
        >
          {renderInlineMarkdown(headingMatch[1], isUser)}
        </h3>
      );
      i += 1;
      continue;
    }

    // Bullet list group (- , * , • )
    if (/^[-*•]\s+/.test(trimmed)) {
      const items: string[] = [];
      const startIdx = i;
      while (i < lines.length && /^[-*•]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*•]\s+/, ''));
        i += 1;
      }
      elements.push(
        <ul key={`ul-${startIdx}`} className="space-y-1.5 pl-0.5">
          {items.map((item, idx) => (
            <li key={idx} className="flex items-start gap-2">
              <span
                className={
                  isUser
                    ? 'mt-[7px] w-1.5 h-1.5 rounded-full bg-sky-200 shrink-0'
                    : 'mt-[7px] w-1.5 h-1.5 rounded-full bg-[#0284C7] shrink-0'
                }
                aria-hidden="true"
              />
              <span className="flex-1 min-w-0">{renderInlineMarkdown(item, isUser)}</span>
            </li>
          ))}
        </ul>
      );
      continue;
    }

    // Numbered list group (1. , 2. , ...)
    if (/^\d+[.)]\s+/.test(trimmed)) {
      const items: { num: string; body: string }[] = [];
      const startIdx = i;
      while (i < lines.length) {
        const m = lines[i].trim().match(/^(\d+)[.)]\s+(.+)$/);
        if (!m) break;
        items.push({ num: m[1], body: m[2] });
        i += 1;
      }
      elements.push(
        <ol key={`ol-${startIdx}`} className="space-y-1.5 pl-0.5">
          {items.map((item, idx) => (
            <li key={idx} className="flex items-start gap-2">
              <span
                className={
                  isUser
                    ? 'mt-0.5 inline-flex items-center justify-center min-w-[18px] h-[18px] rounded-full bg-white/20 text-[10px] font-bold text-white shrink-0'
                    : 'mt-0.5 inline-flex items-center justify-center min-w-[18px] h-[18px] rounded-full bg-[#E0F2FE] text-[10px] font-bold text-[#00668A] shrink-0'
                }
                aria-hidden="true"
              >
                {item.num}
              </span>
              <span className="flex-1 min-w-0">{renderInlineMarkdown(item.body, isUser)}</span>
            </li>
          ))}
        </ol>
      );
      continue;
    }

    // Standard paragraph
    elements.push(
      <p key={`p-${i}`} className="leading-[1.58]">
        {renderInlineMarkdown(trimmed, isUser)}
      </p>
    );
    i += 1;
  }

  return <div className="space-y-2">{elements}</div>;
}

export function OhisChatWidget() {
  const { services, navigate, openContactSupport, openRequestWithHandoff, route } = useApp();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<UiMessage[]>(() => [makeWelcomeMessage()]);
  const [draft, setDraft] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lastFailedPrompt, setLastFailedPrompt] = useState<string | null>(null);

  // Smart responsive appearance & removal state
  const [isMobileViewport, setIsMobileViewport] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );
  const [hasAutoTriggered, setHasAutoTriggered] = useState(false);
  const [nudgeDismissed, setNudgeDismissed] = useState(() =>
    typeof window !== 'undefined' ? readSessionFlag(NUDGE_DISMISSED_KEY) : false
  );
  const [isTucked, setIsTucked] = useState(() =>
    typeof window !== 'undefined' ? readSessionFlag(WIDGET_TUCKED_KEY) : false
  );

  const listEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const hasUserMessages = messages.some((m) => m.role === 'user');

  // Track mobile vs desktop viewport responsively
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 767px)');
    const handleChange = () => setIsMobileViewport(mq.matches);
    handleChange();
    mq.addEventListener('change', handleChange);
    return () => mq.removeEventListener('change', handleChange);
  }, []);

  // Smart trigger: pop out OHIS when visitor reaches the final third (~66% scroll) OR after 12 seconds
  useEffect(() => {
    if (hasAutoTriggered || open || isTucked) return;

    const triggerPopup = () => {
      setHasAutoTriggered(true);
    };

    const checkScrollDepth = () => {
      const docEl = document.documentElement;
      const scrollHeight = Math.max(docEl.scrollHeight, document.body.scrollHeight);
      const viewportHeight = window.innerHeight;
      if (scrollHeight <= viewportHeight * 1.15) {
        return; // Short page: let the calm dwell timer trigger cleanly
      }
      const reachedRatio = (window.scrollY + viewportHeight) / scrollHeight;
      if (reachedRatio >= SCROLL_TRIGGER_RATIO) {
        triggerPopup();
      }
    };

    const timerId = window.setTimeout(triggerPopup, AUTO_POPUP_DELAY_MS);
    window.addEventListener('scroll', checkScrollDepth, { passive: true });
    checkScrollDepth();

    return () => {
      window.clearTimeout(timerId);
      window.removeEventListener('scroll', checkScrollDepth);
    };
  }, [hasAutoTriggered, open, isTucked, route]);

  useEffect(() => {
    if (open) {
      listEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [messages, isLoading, open]);

  useEffect(() => {
    if (!open) return;
    const focusTimer = window.setTimeout(() => inputRef.current?.focus(), 140);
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
    const lastAssistant = [...messages]
      .reverse()
      .find((m) => m.role === 'assistant' && m.id !== 'ohis-welcome');
    if (!lastAssistant) return null;
    const lower = lastAssistant.content.toLowerCase();
    return (
      services.find((srv) => {
        const nameLower = srv.name.toLowerCase();
        if (lower.includes(nameLower)) return true;
        if (
          srv.id === 'srv-registrations' &&
          (lower.includes('jamb') || lower.includes('waec') || lower.includes('registration'))
        ) {
          return true;
        }
        if (srv.id === 'srv-cv' && (lower.includes('cv') || lower.includes('resume'))) {
          return true;
        }
        if (
          srv.id === 'srv-project-compilation' &&
          (lower.includes('project compilation') || lower.includes('formatting'))
        ) {
          return true;
        }
        if (
          srv.id === 'srv-python-data' &&
          (lower.includes('python') || lower.includes('data analysis'))
        ) {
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
            'OHIS could not respond right now. Please try again or reach OHIS Cyber Space at 0911 338 0413 or ohisexceptionals@gmail.com.'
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

  const handleOpenChat = () => {
    setIsTucked(false);
    writeSessionFlag(WIDGET_TUCKED_KEY, false);
    setNudgeDismissed(true);
    writeSessionFlag(NUDGE_DISMISSED_KEY, true);
    setHasAutoTriggered(true);
    setOpen(true);
  };

  const handleDismissNudge = () => {
    setNudgeDismissed(true);
    writeSessionFlag(NUDGE_DISMISSED_KEY, true);
  };

  const handleTuckOffScreen = () => {
    setOpen(false);
    setNudgeDismissed(true);
    setIsTucked(true);
    writeSessionFlag(NUDGE_DISMISSED_KEY, true);
    writeSessionFlag(WIDGET_TUCKED_KEY, true);
  };

  const handleRestoreFromEdge = () => {
    setIsTucked(false);
    setHasAutoTriggered(true);
    writeSessionFlag(WIDGET_TUCKED_KEY, false);
    setOpen(true);
  };

  const handleProceedToRequest = (explicitServiceId?: string) => {
    const userPrompt = messages
      .filter((m) => m.role === 'user')
      .slice(-4)
      .map((m) => m.content.trim())
      .join('\n');

    const lastAssistantReply = [...messages]
      .reverse()
      .find((m) => m.role === 'assistant' && m.id !== 'ohis-welcome')?.content;

    setOpen(false);
    openRequestWithHandoff({
      mode: 'describe',
      serviceId: explicitServiceId || suggestedService?.id,
      descriptionPrompt: userPrompt || undefined,
      assistantSummary: lastAssistantReply?.slice(0, 500),
      notes: userPrompt || undefined,
    });
  };

  const handleEscalate = () => {
    const recentUserNotes = messages
      .filter((m) => m.role === 'user')
      .slice(-3)
      .map((m) => m.content)
      .join(' | ');

    const ohisSummary = recentUserNotes
      ? recentUserNotes.slice(0, 600)
      : 'Visitor requested to speak directly with OHIS Cyber Space human support from the OHIS chat widget.';

    setOpen(false);
    openContactSupport({
      topic: 'Escalated from OHIS AI Chat',
      ohisSummary,
    });
  };

  const whatsAppHandoffUrl = useMemo(() => {
    const recentUserText = messages
      .filter((m) => m.role === 'user')
      .slice(-2)
      .map((m) => m.content.trim())
      .join(' | ');
    if (recentUserText) {
      return buildWhatsAppSupportUrl(
        `Hello OHIS Cyber Space, I'd like to talk to a person directly. Here is what I need help with: ${recentUserText.slice(0, 220)}`
      );
    }
    return buildWhatsAppSupportUrl(
      "Hello OHIS Cyber Space, I'd like to talk to a person directly about a service."
    );
  }, [messages]);

  // On mobile before the 2/3 scroll or 12s trigger (or anytime user explicitly removed/tucked it),
  // keep the main viewport 100% unobstructed and dock a razor-slim edge pull-tab flush on the right.
  const showCompactEdgeTab = !open && (isTucked || (isMobileViewport && !hasAutoTriggered));
  const showProactiveBubble = !open && !isTucked && hasAutoTriggered && !nudgeDismissed;

  if (showCompactEdgeTab) {
    return (
      <div className="fixed right-0 bottom-[max(4.75rem,calc(env(safe-area-inset-bottom)+3.75rem))] sm:bottom-8 z-50">
        <button
          type="button"
          onClick={handleRestoreFromEdge}
          aria-label="Open OHIS, AI Customer Representative for OHIS Cyber Space"
          title="Chat with OHIS"
          className="group flex flex-col items-center justify-center gap-1 pl-2 pr-1.5 py-2.5 rounded-l-xl bg-[#0B192C]/92 backdrop-blur-md text-white border border-r-0 border-sky-400/35 shadow-[0_10px_28px_-8px_rgba(11,25,44,0.48)] hover:bg-[#00668A] hover:pr-2.5 transition-all duration-200"
        >
          <ChevronLeft className="w-3.5 h-3.5 text-[#38BDF8] group-hover:-translate-x-0.5 transition-transform" aria-hidden="true" />
          <span className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-[#38BDF8] text-[#0B192C] font-display font-bold text-xs shadow-sm">
            O
          </span>
          <span className="text-[9px] font-bold tracking-wider uppercase text-sky-200 leading-none">
            OHIS
          </span>
        </button>
      </div>
    );
  }

  return (
    <div className="fixed bottom-[max(0.75rem,env(safe-area-inset-bottom))] right-2.5 sm:bottom-6 sm:right-6 z-50 flex flex-col items-end max-w-[calc(100vw-1.25rem)]">
      {/* Expanded Chat Window */}
      {open && (
        <section
          role="dialog"
          aria-modal="false"
          aria-label="Chat with OHIS, AI Customer Representative for OHIS Cyber Space"
          className="mb-2.5 sm:mb-3 w-[calc(100vw-1.25rem)] sm:w-[400px] max-h-[min(560px,calc(100dvh-5.25rem))] sm:max-h-[min(620px,calc(100dvh-5.5rem))] rounded-2xl bg-white border border-sky-200/90 shadow-[0_24px_60px_-18px_rgba(11,25,44,0.34)] flex flex-col overflow-hidden"
        >
          {/* Header */}
          <header className="bg-[#0B192C] text-white px-3.5 sm:px-4 py-3 sm:py-3.5 flex items-center justify-between gap-2.5 shrink-0">
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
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

            <div className="flex items-center gap-0.5 shrink-0">
              <button
                type="button"
                onClick={handleReset}
                title="Start a new conversation"
                aria-label="Start a new conversation"
                className="min-w-[38px] min-h-[38px] inline-flex items-center justify-center rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close chat with OHIS"
                className="min-w-[38px] min-h-[38px] inline-flex items-center justify-center rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </header>

          {/* Messages Feed */}
          <div className="flex-1 overflow-y-auto px-3.5 sm:px-4 py-3.5 sm:py-4 space-y-3.5 bg-[#F8FBFE]">
            {messages.map((msg) => {
              const isUser = msg.role === 'user';
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[90%] sm:max-w-[88%] rounded-2xl px-3.5 py-3 text-[13.5px] leading-[1.58] ${
                      isUser
                        ? 'bg-[#00668A] text-white rounded-br-md shadow-[0_6px_18px_-10px_rgba(0,102,138,0.5)]'
                        : 'bg-white border border-sky-100/95 text-[#0F172A] rounded-bl-md shadow-[0_4px_16px_-8px_rgba(11,25,44,0.14)]'
                    }`}
                  >
                    {!isUser && (
                      <div className="flex items-center gap-1.5 mb-2 pb-1.5 border-b border-sky-50">
                        <span className="inline-flex items-center justify-center w-4 h-4 rounded bg-[#0B192C] text-[#38BDF8] font-display font-bold text-[10px] leading-none">
                          O
                        </span>
                        <span className="text-[11px] font-bold tracking-wide text-[#00668A]">
                          OHIS
                        </span>
                      </div>
                    )}
                    <FormattedMessageText text={msg.content} isUser={isUser} />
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

            {/* Contextual Service Quick-Jump & Seamless Request Handoff */}
            {hasUserMessages && !isLoading && !errorMsg && (
              <div className="pt-1 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleProceedToRequest(suggestedService?.id)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-lg bg-[#00668A] text-white hover:bg-[#00516E] transition-colors"
                >
                  <OhisMark className="w-3.5 h-3.5" />
                  <span>
                    {suggestedService
                      ? `Start ${suggestedService.name} Request`
                      : 'Carry Conversation to Request'}
                  </span>
                </button>
                {suggestedService && (
                  <button
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      navigate('service-details', { serviceId: suggestedService.id });
                    }}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-lg bg-[#E0F2FE] text-[#00668A] hover:bg-[#BAE6FD]/80 transition-colors"
                  >
                    <span>Service Details</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                )}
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
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white border border-amber-300 font-semibold text-amber-900 hover:bg-amber-100 transition-colors"
                  >
                    <RotateCcw className="w-3 h-3" aria-hidden="true" />
                    <span>Try again</span>
                  </button>
                )}
              </div>
            )}

            <div ref={listEndRef} />
          </div>

          {/* Human Support & Direct WhatsApp Bar */}
          <div className="px-3.5 sm:px-4 py-2.5 bg-[#F0F9FF] border-t border-sky-100 flex flex-wrap items-center justify-between gap-2 shrink-0">
            <a
              href={whatsAppHandoffUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#16A34A] text-white text-[11px] font-semibold hover:bg-[#15803D] transition-colors whitespace-nowrap"
            >
              <MessageCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Talk to a Person (WhatsApp)</span>
            </a>
            <button
              type="button"
              onClick={handleEscalate}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#00668A] hover:text-[#0B192C] transition-colors whitespace-nowrap"
            >
              <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Support Form</span>
            </button>
          </div>

          {/* Composer */}
          <form
            onSubmit={handleSubmit}
            className="p-2.5 sm:p-3 bg-white border-t border-slate-200/80 flex items-center gap-2 shrink-0"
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
              className="inline-flex items-center justify-center w-11 h-11 sm:w-10 sm:h-10 rounded-[10px] bg-[#00668A] text-white hover:bg-[#00516E] disabled:opacity-45 disabled:hover:bg-[#00668A] transition-colors shrink-0"
            >
              <Send className="w-4 h-4" aria-hidden="true" />
            </button>
          </form>
        </section>
      )}

      {/* Smart Proactive Greeting Popup (appears at ~2/3 page scroll or after 12s, cleanly dismissible) */}
      {showProactiveBubble && (
        <div
          role="region"
          aria-label="OHIS Customer Representative Quick Prompt"
          className="mb-2.5 w-[min(296px,calc(100vw-1.5rem))] rounded-2xl bg-white border border-sky-200/95 shadow-[0_18px_42px_-12px_rgba(11,25,44,0.28)] p-3.5 text-left ohis-page-enter"
        >
          <div className="flex items-start justify-between gap-2.5">
            <div className="flex items-center gap-2 min-w-0">
              <span className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-[#0B192C] text-[#38BDF8] font-display font-bold text-xs shrink-0">
                O
              </span>
              <div className="min-w-0">
                <p className="text-xs font-bold text-[#0B192C] leading-tight">
                  Hi, I&apos;m OHIS
                </p>
                <p className="text-[11px] text-slate-500 leading-tight truncate">
                  OHIS Cyber Space Support
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleDismissNudge}
              aria-label="Dismiss OHIS greeting"
              className="w-7 h-7 -mt-1 -mr-1 inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors shrink-0"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
          <p className="mt-2 text-xs text-slate-600 leading-relaxed">
            Need help choosing a service, checking prices, or submitting a request? Ask me anything.
          </p>
          <div className="mt-2.5 flex items-center gap-2">
            <button
              type="button"
              onClick={handleOpenChat}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#00668A] text-white text-xs font-semibold hover:bg-[#00516E] transition-colors"
            >
              <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Chat with OHIS</span>
            </button>
            <button
              type="button"
              onClick={handleTuckOffScreen}
              className="px-2.5 py-2 rounded-xl text-[11px] font-medium text-slate-500 hover:text-[#0B192C] hover:bg-slate-100 transition-colors whitespace-nowrap"
            >
              Hide
            </button>
          </div>
        </div>
      )}

      {/* Floating Launcher Dock with Smart One-Tap Remove/Hide Control */}
      <div className="inline-flex items-center gap-1.5 ohis-page-enter">
        {!open && (
          <button
            type="button"
            onClick={handleTuckOffScreen}
            title="Hide OHIS from screen"
            aria-label="Hide OHIS button from screen"
            className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-white/95 text-slate-500 border border-slate-200/90 shadow-[0_8px_20px_-6px_rgba(11,25,44,0.28)] hover:bg-[#0B192C] hover:text-white hover:border-[#0B192C] transition-colors"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        )}
        <button
          type="button"
          onClick={() => (open ? setOpen(false) : handleOpenChat())}
          aria-expanded={open}
          aria-label={
            open
              ? 'Minimize chat with OHIS'
              : 'Chat with OHIS, AI Customer Representative for OHIS Cyber Space'
          }
          className="group inline-flex items-center gap-2 sm:gap-2.5 pl-2.5 pr-3.5 py-2 sm:pl-3 sm:pr-4 sm:py-2.5 rounded-2xl bg-[#0B192C] text-white border border-sky-400/30 shadow-[0_14px_34px_-10px_rgba(11,25,44,0.48)] hover:bg-[#00668A] hover:-translate-y-0.5 transition-all duration-200"
        >
          <span className="inline-flex items-center justify-center w-8 h-8 rounded-xl bg-[#38BDF8] text-[#0B192C] shrink-0 transition-transform duration-200 group-hover:scale-105">
            {open ? (
              <X className="w-4 h-4" aria-hidden="true" />
            ) : (
              <MessageSquare className="w-4 h-4" aria-hidden="true" />
            )}
          </span>
          <span className="flex flex-col text-left leading-tight">
            <span className="text-xs sm:text-sm font-semibold whitespace-nowrap">
              {open ? 'Close Chat' : 'Chat with OHIS'}
            </span>
            {!open && (
              <span className="hidden sm:inline text-[11px] text-sky-200/90 whitespace-nowrap">
                OHIS Cyber Space Support
              </span>
            )}
          </span>
        </button>
      </div>
    </div>
  );
}
