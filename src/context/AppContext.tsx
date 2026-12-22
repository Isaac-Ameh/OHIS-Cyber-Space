import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  CATEGORY_SUMMARIES,
  INITIAL_ESCALATIONS,
  INITIAL_ORDERS,
  INITIAL_QUOTATIONS,
  INITIAL_RECEIPTS,
  INITIAL_SERVICES,
  INITIAL_THREADS,
} from '../data/seed';
import type {
  CustomerSummary,
  EscalationItem,
  MessageThread,
  OrderFile,
  OrderItem,
  PaymentReceipt,
  QuotationItem,
  RouteName,
  ServiceCategoryItem,
  ServiceItem,
  TeamMember,
  UserProfile,
  UserRole,
} from '../data/types';
import { ORDER_STAGES } from '../data/types';
import { useAppAuth } from './AuthBridge';

const STORAGE_KEY = 'ohis_cyber_space_state_v2';

interface PersistedState {
  categories: ServiceCategoryItem[];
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
  customers: CustomerSummary[];
  teamMembers: TeamMember[];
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
  isLiveBackend: boolean;
  currentUserProfile: UserProfile | null;
  isAdminUser: boolean;
  backendLoading: boolean;
  backendError: string | null;
  refreshWorkspace: () => Promise<void>;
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
    rawFiles?: File[];
  }) => Promise<{ orderId: string; quoteId: string | null }>;
  approveAndPayOrder: (payload: {
    orderId: string;
    quoteId?: string;
    method: 'Paystack Card' | 'Bank Transfer' | 'USSD';
    amount: number;
  }) => PaymentReceipt;
  uploadOrderFile: (orderId: string, file: OrderFile, rawFile?: File) => Promise<void>;
  downloadOrderFile: (orderId: string, file: OrderFile) => Promise<void>;
  confirmOrderDelivery: (orderId: string) => Promise<void>;
  requestOrderRevision: (orderId: string, note: string) => Promise<void>;
  sendMessage: (
    threadId: string,
    text: string,
    attachmentName?: string,
    asAdmin?: boolean
  ) => Promise<void>;
  escalateToOwner: (topic: string, summary: string, threadId: string) => Promise<string | undefined>;
  adminIssueQuote: (orderId: string, amount: number, note?: string) => Promise<void>;
  adminAdvanceStage: (orderId: string, deliverableName?: string, rawFile?: File) => Promise<void>;
  adminSetOrderStage: (orderId: string, stageIndex: number, detail?: string) => Promise<void>;
  adminSendReminder: (orderId: string) => void;
  adminCreateCategory: (
    category: Omit<ServiceCategoryItem, 'id' | 'sortOrder' | 'isActive'>
  ) => Promise<boolean>;
  adminUpdateCategory: (
    categoryId: string,
    updates: Partial<Omit<ServiceCategoryItem, 'id' | 'name'>>
  ) => Promise<boolean>;
  adminAddService: (service: Omit<ServiceItem, 'id' | 'slug' | 'popularity'>) => Promise<boolean>;
  adminUpdateService: (
    serviceId: string,
    updates: Partial<Omit<ServiceItem, 'id' | 'slug'>>
  ) => Promise<boolean>;
  adminToggleServiceActive: (serviceId: string, isActive: boolean) => Promise<void>;
  adminDeleteService: (serviceId: string) => Promise<void>;
  adminUpdateServicePrice: (serviceId: string, newBasePrice: number) => Promise<void>;
  adminResolveEscalation: (escId: string) => Promise<void>;
  adminUpdateMemberRole: (clerkUserId: string, role: UserRole) => Promise<boolean>;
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
      if (
        parsed.services &&
        parsed.orders &&
        parsed.quotations &&
        parsed.receipts &&
        parsed.threads &&
        parsed.escalations
      ) {
        return {
          categories:
            Array.isArray(parsed.categories) && parsed.categories.length > 0
              ? parsed.categories
              : CATEGORY_SUMMARIES,
          services: parsed.services,
          orders: parsed.orders,
          quotations: parsed.quotations,
          receipts: parsed.receipts,
          threads: parsed.threads,
          escalations: parsed.escalations,
        };
      }
    }
  } catch {
    // Ignore storage read errors and fall back to seed state.
  }
  return {
    categories: CATEGORY_SUMMARIES,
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
  const { clerkConfigured, supabaseConfigured, authLoaded, isSignedIn, getToken } = useAppAuth();

  const [state, setState] = useState<PersistedState>(loadInitialState);
  const [route, setRoute] = useState<RouteName>(parseRouteFromHash);
  const [selectedServiceId, setSelectedServiceId] = useState<string>('srv-cv');
  const [selectedOrderId, setSelectedOrderId] = useState<string>('OHIS-2026-0842');
  const [selectedThreadId, setSelectedThreadId] = useState<string>('thread-0842');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All Categories');
  const [pendingQuoteForPayment, setPendingQuoteForPayment] = useState<string | null>('QT-2026-0194');
  const [toast, setToast] = useState<ToastState | null>(null);

  const [currentUserProfile, setCurrentUserProfile] = useState<UserProfile | null>(null);
  const [liveCustomers, setLiveCustomers] = useState<CustomerSummary[] | null>(null);
  const [liveTeamMembers, setLiveTeamMembers] = useState<TeamMember[] | null>(null);
  const [backendLoading, setBackendLoading] = useState<boolean>(false);
  const [backendError, setBackendError] = useState<string | null>(null);

  const isLiveBackend = Boolean(clerkConfigured && supabaseConfigured && isSignedIn);
  const isAdminUser =
    currentUserProfile?.role === 'owner' || currentUserProfile?.role === 'staff';

  const showToast = useCallback((message: string, tone: ToastState['tone'] = 'info') => {
    setToast({ message, tone });
  }, []);

  const dismissToast = useCallback(() => setToast(null), []);

  // Helper for Clerk-authenticated server calls
  const authFetch = useCallback(
    async (url: string, init: RequestInit = {}) => {
      const token = await getToken();
      if (!token) {
        throw new Error('Your sign-in session is not ready yet. Please try again.');
      }
      const headers = new Headers(init.headers);
      headers.set('Authorization', `Bearer ${token}`);
      if (init.body && !headers.has('Content-Type')) {
        headers.set('Content-Type', 'application/json');
      }
      const res = await fetch(url, { ...init, headers });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error((data as { error?: string }).error || 'Request failed.');
      }
      return data;
    },
    [getToken]
  );

  // Persist local demo state ONLY when running in preview/offline mode (never mix live cloud data into demo storage)
  useEffect(() => {
    if (isLiveBackend) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors.
    }
  }, [state, isLiveBackend]);

  // Public live Service Catalogue fetch (loads from Supabase as soon as configured, even before sign-in)
  useEffect(() => {
    if (!supabaseConfigured) return;
    let active = true;
    fetch('/api/services')
      .then((res) => res.json().then((body) => ({ ok: res.ok, body })))
      .then(({ ok, body }) => {
        if (!active) return;
        if (!ok) {
          setBackendError((body as { error?: string }).error || 'Database setup required.');
          return;
        }
        const payload = body as {
          mode?: string;
          services?: ServiceItem[];
          categories?: ServiceCategoryItem[];
          setupMessage?: string;
        };
        if (
          (Array.isArray(payload.services) && payload.services.length > 0) ||
          (Array.isArray(payload.categories) && payload.categories.length > 0)
        ) {
          setBackendError(payload.mode === 'live' ? null : payload.setupMessage ?? null);
          setState((prev) => ({
            ...prev,
            services:
              Array.isArray(payload.services) && payload.services.length > 0
                ? payload.services
                : prev.services,
            categories:
              Array.isArray(payload.categories) && payload.categories.length > 0
                ? payload.categories
                : prev.categories,
          }));
        }
      })
      .catch(() => {
        // Keep bundled catalogue if network is temporarily unreachable
      });
    return () => {
      active = false;
    };
  }, [supabaseConfigured]);

  const refreshWorkspace = useCallback(async () => {
    if (!clerkConfigured || !authLoaded) return;
    if (!isSignedIn) {
      setCurrentUserProfile(null);
      setLiveCustomers(null);
      setLiveTeamMembers(null);
      return;
    }

    setBackendLoading(true);
    try {
      if (!supabaseConfigured) {
        // Clerk is live, Supabase not configured yet — still verify profile & role via /api/me
        const meData = (await authFetch('/api/me')) as { profile: UserProfile };
        setCurrentUserProfile(meData.profile);
        setBackendError(null);
        return;
      }

      const data = (await authFetch('/api/workspace')) as {
        profile: UserProfile;
        categories?: ServiceCategoryItem[];
        services: ServiceItem[];
        orders: OrderItem[];
        quotations: QuotationItem[];
        receipts: PaymentReceipt[];
        threads: MessageThread[];
        escalations: EscalationItem[];
        customers?: CustomerSummary[];
        teamMembers?: TeamMember[];
      };

      setCurrentUserProfile(data.profile);
      setLiveCustomers(Array.isArray(data.customers) ? data.customers : []);
      setLiveTeamMembers(Array.isArray(data.teamMembers) ? data.teamMembers : []);
      setBackendError(null);
      setState({
        categories:
          Array.isArray(data.categories) && data.categories.length > 0
            ? data.categories
            : CATEGORY_SUMMARIES,
        services: data.services.length > 0 ? data.services : INITIAL_SERVICES,
        orders: data.orders,
        quotations: data.quotations,
        receipts: data.receipts,
        threads: data.threads,
        escalations: data.escalations,
      });

      if (data.orders[0]) {
        setSelectedOrderId((prev) =>
          data.orders.some((o) => o.id === prev) ? prev : data.orders[0].id
        );
      }
      if (data.threads[0]) {
        setSelectedThreadId((prev) =>
          data.threads.some((t) => t.id === prev) ? prev : data.threads[0].id
        );
      }
      const pendingQ = data.quotations.find((q) => q.status === 'Awaiting Approval');
      setPendingQuoteForPayment(pendingQ ? pendingQ.id : null);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not sync your workspace.';
      setBackendError(msg);
    } finally {
      setBackendLoading(false);
    }
  }, [clerkConfigured, supabaseConfigured, authLoaded, isSignedIn, authFetch]);

  useEffect(() => {
    void refreshWorkspace();
  }, [refreshWorkspace]);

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

  // Upload a single raw File securely via signed Supabase Storage URL
  const uploadSingleRealFile = useCallback(
    async (orderId: string, rawFile: File, kind: 'input' | 'deliverable' = 'input'): Promise<OrderFile> => {
      const mimeType = rawFile.type || 'application/octet-stream';
      const uploadInit = (await authFetch(`/api/orders/${encodeURIComponent(orderId)}/files/upload-url`, {
        method: 'POST',
        body: JSON.stringify({
          fileName: rawFile.name,
          mimeType,
          sizeBytes: rawFile.size,
          kind,
        }),
      })) as {
        signedUrl: string;
        storagePath: string;
        safeFileName: string;
      };

      const putRes = await fetch(uploadInit.signedUrl, {
        method: 'PUT',
        headers: {
          'Content-Type': mimeType,
        },
        body: rawFile,
      });

      if (!putRes.ok) {
        throw new Error(`Upload failed for ${rawFile.name}. Please try again.`);
      }

      const saved = (await authFetch(`/api/orders/${encodeURIComponent(orderId)}/files`, {
        method: 'POST',
        body: JSON.stringify({
          name: uploadInit.safeFileName,
          storagePath: uploadInit.storagePath,
          mimeType,
          sizeBytes: rawFile.size,
          kind,
        }),
      })) as { file: OrderFile };

      return saved.file;
    },
    [authFetch]
  );

  const submitServiceRequest: AppContextValue['submitServiceRequest'] = useCallback(
    async ({ serviceId, speed, addonIds, notes, files, rawFiles }) => {
      if (isLiveBackend) {
        const created = (await authFetch('/api/orders', {
          method: 'POST',
          body: JSON.stringify({ serviceId, speed, addonIds, notes }),
        })) as { orderId: string; quoteId: string | null; isAutoQuote: boolean };

        if (rawFiles && rawFiles.length > 0) {
          for (const raw of rawFiles) {
            await uploadSingleRealFile(created.orderId, raw, 'input');
          }
        }

        await refreshWorkspace();
        setSelectedOrderId(created.orderId);
        if (created.quoteId) setPendingQuoteForPayment(created.quoteId);
        showToast(
          created.quoteId
            ? `Request ${created.orderId} submitted. Quotation ${created.quoteId} is ready.`
            : `Request ${created.orderId} submitted for OHIS Cyber Space owner review.`,
          'success'
        );
        return { orderId: created.orderId, quoteId: created.quoteId };
      }

      // Local preview mode fallback before Clerk/Supabase keys are configured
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
        customerName: currentUserProfile?.fullName || 'Amina Bello',
        serviceId: service.id,
        serviceTitle: service.name,
        amount: total,
        paidAmount: 0,
        stageIndex: 3,
        statusLabel: isAutoQuote ? 'Awaiting Payment' : 'Under Review',
        expectedDelivery:
          speed === 'Express' ? 'Within 6–12 hours after payment' : `${service.turnaround} after payment`,
        notes: notes.trim() || `Standard request for ${service.name}.`,
        speed,
        addonsSelected: selectedAddons.map((a) => a.label),
        files,
        createdAt: `Today, ${time}`,
        timeline: [
          {
            stage: 1,
            title: 'Request Received',
            detail: `Submitted with ${files.length} attached file(s).`,
            timestamp: `Today, ${time}`,
          },
          {
            stage: 2,
            title: 'Under Review',
            detail: 'Initial scope validation completed.',
            timestamp: `Today, ${time}`,
          },
          {
            stage: 3,
            title: isAutoQuote ? 'Quotation Issued' : 'Estimate Prepared',
            detail: `₦${total.toLocaleString('en-NG')} ${
              isAutoQuote ? 'automatic quotation' : 'estimate pending owner confirmation'
            } (${quoteId}).`,
            timestamp: `Today, ${time}`,
          },
        ],
      };

      const newQuote: QuotationItem = {
        id: quoteId,
        orderId,
        customerName: currentUserProfile?.fullName || 'Amina Bello',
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
            text: `Hello ${currentUserProfile?.fullName || 'Amina'}! We received your request ${orderId} for ${service.name}. Quotation ${quoteId} (₦${total.toLocaleString('en-NG')}) is ready for review in your Quotations tab.`,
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
    [
      isLiveBackend,
      authFetch,
      uploadSingleRealFile,
      refreshWorkspace,
      showToast,
      state.services,
      state.orders.length,
      state.quotations.length,
      currentUserProfile?.fullName,
    ]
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
              {
                stage: 4,
                title: 'Quotation Approved',
                detail: `Approved by ${o.customerName}.`,
                timestamp: `Today, ${time}`,
              },
              {
                stage: 5,
                title: 'Payment Confirmed',
                detail: `${method} Ref: ${ref} (₦${amount.toLocaleString('en-NG')}).`,
                timestamp: `Today, ${time}`,
              },
              {
                stage: 6,
                title: 'Work in Progress',
                detail: 'Assigned to specialist and queued for completion.',
                timestamp: `Today, ${time}`,
              },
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
    async (orderId, file, rawFile) => {
      if (isLiveBackend && rawFile) {
        try {
          await uploadSingleRealFile(orderId, rawFile, file.kind);
          await refreshWorkspace();
          showToast(`Uploaded ${rawFile.name} securely to ${orderId}.`, 'success');
          return;
        } catch (err) {
          showToast(err instanceof Error ? err.message : 'File upload failed.', 'warning');
          return;
        }
      }

      setState((prev) => ({
        ...prev,
        orders: prev.orders.map((o) => (o.id === orderId ? { ...o, files: [...o.files, file] } : o)),
      }));
      showToast(`Uploaded ${file.name} to ${orderId}.`, 'success');
    },
    [isLiveBackend, uploadSingleRealFile, refreshWorkspace, showToast]
  );

  const downloadOrderFile: AppContextValue['downloadOrderFile'] = useCallback(
    async (orderId, file) => {
      if (isLiveBackend && file.storagePath) {
        try {
          const res = (await authFetch(
            `/api/orders/${encodeURIComponent(orderId)}/files/${encodeURIComponent(file.id)}/download-url`
          )) as { signedUrl: string; name: string };
          const anchor = document.createElement('a');
          anchor.href = res.signedUrl;
          anchor.download = res.name;
          anchor.rel = 'noopener noreferrer';
          document.body.appendChild(anchor);
          anchor.click();
          anchor.remove();
          showToast(`Downloading ${res.name}...`, 'success');
          return;
        } catch (err) {
          showToast(err instanceof Error ? err.message : 'Could not download file.', 'warning');
          return;
        }
      }
      showToast(`Downloaded ${file.name}.`, 'success');
    },
    [isLiveBackend, authFetch, showToast]
  );

  const confirmOrderDelivery: AppContextValue['confirmOrderDelivery'] = useCallback(
    async (orderId) => {
      if (isLiveBackend) {
        try {
          await authFetch(`/api/orders/${encodeURIComponent(orderId)}/confirm-delivery`, {
            method: 'POST',
          });
          await refreshWorkspace();
          showToast(`Order ${orderId} marked as completed.`, 'success');
          return;
        } catch (err) {
          showToast(err instanceof Error ? err.message : 'Could not confirm delivery.', 'warning');
          return;
        }
      }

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
                  {
                    stage: 9,
                    title: 'Ready for Delivery',
                    detail: 'Final deliverables unlocked.',
                    timestamp: `Today, ${time}`,
                  },
                  {
                    stage: 10,
                    title: 'Completed',
                    detail: 'Customer confirmed delivery.',
                    timestamp: `Today, ${time}`,
                  },
                ],
              }
            : o
        ),
      }));
      showToast(`Order ${orderId} marked as completed.`, 'success');
    },
    [isLiveBackend, authFetch, refreshWorkspace, showToast]
  );

  const requestOrderRevision: AppContextValue['requestOrderRevision'] = useCallback(
    async (orderId, note) => {
      if (isLiveBackend) {
        try {
          await authFetch(`/api/orders/${encodeURIComponent(orderId)}/request-revision`, {
            method: 'POST',
            body: JSON.stringify({ note }),
          });
          await refreshWorkspace();
          showToast(`Revision request sent for ${orderId}.`, 'info');
          return;
        } catch (err) {
          showToast(err instanceof Error ? err.message : 'Could not request revision.', 'warning');
          return;
        }
      }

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
                  {
                    stage: 8,
                    title: 'Revision Requested',
                    detail: note || 'Requested adjustments to deliverable.',
                    timestamp: `Today, ${time}`,
                  },
                ],
              }
            : o
        ),
      }));
      showToast(`Revision request sent for ${orderId}.`, 'info');
    },
    [isLiveBackend, authFetch, refreshWorkspace, showToast]
  );

  const sendMessage: AppContextValue['sendMessage'] = useCallback(
    async (threadId, text, attachmentName, asAdmin = false) => {
      if (isLiveBackend) {
        try {
          await authFetch(`/api/threads/${encodeURIComponent(threadId)}/messages`, {
            method: 'POST',
            body: JSON.stringify({ text, attachmentName }),
          });
          await refreshWorkspace();
          return;
        } catch (err) {
          showToast(err instanceof Error ? err.message : 'Could not send message.', 'warning');
          return;
        }
      }

      const time = nowTimeLabel();
      const targetThread = state.threads.find((t) => t.id === threadId);
      const userMsg = asAdmin
        ? {
            id: `m-${Date.now()}`,
            sender: 'specialist' as const,
            senderLabel: 'OHIS Cyber Space Owner',
            text: text.trim(),
            timestamp: time,
            attachmentName,
          }
        : {
            id: `m-${Date.now()}`,
            sender: 'customer' as const,
            senderLabel: currentUserProfile?.fullName || 'Amina Bello',
            text: text.trim(),
            timestamp: time,
            attachmentName,
          };

      const shouldAutoReply = !asAdmin && Boolean(targetThread?.isAiThread);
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
    [isLiveBackend, authFetch, refreshWorkspace, showToast, state.services, state.threads, currentUserProfile?.fullName]
  );

  const escalateToOwner: AppContextValue['escalateToOwner'] = useCallback(
    async (topic, summary, threadId) => {
      if (isLiveBackend) {
        try {
          const res = (await authFetch('/api/escalations', {
            method: 'POST',
            body: JSON.stringify({ topic, summary }),
          })) as { threadId?: string };
          await refreshWorkspace();
          showToast('Escalated to OHIS Cyber Space Owner console.', 'success');
          return res.threadId;
        } catch (err) {
          showToast(err instanceof Error ? err.message : 'Could not escalate right now.', 'warning');
          return undefined;
        }
      }

      const time = nowTimeLabel();
      const newEsc: EscalationItem = {
        id: `esc-${Date.now()}`,
        customerName: currentUserProfile?.fullName || 'Amina Bello',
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
      return threadId;
    },
    [isLiveBackend, authFetch, refreshWorkspace, showToast, currentUserProfile?.fullName]
  );

  const adminIssueQuote: AppContextValue['adminIssueQuote'] = useCallback(
    async (orderId, amount, note) => {
      if (isLiveBackend) {
        try {
          const res = (await authFetch(`/api/admin/orders/${encodeURIComponent(orderId)}/quote`, {
            method: 'POST',
            body: JSON.stringify({ amount, note }),
          })) as { quoteId: string };
          await refreshWorkspace();
          showToast(
            `Issued quote ${res.quoteId} (₦${amount.toLocaleString('en-NG')}) for ${orderId}.`,
            'success'
          );
          return;
        } catch (err) {
          showToast(err instanceof Error ? err.message : 'Could not issue quotation.', 'warning');
          return;
        }
      }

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
    [isLiveBackend, authFetch, refreshWorkspace, state.orders, state.quotations.length, showToast]
  );

  const adminAdvanceStage: AppContextValue['adminAdvanceStage'] = useCallback(
    async (orderId, deliverableName, rawFile) => {
      if (isLiveBackend) {
        try {
          let finalName = deliverableName;
          if (rawFile) {
            const uploaded = await uploadSingleRealFile(orderId, rawFile, 'deliverable');
            finalName = uploaded.name;
          }
          await authFetch(`/api/admin/orders/${encodeURIComponent(orderId)}/advance`, {
            method: 'POST',
            body: JSON.stringify({ deliverableName: finalName }),
          });
          await refreshWorkspace();
          showToast(
            finalName
              ? `Uploaded ${finalName} and moved ${orderId} to customer review.`
              : `Updated ${orderId} status.`,
            'success'
          );
          return;
        } catch (err) {
          showToast(err instanceof Error ? err.message : 'Could not update order.', 'warning');
          return;
        }
      }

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
    [isLiveBackend, uploadSingleRealFile, authFetch, refreshWorkspace, showToast]
  );

  const adminSetOrderStage: AppContextValue['adminSetOrderStage'] = useCallback(
    async (orderId, stageIndex, detail) => {
      const clamped = Math.max(1, Math.min(10, Math.round(stageIndex)));
      if (isLiveBackend) {
        try {
          await authFetch(`/api/admin/orders/${encodeURIComponent(orderId)}/stage`, {
            method: 'POST',
            body: JSON.stringify({ stageIndex: clamped, detail }),
          });
          await refreshWorkspace();
          showToast(`Order ${orderId} updated to ${ORDER_STAGES[clamped - 1]}.`, 'success');
          return;
        } catch (err) {
          showToast(err instanceof Error ? err.message : 'Could not update stage.', 'warning');
          return;
        }
      }

      const time = nowTimeLabel();
      const stageTitle = ORDER_STAGES[clamped - 1];
      const statusLabel = clamped === 3 ? 'Awaiting Payment' : stageTitle;
      setState((prev) => ({
        ...prev,
        orders: prev.orders.map((o) =>
          o.id === orderId
            ? {
                ...o,
                stageIndex: clamped,
                statusLabel,
                expectedDelivery: clamped === 10 ? 'Delivered' : o.expectedDelivery,
                timeline: [
                  ...o.timeline,
                  {
                    stage: clamped,
                    title: stageTitle,
                    detail: detail?.trim() || `Updated to ${stageTitle} by OHIS Cyber Space admin.`,
                    timestamp: `Today, ${time}`,
                  },
                ],
              }
            : o
        ),
      }));
      showToast(`Order ${orderId} updated to ${stageTitle}.`, 'success');
    },
    [isLiveBackend, authFetch, refreshWorkspace, showToast]
  );

  const adminSendReminder: AppContextValue['adminSendReminder'] = useCallback(
    (orderId) => {
      showToast(`Payment reminder queued for ${orderId}.`, 'info');
    },
    [showToast]
  );

  const adminCreateCategory: AppContextValue['adminCreateCategory'] = useCallback(
    async (category) => {
      if (isLiveBackend) {
        try {
          await authFetch('/api/admin/categories', {
            method: 'POST',
            body: JSON.stringify(category),
          });
          await refreshWorkspace();
          showToast(`Created category "${category.name}".`, 'success');
          return true;
        } catch (err) {
          showToast(err instanceof Error ? err.message : 'Could not create category.', 'warning');
          return false;
        }
      }

      const exists = state.categories.some(
        (c) => c.name.toLowerCase() === category.name.trim().toLowerCase()
      );
      if (exists) {
        showToast('A category with that name already exists.', 'warning');
        return false;
      }

      const newCat: ServiceCategoryItem = {
        ...category,
        id: `cat-${Date.now()}`,
        sortOrder: state.categories.length,
        isActive: true,
      };
      setState((prev) => ({
        ...prev,
        categories: [...prev.categories, newCat],
      }));
      showToast(`Created category "${category.name}".`, 'success');
      return true;
    },
    [isLiveBackend, authFetch, refreshWorkspace, showToast, state.categories]
  );

  const adminUpdateCategory: AppContextValue['adminUpdateCategory'] = useCallback(
    async (categoryId, updates) => {
      if (isLiveBackend) {
        try {
          await authFetch(`/api/admin/categories/${encodeURIComponent(categoryId)}`, {
            method: 'PATCH',
            body: JSON.stringify(updates),
          });
          await refreshWorkspace();
          showToast('Category updated.', 'success');
          return true;
        } catch (err) {
          showToast(err instanceof Error ? err.message : 'Could not update category.', 'warning');
          return false;
        }
      }

      setState((prev) => ({
        ...prev,
        categories: prev.categories.map((c) => (c.id === categoryId ? { ...c, ...updates } : c)),
      }));
      showToast('Category updated.', 'success');
      return true;
    },
    [isLiveBackend, authFetch, refreshWorkspace, showToast]
  );

  const adminAddService: AppContextValue['adminAddService'] = useCallback(
    async (service) => {
      if (isLiveBackend) {
        try {
          await authFetch('/api/admin/services', {
            method: 'POST',
            body: JSON.stringify(service),
          });
          await refreshWorkspace();
          showToast(`Added "${service.name}" to the live Service Catalogue.`, 'success');
          return true;
        } catch (err) {
          showToast(err instanceof Error ? err.message : 'Could not add service.', 'warning');
          return false;
        }
      }

      const id = `srv-${Date.now()}`;
      const slug = `${service.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')}-${id.slice(-4)}`;
      setState((prev) => ({
        ...prev,
        services: [{ ...service, id, slug, popularity: 80, isActive: true }, ...prev.services],
      }));
      showToast(`Added "${service.name}" to the Service Catalogue.`, 'success');
      return true;
    },
    [isLiveBackend, authFetch, refreshWorkspace, showToast]
  );

  const adminUpdateService: AppContextValue['adminUpdateService'] = useCallback(
    async (serviceId, updates) => {
      if (isLiveBackend) {
        try {
          await authFetch(`/api/admin/services/${encodeURIComponent(serviceId)}`, {
            method: 'PATCH',
            body: JSON.stringify(updates),
          });
          await refreshWorkspace();
          showToast('Service updated. New prices apply to future requests.', 'success');
          return true;
        } catch (err) {
          showToast(err instanceof Error ? err.message : 'Could not update service.', 'warning');
          return false;
        }
      }

      setState((prev) => ({
        ...prev,
        services: prev.services.map((s) => (s.id === serviceId ? { ...s, ...updates } : s)),
      }));
      showToast('Service updated. New prices apply to future requests.', 'success');
      return true;
    },
    [isLiveBackend, authFetch, refreshWorkspace, showToast]
  );

  const adminToggleServiceActive: AppContextValue['adminToggleServiceActive'] = useCallback(
    async (serviceId, isActive) => {
      await adminUpdateService(serviceId, { isActive });
    },
    [adminUpdateService]
  );

  const adminDeleteService: AppContextValue['adminDeleteService'] = useCallback(
    async (serviceId) => {
      if (isLiveBackend) {
        try {
          const res = (await authFetch(`/api/admin/services/${encodeURIComponent(serviceId)}`, {
            method: 'DELETE',
          })) as { archived?: boolean };
          await refreshWorkspace();
          showToast(
            res.archived
              ? 'Service paused (kept archived to preserve existing order history).'
              : 'Service removed from catalogue.',
            'info'
          );
          return;
        } catch (err) {
          showToast(err instanceof Error ? err.message : 'Could not remove service.', 'warning');
          return;
        }
      }

      const hasOrders = state.orders.some((o) => o.serviceId === serviceId);
      setState((prev) => ({
        ...prev,
        services: hasOrders
          ? prev.services.map((s) => (s.id === serviceId ? { ...s, isActive: false } : s))
          : prev.services.filter((s) => s.id !== serviceId),
      }));
      showToast(
        hasOrders
          ? 'Service paused (kept archived to preserve existing order history).'
          : 'Service removed from catalogue.',
        'info'
      );
    },
    [isLiveBackend, authFetch, refreshWorkspace, showToast, state.orders]
  );

  const adminUpdateServicePrice: AppContextValue['adminUpdateServicePrice'] = useCallback(
    async (serviceId, newBasePrice) => {
      if (isLiveBackend) {
        try {
          await authFetch(`/api/admin/services/${encodeURIComponent(serviceId)}/price`, {
            method: 'PATCH',
            body: JSON.stringify({ basePrice: newBasePrice }),
          });
          await refreshWorkspace();
          showToast(
            `Saved live base price of ₦${newBasePrice.toLocaleString('en-NG')}.`,
            'success'
          );
          return;
        } catch (err) {
          showToast(err instanceof Error ? err.message : 'Could not update price.', 'warning');
          return;
        }
      }

      setState((prev) => ({
        ...prev,
        services: prev.services.map((s) =>
          s.id === serviceId ? { ...s, basePrice: newBasePrice } : s
        ),
      }));
      showToast(`Updated base price to ₦${newBasePrice.toLocaleString('en-NG')}.`, 'success');
    },
    [isLiveBackend, authFetch, refreshWorkspace, showToast]
  );

  const adminResolveEscalation: AppContextValue['adminResolveEscalation'] = useCallback(
    async (escId) => {
      if (isLiveBackend) {
        try {
          await authFetch(`/api/admin/escalations/${encodeURIComponent(escId)}/resolve`, {
            method: 'PATCH',
          });
          await refreshWorkspace();
          showToast('Escalation marked resolved.', 'success');
          return;
        } catch (err) {
          showToast(err instanceof Error ? err.message : 'Could not resolve escalation.', 'warning');
          return;
        }
      }

      setState((prev) => ({
        ...prev,
        escalations: prev.escalations.map((e) =>
          e.id === escId ? { ...e, status: 'Resolved' } : e
        ),
      }));
      showToast('Escalation marked resolved.', 'success');
    },
    [isLiveBackend, authFetch, refreshWorkspace, showToast]
  );

  const adminUpdateMemberRole: AppContextValue['adminUpdateMemberRole'] = useCallback(
    async (clerkUserId, role) => {
      if (isLiveBackend) {
        try {
          await authFetch(`/api/admin/team/${encodeURIComponent(clerkUserId)}/role`, {
            method: 'PATCH',
            body: JSON.stringify({ role }),
          });
          await refreshWorkspace();
          showToast(`Updated member role to ${role}.`, 'success');
          return true;
        } catch (err) {
          showToast(err instanceof Error ? err.message : 'Could not update role.', 'warning');
          return false;
        }
      }
      showToast('Team role updates persist once Clerk & Supabase keys are connected.', 'info');
      return false;
    },
    [isLiveBackend, authFetch, refreshWorkspace, showToast]
  );

  const resetDemoData = useCallback(() => {
    const fresh: PersistedState = {
      categories: CATEGORY_SUMMARIES,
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

  const customers = useMemo<CustomerSummary[]>(() => {
    if (liveCustomers) return liveCustomers;
    const map = new Map<string, CustomerSummary>();
    for (const o of state.orders) {
      const key = o.customerId || o.customerName;
      const existing = map.get(key);
      if (existing) {
        existing.ordersCount += 1;
        existing.totalSpent += o.paidAmount;
      } else {
        map.set(key, {
          clerkUserId: key,
          fullName: o.customerName,
          email: `${o.customerName.toLowerCase().replace(/[^a-z0-9]+/g, '.')}@example.com`,
          phone: null,
          role: 'customer',
          ordersCount: 1,
          totalSpent: o.paidAmount,
          joinedAt: o.createdAt,
        });
      }
    }
    return Array.from(map.values());
  }, [liveCustomers, state.orders]);

  const teamMembers = useMemo<TeamMember[]>(() => {
    if (liveTeamMembers) return liveTeamMembers;
    return [
      {
        clerkUserId: 'preview-owner',
        fullName: currentUserProfile?.fullName || 'OHIS Cyber Space Owner',
        email: currentUserProfile?.email || 'mularn622@gmail.com',
        role: 'owner',
        isProtectedOwner: true,
        joinedAt: 'Primary Owner',
      },
    ];
  }, [liveTeamMembers, currentUserProfile]);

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
    customers,
    teamMembers,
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
    isLiveBackend,
    currentUserProfile,
    isAdminUser,
    backendLoading,
    backendError,
    refreshWorkspace,
    navigate,
    setSearchQuery,
    setSelectedCategory,
    showToast,
    dismissToast,
    submitServiceRequest,
    approveAndPayOrder,
    uploadOrderFile,
    downloadOrderFile,
    confirmOrderDelivery,
    requestOrderRevision,
    sendMessage,
    escalateToOwner,
    adminIssueQuote,
    adminAdvanceStage,
    adminSetOrderStage,
    adminSendReminder,
    adminCreateCategory,
    adminUpdateCategory,
    adminAddService,
    adminUpdateService,
    adminToggleServiceActive,
    adminDeleteService,
    adminUpdateServicePrice,
    adminResolveEscalation,
    adminUpdateMemberRole,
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
