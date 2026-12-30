import React, { useState } from 'react';
import { UserButton } from '@clerk/react';
import {
  ArrowLeft,
  Bell,
  CreditCard,
  FolderOpen,
  Headset,
  LayoutDashboard,
  Mail,
  Menu,
  MessageSquare,
  Phone,
  Plus,
  Receipt,
  ShieldCheck,
  Truck,
  Wifi,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useAppAuth } from '../context/AuthBridge';
import { buildWhatsAppSupportUrl, SUPPORT_EMAIL } from '../data/pricing';
import { ASSETS } from '../data/seed';
import type { RouteName } from '../data/types';
import { BrandLogo } from './BrandLogo';
import { SafeImage } from './SafeImage';

interface PortalLayoutProps {
  title: string;
  children: React.ReactNode;
}

export function PortalLayout({ title, children }: PortalLayoutProps) {
  const {
    route,
    navigate,
    openContactSupport,
    exitOwnerCustomerView,
    pendingQuotesCount,
    unreadMessagesCount,
    currentUserProfile,
    isAdminUser,
    isLiveBackend,
  } = useApp();
  const { clerkConfigured, isSignedIn, user } = useAppAuth();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const displayName =
    currentUserProfile?.fullName ||
    user?.fullName ||
    (isLiveBackend ? 'Your Account' : 'Amina Bello');
  const displayRole =
    currentUserProfile?.role === 'owner'
      ? 'Owner (Personal View)'
      : currentUserProfile?.role === 'staff'
      ? 'Staff (Personal View)'
      : 'Customer';
  const initials = displayName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('');

  const navItems: {
    route: RouteName;
    label: string;
    Icon: React.ComponentType<{ className?: string }>;
    count?: number;
  }[] = [
    { route: 'customer-dashboard', label: 'Overview', Icon: LayoutDashboard },
    { route: 'order-tracking', label: 'Order Tracking', Icon: Truck },
    { route: 'my-files', label: 'My Files', Icon: FolderOpen },
    { route: 'quotations', label: 'Quotations', Icon: Receipt, count: pendingQuotesCount },
    { route: 'payments', label: 'Payments', Icon: CreditCard },
    { route: 'messaging', label: 'Messages', Icon: MessageSquare, count: unreadMessagesCount },
  ];

  const handleNav = (r: RouteName) => {
    navigate(r);
    setDrawerOpen(false);
  };

  const sidebarContent = (
    <div className="flex flex-col justify-between h-full p-5 bg-[#0B1F3A] text-sky-100">
      <div className="flex flex-col gap-6">
        <div className="flex items-center justify-between px-2">
          <button
            type="button"
            onClick={() => handleNav('home')}
            className="flex items-center text-left group min-w-0"
          >
            <BrandLogo surface="dark" size="sm" subtitle="Customer Portal" />
          </button>
          <button
            type="button"
            aria-label="Close navigation menu"
            onClick={() => setDrawerOpen(false)}
            className="lg:hidden p-1.5 rounded-lg text-sky-200 hover:bg-white/10 hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav aria-label="Portal Navigation" className="flex flex-col gap-1">
          {navItems.map(({ route: r, label, Icon, count }) => {
            const active = route === r;
            return (
              <button
                key={r}
                type="button"
                onClick={() => handleNav(r)}
                className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-[10px] text-sm font-semibold whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-[#38BDF8] text-[#08172B] shadow-xs'
                    : 'text-sky-100/85 hover:bg-white/10 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon
                    className={`w-4 h-4 shrink-0 ${active ? 'text-[#08172B]' : 'text-sky-300/80'}`}
                    aria-hidden="true"
                  />
                  <span>{label}</span>
                </span>
                {count !== undefined && count > 0 && (
                  <span
                    className={`text-xs font-bold tabular-nums ${
                      active
                        ? 'text-[#08172B]'
                        : r === 'quotations'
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

      <div className="flex flex-col gap-2.5 pt-6 border-t border-sky-400/20">
        <button
          type="button"
          onClick={() => handleNav('request')}
          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-[10px] bg-[#38BDF8] text-[#08172B] text-sm font-bold whitespace-nowrap hover:bg-[#7DD3FC] transition-colors"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>New Request</span>
        </button>

        {clerkConfigured && isAdminUser && (
          <button
            type="button"
            onClick={() => {
              setDrawerOpen(false);
              exitOwnerCustomerView();
            }}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-[10px] text-xs font-semibold text-[#7DD3FC] bg-white/[0.08] border border-sky-400/25 hover:bg-white/[0.14] transition-colors"
          >
            <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Return to Admin Portal</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => {
            setDrawerOpen(false);
            openContactSupport();
          }}
          className="w-full flex items-center gap-2 px-3 py-2 rounded-[10px] text-sm text-sky-100/85 hover:bg-white/10 hover:text-white transition-colors"
        >
          <Headset className="w-4 h-4 shrink-0 text-sky-300/80" aria-hidden="true" />
          <span>Contact Support</span>
        </button>

        <a
          href={buildWhatsAppSupportUrl(
            `Hello OHIS Cyber Space, I need assistance with my portal account (${displayName}).`
          )}
          target="_blank"
          rel="noopener noreferrer"
          className="w-full flex items-center gap-2 px-3 py-2 rounded-[10px] text-xs font-medium text-emerald-300 hover:bg-emerald-500/15 transition-colors"
        >
          <Phone className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>WhatsApp Support (0911 338 0413)</span>
        </a>

        <a
          href={`mailto:${SUPPORT_EMAIL}`}
          className="w-full flex items-center gap-2 px-3 py-2 rounded-[10px] text-xs font-medium text-sky-200/85 hover:bg-white/10 hover:text-white transition-colors"
        >
          <Mail className="w-3.5 h-3.5 shrink-0 text-sky-300/80" aria-hidden="true" />
          <span className="truncate">{SUPPORT_EMAIL}</span>
        </a>

        <button
          type="button"
          onClick={() => handleNav('home')}
          className="w-full flex items-center gap-2 px-3 py-2 rounded-[10px] text-sm text-sky-200/80 hover:bg-white/10 hover:text-white transition-colors"
        >
          <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Back to Website</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-surface-container-low text-on-surface">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-64 shrink-0 min-h-screen bg-[#0B1F3A] border-r border-sky-400/20 flex-col sticky top-0 h-[100dvh] overflow-y-auto">
        {sidebarContent}
      </aside>

      {/* Mobile & Tablet Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#08172B]/55 backdrop-blur-[1px]"
            onClick={() => setDrawerOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-50 w-72 max-w-[85vw] bg-[#0B1F3A] h-[100dvh] overflow-y-auto border-r border-sky-400/20 shadow-2xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {clerkConfigured && isAdminUser && (
          <div className="bg-[#08172B] text-white px-4 sm:px-8 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs border-b border-sky-400/20">
            <span className="text-sky-100">
              Previewing <strong className="text-white">My Customer View</strong> — scoped strictly
              to your own personal orders to protect customer privacy.
            </span>
            <button
              type="button"
              onClick={exitOwnerCustomerView}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#38BDF8] text-[#08172B] font-semibold hover:bg-[#7DD3FC] transition-colors whitespace-nowrap"
            >
              <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Return to Admin Portal</span>
            </button>
          </div>
        )}

        <header className="sticky top-0 z-20 bg-[#EDF7FF]/95 backdrop-blur-sm border-b border-sky-300/75 h-16 px-4 sm:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label="Open navigation menu"
              onClick={() => setDrawerOpen(true)}
              className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-[10px] border border-sky-300/80 bg-[#F4FAFF] text-[#0B1F3A] shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="text-lg font-semibold text-[#0B1F3A] truncate">{title}</h1>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              aria-label={`View messages (${unreadMessagesCount} unread)`}
              onClick={() => navigate('messaging')}
              className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-[#F4FAFF] border border-sky-300/80 text-[#33506E] hover:text-[#0369A1] hover:border-[#0369A1] transition-colors relative"
            >
              <Bell className="w-4 h-4" />
              {unreadMessagesCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#0369A1] text-white text-[10px] font-semibold tabular-nums flex items-center justify-center">
                  {unreadMessagesCount}
                </span>
              )}
            </button>
            <div className="flex items-center gap-2.5 pl-3 border-l border-sky-300/75">
              {clerkConfigured && isSignedIn ? (
                <UserButton />
              ) : (
                <SafeImage
                  src={user?.avatarUrl || ASSETS.avatarAmina}
                  alt={displayName}
                  className="w-8 h-8 rounded-full object-cover shrink-0"
                  fallbackLabel={initials || 'OC'}
                />
              )}
              <div className="hidden sm:flex flex-col">
                <span className="text-xs font-semibold text-on-surface leading-none">
                  {displayName}
                </span>
                <span className="text-[11px] text-on-surface-variant leading-none mt-1">
                  {displayRole}
                </span>
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-8 max-w-6xl w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
