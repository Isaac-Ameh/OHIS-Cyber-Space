import React, { useState } from 'react';
import { UserButton } from '@clerk/react';
import {
  ArrowLeft,
  Bell,
  CreditCard,
  FolderOpen,
  Headset,
  LayoutDashboard,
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
import { buildWhatsAppSupportUrl } from '../data/pricing';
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
    <div className="flex flex-col justify-between h-full p-5">
      <div className="flex flex-col gap-6">
        <div className="flex items-center justify-between px-2">
          <button
            type="button"
            onClick={() => handleNav('home')}
            className="flex items-center text-left group min-w-0"
          >
            <BrandLogo surface="light" size="sm" subtitle="Customer Portal" />
          </button>
          <button
            type="button"
            aria-label="Close navigation menu"
            onClick={() => setDrawerOpen(false)}
            className="lg:hidden p-1.5 rounded-lg text-on-surface-variant hover:bg-surface-container"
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
                      r === 'quotations' ? 'text-warning' : 'text-primary'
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

      <div className="flex flex-col gap-2.5 pt-6 border-t border-outline-variant/60">
        <button
          type="button"
          onClick={() => handleNav('request')}
          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-[10px] bg-primary text-on-primary text-sm font-semibold whitespace-nowrap hover:opacity-90 transition-opacity"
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
            className="w-full flex items-center gap-2 px-3 py-2 rounded-[10px] text-xs font-semibold text-[#00668A] bg-[#F0F9FF] border border-sky-200/80 hover:bg-[#E0F2FE] transition-colors"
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
          className="w-full flex items-center gap-2 px-3 py-2 rounded-[10px] text-sm text-on-surface-variant hover:bg-surface-container hover:text-[#00668A] transition-colors"
        >
          <Headset className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Contact Support</span>
        </button>

        <a
          href={buildWhatsAppSupportUrl(
            `Hello OHIS Cyber Space, I need assistance with my portal account (${displayName}).`
          )}
          target="_blank"
          rel="noopener noreferrer"
          className="w-full flex items-center gap-2 px-3 py-2 rounded-[10px] text-xs font-medium text-emerald-700 hover:bg-emerald-50 transition-colors"
        >
          <Phone className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>WhatsApp Support (0911 338 0413)</span>
        </a>

        <button
          type="button"
          onClick={() => handleNav('home')}
          className="w-full flex items-center gap-2 px-3 py-2 rounded-[10px] text-sm text-on-surface-variant hover:bg-surface-container transition-colors"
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
      <aside className="hidden lg:flex w-64 shrink-0 min-h-screen bg-surface border-r border-outline-variant flex-col sticky top-0 h-[100dvh] overflow-y-auto">
        {sidebarContent}
      </aside>

      {/* Mobile & Tablet Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-brand-ink/40"
            onClick={() => setDrawerOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-50 w-72 max-w-[85vw] bg-surface h-[100dvh] overflow-y-auto border-r border-outline-variant shadow-xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {clerkConfigured && isAdminUser && (
          <div className="bg-[#0B192C] text-white px-4 sm:px-8 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-sky-100">
              Previewing <strong className="text-white">My Customer View</strong> — scoped strictly
              to your own personal orders to protect customer privacy.
            </span>
            <button
              type="button"
              onClick={exitOwnerCustomerView}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#38BDF8] text-[#0B192C] font-semibold hover:bg-sky-300 transition-colors whitespace-nowrap"
            >
              <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Return to Admin Portal</span>
            </button>
          </div>
        )}

        <header className="sticky top-0 z-20 bg-surface border-b border-outline-variant h-16 px-4 sm:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label="Open navigation menu"
              onClick={() => setDrawerOpen(true)}
              className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-[10px] border border-outline-variant text-on-surface shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="text-lg font-semibold text-on-surface truncate">{title}</h1>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              aria-label={`View messages (${unreadMessagesCount} unread)`}
              onClick={() => navigate('messaging')}
              className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-surface-container-low border border-outline-variant text-on-surface-variant hover:text-primary transition-colors relative"
            >
              <Bell className="w-4 h-4" />
              {unreadMessagesCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#00668A] text-white text-[10px] font-semibold tabular-nums flex items-center justify-center">
                  {unreadMessagesCount}
                </span>
              )}
            </button>
            <div className="flex items-center gap-2.5 pl-3 border-l border-outline-variant">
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
