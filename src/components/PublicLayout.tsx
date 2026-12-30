import React, { useState } from 'react';
import { UserButton } from '@clerk/react';
import { ArrowUpRight, Mail, Menu, Phone, ShieldCheck, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useAppAuth } from '../context/AuthBridge';
import { BrandLogo } from './BrandLogo';

export function PublicHeader() {
  const { route, navigate, openPortal, isAdminUser } = useApp();
  const { clerkConfigured, isSignedIn, openSignIn } = useAppAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems: { label: string; action: () => void; active?: boolean }[] = [
    {
      label: 'Services',
      active: route === 'catalogue' || route === 'service-details',
      action: () => {
        navigate('catalogue');
        setMobileOpen(false);
      },
    },
    {
      label: 'How It Works',
      active: route === 'how-it-works',
      action: () => {
        navigate('how-it-works');
        setMobileOpen(false);
      },
    },
    {
      label: 'About',
      active: route === 'about',
      action: () => {
        navigate('about');
        setMobileOpen(false);
      },
    },
    {
      label: 'FAQ',
      action: () => {
        navigate('home', { hashAnchor: 'faq' });
        setMobileOpen(false);
      },
    },
    {
      label: isAdminUser ? 'Admin Portal' : 'Portal',
      active: route === 'admin-dashboard' || route === 'customer-dashboard',
      action: () => {
        openPortal();
        setMobileOpen(false);
      },
    },
  ];

  return (
    <header className="sticky top-0 z-40 bg-[#0B1F3A]/95 backdrop-blur-md border-b border-sky-400/20 shadow-[0_8px_24px_-16px_rgba(8,23,43,0.45)] transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3 sm:gap-6 lg:gap-8">
        {/* Zone 1: Clean Responsive Brand Lockup */}
        <button
          type="button"
          onClick={() => navigate('home')}
          className="flex items-center text-left whitespace-nowrap shrink-0 min-w-0 group"
        >
          <BrandLogo surface="dark" size="md" />
        </button>

        {/* Zone 2: Five Single-Line Navigation Links (Laptops & Desktops) */}
        <nav aria-label="Primary" className="hidden lg:flex items-center gap-6 xl:gap-8">
          {navItems.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={item.action}
              className={`text-sm font-medium whitespace-nowrap shrink-0 transition-colors ${
                item.active
                  ? 'text-[#38BDF8] font-semibold'
                  : 'text-sky-100/90 hover:text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        {/* Zone 3: Primary Action & Account */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          {clerkConfigured && !isSignedIn && (
            <button
              type="button"
              onClick={openSignIn}
              className="hidden sm:inline-flex items-center justify-center px-3 py-2 rounded-[10px] text-sm font-semibold text-sky-100 hover:text-[#7DD3FC] whitespace-nowrap shrink-0 transition-colors"
            >
              Sign In
            </button>
          )}
          <button
            type="button"
            onClick={() => navigate('request')}
            className="hidden sm:inline-flex items-center justify-center gap-1.5 px-3.5 sm:px-4 py-2 rounded-[10px] bg-[#38BDF8] text-[#08172B] text-sm font-semibold whitespace-nowrap shrink-0 shadow-[0_6px_18px_-6px_rgba(56,189,248,0.55)] hover:bg-[#7DD3FC] transition-colors"
          >
            <span>Start Request</span>
            <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
          </button>
          {clerkConfigured && isSignedIn && (
            <div className="hidden sm:flex items-center">
              <UserButton />
            </div>
          )}
          <button
            type="button"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((v) => !v)}
            className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-[10px] border border-sky-400/30 text-sky-100 hover:bg-white/10 transition-colors shrink-0"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile & Tablet Menu Drawer */}
      {mobileOpen && (
        <div className="lg:hidden border-t border-sky-400/20 bg-[#0B1F3A] px-4 sm:px-6 py-4 flex flex-col gap-1.5 shadow-xl max-h-[calc(100dvh-4rem)] overflow-y-auto">
          {navItems.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={item.action}
              className={`text-left px-3.5 py-3 rounded-lg text-sm font-medium transition-colors ${
                item.active
                  ? 'bg-[#38BDF8]/18 text-[#7DD3FC] font-semibold'
                  : 'text-sky-100 hover:bg-white/10 hover:text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
          {clerkConfigured && isSignedIn && (
            <div className="sm:hidden mt-2 pt-3 border-t border-sky-400/20 flex items-center justify-between px-3">
              <span className="text-xs font-semibold text-sky-200">Account</span>
              <UserButton />
            </div>
          )}
          {clerkConfigured && !isSignedIn && (
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                openSignIn();
              }}
              className="sm:hidden mt-1 inline-flex items-center justify-center px-4 py-3 rounded-[10px] border border-sky-400/30 text-sky-100 text-sm font-semibold hover:bg-white/10"
            >
              Sign In
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              navigate('request');
              setMobileOpen(false);
            }}
            className="sm:hidden mt-2 inline-flex items-center justify-center gap-1.5 px-4 py-3 rounded-[10px] bg-[#38BDF8] text-[#08172B] text-sm font-semibold hover:bg-[#7DD3FC]"
          >
            <span>Start Request</span>
            <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      )}
    </header>
  );
}

export function PublicFooter() {
  const { navigate, openPortal, openContactSupport, isAdminUser, categories } = useApp();
  const activeCategories = categories.filter((c) => c.isActive !== false);

  return (
    <footer className="bg-[#08172B] text-sky-100/90 border-t border-sky-400/20">
      <div className="max-w-7xl mx-auto px-5 sm:px-8 pt-16 pb-12">
        {/* Top Brand & Direct Action Strip */}
        <div className="pb-12 mb-12 border-b border-sky-400/15 flex flex-col lg:flex-row lg:items-end justify-between gap-8">
          <div className="space-y-3.5 max-w-md">
            <button
              type="button"
              onClick={() => navigate('home')}
              className="inline-flex items-center text-left group"
            >
              <BrandLogo surface="dark" size="lg" />
            </button>
            <p className="text-sm leading-relaxed text-sky-200/75">
              Your Online Cyber Café — Study. Work. Achieve. Online registrations, career documents,
              academic formatting, design, and technical services handled privately from one
              organised workspace.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3">
            <button
              type="button"
              onClick={() => navigate('request')}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 sm:py-2.5 rounded-[10px] bg-[#38BDF8] text-[#08172B] text-sm font-semibold hover:bg-[#7DD3FC] transition-colors whitespace-nowrap"
            >
              <span>Start a Request</span>
              <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
            </button>
            <a
              href="https://wa.me/2349113380413?text=Hello%20OHIS%20Cyber%20Space%2C%20I%20need%20help%20with%20a%20digital%20service."
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 px-5 py-3 sm:py-2.5 rounded-[10px] border border-sky-400/30 bg-white/[0.04] text-sky-100 text-sm font-semibold hover:border-sky-300/60 hover:bg-white/[0.09] transition-colors whitespace-nowrap"
            >
              <Phone className="w-4 h-4 text-[#7DD3FC]" aria-hidden="true" />
              <span>WhatsApp 0911 338 0413</span>
            </a>
          </div>
        </div>

        {/* Navigation Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-10 lg:gap-8">
          {/* Column 1: Explore */}
          <div className="lg:col-span-3 space-y-4">
            <h3 className="text-xs font-semibold tracking-[0.14em] text-slate-400">
              Explore
            </h3>
            <ul className="space-y-2.5 text-sm">
              <li>
                <button
                  type="button"
                  onClick={() => navigate('home')}
                  className="text-slate-200 hover:text-white transition-colors"
                >
                  Home
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => navigate('catalogue')}
                  className="text-slate-200 hover:text-white transition-colors"
                >
                  Service Catalogue
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => navigate('how-it-works')}
                  className="text-slate-200 hover:text-white transition-colors"
                >
                  How It Works
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => navigate('about')}
                  className="text-slate-200 hover:text-white transition-colors"
                >
                  About OHIS Cyber Space
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => navigate('home', { hashAnchor: 'faq' })}
                  className="text-slate-200 hover:text-white transition-colors"
                >
                  Frequently Asked Questions
                </button>
              </li>
            </ul>
          </div>

          {/* Column 2: Service Categories */}
          <div className="lg:col-span-4 space-y-4">
            <h3 className="text-xs font-semibold tracking-[0.14em] text-slate-400">
              Service Categories
            </h3>
            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2.5 text-sm">
              {activeCategories.map((cat) => (
                <li key={cat.id || cat.name}>
                  <button
                    type="button"
                    onClick={() => navigate('catalogue', { category: cat.name, searchQuery: '' })}
                    className="text-left text-slate-200 hover:text-white transition-colors"
                  >
                    {cat.name}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 3: Portal & Policies */}
          <div className="lg:col-span-2 space-y-4">
            <h3 className="text-xs font-semibold tracking-[0.14em] text-slate-400">
              Client Access
            </h3>
            <ul className="space-y-2.5 text-sm">
              <li>
                <button
                  type="button"
                  onClick={() => openPortal()}
                  className="text-slate-200 hover:text-white transition-colors"
                >
                  {isAdminUser ? 'Admin Portal' : 'Customer Portal'}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => navigate('order-tracking')}
                  className="text-slate-200 hover:text-white transition-colors"
                >
                  Track an Order
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => openContactSupport()}
                  className="text-slate-200 hover:text-white transition-colors"
                >
                  Contact Support
                </button>
              </li>
              <li>
                <a
                  href="/privacy"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate('privacy');
                  }}
                  className="text-slate-200 hover:text-white transition-colors"
                >
                  Privacy Policy
                </a>
              </li>
              <li>
                <a
                  href="/terms"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate('terms');
                  }}
                  className="text-slate-200 hover:text-white transition-colors"
                >
                  Terms of Service
                </a>
              </li>
              <li>
                <a
                  href="/policies"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate('policies');
                  }}
                  className="text-slate-200 hover:text-white transition-colors"
                >
                  Service Standards
                </a>
              </li>
            </ul>
          </div>

          {/* Column 4: Verified Contact Details */}
          <div className="lg:col-span-3 space-y-4">
            <h3 className="text-xs font-semibold tracking-[0.14em] text-slate-400">
              Verified Channels
            </h3>
            <div className="space-y-3 text-sm">
              <div className="flex items-start gap-2.5">
                <Phone className="w-4 h-4 text-[#7DD3FC] shrink-0 mt-0.5" aria-hidden="true" />
                <div className="space-y-1 font-mono text-[13px] text-slate-200 tabular-nums">
                  <p>0911 338 0413</p>
                  <p>0903 979 9238</p>
                </div>
              </div>
              <div className="flex items-center gap-2.5">
                <Mail className="w-4 h-4 text-[#7DD3FC] shrink-0" aria-hidden="true" />
                <a
                  href="mailto:ohisexceptionals@gmail.com"
                  className="text-slate-200 hover:text-white transition-colors break-all"
                >
                  ohisexceptionals@gmail.com
                </a>
              </div>
              <div className="pt-2 flex items-center gap-2 text-xs text-slate-400">
                <ShieldCheck className="w-4 h-4 text-[#7DD3FC] shrink-0" aria-hidden="true" />
                <span>Private vault · Paystack secured</span>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Copyright Bar */}
        <div className="mt-14 pt-6 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <p>© 2026 OHIS Cyber Space. All rights reserved.</p>
          <div className="flex flex-wrap items-center gap-4">
            <a
              href="/privacy"
              onClick={(e) => {
                e.preventDefault();
                navigate('privacy');
              }}
              className="hover:text-sky-200 transition-colors"
            >
              Privacy Policy
            </a>
            <a
              href="/terms"
              onClick={(e) => {
                e.preventDefault();
                navigate('terms');
              }}
              className="hover:text-sky-200 transition-colors"
            >
              Terms of Service
            </a>
            <span>Online Digital Services · Study. Work. Achieve.</span>
          </div>
        </div>
      </div>
    </footer>
  );
}

export function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen flex flex-col bg-[#DFF2FE] text-[#0B1F3A]">
      <PublicHeader />
      <main className="flex-1">{children}</main>
      <PublicFooter />
    </div>
  );
}
