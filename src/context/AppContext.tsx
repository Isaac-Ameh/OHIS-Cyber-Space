import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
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
  BulkImportServiceRow,
  BulkImportSummary,
  CategoryPricingDefaults,
  ChatMessage,
  CustomerReview,
  CustomerSummary,
  EscalationItem,
  LegalDocumentsBundle,
  MessageThread,
  OrderFile,
  OrderItem,
  PaymentReceipt,
  QuotationItem,
  RequestHandoffContext,
  RouteName,
  ServiceCategoryItem,
  ServiceItem,
  StaffInvite,
  SupportContactContext,
  TeamMember,
  UserProfile,
  UserRole,
} from '../data/types';
import { ORDER_STAGES } from '../data/types';
import { DEFAULT_LEGAL_DOCUMENTS, sanitizeLegalDocumentsBundle } from '../data/legalDefaults';
import { calculateClientQuoteEstimate } from '../data/pricing';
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
  staffInvites: StaffInvite[];
  publicReviews: CustomerReview[];
  myReviews: CustomerReview[];
  adminReviews: CustomerReview[];
  route: RouteName;
  selectedServiceId: string;
  requestPreselectedService: boolean;
  selectedOrderId: string;
  selectedThreadId: string;
  searchQuery: string;
  selectedCategory: string;
  pendingQuoteForPayment: string | null;
  toast: ToastState | null;
  unreadMessagesCount: number;
  pendingQuotesCount: number;
  unreadAdminNotificationsCount: number;
  isLiveBackend: boolean;
  workspaceSynced: boolean;
  currentUserProfile: UserProfile | null;
  isAdminUser: boolean;
  isOwnerUser: boolean;
  isPrimaryOwnerUser: boolean;
  tiersSchemaPending: boolean;
  dismissTiersSchemaNotice: () => void;
  dispatchSchemaPending: boolean;
  dismissDispatchSchemaNotice: () => void;
  ownerCustomerPreview: boolean;
  supportContactContext: SupportContactContext | null;
  requestHandoff: RequestHandoffContext | null;
  backendLoading: boolean;
  backendError: string | null;
  brandLogoUrl: string | null;
  brandLogoFileName: string | null;
  legalDocuments: LegalDocumentsBundle;
  refreshWorkspace: (silent?: boolean) => Promise<void>;
  openPortal: () => void;
  enterOwnerCustomerView: () => void;
  exitOwnerCustomerView: () => void;
  openContactSupport: (ctx?: SupportContactContext) => void;
  clearSupportContext: () => void;
  openRequestWithHandoff: (ctx: RequestHandoffContext) => void;
  clearRequestHandoff: () => void;
  submitContactSupport: (payload: {
    fullName: string;
    email: string;
    phone?: string;
    topic: string;
    urgency: 'Normal' | 'Urgent';
    message: string;
    ohisSummary?: string;
  }) => Promise<{ ok: boolean; ticketRef?: string; error?: string }>;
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
    tierId?: string;
    speed: 'Standard' | 'Express';
    complexity?: 'Standard' | 'Complex';
    pageCount?: number;
    addonIds: string[];
    notes: string;
    files: OrderFile[];
    rawFiles?: File[];
  }) => Promise<{ orderId: string; quoteId: string | null }>;
  approveAndPayOrder: (payload: {
    orderId: string;
    quoteId?: string;
    method: 'Paystack Card' | 'Bank Transfer' | 'USSD' | 'Demo Payment (Test Mode)';
    amount: number;
    paymentType?: 'full' | 'deposit' | 'balance';
  }) => Promise<{ receipt?: PaymentReceipt; redirectUrl?: string }>;
  verifyPaystackReturn: (orderId: string, reference: string) => Promise<PaymentReceipt | null>;
  declineQuotation: (quoteId: string, reason?: string) => Promise<boolean>;
  uploadOrderFile: (orderId: string, file: OrderFile, rawFile?: File) => Promise<void>;
  downloadOrderFile: (orderId: string, file: OrderFile) => Promise<void>;
  confirmOrderDelivery: (orderId: string) => Promise<boolean>;
  requestOrderRevision: (orderId: string, note: string) => Promise<void>;
  respondOrderInfo: (orderId: string, responseText: string) => Promise<boolean>;
  sendMessage: (
    threadId: string,
    text: string,
    attachmentName?: string,
    asAdmin?: boolean
  ) => Promise<void>;
  syncThreadMessages: (threadId: string) => Promise<void>;
  escalateToOwner: (topic: string, summary: string, threadId: string) => Promise<string | undefined>;
  adminIssueQuote: (orderId: string, amount: number, note?: string) => Promise<void>;
  adminApproveOrder: (orderId: string, note?: string) => Promise<void>;
  adminDeclineOrder: (orderId: string, reason: string) => Promise<boolean>;
  adminRequestMoreInfo: (orderId: string, note: string) => Promise<boolean>;
  adminAdvanceStage: (orderId: string, deliverableName?: string, rawFile?: File) => Promise<boolean>;
  adminSetOrderStage: (orderId: string, stageIndex: number, detail?: string) => Promise<void>;
  adminAssignOrder: (orderId: string, assigneeUserId: string | null) => Promise<boolean>;
  adminClaimOrder: (orderId: string) => Promise<boolean>;
  adminSendReminder: (orderId: string) => void;
  adminCreateCategory: (
    category: Omit<ServiceCategoryItem, 'id' | 'sortOrder' | 'isActive'>
  ) => Promise<boolean>;
  adminUpdateCategory: (
    categoryId: string,
    updates: Partial<Omit<ServiceCategoryItem, 'id'>> & {
      applyDefaultsToExistingServices?: boolean;
      applyBasePriceToExisting?: boolean;
    }
  ) => Promise<boolean>;
  adminDeleteCategory: (
    categoryId: string,
    options?: { reassignToCategory?: string; archiveOnly?: boolean }
  ) => Promise<{ ok: boolean; error?: string }>;
  adminReorderCategories: (orderedIds: string[]) => Promise<boolean>;
  adminAddService: (service: Omit<ServiceItem, 'id' | 'slug' | 'popularity'>) => Promise<boolean>;
  adminUpdateService: (
    serviceId: string,
    updates: Partial<Omit<ServiceItem, 'id' | 'slug'>>
  ) => Promise<boolean>;
  adminToggleServiceActive: (serviceId: string, isActive: boolean) => Promise<void>;
  adminDeleteService: (serviceId: string) => Promise<void>;
  adminUpdateServicePrice: (serviceId: string, newBasePrice: number) => Promise<void>;
  adminBulkImportCatalogue: (
    rows: BulkImportServiceRow[],
    duplicateStrategy: 'skip' | 'update'
  ) => Promise<BulkImportSummary>;
  adminResolveEscalation: (escId: string) => Promise<void>;
  adminMarkEscalationRead: (escId: string) => Promise<void>;
  adminMarkAllNotificationsRead: () => Promise<void>;
  adminUpdateMemberRole: (clerkUserId: string, role: UserRole) => Promise<boolean>;
  adminUpdateMemberSpecialties: (clerkUserId: string, specialties: string[]) => Promise<boolean>;
  adminInviteStaff: (payload: {
    email: string;
    fullName?: string;
    role?: 'staff' | 'owner';
    specialties: string[];
  }) => Promise<{ ok: boolean; status?: 'upgraded' | 'invited'; error?: string }>;
  adminRevokeStaffInvite: (inviteId: string) => Promise<boolean>;
  adminUploadBrandLogo: (file: File) => Promise<{ ok: boolean; error?: string }>;
  adminRemoveBrandLogo: () => Promise<boolean>;
  adminUploadCatalogueImage: (
    file: File
  ) => Promise<{ ok: boolean; imageUrl?: string; error?: string }>;
  adminSaveLegalDocuments: (
    docs: LegalDocumentsBundle
  ) => Promise<{ ok: boolean; error?: string }>;
  adminResetLegalDocuments: () => Promise<boolean>;
  uploadReviewPhoto: (
    file: File
  ) => Promise<{ ok: boolean; photoUrl?: string; error?: string }>;
  submitOrderReview: (payload: {
    orderId: string;
    rating: number;
    comment: string;
    customerRole?: string;
    photoUrl?: string;
    allowPublicTestimonial: boolean;
  }) => Promise<{ ok: boolean; review?: CustomerReview; error?: string }>;
  adminToggleReviewApproval: (reviewId: string, approved: boolean) => Promise<boolean>;
  adminDeleteReview: (reviewId: string) => Promise<boolean>;
  resetDemoData: () => void;
}

const VALID_ROUTES: RouteName[] = [
  'home',
  'catalogue',
  'service-details',
  'how-it-works',
  'about',
  'policies',
  'privacy',
  'terms',
  'contact-support',
  'request',
  'customer-dashboard',
  'order-tracking',
  'my-files',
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

const PUBLIC_SITE_ORIGIN = 'https://ohiscyberspace.com.ng';

const ROUTE_SEO_META: Record<
  RouteName,
  { title: string; description: string; canonicalPath: string; noindex?: boolean }
> = {
  home: {
    title: 'OHIS Cyber Space — Online Cyber Café for CVs, Exams & Docs',
    description:
      'Handle JAMB, WAEC & NECO registrations, professional CVs, project formatting, graphic design & data analysis online in Nigeria — tracked inside your portal.',
    canonicalPath: '/',
  },
  catalogue: {
    title: 'Services & Pricing — OHIS Cyber Space Online Cyber Café',
    description:
      'Browse transparent starting prices for JAMB/WAEC registrations, CV writing, academic project formatting, graphic design, data analysis & remote tech support.',
    canonicalPath: '/catalogue',
  },
  'service-details': {
    title: 'Service Details — OHIS Cyber Space',
    description:
      'View service packages, required documents, turnaround timelines, and submit your request securely on OHIS Cyber Space.',
    canonicalPath: '/catalogue',
  },
  'how-it-works': {
    title: 'How It Works — OHIS Cyber Space',
    description:
      'See how OHIS Cyber Space works in 6 simple steps: request online, approve a clear quotation, pay securely via Paystack, track progress, and download completed work.',
    canonicalPath: '/how-it-works',
  },
  about: {
    title: 'About Us — OHIS Cyber Space',
    description:
      'Learn about OHIS Cyber Space, your dependable Nigerian online cyber café built for students, job seekers, and small businesses.',
    canonicalPath: '/about',
  },
  'contact-support': {
    title: 'Contact Support — OHIS Cyber Space',
    description:
      'Reach OHIS Cyber Space support directly via our online support desk, phone, or WhatsApp for custom requests, registrations, and order enquiries.',
    canonicalPath: '/contact-support',
  },
  policies: {
    title: 'Policies & Service Standards — OHIS Cyber Space',
    description:
      'Read OHIS Cyber Space policies on data privacy, transparent quotations, revision coverage, and secure Paystack payments.',
    canonicalPath: '/policies',
  },
  privacy: {
    title: 'Privacy Policy — OHIS Cyber Space',
    description:
      'Learn how OHIS Cyber Space collects, uses, protects, and deletes customer data and uploaded documents under the Nigeria Data Protection Act (NDPA) 2023.',
    canonicalPath: '/privacy',
  },
  terms: {
    title: 'Terms of Service — OHIS Cyber Space',
    description:
      'Review the official OHIS Cyber Space Terms of Service covering quotations, Paystack payments, deposits, revisions, cancellations, refunds, and delivery.',
    canonicalPath: '/terms',
  },
  request: {
    title: 'Start a Service Request — OHIS Cyber Space',
    description:
      'Submit your service details and upload supporting documents securely to get a transparent quotation inside your OHIS Cyber Space portal.',
    canonicalPath: '/request',
  },
  'customer-dashboard': {
    title: 'Customer Portal — OHIS Cyber Space',
    description: 'Manage your active requests, quotations, files, and receipts on OHIS Cyber Space.',
    canonicalPath: '/',
    noindex: true,
  },
  'order-tracking': {
    title: 'Order Tracking — OHIS Cyber Space Portal',
    description: 'Track your service progress step-by-step inside your OHIS Cyber Space portal.',
    canonicalPath: '/',
    noindex: true,
  },
  'my-files': {
    title: 'My Files — OHIS Cyber Space Portal',
    description: 'Access your uploaded documents and finished deliverables securely.',
    canonicalPath: '/',
    noindex: true,
  },
  quotations: {
    title: 'Quotations — OHIS Cyber Space Portal',
    description: 'Review and approve official quotations from OHIS Cyber Space.',
    canonicalPath: '/',
    noindex: true,
  },
  payments: {
    title: 'Payments & Digital Receipts — OHIS Cyber Space Portal',
    description: 'Complete secure Paystack payments and download official digital receipts.',
    canonicalPath: '/',
    noindex: true,
  },
  messaging: {
    title: 'Messages — OHIS Cyber Space Portal',
    description: 'Communicate directly with the OHIS Cyber Space team about your orders.',
    canonicalPath: '/',
    noindex: true,
  },
  'admin-dashboard': {
    title: 'Administration Portal — OHIS Cyber Space',
    description: 'OHIS Cyber Space staff and owner administration workspace.',
    canonicalPath: '/',
    noindex: true,
  },
};

const PATH_ROUTE_ALIASES: Record<string, RouteName> = {
  services: 'catalogue',
  contact: 'contact-support',
  'privacy-policy': 'privacy',
  'terms-of-service': 'terms',
  tos: 'terms',
};

function parseRouteFromHash(): RouteName {
  const hashRaw = window.location.hash.replace(/^#\/?/, '').split('?')[0];
  const hashMapped = PATH_ROUTE_ALIASES[hashRaw] ?? (hashRaw as RouteName);
  if (hashRaw && VALID_ROUTES.includes(hashMapped)) {
    return hashMapped;
  }
  const pathRaw = window.location.pathname.replace(/^\/+|\/+$/g, '');
  const pathMapped = PATH_ROUTE_ALIASES[pathRaw] ?? (pathRaw as RouteName);
  if (pathRaw && VALID_ROUTES.includes(pathMapped)) {
    return pathMapped;
  }
  // If Paystack redirected back to root with ?trxref= or ?reference= & ?order_id=
  const searchParams = new URLSearchParams(window.location.search);
  if (
    (searchParams.get('paystack_ref') || searchParams.get('reference') || searchParams.get('trxref')) &&
    searchParams.get('order_id')
  ) {
    return 'payments';
  }
  return 'home';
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
  const [requestPreselectedService, setRequestPreselectedService] = useState<boolean>(false);
  const [selectedOrderId, setSelectedOrderId] = useState<string>('OHIS-2026-0842');
  const [selectedThreadId, setSelectedThreadId] = useState<string>('thread-0842');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All Categories');
  const [pendingQuoteForPayment, setPendingQuoteForPayment] = useState<string | null>('QT-2026-0194');
  const [toast, setToast] = useState<ToastState | null>(null);

  const [currentUserProfile, setCurrentUserProfile] = useState<UserProfile | null>(null);
  const [liveCustomers, setLiveCustomers] = useState<CustomerSummary[] | null>(null);
  const [liveTeamMembers, setLiveTeamMembers] = useState<TeamMember[] | null>(null);
  const [liveStaffInvites, setLiveStaffInvites] = useState<StaffInvite[]>([]);
  const [localTeamSpecialties, setLocalTeamSpecialties] = useState<Record<string, string[]>>({
    'preview-staff-1': ['Education & Exams', 'Online Registrations'],
  });
  const [workspaceSynced, setWorkspaceSynced] = useState<boolean>(false);
  const [ownerCustomerPreview, setOwnerCustomerPreview] = useState<boolean>(false);
  const [supportContactContext, setSupportContactContext] =
    useState<SupportContactContext | null>(null);
  const [requestHandoff, setRequestHandoff] = useState<RequestHandoffContext | null>(null);
  const [backendLoading, setBackendLoading] = useState<boolean>(false);
  const [backendError, setBackendError] = useState<string | null>(null);
  const [tiersSchemaPending, setTiersSchemaPending] = useState<boolean>(false);
  const [dispatchSchemaPending, setDispatchSchemaPending] = useState<boolean>(false);
  const [brandLogoUrl, setBrandLogoUrl] = useState<string | null>(() => {
    try {
      return window.localStorage.getItem('ohis_brand_logo_v1');
    } catch {
      return null;
    }
  });
  const [brandLogoFileName, setBrandLogoFileName] = useState<string | null>(null);
  const [legalDocuments, setLegalDocuments] = useState<LegalDocumentsBundle>(() => {
    try {
      const saved = window.localStorage.getItem('ohis_legal_documents_v2');
      if (saved) return sanitizeLegalDocumentsBundle(JSON.parse(saved));
    } catch {
      // ignore storage errors
    }
    return DEFAULT_LEGAL_DOCUMENTS;
  });
  const [localReviews, setLocalReviews] = useState<CustomerReview[]>(() => {
    try {
      const saved = window.localStorage.getItem('ohis_customer_reviews_v1');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed as CustomerReview[];
      }
    } catch {
      // ignore storage errors
    }
    return [];
  });
  const [livePublicReviews, setLivePublicReviews] = useState<CustomerReview[]>([]);
  const [liveMyReviews, setLiveMyReviews] = useState<CustomerReview[]>([]);
  const [liveAdminReviews, setLiveAdminReviews] = useState<CustomerReview[]>([]);
  const autoRoutedUserRef = useRef<string | null>(null);
  const threadsRef = useRef<MessageThread[]>(state.threads);
  threadsRef.current = state.threads;

  const isLiveBackend = Boolean(clerkConfigured && supabaseConfigured && isSignedIn);
  const isAdminUser =
    currentUserProfile?.role === 'owner' || currentUserProfile?.role === 'staff';
  const isOwnerUser = isLiveBackend
    ? currentUserProfile?.role === 'owner'
    : !currentUserProfile || currentUserProfile.role === 'owner';

  const dismissTiersSchemaNotice = useCallback(() => setTiersSchemaPending(false), []);
  const dismissDispatchSchemaNotice = useCallback(() => setDispatchSchemaPending(false), []);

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

  // Public brand logo sync (works for signed-out visitors and signed-in users immediately)
  useEffect(() => {
    if (!supabaseConfigured) return;
    let active = true;
    fetch('/api/branding')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { logoUrl?: string | null; fileName?: string | null } | null) => {
        if (!active || !data) return;
        setBrandLogoUrl(data.logoUrl ?? null);
        setBrandLogoFileName(data.fileName ?? null);
      })
      .catch(() => {
        // Keep current logo state on transient error
      });
    return () => {
      active = false;
    };
  }, [supabaseConfigured]);

  // Public live Legal Documents fetch (Privacy Policy & Terms of Service)
  useEffect(() => {
    if (!supabaseConfigured) return;
    let active = true;
    fetch('/api/legal-documents')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { custom?: boolean; documents?: unknown } | null) => {
        if (!active || !data) return;
        if (data.documents) {
          setLegalDocuments(sanitizeLegalDocumentsBundle(data.documents));
        } else {
          setLegalDocuments(DEFAULT_LEGAL_DOCUMENTS);
        }
      })
      .catch(() => {
        // Keep default legal documents on transient error
      });
    return () => {
      active = false;
    };
  }, [supabaseConfigured]);

  // Public approved customer testimonials fetch
  const refreshPublicReviews = useCallback(async () => {
    if (!supabaseConfigured) return;
    try {
      const res = await fetch('/api/reviews/public');
      if (!res.ok) return;
      const data = (await res.json()) as { reviews?: CustomerReview[] };
      if (Array.isArray(data.reviews)) {
        setLivePublicReviews(data.reviews);
      }
    } catch {
      // Keep current reviews on transient error
    }
  }, [supabaseConfigured]);

  useEffect(() => {
    void refreshPublicReviews();
  }, [refreshPublicReviews]);

  const refreshWorkspace = useCallback(
    async (silent = false) => {
      if (!clerkConfigured || !authLoaded) return;
      if (!isSignedIn) {
        setCurrentUserProfile(null);
        setLiveCustomers(null);
        setLiveTeamMembers(null);
        setLiveStaffInvites([]);
        setLiveMyReviews([]);
        setLiveAdminReviews([]);
        setDispatchSchemaPending(false);
        setWorkspaceSynced(false);
        setOwnerCustomerPreview(false);
        autoRoutedUserRef.current = null;
        return;
      }

      if (!silent) setBackendLoading(true);
      try {
        if (!supabaseConfigured) {
          // Clerk is live, Supabase not configured yet — still verify profile & role via /api/me
          const meData = (await authFetch('/api/me')) as { profile: UserProfile };
          setCurrentUserProfile(meData.profile);
          setWorkspaceSynced(true);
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
          staffInvites?: StaffInvite[];
          dispatchSchemaPending?: boolean;
        };

        setCurrentUserProfile(data.profile);
        setLiveCustomers(Array.isArray(data.customers) ? data.customers : []);
        setLiveTeamMembers(Array.isArray(data.teamMembers) ? data.teamMembers : []);
        setLiveStaffInvites(Array.isArray(data.staffInvites) ? data.staffInvites : []);
        setDispatchSchemaPending(Boolean(data.dispatchSchemaPending));
        setWorkspaceSynced(true);
        let localDefaultsMap: Record<string, CategoryPricingDefaults> = {};
        try {
          const saved = window.localStorage.getItem('ohis_category_pricing_defaults_v1');
          if (saved) localDefaultsMap = JSON.parse(saved) as Record<string, CategoryPricingDefaults>;
        } catch {
          localDefaultsMap = {};
        }

        const rawCategories =
          Array.isArray(data.categories) && data.categories.length > 0
            ? data.categories
            : CATEGORY_SUMMARIES;
        const mergedCategories = rawCategories.map((cat) => ({
          ...cat,
          pricingDefaults: cat.pricingDefaults ?? localDefaultsMap[cat.id] ?? localDefaultsMap[cat.name],
        }));

        setBackendError(null);
        setState({
          categories: mergedCategories,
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

        // Fetch customer's own reviews and (for admin/staff) the full admin reviews inbox
        void authFetch('/api/reviews/mine')
          .then((res) => {
            const list = (res as { reviews?: CustomerReview[] }).reviews;
            if (Array.isArray(list)) setLiveMyReviews(list);
          })
          .catch(() => {
            // Non-blocking
          });
        if (data.profile.role === 'owner' || data.profile.role === 'staff') {
          void authFetch('/api/admin/reviews')
            .then((res) => {
              const list = (res as { reviews?: CustomerReview[] }).reviews;
              if (Array.isArray(list)) setLiveAdminReviews(list);
            })
            .catch(() => {
              // Non-blocking
            });
        } else {
          setLiveAdminReviews([]);
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Could not sync your workspace.';
        setBackendError(msg);
      } finally {
        if (!silent) setBackendLoading(false);
      }
    },
    [clerkConfigured, supabaseConfigured, authLoaded, isSignedIn, authFetch]
  );

  useEffect(() => {
    void refreshWorkspace();
  }, [refreshWorkspace]);

  // Silent 30s background poll while an admin is inside the Administration Portal so new Contact Support alerts appear live
  useEffect(() => {
    if (!isLiveBackend || !isAdminUser || route !== 'admin-dashboard') return;
    const interval = window.setInterval(() => {
      void refreshWorkspace(true);
    }, 30_000);
    return () => window.clearInterval(interval);
  }, [isLiveBackend, isAdminUser, route, refreshWorkspace]);

  useEffect(() => {
    const onRouteChange = () => {
      setRoute(parseRouteFromHash());
    };
    window.addEventListener('hashchange', onRouteChange);
    window.addEventListener('popstate', onRouteChange);
    return () => {
      window.removeEventListener('hashchange', onRouteChange);
      window.removeEventListener('popstate', onRouteChange);
    };
  }, []);

  // Sync per-route SEO metadata (<title>, description, canonical URL, and robots directive)
  useEffect(() => {
    const meta = ROUTE_SEO_META[route] ?? ROUTE_SEO_META.home;
    let resolvedTitle = meta.title;
    let resolvedDesc = meta.description;

    if (route === 'service-details' && selectedServiceId) {
      const svc = state.services.find((s) => s.id === selectedServiceId);
      if (svc) {
        resolvedTitle = `${svc.name} — OHIS Cyber Space`;
        resolvedDesc = `${svc.shortSubtitle || svc.description} Starting from ₦${svc.basePrice.toLocaleString('en-NG')}. Tracked inside your OHIS Cyber Space portal.`.slice(
          0,
          160
        );
      }
    }

    document.title = resolvedTitle;

    const upsertMeta = (attr: 'name' | 'property', key: string, content: string) => {
      let el = document.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
      if (!el) {
        el = document.createElement('meta');
        el.setAttribute(attr, key);
        document.head.appendChild(el);
      }
      el.content = content;
    };

    upsertMeta('name', 'description', resolvedDesc);
    upsertMeta('name', 'robots', meta.noindex ? 'noindex, nofollow' : 'index, follow');
    upsertMeta('property', 'og:title', resolvedTitle);
    upsertMeta('property', 'og:description', resolvedDesc);
    upsertMeta('name', 'twitter:title', resolvedTitle);
    upsertMeta('name', 'twitter:description', resolvedDesc);

    const canonicalUrl = `${PUBLIC_SITE_ORIGIN}${meta.canonicalPath}`;
    upsertMeta('property', 'og:url', canonicalUrl);
    let canonicalLink = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
    if (!canonicalLink) {
      canonicalLink = document.createElement('link');
      canonicalLink.rel = 'canonical';
      document.head.appendChild(canonicalLink);
    }
    canonicalLink.href = canonicalUrl;
  }, [route, selectedServiceId, state.services]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const navigate: AppContextValue['navigate'] = useCallback((nextRoute, opts) => {
    if (opts?.serviceId) setSelectedServiceId(opts.serviceId);
    if (nextRoute === 'request') {
      setRequestPreselectedService(Boolean(opts?.serviceId));
    }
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

  // Automatically load the Owner Administration Portal for mularn622@gmail.com & ohisemmy14@gmail.com (and staff)
  // when they sign in or open the portal, unless they explicitly switched to "My Customer View"
  useEffect(() => {
    if (!clerkConfigured || !isSignedIn || !currentUserProfile) return;
    const isOwnerOrStaff =
      currentUserProfile.role === 'owner' || currentUserProfile.role === 'staff';

    if (isOwnerOrStaff) {
      const firstSignInForSession = autoRoutedUserRef.current !== currentUserProfile.clerkUserId;
      if (firstSignInForSession) {
        autoRoutedUserRef.current = currentUserProfile.clerkUserId;
        if (route === 'customer-dashboard' || route === 'home') {
          setOwnerCustomerPreview(false);
          navigate('admin-dashboard');
          return;
        }
      }
      if (!ownerCustomerPreview && route === 'customer-dashboard') {
        navigate('admin-dashboard');
      }
    } else if (route === 'admin-dashboard') {
      // Non-admin customers attempting to visit admin-dashboard are redirected cleanly to their own Customer Portal
      navigate('customer-dashboard');
    }
  }, [clerkConfigured, isSignedIn, currentUserProfile, route, ownerCustomerPreview, navigate]);

  const openPortal = useCallback(() => {
    if (isAdminUser) {
      setOwnerCustomerPreview(false);
      navigate('admin-dashboard');
    } else {
      navigate('customer-dashboard');
    }
  }, [isAdminUser, navigate]);

  const enterOwnerCustomerView = useCallback(() => {
    setOwnerCustomerPreview(true);
    navigate('customer-dashboard');
  }, [navigate]);

  const exitOwnerCustomerView = useCallback(() => {
    setOwnerCustomerPreview(false);
    navigate('admin-dashboard');
  }, [navigate]);

  const openContactSupport = useCallback(
    (ctx?: SupportContactContext) => {
      if (ctx) {
        setSupportContactContext(ctx);
      }
      navigate('contact-support');
    },
    [navigate]
  );

  const clearSupportContext = useCallback(() => {
    setSupportContactContext(null);
  }, []);

  const openRequestWithHandoff = useCallback(
    (ctx: RequestHandoffContext) => {
      setRequestHandoff(ctx);
      if (ctx.serviceId) {
        setSelectedServiceId(ctx.serviceId);
      }
      navigate('request', ctx.serviceId ? { serviceId: ctx.serviceId } : undefined);
    },
    [navigate]
  );

  const clearRequestHandoff = useCallback(() => {
    setRequestHandoff(null);
  }, []);

  const submitContactSupport: AppContextValue['submitContactSupport'] = useCallback(
    async (payload) => {
      try {
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        if (clerkConfigured && isSignedIn) {
          const token = await getToken();
          if (token) {
            headers.Authorization = `Bearer ${token}`;
          }
        }
        const res = await fetch('/api/contact-support', {
          method: 'POST',
          headers,
          body: JSON.stringify(payload),
        });
        const data = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          id?: string;
          ticketRef?: string;
          error?: string;
          mode?: string;
        };
        if (!res.ok || !data.ok) {
          return {
            ok: false,
            error:
              data.error ||
              'Could not send your support request right now. Please try again, email ohisexceptionals@gmail.com, or call 0911 338 0413.',
          };
        }

        if (!isLiveBackend || data.mode === 'local') {
          const localEsc: EscalationItem = {
            id: data.id || `esc-${Date.now()}`,
            customerName: payload.fullName.trim(),
            contactEmail: payload.email.trim(),
            contactPhone: payload.phone?.trim() || undefined,
            ticketRef: data.ticketRef,
            urgency: payload.urgency,
            topic: payload.topic,
            summary: payload.message.trim(),
            ohisSummary: payload.ohisSummary?.trim() || undefined,
            status: 'Open',
            adminRead: false,
            createdAt: 'Just now',
          };
          setState((prev) => ({
            ...prev,
            escalations: [localEsc, ...prev.escalations],
          }));
        } else {
          await refreshWorkspace(true);
        }

        return { ok: true, ticketRef: data.ticketRef };
      } catch (err) {
        return {
          ok: false,
          error:
            err instanceof Error
              ? err.message
              : 'Network error while sending your support request.',
        };
      }
    },
    [clerkConfigured, isSignedIn, getToken, isLiveBackend, refreshWorkspace]
  );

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
    async ({ serviceId, tierId, speed, complexity = 'Standard', pageCount = 1, addonIds, notes, files, rawFiles }) => {
      if (isLiveBackend) {
        const created = (await authFetch('/api/orders', {
          method: 'POST',
          body: JSON.stringify({ serviceId, tierId, speed, complexity, pageCount, addonIds, notes }),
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
      const selectedTier =
        tierId && service.pricingTiers?.length
          ? service.pricingTiers.find((t) => t.id === tierId) ?? null
          : null;
      const selectedAddons = service.addons.filter((a) => addonIds.includes(a.id));
      const calc = calculateClientQuoteEstimate({
        service,
        selectedTier,
        speed,
        complexity,
        pageCount,
        selectedAddons,
      });

      const suffix = String(846 + state.orders.length);
      const orderId = `OHIS-2026-0${suffix}`;
      const quoteId = `QT-2026-0${195 + state.quotations.length}`;
      const time = nowTimeLabel();
      const isAutoQuote = calc.isInstantQuote;
      const orderServiceTitle = selectedTier
        ? `${service.name} — ${selectedTier.name}`
        : service.name;
      const effectiveTurnaround = selectedTier?.turnaround || service.turnaround;

      const newOrder: OrderItem = {
        id: orderId,
        customerName: currentUserProfile?.fullName || 'Amina Bello',
        serviceId: service.id,
        serviceTitle: orderServiceTitle,
        amount: isAutoQuote ? calc.total : null,
        paidAmount: 0,
        stageIndex: isAutoQuote ? 4 : 2,
        statusLabel: isAutoQuote ? 'Awaiting Payment' : 'Under Review',
        expectedDelivery: isAutoQuote
          ? speed === 'Express'
            ? 'Within 6–12 hours after payment'
            : `${effectiveTurnaround} after payment`
          : 'Pending owner quote',
        notes: selectedTier
          ? `[Selected Package: ${selectedTier.name}]\n${notes.trim() || `Standard request for ${service.name}.`}`
          : notes.trim() || `Standard request for ${service.name}.`,
        speed,
        pageCount,
        complexityTier: complexity,
        actionRequiredBy: isAutoQuote ? 'customer' : 'admin',
        actionRequiredNote: isAutoQuote
          ? `Automatic quotation ${quoteId} (₦${calc.total.toLocaleString('en-NG')}) is ready for payment.`
          : undefined,
        revisionsUsed: 0,
        includedRevisions: calc.includedRevisions,
        revisionPolicy: calc.revisionPolicy,
        quotationModeSnapshot: calc.proposalMode,
        addonsSelected: selectedAddons.map((a) => a.label),
        files,
        createdAt: `Today, ${time}`,
        timeline: [
          {
            stage: 1,
            title: 'Request Received',
            detail: `Submitted with ${files.length} attached file(s) (${complexity} scope${pageCount > 1 ? `, ${pageCount} pages` : ''}).`,
            timestamp: `Today, ${time}`,
          },
          {
            stage: 2,
            title: 'Under Review',
            detail: isAutoQuote
              ? 'Standard scope verified automatically against OHIS Cyber Space pricing rules.'
              : calc.requiresOwnerReview
              ? `Estimated at ₦${calc.total.toLocaleString('en-NG')} — awaiting owner review.`
              : 'Queued for owner-managed custom quotation.',
            timestamp: `Today, ${time}`,
          },
          ...(isAutoQuote
            ? [
                {
                  stage: 3,
                  title: 'Quotation Issued',
                  detail: `₦${calc.total.toLocaleString('en-NG')} automatic quotation (${quoteId}).`,
                  timestamp: `Today, ${time}`,
                },
                {
                  stage: 4,
                  title: 'Awaiting Payment',
                  detail: `Ready for secure checkout (${quoteId}).`,
                  timestamp: `Today, ${time}`,
                },
              ]
            : []),
        ],
      };

      const newQuote: QuotationItem | null = isAutoQuote
        ? {
            id: quoteId,
            orderId,
            customerName: currentUserProfile?.fullName || 'Amina Bello',
            serviceTitle: service.name,
            type: 'Automatic',
            amount: calc.total,
            validDays: 7,
            status: 'Awaiting Approval',
            lineItems: calc.lineItems,
            createdAt: `Today, ${time}`,
          }
        : null;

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
            text: isAutoQuote
              ? `Hello ${currentUserProfile?.fullName || 'Amina'}! We received your request ${orderId} for ${service.name}. Quotation ${quoteId} (₦${calc.total.toLocaleString('en-NG')}) is ready for review in your Quotations tab.`
              : `Hello ${currentUserProfile?.fullName || 'Amina'}! We received your request ${orderId} for ${service.name}. Our OHIS Cyber Space owner is reviewing your brief and will issue your quotation shortly.`,
            timestamp: time,
          },
        ],
      };

      setState((prev) => ({
        ...prev,
        orders: [newOrder, ...prev.orders],
        quotations: newQuote ? [newQuote, ...prev.quotations] : prev.quotations,
        threads: [newThread, ...prev.threads],
      }));
      setSelectedOrderId(orderId);
      setPendingQuoteForPayment(newQuote ? quoteId : null);
      showToast(
        newQuote
          ? `Request ${orderId} submitted. Quotation ${quoteId} is ready.`
          : `Request ${orderId} submitted for OHIS Cyber Space owner review.`,
        'success'
      );
      return { orderId, quoteId: newQuote ? quoteId : null };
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
    async ({ orderId, quoteId, method, amount, paymentType = 'full' }) => {
      if (isLiveBackend) {
        try {
          const init = (await authFetch('/api/payments/paystack/initialize', {
            method: 'POST',
            body: JSON.stringify({ orderId, quoteId, method, paymentType }),
          })) as {
            mode: 'live' | 'simulated';
            reference: string;
            authorizationUrl?: string;
            amount: number;
            paymentType: 'full' | 'deposit' | 'balance';
          };

          if (init.mode === 'live' && init.authorizationUrl) {
            return { redirectUrl: init.authorizationUrl };
          }

          const verified = (await authFetch('/api/payments/paystack/verify', {
            method: 'POST',
            body: JSON.stringify({
              orderId,
              quoteId,
              reference: init.reference,
              method,
              paymentType: init.paymentType,
            }),
          })) as { ok: boolean; receipt: PaymentReceipt };

          await refreshWorkspace();
          setSelectedOrderId(orderId);
          setPendingQuoteForPayment(null);
          showToast(
            `Payment confirmed (${verified.receipt.ref}). Order ${orderId} is now in progress.`,
            'success'
          );
          return { receipt: verified.receipt };
        } catch (err) {
          showToast(
            err instanceof Error ? err.message : 'Could not complete payment right now.',
            'warning'
          );
          return {};
        }
      }

      const targetOrder = state.orders.find((o) => o.id === orderId);
      const isDemo = method === 'Demo Payment (Test Mode)';
      const ref = isDemo
        ? `DEMO-${Math.floor(100000 + Math.random() * 899999)}`
        : `PSK-${Math.floor(995000 + Math.random() * 4900)}`;
      const time = nowTimeLabel();

      const receipt: PaymentReceipt = {
        ref,
        orderId,
        quoteId,
        serviceTitle: targetOrder?.serviceTitle ?? 'Digital Service',
        method,
        provider: 'manual',
        paymentType,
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
          const total = o.amount ?? amount;
          const nextPaid = Math.min(total, o.paidAmount + amount);
          return {
            ...o,
            paidAmount: nextPaid,
            amount: total,
            paystackRef: ref,
            stageIndex: Math.max(o.stageIndex, 6),
            statusLabel: 'Work in Progress',
            actionRequiredBy: 'admin',
            actionRequiredNote: undefined,
            timeline: [
              ...o.timeline,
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
      return { receipt };
    },
    [isLiveBackend, authFetch, refreshWorkspace, state.orders, showToast]
  );

  const verifyPaystackReturn: AppContextValue['verifyPaystackReturn'] = useCallback(
    async (orderId, reference) => {
      if (!isLiveBackend) return null;
      try {
        const res = (await authFetch('/api/payments/paystack/verify', {
          method: 'POST',
          body: JSON.stringify({ orderId, reference, method: 'Paystack Card' }),
        })) as { ok: boolean; receipt: PaymentReceipt };
        await refreshWorkspace();
        setSelectedOrderId(orderId);
        showToast(`Paystack payment verified (${res.receipt.ref}).`, 'success');
        return res.receipt;
      } catch (err) {
        showToast(
          err instanceof Error ? err.message : 'Could not verify Paystack reference.',
          'warning'
        );
        return null;
      }
    },
    [isLiveBackend, authFetch, refreshWorkspace, showToast]
  );

  const declineQuotation: AppContextValue['declineQuotation'] = useCallback(
    async (quoteId, reason) => {
      const trimmedReason = reason?.trim() || '';
      if (isLiveBackend) {
        try {
          await authFetch(`/api/quotations/${encodeURIComponent(quoteId)}/decline`, {
            method: 'POST',
            body: JSON.stringify({ reason: trimmedReason || undefined }),
          });
          await refreshWorkspace();
          showToast(
            `Quotation ${quoteId} declined. OHIS Cyber Space has been notified to review or adjust.`,
            'info'
          );
          return true;
        } catch (err) {
          showToast(
            err instanceof Error ? err.message : 'Could not decline quotation right now.',
            'warning'
          );
          return false;
        }
      }

      const targetQuote = state.quotations.find((q) => q.id === quoteId);
      const time = nowTimeLabel();
      setState((prev) => ({
        ...prev,
        quotations: prev.quotations.map((q) =>
          q.id === quoteId ? { ...q, status: 'Declined' } : q
        ),
        orders: prev.orders.map((o) =>
          targetQuote && o.id === targetQuote.orderId
            ? {
                ...o,
                stageIndex: 2,
                statusLabel: 'Under Review',
                actionRequiredBy: 'admin',
                actionRequiredNote: trimmedReason
                  ? `Customer declined quotation ${quoteId}: ${trimmedReason}`
                  : `Customer declined quotation ${quoteId}.`,
                timeline: [
                  ...o.timeline,
                  {
                    stage: 2,
                    title: 'Quotation Declined by Customer',
                    detail: trimmedReason || `Customer declined quotation ${quoteId}.`,
                    timestamp: `Today, ${time}`,
                  },
                ],
              }
            : o
        ),
      }));
      showToast(
        `Quotation ${quoteId} declined. You can message OHIS Cyber Space to adjust scope.`,
        'info'
      );
      return true;
    },
    [isLiveBackend, authFetch, refreshWorkspace, state.quotations, showToast]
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
          return true;
        } catch (err) {
          showToast(err instanceof Error ? err.message : 'Could not confirm delivery.', 'warning');
          return false;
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
      return true;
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

  const respondOrderInfo: AppContextValue['respondOrderInfo'] = useCallback(
    async (orderId, responseText) => {
      if (isLiveBackend) {
        try {
          await authFetch(`/api/orders/${encodeURIComponent(orderId)}/respond-info`, {
            method: 'POST',
            body: JSON.stringify({ response: responseText }),
          });
          await refreshWorkspace();
          showToast(`Your details were sent for ${orderId}.`, 'success');
          return true;
        } catch (err) {
          showToast(err instanceof Error ? err.message : 'Could not send response.', 'warning');
          return false;
        }
      }

      const time = nowTimeLabel();
      setState((prev) => ({
        ...prev,
        orders: prev.orders.map((o) =>
          o.id === orderId
            ? {
                ...o,
                actionRequiredBy: 'admin',
                actionRequiredNote: undefined,
                timeline: [
                  ...o.timeline,
                  {
                    stage: o.stageIndex,
                    title: 'Additional Information Provided',
                    detail: responseText,
                    timestamp: `Today, ${time}`,
                  },
                ],
              }
            : o
        ),
      }));
      showToast(`Your details were sent for ${orderId}.`, 'success');
      return true;
    },
    [isLiveBackend, authFetch, refreshWorkspace, showToast]
  );

  const syncThreadMessages: AppContextValue['syncThreadMessages'] = useCallback(
    async (threadId) => {
      if (!isLiveBackend || !workspaceSynced || !threadId) return;
      try {
        const activeThread = threadsRef.current.find((t) => t.id === threadId);
        let latestIso: string | undefined;
        if (activeThread) {
          for (let i = activeThread.messages.length - 1; i >= 0; i -= 1) {
            const iso = activeThread.messages[i]?.createdAtIso;
            if (iso) {
              latestIso = iso;
              break;
            }
          }
        }
        const query = latestIso ? `?after=${encodeURIComponent(latestIso)}` : '';
        const data = (await authFetch(
          `/api/threads/${encodeURIComponent(threadId)}/messages${query}`
        )) as {
          messages?: ChatMessage[];
          lastUpdated?: string;
          assignedTo?: string;
          assignedToUserId?: string | null;
        };

        const incoming = Array.isArray(data.messages) ? data.messages : [];
        if (incoming.length === 0 && !data.assignedTo) return;

        setState((prev) => ({
          ...prev,
          threads: prev.threads.map((t) => {
            if (t.id !== threadId) return t;
            const existingIds = new Set(t.messages.map((m) => m.id));
            const uniqueNew = incoming.filter((m) => !existingIds.has(m.id));
            if (
              uniqueNew.length === 0 &&
              (!data.assignedTo || data.assignedTo === t.assignedTo) &&
              data.assignedToUserId === t.assignedToUserId
            ) {
              return t;
            }
            return {
              ...t,
              assignedTo: data.assignedTo || t.assignedTo,
              assignedToUserId:
                data.assignedToUserId !== undefined ? data.assignedToUserId : t.assignedToUserId,
              lastUpdated: data.lastUpdated || t.lastUpdated,
              messages: uniqueNew.length > 0 ? [...t.messages, ...uniqueNew] : t.messages,
            };
          }),
        }));
      } catch {
        // Silent transient poll errors — next cycle or manual refresh recovers cleanly
      }
    },
    [isLiveBackend, workspaceSynced, authFetch]
  );

  const sendMessage: AppContextValue['sendMessage'] = useCallback(
    async (threadId, text, attachmentName, asAdmin = false) => {
      const trimmed = text.trim();
      if (!trimmed) return;
      const time = nowTimeLabel();
      const nowIso = new Date().toISOString();

      if (isLiveBackend) {
        const tempId = `temp-${Date.now()}`;
        const optimisticLabel = asAdmin
          ? `${currentUserProfile?.fullName || 'OHIS Cyber Space'} · ${
              currentUserProfile?.role === 'owner' ? 'Owner' : 'Staff'
            }`
          : currentUserProfile?.fullName || 'You';
        const optimisticMsg: ChatMessage = {
          id: tempId,
          sender: asAdmin ? 'specialist' : 'customer',
          senderLabel: optimisticLabel,
          text: trimmed,
          timestamp: time,
          attachmentName,
        };

        setState((prev) => ({
          ...prev,
          threads: prev.threads.map((t) =>
            t.id === threadId
              ? {
                  ...t,
                  lastUpdated: time,
                  unreadCount: 0,
                  messages: [...t.messages, optimisticMsg],
                }
              : t
          ),
        }));

        try {
          const res = (await authFetch(`/api/threads/${encodeURIComponent(threadId)}/messages`, {
            method: 'POST',
            body: JSON.stringify({ text: trimmed, attachmentName }),
          })) as { message?: ChatMessage; lastUpdated?: string };

          if (res.message) {
            const committed = res.message;
            setState((prev) => ({
              ...prev,
              threads: prev.threads.map((t) => {
                if (t.id !== threadId) return t;
                const withoutTemp = t.messages.filter((m) => m.id !== tempId);
                const alreadyMerged = withoutTemp.some((m) => m.id === committed.id);
                return {
                  ...t,
                  lastUpdated: res.lastUpdated || committed.timestamp || time,
                  messages: alreadyMerged ? withoutTemp : [...withoutTemp, committed],
                };
              }),
            }));
          } else {
            await syncThreadMessages(threadId);
          }
          return;
        } catch (err) {
          setState((prev) => ({
            ...prev,
            threads: prev.threads.map((t) =>
              t.id === threadId
                ? { ...t, messages: t.messages.filter((m) => m.id !== tempId) }
                : t
            ),
          }));
          showToast(err instanceof Error ? err.message : 'Could not send message.', 'warning');
          return;
        }
      }

      const targetThread = state.threads.find((t) => t.id === threadId);
      const userMsg: ChatMessage = asAdmin
        ? {
            id: `m-${Date.now()}`,
            sender: 'specialist' as const,
            senderLabel: `${currentUserProfile?.fullName || 'OHIS Cyber Space Owner'} · Owner`,
            text: trimmed,
            timestamp: time,
            createdAtIso: nowIso,
            attachmentName,
          }
        : {
            id: `m-${Date.now()}`,
            sender: 'customer' as const,
            senderLabel: currentUserProfile?.fullName || 'Amina Bello',
            text: trimmed,
            timestamp: time,
            createdAtIso: nowIso,
            attachmentName,
          };

      const shouldAutoReply = !asAdmin && Boolean(targetThread?.isAiThread);
      const replyMsg: ChatMessage | null = shouldAutoReply
        ? {
            id: `m-${Date.now() + 1}`,
            sender: 'assistant' as const,
            senderLabel: 'OHIS',
            text: makeAssistantReply(trimmed, state.services),
            timestamp: time,
            createdAtIso: nowIso,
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
    [
      isLiveBackend,
      authFetch,
      syncThreadMessages,
      showToast,
      state.services,
      state.threads,
      currentUserProfile?.fullName,
      currentUserProfile?.role,
    ]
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

  const adminApproveOrder: AppContextValue['adminApproveOrder'] = useCallback(
    async (orderId, note) => {
      if (isLiveBackend) {
        try {
          await authFetch(`/api/admin/orders/${encodeURIComponent(orderId)}/approve`, {
            method: 'POST',
            body: JSON.stringify({ note }),
          });
          await refreshWorkspace();
          showToast(`Approved request ${orderId}.`, 'success');
          return;
        } catch (err) {
          showToast(err instanceof Error ? err.message : 'Could not approve request.', 'warning');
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
                stageIndex: Math.max(2, o.stageIndex),
                statusLabel: o.statusLabel === 'Declined' ? 'Under Review' : o.statusLabel,
                declineReason: undefined,
                timeline: [
                  ...o.timeline,
                  {
                    stage: Math.max(2, o.stageIndex),
                    title: 'Request Approved',
                    detail: note || 'Request approved by OHIS Cyber Space owner.',
                    timestamp: `Today, ${time}`,
                  },
                ],
              }
            : o
        ),
      }));
      showToast(`Approved request ${orderId}.`, 'success');
    },
    [isLiveBackend, authFetch, refreshWorkspace, showToast]
  );

  const adminDeclineOrder: AppContextValue['adminDeclineOrder'] = useCallback(
    async (orderId, reason) => {
      if (isLiveBackend) {
        try {
          await authFetch(`/api/admin/orders/${encodeURIComponent(orderId)}/decline`, {
            method: 'POST',
            body: JSON.stringify({ reason }),
          });
          await refreshWorkspace();
          showToast(`Declined request ${orderId} and notified customer.`, 'info');
          return true;
        } catch (err) {
          showToast(err instanceof Error ? err.message : 'Could not decline request.', 'warning');
          return false;
        }
      }
      const time = nowTimeLabel();
      setState((prev) => ({
        ...prev,
        orders: prev.orders.map((o) =>
          o.id === orderId
            ? {
                ...o,
                statusLabel: 'Declined',
                expectedDelivery: 'Declined',
                declineReason: reason,
                actionRequiredBy: 'none',
                actionRequiredNote: undefined,
                timeline: [
                  ...o.timeline,
                  {
                    stage: o.stageIndex,
                    title: 'Request Declined',
                    detail: reason,
                    timestamp: `Today, ${time}`,
                  },
                ],
              }
            : o
        ),
      }));
      showToast(`Declined request ${orderId}.`, 'info');
      return true;
    },
    [isLiveBackend, authFetch, refreshWorkspace, showToast]
  );

  const adminRequestMoreInfo: AppContextValue['adminRequestMoreInfo'] = useCallback(
    async (orderId, note) => {
      if (isLiveBackend) {
        try {
          await authFetch(`/api/admin/orders/${encodeURIComponent(orderId)}/request-info`, {
            method: 'POST',
            body: JSON.stringify({ note }),
          });
          await refreshWorkspace();
          showToast(`Requested additional details from customer for ${orderId}.`, 'success');
          return true;
        } catch (err) {
          showToast(err instanceof Error ? err.message : 'Could not send info request.', 'warning');
          return false;
        }
      }
      const time = nowTimeLabel();
      setState((prev) => ({
        ...prev,
        orders: prev.orders.map((o) =>
          o.id === orderId
            ? {
                ...o,
                actionRequiredBy: 'customer',
                actionRequiredNote: note,
                timeline: [
                  ...o.timeline,
                  {
                    stage: o.stageIndex,
                    title: 'Additional Information Requested',
                    detail: note,
                    timestamp: `Today, ${time}`,
                  },
                ],
              }
            : o
        ),
      }));
      showToast(`Requested additional details for ${orderId}.`, 'success');
      return true;
    },
    [isLiveBackend, authFetch, refreshWorkspace, showToast]
  );

  const adminAdvanceStage: AppContextValue['adminAdvanceStage'] = useCallback(
    async (orderId, deliverableName, rawFile) => {
      if (isLiveBackend) {
        try {
          let finalName = deliverableName?.trim() || undefined;
          if (rawFile) {
            const uploaded = await uploadSingleRealFile(orderId, rawFile, 'deliverable');
            finalName = uploaded.name;
          } else if (finalName) {
            const existingOrder = state.orders.find((o) => o.id === orderId);
            const hasExistingDeliverable = Boolean(
              existingOrder?.files.some((f) => f.kind === 'deliverable')
            );
            if (!hasExistingDeliverable) {
              showToast(
                'Please choose a real file from your device before publishing to the customer.',
                'warning'
              );
              return false;
            }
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
          return true;
        } catch (err) {
          showToast(
            err instanceof Error ? err.message : 'Could not upload deliverable or update order.',
            'warning'
          );
          return false;
        }
      }

      if (deliverableName && !rawFile) {
        const existingOrder = state.orders.find((o) => o.id === orderId);
        const hasExistingDeliverable = Boolean(
          existingOrder?.files.some((f) => f.kind === 'deliverable')
        );
        if (!hasExistingDeliverable) {
          showToast(
            'Please choose a real file from your device before publishing to the customer.',
            'warning'
          );
          return false;
        }
      }

      const time = nowTimeLabel();
      const sizeText = rawFile
        ? rawFile.size < 1024 * 1024
          ? `${Math.max(1, Math.round(rawFile.size / 1024))} KB`
          : `${(rawFile.size / (1024 * 1024)).toFixed(1)} MB`
        : '1.1 MB';
      setState((prev) => ({
        ...prev,
        orders: prev.orders.map((o) => {
          if (o.id !== orderId) return o;
          const nextStage = deliverableName ? 7 : Math.min(o.stageIndex + 1, 10);
          const stageTitle = ORDER_STAGES[nextStage - 1];
          const newFiles =
            deliverableName && rawFile
              ? [
                  ...o.files,
                  {
                    id: `deliv-${Date.now()}`,
                    name: deliverableName,
                    sizeLabel: sizeText,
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
      return true;
    },
    [isLiveBackend, uploadSingleRealFile, authFetch, refreshWorkspace, showToast, state.orders]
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

  const persistLocalCategoryDefaults = useCallback(
    (categoryKey: string, categoryName: string, defaults?: CategoryPricingDefaults) => {
      if (!defaults) return;
      try {
        const raw = window.localStorage.getItem('ohis_category_pricing_defaults_v1');
        const map = raw ? (JSON.parse(raw) as Record<string, CategoryPricingDefaults>) : {};
        map[categoryKey] = defaults;
        if (categoryName) map[categoryName] = defaults;
        window.localStorage.setItem('ohis_category_pricing_defaults_v1', JSON.stringify(map));
      } catch {
        // Ignore storage quota issues
      }
    },
    []
  );

  const adminCreateCategory: AppContextValue['adminCreateCategory'] = useCallback(
    async (category) => {
      if (isLiveBackend) {
        try {
          const res = (await authFetch('/api/admin/categories', {
            method: 'POST',
            body: JSON.stringify(category),
          })) as { id?: string };
          if (category.pricingDefaults) {
            persistLocalCategoryDefaults(res.id || category.name, category.name, category.pricingDefaults);
          }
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
      if (category.pricingDefaults) {
        persistLocalCategoryDefaults(newCat.id, newCat.name, category.pricingDefaults);
      }
      setState((prev) => ({
        ...prev,
        categories: [...prev.categories, newCat],
      }));
      showToast(`Created category "${category.name}".`, 'success');
      return true;
    },
    [
      isLiveBackend,
      authFetch,
      refreshWorkspace,
      showToast,
      state.categories,
      persistLocalCategoryDefaults,
    ]
  );

  const adminUpdateCategory: AppContextValue['adminUpdateCategory'] = useCallback(
    async (categoryId, updates) => {
      if (isLiveBackend) {
        try {
          const res = (await authFetch(`/api/admin/categories/${encodeURIComponent(categoryId)}`, {
            method: 'PATCH',
            body: JSON.stringify(updates),
          })) as { appliedServicesCount?: number; name?: string };
          if (updates.pricingDefaults) {
            persistLocalCategoryDefaults(
              categoryId,
              res.name || updates.name || '',
              updates.pricingDefaults
            );
          }
          await refreshWorkspace();
          const appliedCount = Number(res.appliedServicesCount ?? 0);
          showToast(
            updates.applyDefaultsToExistingServices && appliedCount > 0
              ? `Category updated and pricing rules applied to ${appliedCount} service${
                  appliedCount === 1 ? '' : 's'
                }.`
              : 'Category and pricing defaults saved.',
            'success'
          );
          return true;
        } catch (err) {
          showToast(err instanceof Error ? err.message : 'Could not update category.', 'warning');
          return false;
        }
      }

      const {
        applyDefaultsToExistingServices,
        applyBasePriceToExisting,
        ...categoryFields
      } = updates;
      if (categoryFields.pricingDefaults) {
        persistLocalCategoryDefaults(
          categoryId,
          categoryFields.name || '',
          categoryFields.pricingDefaults
        );
      }

      setState((prev) => {
        const target = prev.categories.find((c) => c.id === categoryId);
        const oldName = target?.name;
        const newName = categoryFields.name?.trim() || oldName || '';
        const defs = categoryFields.pricingDefaults;
        return {
          ...prev,
          categories: prev.categories.map((c) =>
            c.id === categoryId ? { ...c, ...categoryFields, name: newName || c.name } : c
          ),
          services: prev.services.map((s) => {
            const belongsToCat = oldName ? s.category === oldName : false;
            if (!belongsToCat) return s;
            const renamed = newName && oldName && oldName !== newName ? { ...s, category: newName } : s;
            if (!applyDefaultsToExistingServices || !defs) return renamed;
            return {
              ...renamed,
              quoteMode: defs.quoteMode,
              expressFee: defs.expressFee,
              perPagePrice: defs.perPagePrice,
              complexSurcharge: defs.complexSurcharge,
              approvalRequired: defs.approvalRequired,
              allowDeposit: defs.allowDeposit,
              depositPercent: defs.depositPercent,
              includedRevisions: defs.includedRevisions,
              turnaround: defs.turnaround,
              basePrice: applyBasePriceToExisting ? defs.basePrice : renamed.basePrice,
            };
          }),
        };
      });
      showToast(
        applyDefaultsToExistingServices
          ? 'Category updated and pricing rules applied to all services in this category.'
          : 'Category and pricing defaults saved.',
        'success'
      );
      return true;
    },
    [isLiveBackend, authFetch, refreshWorkspace, showToast, persistLocalCategoryDefaults]
  );

  const adminDeleteCategory: AppContextValue['adminDeleteCategory'] = useCallback(
    async (categoryId, options) => {
      if (isLiveBackend) {
        try {
          const res = (await authFetch(`/api/admin/categories/${encodeURIComponent(categoryId)}`, {
            method: 'DELETE',
            body: JSON.stringify(options ?? {}),
          })) as { ok?: boolean; archived?: boolean; movedCount?: number };
          await refreshWorkspace();
          showToast(
            res.archived
              ? 'Category hidden from the public storefront.'
              : res.movedCount && res.movedCount > 0
              ? `Category removed and ${res.movedCount} service${res.movedCount === 1 ? '' : 's'} moved safely.`
              : 'Category deleted.',
            'info'
          );
          return { ok: true };
        } catch (err) {
          const msg = err instanceof Error ? err.message : 'Could not remove category.';
          showToast(msg, 'warning');
          return { ok: false, error: msg };
        }
      }

      const target = state.categories.find((c) => c.id === categoryId);
      if (!target) return { ok: false, error: 'Category not found.' };

      if (options?.archiveOnly) {
        setState((prev) => ({
          ...prev,
          categories: prev.categories.map((c) =>
            c.id === categoryId ? { ...c, isActive: false } : c
          ),
        }));
        showToast('Category hidden from the public storefront.', 'info');
        return { ok: true };
      }

      const attachedCount = state.services.filter((s) => s.category === target.name).length;
      if (attachedCount > 0 && !options?.reassignToCategory) {
        const msg = `Move ${attachedCount} attached service(s) to another category first, or hide this category.`;
        showToast(msg, 'warning');
        return { ok: false, error: msg };
      }

      setState((prev) => ({
        ...prev,
        categories: prev.categories.filter((c) => c.id !== categoryId),
        services:
          attachedCount > 0 && options?.reassignToCategory
            ? prev.services.map((s) =>
                s.category === target.name ? { ...s, category: options.reassignToCategory! } : s
              )
            : prev.services,
      }));
      showToast(
        attachedCount > 0
          ? `Category removed and ${attachedCount} service(s) moved to ${options?.reassignToCategory}.`
          : 'Category deleted.',
        'info'
      );
      return { ok: true };
    },
    [isLiveBackend, authFetch, refreshWorkspace, showToast, state.categories, state.services]
  );

  const adminReorderCategories: AppContextValue['adminReorderCategories'] = useCallback(
    async (orderedIds) => {
      // Optimistically update local order immediately for crisp UX
      setState((prev) => {
        const orderMap = new Map(orderedIds.map((id, idx) => [id, idx]));
        const nextCats = [...prev.categories]
          .map((c) => ({ ...c, sortOrder: orderMap.get(c.id) ?? c.sortOrder ?? 999 }))
          .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
        return { ...prev, categories: nextCats };
      });

      if (isLiveBackend) {
        try {
          await authFetch('/api/admin/categories/reorder', {
            method: 'PUT',
            body: JSON.stringify({ orderedIds }),
          });
          return true;
        } catch (err) {
          await refreshWorkspace(true);
          showToast(err instanceof Error ? err.message : 'Could not save category order.', 'warning');
          return false;
        }
      }
      return true;
    },
    [isLiveBackend, authFetch, refreshWorkspace, showToast]
  );

  const adminAddService: AppContextValue['adminAddService'] = useCallback(
    async (service) => {
      if (isLiveBackend) {
        try {
          const res = (await authFetch('/api/admin/services', {
            method: 'POST',
            body: JSON.stringify(service),
          })) as { ok?: boolean; tiersSchemaPending?: boolean };
          if (res.tiersSchemaPending) setTiersSchemaPending(true);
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
          const res = (await authFetch(`/api/admin/services/${encodeURIComponent(serviceId)}`, {
            method: 'PATCH',
            body: JSON.stringify(updates),
          })) as { ok?: boolean; tiersSchemaPending?: boolean };
          if (res.tiersSchemaPending) setTiersSchemaPending(true);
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

  const adminBulkImportCatalogue: AppContextValue['adminBulkImportCatalogue'] = useCallback(
    async (rows, duplicateStrategy) => {
      if (isLiveBackend) {
        try {
          const result = (await authFetch('/api/admin/catalogue/bulk-import', {
            method: 'POST',
            body: JSON.stringify({ rows, duplicateStrategy }),
          })) as BulkImportSummary;
          if (result.tiersSchemaPending) setTiersSchemaPending(true);
          await refreshWorkspace();
          showToast(
            `Imported ${result.servicesCreated} new & ${result.servicesUpdated} updated service(s) across ${result.categoriesCreated} new category(ies).`,
            'success'
          );
          return result;
        } catch (err) {
          const error = err instanceof Error ? err.message : 'Bulk import failed.';
          showToast(error, 'warning');
          return {
            ok: false,
            categoriesCreated: 0,
            servicesCreated: 0,
            servicesUpdated: 0,
            servicesSkipped: 0,
            error,
          };
        }
      }

      // Local preview fallback
      let categoriesCreated = 0;
      let servicesCreated = 0;
      let servicesUpdated = 0;
      let servicesSkipped = 0;

      setState((prev) => {
        const nextCats = [...prev.categories];
        const nextServices = [...prev.services];

        for (const row of rows) {
          const catName = row.category.trim();
          const srvName = row.name.trim();
          if (catName.length < 2 || srvName.length < 2 || row.basePrice < 100) continue;

          let canonicalCat = nextCats.find((c) => c.name.toLowerCase() === catName.toLowerCase());
          if (!canonicalCat) {
            canonicalCat = {
              id: `cat-${Date.now()}-${categoriesCreated}`,
              name: catName,
              displayTitle: catName,
              description: `Digital services under ${catName}.`,
              image: '',
              imageAlt: `${catName} at OHIS Cyber Space`,
              iconKey: 'description',
              sortOrder: nextCats.length,
              isActive: true,
            };
            nextCats.push(canonicalCat);
            categoriesCreated += 1;
          }

          const existingIdx = nextServices.findIndex(
            (s) =>
              s.category.toLowerCase() === canonicalCat!.name.toLowerCase() &&
              s.name.toLowerCase() === srvName.toLowerCase()
          );

          if (existingIdx >= 0) {
            if (duplicateStrategy === 'skip') {
              servicesSkipped += 1;
              continue;
            }
            const existing = nextServices[existingIdx];
            nextServices[existingIdx] = {
              ...existing,
              quoteMode: row.quoteMode,
              basePrice: Math.round(row.basePrice),
              perPagePrice: row.perPagePrice ?? existing.perPagePrice ?? 0,
              expressFee: row.expressFee ?? existing.expressFee ?? 0,
              turnaround: row.turnaround || existing.turnaround,
              shortSubtitle: row.shortSubtitle || existing.shortSubtitle,
              description: row.description || existing.description,
              pricingTiers: row.pricingTiers?.length ? row.pricingTiers : existing.pricingTiers,
              addons: row.addons?.length
                ? row.addons.map((a, i) => ({ id: `addon-imp-${Date.now()}-${i}`, ...a }))
                : existing.addons,
              isActive: true,
            };
            servicesUpdated += 1;
          } else {
            const newId = `srv-imp-${Date.now()}-${servicesCreated}`;
            nextServices.unshift({
              id: newId,
              slug: `${srvName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${servicesCreated}`,
              name: srvName,
              shortSubtitle: row.shortSubtitle || `${canonicalCat.name} service`,
              category: canonicalCat.name,
              quoteMode: row.quoteMode,
              turnaround: row.turnaround || '24h Turnaround',
              turnaroundHours: 24,
              basePrice: Math.round(row.basePrice),
              expressFee: row.expressFee ?? 0,
              expressLabel: 'Express Priority Delivery',
              perPagePrice: row.perPagePrice ?? 0,
              complexSurcharge: 2000,
              approvalRequired: row.quoteMode !== 'Automatic',
              allowDeposit: row.basePrice >= 10000,
              depositPercent: 50,
              includedRevisions: 2,
              revisionPolicy:
                'Includes up to 2 rounds of reasonable adjustments aligned to your original brief.',
              pricingTiers: row.pricingTiers ?? [],
              description:
                row.description ||
                `Fast, professionally handled ${srvName.toLowerCase()} delivered directly in your OHIS Cyber Space portal.`,
              included: [
                {
                  title: 'Verified Quality Check',
                  detail: 'Reviewed by our OHIS Cyber Space specialist before delivery.',
                },
                {
                  title: 'Private Portal Delivery',
                  detail: 'Download completed files securely from your order page.',
                },
              ],
              requiredDocs: ['Brief description and any supporting reference files'],
              addons: (row.addons ?? []).map((a, i) => ({
                id: `addon-imp-${Date.now()}-${i}`,
                label: a.label,
                price: a.price,
              })),
              popularity: 80,
              featured: false,
              iconKey: 'description',
              isActive: true,
            });
            servicesCreated += 1;
          }
        }

        return { ...prev, categories: nextCats, services: nextServices };
      });

      showToast(
        `Imported ${servicesCreated} new & ${servicesUpdated} updated service(s).`,
        'success'
      );
      return {
        ok: true,
        categoriesCreated,
        servicesCreated,
        servicesUpdated,
        servicesSkipped,
      };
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

  const adminAssignOrder: AppContextValue['adminAssignOrder'] = useCallback(
    async (orderId, assigneeUserId) => {
      if (isLiveBackend) {
        try {
          const res = (await authFetch(`/api/admin/orders/${encodeURIComponent(orderId)}/assign`, {
            method: 'PATCH',
            body: JSON.stringify({ assigneeUserId }),
          })) as { assignedToName?: string | null };
          await refreshWorkspace(true);
          showToast(
            res.assignedToName
              ? `Assigned ${orderId} to ${res.assignedToName}.`
              : `${orderId} returned to the Unassigned Queue.`,
            'success'
          );
          return true;
        } catch (err) {
          showToast(err instanceof Error ? err.message : 'Could not assign order.', 'warning');
          return false;
        }
      }

      const assignee = assigneeUserId
        ? (liveTeamMembers ?? []).find((m) => m.clerkUserId === assigneeUserId) ||
          (assigneeUserId === 'preview-owner-1'
            ? { fullName: currentUserProfile?.fullName || 'OHIS Cyber Space Owner', role: 'owner' }
            : assigneeUserId === 'preview-owner-2'
            ? { fullName: 'OHIS Cyber Space Co-Owner', role: 'owner' }
            : assigneeUserId === 'preview-staff-1'
            ? { fullName: 'Chidi Okafor', role: 'staff' }
            : null)
        : null;
      const time = nowTimeLabel();
      const assigneeName = assignee ? assignee.fullName : null;

      setState((prev) => ({
        ...prev,
        orders: prev.orders.map((o) =>
          o.id === orderId
            ? {
                ...o,
                assignedToUserId: assigneeUserId,
                assignedToName: assigneeName,
                assignedAt: assigneeUserId ? new Date().toISOString() : undefined,
                timeline: [
                  ...o.timeline,
                  {
                    stage: o.stageIndex,
                    title: assigneeName ? 'Order Assigned' : 'Order Unassigned',
                    detail: assigneeName
                      ? `Assigned to ${assigneeName} by Owner.`
                      : 'Returned to the Unassigned Queue.',
                    timestamp: `Today, ${time}`,
                  },
                ],
              }
            : o
        ),
        threads: prev.threads.map((t) =>
          t.orderId === orderId
            ? {
                ...t,
                assignedToUserId: assigneeUserId,
                assignedTo: assigneeName || 'Unassigned Queue',
              }
            : t
        ),
      }));
      showToast(
        assigneeName
          ? `Assigned ${orderId} to ${assigneeName}.`
          : `${orderId} returned to the Unassigned Queue.`,
        'success'
      );
      return true;
    },
    [isLiveBackend, authFetch, refreshWorkspace, showToast, liveTeamMembers, currentUserProfile?.fullName]
  );

  const adminClaimOrder: AppContextValue['adminClaimOrder'] = useCallback(
    async (orderId) => {
      if (isLiveBackend) {
        try {
          await authFetch(`/api/admin/orders/${encodeURIComponent(orderId)}/claim`, {
            method: 'POST',
          });
          await refreshWorkspace(true);
          showToast(`You claimed ${orderId}. It is now in your assigned queue.`, 'success');
          return true;
        } catch (err) {
          showToast(err instanceof Error ? err.message : 'Could not claim order.', 'warning');
          await refreshWorkspace(true);
          return false;
        }
      }

      const myId = currentUserProfile?.clerkUserId || 'preview-owner-1';
      const myName = currentUserProfile?.fullName || 'OHIS Cyber Space Owner';
      const time = nowTimeLabel();
      setState((prev) => ({
        ...prev,
        orders: prev.orders.map((o) =>
          o.id === orderId
            ? {
                ...o,
                assignedToUserId: myId,
                assignedToName: myName,
                assignedAt: new Date().toISOString(),
                timeline: [
                  ...o.timeline,
                  {
                    stage: o.stageIndex,
                    title: 'Order Claimed',
                    detail: `${myName} claimed this request from the Unassigned Queue.`,
                    timestamp: `Today, ${time}`,
                  },
                ],
              }
            : o
        ),
        threads: prev.threads.map((t) =>
          t.orderId === orderId ? { ...t, assignedToUserId: myId, assignedTo: myName } : t
        ),
      }));
      showToast(`You claimed ${orderId}.`, 'success');
      return true;
    },
    [isLiveBackend, authFetch, refreshWorkspace, showToast, currentUserProfile]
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

  const adminUpdateMemberSpecialties: AppContextValue['adminUpdateMemberSpecialties'] = useCallback(
    async (clerkUserId, specialties) => {
      if (isLiveBackend) {
        try {
          await authFetch(`/api/admin/team/${encodeURIComponent(clerkUserId)}/specialties`, {
            method: 'PATCH',
            body: JSON.stringify({ specialties }),
          });
          await refreshWorkspace(true);
          showToast('Updated team member specialties.', 'success');
          return true;
        } catch (err) {
          showToast(err instanceof Error ? err.message : 'Could not update specialties.', 'warning');
          return false;
        }
      }
      setLocalTeamSpecialties((prev) => ({ ...prev, [clerkUserId]: specialties }));
      showToast('Updated team member specialties.', 'success');
      return true;
    },
    [isLiveBackend, authFetch, refreshWorkspace, showToast]
  );

  const adminInviteStaff: AppContextValue['adminInviteStaff'] = useCallback(
    async (payload) => {
      const email = payload.email.trim().toLowerCase();
      if (!email || !email.includes('@')) {
        showToast('Please enter a valid email address.', 'warning');
        return { ok: false, error: 'Invalid email address.' };
      }
      if (isLiveBackend) {
        try {
          const res = (await authFetch('/api/admin/team/invite', {
            method: 'POST',
            body: JSON.stringify({
              email,
              fullName: payload.fullName?.trim() || undefined,
              role: payload.role || 'staff',
              specialties: payload.specialties,
            }),
          })) as { ok: boolean; status?: 'upgraded' | 'invited' };
          await refreshWorkspace(true);
          showToast(
            res.status === 'upgraded'
              ? `${email} already has an account — upgraded immediately to ${payload.role || 'staff'}!`
              : `Staff invite saved for ${email}. They will auto-activate on sign-in.`,
            'success'
          );
          return { ok: true, status: res.status };
        } catch (err) {
          const msg = err instanceof Error ? err.message : 'Could not save staff invite.';
          showToast(msg, 'warning');
          return { ok: false, error: msg };
        }
      }

      const newInvite: StaffInvite = {
        id: `inv-${Date.now()}`,
        email,
        fullName: payload.fullName?.trim() || '',
        role: payload.role || 'staff',
        specialties: payload.specialties,
        createdAt: 'Just now',
      };
      setLiveStaffInvites((prev) => [newInvite, ...prev.filter((i) => i.email !== email)]);
      showToast(`Staff invite saved for ${email}.`, 'success');
      return { ok: true, status: 'invited' };
    },
    [isLiveBackend, authFetch, refreshWorkspace, showToast]
  );

  const adminRevokeStaffInvite: AppContextValue['adminRevokeStaffInvite'] = useCallback(
    async (inviteId) => {
      if (isLiveBackend) {
        try {
          await authFetch(`/api/admin/team/invites/${encodeURIComponent(inviteId)}`, {
            method: 'DELETE',
          });
          await refreshWorkspace(true);
          showToast('Pending staff invite revoked.', 'info');
          return true;
        } catch (err) {
          showToast(err instanceof Error ? err.message : 'Could not revoke invite.', 'warning');
          return false;
        }
      }
      setLiveStaffInvites((prev) => prev.filter((i) => i.id !== inviteId));
      showToast('Pending staff invite revoked.', 'info');
      return true;
    },
    [isLiveBackend, authFetch, refreshWorkspace, showToast]
  );

  const adminMarkEscalationRead = useCallback(
    async (escId: string) => {
      setState((prev) => ({
        ...prev,
        escalations: prev.escalations.map((e) =>
          e.id === escId ? { ...e, adminRead: true } : e
        ),
      }));
      if (isLiveBackend) {
        try {
          await authFetch(`/api/admin/escalations/${encodeURIComponent(escId)}/read`, {
            method: 'PATCH',
          });
        } catch {
          // Keep optimistic read state
        }
      }
    },
    [isLiveBackend, authFetch]
  );

  const adminMarkAllNotificationsRead = useCallback(async () => {
    setState((prev) => ({
      ...prev,
      escalations: prev.escalations.map((e) => ({ ...e, adminRead: true })),
    }));
    if (isLiveBackend) {
      try {
        await authFetch('/api/admin/notifications/read-all', {
          method: 'PATCH',
        });
      } catch {
        // Keep optimistic read state
      }
    }
  }, [isLiveBackend, authFetch]);

  const adminUploadBrandLogo: AppContextValue['adminUploadBrandLogo'] = useCallback(
    async (file) => {
      const allowedTypes = new Set(['image/png', 'image/jpeg', 'image/webp']);
      if (!allowedTypes.has(file.type)) {
        const error = 'Please upload a PNG, JPG, or WebP logo image.';
        showToast(error, 'warning');
        return { ok: false, error };
      }
      if (file.size > 2 * 1024 * 1024) {
        const error = 'Logo image must be 2 MB or smaller.';
        showToast(error, 'warning');
        return { ok: false, error };
      }

      if (isLiveBackend) {
        try {
          const token = await getToken();
          if (!token) {
            throw new Error('Your sign-in session is not ready yet. Please try again.');
          }
          const res = await fetch('/api/admin/branding/logo', {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${token}`,
              'Content-Type': file.type,
              'X-File-Name': file.name,
            },
            body: file,
          });
          const data = (await res.json().catch(() => ({}))) as {
            logoUrl?: string;
            fileName?: string;
            error?: string;
          };
          if (!res.ok || !data.logoUrl) {
            throw new Error(data.error || 'Could not upload logo image.');
          }
          setBrandLogoUrl(data.logoUrl);
          setBrandLogoFileName(data.fileName ?? file.name);
          showToast('Brand logo updated across the entire website.', 'success');
          return { ok: true };
        } catch (err) {
          const msg = err instanceof Error ? err.message : 'Could not upload logo.';
          showToast(msg, 'warning');
          return { ok: false, error: msg };
        }
      }

      // Local preview mode fallback
      try {
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ''));
          reader.onerror = () => reject(new Error('Could not read file.'));
          reader.readAsDataURL(file);
        });
        window.localStorage.setItem('ohis_brand_logo_v1', dataUrl);
        setBrandLogoUrl(dataUrl);
        setBrandLogoFileName(file.name);
        showToast('Brand logo updated across the website.', 'success');
        return { ok: true };
      } catch {
        const error = 'Could not save logo image locally.';
        showToast(error, 'warning');
        return { ok: false, error };
      }
    },
    [isLiveBackend, getToken, showToast]
  );

  const adminRemoveBrandLogo: AppContextValue['adminRemoveBrandLogo'] = useCallback(async () => {
    if (isLiveBackend) {
      try {
        await authFetch('/api/admin/branding/logo', { method: 'DELETE' });
        setBrandLogoUrl(null);
        setBrandLogoFileName(null);
        showToast('Reverted to the default OHIS Cyber Space brand mark.', 'info');
        return true;
      } catch (err) {
        showToast(
          err instanceof Error ? err.message : 'Could not reset brand logo.',
          'warning'
        );
        return false;
      }
    }
    try {
      window.localStorage.removeItem('ohis_brand_logo_v1');
    } catch {
      // ignore
    }
    setBrandLogoUrl(null);
    setBrandLogoFileName(null);
    showToast('Reverted to the default OHIS Cyber Space brand mark.', 'info');
    return true;
  }, [isLiveBackend, authFetch, showToast]);

  const adminUploadCatalogueImage: AppContextValue['adminUploadCatalogueImage'] = useCallback(
    async (file) => {
      const allowed = ['image/png', 'image/jpeg', 'image/webp'];
      if (!allowed.includes(file.type)) {
        const error = 'Please choose a PNG, JPG, or WebP image.';
        showToast(error, 'warning');
        return { ok: false, error };
      }
      if (file.size > 3 * 1024 * 1024) {
        const error = 'Image must be 3 MB or smaller.';
        showToast(error, 'warning');
        return { ok: false, error };
      }

      if (isLiveBackend) {
        try {
          const token = await getToken();
          const headers: Record<string, string> = {
            'Content-Type': file.type,
            'X-File-Name': file.name.replace(/[^\x20-\x7E]/g, '_'),
          };
          if (token) headers.Authorization = `Bearer ${token}`;
          const res = await fetch('/api/admin/catalogue/media', {
            method: 'POST',
            headers,
            body: file,
          });
          const data = (await res.json().catch(() => ({}))) as {
            ok?: boolean;
            imageUrl?: string;
            error?: string;
          };
          if (!res.ok || !data.imageUrl) {
            const error = data.error || 'Could not upload image.';
            showToast(error, 'warning');
            return { ok: false, error };
          }
          showToast('Image uploaded and ready to save.', 'success');
          return { ok: true, imageUrl: data.imageUrl };
        } catch {
          const error = 'Could not upload image right now.';
          showToast(error, 'warning');
          return { ok: false, error };
        }
      }

      try {
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ''));
          reader.onerror = () => reject(new Error('Failed to read file'));
          reader.readAsDataURL(file);
        });
        showToast('Image attached and ready to save.', 'success');
        return { ok: true, imageUrl: dataUrl };
      } catch {
        const error = 'Could not read image file.';
        showToast(error, 'warning');
        return { ok: false, error };
      }
    },
    [isLiveBackend, getToken, showToast]
  );

  const adminSaveLegalDocuments: AppContextValue['adminSaveLegalDocuments'] = useCallback(
    async (docs) => {
      const sanitized = sanitizeLegalDocumentsBundle({
        ...docs,
        updatedAt: new Date().toISOString(),
      });
      if (isLiveBackend) {
        try {
          const data = (await authFetch('/api/admin/legal-documents', {
            method: 'PUT',
            body: JSON.stringify(sanitized),
          })) as { ok?: boolean; documents?: unknown };
          setLegalDocuments(sanitizeLegalDocumentsBundle(data.documents || sanitized));
          showToast('Privacy Policy & Terms of Service published live.', 'success');
          return { ok: true };
        } catch (err) {
          const msg =
            err instanceof Error ? err.message : 'Could not save legal documents.';
          showToast(msg, 'warning');
          return { ok: false, error: msg };
        }
      }

      try {
        window.localStorage.setItem('ohis_legal_documents_v2', JSON.stringify(sanitized));
      } catch {
        // ignore quota error
      }
      setLegalDocuments(sanitized);
      showToast('Privacy Policy & Terms of Service saved.', 'success');
      return { ok: true };
    },
    [isLiveBackend, authFetch, showToast]
  );

  const adminResetLegalDocuments: AppContextValue['adminResetLegalDocuments'] =
    useCallback(async () => {
      if (isLiveBackend) {
        try {
          await authFetch('/api/admin/legal-documents', { method: 'DELETE' });
          setLegalDocuments(DEFAULT_LEGAL_DOCUMENTS);
          showToast('Legal pages restored to the default OHIS Cyber Space templates.', 'info');
          return true;
        } catch (err) {
          showToast(
            err instanceof Error ? err.message : 'Could not reset legal documents.',
            'warning'
          );
          return false;
        }
      }
      try {
        window.localStorage.removeItem('ohis_legal_documents_v2');
      } catch {
        // ignore
      }
      setLegalDocuments(DEFAULT_LEGAL_DOCUMENTS);
      showToast('Legal pages restored to the default OHIS Cyber Space templates.', 'info');
      return true;
    }, [isLiveBackend, authFetch, showToast]);

  const persistLocalReviews = useCallback((next: CustomerReview[]) => {
    setLocalReviews(next);
    try {
      window.localStorage.setItem('ohis_customer_reviews_v1', JSON.stringify(next));
    } catch {
      // ignore quota error
    }
  }, []);

  const uploadReviewPhoto: AppContextValue['uploadReviewPhoto'] = useCallback(
    async (file) => {
      if (!file) return { ok: false, error: 'Please select an image file.' };
      if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
        return { ok: false, error: 'Please upload a PNG, JPG, or WebP picture.' };
      }
      if (file.size > 2 * 1024 * 1024) {
        return { ok: false, error: 'Picture must be 2 MB or smaller.' };
      }

      if (isLiveBackend) {
        try {
          const token = await getToken();
          const headers: Record<string, string> = {
            'Content-Type': file.type,
          };
          if (token) headers.Authorization = `Bearer ${token}`;
          const res = await fetch('/api/reviews/photo', {
            method: 'POST',
            headers,
            body: file,
          });
          const data = (await res.json().catch(() => ({}))) as {
            ok?: boolean;
            photoUrl?: string;
            error?: string;
          };
          if (!res.ok || !data.photoUrl) {
            return { ok: false, error: data.error || 'Could not upload your picture.' };
          }
          return { ok: true, photoUrl: data.photoUrl };
        } catch {
          return { ok: false, error: 'Could not upload your picture right now.' };
        }
      }

      try {
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ''));
          reader.onerror = () => reject(new Error('Failed to read file'));
          reader.readAsDataURL(file);
        });
        return { ok: true, photoUrl: dataUrl };
      } catch {
        return { ok: false, error: 'Could not read image file.' };
      }
    },
    [isLiveBackend, getToken]
  );

  const submitOrderReview: AppContextValue['submitOrderReview'] = useCallback(
    async (payload) => {
      if (isLiveBackend) {
        try {
          const data = (await authFetch(
            `/api/orders/${encodeURIComponent(payload.orderId)}/review`,
            {
              method: 'POST',
              body: JSON.stringify(payload),
            }
          )) as { ok?: boolean; review?: CustomerReview };
          if (data.review) {
            const saved = data.review;
            setLiveMyReviews((prev) => [
              saved,
              ...prev.filter((r) => r.orderId !== saved.orderId),
            ]);
            if (isAdminUser) {
              setLiveAdminReviews((prev) => [
                saved,
                ...prev.filter((r) => r.id !== saved.id),
              ]);
            }
          }
          void refreshPublicReviews();
          showToast('Thank you! Your review has been sent to OHIS Cyber Space.', 'success');
          return { ok: true, review: data.review };
        } catch (err) {
          const error = err instanceof Error ? err.message : 'Could not submit your review.';
          showToast(error, 'warning');
          return { ok: false, error };
        }
      }

      const ord = state.orders.find((o) => o.id === payload.orderId);
      const saved: CustomerReview = {
        id: `rev-${Date.now()}`,
        orderId: payload.orderId,
        serviceId: ord?.serviceId,
        serviceTitle: ord?.serviceTitle || 'OHIS Cyber Space Service',
        customerId: currentUserProfile?.clerkUserId || 'preview-customer',
        customerName: currentUserProfile?.fullName || ord?.customerName || 'Amina Bello',
        customerRole: payload.customerRole,
        rating: payload.rating,
        comment: payload.comment,
        photoUrl: payload.photoUrl,
        allowPublicTestimonial: payload.allowPublicTestimonial,
        approvedForPublic: false,
        createdAt: new Date().toISOString(),
      };
      const next = [saved, ...localReviews.filter((r) => r.orderId !== saved.orderId)];
      persistLocalReviews(next);
      showToast('Thank you! Your review has been sent to OHIS Cyber Space.', 'success');
      return { ok: true, review: saved };
    },
    [
      isLiveBackend,
      authFetch,
      isAdminUser,
      refreshPublicReviews,
      showToast,
      state.orders,
      currentUserProfile,
      localReviews,
      persistLocalReviews,
    ]
  );

  const adminToggleReviewApproval: AppContextValue['adminToggleReviewApproval'] = useCallback(
    async (reviewId, approved) => {
      if (isLiveBackend) {
        try {
          const data = (await authFetch(
            `/api/admin/reviews/${encodeURIComponent(reviewId)}`,
            {
              method: 'PATCH',
              body: JSON.stringify({ approvedForPublic: approved }),
            }
          )) as { ok?: boolean; review?: CustomerReview };
          if (data.review) {
            const updated = data.review;
            setLiveAdminReviews((prev) =>
              prev.map((r) => (r.id === reviewId ? updated : r))
            );
          }
          await refreshPublicReviews();
          showToast(
            approved
              ? 'Review published live to the Homepage Testimonials section.'
              : 'Review removed from the Homepage Testimonials section.',
            'success'
          );
          return true;
        } catch (err) {
          showToast(
            err instanceof Error ? err.message : 'Could not update review visibility.',
            'warning'
          );
          return false;
        }
      }

      const target = localReviews.find((r) => r.id === reviewId);
      if (!target) return false;
      if (approved && !target.allowPublicTestimonial) {
        showToast('Only customer-consented reviews can be published publicly.', 'warning');
        return false;
      }
      const next = localReviews.map((r) =>
        r.id === reviewId ? { ...r, approvedForPublic: approved } : r
      );
      persistLocalReviews(next);
      showToast(
        approved
          ? 'Review published to Homepage Testimonials.'
          : 'Review unpublished from Homepage Testimonials.',
        'success'
      );
      return true;
    },
    [isLiveBackend, authFetch, refreshPublicReviews, showToast, localReviews, persistLocalReviews]
  );

  const adminDeleteReview: AppContextValue['adminDeleteReview'] = useCallback(
    async (reviewId) => {
      if (isLiveBackend) {
        try {
          await authFetch(`/api/admin/reviews/${encodeURIComponent(reviewId)}`, {
            method: 'DELETE',
          });
          setLiveAdminReviews((prev) => prev.filter((r) => r.id !== reviewId));
          setLiveMyReviews((prev) => prev.filter((r) => r.id !== reviewId));
          await refreshPublicReviews();
          showToast('Review deleted.', 'info');
          return true;
        } catch (err) {
          showToast(
            err instanceof Error ? err.message : 'Could not delete review.',
            'warning'
          );
          return false;
        }
      }

      persistLocalReviews(localReviews.filter((r) => r.id !== reviewId));
      showToast('Review deleted.', 'info');
      return true;
    },
    [isLiveBackend, authFetch, refreshPublicReviews, showToast, localReviews, persistLocalReviews]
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

  // Never leak offline placeholder records (`Amina Bello`, etc.) into a live signed-in account before sync finishes
  const effectiveOrders = isLiveBackend && !workspaceSynced ? [] : state.orders;
  const effectiveQuotations = isLiveBackend && !workspaceSynced ? [] : state.quotations;
  const effectiveReceipts = isLiveBackend && !workspaceSynced ? [] : state.receipts;
  const effectiveThreads = isLiveBackend && !workspaceSynced ? [] : state.threads;
  const effectiveEscalations = isLiveBackend && !workspaceSynced ? [] : state.escalations;

  const customers = useMemo<CustomerSummary[]>(() => {
    if (liveCustomers) return liveCustomers;
    const map = new Map<string, CustomerSummary>();
    for (const o of effectiveOrders) {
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
  }, [liveCustomers, effectiveOrders]);

  const teamMembers = useMemo<TeamMember[]>(() => {
    if (liveTeamMembers) return liveTeamMembers;
    return [
      {
        clerkUserId: 'preview-owner-1',
        fullName: 'OHIS Cyber Space Owner',
        email: 'ohisemmy14@gmail.com',
        role: 'owner',
        specialties: localTeamSpecialties['preview-owner-1'] ?? ['All Services'],
        isProtectedOwner: true,
        joinedAt: 'Primary Owner',
      },
      {
        clerkUserId: 'preview-owner-2',
        fullName: currentUserProfile?.fullName || 'Co-Admin',
        email: currentUserProfile?.email || 'mularn622@gmail.com',
        role: 'owner',
        specialties: localTeamSpecialties['preview-owner-2'] ?? ['All Services'],
        isProtectedOwner: false,
        joinedAt: 'Admin',
      },
      {
        clerkUserId: 'preview-staff-1',
        fullName: 'Chidi Okafor',
        email: 'chidi.staff@ohiscyberspace.com',
        role: 'staff',
        specialties: localTeamSpecialties['preview-staff-1'] ?? [
          'Education & Exams',
          'Online Registrations',
        ],
        isProtectedOwner: false,
        joinedAt: 'Staff Specialist',
      },
    ];
  }, [liveTeamMembers, currentUserProfile, localTeamSpecialties]);

  const unreadMessagesCount = useMemo(
    () =>
      effectiveThreads
        .filter((t) =>
          isLiveBackend && currentUserProfile
            ? !t.customerId || t.customerId === currentUserProfile.clerkUserId
            : true
        )
        .reduce((sum, t) => sum + t.unreadCount, 0),
    [effectiveThreads, isLiveBackend, currentUserProfile]
  );

  const pendingQuotesCount = useMemo(
    () =>
      effectiveQuotations.filter(
        (q) =>
          q.status === 'Awaiting Approval' &&
          (!isLiveBackend || !currentUserProfile || !q.customerId || q.customerId === currentUserProfile.clerkUserId)
      ).length,
    [effectiveQuotations, isLiveBackend, currentUserProfile]
  );

  const unreadAdminNotificationsCount = useMemo(
    () => effectiveEscalations.filter((e) => e.status === 'Open' && !e.adminRead).length,
    [effectiveEscalations]
  );

  const value: AppContextValue = {
    categories: state.categories,
    services: state.services,
    orders: effectiveOrders,
    quotations: effectiveQuotations,
    receipts: effectiveReceipts,
    threads: effectiveThreads,
    escalations: effectiveEscalations,
    customers,
    teamMembers,
    staffInvites: liveStaffInvites,
    publicReviews: supabaseConfigured
      ? livePublicReviews
      : localReviews.filter((r) => r.allowPublicTestimonial && r.approvedForPublic),
    myReviews: isLiveBackend ? liveMyReviews : localReviews,
    adminReviews: isLiveBackend ? liveAdminReviews : localReviews,
    route,
    selectedServiceId,
    requestPreselectedService,
    selectedOrderId,
    selectedThreadId,
    searchQuery,
    selectedCategory,
    pendingQuoteForPayment,
    toast,
    unreadMessagesCount,
    pendingQuotesCount,
    unreadAdminNotificationsCount,
    isLiveBackend,
    workspaceSynced,
    currentUserProfile,
    isAdminUser,
    isOwnerUser,
    isPrimaryOwnerUser: isLiveBackend
      ? Boolean(
          currentUserProfile?.isPrimaryOwner ||
            currentUserProfile?.email?.trim().toLowerCase() === 'ohisemmy14@gmail.com'
        )
      : true,
    tiersSchemaPending,
    dismissTiersSchemaNotice,
    dispatchSchemaPending,
    dismissDispatchSchemaNotice,
    ownerCustomerPreview,
    supportContactContext,
    requestHandoff,
    backendLoading,
    backendError,
    brandLogoUrl,
    brandLogoFileName,
    legalDocuments,
    refreshWorkspace,
    openPortal,
    enterOwnerCustomerView,
    exitOwnerCustomerView,
    openContactSupport,
    clearSupportContext,
    openRequestWithHandoff,
    clearRequestHandoff,
    submitContactSupport,
    navigate,
    setSearchQuery,
    setSelectedCategory,
    showToast,
    dismissToast,
    submitServiceRequest,
    approveAndPayOrder,
    verifyPaystackReturn,
    declineQuotation,
    uploadOrderFile,
    downloadOrderFile,
    confirmOrderDelivery,
    requestOrderRevision,
    respondOrderInfo,
    sendMessage,
    syncThreadMessages,
    escalateToOwner,
    adminIssueQuote,
    adminApproveOrder,
    adminDeclineOrder,
    adminRequestMoreInfo,
    adminAdvanceStage,
    adminSetOrderStage,
    adminAssignOrder,
    adminClaimOrder,
    adminSendReminder,
    adminCreateCategory,
    adminUpdateCategory,
    adminDeleteCategory,
    adminReorderCategories,
    adminAddService,
    adminUpdateService,
    adminToggleServiceActive,
    adminDeleteService,
    adminUpdateServicePrice,
    adminBulkImportCatalogue,
    adminResolveEscalation,
    adminMarkEscalationRead,
    adminMarkAllNotificationsRead,
    adminUpdateMemberRole,
    adminUpdateMemberSpecialties,
    adminInviteStaff,
    adminRevokeStaffInvite,
    adminUploadBrandLogo,
    adminRemoveBrandLogo,
    adminUploadCatalogueImage,
    adminSaveLegalDocuments,
    adminResetLegalDocuments,
    uploadReviewPhoto,
    submitOrderReview,
    adminToggleReviewApproval,
    adminDeleteReview,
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
