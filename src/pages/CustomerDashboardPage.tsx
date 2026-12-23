import { useMemo } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Clock,
  CreditCard,
  FolderOpen,
  MessageSquare,
  Package,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatNaira } from '../data/seed';
import { PortalLayout } from '../components/PortalLayout';

export function CustomerDashboardPage() {
  const {
    orders,
    quotations,
    unreadMessagesCount,
    pendingQuotesCount,
    isLiveBackend,
    workspaceSynced,
    currentUserProfile,
    navigate,
  } = useApp();

  const customerOrders = useMemo(
    () =>
      isLiveBackend
        ? currentUserProfile
          ? orders.filter((o) => !o.customerId || o.customerId === currentUserProfile.clerkUserId)
          : []
        : orders.filter((o) => o.customerName === 'Amina Bello'),
    [orders, isLiveBackend, currentUserProfile]
  );

  const customerQuotations = useMemo(
    () =>
      isLiveBackend
        ? currentUserProfile
          ? quotations.filter((q) => !q.customerId || q.customerId === currentUserProfile.clerkUserId)
          : []
        : quotations.filter((q) => q.customerName === 'Amina Bello'),
    [quotations, isLiveBackend, currentUserProfile]
  );

  const completedCount = customerOrders.filter((o) => o.stageIndex === 10).length;
  const activeOrders = customerOrders.filter(
    (o) => o.stageIndex < 10 && o.statusLabel !== 'Declined'
  );

  const ordersAwaitingAttention = useMemo(
    () =>
      customerOrders.filter(
        (o) =>
          o.statusLabel !== 'Completed' &&
          o.statusLabel !== 'Declined' &&
          (o.actionRequiredBy === 'customer' ||
            o.statusLabel === 'Awaiting Payment' ||
            o.stageIndex === 7 ||
            o.stageIndex === 9)
      ),
    [customerOrders]
  );

  const outstandingBalance = useMemo(() => {
    const unpaidFromOrders = customerOrders.reduce((sum, o) => {
      if (o.statusLabel === 'Declined' || o.amount === null) return sum;
      return sum + Math.max(0, o.amount - o.paidAmount);
    }, 0);
    if (unpaidFromOrders > 0) return unpaidFromOrders;
    return customerQuotations
      .filter((q) => q.status === 'Awaiting Approval')
      .reduce((sum, q) => sum + q.amount, 0);
  }, [customerOrders, customerQuotations]);

  const totalFilesCount = useMemo(
    () => customerOrders.reduce((sum, o) => sum + o.files.length, 0),
    [customerOrders]
  );

  const recentActivity = useMemo(() => {
    const items: {
      id: string;
      orderId: string;
      serviceTitle: string;
      title: string;
      detail: string;
      timestamp: string;
    }[] = [];

    customerOrders.forEach((order) => {
      const latestEvents = [...order.timeline].reverse().slice(0, 2);
      latestEvents.forEach((ev, idx) => {
        items.push({
          id: `${order.id}-${ev.stage}-${idx}`,
          orderId: order.id,
          serviceTitle: order.serviceTitle,
          title: ev.title,
          detail: ev.detail,
          timestamp: ev.timestamp,
        });
      });
    });

    return items.slice(0, 6);
  }, [customerOrders]);

  const firstName = isLiveBackend
    ? (currentUserProfile?.fullName || 'there').split(' ')[0] || 'there'
    : 'Amina';

  const statusTone = (label: string) => {
    if (label === 'Completed') return 'text-success font-semibold';
    if (label === 'Declined') return 'text-error font-semibold';
    if (
      label === 'Awaiting Payment' ||
      label === 'Under Review' ||
      label === 'Awaiting Customer Review'
    ) {
      return 'text-warning font-semibold';
    }
    return 'text-primary font-semibold';
  };

  if (isLiveBackend && !workspaceSynced) {
    return (
      <PortalLayout title="Dashboard Overview">
        <div className="flex flex-col gap-6 animate-pulse">
          <div className="h-28 rounded-2xl bg-surface-container border border-outline-variant" />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="h-28 rounded-2xl bg-surface-container-lowest border border-outline-variant"
              />
            ))}
          </div>
          <div className="h-56 rounded-2xl bg-surface-container-lowest border border-outline-variant" />
        </div>
      </PortalLayout>
    );
  }

  return (
    <PortalLayout title="Dashboard Overview">
      <div className="flex flex-col gap-8">
        {/* Welcome Banner */}
        <section className="bg-surface-container border border-outline-variant rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-headline text-2xl md:text-3xl font-bold text-on-surface">
              Welcome back, {firstName}
            </h2>
            <p className="text-sm text-on-surface-variant mt-1">
              You have {ordersAwaitingAttention.length} order
              {ordersAwaitingAttention.length === 1 ? '' : 's'} awaiting your attention and{' '}
              {activeOrders.length} active order{activeOrders.length === 1 ? '' : 's'} in progress.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => navigate('my-files')}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-[10px] bg-surface-container-lowest border border-outline-variant text-on-surface text-sm font-semibold whitespace-nowrap hover:border-brand-sky transition-colors"
            >
              <FolderOpen className="w-4 h-4 text-primary" aria-hidden="true" />
              <span>My Files ({totalFilesCount})</span>
            </button>
            <button
              type="button"
              onClick={() => navigate(pendingQuotesCount > 0 ? 'quotations' : 'request')}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-[10px] bg-primary text-on-primary text-sm font-semibold whitespace-nowrap hover:opacity-90 transition-opacity"
            >
              <span>{pendingQuotesCount > 0 ? 'Review Quotation' : 'Start New Request'}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </section>

        {/* KPI Cards */}
        <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <div className="bg-surface-container-lowest border border-outline-variant rounded-2xl p-5 flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-on-surface-variant">Total Orders</span>
              <Package className="w-4 h-4 text-primary" aria-hidden="true" />
            </div>
            <p className="font-headline text-3xl sm:text-4xl font-bold text-on-surface tabular-nums">
              {customerOrders.length}
            </p>
            <p className="text-xs text-on-surface-variant tabular-nums">
              {completedCount} completed · {activeOrders.length} active
            </p>
          </div>

          <div className="bg-surface-container-lowest border border-outline-variant rounded-2xl p-5 flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-on-surface-variant">
                Awaiting Your Attention
              </span>
              <Clock className="w-4 h-4 text-warning" aria-hidden="true" />
            </div>
            <p className="font-headline text-3xl sm:text-4xl font-bold text-on-surface tabular-nums">
              {ordersAwaitingAttention.length}
            </p>
            <p className="text-xs text-on-surface-variant">
              Quotes, info requests, or reviews
            </p>
          </div>

          <div className="bg-surface-container-lowest border border-outline-variant rounded-2xl p-5 flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-on-surface-variant">
                Outstanding Balance
              </span>
              <CreditCard className="w-4 h-4 text-warning" aria-hidden="true" />
            </div>
            <p className="font-headline text-3xl sm:text-4xl font-bold text-on-surface tabular-nums truncate">
              {formatNaira(outstandingBalance)}
            </p>
            <p className="text-xs text-on-surface-variant tabular-nums">
              {pendingQuotesCount} quote{pendingQuotesCount === 1 ? '' : 's'} pending payment
            </p>
          </div>

          <div className="bg-surface-container-lowest border border-outline-variant rounded-2xl p-5 flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-on-surface-variant">Unread Messages</span>
              <MessageSquare className="w-4 h-4 text-primary" aria-hidden="true" />
            </div>
            <p className="font-headline text-3xl sm:text-4xl font-bold text-on-surface tabular-nums">
              {unreadMessagesCount}
            </p>
            <p className="text-xs text-on-surface-variant">From OHIS Cyber Space Support</p>
          </div>
        </section>

        {/* Priority Queue: Orders Awaiting Your Attention */}
        {ordersAwaitingAttention.length > 0 && (
          <section className="bg-amber-50/70 border border-amber-200 rounded-2xl p-5 sm:p-6 flex flex-col gap-4">
            <div className="flex items-center gap-2 text-amber-900">
              <AlertCircle className="w-5 h-5 text-amber-700 shrink-0" aria-hidden="true" />
              <h2 className="font-headline text-xl font-bold">Orders Awaiting Your Attention</h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {ordersAwaitingAttention.map((order) => {
                const needsPayment =
                  order.statusLabel === 'Awaiting Payment' ||
                  (order.amount !== null && order.paidAmount < order.amount && order.stageIndex <= 4);
                const needsReview = order.stageIndex === 7 || order.stageIndex === 9;
                const ctaLabel = needsPayment
                  ? 'Approve & Pay'
                  : needsReview
                  ? 'Review Deliverable'
                  : 'Respond Now';
                const targetRoute = needsPayment ? 'payments' : 'order-tracking';

                return (
                  <div
                    key={order.id}
                    className="rounded-xl bg-white border border-amber-200/90 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4"
                  >
                    <div className="min-w-0">
                      <p className="font-mono text-xs font-semibold text-[#00668A]">
                        {order.id} · {order.statusLabel}
                      </p>
                      <p className="text-sm font-semibold text-[#0B192C] truncate mt-0.5">
                        {order.serviceTitle}
                      </p>
                      <p className="text-xs text-slate-600 mt-0.5 line-clamp-2">
                        {order.actionRequiredNote ||
                          (needsPayment
                            ? 'Your quotation is ready for secure payment.'
                            : 'Completed draft is ready for your inspection.')}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => navigate(targetRoute, { orderId: order.id })}
                      className="w-full sm:w-auto px-3.5 py-2.5 sm:py-2 rounded-lg bg-[#00668A] text-white text-xs font-semibold whitespace-nowrap shrink-0 hover:bg-[#00516E] transition-colors"
                    >
                      {ctaLabel}
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Recent Orders + Recent Activity Split */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Recent Orders Table */}
          <section className="lg:col-span-8 flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-2xl font-semibold text-on-surface">My Orders</h2>
              <button
                type="button"
                onClick={() => navigate('order-tracking')}
                className="text-sm font-semibold text-primary hover:underline whitespace-nowrap"
              >
                Track All Orders
              </button>
            </div>

            {customerOrders.length === 0 ? (
              <div className="bg-surface-container-lowest border border-outline-variant rounded-2xl p-8 text-center">
                <p className="text-sm text-on-surface-variant">
                  You have not submitted any service requests yet.
                </p>
                <button
                  type="button"
                  onClick={() => navigate('request')}
                  className="mt-4 px-5 py-2.5 rounded-[10px] bg-primary text-on-primary text-sm font-semibold"
                >
                  Start Your First Request
                </button>
              </div>
            ) : (
              <div className="w-full overflow-x-auto bg-surface-container-lowest border border-outline-variant rounded-2xl">
                <table className="w-full text-left border-collapse">
                  <thead className="bg-surface-container-low border-b border-outline-variant">
                    <tr>
                      <th
                        scope="col"
                        className="px-5 py-3.5 text-xs font-semibold text-on-surface-variant whitespace-nowrap"
                      >
                        Order ID
                      </th>
                      <th
                        scope="col"
                        className="px-5 py-3.5 text-xs font-semibold text-on-surface-variant whitespace-nowrap"
                      >
                        Service
                      </th>
                      <th
                        scope="col"
                        className="px-5 py-3.5 text-xs font-semibold text-on-surface-variant whitespace-nowrap text-right"
                      >
                        Amount
                      </th>
                      <th
                        scope="col"
                        className="px-5 py-3.5 text-xs font-semibold text-on-surface-variant whitespace-nowrap"
                      >
                        Status
                      </th>
                      <th
                        scope="col"
                        className="px-5 py-3.5 text-xs font-semibold text-on-surface-variant whitespace-nowrap"
                      >
                        Action
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-surface-variant text-sm">
                    {customerOrders.map((order) => (
                      <tr key={order.id} className="hover:bg-surface-container/60 transition-colors">
                        <td className="px-5 py-4 font-mono text-[13px] text-on-surface whitespace-nowrap">
                          {order.id}
                        </td>
                        <td className="px-5 py-4 text-on-surface whitespace-nowrap">
                          {order.serviceTitle}
                        </td>
                        <td className="px-5 py-4 text-on-surface tabular-nums text-right whitespace-nowrap">
                          {order.amount !== null ? formatNaira(order.amount) : 'Pending'}
                        </td>
                        <td
                          className={`px-5 py-4 text-xs whitespace-nowrap ${statusTone(
                            order.statusLabel
                          )}`}
                        >
                          {order.statusLabel}
                        </td>
                        <td className="px-5 py-4 whitespace-nowrap">
                          {order.statusLabel === 'Awaiting Payment' ? (
                            <button
                              type="button"
                              onClick={() => navigate('payments', { orderId: order.id })}
                              className="text-sm font-semibold text-primary hover:underline"
                            >
                              Pay Now
                            </button>
                          ) : order.statusLabel === 'Completed' ? (
                            <button
                              type="button"
                              onClick={() => navigate('order-tracking', { orderId: order.id })}
                              className="text-sm font-semibold text-primary hover:underline"
                            >
                              Download
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => navigate('order-tracking', { orderId: order.id })}
                              className="text-sm font-semibold text-primary hover:underline"
                            >
                              Track
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Recent Activity Feed */}
          <aside className="lg:col-span-4 flex flex-col gap-4">
            <h2 className="font-headline text-2xl font-semibold text-on-surface">
              Recent Activity
            </h2>
            <div className="bg-surface-container-lowest border border-outline-variant rounded-2xl p-5 flex flex-col gap-4">
              {recentActivity.length === 0 ? (
                <p className="text-sm text-on-surface-variant">
                  Order milestones, quotation updates, and delivery notices will appear here.
                </p>
              ) : (
                <ol className="space-y-4">
                  {recentActivity.map((item) => (
                    <li
                      key={item.id}
                      className="pb-3.5 border-b border-surface-variant last:border-b-0 last:pb-0"
                    >
                      <button
                        type="button"
                        onClick={() => navigate('order-tracking', { orderId: item.orderId })}
                        className="text-left w-full group"
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px] text-on-surface-variant">
                          <span className="font-mono font-semibold text-primary group-hover:underline">
                            {item.orderId}
                          </span>
                          <span>{item.timestamp}</span>
                        </div>
                        <p className="text-sm font-semibold text-on-surface mt-0.5">
                          {item.title}
                        </p>
                        <p className="text-xs text-on-surface-variant mt-0.5 line-clamp-2">
                          {item.detail}
                        </p>
                      </button>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          </aside>
        </div>
      </div>
    </PortalLayout>
  );
}
