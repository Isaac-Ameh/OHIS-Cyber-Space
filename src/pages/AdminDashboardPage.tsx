import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ClipboardList,
  Headset,
  LayoutDashboard,
  Menu,
  Plus,
  ShieldCheck,
  Tag,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatNaira } from '../data/seed';
import type { OrderItem, QuoteMode, ServiceCategory } from '../data/types';

export function AdminDashboardPage() {
  const {
    orders,
    services,
    receipts,
    escalations,
    navigate,
    adminIssueQuote,
    adminAdvanceStage,
    adminSendReminder,
    adminAddService,
    adminUpdateServicePrice,
    adminResolveEscalation,
  } = useApp();

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [queueFilter, setQueueFilter] = useState('');
  const [activeSection, setActiveSection] = useState<'overview' | 'orders-queue' | 'pricing' | 'escalations'>('overview');

  // Modals
  const [quoteOrder, setQuoteOrder] = useState<OrderItem | null>(null);
  const [quoteAmount, setQuoteAmount] = useState('45000');
  const [quoteNote, setQuoteNote] = useState('');

  const [deliverOrder, setDeliverOrder] = useState<OrderItem | null>(null);
  const [deliverFileName, setDeliverFileName] = useState('');

  const [addServiceOpen, setAddServiceOpen] = useState(false);
  const [newSvcName, setNewSvcName] = useState('');
  const [newSvcSubtitle, setNewSvcSubtitle] = useState('');
  const [newSvcCategory, setNewSvcCategory] = useState<ServiceCategory>('Typing & Documents');
  const [newSvcPrice, setNewSvcPrice] = useState('5000');
  const [newSvcTurnaround, setNewSvcTurnaround] = useState('24h Turnaround');
  const [newSvcMode, setNewSvcMode] = useState<QuoteMode>('Automatic');

  const [editingPriceId, setEditingPriceId] = useState<string | null>(null);
  const [editingPriceVal, setEditingPriceVal] = useState('');

  const openEscalations = escalations.filter((e) => e.status === 'Open');
  const pendingReviewOrders = orders.filter((o) => o.stageIndex <= 2);
  const ongoingOrders = orders.filter((o) => o.stageIndex < 10);
  const monthlyRevenue = 268500 + receipts.reduce((sum, r) => sum + r.amount, 0);

  const filteredQueue = useMemo(() => {
    const q = queueFilter.trim().toLowerCase();
    if (!q) return orders;
    return orders.filter(
      (o) =>
        o.id.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.serviceTitle.toLowerCase().includes(q)
    );
  }, [orders, queueFilter]);

  const scrollTo = (id: 'overview' | 'orders-queue' | 'pricing' | 'escalations') => {
    setActiveSection(id);
    setDrawerOpen(false);
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleIssueQuoteSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quoteOrder) return;
    const parsed = Math.max(500, Number(quoteAmount.replace(/[^0-9]/g, '')) || 0);
    adminIssueQuote(quoteOrder.id, parsed, quoteNote.trim() || undefined);
    setQuoteOrder(null);
    setQuoteNote('');
  };

  const handleDeliverSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!deliverOrder) return;
    const name =
      deliverFileName.trim() ||
      `${deliverOrder.id}_Deliverable_Final.pdf`;
    adminAdvanceStage(deliverOrder.id, name);
    setDeliverOrder(null);
    setDeliverFileName('');
  };

  const handleAddServiceSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSvcName.trim()) return;
    const basePrice = Math.max(500, Number(newSvcPrice.replace(/[^0-9]/g, '')) || 5000);
    adminAddService({
      name: newSvcName.trim(),
      shortSubtitle: newSvcSubtitle.trim() || 'Online digital service',
      category: newSvcCategory,
      quoteMode: newSvcMode,
      turnaround: newSvcTurnaround,
      turnaroundHours: 24,
      basePrice,
      expressFee: Math.round(basePrice * 0.4),
      expressLabel: 'Express Priority Delivery',
      description: `Fast, professionally handled ${newSvcName.trim().toLowerCase()} delivered directly in your OHIS Cyber Space portal.`,
      included: [
        { title: 'Verified Quality Check', detail: 'Reviewed by our specialist team before delivery.' },
        { title: 'Digital Portal Delivery', detail: 'Download completed files securely from your order page.' },
      ],
      requiredDocs: ['Brief description and any supporting reference files'],
      addons: [],
      iconKey: 'description',
    });
    setAddServiceOpen(false);
    setNewSvcName('');
    setNewSvcSubtitle('');
  };

  const statusTone = (label: string) => {
    if (label === 'Completed') return 'text-success font-semibold';
    if (label === 'Awaiting Payment' || label === 'Under Review') return 'text-warning font-semibold';
    return 'text-primary font-semibold';
  };

  const sidebarContent = (
    <div className="flex flex-col justify-between h-full p-5">
      <div className="flex flex-col gap-6">
        <div className="flex items-center justify-between px-2">
          <button
            type="button"
            onClick={() => navigate('home')}
            className="flex items-center gap-2.5 text-left"
          >
            <span className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-primary text-on-primary shrink-0">
              <ShieldCheck className="w-5 h-5" aria-hidden="true" />
            </span>
            <div className="flex flex-col">
              <span className="font-headline text-base font-bold text-on-surface leading-none whitespace-nowrap">
                OHIS Cyber Space Admin
              </span>
              <span className="text-xs font-medium text-primary leading-none mt-1">
                Owner Console
              </span>
            </div>
          </button>
          <button
            type="button"
            aria-label="Close admin menu"
            onClick={() => setDrawerOpen(false)}
            className="lg:hidden p-1.5 rounded-lg text-on-surface-variant hover:bg-surface-container"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav aria-label="Admin Navigation" className="flex flex-col gap-1">
          {[
            { id: 'overview' as const, label: 'Business Overview', Icon: LayoutDashboard },
            {
              id: 'orders-queue' as const,
              label: 'Order Queue',
              Icon: ClipboardList,
              count: ongoingOrders.length,
            },
            { id: 'pricing' as const, label: 'Services & Pricing', Icon: Tag },
            {
              id: 'escalations' as const,
              label: 'AI Escalations',
              Icon: Headset,
              count: openEscalations.length,
            },
          ].map(({ id, label, Icon, count }) => {
            const active = activeSection === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => scrollTo(id)}
                className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-[10px] text-sm font-semibold whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-secondary-container text-on-secondary-container'
                    : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{label}</span>
                </span>
                {count !== undefined && count > 0 && (
                  <span
                    className={`text-xs font-semibold tabular-nums ${
                      id === 'escalations' ? 'text-warning' : 'text-primary'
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

      <div className="flex flex-col gap-3 pt-6">
        <div className="p-3 rounded-xl bg-surface-container border border-outline-variant">
          <p className="text-xs font-semibold text-on-surface">Staff Access</p>
          <p className="text-xs text-on-surface-variant mt-0.5">
            Owner Mode · Add staff roles anytime
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('customer-dashboard')}
          className="w-full text-left px-3 py-2 rounded-[10px] text-xs font-semibold text-primary hover:bg-surface-container transition-colors"
        >
          View Customer Portal
        </button>
        <button
          type="button"
          onClick={() => navigate('home')}
          className="w-full flex items-center gap-2 px-3 py-2 rounded-[10px] text-sm text-on-surface-variant hover:bg-surface-container transition-colors"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Public Website</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-surface-container-low text-on-surface">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-64 shrink-0 min-h-screen bg-surface border-r border-outline-variant flex-col sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-brand-ink/40"
            onClick={() => setDrawerOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-50 w-72 max-w-[85vw] bg-surface h-full border-r border-outline-variant shadow-xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 bg-surface border-b border-outline-variant h-16 px-4 sm:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label="Open admin menu"
              onClick={() => setDrawerOpen(true)}
              className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-[10px] border border-outline-variant text-on-surface shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="text-lg font-semibold text-on-surface truncate">
              OHIS Cyber Space Administration Dashboard
            </h1>
          </div>

          <button
            type="button"
            onClick={() => setAddServiceOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[10px] bg-primary text-on-primary text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 hover:opacity-90 transition-opacity"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Add Service</span>
          </button>
        </header>

        <main className="flex-1 p-4 sm:p-8 max-w-6xl w-full mx-auto flex flex-col gap-8">
          {/* KPIs */}
          <section id="overview" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-surface-container-lowest border border-outline-variant rounded-2xl p-5 flex flex-col gap-1.5">
              <span className="text-xs font-semibold text-on-surface-variant">
                New Requests Today
              </span>
              <p className="font-headline text-4xl font-bold text-on-surface tabular-nums">
                {orders.length + 2}
              </p>
              <span className="text-xs font-medium text-primary tabular-nums">
                {pendingReviewOrders.length} awaiting owner quote
              </span>
            </div>

            <div className="bg-surface-container-lowest border border-outline-variant rounded-2xl p-5 flex flex-col gap-1.5">
              <span className="text-xs font-semibold text-on-surface-variant">
                Ongoing Orders
              </span>
              <p className="font-headline text-4xl font-bold text-on-surface tabular-nums">
                {ongoingOrders.length}
              </p>
              <span className="text-xs text-on-surface-variant tabular-nums">
                {ongoingOrders.filter((o) => o.stageIndex >= 5).length} actively in work
              </span>
            </div>

            <div className="bg-surface-container-lowest border border-outline-variant rounded-2xl p-5 flex flex-col gap-1.5">
              <span className="text-xs font-semibold text-on-surface-variant">
                Revenue (This Month)
              </span>
              <p className="font-headline text-4xl font-bold text-on-surface tabular-nums">
                {formatNaira(monthlyRevenue)}
              </p>
              <span className="text-xs font-semibold text-success">+18% vs last month</span>
            </div>

            <div className="bg-surface-container-lowest border border-outline-variant rounded-2xl p-5 flex flex-col gap-1.5">
              <span className="text-xs font-semibold text-on-surface-variant">
                AI Escalations
              </span>
              <p className="font-headline text-4xl font-bold text-on-surface tabular-nums">
                {openEscalations.length}
              </p>
              <span className="text-xs font-semibold text-warning">
                {openEscalations.length > 0 ? 'Needs owner review' : 'All resolved'}
              </span>
            </div>
          </section>

          {/* Order Queue */}
          <section id="orders-queue" className="flex flex-col gap-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h2 className="font-headline text-2xl font-semibold text-on-surface">
                Incoming Requests &amp; Order Queue
              </h2>
              <input
                type="search"
                value={queueFilter}
                onChange={(e) => setQueueFilter(e.target.value)}
                placeholder="Filter by Order ID or customer..."
                className="sm:w-72 px-3.5 py-2 rounded-[10px] bg-surface-container-lowest border border-outline-variant text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-brand-sky/30"
              />
            </div>

            <div className="bg-surface-container-lowest border border-outline-variant rounded-2xl overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead className="bg-surface-container-low border-b border-outline-variant">
                  <tr>
                    <th className="px-5 py-3.5 text-xs font-semibold text-on-surface-variant whitespace-nowrap">
                      Order ID
                    </th>
                    <th className="px-5 py-3.5 text-xs font-semibold text-on-surface-variant whitespace-nowrap">
                      Customer
                    </th>
                    <th className="px-5 py-3.5 text-xs font-semibold text-on-surface-variant whitespace-nowrap">
                      Service
                    </th>
                    <th className="px-5 py-3.5 text-xs font-semibold text-on-surface-variant whitespace-nowrap text-right">
                      Quote
                    </th>
                    <th className="px-5 py-3.5 text-xs font-semibold text-on-surface-variant whitespace-nowrap">
                      Stage
                    </th>
                    <th className="px-5 py-3.5 text-xs font-semibold text-on-surface-variant whitespace-nowrap">
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-surface-variant text-sm">
                  {filteredQueue.map((order) => (
                    <tr key={order.id} className="hover:bg-surface-container/50 transition-colors">
                      <td className="px-5 py-4 font-mono text-[13px] whitespace-nowrap">
                        {order.id}
                      </td>
                      <td className="px-5 py-4 whitespace-nowrap">{order.customerName}</td>
                      <td className="px-5 py-4 whitespace-nowrap">{order.serviceTitle}</td>
                      <td className="px-5 py-4 tabular-nums text-right whitespace-nowrap">
                        {order.amount !== null ? formatNaira(order.amount) : 'Pending'}
                      </td>
                      <td className={`px-5 py-4 text-xs whitespace-nowrap ${statusTone(order.statusLabel)}`}>
                        {order.statusLabel}
                      </td>
                      <td className="px-5 py-4 whitespace-nowrap">
                        {order.amount === null || order.stageIndex <= 2 ? (
                          <button
                            type="button"
                            onClick={() => {
                              setQuoteOrder(order);
                              setQuoteAmount(String(order.amount ?? 35000));
                            }}
                            className="px-3 py-1.5 rounded-[10px] bg-primary text-on-primary text-xs font-semibold hover:opacity-90"
                          >
                            Issue Quote
                          </button>
                        ) : order.statusLabel === 'Awaiting Payment' ? (
                          <button
                            type="button"
                            onClick={() => adminSendReminder(order.id)}
                            className="px-3 py-1.5 rounded-[10px] bg-surface-container-low text-on-surface border border-outline-variant text-xs font-semibold hover:border-brand-sky"
                          >
                            Send Reminder
                          </button>
                        ) : order.stageIndex === 10 ? (
                          <button
                            type="button"
                            onClick={() => navigate('order-tracking', { orderId: order.id })}
                            className="text-xs font-semibold text-primary hover:underline"
                          >
                            View Order
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setDeliverOrder(order);
                              setDeliverFileName(`${order.id}_Final_Deliverable.pdf`);
                            }}
                            className="px-3 py-1.5 rounded-[10px] bg-surface-container text-primary border border-outline-variant text-xs font-semibold hover:bg-secondary-container"
                          >
                            Upload Deliverable
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Bottom Split: Pricing Rules & Escalations */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <section
              id="pricing"
              className="lg:col-span-6 bg-surface-container-lowest border border-outline-variant rounded-2xl p-6 flex flex-col gap-4"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-lg font-semibold text-on-surface">
                  Pricing &amp; Quotation Rules
                </h2>
                <span className="text-xs font-semibold text-primary whitespace-nowrap">
                  Auto-Quote Engine
                </span>
              </div>

              <div className="divide-y divide-surface-variant text-sm">
                {services.slice(0, 5).map((srv) => {
                  const isEditing = editingPriceId === srv.id;
                  return (
                    <div key={srv.id} className="py-3 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-on-surface truncate">{srv.name}</p>
                        <p className="text-xs text-on-surface-variant">
                          {srv.quoteMode === 'Owner Quote'
                            ? 'Requires owner approval'
                            : `${srv.quoteMode} quotation · Express +${formatNaira(srv.expressFee)}`}
                        </p>
                      </div>

                      {isEditing ? (
                        <form
                          className="flex items-center gap-1.5 shrink-0"
                          onSubmit={(e) => {
                            e.preventDefault();
                            const n = Number(editingPriceVal.replace(/[^0-9]/g, ''));
                            if (n >= 500) adminUpdateServicePrice(srv.id, n);
                            setEditingPriceId(null);
                          }}
                        >
                          <input
                            type="number"
                            min={500}
                            step={500}
                            value={editingPriceVal}
                            onChange={(e) => setEditingPriceVal(e.target.value)}
                            className="w-24 px-2 py-1 rounded-md border border-brand-sky text-xs tabular-nums focus:outline-none"
                          />
                          <button
                            type="submit"
                            className="px-2.5 py-1 rounded-md bg-primary text-on-primary text-xs font-semibold"
                          >
                            Save
                          </button>
                        </form>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingPriceId(srv.id);
                            setEditingPriceVal(String(srv.basePrice));
                          }}
                          className="text-sm font-semibold text-primary tabular-nums hover:underline whitespace-nowrap shrink-0"
                        >
                          {srv.quoteMode === 'Owner Quote'
                            ? `From ${formatNaira(srv.basePrice)}`
                            : formatNaira(srv.basePrice)}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>

            <section
              id="escalations"
              className="lg:col-span-6 bg-surface-container-lowest border border-outline-variant rounded-2xl p-6 flex flex-col gap-4"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-lg font-semibold text-on-surface">AI Support Escalations</h2>
                <span className="text-xs font-semibold text-primary tabular-nums">
                  {openEscalations.length} Open
                </span>
              </div>

              <div className="flex flex-col gap-3">
                {escalations.map((esc) => (
                  <div
                    key={esc.id}
                    className={`p-4 rounded-xl border flex items-start justify-between gap-3 ${
                      esc.status === 'Open'
                        ? 'bg-surface-container border-outline-variant'
                        : 'bg-surface-container-low border-surface-variant opacity-75'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-on-surface">
                        {esc.customerName} · {esc.topic}
                      </p>
                      <p className="text-xs text-on-surface-variant mt-0.5 leading-relaxed">
                        {esc.summary}
                      </p>
                      <p className="text-[11px] text-on-surface-variant mt-1">
                        {esc.status} · {esc.createdAt}
                      </p>
                    </div>
                    <div className="flex flex-col gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => navigate('messaging', { threadId: esc.threadId })}
                        className="px-3 py-1.5 rounded-[10px] bg-primary text-on-primary text-xs font-semibold hover:opacity-90"
                      >
                        Reply
                      </button>
                      {esc.status === 'Open' && (
                        <button
                          type="button"
                          onClick={() => adminResolveEscalation(esc.id)}
                          className="px-3 py-1 rounded-[10px] border border-outline-variant text-on-surface-variant text-[11px] font-semibold hover:text-on-surface"
                        >
                          Resolve
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </main>
      </div>

      {/* Issue Quote Modal */}
      {quoteOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-brand-ink/45 p-4">
          <form
            onSubmit={handleIssueQuoteSubmit}
            className="w-full max-w-md bg-surface rounded-2xl border border-outline-variant p-6 flex flex-col gap-4 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-headline text-xl font-bold text-on-surface">
                Issue Quotation · {quoteOrder.id}
              </h3>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setQuoteOrder(null)}
                className="p-1 text-on-surface-variant hover:text-on-surface"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-sm text-on-surface-variant">
              {quoteOrder.customerName} — {quoteOrder.serviceTitle}
            </p>
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-semibold text-on-surface">Quote Amount (₦)</span>
              <input
                type="number"
                min={500}
                step={500}
                value={quoteAmount}
                onChange={(e) => setQuoteAmount(e.target.value)}
                required
                className="px-3.5 py-2.5 rounded-[10px] border border-outline-variant font-mono text-sm focus:border-primary focus:outline-none"
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-semibold text-on-surface">Line Item Description</span>
              <input
                type="text"
                value={quoteNote}
                onChange={(e) => setQuoteNote(e.target.value)}
                placeholder="e.g. Responsive landing page + WhatsApp integration"
                className="px-3.5 py-2.5 rounded-[10px] border border-outline-variant text-sm focus:border-primary focus:outline-none"
              />
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setQuoteOrder(null)}
                className="px-4 py-2 rounded-[10px] border border-outline-variant text-sm font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-[10px] bg-primary text-on-primary text-sm font-semibold hover:opacity-90"
              >
                Send Quote
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Upload Deliverable Modal */}
      {deliverOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-brand-ink/45 p-4">
          <form
            onSubmit={handleDeliverSubmit}
            className="w-full max-w-md bg-surface rounded-2xl border border-outline-variant p-6 flex flex-col gap-4 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-headline text-xl font-bold text-on-surface">
                Upload Deliverable
              </h3>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setDeliverOrder(null)}
                className="p-1 text-on-surface-variant hover:text-on-surface"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-sm text-on-surface-variant">
              Move <span className="font-mono">{deliverOrder.id}</span> to Awaiting Customer Review and attach the completed file name.
            </p>
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-semibold text-on-surface">Deliverable File Name</span>
              <input
                type="text"
                value={deliverFileName}
                onChange={(e) => setDeliverFileName(e.target.value)}
                required
                className="px-3.5 py-2.5 rounded-[10px] border border-outline-variant font-mono text-sm focus:border-primary focus:outline-none"
              />
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeliverOrder(null)}
                className="px-4 py-2 rounded-[10px] border border-outline-variant text-sm font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-[10px] bg-primary text-on-primary text-sm font-semibold hover:opacity-90"
              >
                Publish for Review
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Add Service Modal */}
      {addServiceOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-brand-ink/45 p-4">
          <form
            onSubmit={handleAddServiceSubmit}
            className="w-full max-w-lg bg-surface rounded-2xl border border-outline-variant p-6 flex flex-col gap-4 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-headline text-xl font-bold text-on-surface">
                Add New Service
              </h3>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setAddServiceOpen(false)}
                className="p-1 text-on-surface-variant hover:text-on-surface"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="sm:col-span-2 flex flex-col gap-1">
                <span className="text-xs font-semibold text-on-surface">Service Name</span>
                <input
                  type="text"
                  required
                  value={newSvcName}
                  onChange={(e) => setNewSvcName(e.target.value)}
                  placeholder="e.g. Scholarship Essay Editing"
                  className="px-3.5 py-2 rounded-[10px] border border-outline-variant text-sm focus:border-primary focus:outline-none"
                />
              </label>

              <label className="sm:col-span-2 flex flex-col gap-1">
                <span className="text-xs font-semibold text-on-surface">Short Subtitle</span>
                <input
                  type="text"
                  value={newSvcSubtitle}
                  onChange={(e) => setNewSvcSubtitle(e.target.value)}
                  placeholder="e.g. Grammar, tone & structure polish"
                  className="px-3.5 py-2 rounded-[10px] border border-outline-variant text-sm focus:border-primary focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-xs font-semibold text-on-surface">Category</span>
                <select
                  value={newSvcCategory}
                  onChange={(e) => setNewSvcCategory(e.target.value as ServiceCategory)}
                  className="px-3 py-2 rounded-[10px] border border-outline-variant text-sm focus:border-primary focus:outline-none"
                >
                  <option>School &amp; Educational</option>
                  <option>Online Applications</option>
                  <option>Typing &amp; Documents</option>
                  <option>Graphics &amp; Design</option>
                  <option>Web &amp; Technology</option>
                  <option>Data &amp; Research</option>
                  <option>Computer Assistance</option>
                  <option>Other Digital Services</option>
                </select>
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-xs font-semibold text-on-surface">Quote Mode</span>
                <select
                  value={newSvcMode}
                  onChange={(e) => setNewSvcMode(e.target.value as QuoteMode)}
                  className="px-3 py-2 rounded-[10px] border border-outline-variant text-sm focus:border-primary focus:outline-none"
                >
                  <option value="Automatic">Automatic</option>
                  <option value="Per-Page">Per-Page</option>
                  <option value="Owner Quote">Owner Quote</option>
                </select>
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-xs font-semibold text-on-surface">Base Price (₦)</span>
                <input
                  type="number"
                  min={500}
                  step={500}
                  required
                  value={newSvcPrice}
                  onChange={(e) => setNewSvcPrice(e.target.value)}
                  className="px-3.5 py-2 rounded-[10px] border border-outline-variant font-mono text-sm focus:border-primary focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-xs font-semibold text-on-surface">Turnaround</span>
                <input
                  type="text"
                  value={newSvcTurnaround}
                  onChange={(e) => setNewSvcTurnaround(e.target.value)}
                  className="px-3.5 py-2 rounded-[10px] border border-outline-variant text-sm focus:border-primary focus:outline-none"
                />
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setAddServiceOpen(false)}
                className="px-4 py-2 rounded-[10px] border border-outline-variant text-sm font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-[10px] bg-primary text-on-primary text-sm font-semibold hover:opacity-90"
              >
                Add to Catalogue
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
