import {
  ArrowRight,
  Clock,
  CreditCard,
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
    currentUserProfile,
    navigate,
  } = useApp();

  const customerOrders = isLiveBackend
    ? currentUserProfile
      ? orders.filter((o) => !o.customerId || o.customerId === currentUserProfile.clerkUserId)
      : orders
    : orders.filter((o) => o.customerName === 'Amina Bello');
  const completedCount = customerOrders.filter((o) => o.stageIndex === 10).length;
  const activeOrders = customerOrders.filter((o) => o.stageIndex < 10);
  const outstandingBalance = quotations
    .filter((q) =>
      isLiveBackend
        ? q.status === 'Awaiting Approval'
        : q.customerName === 'Amina Bello' && q.status === 'Awaiting Approval'
    )
    .reduce((sum, q) => sum + q.amount, 0);
  const firstName =
    (currentUserProfile?.fullName || 'Amina Bello').split(' ')[0] || 'there';

  const statusTone = (label: string) => {
    if (label === 'Completed') return 'text-success font-semibold';
    if (label === 'Awaiting Payment' || label === 'Under Review') return 'text-warning font-semibold';
    return 'text-primary font-semibold';
  };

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
              You have {pendingQuotesCount} quotation{pendingQuotesCount === 1 ? '' : 's'} awaiting approval and {activeOrders.length} active order{activeOrders.length === 1 ? '' : 's'} in progress.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate(pendingQuotesCount > 0 ? 'quotations' : 'request')}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-[10px] bg-primary text-on-primary text-sm font-semibold whitespace-nowrap shrink-0 hover:opacity-90 transition-opacity"
          >
            <span>{pendingQuotesCount > 0 ? 'Review Quotation' : 'Start New Request'}</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </section>

        {/* KPI Cards */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-surface-container-lowest border border-outline-variant rounded-2xl p-5 flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-on-surface-variant">Total Orders</span>
              <Package className="w-4 h-4 text-primary" aria-hidden="true" />
            </div>
            <p className="font-headline text-4xl font-bold text-on-surface tabular-nums">
              {isLiveBackend
                ? customerOrders.length
                : customerOrders.length + 9 - (completedCount > 0 ? 1 : 0)}
            </p>
            <p className="text-xs text-on-surface-variant tabular-nums">
              {isLiveBackend ? completedCount : 8 + completedCount} completed
            </p>
          </div>

          <div className="bg-surface-container-lowest border border-outline-variant rounded-2xl p-5 flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-on-surface-variant">Active Orders</span>
              <Clock className="w-4 h-4 text-primary" aria-hidden="true" />
            </div>
            <p className="font-headline text-4xl font-bold text-on-surface tabular-nums">
              {activeOrders.length}
            </p>
            <p className="text-xs text-on-surface-variant">
              {activeOrders.filter((o) => o.stageIndex >= 5).length} in production
            </p>
          </div>

          <div className="bg-surface-container-lowest border border-outline-variant rounded-2xl p-5 flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-on-surface-variant">
                Outstanding Balance
              </span>
              <CreditCard className="w-4 h-4 text-warning" aria-hidden="true" />
            </div>
            <p className="font-headline text-4xl font-bold text-on-surface tabular-nums">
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
            <p className="font-headline text-4xl font-bold text-on-surface tabular-nums">
              {unreadMessagesCount}
            </p>
            <p className="text-xs text-on-surface-variant">From OHIS Cyber Space Support</p>
          </div>
        </section>

        {/* Recent Orders Table */}
        <section className="flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h2 className="font-headline text-2xl font-semibold text-on-surface">Recent Orders</h2>
            <button
              type="button"
              onClick={() => navigate('order-tracking')}
              className="text-sm font-semibold text-primary hover:underline whitespace-nowrap"
            >
              Track All Orders
            </button>
          </div>

          <div className="w-full overflow-x-auto bg-surface-container-lowest border border-outline-variant rounded-2xl">
            <table className="w-full text-left border-collapse">
              <thead className="bg-surface-container-low border-b border-outline-variant">
                <tr>
                  <th scope="col" className="px-5 py-3.5 text-xs font-semibold text-on-surface-variant whitespace-nowrap">
                    Order ID
                  </th>
                  <th scope="col" className="px-5 py-3.5 text-xs font-semibold text-on-surface-variant whitespace-nowrap">
                    Service
                  </th>
                  <th scope="col" className="px-5 py-3.5 text-xs font-semibold text-on-surface-variant whitespace-nowrap text-right">
                    Amount
                  </th>
                  <th scope="col" className="px-5 py-3.5 text-xs font-semibold text-on-surface-variant whitespace-nowrap">
                    Status
                  </th>
                  <th scope="col" className="px-5 py-3.5 text-xs font-semibold text-on-surface-variant whitespace-nowrap">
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
                    <td className={`px-5 py-4 text-xs whitespace-nowrap ${statusTone(order.statusLabel)}`}>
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
        </section>
      </div>
    </PortalLayout>
  );
}
