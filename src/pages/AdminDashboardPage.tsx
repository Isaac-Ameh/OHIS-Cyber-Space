import React, { useEffect, useMemo, useRef, useState } from 'react';
import { UserButton } from '@clerk/react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowUpRight,
  BarChart3,
  Bell,
  ClipboardList,
  Download,
  FileText,
  FolderOpen,
  Headset,
  LayoutDashboard,
  Mail,
  Menu,
  MessageSquare,
  Paperclip,
  Phone,
  Plus,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Tag,
  Upload,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { BrandLogoManagerCard } from '../components/admin/BrandLogoManagerCard';
import { BulkImportModal } from '../components/admin/BulkImportModal';
import { CatalogueStudio } from '../components/admin/CatalogueStudio';
import { CategoryEditorModal } from '../components/admin/CategoryEditorModal';
import {
  OrderDetailDrawer,
  type AssignableStaffOption,
} from '../components/admin/OrderDetailDrawer';
import {
  ServiceEditorModal,
  type ServiceFormPayload,
} from '../components/admin/ServiceEditorModal';
import { useApp } from '../context/AppContext';
import { useAppAuth } from '../context/AuthBridge';
import { formatNaira } from '../data/seed';
import type { ServiceCategoryItem, ServiceItem, UserRole } from '../data/types';

type AdminTab =
  | 'overview'
  | 'orders'
  | 'files'
  | 'services'
  | 'customers'
  | 'messages'
  | 'reports'
  | 'team';
type OrderFilter = 'all' | 'needs-quote' | 'awaiting-payment' | 'in-progress' | 'completed';
type AssignmentFilter = 'all' | 'unassigned' | 'mine' | 'staff';

const STAFF_SPECIALTY_PRESETS = [
  'Education & Exams',
  'Academic Projects',
  'Online Registrations',
  'Document Typing & Editing',
  'Graphics & Branding',
  'Web & Tech Support',
];

const TAB_TITLES: Record<AdminTab, { title: string; subtitle: string }> = {
  overview: {
    title: 'Overview',
    subtitle: 'Operational summary, pending quotations, and live escalations',
  },
  orders: {
    title: 'Orders & Fulfillment',
    subtitle: 'Review customer briefs, issue quotations, update stages, and upload deliverables',
  },
  files: {
    title: 'File & Delivery Center',
    subtitle: 'Centralized view of customer uploads and published deliverables across all orders',
  },
  services: {
    title: 'Services & Pricing',
    subtitle: 'Create unlimited categories and services, edit pricing rules, and manage add-ons',
  },
  customers: {
    title: 'Customers',
    subtitle: 'Registered OHIS Cyber Space accounts and order activity',
  },
  messages: {
    title: 'Messages & Escalations',
    subtitle: 'Direct customer order threads and escalations handed off from OHIS',
  },
  reports: {
    title: 'Reports & Activity',
    subtitle: 'Revenue, outstanding balances, popular services, and live business activity',
  },
  team: {
    title: 'Brand & Team',
    subtitle: 'Website logo upload, owner & staff permissions, and client account handover',
  },
};

export function AdminDashboardPage() {
  const {
    categories,
    services,
    orders,
    receipts,
    threads,
    escalations,
    customers,
    teamMembers,
    staffInvites,
    currentUserProfile,
    isOwnerUser,
    tiersSchemaPending,
    dismissTiersSchemaNotice,
    dispatchSchemaPending,
    dismissDispatchSchemaNotice,
    isLiveBackend,
    backendLoading,
    unreadAdminNotificationsCount,
    refreshWorkspace,
    enterOwnerCustomerView,
    navigate,
    uploadOrderFile,
    downloadOrderFile,
    sendMessage,
    syncThreadMessages,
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
  } = useApp();
  const { clerkConfigured, isSignedIn, paystackConfigured, emailConfigured, getToken } = useAppAuth();
  const [paystackTesting, setPaystackTesting] = useState(false);
  const [paystackCheckResult, setPaystackCheckResult] = useState<{
    connected: boolean;
    mode: 'live' | 'test' | 'unconfigured';
    webhookUrl: string;
    message: string;
  } | null>(null);
  const [webhookCopied, setWebhookCopied] = useState(false);

  const defaultPaystackWebhookUrl = `${
    typeof window !== 'undefined' && window.location.origin.startsWith('http')
      ? window.location.origin
      : 'https://ohiscyberspace.com.ng'
  }/api/payments/paystack/webhook`;

  const handleTestPaystackConnection = async () => {
    setPaystackTesting(true);
    try {
      const token = await getToken();
      const headers: Record<string, string> = {};
      if (token) headers.Authorization = `Bearer ${token}`;
      const res = await fetch('/api/admin/paystack-status', { headers });
      const data = (await res.json().catch(() => ({}))) as {
        connected?: boolean;
        mode?: 'live' | 'test' | 'unconfigured';
        webhookUrl?: string;
        message?: string;
        error?: string;
      };
      setPaystackCheckResult({
        connected: Boolean(data.connected),
        mode: data.mode || (paystackConfigured ? 'live' : 'unconfigured'),
        webhookUrl: data.webhookUrl || defaultPaystackWebhookUrl,
        message:
          data.message ||
          data.error ||
          (res.ok
            ? 'Paystack status checked.'
            : 'Sign in with your Owner account on the live deployment to test Paystack.'),
      });
    } catch {
      setPaystackCheckResult({
        connected: false,
        mode: paystackConfigured ? 'live' : 'unconfigured',
        webhookUrl: defaultPaystackWebhookUrl,
        message: 'Could not reach the Paystack verification endpoint right now.',
      });
    } finally {
      setPaystackTesting(false);
    }
  };

  const handleCopyWebhookUrl = () => {
    const url = paystackCheckResult?.webhookUrl || defaultPaystackWebhookUrl;
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(url);
      setWebhookCopied(true);
      window.setTimeout(() => setWebhookCopied(false), 2500);
    }
  };

  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const notificationsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!notificationsOpen) return;
    const onMouseDown = (e: MouseEvent) => {
      if (notificationsRef.current && !notificationsRef.current.contains(e.target as Node)) {
        setNotificationsOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setNotificationsOpen(false);
    };
    document.addEventListener('mousedown', onMouseDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [notificationsOpen]);

  // Orders state
  const [orderSearch, setOrderSearch] = useState('');
  const [orderFilter, setOrderFilter] = useState<OrderFilter>('all');
  const [assignmentFilter, setAssignmentFilter] = useState<AssignmentFilter>('all');
  const [staffFilterUserId, setStaffFilterUserId] = useState<string>('all');
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [claimingOrderId, setClaimingOrderId] = useState<string | null>(null);

  // Services & Categories Studio state
  const [serviceModalOpen, setServiceModalOpen] = useState(false);
  const [editingService, setEditingService] = useState<ServiceItem | null>(null);
  const [serviceModalDefaultCategory, setServiceModalDefaultCategory] = useState<
    string | undefined
  >(undefined);
  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<ServiceCategoryItem | null>(null);
  const [bulkImportOpen, setBulkImportOpen] = useState(false);
  const [bulkImportDefaultCategory, setBulkImportDefaultCategory] = useState<string | undefined>(
    undefined
  );

  // Customers state
  const [customerSearch, setCustomerSearch] = useState('');

  // Messages & Escalations state
  const [activeThreadId, setActiveThreadId] = useState<string>(threads[0]?.id ?? '');
  const [threadSearch, setThreadSearch] = useState('');
  const [threadScopeFilter, setThreadScopeFilter] = useState<'all' | 'mine' | 'unassigned'>('all');
  const [replyText, setReplyText] = useState('');
  const [replyAttachmentName, setReplyAttachmentName] = useState<string | undefined>(undefined);
  const [replyAttachmentFile, setReplyAttachmentFile] = useState<File | null>(null);
  const [sendingReply, setSendingReply] = useState(false);
  const replyAttachRef = useRef<HTMLInputElement>(null);
  const adminMessagesEndRef = useRef<HTMLDivElement>(null);

  // Staff Invite & Specialties state (Brand & Team tab)
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteName, setInviteName] = useState('');
  const [inviteRole, setInviteRole] = useState<'staff' | 'owner'>('staff');
  const [inviteSpecialties, setInviteSpecialties] = useState<string[]>(['Education & Exams']);
  const [customSpecialtyInput, setCustomSpecialtyInput] = useState('');
  const [invitingStaff, setInvitingStaff] = useState(false);
  const [editingMemberSpecId, setEditingMemberSpecId] = useState<string | null>(null);
  const [editingMemberSpecs, setEditingMemberSpecs] = useState<string[]>([]);

  // Centralized File & Delivery Center state
  const [fileKindFilter, setFileKindFilter] = useState<'all' | 'input' | 'deliverable'>('all');
  const [fileSearch, setFileSearch] = useState('');
  const [quickDeliverOrderId, setQuickDeliverOrderId] = useState<string>('');
  const [quickDeliverRaw, setQuickDeliverRaw] = useState<File | null>(null);
  const [quickDeliverName, setQuickDeliverName] = useState('');
  const [quickDelivering, setQuickDelivering] = useState(false);

  const selectedOrder = useMemo(
    () => (selectedOrderId ? orders.find((o) => o.id === selectedOrderId) ?? null : null),
    [orders, selectedOrderId]
  );

  const myUserId = currentUserProfile?.clerkUserId ?? 'preview-owner-1';

  const assignableStaffMembers = useMemo<AssignableStaffOption[]>(() => {
    const activeByUser = new Map<string, number>();
    orders.forEach((o) => {
      if (o.stageIndex < 10 && o.statusLabel !== 'Declined' && o.assignedToUserId) {
        activeByUser.set(o.assignedToUserId, (activeByUser.get(o.assignedToUserId) ?? 0) + 1);
      }
    });
    return teamMembers
      .filter((m) => m.role === 'owner' || m.role === 'staff')
      .map((m) => ({
        clerkUserId: m.clerkUserId,
        fullName: m.fullName,
        role: m.role === 'owner' ? 'owner' : 'staff',
        specialties: m.specialties ?? [],
        activeCount: activeByUser.get(m.clerkUserId) ?? 0,
      }));
  }, [teamMembers, orders]);

  const filteredThreads = useMemo(() => {
    const q = threadSearch.trim().toLowerCase();
    return threads.filter((t) => {
      if (threadScopeFilter === 'mine' && t.assignedToUserId !== myUserId) return false;
      if (threadScopeFilter === 'unassigned' && Boolean(t.assignedToUserId)) return false;
      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        t.eyebrow.toLowerCase().includes(q) ||
        (t.assignedTo || '').toLowerCase().includes(q) ||
        t.messages.some((m) => m.text.toLowerCase().includes(q))
      );
    });
  }, [threads, threadSearch, threadScopeFilter, myUserId]);

  const activeThread = useMemo(
    () =>
      threads.find((t) => t.id === activeThreadId) ??
      filteredThreads[0] ??
      threads[0] ??
      null,
    [threads, filteredThreads, activeThreadId]
  );

  // Live 5s delta sync for active Admin conversation when Messages tab is open
  const activeAdminThreadId = activeThread?.id ?? '';
  const activeAdminMsgCount = activeThread?.messages.length ?? 0;

  useEffect(() => {
    if (!isLiveBackend || activeTab !== 'messages' || !activeAdminThreadId) return;
    void syncThreadMessages(activeAdminThreadId);

    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void syncThreadMessages(activeAdminThreadId);
      }
    }, 5_000);

    const handleResume = () => {
      if (document.visibilityState === 'visible') {
        void syncThreadMessages(activeAdminThreadId);
      }
    };
    window.addEventListener('focus', handleResume);
    document.addEventListener('visibilitychange', handleResume);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', handleResume);
      document.removeEventListener('visibilitychange', handleResume);
    };
  }, [isLiveBackend, activeTab, activeAdminThreadId, syncThreadMessages]);

  useEffect(() => {
    if (activeTab === 'messages') {
      adminMessagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [activeTab, activeAdminThreadId, activeAdminMsgCount]);

  // KPI metrics
  const pendingReviewOrders = useMemo(
    () => orders.filter((o) => o.amount === null || o.stageIndex <= 2),
    [orders]
  );
  const ongoingOrders = useMemo(
    () => orders.filter((o) => o.stageIndex < 10),
    [orders]
  );
  const unassignedOrdersCount = useMemo(
    () => orders.filter((o) => !o.assignedToUserId && o.stageIndex < 10).length,
    [orders]
  );
  const myAssignedOrdersCount = useMemo(
    () => orders.filter((o) => o.assignedToUserId === myUserId && o.stageIndex < 10).length,
    [orders, myUserId]
  );
  const openEscalations = useMemo(
    () => escalations.filter((e) => e.status === 'Open'),
    [escalations]
  );
  const totalRevenue = useMemo(
    () => receipts.reduce((sum, r) => sum + r.amount, 0),
    [receipts]
  );
  const activeServicesCount = useMemo(
    () => services.filter((s) => s.isActive !== false).length,
    [services]
  );

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return orders.filter((o) => {
      if (orderFilter === 'needs-quote' && !(o.amount === null || o.stageIndex <= 2)) return false;
      if (orderFilter === 'awaiting-payment' && o.statusLabel !== 'Awaiting Payment') return false;
      if (orderFilter === 'in-progress' && (o.stageIndex < 4 || o.stageIndex >= 10)) return false;
      if (orderFilter === 'completed' && o.stageIndex !== 10) return false;

      if (assignmentFilter === 'unassigned' && Boolean(o.assignedToUserId)) return false;
      if (assignmentFilter === 'mine' && o.assignedToUserId !== myUserId) return false;
      if (assignmentFilter === 'staff') {
        if (staffFilterUserId !== 'all') {
          if (o.assignedToUserId !== staffFilterUserId) return false;
        } else if (!o.assignedToUserId || o.assignedToUserId === myUserId) {
          return false;
        }
      }

      if (!q) return true;
      return (
        o.id.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.serviceTitle.toLowerCase().includes(q) ||
        (o.assignedToName || '').toLowerCase().includes(q)
      );
    });
  }, [orders, orderSearch, orderFilter, assignmentFilter, staffFilterUserId, myUserId]);

  const filteredCustomers = useMemo(() => {
    const q = customerSearch.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        c.fullName.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q)
    );
  }, [customers, customerSearch]);

  // Centralized files across all orders
  const allAdminFiles = useMemo(() => {
    const rows: {
      orderId: string;
      customerName: string;
      serviceTitle: string;
      file: (typeof orders)[number]['files'][number];
    }[] = [];
    orders.forEach((o) => {
      o.files.forEach((f) => {
        rows.push({
          orderId: o.id,
          customerName: o.customerName,
          serviceTitle: o.serviceTitle,
          file: f,
        });
      });
    });
    return rows;
  }, [orders]);

  const filteredAdminFiles = useMemo(() => {
    const q = fileSearch.trim().toLowerCase();
    return allAdminFiles.filter((row) => {
      if (fileKindFilter !== 'all' && row.file.kind !== fileKindFilter) return false;
      if (
        q &&
        !row.file.name.toLowerCase().includes(q) &&
        !row.orderId.toLowerCase().includes(q) &&
        !row.customerName.toLowerCase().includes(q) &&
        !row.serviceTitle.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [allAdminFiles, fileKindFilter, fileSearch]);

  // Reports & Activity metrics
  const reportsData = useMemo(() => {
    const outstandingTotal = orders.reduce((sum, o) => {
      if (o.statusLabel === 'Declined' || o.amount === null) return sum;
      return sum + Math.max(0, o.amount - o.paidAmount);
    }, 0);
    const completedOrders = orders.filter((o) => o.stageIndex === 10).length;
    const declinedOrders = orders.filter((o) => o.statusLabel === 'Declined').length;
    const awaitingCustomerOrders = orders.filter(
      (o) => o.actionRequiredBy === 'customer' && o.statusLabel !== 'Completed' && o.statusLabel !== 'Declined'
    ).length;

    const byServiceMap = new Map<
      string,
      { serviceTitle: string; orderCount: number; collected: number; quoted: number }
    >();
    orders.forEach((o) => {
      const existing = byServiceMap.get(o.serviceTitle) ?? {
        serviceTitle: o.serviceTitle,
        orderCount: 0,
        collected: 0,
        quoted: 0,
      };
      existing.orderCount += 1;
      existing.collected += o.paidAmount;
      existing.quoted += o.amount ?? 0;
      byServiceMap.set(o.serviceTitle, existing);
    });
    const popularServices = Array.from(byServiceMap.values()).sort(
      (a, b) => b.orderCount - a.orderCount || b.collected - a.collected
    );

    const recentActivity = orders
      .flatMap((o) =>
        o.timeline.slice(-2).map((ev, idx) => ({
          id: `${o.id}-${ev.stage}-${idx}`,
          orderId: o.id,
          customerName: o.customerName,
          serviceTitle: o.serviceTitle,
          title: ev.title,
          detail: ev.detail,
          timestamp: ev.timestamp,
        }))
      )
      .slice(0, 10);

    return {
      outstandingTotal,
      completedOrders,
      declinedOrders,
      awaitingCustomerOrders,
      popularServices,
      recentActivity,
    };
  }, [orders]);

  const deliverableTargetOrders = useMemo(
    () => orders.filter((o) => o.stageIndex < 10 && o.statusLabel !== 'Declined'),
    [orders]
  );

  const effectiveQuickDeliverOrderId =
    quickDeliverOrderId && deliverableTargetOrders.some((o) => o.id === quickDeliverOrderId)
      ? quickDeliverOrderId
      : deliverableTargetOrders[0]?.id ?? '';

  const handleQuickDeliverSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetId = effectiveQuickDeliverOrderId;
    const name = quickDeliverRaw?.name || quickDeliverName.trim();
    if (!targetId || !name) return;
    setQuickDelivering(true);
    try {
      await adminAdvanceStage(targetId, name, quickDeliverRaw ?? undefined);
      setQuickDeliverRaw(null);
      setQuickDeliverName('');
    } finally {
      setQuickDelivering(false);
    }
  };

  const ownerName = currentUserProfile?.fullName || 'OHIS Cyber Space Owner';
  const ownerRoleLabel =
    currentUserProfile?.role === 'staff' ? 'Staff Administrator' : 'Business Owner';
  const isOwnerRole = !clerkConfigured || currentUserProfile?.role === 'owner';

  const statusTextTone = (label: string) => {
    if (label === 'Completed') return 'text-[#16A34A]';
    if (label === 'Awaiting Payment' || label === 'Under Review' || label === 'Revision Requested') {
      return 'text-[#D97706]';
    }
    return 'text-[#00668A]';
  };

  const handleSaveService = async (payload: ServiceFormPayload): Promise<boolean> => {
    if (editingService) {
      return adminUpdateService(editingService.id, payload);
    }
    return adminAddService(payload);
  };

  const handleDuplicateService = async (srv: ServiceItem): Promise<void> => {
    await adminAddService({
      name: `${srv.name} (Copy)`,
      shortSubtitle: srv.shortSubtitle,
      category: srv.category,
      quoteMode: srv.quoteMode,
      turnaround: srv.turnaround,
      turnaroundHours: srv.turnaroundHours,
      basePrice: srv.basePrice,
      expressFee: srv.expressFee,
      expressLabel: srv.expressLabel,
      perPagePrice: srv.perPagePrice ?? 0,
      complexSurcharge: srv.complexSurcharge ?? 0,
      approvalRequired: Boolean(srv.approvalRequired),
      allowDeposit: Boolean(srv.allowDeposit),
      depositPercent: srv.depositPercent ?? 50,
      includedRevisions: srv.includedRevisions ?? 2,
      revisionPolicy: srv.revisionPolicy ?? '',
      description: srv.description,
      included: srv.included.map((item) => ({ ...item })),
      requiredDocs: [...srv.requiredDocs],
      addons: srv.addons.map((a, idx) => ({
        ...a,
        id: `addon-copy-${Date.now()}-${idx}`,
      })),
      pricingTiers: (srv.pricingTiers ?? []).map((t, idx) => ({
        ...t,
        id: `tier-copy-${Date.now()}-${idx}`,
        features: [...(t.features ?? [])],
      })),
      iconKey: srv.iconKey,
      featured: false,
    });
  };

  const handleReplySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeThread || (!replyText.trim() && !replyAttachmentName)) return;
    setSendingReply(true);
    try {
      if (activeThread.orderId && replyAttachmentFile && replyAttachmentName) {
        const sizeKb = Math.max(1, Math.round(replyAttachmentFile.size / 1024));
        await uploadOrderFile(
          activeThread.orderId,
          {
            id: `file-admin-chat-${Date.now()}`,
            name: replyAttachmentName,
            sizeLabel: sizeKb >= 1024 ? `${(sizeKb / 1024).toFixed(1)} MB` : `${sizeKb} KB`,
            uploadedBy: 'admin',
            kind: 'deliverable',
            uploadedAt: 'Just now',
          },
          replyAttachmentFile
        );
      }
      await sendMessage(
        activeThread.id,
        replyText.trim() || `Shared file: ${replyAttachmentName}`,
        replyAttachmentName,
        true
      );
      setReplyText('');
      setReplyAttachmentName(undefined);
      setReplyAttachmentFile(null);
    } finally {
      setSendingReply(false);
    }
  };

  const handleOpenOrderChat = (orderId: string) => {
    const matchingThread = threads.find((t) => t.orderId === orderId);
    if (matchingThread) {
      setActiveThreadId(matchingThread.id);
    }
    setSelectedOrderId(null);
    handleTabSelect('messages');
  };

  const toggleInviteSpecialty = (spec: string) => {
    setInviteSpecialties((prev) =>
      prev.includes(spec) ? prev.filter((item) => item !== spec) : [...prev, spec]
    );
  };

  const handleAddCustomSpecialty = () => {
    const clean = customSpecialtyInput.trim();
    if (!clean) return;
    if (!inviteSpecialties.includes(clean)) {
      setInviteSpecialties((prev) => [...prev, clean].slice(0, 8));
    }
    setCustomSpecialtyInput('');
  };

  const handleInviteStaffSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteEmail.trim()) return;
    setInvitingStaff(true);
    try {
      const res = await adminInviteStaff({
        email: inviteEmail.trim(),
        fullName: inviteName.trim() || undefined,
        role: inviteRole,
        specialties: inviteSpecialties,
      });
      if (res.ok) {
        setInviteEmail('');
        setInviteName('');
        setInviteRole('staff');
        setInviteSpecialties(['Education & Exams']);
      }
    } finally {
      setInvitingStaff(false);
    }
  };

  const navItems: {
    id: AdminTab;
    label: string;
    Icon: React.ComponentType<{ className?: string }>;
    count?: number;
    urgent?: boolean;
  }[] = [
    { id: 'overview', label: 'Overview', Icon: LayoutDashboard },
    {
      id: 'orders',
      label: 'Orders & Fulfillment',
      Icon: ClipboardList,
      count: ongoingOrders.length,
    },
    {
      id: 'files',
      label: 'File & Delivery Center',
      Icon: FolderOpen,
      count: allAdminFiles.length,
    },
    {
      id: 'services',
      label: 'Services & Pricing',
      Icon: Tag,
      count: activeServicesCount,
    },
    { id: 'customers', label: 'Customers', Icon: Users, count: customers.length },
    {
      id: 'messages',
      label: 'Messages & Escalations',
      Icon: MessageSquare,
      count: openEscalations.length,
      urgent: openEscalations.length > 0,
    },
    { id: 'reports', label: 'Reports & Activity', Icon: BarChart3 },
    { id: 'team', label: 'Brand & Team', Icon: ShieldCheck },
  ];

  const handleTabSelect = (tab: AdminTab) => {
    setActiveTab(tab);
    setMobileMenuOpen(false);
  };

  const sidebarContent = (
    <div className="flex flex-col justify-between h-full p-5 bg-[#0B1F3A] text-sky-100">
      <div className="space-y-6">
        {/* Brand Lockup */}
        <div className="flex items-center justify-between px-1.5">
          <button
            type="button"
            onClick={() => handleTabSelect('overview')}
            className="flex items-center text-left group min-w-0"
          >
            <BrandLogo surface="dark" size="sm" subtitle="Administration" />
          </button>
          <button
            type="button"
            aria-label="Close admin sidebar"
            onClick={() => setMobileMenuOpen(false)}
            className="lg:hidden p-1.5 rounded-lg text-sky-200 hover:bg-white/10 hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation */}
        <nav aria-label="Administration Navigation" className="space-y-1">
          {navItems.map(({ id, label, Icon, count, urgent }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => handleTabSelect(id)}
                className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-[10px] text-sm font-semibold whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-[#38BDF8] text-[#08172B] shadow-xs'
                    : 'text-sky-100/85 hover:bg-white/10 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon
                    className={`w-4 h-4 shrink-0 ${active ? 'text-[#08172B]' : 'text-sky-300/80'}`}
                    aria-hidden="true"
                  />
                  <span className="truncate">{label}</span>
                </span>
                {count !== undefined && count > 0 && (
                  <span
                    className={`text-xs font-mono font-bold tabular-nums shrink-0 ${
                      active
                        ? 'text-[#08172B]'
                        : urgent
                        ? 'text-amber-300'
                        : 'text-[#7DD3FC]'
                    }`}
                  >
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Bottom Workspace Links */}
      <div className="pt-5 border-t border-sky-400/20 space-y-2">
        <div className="px-3 py-2.5 rounded-xl bg-white/[0.07] border border-sky-400/20 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-white truncate">{ownerName}</p>
            <p className="text-[11px] text-[#7DD3FC] font-medium mt-0.5">{ownerRoleLabel}</p>
          </div>
          {clerkConfigured && isSignedIn && (
            <div className="sm:hidden shrink-0">
              <UserButton />
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={() => {
            setMobileMenuOpen(false);
            enterOwnerCustomerView();
          }}
          className="w-full flex items-center justify-between px-3 py-2 rounded-[10px] text-xs font-semibold text-sky-100/85 hover:bg-white/10 hover:text-white transition-colors"
        >
          <span>My Customer View</span>
          <ArrowUpRight className="w-3.5 h-3.5 text-[#7DD3FC]" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => navigate('home')}
          className="w-full flex items-center gap-2 px-3 py-2 rounded-[10px] text-xs font-semibold text-sky-200/80 hover:bg-white/10 hover:text-white transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Back to Website</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#E2F2FE] text-[#0B1F3A]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-64 shrink-0 border-r border-sky-400/20 bg-[#0B1F3A] sticky top-0 h-[100dvh] overflow-y-auto flex-col">
        {sidebarContent}
      </aside>

      {/* Mobile & Tablet Sidebar Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#08172B]/55 backdrop-blur-[1px]"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-50 w-72 max-w-[85vw] bg-[#0B1F3A] h-[100dvh] overflow-y-auto border-r border-sky-400/20 shadow-2xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar Contract: Breadcrumb on left, max 1-2 single-line primary actions on right */}
        <header className="sticky top-0 z-20 h-16 bg-[#EDF7FF]/95 backdrop-blur-sm border-b border-sky-300/75 px-4 sm:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label="Open admin menu"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-[10px] border border-sky-300/80 bg-[#F4FAFF] text-[#0B1F3A] shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-[#33506E] leading-none truncate">
                OHIS Cyber Space / Admin / {TAB_TITLES[activeTab].title}
              </p>
              <h1 className="font-display text-base sm:text-lg font-bold text-[#0B1F3A] leading-tight truncate mt-0.5">
                {TAB_TITLES[activeTab].title}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {/* Live Admin Notification Bell & Inbox Drawer */}
            <div className="relative" ref={notificationsRef}>
              <button
                type="button"
                aria-label={`Admin notifications (${unreadAdminNotificationsCount} unread)`}
                aria-expanded={notificationsOpen}
                onClick={() => setNotificationsOpen((prev) => !prev)}
                className="relative inline-flex items-center justify-center w-9 h-9 rounded-[10px] border border-sky-300/80 bg-[#F4FAFF] text-[#33506E] hover:border-[#0369A1] hover:text-[#0369A1] transition-colors"
              >
                <Bell className="w-4 h-4" aria-hidden="true" />
                {unreadAdminNotificationsCount > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#DC2626] text-white text-[10px] font-bold font-mono tabular-nums flex items-center justify-center">
                    {unreadAdminNotificationsCount}
                  </span>
                )}
              </button>

              {notificationsOpen && (
                <div
                  role="dialog"
                  aria-label="Admin Notifications"
                  className="fixed sm:absolute left-3 right-3 sm:left-auto sm:right-0 top-[4.25rem] sm:top-auto sm:mt-2 sm:w-[390px] rounded-2xl bg-[#F4FAFF] border border-sky-300/80 shadow-[0_24px_54px_-16px_rgba(11,31,58,0.28)] z-50 overflow-hidden"
                >
                  <div className="px-4 py-3 border-b border-sky-200 bg-[#E4F3FE] flex items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-bold text-[#0B192C]">Admin Notifications</p>
                      <p className="text-[11px] text-slate-500">
                        {unreadAdminNotificationsCount} unread support alert
                        {unreadAdminNotificationsCount === 1 ? '' : 's'} ·{' '}
                        {pendingReviewOrders.length} awaiting quote
                      </p>
                    </div>
                    {unreadAdminNotificationsCount > 0 && (
                      <button
                        type="button"
                        onClick={() => void adminMarkAllNotificationsRead()}
                        className="text-xs font-semibold text-[#00668A] hover:underline whitespace-nowrap"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>

                  <div className="max-h-[420px] overflow-y-auto divide-y divide-slate-100">
                    {escalations.length === 0 && pendingReviewOrders.length === 0 ? (
                      <div className="p-8 text-center text-xs text-slate-500">
                        All caught up. New human support messages and service requests will appear
                        here automatically.
                      </div>
                    ) : (
                      <>
                        {escalations.slice(0, 8).map((esc) => {
                          const isUnread = esc.status === 'Open' && !esc.adminRead;
                          return (
                            <button
                              key={esc.id}
                              type="button"
                              onClick={() => {
                                void adminMarkEscalationRead(esc.id);
                                if (esc.threadId) setActiveThreadId(esc.threadId);
                                handleTabSelect('messages');
                                setNotificationsOpen(false);
                              }}
                              className={`w-full text-left px-4 py-3.5 transition-colors hover:bg-[#F0F9FF] ${
                                isUnread ? 'bg-[#F0F9FF]/60' : 'bg-white'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2 text-[11px]">
                                <span className="font-semibold text-[#00668A] truncate">
                                  {esc.ticketRef ? `${esc.ticketRef} · ` : ''}
                                  {esc.topic}
                                </span>
                                <span className="text-slate-400 shrink-0">{esc.createdAt}</span>
                              </div>
                              <p className="text-xs font-semibold text-[#0B192C] mt-1">
                                {esc.customerName}
                                {esc.urgency === 'Urgent' && (
                                  <span className="ml-2 text-[#DC2626] font-semibold">
                                    · Urgent
                                  </span>
                                )}
                                {isUnread && (
                                  <span className="ml-2 text-[#00668A] font-semibold">· New</span>
                                )}
                              </p>
                              <p className="text-xs text-slate-600 line-clamp-2 mt-0.5">
                                {esc.summary}
                              </p>
                              {esc.contactEmail && (
                                <p className="text-[11px] text-slate-400 mt-1 truncate">
                                  {esc.contactEmail}
                                  {esc.contactPhone ? ` · ${esc.contactPhone}` : ''}
                                </p>
                              )}
                            </button>
                          );
                        })}

                        {pendingReviewOrders.slice(0, 3).map((ord) => (
                          <button
                            key={ord.id}
                            type="button"
                            onClick={() => {
                              setSelectedOrderId(ord.id);
                              handleTabSelect('orders');
                              setNotificationsOpen(false);
                            }}
                            className="w-full text-left px-4 py-3 hover:bg-[#F8FBFE] transition-colors"
                          >
                            <div className="flex items-center justify-between gap-2 text-[11px]">
                              <span className="font-mono font-semibold text-[#D97706]">
                                {ord.id} · Pending Quote
                              </span>
                              <span className="text-slate-400 shrink-0">{ord.createdAt}</span>
                            </div>
                            <p className="text-xs font-semibold text-[#0B192C] mt-1">
                              {ord.customerName} — {ord.serviceTitle}
                            </p>
                          </button>
                        ))}
                      </>
                    )}
                  </div>

                  <div className="px-4 py-2.5 border-t border-slate-200 bg-[#F8FBFE] flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => {
                        handleTabSelect('messages');
                        setNotificationsOpen(false);
                      }}
                      className="text-xs font-semibold text-[#00668A] hover:underline"
                    >
                      Open Support Inbox
                    </button>
                    <button
                      type="button"
                      onClick={() => void refreshWorkspace()}
                      className="text-xs font-medium text-slate-500 hover:text-[#0B192C]"
                    >
                      Refresh now
                    </button>
                  </div>
                </div>
              )}
            </div>

            {isLiveBackend && (
              <button
                type="button"
                aria-label="Refresh live workspace"
                onClick={() => void refreshWorkspace()}
                disabled={backendLoading}
                className="inline-flex items-center justify-center w-9 h-9 rounded-[10px] border border-slate-200 bg-white text-slate-600 hover:border-[#00668A] hover:text-[#00668A] disabled:opacity-50 transition-colors"
              >
                <RefreshCw className={`w-4 h-4 ${backendLoading ? 'animate-spin' : ''}`} />
              </button>
            )}
            {isOwnerUser && (
              <button
                type="button"
                onClick={() => {
                  setEditingService(null);
                  setServiceModalDefaultCategory(undefined);
                  setServiceModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-2 rounded-[10px] bg-[#00668A] text-white text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 hover:bg-[#00516E] transition-colors"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span className="hidden sm:inline">New Service</span>
                <span className="sm:hidden">New</span>
              </button>
            )}
            {clerkConfigured && isSignedIn && (
              <div className="hidden sm:flex items-center pl-2 border-l border-slate-200">
                <UserButton />
              </div>
            )}
          </div>
        </header>

        {/* Active Tab Viewport */}
        <main className="flex-1 p-4 sm:p-8 max-w-6xl w-full mx-auto space-y-6">
          {dispatchSchemaPending && isOwnerUser && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 flex items-start justify-between gap-3 text-xs text-amber-950">
              <div className="flex items-start gap-2.5 min-w-0">
                <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="font-semibold">
                    One-time database update needed for Staff Invites &amp; Order Dispatch
                  </p>
                  <p className="text-amber-900/90 mt-0.5">
                    Run{' '}
                    <span className="font-mono font-semibold">
                      supabase/migrations/005_staff_dispatch_and_live_messaging.sql
                    </span>{' '}
                    in your Supabase SQL Editor so staff pre-approvals, specialty tags, and order
                    assignments persist across sessions.
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Dismiss migration notice"
                onClick={dismissDispatchSchemaNotice}
                className="p-1 rounded-lg text-amber-800 hover:bg-amber-100 shrink-0"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          )}

          {/* ================================================================
              TAB 1: OVERVIEW
             ================================================================ */}
          {activeTab === 'overview' && (
            <>
              {/* 4 Clean Single-Elevation KPI Panels */}
              <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white border border-slate-200 rounded-2xl p-5">
                  <p className="text-xs font-semibold text-slate-500">Awaiting Owner Quote</p>
                  <p className="font-display text-3xl font-bold text-[#0B192C] tabular-nums mt-2">
                    {pendingReviewOrders.length}
                  </p>
                  <p className="text-xs text-[#D97706] font-medium mt-1.5">
                    {pendingReviewOrders.length > 0 ? 'Needs scope review' : 'All requests quoted'}
                  </p>
                </div>

                <div className="bg-white border border-slate-200 rounded-2xl p-5">
                  <p className="text-xs font-semibold text-slate-500">Active Orders</p>
                  <p className="font-display text-3xl font-bold text-[#0B192C] tabular-nums mt-2">
                    {ongoingOrders.length}
                  </p>
                  <p className="text-xs text-[#00668A] font-medium tabular-nums mt-1.5">
                    {orders.filter((o) => o.stageIndex === 10).length} completed overall
                  </p>
                </div>

                <div className="bg-white border border-slate-200 rounded-2xl p-5">
                  <p className="text-xs font-semibold text-slate-500">Recorded Payments</p>
                  <p className="font-display text-3xl font-bold text-[#0B192C] tabular-nums mt-2">
                    {formatNaira(totalRevenue)}
                  </p>
                  <p className="text-xs text-[#16A34A] font-medium tabular-nums mt-1.5">
                    {receipts.length} confirmed {receipts.length === 1 ? 'receipt' : 'receipts'}
                  </p>
                </div>

                <div className="bg-white border border-slate-200 rounded-2xl p-5">
                  <p className="text-xs font-semibold text-slate-500">Live Catalogue</p>
                  <p className="font-display text-3xl font-bold text-[#0B192C] tabular-nums mt-2">
                    {activeServicesCount}
                  </p>
                  <p className="text-xs text-slate-500 font-medium tabular-nums mt-1.5">
                    Across {categories.filter((c) => c.isActive !== false).length} categories
                  </p>
                </div>
              </section>

              {/* Needs Your Attention Split */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* Pending Quotes Queue */}
                <section className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl overflow-hidden">
                  <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
                    <div>
                      <h2 className="font-display text-base font-bold text-[#0B192C]">
                        Orders Needing Action
                      </h2>
                      <p className="text-xs text-slate-500">
                        Open any order to review files, issue a quote, or upload finished work.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleTabSelect('orders')}
                      className="text-xs font-semibold text-[#00668A] hover:underline whitespace-nowrap"
                    >
                      All Orders
                    </button>
                  </div>

                  {ongoingOrders.length === 0 ? (
                    <div className="p-8 text-center">
                      <p className="text-sm font-semibold text-[#0B192C]">All caught up</p>
                      <p className="text-xs text-slate-500 mt-1">
                        New customer service requests will appear here automatically.
                      </p>
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {ongoingOrders.slice(0, 6).map((order) => (
                        <div
                          key={order.id}
                          className="px-6 py-3.5 flex items-center justify-between gap-4 hover:bg-[#F8FBFE] transition-colors"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-[#0B192C] truncate">
                              {order.serviceTitle}
                            </p>
                            <p className="text-xs text-slate-500 mt-0.5 truncate">
                              <span className="font-mono text-[11px]">{order.id}</span> ·{' '}
                              {order.customerName} ·{' '}
                              <span className={`font-semibold ${statusTextTone(order.statusLabel)}`}>
                                {order.statusLabel}
                              </span>
                            </p>
                          </div>
                          <div className="flex items-center gap-3 shrink-0">
                            <span className="font-mono text-xs font-semibold text-[#0B192C] tabular-nums">
                              {order.amount !== null ? formatNaira(order.amount) : 'Quote needed'}
                            </span>
                            <button
                              type="button"
                              onClick={() => setSelectedOrderId(order.id)}
                              className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-[#00668A] hover:border-[#00668A] hover:bg-[#F0F9FF]"
                            >
                              Manage
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                {/* Open OHIS Escalations */}
                <section className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl overflow-hidden">
                  <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
                    <div>
                      <h2 className="font-display text-base font-bold text-[#0B192C]">
                        OHIS Escalations
                      </h2>
                      <p className="text-xs text-slate-500">
                        {openEscalations.length} open customer handoffs
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleTabSelect('messages')}
                      className="text-xs font-semibold text-[#00668A] hover:underline whitespace-nowrap"
                    >
                      Open Inbox
                    </button>
                  </div>

                  {escalations.length === 0 ? (
                    <div className="p-8 text-center">
                      <p className="text-sm font-semibold text-[#0B192C]">No escalations yet</p>
                      <p className="text-xs text-slate-500 mt-1">
                        Complex enquiries escalated by OHIS will appear here for human follow-up.
                      </p>
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {escalations.slice(0, 5).map((esc) => (
                        <div key={esc.id} className="px-6 py-4 space-y-2">
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-[#0B192C] truncate">
                                {esc.customerName} · {esc.topic}
                              </p>
                              <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                                {esc.summary}
                              </p>
                            </div>
                            <span
                              className={`text-[11px] font-semibold shrink-0 ${
                                esc.status === 'Open' ? 'text-[#D97706]' : 'text-[#16A34A]'
                              }`}
                            >
                              {esc.status}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2 pt-1">
                            <span className="text-[11px] text-slate-400">{esc.createdAt}</span>
                            <div className="flex items-center gap-2">
                              {esc.threadId && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setActiveThreadId(esc.threadId!);
                                    handleTabSelect('messages');
                                  }}
                                  className="text-xs font-semibold text-[#00668A] hover:underline"
                                >
                                  Reply
                                </button>
                              )}
                              {esc.status === 'Open' && (
                                <button
                                  type="button"
                                  onClick={() => void adminResolveEscalation(esc.id)}
                                  className="text-xs font-semibold text-slate-500 hover:text-[#16A34A]"
                                >
                                  Mark Resolved
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </div>
            </>
          )}

          {/* ================================================================
              TAB 2: ORDERS & FULFILLMENT (WITH STAFF DISPATCH & CLAIM QUEUE)
             ================================================================ */}
          {activeTab === 'orders' && (
            <section className="space-y-4">
              {/* Assignment & Queue Scope Bar */}
              <div className="bg-white border border-slate-200 rounded-2xl p-3.5 sm:p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter orders by assignment">
                  <button
                    type="button"
                    onClick={() => {
                      setAssignmentFilter('all');
                      setStaffFilterUserId('all');
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold tabular-nums whitespace-nowrap transition-colors ${
                      assignmentFilter === 'all'
                        ? 'bg-[#00668A] text-white'
                        : 'bg-[#F8FBFE] border border-slate-200 text-slate-600 hover:border-[#00668A]'
                    }`}
                  >
                    {isOwnerUser ? `All Orders (${orders.length})` : `All Visible (${orders.length})`}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAssignmentFilter('mine');
                      setStaffFilterUserId('all');
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold tabular-nums whitespace-nowrap transition-colors ${
                      assignmentFilter === 'mine'
                        ? 'bg-[#00668A] text-white'
                        : 'bg-[#F8FBFE] border border-slate-200 text-slate-600 hover:border-[#00668A]'
                    }`}
                  >
                    My Assigned ({myAssignedOrdersCount})
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAssignmentFilter('unassigned');
                      setStaffFilterUserId('all');
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold tabular-nums whitespace-nowrap transition-colors ${
                      assignmentFilter === 'unassigned'
                        ? 'bg-[#00668A] text-white'
                        : 'bg-[#F8FBFE] border border-slate-200 text-slate-600 hover:border-[#00668A]'
                    }`}
                  >
                    Unassigned Queue ({unassignedOrdersCount})
                  </button>
                  {isOwnerUser && assignableStaffMembers.length > 1 && (
                    <select
                      aria-label="Filter by assigned team member"
                      value={assignmentFilter === 'staff' ? staffFilterUserId : ''}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (!val) {
                          setAssignmentFilter('all');
                          setStaffFilterUserId('all');
                        } else {
                          setAssignmentFilter('staff');
                          setStaffFilterUserId(val);
                        }
                      }}
                      className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-[#0B192C] focus:border-[#00668A] focus:outline-none"
                    >
                      <option value="">Filter by Team Member...</option>
                      {assignableStaffMembers.map((m) => (
                        <option key={m.clerkUserId} value={m.clerkUserId}>
                          {m.fullName} ({m.activeCount} active)
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                <label className="relative flex items-center md:w-72">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
                  <input
                    type="search"
                    value={orderSearch}
                    onChange={(e) => setOrderSearch(e.target.value)}
                    placeholder="Search Order ID, customer, handler..."
                    className="w-full pl-9 pr-3.5 py-2 rounded-[10px] bg-[#F8FBFE] border border-slate-200 text-xs sm:text-sm text-[#0B192C] focus:bg-white focus:border-[#00668A] focus:outline-none"
                  />
                </label>
              </div>

              {/* Status Stage Filter Row */}
              <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter orders by status">
                {(
                  [
                    { key: 'all', label: `Any Stage (${orders.length})` },
                    { key: 'needs-quote', label: `Needs Quote (${pendingReviewOrders.length})` },
                    {
                      key: 'awaiting-payment',
                      label: `Awaiting Payment (${orders.filter((o) => o.statusLabel === 'Awaiting Payment').length})`,
                    },
                    {
                      key: 'in-progress',
                      label: `In Progress (${orders.filter((o) => o.stageIndex >= 4 && o.stageIndex < 10).length})`,
                    },
                    {
                      key: 'completed',
                      label: `Completed (${orders.filter((o) => o.stageIndex === 10).length})`,
                    },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setOrderFilter(item.key)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold tabular-nums whitespace-nowrap transition-colors ${
                      orderFilter === item.key
                        ? 'bg-[#0B192C] text-white'
                        : 'bg-white border border-slate-200 text-slate-600 hover:border-[#00668A]'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl overflow-x-auto">
                {filteredOrders.length === 0 ? (
                  <div className="p-12 text-center">
                    <p className="text-sm font-semibold text-[#0B192C]">No matching orders</p>
                    <p className="text-xs text-slate-500 mt-1">
                      Adjust your filter or wait for new customer requests to arrive.
                    </p>
                  </div>
                ) : (
                  <table className="w-full text-left border-collapse">
                    <thead className="bg-[#F8FBFE] border-b border-slate-200">
                      <tr>
                        <th className="px-5 py-3 text-xs font-semibold text-slate-500 whitespace-nowrap">
                          Order ID
                        </th>
                        <th className="px-5 py-3 text-xs font-semibold text-slate-500 whitespace-nowrap">
                          Customer
                        </th>
                        <th className="px-5 py-3 text-xs font-semibold text-slate-500 whitespace-nowrap">
                          Service
                        </th>
                        <th className="px-5 py-3 text-xs font-semibold text-slate-500 whitespace-nowrap">
                          Assigned To
                        </th>
                        <th className="px-5 py-3 text-xs font-semibold text-slate-500 whitespace-nowrap text-right">
                          Quote
                        </th>
                        <th className="px-5 py-3 text-xs font-semibold text-slate-500 whitespace-nowrap">
                          Stage
                        </th>
                        <th className="px-5 py-3 text-xs font-semibold text-slate-500 whitespace-nowrap text-right">
                          Action
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                      {filteredOrders.map((order) => (
                        <tr
                          key={order.id}
                          className="hover:bg-[#F8FBFE] transition-colors"
                        >
                          <td className="px-5 py-3.5 font-mono text-xs font-semibold text-[#0B192C] whitespace-nowrap">
                            {order.id}
                          </td>
                          <td className="px-5 py-3.5 whitespace-nowrap">
                            <p className="text-sm font-medium text-[#0B192C]">{order.customerName}</p>
                            <p className="text-[11px] text-slate-400">{order.createdAt}</p>
                          </td>
                          <td className="px-5 py-3.5">
                            <p className="text-sm font-medium text-[#0B192C]">{order.serviceTitle}</p>
                            <p className="text-[11px] text-slate-500">
                              {order.speed} · {order.files.length}{' '}
                              {order.files.length === 1 ? 'file' : 'files'}
                            </p>
                          </td>
                          <td className="px-5 py-3.5 whitespace-nowrap">
                            {isOwnerUser ? (
                              <select
                                aria-label={`Assign ${order.id}`}
                                value={order.assignedToUserId ?? ''}
                                onChange={(e) =>
                                  void adminAssignOrder(order.id, e.target.value || null)
                                }
                                className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold focus:border-[#00668A] focus:outline-none ${
                                  order.assignedToUserId
                                    ? 'border-slate-200 bg-white text-[#0B192C]'
                                    : 'border-amber-200 bg-amber-50/70 text-amber-900'
                                }`}
                              >
                                <option value="">Unassigned Queue</option>
                                {assignableStaffMembers.map((m) => (
                                  <option key={m.clerkUserId} value={m.clerkUserId}>
                                    {m.fullName} ({m.activeCount})
                                  </option>
                                ))}
                              </select>
                            ) : order.assignedToUserId ? (
                              <span className="text-xs font-semibold text-[#00668A]">
                                {order.assignedToUserId === myUserId
                                  ? 'Assigned to You'
                                  : order.assignedToName || 'Assigned'}
                              </span>
                            ) : (
                              <button
                                type="button"
                                disabled={claimingOrderId === order.id}
                                onClick={async () => {
                                  setClaimingOrderId(order.id);
                                  try {
                                    await adminClaimOrder(order.id);
                                  } finally {
                                    setClaimingOrderId(null);
                                  }
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#00668A] text-white text-xs font-semibold hover:bg-[#00516E] disabled:opacity-55"
                              >
                                <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>
                                  {claimingOrderId === order.id ? 'Claiming...' : 'Claim Order'}
                                </span>
                              </button>
                            )}
                          </td>
                          <td className="px-5 py-3.5 text-right font-mono text-xs font-semibold tabular-nums whitespace-nowrap text-[#0B192C]">
                            {order.amount !== null ? formatNaira(order.amount) : 'Pending'}
                          </td>
                          <td className="px-5 py-3.5 whitespace-nowrap">
                            <span
                              className={`text-xs font-semibold ${statusTextTone(order.statusLabel)}`}
                            >
                              {order.stageIndex}/10 · {order.statusLabel}
                            </span>
                          </td>
                          <td className="px-5 py-3.5 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => setSelectedOrderId(order.id)}
                              className="px-3 py-1.5 rounded-lg bg-[#F0F9FF] border border-sky-200/80 text-xs font-semibold text-[#00668A] hover:bg-[#00668A] hover:text-white transition-colors"
                            >
                              Inspect &amp; Update
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </section>
          )}

          {/* ================================================================
              TAB 3: OWNER CATALOGUE STUDIO (CATEGORY-FIRST + BULK IMPORTER)
             ================================================================ */}
          {activeTab === 'services' && (
            <CatalogueStudio
              isOwner={isOwnerUser}
              categories={categories}
              services={services}
              tiersSchemaPending={tiersSchemaPending}
              onDismissTiersSchemaNotice={dismissTiersSchemaNotice}
              onCreateCategory={adminCreateCategory}
              onEditCategoryModal={(cat) => {
                setEditingCategory(cat);
                setCategoryModalOpen(true);
              }}
              onDeleteCategory={adminDeleteCategory}
              onReorderCategories={adminReorderCategories}
              onAddServiceQuick={adminAddService}
              onOpenServiceModal={(srv, defaultCat) => {
                setEditingService(srv);
                setServiceModalDefaultCategory(defaultCat);
                setServiceModalOpen(true);
              }}
              onUpdateServicePrice={adminUpdateServicePrice}
              onToggleServiceActive={adminToggleServiceActive}
              onDeleteService={adminDeleteService}
              onDuplicateService={handleDuplicateService}
              onOpenBulkImport={(defaultCat) => {
                setBulkImportDefaultCategory(defaultCat);
                setBulkImportOpen(true);
              }}
            />
          )}

          {/* ================================================================
              TAB 4: CUSTOMERS DIRECTORY
             ================================================================ */}
          {activeTab === 'customers' && (
            <section className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-xs text-slate-500 tabular-nums">
                  {customers.length} registered {customers.length === 1 ? 'customer' : 'customers'}
                </p>
                <label className="relative flex items-center sm:w-72">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
                  <input
                    type="search"
                    value={customerSearch}
                    onChange={(e) => setCustomerSearch(e.target.value)}
                    placeholder="Search customer name or email..."
                    className="w-full pl-9 pr-3.5 py-2 rounded-[10px] bg-white border border-slate-200 text-xs sm:text-sm text-[#0B192C] focus:border-[#00668A] focus:outline-none"
                  />
                </label>
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl overflow-x-auto">
                {filteredCustomers.length === 0 ? (
                  <div className="p-12 text-center">
                    <p className="text-sm font-semibold text-[#0B192C]">No customers found</p>
                    <p className="text-xs text-slate-500 mt-1">
                      Registered customers appear here automatically when they sign up via Clerk.
                    </p>
                  </div>
                ) : (
                  <table className="w-full text-left border-collapse">
                    <thead className="bg-[#F8FBFE] border-b border-slate-200">
                      <tr>
                        <th className="px-5 py-3 text-xs font-semibold text-slate-500">Customer</th>
                        <th className="px-5 py-3 text-xs font-semibold text-slate-500">Email</th>
                        <th className="px-5 py-3 text-xs font-semibold text-slate-500 text-right">
                          Orders
                        </th>
                        <th className="px-5 py-3 text-xs font-semibold text-slate-500 text-right">
                          Total Paid
                        </th>
                        <th className="px-5 py-3 text-xs font-semibold text-slate-500">Joined</th>
                        <th className="px-5 py-3 text-xs font-semibold text-slate-500 text-right">
                          Action
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                      {filteredCustomers.map((c) => (
                        <tr key={c.clerkUserId} className="hover:bg-[#F8FBFE]">
                          <td className="px-5 py-3.5 font-semibold text-[#0B192C] whitespace-nowrap">
                            {c.fullName}
                          </td>
                          <td className="px-5 py-3.5 text-xs text-slate-600 whitespace-nowrap">
                            {c.email}
                          </td>
                          <td className="px-5 py-3.5 text-right font-mono text-xs tabular-nums">
                            {c.ordersCount}
                          </td>
                          <td className="px-5 py-3.5 text-right font-mono text-xs font-semibold tabular-nums text-[#0B192C]">
                            {formatNaira(c.totalSpent)}
                          </td>
                          <td className="px-5 py-3.5 text-xs text-slate-500 whitespace-nowrap">
                            {c.joinedAt}
                          </td>
                          <td className="px-5 py-3.5 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => {
                                setOrderSearch(c.fullName);
                                setOrderFilter('all');
                                handleTabSelect('orders');
                              }}
                              className="text-xs font-semibold text-[#00668A] hover:underline"
                            >
                              View Orders
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </section>
          )}

          {/* ================================================================
              TAB 5: MESSAGES & ESCALATIONS INBOX
             ================================================================ */}
          {activeTab === 'messages' && (
            <div className="space-y-6">
              {/* Escalations Queue */}
              {escalations.length > 0 && (
                <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
                  <div className="px-6 py-3.5 border-b border-slate-200 bg-[#F8FBFE] flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Headset className="w-4 h-4 text-[#00668A]" aria-hidden="true" />
                      <h2 className="text-sm font-bold text-[#0B192C]">
                        OHIS Escalation Queue ({openEscalations.length} Open)
                      </h2>
                    </div>
                  </div>
                  <div className="divide-y divide-slate-100">
                    {escalations.map((esc) => {
                      const isUnread = esc.status === 'Open' && !esc.adminRead;
                      return (
                        <div
                          key={esc.id}
                          className={`px-6 py-4 flex flex-col sm:flex-row sm:items-start justify-between gap-4 ${
                            isUnread ? 'bg-[#F0F9FF]/50' : 'bg-white'
                          }`}
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                              {esc.ticketRef && (
                                <span className="font-mono font-semibold text-[#00668A]">
                                  {esc.ticketRef}
                                </span>
                              )}
                              <span
                                className={
                                  esc.status === 'Open'
                                    ? 'text-[#D97706] font-semibold'
                                    : 'text-[#16A34A] font-semibold'
                                }
                              >
                                {esc.status}
                              </span>
                              {esc.urgency === 'Urgent' && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="text-[#DC2626] font-semibold">Urgent</span>
                                </>
                              )}
                              {isUnread && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="text-[#00668A] font-semibold">Unread</span>
                                </>
                              )}
                              <span aria-hidden="true">·</span>
                              <span>{esc.createdAt}</span>
                            </div>
                            <p className="text-sm font-semibold text-[#0B192C]">
                              {esc.customerName} — {esc.topic}
                            </p>
                            <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-line">
                              {esc.summary}
                            </p>
                            {esc.ohisSummary && (
                              <p className="text-xs text-slate-500 pt-1">
                                <strong className="text-slate-600">OHIS Chat Context:</strong>{' '}
                                {esc.ohisSummary}
                              </p>
                            )}
                            {(esc.contactEmail || esc.contactPhone) && (
                              <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-slate-600">
                                {esc.contactEmail && (
                                  <a
                                    href={`mailto:${esc.contactEmail}?subject=${encodeURIComponent(
                                      `Re: ${esc.topic} (${esc.ticketRef || 'OHIS Cyber Space Support'})`
                                    )}`}
                                    className="inline-flex items-center gap-1.5 text-[#00668A] font-medium hover:underline"
                                  >
                                    <Mail className="w-3.5 h-3.5" aria-hidden="true" />
                                    <span>{esc.contactEmail}</span>
                                  </a>
                                )}
                                {esc.contactPhone && (
                                  <span className="inline-flex items-center gap-1.5 font-mono text-[12px]">
                                    <Phone className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                                    <span>{esc.contactPhone}</span>
                                  </span>
                                )}
                              </div>
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            {esc.threadId && (
                              <button
                                type="button"
                                onClick={() => {
                                  void adminMarkEscalationRead(esc.id);
                                  setActiveThreadId(esc.threadId!);
                                }}
                                className="px-3 py-1.5 rounded-lg bg-[#00668A] text-white text-xs font-semibold hover:bg-[#00516E]"
                              >
                                Open Thread
                              </button>
                            )}
                            {isUnread && (
                              <button
                                type="button"
                                onClick={() => void adminMarkEscalationRead(esc.id)}
                                className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 hover:border-[#00668A] hover:text-[#00668A]"
                              >
                                Mark Read
                              </button>
                            )}
                            {esc.status === 'Open' && (
                              <button
                                type="button"
                                onClick={() => void adminResolveEscalation(esc.id)}
                                className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 hover:border-[#16A34A] hover:text-[#16A34A]"
                              >
                                Resolve
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* Two-Pane Live Conversation Workspace */}
              <section className="grid grid-cols-1 lg:grid-cols-12 bg-white border border-slate-200 rounded-2xl overflow-hidden min-h-[520px]">
                <div className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-slate-200 flex flex-col">
                  <div className="p-3.5 border-b border-slate-200 bg-[#F8FBFE] space-y-2.5">
                    <label className="relative flex items-center">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 pointer-events-none" />
                      <input
                        type="search"
                        value={threadSearch}
                        onChange={(e) => setThreadSearch(e.target.value)}
                        placeholder="Search order or customer..."
                        className="w-full pl-8 pr-3 py-2 rounded-lg bg-white border border-slate-200 text-xs text-[#0B192C] focus:border-[#00668A] focus:outline-none"
                      />
                    </label>
                    <div className="flex items-center gap-1">
                      {(
                        [
                          { id: 'all', label: 'All' },
                          { id: 'mine', label: 'Assigned to Me' },
                          { id: 'unassigned', label: 'Unassigned' },
                        ] as const
                      ).map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setThreadScopeFilter(tab.id)}
                          className={`flex-1 px-2 py-1.5 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap ${
                            threadScopeFilter === tab.id
                              ? 'bg-[#0B192C] text-white'
                              : 'bg-white border border-slate-200 text-slate-600 hover:border-[#00668A]'
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="divide-y divide-slate-100 overflow-y-auto max-h-[460px] flex-1">
                    {filteredThreads.length === 0 ? (
                      <div className="p-8 text-center text-xs text-slate-500">
                        No conversations match this filter.
                      </div>
                    ) : (
                      filteredThreads.map((t) => {
                        const selected = activeThread?.id === t.id;
                        return (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => setActiveThreadId(t.id)}
                            className={`w-full text-left px-4 py-3.5 transition-colors ${
                              selected ? 'bg-[#F0F9FF]' : 'hover:bg-[#F8FBFE]'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono text-[11px] font-semibold text-[#00668A] truncate">
                                {t.eyebrow}
                              </span>
                              <span className="text-[11px] text-slate-400 shrink-0">
                                {t.lastUpdated}
                              </span>
                            </div>
                            <p className="text-sm font-semibold text-[#0B192C] truncate mt-1">
                              {t.title}
                            </p>
                            <p className="text-xs text-slate-500 truncate mt-0.5">
                              {t.assignedTo ? `Handler: ${t.assignedTo}` : t.subtitle}
                            </p>
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>

                <div className="lg:col-span-8 flex flex-col">
                  {activeThread ? (
                    <>
                      <div className="px-5 sm:px-6 py-4 border-b border-slate-200 bg-[#F8FBFE] flex flex-wrap items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="font-mono text-[11px] font-semibold text-[#00668A]">
                            {activeThread.eyebrow}
                            {activeThread.assignedTo ? ` · ${activeThread.assignedTo}` : ''}
                          </p>
                          <h3 className="text-sm font-bold text-[#0B192C] mt-0.5 truncate">
                            {activeThread.title}
                          </h3>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {isLiveBackend && (
                            <button
                              type="button"
                              aria-label="Sync messages now"
                              onClick={() => void syncThreadMessages(activeThread.id)}
                              className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-slate-200 bg-white text-slate-500 hover:border-[#00668A] hover:text-[#00668A]"
                            >
                              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          )}
                          {activeThread.orderId && (
                            <button
                              type="button"
                              onClick={() => setSelectedOrderId(activeThread.orderId!)}
                              className="px-3 py-1.5 rounded-lg bg-[#0B192C] text-white text-xs font-semibold hover:bg-[#00668A] transition-colors whitespace-nowrap"
                            >
                              Open Order
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="flex-1 p-5 sm:p-6 space-y-3 overflow-y-auto max-h-[390px]">
                        {activeThread.messages.map((msg) => {
                          const isOwnerMsg = msg.sender === 'specialist';
                          return (
                            <div
                              key={msg.id}
                              className={`flex flex-col ${isOwnerMsg ? 'items-end' : 'items-start'}`}
                            >
                              <div
                                className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                                  isOwnerMsg
                                    ? 'bg-[#0B192C] text-white'
                                    : msg.sender === 'assistant'
                                    ? 'bg-[#F0F9FF] border border-sky-200/70 text-[#0B192C]'
                                    : 'bg-slate-100 text-[#0B192C]'
                                }`}
                              >
                                <p
                                  className={`text-[11px] font-semibold mb-1 ${
                                    isOwnerMsg ? 'text-[#38BDF8]' : 'text-[#00668A]'
                                  }`}
                                >
                                  {msg.senderLabel} · {msg.timestamp}
                                </p>
                                <p className="whitespace-pre-wrap">{msg.text}</p>
                                {msg.attachmentName && (
                                  <p
                                    className={`text-xs font-mono mt-1.5 ${
                                      isOwnerMsg ? 'text-sky-200' : 'text-slate-500'
                                    }`}
                                  >
                                    Attachment: {msg.attachmentName}
                                  </p>
                                )}
                              </div>
                            </div>
                          );
                        })}
                        <div ref={adminMessagesEndRef} />
                      </div>

                      <form
                        onSubmit={handleReplySubmit}
                        className="p-4 border-t border-slate-200 bg-[#F8FBFE] space-y-2"
                      >
                        {replyAttachmentName && (
                          <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs">
                            <span className="font-mono text-[#0B192C] truncate">
                              Attached: {replyAttachmentName}
                            </span>
                            <button
                              type="button"
                              aria-label="Remove attachment"
                              onClick={() => {
                                setReplyAttachmentName(undefined);
                                setReplyAttachmentFile(null);
                              }}
                              className="text-slate-500 hover:text-[#0B192C]"
                            >
                              <X className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        )}
                        <div className="flex items-center gap-2">
                          <input
                            ref={replyAttachRef}
                            type="file"
                            className="hidden"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) {
                                setReplyAttachmentName(file.name);
                                setReplyAttachmentFile(file);
                              }
                              e.target.value = '';
                            }}
                          />
                          <button
                            type="button"
                            aria-label="Attach file to reply"
                            onClick={() => replyAttachRef.current?.click()}
                            className="inline-flex items-center justify-center w-10 h-10 rounded-[10px] border border-slate-300 bg-white text-slate-600 hover:border-[#00668A] hover:text-[#00668A] shrink-0"
                          >
                            <Paperclip className="w-4 h-4" aria-hidden="true" />
                          </button>
                          <input
                            type="text"
                            value={replyText}
                            onChange={(e) => setReplyText(e.target.value)}
                            disabled={sendingReply}
                            placeholder={`Reply directly as ${ownerName}...`}
                            className="flex-1 min-w-0 px-4 py-2.5 rounded-[10px] bg-white border border-slate-300 text-sm text-[#0B192C] focus:border-[#00668A] focus:outline-none disabled:opacity-60"
                          />
                          <button
                            type="submit"
                            disabled={sendingReply || (!replyText.trim() && !replyAttachmentName)}
                            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-[10px] bg-[#00668A] text-white text-sm font-semibold hover:bg-[#00516E] disabled:opacity-50 shrink-0"
                          >
                            <Send className="w-4 h-4" aria-hidden="true" />
                            <span>{sendingReply ? 'Sending...' : 'Reply'}</span>
                          </button>
                        </div>
                      </form>
                    </>
                  ) : (
                    <div className="flex-1 flex items-center justify-center p-10 text-xs text-slate-500">
                      Select a conversation thread to reply.
                    </div>
                  )}
                </div>
              </section>
            </div>
          )}

          {/* ================================================================
              TAB: FILE & DELIVERY CENTER (PROPOSAL SECTION 10.F)
             ================================================================ */}
          {activeTab === 'files' && (
            <div className="space-y-6">
              {/* Quick Publish Deliverable */}
              {deliverableTargetOrders.length > 0 && (
                <form
                  onSubmit={handleQuickDeliverSubmit}
                  className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3"
                >
                  <div className="flex items-center gap-2">
                    <Upload className="w-4 h-4 text-[#00668A]" aria-hidden="true" />
                    <h2 className="font-display text-base font-bold text-[#0B192C]">
                      Quick Publish Deliverable to Customer
                    </h2>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
                    <select
                      aria-label="Choose order for deliverable"
                      value={effectiveQuickDeliverOrderId}
                      onChange={(e) => setQuickDeliverOrderId(e.target.value)}
                      className="md:col-span-4 px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-mono font-semibold text-[#0B192C] focus:border-[#00668A] focus:outline-none"
                    >
                      {deliverableTargetOrders.map((o) => (
                        <option key={o.id} value={o.id}>
                          {o.id} · {o.customerName} ({o.serviceTitle})
                        </option>
                      ))}
                    </select>
                    <input
                      type="file"
                      onChange={(e) => {
                        const f = e.target.files?.[0] ?? null;
                        setQuickDeliverRaw(f);
                        if (f) setQuickDeliverName(f.name);
                      }}
                      className="md:col-span-3 block w-full text-xs text-slate-600 file:mr-2 file:px-2.5 file:py-1.5 file:rounded-lg file:border file:border-slate-300 file:bg-[#F8FBFE] file:text-xs file:font-semibold"
                    />
                    <input
                      type="text"
                      value={quickDeliverName}
                      onChange={(e) => setQuickDeliverName(e.target.value)}
                      placeholder="Deliverable filename (e.g. Final_CV.pdf)"
                      className="md:col-span-3 px-3 py-2 rounded-lg border border-slate-300 font-mono text-xs text-[#0B192C] focus:border-[#00668A] focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={quickDelivering || (!quickDeliverRaw && !quickDeliverName.trim())}
                      className="md:col-span-2 px-4 py-2 rounded-lg bg-[#00668A] text-white text-xs font-semibold hover:bg-[#00516E] disabled:opacity-50 whitespace-nowrap"
                    >
                      {quickDelivering ? 'Publishing...' : 'Publish File'}
                    </button>
                  </div>
                </form>
              )}

              {/* Filters */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { id: 'all' as const, label: `All Files (${allAdminFiles.length})` },
                    {
                      id: 'input' as const,
                      label: `Customer Uploads (${allAdminFiles.filter((f) => f.file.kind === 'input').length})`,
                    },
                    {
                      id: 'deliverable' as const,
                      label: `Deliverables (${allAdminFiles.filter((f) => f.file.kind === 'deliverable').length})`,
                    },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setFileKindFilter(tab.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                        fileKindFilter === tab.id
                          ? 'bg-[#0B192C] text-white'
                          : 'bg-white border border-slate-200 text-slate-600 hover:border-[#00668A]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <label className="relative flex items-center sm:w-64">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
                  <input
                    type="search"
                    value={fileSearch}
                    onChange={(e) => setFileSearch(e.target.value)}
                    placeholder="Search file, customer, order..."
                    className="w-full pl-9 pr-3 py-2 rounded-[10px] bg-white border border-slate-200 text-xs text-[#0B192C] focus:border-[#00668A] focus:outline-none"
                  />
                </label>
              </div>

              {/* Files Table */}
              <div className="bg-white border border-slate-200 rounded-2xl overflow-x-auto">
                {filteredAdminFiles.length === 0 ? (
                  <div className="p-10 text-center text-xs text-slate-500">
                    No files match the current filter.
                  </div>
                ) : (
                  <table className="w-full text-left border-collapse">
                    <thead className="bg-[#F8FBFE] border-b border-slate-200">
                      <tr>
                        <th className="px-5 py-3 text-xs font-semibold text-slate-500">File</th>
                        <th className="px-5 py-3 text-xs font-semibold text-slate-500">Order &amp; Customer</th>
                        <th className="px-5 py-3 text-xs font-semibold text-slate-500">Type</th>
                        <th className="px-5 py-3 text-xs font-semibold text-slate-500">Size</th>
                        <th className="px-5 py-3 text-xs font-semibold text-slate-500 text-right">
                          Action
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                      {filteredAdminFiles.map((row) => (
                        <tr key={`${row.orderId}-${row.file.id}`} className="hover:bg-[#F8FBFE]">
                          <td className="px-5 py-3.5">
                            <div className="flex items-center gap-2 min-w-0">
                              <FileText className="w-4 h-4 text-[#00668A] shrink-0" aria-hidden="true" />
                              <span className="text-xs font-semibold text-[#0B192C] truncate max-w-[220px]">
                                {row.file.name}
                              </span>
                            </div>
                          </td>
                          <td className="px-5 py-3.5">
                            <button
                              type="button"
                              onClick={() => setSelectedOrderId(row.orderId)}
                              className="text-left hover:underline"
                            >
                              <span className="font-mono text-xs font-semibold text-[#00668A] block">
                                {row.orderId}
                              </span>
                              <span className="text-xs text-slate-500">
                                {row.customerName} · {row.serviceTitle}
                              </span>
                            </button>
                          </td>
                          <td className="px-5 py-3.5 whitespace-nowrap">
                            <span
                              className={`text-xs font-semibold ${
                                row.file.kind === 'deliverable'
                                  ? 'text-[#16A34A]'
                                  : 'text-slate-600'
                              }`}
                            >
                              {row.file.kind === 'deliverable' ? 'Deliverable' : 'Customer Upload'}
                            </span>
                          </td>
                          <td className="px-5 py-3.5 text-xs font-mono text-slate-500 tabular-nums whitespace-nowrap">
                            {row.file.sizeLabel}
                          </td>
                          <td className="px-5 py-3.5 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => void downloadOrderFile(row.orderId, row.file)}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-[#00668A] hover:underline"
                            >
                              <Download className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Download</span>
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          )}

          {/* ================================================================
              TAB: REPORTS & ACTIVITY OVERVIEW (PROPOSAL SECTION 10.H)
             ================================================================ */}
          {activeTab === 'reports' && (
            <div className="space-y-6">
              {/* Financial & Order Health KPIs */}
              <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white border border-slate-200 rounded-2xl p-5">
                  <p className="text-xs font-semibold text-slate-500">Collected Revenue</p>
                  <p className="font-display text-3xl font-bold text-[#0B192C] tabular-nums mt-2">
                    {formatNaira(totalRevenue)}
                  </p>
                  <p className="text-xs text-[#16A34A] font-medium mt-1.5 tabular-nums">
                    {receipts.length} verified receipts
                  </p>
                </div>

                <div className="bg-white border border-slate-200 rounded-2xl p-5">
                  <p className="text-xs font-semibold text-slate-500">Outstanding Balances</p>
                  <p className="font-display text-3xl font-bold text-[#0B192C] tabular-nums mt-2">
                    {formatNaira(reportsData.outstandingTotal)}
                  </p>
                  <p className="text-xs text-[#D97706] font-medium mt-1.5">
                    Unpaid quotes &amp; deposit balances
                  </p>
                </div>

                <div className="bg-white border border-slate-200 rounded-2xl p-5">
                  <p className="text-xs font-semibold text-slate-500">Order Completion</p>
                  <p className="font-display text-3xl font-bold text-[#0B192C] tabular-nums mt-2">
                    {reportsData.completedOrders} / {orders.length}
                  </p>
                  <p className="text-xs text-slate-500 font-medium mt-1.5 tabular-nums">
                    {reportsData.awaitingCustomerOrders} awaiting customer ·{' '}
                    {reportsData.declinedOrders} declined
                  </p>
                </div>

                <div className="bg-white border border-slate-200 rounded-2xl p-5">
                  <p className="text-xs font-semibold text-slate-500">Live Integrations</p>
                  <div className="mt-2.5 space-y-1.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-600">Paystack Checkout</span>
                      <span
                        className={`font-semibold ${
                          paystackConfigured ? 'text-[#16A34A]' : 'text-[#D97706]'
                        }`}
                      >
                        {paystackConfigured ? 'Live Key Active' : 'Preview Mode'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-600">Email Alerts</span>
                      <span
                        className={`font-semibold ${
                          emailConfigured ? 'text-[#16A34A]' : 'text-[#D97706]'
                        }`}
                      >
                        {emailConfigured ? 'Resend Active' : 'Add RESEND_API_KEY'}
                      </span>
                    </div>
                  </div>
                </div>
              </section>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* Popular Services Table */}
                <section className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl overflow-hidden">
                  <div className="px-6 py-4 border-b border-slate-200 bg-[#F8FBFE]">
                    <h2 className="font-display text-base font-bold text-[#0B192C]">
                      Popular Services Breakdown
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Order volume and collected revenue per OHIS Cyber Space service.
                    </p>
                  </div>
                  {reportsData.popularServices.length === 0 ? (
                    <div className="p-8 text-center text-xs text-slate-500">
                      Service analytics will populate as orders come in.
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead className="bg-[#F8FBFE]/60 border-b border-slate-200">
                          <tr>
                            <th className="px-5 py-3 text-xs font-semibold text-slate-500">
                              Service
                            </th>
                            <th className="px-5 py-3 text-xs font-semibold text-slate-500 text-right">
                              Orders
                            </th>
                            <th className="px-5 py-3 text-xs font-semibold text-slate-500 text-right">
                              Collected
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-sm">
                          {reportsData.popularServices.map((row) => (
                            <tr key={row.serviceTitle} className="hover:bg-[#F8FBFE]">
                              <td className="px-5 py-3.5 text-xs font-semibold text-[#0B192C]">
                                {row.serviceTitle}
                              </td>
                              <td className="px-5 py-3.5 text-xs font-mono text-right tabular-nums text-slate-700">
                                {row.orderCount}
                              </td>
                              <td className="px-5 py-3.5 text-xs font-mono font-semibold text-right tabular-nums text-[#00668A]">
                                {formatNaira(row.collected)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>

                {/* Recent Business Activity */}
                <section className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl overflow-hidden">
                  <div className="px-6 py-4 border-b border-slate-200 bg-[#F8FBFE]">
                    <h2 className="font-display text-base font-bold text-[#0B192C]">
                      Recent Business Activity
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Latest timeline events across all customer orders.
                    </p>
                  </div>
                  {reportsData.recentActivity.length === 0 ? (
                    <div className="p-8 text-center text-xs text-slate-500">
                      No order activity recorded yet.
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100 max-h-[420px] overflow-y-auto">
                      {reportsData.recentActivity.map((ev) => (
                        <button
                          key={ev.id}
                          type="button"
                          onClick={() => setSelectedOrderId(ev.orderId)}
                          className="w-full text-left px-5 py-3.5 hover:bg-[#F8FBFE] transition-colors"
                        >
                          <div className="flex items-center justify-between gap-2 text-[11px]">
                            <span className="font-mono font-semibold text-[#00668A]">
                              {ev.orderId} · {ev.customerName}
                            </span>
                            <span className="text-slate-400 shrink-0">{ev.timestamp}</span>
                          </div>
                          <p className="text-xs font-semibold text-[#0B192C] mt-1">{ev.title}</p>
                          <p className="text-xs text-slate-600 mt-0.5 line-clamp-2">{ev.detail}</p>
                        </button>
                      ))}
                    </div>
                  )}
                </section>
              </div>
            </div>
          )}

          {/* ================================================================
              TAB 6: BRAND, TEAM & STAFF ONBOARDING
             ================================================================ */}
          {activeTab === 'team' && (
            <div className="space-y-6">
              <BrandLogoManagerCard />

              {/* Owner-Only: Add Staff Member by Email & Specialties */}
              {isOwnerUser && (
                <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
                  <div className="px-6 py-4 border-b border-slate-200 bg-[#F8FBFE] flex items-center justify-between gap-3">
                    <div>
                      <h2 className="font-display text-base font-bold text-[#0B192C] flex items-center gap-2">
                        <UserPlus className="w-4 h-4 text-[#00668A]" aria-hidden="true" />
                        <span>Add Staff Member</span>
                      </h2>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Pre-approve a staff email with their service specialties. Existing accounts
                        are promoted immediately; new members auto-activate the moment they sign in.
                      </p>
                    </div>
                  </div>

                  <form onSubmit={handleInviteStaffSubmit} className="p-6 space-y-5">
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                      <div className="md:col-span-5 space-y-1.5">
                        <label
                          htmlFor="staff-invite-email"
                          className="text-xs font-semibold text-[#0B192C]"
                        >
                          Staff Email Address *
                        </label>
                        <input
                          id="staff-invite-email"
                          type="email"
                          required
                          value={inviteEmail}
                          onChange={(e) => setInviteEmail(e.target.value)}
                          placeholder="e.g. specialist@gmail.com"
                          className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-[#0B192C] focus:border-[#00668A] focus:outline-none"
                        />
                      </div>
                      <div className="md:col-span-4 space-y-1.5">
                        <label
                          htmlFor="staff-invite-name"
                          className="text-xs font-semibold text-[#0B192C]"
                        >
                          Full Name (Optional)
                        </label>
                        <input
                          id="staff-invite-name"
                          type="text"
                          value={inviteName}
                          onChange={(e) => setInviteName(e.target.value)}
                          placeholder="e.g. Chidi Okafor"
                          className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-[#0B192C] focus:border-[#00668A] focus:outline-none"
                        />
                      </div>
                      <div className="md:col-span-3 space-y-1.5">
                        <label
                          htmlFor="staff-invite-role"
                          className="text-xs font-semibold text-[#0B192C]"
                        >
                          Portal Role
                        </label>
                        <select
                          id="staff-invite-role"
                          value={inviteRole}
                          onChange={(e) => setInviteRole(e.target.value as 'staff' | 'owner')}
                          className="w-full px-3 py-2.5 rounded-lg border border-slate-300 bg-white text-sm font-semibold text-[#0B192C] focus:border-[#00668A] focus:outline-none"
                        >
                          <option value="staff">Staff Specialist</option>
                          <option value="owner">Co-Owner</option>
                        </select>
                      </div>
                    </div>

                    <div className="space-y-2.5">
                      <p className="text-xs font-semibold text-[#0B192C]">
                        Assigned Specialties (helps you dispatch matching requests)
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {STAFF_SPECIALTY_PRESETS.map((spec) => {
                          const selected = inviteSpecialties.includes(spec);
                          return (
                            <button
                              key={spec}
                              type="button"
                              onClick={() => toggleInviteSpecialty(spec)}
                              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                                selected
                                  ? 'bg-[#0B192C] border-[#0B192C] text-white'
                                  : 'bg-[#F8FBFE] border-slate-200 text-slate-600 hover:border-[#00668A]'
                              }`}
                            >
                              {spec}
                            </button>
                          );
                        })}
                        {inviteSpecialties
                          .filter((s) => !STAFF_SPECIALTY_PRESETS.includes(s))
                          .map((customSpec) => (
                            <button
                              key={customSpec}
                              type="button"
                              onClick={() => toggleInviteSpecialty(customSpec)}
                              className="px-3 py-1.5 rounded-lg text-xs font-semibold border bg-[#00668A] border-[#00668A] text-white"
                            >
                              {customSpec} ×
                            </button>
                          ))}
                      </div>
                      <div className="flex items-center gap-2 max-w-md pt-1">
                        <input
                          type="text"
                          value={customSpecialtyInput}
                          onChange={(e) => setCustomSpecialtyInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleAddCustomSpecialty();
                            }
                          }}
                          placeholder="Add custom specialty (e.g. JAMB & Post-UTME)..."
                          className="flex-1 px-3 py-2 rounded-lg border border-slate-200 text-xs text-[#0B192C] focus:border-[#00668A] focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={handleAddCustomSpecialty}
                          className="px-3 py-2 rounded-lg border border-slate-200 bg-[#F8FBFE] text-xs font-semibold text-[#0B192C] hover:border-[#00668A]"
                        >
                          Add Tag
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
                      <p className="text-xs text-slate-500">
                        Staff see orders assigned to them plus the Unassigned Queue where they can
                        claim open requests.
                      </p>
                      <button
                        type="submit"
                        disabled={invitingStaff || !inviteEmail.trim()}
                        className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#00668A] text-white text-xs font-semibold hover:bg-[#00516E] disabled:opacity-55"
                      >
                        <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{invitingStaff ? 'Saving...' : 'Add / Pre-Approve Staff'}</span>
                      </button>
                    </div>
                  </form>

                  {/* Pending Staff Invites */}
                  {staffInvites.length > 0 && (
                    <div className="border-t border-slate-200 bg-[#F8FBFE]/70 px-6 py-4 space-y-3">
                      <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                        Pending Staff Invites ({staffInvites.length})
                      </p>
                      <div className="divide-y divide-slate-200/80 rounded-xl border border-slate-200 bg-white overflow-hidden">
                        {staffInvites.map((inv) => (
                          <div
                            key={inv.id}
                            className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-[#0B192C] truncate">
                                {inv.fullName ? `${inv.fullName} · ` : ''}
                                <span className="font-mono text-xs text-[#00668A]">
                                  {inv.email}
                                </span>
                              </p>
                              <p className="text-xs text-slate-500 mt-0.5">
                                Role: <strong className="capitalize">{inv.role}</strong>
                                {inv.specialties.length > 0
                                  ? ` · Specialties: ${inv.specialties.join(', ')}`
                                  : ''}{' '}
                                · Invited {inv.createdAt}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => void adminRevokeStaffInvite(inv.id)}
                              className="px-3 py-1.5 rounded-lg border border-red-200 bg-red-50 text-xs font-semibold text-red-700 hover:bg-red-100 self-start sm:self-center shrink-0"
                            >
                              Revoke Invite
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </section>
              )}

              <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-200 bg-[#F8FBFE]">
                  <h2 className="font-display text-base font-bold text-[#0B192C]">
                    Registered Accounts &amp; Roles
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Manage active Owners, Staff specialists, their specialties, and regular
                    Customers.
                  </p>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead className="bg-[#F8FBFE]/60 border-b border-slate-200">
                      <tr>
                        <th className="px-5 py-3 text-xs font-semibold text-slate-500">Name</th>
                        <th className="px-5 py-3 text-xs font-semibold text-slate-500">Email</th>
                        <th className="px-5 py-3 text-xs font-semibold text-slate-500">Role</th>
                        <th className="px-5 py-3 text-xs font-semibold text-slate-500">
                          Specialties &amp; Workload
                        </th>
                        <th className="px-5 py-3 text-xs font-semibold text-slate-500 text-right">
                          Access Control
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                      {teamMembers.map((member) => {
                        const isSelf = member.clerkUserId === currentUserProfile?.clerkUserId;
                        const locked = isSelf || member.isProtectedOwner || !isOwnerRole;
                        const isTeamStaffOrOwner =
                          member.role === 'staff' || member.role === 'owner';
                        const activeLoad =
                          assignableStaffMembers.find((s) => s.clerkUserId === member.clerkUserId)
                            ?.activeCount ?? 0;
                        const isEditingSpec = editingMemberSpecId === member.clerkUserId;
                        return (
                          <tr key={member.clerkUserId} className="hover:bg-[#F8FBFE]">
                            <td className="px-5 py-3.5 font-semibold text-[#0B192C] whitespace-nowrap">
                              {member.fullName}
                            </td>
                            <td className="px-5 py-3.5 text-xs text-slate-600 whitespace-nowrap">
                              {member.email}
                            </td>
                            <td className="px-5 py-3.5 whitespace-nowrap">
                              <span
                                className={`text-xs font-semibold capitalize ${
                                  member.role === 'owner'
                                    ? 'text-[#00668A]'
                                    : member.role === 'staff'
                                    ? 'text-[#16A34A]'
                                    : 'text-slate-500'
                                }`}
                              >
                                {member.role}
                                {member.isProtectedOwner ? ' · Primary' : ''}
                              </span>
                            </td>
                            <td className="px-5 py-3.5">
                              {isTeamStaffOrOwner ? (
                                isEditingSpec ? (
                                  <div className="space-y-2 min-w-[220px]">
                                    <div className="flex flex-wrap gap-1">
                                      {STAFF_SPECIALTY_PRESETS.map((spec) => {
                                        const active = editingMemberSpecs.includes(spec);
                                        return (
                                          <button
                                            key={spec}
                                            type="button"
                                            onClick={() =>
                                              setEditingMemberSpecs((prev) =>
                                                prev.includes(spec)
                                                  ? prev.filter((s) => s !== spec)
                                                  : [...prev, spec]
                                              )
                                            }
                                            className={`px-2 py-1 rounded text-[11px] font-semibold border ${
                                              active
                                                ? 'bg-[#0B192C] border-[#0B192C] text-white'
                                                : 'bg-white border-slate-200 text-slate-600'
                                            }`}
                                          >
                                            {spec}
                                          </button>
                                        );
                                      })}
                                    </div>
                                    <div className="flex items-center gap-2">
                                      <button
                                        type="button"
                                        onClick={async () => {
                                          await adminUpdateMemberSpecialties(
                                            member.clerkUserId,
                                            editingMemberSpecs
                                          );
                                          setEditingMemberSpecId(null);
                                        }}
                                        className="px-2.5 py-1 rounded bg-[#00668A] text-white text-[11px] font-semibold"
                                      >
                                        Save
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setEditingMemberSpecId(null)}
                                        className="px-2 py-1 rounded text-[11px] text-slate-500 hover:bg-slate-100"
                                      >
                                        Cancel
                                      </button>
                                    </div>
                                  </div>
                                ) : (
                                  <div className="flex flex-wrap items-center gap-2 text-xs">
                                    <span className="font-mono text-[11px] text-[#00668A] tabular-nums">
                                      {activeLoad} active
                                    </span>
                                    <span className="text-slate-300" aria-hidden="true">
                                      ·
                                    </span>
                                    <span className="text-slate-600">
                                      {member.specialties && member.specialties.length > 0
                                        ? member.specialties.join(', ')
                                        : 'General Support'}
                                    </span>
                                    {isOwnerUser && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setEditingMemberSpecId(member.clerkUserId);
                                          setEditingMemberSpecs(member.specialties ?? []);
                                        }}
                                        className="text-[11px] font-semibold text-[#00668A] hover:underline"
                                      >
                                        Edit
                                      </button>
                                    )}
                                  </div>
                                )
                              ) : (
                                <span className="text-xs text-slate-400">Customer account</span>
                              )}
                            </td>
                            <td className="px-5 py-3.5 text-right whitespace-nowrap">
                              {locked ? (
                                <span className="text-xs text-slate-400">
                                  {isSelf ? 'Current account' : 'Protected'}
                                </span>
                              ) : (
                                <select
                                  aria-label={`Change role for ${member.fullName}`}
                                  value={member.role}
                                  onChange={(e) =>
                                    void adminUpdateMemberRole(
                                      member.clerkUserId,
                                      e.target.value as UserRole
                                    )
                                  }
                                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-[#0B192C] focus:border-[#00668A] focus:outline-none"
                                >
                                  <option value="customer">Customer</option>
                                  <option value="staff">Staff</option>
                                  <option value="owner">Owner</option>
                                </select>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </section>

              {isOwnerUser && (
                <section className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h2 className="font-display text-base font-bold text-[#0B192C]">
                        Paystack Live Checkout &amp; Webhook Readiness
                      </h2>
                      <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                        Managed securely via <span className="font-mono text-[#00668A]">PAYSTACK_SECRET_KEY</span> in Vercel Environment Variables — paste your live key from your phone, redeploy, then tap verify below.
                      </p>
                    </div>
                    <span
                      className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold ${
                        paystackCheckResult
                          ? paystackCheckResult.connected
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-amber-50 text-amber-800 border border-amber-200'
                          : paystackConfigured
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-amber-50 text-amber-800 border border-amber-200'
                      }`}
                    >
                      {paystackCheckResult
                        ? paystackCheckResult.connected
                          ? paystackCheckResult.mode === 'live'
                            ? 'Live Paystack Verified'
                            : 'Test Key Verified'
                          : paystackCheckResult.mode === 'unconfigured'
                          ? 'Not Set in Vercel'
                          : 'Key Check Failed'
                        : paystackConfigured
                        ? 'Key Detected'
                        : 'Preview Mode'}
                    </span>
                  </div>

                  <div className="rounded-xl bg-[#F4FAFF] border border-sky-200 p-3.5 space-y-1.5">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#0369A1]">
                      Paystack Webhook URL (Paste in Paystack Dashboard → API Keys &amp; Webhooks)
                    </p>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <code className="text-xs font-mono text-[#0B1F3A] break-all">
                        {paystackCheckResult?.webhookUrl || defaultPaystackWebhookUrl}
                      </code>
                      <button
                        type="button"
                        onClick={handleCopyWebhookUrl}
                        className="px-3 py-1.5 rounded-lg border border-sky-300 bg-white text-xs font-semibold text-[#0B1F3A] hover:border-[#0369A1] shrink-0"
                      >
                        {webhookCopied ? 'Copied!' : 'Copy Webhook URL'}
                      </button>
                    </div>
                  </div>

                  {paystackCheckResult && (
                    <div
                      className={`rounded-xl px-4 py-3 text-xs font-medium border ${
                        paystackCheckResult.connected
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                          : 'bg-amber-50 border-amber-200 text-amber-900'
                      }`}
                    >
                      {paystackCheckResult.message}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <p className="text-xs text-slate-500">
                      Supports Debit Cards, Bank Transfer, USSD, and Mobile Money with automatic receipt verification.
                    </p>
                    <button
                      type="button"
                      onClick={() => void handleTestPaystackConnection()}
                      disabled={paystackTesting}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0B1F3A] text-white text-xs font-semibold hover:bg-[#132E54] disabled:opacity-55 transition-colors"
                    >
                      <span>{paystackTesting ? 'Verifying...' : 'Test Paystack Connection'}</span>
                    </button>
                  </div>
                </section>
              )}

              <section className="bg-white border border-slate-200 rounded-2xl p-6 space-y-2">
                <h2 className="font-display text-base font-bold text-[#0B192C]">
                  Primary Owner Handover
                </h2>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Owner privileges are enforced server-side from your{' '}
                  <span className="font-mono text-xs bg-[#F0F9FF] text-[#00668A] px-1.5 py-0.5 rounded">
                    OWNER_EMAILS
                  </span>{' '}
                  environment variable (currently configured for{' '}
                  <span className="font-mono text-xs text-[#0B192C]">mularn622@gmail.com</span> and{' '}
                  <span className="font-mono text-xs text-[#0B192C]">ohisemmy14@gmail.com</span>).
                  To update primary owners anytime, edit{' '}
                  <span className="font-mono text-xs">OWNER_EMAILS</span> in Settings &gt; Secrets —
                  no code edits required.
                </p>
              </section>
            </div>
          )}
        </main>
      </div>

      {/* Modals & Drawers */}
      {selectedOrder && (
        <OrderDetailDrawer
          order={selectedOrder}
          isOwner={isOwnerUser}
          currentUserId={currentUserProfile?.clerkUserId}
          staffMembers={assignableStaffMembers}
          onClose={() => setSelectedOrderId(null)}
          onAssignOrder={adminAssignOrder}
          onClaimOrder={adminClaimOrder}
          onOpenOrderChat={handleOpenOrderChat}
          onIssueQuote={adminIssueQuote}
          onApproveOrder={adminApproveOrder}
          onDeclineOrder={adminDeclineOrder}
          onRequestMoreInfo={adminRequestMoreInfo}
          onSetStage={adminSetOrderStage}
          onUploadDeliverable={(orderId, name, rawFile) =>
            adminAdvanceStage(orderId, name, rawFile)
          }
          onDownloadFile={downloadOrderFile}
          onSendReminder={adminSendReminder}
        />
      )}

      {serviceModalOpen && isOwnerUser && (
        <ServiceEditorModal
          initialService={editingService}
          categories={categories}
          defaultCategory={serviceModalDefaultCategory}
          onClose={() => {
            setServiceModalOpen(false);
            setEditingService(null);
            setServiceModalDefaultCategory(undefined);
          }}
          onSave={handleSaveService}
          onOpenNewCategory={() => {
            setEditingCategory(null);
            setCategoryModalOpen(true);
          }}
        />
      )}

      {categoryModalOpen && isOwnerUser && (
        <CategoryEditorModal
          initialCategory={editingCategory}
          onClose={() => {
            setCategoryModalOpen(false);
            setEditingCategory(null);
          }}
          onCreate={adminCreateCategory}
          onUpdate={adminUpdateCategory}
        />
      )}

      {bulkImportOpen && isOwnerUser && (
        <BulkImportModal
          existingCategories={categories}
          existingServices={services}
          defaultCategory={bulkImportDefaultCategory}
          onClose={() => {
            setBulkImportOpen(false);
            setBulkImportDefaultCategory(undefined);
          }}
          onImport={adminBulkImportCatalogue}
        />
      )}
    </div>
  );
}
