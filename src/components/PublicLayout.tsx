import React, { useState } from 'react';
import { UserButton } from '@clerk/clerk-react';
import { ArrowUpRight, Mail, Menu, Phone, ShieldCheck, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useAppAuth } from '../context/AuthBridge';

export function PublicHeader() {
  const { route, navigate } = useApp();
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
      action: () => {
        navigate('home', { hashAnchor: 'how-it-works' });
        setMobileOpen(false);
      },
    },
    {
      label: 'About',
      action: () => {
        navigate('home', { hashAnchor: 'about-ohis' });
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
      label: 'Portal',
      action: () => {
        navigate('customer-dashboard');
        setMobileOpen(false);
      },
    },
  ];

  return (
    <header className="sticky top-0 z-40 bg-white/90 backdrop-blur-md border-b border-slate-200/80 transition-colors">
      <div className="max-w-7xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Clean Brand Lockup */}
        <button
          type="button"
          onClick={() => navigate('home')}
          className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 group"
        >
          <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-[#0B192C] text-[#38BDF8] font-display font-bold text-base tracking-tight transition-colors group-hover:bg-[#00668A] group-hover:text-white">
            O
          </span>
          <span className="font-display text-xl font-bold tracking-tight text-[#0F172A] whitespace-nowrap shrink-0">
            OHIS <span className="font-medium text-[#00668A]">Cyber Space</span>
          </span>
        </button>

        {/* Zone 2: Five Single-Line Navigation Links */}
        <nav aria-label="Primary" className="hidden md:flex items-center gap-8">
          {navItems.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={item.action}
              className={`text-sm font-medium whitespace-nowrap shrink-0 transition-colors ${
                item.active
                  ? 'text-[#00668A] font-semibold'
                  : 'text-slate-600 hover:text-[#0F172A]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        {/* Zone 3: Primary Action & Account */}
        <div className="flex items-center gap-3 shrink-0">
          {clerkConfigured && !isSignedIn && (
            <button
              type="button"
              onClick={openSignIn}
              className="hidden sm:inline-flex items-center justify-center px-3 py-2 rounded-[10px] text-sm font-semibold text-slate-700 hover:text-[#00668A] whitespace-nowrap shrink-0 transition-colors"
            >
              Sign In
            </button>
          )}
          <button
            type="button"
            onClick={() => navigate('request')}
            className="hidden sm:inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-[10px] bg-[#00668A] text-white text-sm font-semibold whitespace-nowrap shrink-0 shadow-[0_1px_2px_rgba(11,25,44,0.12)] hover:bg-[#00516E] transition-colors"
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
            onClick={() => setMobileOpen((v) => !v)}
            className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-[10px] border border-slate-200 text-[#0F172A] hover:bg-slate-50 transition-colors"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Menu */}
      {mobileOpen && (
        <div className="md:hidden border-t border-slate-200 bg-white px-5 py-4 flex flex-col gap-1.5 shadow-lg">
          {navItems.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={item.action}
              className="text-left px-3 py-2.5 rounded-lg text-sm font-medium text-slate-700 hover:bg-[#F0F9FF] hover:text-[#00668A] transition-colors"
            >
              {item.label}
            </button>
          ))}
          {clerkConfigured && !isSignedIn && (
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                openSignIn();
              }}
              className="mt-1 inline-flex items-center justify-center px-4 py-2.5 rounded-[10px] border border-slate-200 text-[#0B192C] text-sm font-semibold"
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
            className="mt-2 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-[10px] bg-[#00668A] text-white text-sm font-semibold"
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
  const { navigate, categories } = useApp();
  const activeCategories = categories.filter((c) => c.isActive !== false);

  return (
    <footer className="bg-[#0B192C] text-slate-300 border-t border-slate-800/80">
      <div className="max-w-7xl mx-auto px-5 sm:px-8 pt-16 pb-12">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10 lg:gap-8">
          {/* Column 1: Brand & Business Overview */}
          <div className="lg:col-span-4 space-y-4 pr-2">
            <button
              type="button"
              onClick={() => navigate('home')}
              className="inline-flex items-center gap-2.5 text-left"
            >
              <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-[#38BDF8] text-[#0B192C] font-display font-bold text-base">
                O
              </span>
              <span className="font-display text-xl font-bold tracking-tight text-white">
                OHIS Cyber Space
              </span>
            </button>
            <p className="text-sm leading-relaxed text-slate-400 max-w-sm">
              Your Online Cyber Café — Study. Work. Achieve. Dependable online registrations, career documents, academic formatting, graphic design, and technology assistance handled from one organised workspace.
            </p>
            <div className="pt-2 inline-flex items-center gap-2 text-xs text-slate-400">
              <ShieldCheck className="w-4 h-4 text-[#38BDF8] shrink-0" aria-hidden="true" />
              <span>Private file handling · Paystack verified payments</span>
            </div>
          </div>

          {/* Column 2: Quick Navigation */}
          <div className="lg:col-span-2 space-y-4">
            <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-white">
              Quick Links
            </h3>
            <ul className="space-y-2.5 text-sm">
              <li>
                <button
                  type="button"
                  onClick={() => navigate('home')}
                  className="text-slate-300 hover:text-[#38BDF8] transition-colors"
                >
                  Home
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => navigate('catalogue')}
                  className="text-slate-300 hover:text-[#38BDF8] transition-colors"
                >
                  Service Catalogue
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => navigate('home', { hashAnchor: 'how-it-works' })}
                  className="text-slate-300 hover:text-[#38BDF8] transition-colors"
                >
                  How OHIS Cyber Space Works
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => navigate('home', { hashAnchor: 'about-ohis' })}
                  className="text-slate-300 hover:text-[#38BDF8] transition-colors"
                >
                  Why Choose OHIS Cyber Space
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => navigate('home', { hashAnchor: 'faq' })}
                  className="text-slate-300 hover:text-[#38BDF8] transition-colors"
                >
                  FAQ
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => navigate('customer-dashboard')}
                  className="text-slate-300 hover:text-[#38BDF8] transition-colors"
                >
                  Customer Portal
                </button>
              </li>
            </ul>
          </div>

          {/* Column 3: Service Categories */}
          <div className="lg:col-span-3 space-y-4">
            <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-white">
              Service Categories
            </h3>
            <ul className="space-y-2.5 text-sm">
              {activeCategories.map((cat) => (
                <li key={cat.id || cat.name}>
                  <button
                    type="button"
                    onClick={() => navigate('catalogue', { category: cat.name, searchQuery: '' })}
                    className="text-left text-slate-300 hover:text-[#38BDF8] transition-colors"
                  >
                    {cat.name}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 4: Verified Contact & Support */}
          <div className="lg:col-span-3 space-y-4">
            <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-white">
              Contact &amp; Support
            </h3>
            <div className="space-y-3 text-sm">
              <div className="flex items-start gap-2.5">
                <Phone className="w-4 h-4 text-[#38BDF8] shrink-0 mt-0.5" aria-hidden="true" />
                <div className="space-y-1 font-mono text-[13px] text-slate-200 tabular-nums">
                  <p>0911 338 0413</p>
                  <p>0903 979 9238</p>
                </div>
              </div>
              <div className="flex items-center gap-2.5">
                <Mail className="w-4 h-4 text-[#38BDF8] shrink-0" aria-hidden="true" />
                <a
                  href="mailto:support@ohiscyberspace.com"
                  className="text-slate-300 hover:text-[#38BDF8] transition-colors break-all"
                >
                  support@ohiscyberspace.com
                </a>
              </div>
            </div>

            <div className="pt-3 border-t border-white/10 space-y-2 text-sm">
              <button
                type="button"
                onClick={() => navigate('order-tracking')}
                className="block text-slate-300 hover:text-[#38BDF8] transition-colors"
              >
                Track an Existing Order
              </button>
              <button
                type="button"
                onClick={() => navigate('messaging')}
                className="block text-slate-300 hover:text-[#38BDF8] transition-colors"
              >
                Message Support
              </button>
            </div>
          </div>
        </div>

        {/* Bottom Copyright Bar */}
        <div className="mt-12 pt-6 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-400">
          <p>© 2026 OHIS Cyber Space. All rights reserved.</p>
          <p>Online Digital Services · Study. Work. Achieve.</p>
        </div>
      </div>
    </footer>
  );
}

export function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen flex flex-col bg-white text-[#0F172A]">
      <PublicHeader />
      <main className="flex-1">{children}</main>
      <PublicFooter />
    </div>
  );
}
