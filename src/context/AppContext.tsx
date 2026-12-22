import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  INITIAL_ESCALATIONS,
  INITIAL_ORDERS,
  INITIAL_QUOTATIONS,
  INITIAL_RECEIPTS,
  INITIAL_SERVICES,
  INITIAL_THREADS,
} from '../data/seed';
import type {
  EscalationItem,
  MessageThread,
  OrderFile,
  OrderItem,
  PaymentReceipt,
  QuotationItem,
  RouteName,
  ServiceItem,
} from '../data/types';
import { ORDER_STAGES } from '../data/types';

const STORAGE_KEY = 'ohis_cyber_space_state_v1';

interface PersistedState {
  services: ServiceItem[];
  orders: OrderItem[];
  quotations: QuotationItem[];
  receipts: PaymentReceipt[];
  threads: MessageThread[];
  escalations: EscalationItem[];
}

interface ToastState {
  message: string;
  tone: 'info' | 'success' | 'warning';
}

interface AppContextValue extends PersistedState {
  route: RouteName;
  selectedServiceId: string;
  selectedOrderId: string;
  selectedThreadId: string;
  searchQuery: string;
  selectedCategory: string;
  pendingQuoteForPayment: string | null;
  toast: ToastState | null;
  unreadMessagesCount: number;
  pendingQuotesCount: number;
  navigate: (route: RouteName, opts?: {
    serviceId?: string;
    orderId?: string;
    threadId?: string;
    searchQuery?: string;
    category?: string;
    quoteId?: string;
    hashAnchor?: string;
  }) => void;
  setSearchQuery: (q: string) => void;
  setSelectedCategory: (cat: string) => void;
  showToast: (message: string, tone?: ToastState['tone']) => void;
  dismissToast: () => void;
  submitServiceRequest: (payload: {
    serviceId: string;
    speed: 'Standard' | 'Express';
    addonIds: string[];
    notes: string;
    files: OrderFile[];
  }) => { orderId: string; quoteId: string };
  approveAndPayOrder: (payload: {
    orderId: string;
    quoteId?: string;
    method: 'Paystack Card' | 'Bank Transfer' | 'USSD';
    amount: number;
  }) => PaymentReceipt;
  uploadOrderFile: (orderId: string, file: OrderFile) => void;
  confirmOrderDelivery: (orderId: string) => void;
  requestOrderRevision: (orderId: string, note: string) => void;
  sendMessage: (threadId: string, text: string, attachmentName?: string) => void;
  escalateToOwner: (topic: string, summary: string, threadId: string) => void;
  adminIssueQuote: (orderId: string, amount: number, note?: string) => void;
  adminAdvanceStage: (orderId: string, deliverableName?: string) => void;
  adminSendReminder: (orderId: string) => void;
  adminAddService: (service: Omit<ServiceItem, 'id' | 'slug' | 'popularity'>) => void;
  adminUpdateServicePrice: (serviceId: string, newBasePrice: number) => void;
  adminResolveEscalation: (escId: string) => void;
  resetDemoData: () => void;
}

const VALID_ROUTES: RouteName[] = [
  'home',
  'catalogue',
  'service-details',
  'request',
  'customer-dashboard',
  'order-tracking',
  'quotations',
  'payments',
  'messaging',
  'admin-dashboard',
];

function loadInitialState(): PersistedState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      if (parsed.services && parsed.orders && parsed.quotations && parsed.receipts && parsed.threads && parsed.escalations) {
        return parsed as PersistedState;
      }
    }
  } catch {
    // Ignore storage read errors and fall back to seed state.
  }
  return {
    services: INITIAL_SERVICES,
    orders: INITIAL_ORDERS,
    quotations: INITIAL_QUOTATIONS,
    receipts: INITIAL_RECEIPTS,
    threads: INITIAL_THREADS,
    escalations: INITIAL_ESCALATIONS,
  };
}

function parseRouteFromHash(): RouteName {
  const cleaned = window.location.hash.replace(/^#\/?/, '').split('?')[0] as RouteName;
  return VALID_ROUTES.includes(cleaned) ? cleaned : 'home';
}

function nowTimeLabel(): string {
  return new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

function makeAssistantReply(userText: string, services: ServiceItem[]): string {
  const lower = userText.toLowerCase();
  if (lower.includes('cv') || lower.includes('resume') || lower.includes('cover letter')) {
    return 'Our Professional CV & Resume service starts at ₦5,000 (24-hour standard delivery) with an optional tailored cover letter (+₦2,500) or 6-hour express turnaround (+₦2,000). You can upload any old draft or bullet notes to get started.';
  }
  if (lower.includes('jamb') || lower.includes('waec') || lower.includes('neco') || lower.includes('reg')) {
    return 'Online Registrations (JAMB, WAEC, NECO, post-UTME, and scholarship portals) start at ₦3,500 with same-day completion. Please keep your ID/slip and passport photo ready to upload.';
  }
  if (lower.includes('python') || lower.includes('data') || lower.includes('excel') || lower.includes('chart')) {
    return 'Python & Data Analysis starts from ₦10,000 and includes owner review so we quote only what your dataset requires. Custom chart packs (+₦2,500) and presentation slides (+₦3,000) can be added.';
  }
  if (lower.includes('project') || lower.includes('format') || lower.includes('thesis') || lower.includes('toc')) {
    return 'Project Compilation & Formatting starts at ₦6,000 with automated table of contents, APA/Harvard/MLA citation cleanup, and print-ready PDF export. Attach your chapters on the Request page for an exact estimate.';
  }
  if (lower.includes('pay') || lower.includes('paystack') || lower.includes('transfer') || lower.includes('ussd')) {
    return 'Payments are processed securely via Paystack with Debit Card, Bank Transfer, or USSD. Your digital receipt is stored automatically in your Payments tab.';
  }
  if (lower.includes('human') || lower.includes('owner') || lower.includes('custom') || lower.includes('price')) {
    return 'I have flagged your request for our specialist team. You can also click "Escalate to Owner" above if you need a custom quotation reviewed directly.';
  }
  const match = services.find(
    (s) =>
      lower.includes(s.name.toLowerCase().split(' ')[0]) ||
      lower.includes(s.category.toLowerCase().split(' ')[0])
  );
  if (match) {
    return `It sounds like "${match.name}" (from ₦${match.basePrice.toLocaleString('en-NG')}, ${match.turnaround}) would fit best. Open the Service Catalogue or start a request anytime to upload your files.`;
  }
  return 'Thanks for reaching out! Tell me the task (for example: CV writing, JAMB registration, project formatting, flyer design, or Python analysis) and I will suggest the right package and turnaround.';
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<PersistedState>(loadInitialState);
  const [route, setRoute] = useState<RouteName>(parseRouteFromHash);
  const [selectedServiceId, setSelectedServiceId] = useState<string>('srv-cv');
  const [selectedOrderId, setSelectedOrderId] = useState<string>('OHIS-2026-0842');
  const [selectedThreadId, setSelectedThreadId] = useState<string>('thread-0842');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All Categories');
  const [pendingQuoteForPayment, setPendingQuoteForPayment] = useState<string | null>('QT-2026-0194');
  const [toast, setToast] = useState<ToastState | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors.
    }
  }, [state]);

  useEffect(() => {
    const onHashChange = () => {
      setRoute(parseRouteFromHash());
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const showToast = useCallback((message: string, tone: ToastState['tone'] = 'info') => {
    setToast({ message, tone });
  }, []);

  const dismissToast = useCallback(() => setToast(null), []);

  const navigate: AppContextValue['navigate'] = useCallback((nextRoute, opts) => {
    if (opts?.serviceId) setSelectedServiceId(opts.serviceId);
    if (opts?.orderId) setSelectedOrderId(opts.orderId);
    if (opts?.threadId) {
      setSelectedThreadId(opts.threadId);
      setState((prev) => ({
        ...prev,
        threads: prev.threads.map((t) => (t.id === opts.threadId ? { ...t, unreadCount: 0 } : t)),
      }));
    }
    if (opts?.searchQuery !== undefined) setSearchQuery(opts.searchQuery);
    if (opts?.category !== undefined) setSelectedCategory(opts.category);
    if (opts?.quoteId !== undefined) setPendingQuoteForPayment(opts.quoteId);

    setRoute(nextRoute);
    const nextHash = `#/${nextRoute}`;
    if (window.location.hash !== nextHash) {
      window.location.hash = nextHash;
    }

    if (opts?.hashAnchor) {
      window.setTimeout(() => {
        const el = document.getElementById(opts.hashAnchor!);
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
    } else {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, []);

  const submitServiceRequest: AppContextValue['submitServiceRequest'] = useCallback(
    ({ serviceId, speed, addonIds, notes, files }) => {
      const service = state.services.find((s) => s.id === serviceId) ?? state.services[0];
      const selectedAddons = service.addons.filter((a) => addonIds.includes(a.id));
      const expressCost = speed === 'Express' ? service.expressFee : 0;
      const addonsCost = selectedAddons.reduce((sum, a) => sum + a.price, 0);
      const total = service.basePrice + expressCost + addonsCost;

      const suffix = String(846 + state.orders.length);
      const orderId = `OHIS-2026-0${suffix}`;
      const quoteId = `QT-2026-0${195 + state.quotations.length}`;
      const time = nowTimeLabel();
      const isAutoQuote = service.quoteMode === 'Automatic';

      const lineItems = [
        { label: service.name, amount: service.basePrice },
        ...selectedAddons.map((a) => ({ label: a.label, amount: a.price })),
        ...(speed === 'Express' ? [{ label: service.expressLabel, amount: service.expressFee }] : []),
      ];

      const newOrder: OrderItem = {
        id: orderId,
        customerName: 'Amina Bello',
        serviceId: service.id,
        serviceTitle: service.name,
        amount: total,
        paidAmount: 0,
        stageIndex: 3,
        statusLabel: isAutoQuote ? 'Awaiting Payment' : 'Under Review',
        expectedDelivery: speed === 'Express' ? 'Within 6–12 hours after payment' : `${service.turnaround} after payment`,
        notes: notes.trim() || `Standard request for ${service.name}.`,
        speed,
        addonsSelected: selectedAddons.map((a) => a.label),
        files,
        createdAt: `Today, ${time}`,
        timeline: [
          { stage: 1, title: 'Request Received', detail: `Submitted with ${files.length} attached file(s).`, timestamp: `Today, ${time}` },
          { stage: 2, title: 'Under Review', detail: 'Initial scope validation completed.', timestamp: `Today, ${time}` },
          {
            stage: 3,
            title: isAutoQuote ? 'Quotation Issued' : 'Estimate Prepared',
            detail: `₦${total.toLocaleString('en-NG')} ${isAutoQuote ? 'automatic quotation' : 'estimate pending owner confirmation'} (${quoteId}).`,
            timestamp: `Today, ${time}`,
          },
        ],
      };

      const newQuote: QuotationItem = {
        id: quoteId,
        orderId,
        customerName: 'Amina Bello',
        serviceTitle: service.name,
        type: isAutoQuote ? 'Automatic' : 'Owner-Reviewed',
        amount: total,
        validDays: 7,
        status: 'Awaiting Approval',
        lineItems,
        createdAt: `Today, ${time}`,
      };

      const newThread: MessageThread = {
        id: `thread-${orderId}`,
        orderId,
        eyebrow: orderId,
        title: service.name,
        subtitle: `Assigned to OHIS Cyber Space Specialist · Direct Order Thread`,
        assignedTo: 'OHIS Cyber Space Specialist',
        unreadCount: 0,
        lastUpdated: time,
        messages: [
          {
            id: `msg-${Date.now()}`,
            sender: 'assistant',
            senderLabel: 'OHIS',
            text: `Hello Amina! We received your request ${orderId} for ${service.name}. Quotation ${quoteId} (₦${total.toLocaleString('en-NG')}) is ready for review in your Quotations tab.`,
            timestamp: time,
          },
        ],
      };

      setState((prev) => ({
        ...prev,
        orders: [newOrder, ...prev.orders],
        quotations: [newQuote, ...prev.quotations],
        threads: [newThread, ...prev.threads],
      }));
      setSelectedOrderId(orderId);
      setPendingQuoteForPayment(quoteId);
      showToast(`Request ${orderId} submitted. Quotation ${quoteId} is ready.`, 'success');
      return { orderId, quoteId };
    },
    [state.orders.length, state.quotations.length, state.services, showToast]
  );

  const approveAndPayOrder: AppContextValue['approveAndPayOrder'] = useCallback(
    ({ orderId, quoteId, method, amount }) => {
      const targetOrder = state.orders.find((o) => o.id === orderId);
      const ref = `PSK-${Math.floor(995000 + Math.random() * 4900)}`;
      const time = nowTimeLabel();

      const receipt: PaymentReceipt = {
        ref,
        orderId,
        quoteId,
        serviceTitle: targetOrder?.serviceTitle ?? 'Digital Service',
        method,
        amount,
        status: 'Confirmed',
        date: `Today, ${time}`,
      };

      setState((prev) => ({
        ...prev,
        receipts: [receipt, ...prev.receipts],
        quotations: prev.quotations.map((q) =>
          q.id === quoteId || q.orderId === orderId ? { ...q, status: 'Approved & Paid' } : q
        ),
        orders: prev.orders.map((o) => {
          if (o.id !== orderId) return o;
          return {
            ...o,
            paidAmount: amount,
            amount,
            paystackRef: ref,
            stageIndex: Math.max(o.stageIndex, 6),
            statusLabel: 'Work in Progress',
            timeline: [
              ...o.timeline,
              { stage: 4, title: 'Quotation Approved', detail: `Approved by ${o.customerName}.`, timestamp: `Today, ${time}` },
              { stage: 5, title: 'Payment Confirmed', detail: `${method} Ref: ${ref} (₦${amount.toLocaleString('en-NG')}).`, timestamp: `Today, ${time}` },
              { stage: 6, title: 'Work in Progress', detail: 'Assigned to specialist and queued for completion.', timestamp: `Today, ${time}` },
            ],
          };
        }),
      }));

      setSelectedOrderId(orderId);
      setPendingQuoteForPayment(null);
      showToast(`Payment confirmed (${ref}). Order ${orderId} is now in progress.`, 'success');
      return receipt;
    },
    [state.orders, showToast]
  );

  const uploadOrderFile: AppContextValue['uploadOrderFile'] = useCallback(
    (orderId, file) => {
      setState((prev) => ({
        ...prev,
        orders: prev.orders.map((o) =>
          o.id === orderId ? { ...o, files: [...o.files, file] } : o
        ),
      }));
      showToast(`Uploaded ${file.name} to ${orderId}.`, 'success');
    },
    [showToast]
  );

  const confirmOrderDelivery: AppContextValue['confirmOrderDelivery'] = useCallback(
    (orderId) => {
      const time = nowTimeLabel();
      setState((prev) => ({
        ...prev,
        orders: prev.orders.map((o) =>
          o.id === orderId
            ? {
                ...o,
                stageIndex: 10,
                statusLabel: 'Completed',
                expectedDelivery: 'Delivered',
                timeline: [
                  ...o.timeline,
                  { stage: 9, title: 'Ready for Delivery', detail: 'Final deliverables unlocked.', timestamp: `Today, ${time}` },
                  { stage: 10, title: 'Completed', detail: 'Customer confirmed delivery.', timestamp: `Today, ${time}` },
                ],
              }
            : o
        ),
      }));
      showToast(`Order ${orderId} marked as completed.`, 'success');
    },
    [showToast]
  );

  const requestOrderRevision: AppContextValue['requestOrderRevision'] = useCallback(
    (orderId, note) => {
      const time = nowTimeLabel();
      setState((prev) => ({
        ...prev,
        orders: prev.orders.map((o) =>
          o.id === orderId
            ? {
                ...o,
                stageIndex: 8,
                statusLabel: 'Revision Requested',
                timeline: [
                  ...o.timeline,
                  { stage: 8, title: 'Revision Requested', detail: note || 'Requested adjustments to deliverable.', timestamp: `Today, ${time}` },
                ],
              }
            : o
        ),
      }));
      showToast(`Revision request sent for ${orderId}.`, 'info');
    },
    [showToast]
  );

  const sendMessage: AppContextValue['sendMessage'] = useCallback(
    (threadId, text, attachmentName) => {
      const time = nowTimeLabel();
      const targetThread = state.threads.find((t) => t.id === threadId);
      const userMsg = {
        id: `m-${Date.now()}`,
        sender: 'customer' as const,
        senderLabel: 'Amina Bello',
        text: text.trim(),
        timestamp: time,
        attachmentName,
      };

      const shouldAutoReply = Boolean(targetThread?.isAiThread);
      const replyMsg = shouldAutoReply
        ? {
            id: `m-${Date.now() + 1}`,
            sender: 'assistant' as const,
            senderLabel: 'OHIS',
            text: makeAssistantReply(text, state.services),
            timestamp: time,
          }
        : null;

      setState((prev) => ({
        ...prev,
        threads: prev.threads.map((t) =>
          t.id === threadId
            ? {
                ...t,
                lastUpdated: time,
                unreadCount: 0,
                messages: replyMsg ? [...t.messages, userMsg, replyMsg] : [...t.messages, userMsg],
              }
            : t
        ),
      }));
    },
    [state.services, state.threads]
  );

  const escalateToOwner: AppContextValue['escalateToOwner'] = useCallback(
    (topic, summary, threadId) => {
      const time = nowTimeLabel();
      const newEsc: EscalationItem = {
        id: `esc-${Date.now()}`,
        customerName: 'Amina Bello',
        topic,
        summary,
        status: 'Open',
        threadId,
        createdAt: `Today, ${time}`,
      };
      setState((prev) => ({
        ...prev,
        escalations: [newEsc, ...prev.escalations],
        threads: prev.threads.map((t) =>
          t.id === threadId
            ? {
                ...t,
                lastUpdated: time,
                messages: [
                  ...t.messages,
                  {
                    id: `m-${Date.now() + 2}`,
                    sender: 'assistant',
                    senderLabel: 'OHIS',
                    text: 'This conversation has been escalated to the OHIS Cyber Space owner. You will see a response in this thread shortly.',
                    timestamp: time,
                  },
                ],
              }
            : t
        ),
      }));
      showToast('Escalated to OHIS Cyber Space Owner console.', 'success');
    },
    [showToast]
  );

  const adminIssueQuote: AppContextValue['adminIssueQuote'] = useCallback(
    (orderId, amount, note) => {
      const time = nowTimeLabel();
      const quoteId = `QT-2026-0${195 + state.quotations.length}`;
      const order = state.orders.find((o) => o.id === orderId);
      if (!order) return;

      const newQuote: QuotationItem = {
        id: quoteId,
        orderId,
        customerName: order.customerName,
        serviceTitle: order.serviceTitle,
        type: 'Owner-Reviewed',
        amount,
        validDays: 7,
        status: 'Awaiting Approval',
        createdAt: `Today, ${time}`,
        lineItems: [{ label: note || `${order.serviceTitle} (Custom Scope)`, amount }],
      };

      setState((prev) => ({
        ...prev,
        quotations: [newQuote, ...prev.quotations],
        orders: prev.orders.map((o) =>
          o.id === orderId
            ? {
                ...o,
                amount,
                stageIndex: 3,
                statusLabel: 'Awaiting Payment',
                timeline: [
                  ...o.timeline,
                  {
                    stage: 3,
                    title: 'Quotation Issued',
                    detail: `Owner issued ${quoteId} for ₦${amount.toLocaleString('en-NG')}.`,
                    timestamp: `Today, ${time}`,
                  },
                ],
              }
            : o
        ),
      }));
      showToast(`Issued quote ${quoteId} (₦${amount.toLocaleString('en-NG')}) for ${orderId}.`, 'success');
    },
    [state.orders, state.quotations.length, showToast]
  );

  const adminAdvanceStage: AppContextValue['adminAdvanceStage'] = useCallback(
    (orderId, deliverableName) => {
      const time = nowTimeLabel();
      setState((prev) => ({
        ...prev,
        orders: prev.orders.map((o) => {
          if (o.id !== orderId) return o;
          const nextStage = deliverableName ? 7 : Math.min(o.stageIndex + 1, 10);
          const stageTitle = ORDER_STAGES[nextStage - 1];
          const newFiles = deliverableName
            ? [
                ...o.files,
                {
                  id: `deliv-${Date.now()}`,
                  name: deliverableName,
                  sizeLabel: '1.1 MB',
                  uploadedAt: `Today, ${time}`,
                  uploadedBy: 'admin' as const,
                  kind: 'deliverable' as const,
                },
              ]
            : o.files;
          return {
            ...o,
            stageIndex: nextStage,
            statusLabel: stageTitle,
            files: newFiles,
            timeline: [
              ...o.timeline,
              {
                stage: nextStage,
                title: stageTitle,
                detail: deliverableName
                  ? `Uploaded deliverable ${deliverableName} for customer review.`
                  : `Order moved to ${stageTitle} by admin.`,
                timestamp: `Today, ${time}`,
              },
            ],
          };
        }),
      }));
      showToast(
        deliverableName
          ? `Uploaded ${deliverableName} and moved ${orderId} to review.`
          : `Updated ${orderId} status.`,
        'success'
      );
    },
    [showToast]
  );

  const adminSendReminder: AppContextValue['adminSendReminder'] = useCallback(
    (orderId) => {
      showToast(`Payment reminder sent to customer for ${orderId}.`, 'info');
    },
    [showToast]
  );

  const adminAddService: AppContextValue['adminAddService'] = useCallback(
    (service) => {
      const id = `srv-${Date.now()}`;
      const slug = service.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
      setState((prev) => ({
        ...prev,
        services: [{ ...service, id, slug, popularity: 80 }, ...prev.services],
      }));
      showToast(`Added "${service.name}" to the Service Catalogue.`, 'success');
    },
    [showToast]
  );

  const adminUpdateServicePrice: AppContextValue['adminUpdateServicePrice'] = useCallback(
    (serviceId, newBasePrice) => {
      setState((prev) => ({
        ...prev,
        services: prev.services.map((s) =>
          s.id === serviceId ? { ...s, basePrice: newBasePrice } : s
        ),
      }));
      showToast(`Updated base price to ₦${newBasePrice.toLocaleString('en-NG')}.`, 'success');
    },
    [showToast]
  );

  const adminResolveEscalation: AppContextValue['adminResolveEscalation'] = useCallback(
    (escId) => {
      setState((prev) => ({
        ...prev,
        escalations: prev.escalations.map((e) =>
          e.id === escId ? { ...e, status: 'Resolved' } : e
        ),
      }));
      showToast('Escalation marked resolved.', 'success');
    },
    [showToast]
  );

  const resetDemoData = useCallback(() => {
    const fresh: PersistedState = {
      services: INITIAL_SERVICES,
      orders: INITIAL_ORDERS,
      quotations: INITIAL_QUOTATIONS,
      receipts: INITIAL_RECEIPTS,
      threads: INITIAL_THREADS,
      escalations: INITIAL_ESCALATIONS,
    };
    setState(fresh);
    window.localStorage.removeItem(STORAGE_KEY);
    showToast('Workspace reset to default records.', 'info');
  }, [showToast]);

  const unreadMessagesCount = useMemo(
    () => state.threads.reduce((sum, t) => sum + t.unreadCount, 0),
    [state.threads]
  );

  const pendingQuotesCount = useMemo(
    () => state.quotations.filter((q) => q.status === 'Awaiting Approval').length,
    [state.quotations]
  );

  const value: AppContextValue = {
    ...state,
    route,
    selectedServiceId,
    selectedOrderId,
    selectedThreadId,
    searchQuery,
    selectedCategory,
    pendingQuoteForPayment,
    toast,
    unreadMessagesCount,
    pendingQuotesCount,
    navigate,
    setSearchQuery,
    setSelectedCategory,
    showToast,
    dismissToast,
    submitServiceRequest,
    approveAndPayOrder,
    uploadOrderFile,
    confirmOrderDelivery,
    requestOrderRevision,
    sendMessage,
    escalateToOwner,
    adminIssueQuote,
    adminAdvanceStage,
    adminSendReminder,
    adminAddService,
    adminUpdateServicePrice,
    adminResolveEscalation,
    resetDemoData,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp must be used inside AppProvider');
  }
  return ctx;
}
