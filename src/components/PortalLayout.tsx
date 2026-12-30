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
  PanelLeftClose,
  PanelLeftOpen,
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
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('ohis_portal_sidebar_collapsed_v1') === '1';
    } catch {
      return false;
    }
  });

  const toggleSidebarCollapsed = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem('ohis_portal_sidebar_collapsed_v1', next ? '1' : '0');
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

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

  const renderSidebarContent = (collapsed: boolean) => (
    <div
      className={`flex flex-col justify-between h-full bg-[#0B1F3A] text-sky-100 ${
        collapsed ? 'px-2.5 py-5' : 'p-5'
      }`}
    >
      <div className="flex flex-col gap-6">
        <div
          className={`flex items-center ${
            collapsed ? 'justify-center' : 'justify-between px-2'
          } gap-2`}
        >
          <button
            type="button"
            title="OHIS Cyber Space Customer Portal"
            onClick={() => handleNav('home')}
            className="flex items-center text-left group min-w-0"
          >
            {collapsed ? (
              <BrandLogo surface="dark" size="sm" compact />
            ) : (
              <BrandLogo surface="dark" size="sm" subtitle="Customer Portal" />
            )}
          </button>
          {!collapsed && (
            <>
              <button
                type="button"
                aria-label="Collapse sidebar"
                title="Collapse sidebar"
                onClick={toggleSidebarCollapsed}
                className="hidden lg:inline-flex p-1.5 rounded-lg text-sky-200/80 hover:bg-white/10 hover:text-white transition-colors shrink-0"
              >
                <PanelLeftClose className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="Close navigation menu"
                onClick={() => setDrawerOpen(false)}
                className="lg:hidden p-1.5 rounded-lg text-sky-200 hover:bg-white/10 hover:text-white shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </>
          )}
        </div>

        <nav aria-label="Portal Navigation" className="flex flex-col gap-1">
          {navItems.map(({ route: r, label, Icon, count }) => {
            const active = route === r;
            return (
              <button
                key={r}
                type="button"
                title={collapsed ? `${label}${count ? ` (${count})` : ''}` : undefined}
                aria-label={collapsed ? label : undefined}
                onClick={() => handleNav(r)}
                className={`relative w-full flex items-center ${
                  collapsed ? 'justify-center px-2 py-2.5' : 'justify-between gap-3 px-3 py-2.5'
                } rounded-[10px] text-sm font-semibold whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-[#38BDF8] text-[#08172B] shadow-xs'
                    : 'text-sky-100/85 hover:bg-white/10 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon
                    className={`w-4 h-4 shrink-0 ${active ? 'text-[#08172B]' : 'text-sky-300/80'}`}
                    aria-hidden="true"
                  />
                  {!collapsed && <span className="truncate">{label}</span>}
                </span>
                {count !== undefined && count > 0 && (
                  collapsed ? (
                    <span
                      className={`absolute top-1 right-1 min-w-[16px] h-4 px-1 rounded-full text-[9px] font-bold tabular-nums flex items-center justify-center ${
                        active
                          ? 'bg-[#08172B] text-[#38BDF8]'
                          : r === 'quotations'
                          ? 'bg-amber-400 text-[#08172B]'
                          : 'bg-sky-400/25 text-[#7DD3FC]'
                      }`}
                    >
                      {count > 99 ? '99+' : count}
                    </span>
                  ) : (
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
                  )
                )}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="flex flex-col gap-2.5 pt-6 border-t border-sky-400/20">
        <button
          type="button"
          title={collapsed ? 'New Request' : undefined}
          aria-label={collapsed ? 'New Request' : undefined}
          onClick={() => handleNav('request')}
          className={`w-full inline-flex items-center justify-center gap-2 ${
            collapsed ? 'px-2 py-2.5' : 'px-4 py-2.5'
          } rounded-[10px] bg-[#38BDF8] text-[#08172B] text-sm font-bold whitespace-nowrap hover:bg-[#7DD3FC] transition-colors`}
        >
          <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
          {!collapsed && <span>New Request</span>}
        </button>

        {clerkConfigured && isAdminUser && (
          <button
            type="button"
            title={collapsed ? 'Return to Admin Portal' : undefined}
            aria-label={collapsed ? 'Return to Admin Portal' : undefined}
            onClick={() => {
              setDrawerOpen(false);
              exitOwnerCustomerView();
            }}
            className={`w-full flex items-center ${
              collapsed ? 'justify-center px-2 py-2.5' : 'gap-2 px-3 py-2'
            } rounded-[10px] text-xs font-semibold text-[#7DD3FC] bg-white/[0.08] border border-sky-400/25 hover:bg-white/[0.14] transition-colors`}
          >
            <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
            {!collapsed && <span>Return to Admin Portal</span>}
          </button>
        )}

        <button
          type="button"
          title={collapsed ? 'Contact Support' : undefined}
          aria-label={collapsed ? 'Contact Support' : undefined}
          onClick={() => {
            setDrawerOpen(false);
            openContactSupport();
          }}
          className={`w-full flex items-center ${
            collapsed ? 'justify-center px-2 py-2.5' : 'gap-2 px-3 py-2'
          } rounded-[10px] text-sm text-sky-100/85 hover:bg-white/10 hover:text-white transition-colors`}
        >
          <Headset className="w-4 h-4 shrink-0 text-sky-300/80" aria-hidden="true" />
          {!collapsed && <span>Contact Support</span>}
        </button>

        <a
          href={buildWhatsAppSupportUrl(
            `Hello OHIS Cyber Space, I need assistance with my portal account (${displayName}).`
          )}
          target="_blank"
          rel="noopener noreferrer"
          title={collapsed ? 'WhatsApp Support (0911 338 0413)' : undefined}
          aria-label={collapsed ? 'WhatsApp Support (0911 338 0413)' : undefined}
          className={`w-full flex items-center ${
            collapsed ? 'justify-center px-2 py-2.5' : 'gap-2 px-3 py-2'
          } rounded-[10px] text-xs font-medium text-emerald-300 hover:bg-emerald-500/15 transition-colors`}
        >
          <Phone className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          {!collapsed && <span>WhatsApp Support (0911 338 0413)</span>}
        </a>

        <a
          href={`mailto:${SUPPORT_EMAIL}`}
          title={collapsed ? SUPPORT_EMAIL : undefined}
          aria-label={collapsed ? SUPPORT_EMAIL : undefined}
          className={`w-full flex items-center ${
            collapsed ? 'justify-center px-2 py-2.5' : 'gap-2 px-3 py-2'
          } rounded-[10px] text-xs font-medium text-sky-200/85 hover:bg-white/10 hover:text-white transition-colors`}
        >
          <Mail className="w-3.5 h-3.5 shrink-0 text-sky-300/80" aria-hidden="true" />
          {!collapsed && <span className="truncate">{SUPPORT_EMAIL}</span>}
        </a>

        <button
          type="button"
          title={collapsed ? 'Back to Website' : undefined}
          aria-label={collapsed ? 'Back to Website' : undefined}
          onClick={() => handleNav('home')}
          className={`w-full flex items-center ${
            collapsed ? 'justify-center px-2 py-2.5' : 'gap-2 px-3 py-2'
          } rounded-[10px] text-sm text-sky-200/80 hover:bg-white/10 hover:text-white transition-colors`}
        >
          <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
          {!collapsed && <span>Back to Website</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-surface-container-low text-on-surface">
      {/* Desktop Collapsible Sidebar */}
      <aside
        className={`hidden lg:flex shrink-0 min-h-screen bg-[#0B1F3A] border-r border-sky-400/20 flex-col sticky top-0 h-[100dvh] overflow-y-auto transition-[width] duration-200 ease-out ${
          sidebarCollapsed ? 'w-[72px]' : 'w-64'
        }`}
      >
        {renderSidebarContent(sidebarCollapsed)}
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
            {renderSidebarContent(false)}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {clerkConfigured && isAdminUser && (
          <div className="bg-[#08172B] text-white px-4 sm:px-6 lg:px-8 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs border-b border-sky-400/20">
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

        <header className="sticky top-0 z-20 bg-[#EDF7FF]/95 backdrop-blur-sm border-b border-sky-300/75 h-16 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3 sm:gap-4">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <button
              type="button"
              aria-label="Open navigation menu"
              onClick={() => setDrawerOpen(true)}
              className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-[10px] border border-sky-300/80 bg-[#F4FAFF] text-[#0B1F3A] shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
            <button
              type="button"
              aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              onClick={toggleSidebarCollapsed}
              className="hidden lg:inline-flex items-center justify-center w-9 h-9 rounded-[10px] border border-sky-300/80 bg-[#F4FAFF] text-[#33506E] hover:border-[#0369A1] hover:text-[#0369A1] shrink-0 transition-colors"
            >
              {sidebarCollapsed ? (
                <PanelLeftOpen className="w-4 h-4" />
              ) : (
                <PanelLeftClose className="w-4 h-4" />
              )}
            </button>
            <h1 className="text-base sm:text-lg font-semibold text-[#0B1F3A] truncate">{title}</h1>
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

        <main className="flex-1 p-4 sm:p-6 lg:p-8 pb-24 max-w-[1360px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
