import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Clock,
  Compass,
  CreditCard,
  Download,
  FileText,
  Headset,
  Laptop,
  Mail,
  MessageCircle,
  MessageSquare,
  PackageCheck,
  Receipt,
  Search,
  Send,
  ShieldCheck,
  Star,
} from 'lucide-react';
import { EditorialCtaBand } from '../components/EditorialCtaBand';
import { OhisMark } from '../components/OhisMark';
import { PublicLayout } from '../components/PublicLayout';
import { Reveal } from '../components/Reveal';
import { SafeImage } from '../components/SafeImage';
import { ServiceCategoriesSection } from '../components/ServiceCategoriesSection';
import { ServiceIcon } from '../components/ServiceIcon';
import { useApp } from '../context/AppContext';
import { buildWhatsAppSupportUrl, resolveServiceProposalMode } from '../data/pricing';
import { ASSETS, formatNaira } from '../data/seed';

const JOURNEY_STEPS = [
  {
    number: '01',
    title: 'Explore services',
    description: 'Browse our organised categories or search directly for the task you need.',
    Icon: Compass,
  },
  {
    number: '02',
    title: 'Submit a request',
    description: 'Share your instructions and upload any required documents securely.',
    Icon: Send,
  },
  {
    number: '03',
    title: 'Receive a quotation',
    description: 'Get a clear, transparent breakdown before any work begins.',
    Icon: Receipt,
  },
  {
    number: '04',
    title: 'Approve and pay',
    description: 'Confirm your quote and pay safely via Paystack with instant receipts.',
    Icon: CreditCard,
  },
  {
    number: '05',
    title: 'Track progress',
    description: 'Follow every stage live in your personal portal with clear updates.',
    Icon: FileText,
  },
  {
    number: '06',
    title: 'Receive completed work',
    description: 'Review your finished files, request edits if needed, and download.',
    Icon: PackageCheck,
  },
];

const WHY_BENEFITS = [
  {
    title: 'No physical visit required',
    description:
      'Submit documents, approve quotes, and receive finished work directly from your phone or laptop—without waiting in line at a café.',
    Icon: Laptop,
  },
  {
    title: 'Private, careful document handling',
    description:
      'Exam slips, transcripts, IDs, and career files stay organised inside your personal account rather than buried in casual chat threads.',
    Icon: ShieldCheck,
  },
  {
    title: 'Clear turnaround & honest pricing',
    description:
      'Every service shows upfront starting prices, clear timelines, and optional express delivery for tight academic or career deadlines.',
    Icon: Clock,
  },
  {
    title: 'Dependable support from start to finish',
    description:
      'Stay updated at every milestone and reach a real specialist directly inside your order thread whenever you have a question.',
    Icon: Headset,
  },
];

const FAQS = [
  {
    q: 'Do I need an account before browsing or asking questions?',
    a: 'No. You can explore every service category, review starting prices, and search freely without signing in. An account is only needed when you submit an order so your files, tracking updates, and receipts remain private.',
  },
  {
    q: 'How are service quotations calculated?',
    a: 'Standard services generate a clear quotation immediately. Multi-page documents and custom requests are reviewed against OHIS Cyber Space pricing guidelines before payment is requested.',
  },
  {
    q: 'What payment methods are accepted?',
    a: 'Online payments run securely through Paystack using debit cards, bank transfers, or USSD. Every payment saves a digital receipt inside your customer portal.',
  },
  {
    q: 'Can I request revisions after my work is delivered?',
    a: 'Yes. Once your order reaches customer review, you can inspect the finished files and either confirm completion or request adjustments directly from your order page.',
  },
];

export function HomePage() {
  const {
    categories,
    services,
    publicReviews,
    navigate,
    openPortal,
    openRequestWithHandoff,
    openContactSupport,
  } = useApp();
  const [searchText, setSearchText] = useState('');
  const [openFaq, setOpenFaq] = useState<number>(0);

  const featuredServices = services
    .filter((s) => s.isActive !== false && s.featured)
    .slice(0, 4);
  const displayedFeatured =
    featuredServices.length > 0
      ? featuredServices
      : services.filter((s) => s.isActive !== false).slice(0, 4);

  // Non-sticky "How It Works" animated step progression (scroll-triggered + interactive)
  const howSectionRef = useRef<HTMLElement>(null);
  const [howInView, setHowInView] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  });
  const [activeHowStep, setActiveHowStep] = useState<number>(0);
  const [howUserFocused, setHowUserFocused] = useState<boolean>(false);

  // "Why Choose OHIS Cyber space" viewport bloom & photographic settle state
  const whySectionRef = useRef<HTMLElement>(null);
  const [whyVisible, setWhyVisible] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  });

  // "Your Personal Workspace" viewport slide-in & subtle background parallax refs
  const workspaceSectionRef = useRef<HTMLElement>(null);
  const workspaceBgRef = useRef<HTMLDivElement>(null);
  const [workspaceVisible, setWorkspaceVisible] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  });

  // Subtle depth parallax for "Your Personal Workspace" background photo
  useEffect(() => {
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    if (reduced) return;

    let rafId = 0;

    const updateOnScroll = () => {
      rafId = 0;
      const vh = window.innerHeight || 1;
      const wsEl = workspaceSectionRef.current;
      const wsBgEl = workspaceBgRef.current;
      if (wsEl && wsBgEl) {
        const wsRect = wsEl.getBoundingClientRect();
        if (wsRect.bottom > -80 && wsRect.top < vh + 80) {
          const ratio = (vh - wsRect.top) / (vh + wsRect.height);
          const clamped = Math.max(0, Math.min(1, ratio));
          const offsetPx = (clamped - 0.5) * 24;
          wsBgEl.style.transform = `translate3d(0, ${offsetPx.toFixed(2)}px, 0) scale(1.05)`;
        }
      }
    };

    const scheduleUpdate = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(updateOnScroll);
      }
    };

    updateOnScroll();
    window.addEventListener('scroll', scheduleUpdate, { passive: true });
    window.addEventListener('resize', scheduleUpdate, { passive: true });

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', scheduleUpdate);
      window.removeEventListener('resize', scheduleUpdate);
    };
  }, []);

  // Viewport observers for How It Works, Why Choose OHIS, and Your Personal Workspace
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') {
      setHowInView(true);
      setActiveHowStep(JOURNEY_STEPS.length - 1);
      setWhyVisible(true);
      setWorkspaceVisible(true);
      return;
    }

    const observers: IntersectionObserver[] = [];

    if (!howInView && howSectionRef.current) {
      const obs = new IntersectionObserver(
        (entries) => {
          if (entries.some((e) => e.isIntersecting)) {
            setHowInView(true);
            obs.disconnect();
          }
        },
        { threshold: 0.22 }
      );
      obs.observe(howSectionRef.current);
      observers.push(obs);
    }

    if (!whyVisible && whySectionRef.current) {
      const obs = new IntersectionObserver(
        (entries) => {
          if (entries.some((e) => e.isIntersecting)) {
            setWhyVisible(true);
            obs.disconnect();
          }
        },
        { threshold: 0.14 }
      );
      obs.observe(whySectionRef.current);
      observers.push(obs);
    }

    if (!workspaceVisible && workspaceSectionRef.current) {
      const obs = new IntersectionObserver(
        (entries) => {
          if (entries.some((e) => e.isIntersecting)) {
            setWorkspaceVisible(true);
            obs.disconnect();
          }
        },
        { threshold: 0.16 }
      );
      obs.observe(workspaceSectionRef.current);
      observers.push(obs);
    }

    return () => {
      observers.forEach((o) => o.disconnect());
    };
  }, [howInView, whyVisible, workspaceVisible]);

  // Smooth sequential reveal of steps 01 -> 06 when How It Works enters view (zero scroll-lock)
  useEffect(() => {
    if (!howInView || howUserFocused) return;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    if (reduced) {
      setActiveHowStep(JOURNEY_STEPS.length - 1);
      return;
    }
    let current = 0;
    setActiveHowStep(0);
    const interval = window.setInterval(() => {
      current += 1;
      if (current >= JOURNEY_STEPS.length) {
        window.clearInterval(interval);
        return;
      }
      setActiveHowStep(current);
    }, 520);
    return () => window.clearInterval(interval);
  }, [howInView, howUserFocused]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchText.trim();
    if (!q) {
      navigate('catalogue', { searchQuery: '', category: 'All Categories' });
      return;
    }
    const lower = q.toLowerCase();
    if (lower.includes('jamb') || lower.includes('waec') || lower.includes('exam')) {
      navigate('catalogue', { searchQuery: 'registration', category: 'All Categories' });
      return;
    }
    navigate('catalogue', { searchQuery: q, category: 'All Categories' });
  };

  return (
    <PublicLayout>
      {/* 1. HERO SECTION — Welcoming shared laptop workspace with natural colours & Sky Blue readability scrim */}
      <section className="relative overflow-hidden bg-[#D6EEFE] border-b border-sky-300/75">
        <div className="absolute inset-0 z-0">
          <SafeImage
            src={ASSETS.heroWorkspace}
            alt="People collaborating over laptops in a welcoming digital workspace"
            className="w-full h-full object-cover object-[64%_26%] md:object-[72%_center] lg:object-right"
            fallbackLabel="OHIS Cyber Space"
          />
          {/* Mobile vertical sky-blue scrim: preserves vibrant photo across upper portion while ensuring crisp copy below */}
          <div
            className="md:hidden absolute inset-0 bg-gradient-to-b from-transparent via-[#DFF2FE]/88 via-[42%] to-[#DFF2FE]"
            aria-hidden="true"
          />
          {/* Tablet & Desktop localized left sky-blue scrim: keeps right half in rich natural colour */}
          <div
            className="hidden md:block absolute inset-0 bg-gradient-to-r from-[#CFEAFE] via-[#DFF2FE]/92 via-[40%] to-transparent"
            aria-hidden="true"
          />
          <div
            className="hidden md:block absolute inset-0 bg-gradient-to-t from-[#DFF2FE]/65 via-transparent to-[#CFEAFE]/20 lg:from-[#DFF2FE]/35"
            aria-hidden="true"
          />
        </div>

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-8 pt-40 pb-20 sm:pt-56 sm:pb-28 md:pt-24 md:pb-32 lg:pt-28 lg:pb-36">
          <div className="max-w-xl lg:max-w-2xl space-y-5 sm:space-y-6">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#0369A1]">
              OHIS Cyber Space · Study. Work. Achieve.
            </p>

            <h1 className="font-display font-bold text-4xl sm:text-5xl md:text-6xl lg:text-[68px] leading-[1.03] tracking-[-0.03em] text-[#0B1F3A] [text-wrap:balance]">
              Your Online Cyber Café.
            </h1>

            <p className="text-sm sm:text-base md:text-lg leading-relaxed text-[#1E3A5F] max-w-xl">
              School and exam registrations, professional CVs, academic formatting, graphic design, and dependable tech assistance—handled carefully online from one organised place.
            </p>

            <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3 sm:gap-3.5 pt-2">
              <button
                type="button"
                onClick={() => navigate('catalogue')}
                className="inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-[10px] bg-[#0B1F3A] text-white text-sm font-semibold whitespace-nowrap shadow-[0_10px_26px_-8px_rgba(11,31,58,0.5)] hover:bg-[#0369A1] hover:-translate-y-0.5 transition-all duration-200"
              >
                <span>Explore Services</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => navigate('request')}
                className="inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-[10px] bg-[#F2F9FF]/95 text-[#0B1F3A] border border-sky-300 text-sm font-semibold whitespace-nowrap hover:border-[#0B1F3A] hover:bg-[#F7FBFF] transition-all duration-200"
              >
                <span>Request Assistance</span>
              </button>
            </div>

            <div className="pt-5 border-t border-sky-400/45 flex flex-wrap items-center gap-x-4 sm:gap-x-6 gap-y-2 text-xs sm:text-sm font-medium text-[#1E3A5F]">
              <span className="tabular-nums">80+ Clients Served</span>
              <span className="text-sky-500/60" aria-hidden="true">|</span>
              <span>Paystack Secured</span>
              <span className="text-sky-500/60" aria-hidden="true">|</span>
              <span>Real-Time Order Tracking</span>
            </div>
          </div>
        </div>
      </section>

      {/* 2. INTEGRATED SERVICE SEARCH — Natural, human, zero "AI" badges */}
      <section className="max-w-5xl mx-auto px-4 sm:px-8 -mt-8 sm:-mt-12 pb-12 sm:pb-16 relative z-20">
        <div className="bg-[#F2F9FF] border border-sky-300/90 rounded-2xl p-5 sm:p-8 shadow-[0_22px_54px_-24px_rgba(11,31,58,0.24)] space-y-5">
          <div className="space-y-1">
            <h2 className="font-display text-2xl sm:text-[26px] font-bold tracking-tight text-[#0B1F3A]">
              What do you need help with today?
            </h2>
            <p className="text-sm text-[#33506E]">
              Browse the catalogue or describe what you need in plain language so OHIS can match the right service and estimate.
            </p>
          </div>

          <form onSubmit={handleSearchSubmit} className="flex flex-col sm:flex-row gap-3">
            <label className="flex-1 relative flex items-center">
              <span className="sr-only">Search services or describe your task</span>
              <Search
                className="w-4 h-4 text-[#5A7FA3] absolute left-4 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="e.g. I need help registering for JAMB, ATS CV, project formatting..."
                className="w-full pl-11 pr-4 py-3.5 rounded-[10px] bg-[#E5F4FE] border border-sky-300/80 text-[#0B1F3A] placeholder:text-[#5A7FA3] text-sm sm:text-base focus:bg-[#F7FBFF] focus:border-[#0369A1] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]/35 transition-colors"
              />
            </label>
            <div className="flex flex-wrap sm:flex-nowrap gap-2.5 shrink-0">
              <button
                type="submit"
                className="flex-1 sm:flex-none inline-flex items-center justify-center px-5 py-3.5 rounded-[10px] bg-[#0B1F3A] text-white text-sm font-semibold whitespace-nowrap hover:bg-[#0369A1] transition-colors duration-200"
              >
                Find Service
              </button>
              <button
                type="button"
                onClick={() =>
                  openRequestWithHandoff({
                    mode: 'describe',
                    descriptionPrompt: searchText.trim() || undefined,
                  })
                }
                className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-5 py-3.5 rounded-[10px] bg-[#D4EEFE] text-[#0369A1] border border-sky-300 text-sm font-semibold whitespace-nowrap hover:bg-[#BFE4FC] hover:border-[#0369A1] transition-colors duration-200"
              >
                <OhisMark className="w-4 h-4" />
                <span>Ask OHIS</span>
              </button>
            </div>
          </form>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1 text-xs">
            <span className="text-[#5A7FA3] font-medium">Common requests:</span>
            {[
              { label: 'Exam & School Registrations', id: 'srv-registrations' },
              { label: 'Professional CV & Resume', id: 'srv-cv' },
              { label: 'Project Compilation', id: 'srv-project-compilation' },
              { label: 'Python & Data Analysis', id: 'srv-python-data' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate('service-details', { serviceId: item.id })}
                className="text-[#1E3A5F] hover:text-[#0369A1] font-medium underline-offset-4 hover:underline transition-colors"
              >
                {item.label}
              </button>
            ))}
          </div>

          {/* Always-Visible Short 3-Step Process Strip */}
          <div className="pt-4 border-t border-sky-200/90 grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <div className="flex items-start gap-2.5">
              <span className="font-mono font-bold text-[#0369A1] shrink-0">01</span>
              <p className="text-[#1E3A5F] leading-snug">
                <strong className="text-[#0B1F3A] font-semibold">
                  Choose a service or tell us what you need
                </strong>{' '}
                — pick from our catalogue or message us directly.
              </p>
            </div>
            <div className="flex items-start gap-2.5">
              <span className="font-mono font-bold text-[#0369A1] shrink-0">02</span>
              <p className="text-[#1E3A5F] leading-snug">
                <strong className="text-[#0B1F3A] font-semibold">
                  We confirm your price before work begins
                </strong>{' '}
                — clear Naira pricing upfront with zero surprises.
              </p>
            </div>
            <div className="flex items-start gap-2.5">
              <span className="font-mono font-bold text-[#0369A1] shrink-0">03</span>
              <p className="text-[#1E3A5F] leading-snug">
                <strong className="text-[#0B1F3A] font-semibold">
                  Track progress &amp; download your files
                </strong>{' '}
                — review finished work privately inside your portal.
              </p>
            </div>
          </div>

          {/* Always-Visible Contact & Trust Policy Links */}
          <div className="pt-3.5 border-t border-sky-200/80 flex flex-wrap items-center justify-between gap-x-5 gap-y-2 text-xs">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
              <a
                href={buildWhatsAppSupportUrl(
                  'Hello OHIS Cyber Space, I would like to ask about a digital service.'
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 font-semibold text-[#15803D] hover:text-[#166534] transition-colors"
              >
                <MessageCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>WhatsApp: 0911 338 0413</span>
              </a>
              <span className="text-sky-300" aria-hidden="true">·</span>
              <a
                href="mailto:ohisexceptionals@gmail.com"
                className="inline-flex items-center gap-1.5 font-semibold text-[#0B1F3A] hover:text-[#0369A1] transition-colors"
              >
                <Mail className="w-3.5 h-3.5 text-[#0369A1] shrink-0" aria-hidden="true" />
                <span>ohisexceptionals@gmail.com</span>
              </a>
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[#33506E]">
              <button
                type="button"
                onClick={() => navigate('privacy')}
                className="font-medium hover:text-[#0369A1] underline underline-offset-4"
              >
                How your files are handled
              </button>
              <span className="text-sky-300" aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => navigate('terms')}
                className="font-medium hover:text-[#0369A1] underline underline-offset-4"
              >
                Revisions, refunds &amp; cancellations
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 3. SERVICE CATEGORIES */}
      <ServiceCategoriesSection />

      {/* 3B. FEATURED SERVICES — Highlighted popular offerings directly from live catalogue */}
      {displayedFeatured.length > 0 && (
        <section className="bg-[#DFF2FE] border-b border-sky-300/75 py-16 lg:py-20">
          <div className="max-w-7xl mx-auto px-5 sm:px-8 space-y-10">
            <Reveal>
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                <div className="max-w-2xl space-y-2">
                  <p className="text-xs font-semibold tracking-[0.16em] text-[#0369A1]">
                    Featured Services
                  </p>
                  <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#0B1F3A] leading-tight [text-wrap:balance]">
                    Most requested digital tasks on OHIS Cyber Space.
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('catalogue')}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0369A1] hover:text-[#0B1F3A] transition-colors whitespace-nowrap shrink-0"
                >
                  <span>Explore full catalogue</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </Reveal>

            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
              {displayedFeatured.map((svc, idx) => {
                const mode = resolveServiceProposalMode(svc, 'Standard', 1);
                const cardImg =
                  svc.imageUrl || categories.find((c) => c.name === svc.category)?.image || '';
                return (
                  <Reveal key={svc.id} delayMs={idx * 55} className="flex">
                    <article className="group w-full rounded-2xl bg-[#F2F9FF] border border-sky-300/80 overflow-hidden flex flex-col justify-between hover:border-[#0369A1] hover:shadow-[0_18px_36px_-24px_rgba(11,31,58,0.28)] transition-all duration-200">
                      <div>
                        <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#0B1F3A]">
                          {cardImg ? (
                            <>
                              <SafeImage
                                src={cardImg}
                                alt={svc.name}
                                fallbackLabel={svc.name}
                                className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                              />
                              <div
                                className="absolute inset-0 bg-gradient-to-t from-[#0B1F3A]/65 via-[#0B1F3A]/15 to-transparent"
                                aria-hidden="true"
                              />
                            </>
                          ) : (
                            <div className="w-full h-full bg-gradient-to-br from-[#0B1F3A] via-[#12345C] to-[#0369A1] flex items-center justify-center">
                              <ServiceIcon iconKey={svc.iconKey} className="w-10 h-10 text-[#7DD3FC]/80" />
                            </div>
                          )}
                          <div className="absolute inset-x-3.5 bottom-2.5 flex items-center justify-between gap-2">
                            <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-[#0B1F3A]/85 border border-sky-300/30 text-[#7DD3FC] backdrop-blur-xs">
                              <ServiceIcon iconKey={svc.iconKey} className="w-4 h-4" />
                            </span>
                            <span className="text-[11px] font-semibold text-white drop-shadow-xs">
                              {mode}
                            </span>
                          </div>
                        </div>

                        <div className="p-5 sm:p-6 pb-4 space-y-1.5">
                          <h3 className="font-display text-xl font-bold text-[#0B1F3A] leading-snug">
                            {svc.name}
                          </h3>
                          <p className="text-xs text-[#4B6B8A]">
                            {svc.category} · {svc.turnaround}
                          </p>
                          <p className="text-sm leading-relaxed text-[#33506E] line-clamp-2 pt-1">
                            {svc.description}
                          </p>
                        </div>
                      </div>

                      <div className="px-5 sm:px-6 pb-5 sm:pb-6 pt-4 border-t border-sky-200/80 flex flex-wrap items-end justify-between gap-3">
                        <div>
                          <p className="text-[11px] font-medium text-[#5A7FA3]">Starting from</p>
                          <p className="font-display text-2xl font-bold text-[#0B1F3A] tabular-nums">
                            {formatNaira(svc.basePrice)}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => navigate('service-details', { serviceId: svc.id })}
                            className="px-3 py-2 rounded-lg text-xs font-semibold text-[#1E3A5F] hover:text-[#0B1F3A] hover:bg-[#D4EEFE] transition-colors whitespace-nowrap"
                          >
                            Details
                          </button>
                          <button
                            type="button"
                            onClick={() => navigate('request', { serviceId: svc.id })}
                            className="inline-flex items-center gap-1 px-3.5 py-2 rounded-lg bg-[#0B1F3A] text-white text-xs font-semibold hover:bg-[#0369A1] transition-colors whitespace-nowrap"
                          >
                            <span>Request</span>
                            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    </article>
                  </Reveal>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* 4. HOW OHIS CYBER SPACE WORKS — Deep Blue Architectural 6-Step Showcase (Zero Scroll-Lock) */}
      <section
        id="how-it-works"
        ref={howSectionRef}
        className="bg-gradient-to-b from-[#0B1F3A] via-[#0E2748] to-[#0B1F3A] text-white py-20 lg:py-24 relative overflow-hidden"
      >
        <div
          className="pointer-events-none absolute -top-24 right-1/4 w-[460px] h-[460px] rounded-full opacity-20 blur-3xl"
          style={{ background: 'radial-gradient(circle, #38BDF8 0%, transparent 70%)' }}
          aria-hidden="true"
        />
        <div className="relative z-10 w-full max-w-7xl mx-auto px-5 sm:px-8">
          <Reveal>
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-14">
              <div className="max-w-2xl">
                <p className="text-xs font-semibold tracking-[0.16em] text-[#7DD3FC]">
                  How OHIS Cyber Space Works
                </p>
                <h2 className="mt-2 font-display text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-tight text-white leading-tight [text-wrap:balance]">
                  Six straightforward steps from request to finished delivery.
                </h2>
                <p className="mt-2 text-base text-sky-100/80">
                  A clear, trackable journey designed so you always know what happens next. Hover or tap any step to inspect the flow.
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate('how-it-works')}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#7DD3FC] hover:text-white hover:underline whitespace-nowrap shrink-0"
              >
                <span>Read full step-by-step guide</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </Reveal>

          <div className="relative">
            {/* Wide Desktop Animated Horizontal Connecting Track */}
            <div
              className="hidden xl:block absolute top-6 left-[8.333%] right-[8.333%] h-[2px] bg-sky-400/25 rounded-full overflow-hidden"
              aria-hidden="true"
            >
              <div
                className="h-full bg-gradient-to-r from-[#0284C7] via-[#38BDF8] to-[#BAE6FD] origin-left transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]"
                style={{
                  transform: `scaleX(${
                    howInView ? activeHowStep / (JOURNEY_STEPS.length - 1) : 0
                  })`,
                }}
              />
            </div>

            <ol className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-5 sm:gap-6 xl:gap-4 relative">
              {JOURNEY_STEPS.map((step, index) => {
                const StepIcon = step.Icon;
                const isReached = howInView && index <= activeHowStep;
                const isCurrent = howInView && index === activeHowStep;
                return (
                  <li
                    key={step.number}
                    onMouseEnter={() => {
                      setHowUserFocused(true);
                      setActiveHowStep(index);
                    }}
                    onClick={() => {
                      setHowUserFocused(true);
                      setActiveHowStep(index);
                    }}
                    className={`cursor-pointer rounded-2xl p-3.5 sm:p-3 xl:-m-3 flex sm:flex-col items-start xl:items-center xl:text-center gap-4 transition-all duration-300 ${
                      isCurrent
                        ? 'bg-white/[0.08] ring-1 ring-sky-400/35'
                        : 'hover:bg-white/[0.04]'
                    }`}
                  >
                    <div
                      className={`relative z-10 w-12 h-12 rounded-full flex items-center justify-center shrink-0 border-2 transition-all duration-400 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                        isCurrent
                          ? 'bg-[#38BDF8] border-[#7DD3FC] text-[#08172B] scale-110 shadow-[0_10px_26px_-6px_rgba(56,189,248,0.6)]'
                          : isReached
                          ? 'bg-[#0369A1] border-[#38BDF8] text-white shadow-[0_6px_16px_-8px_rgba(56,189,248,0.45)]'
                          : 'bg-[#10294C] border-sky-400/35 text-sky-200/70'
                      }`}
                    >
                      <StepIcon className="w-5 h-5" aria-hidden="true" />
                    </div>

                    <div className="space-y-1.5 pt-0.5 xl:pt-1 min-w-0">
                      <p
                        className={`font-mono text-[11px] font-semibold tracking-wider transition-colors duration-300 ${
                          isReached ? 'text-[#7DD3FC]' : 'text-sky-300/55'
                        }`}
                      >
                        Step {step.number}
                      </p>
                      <h3
                        className={`font-display text-lg font-bold leading-snug transition-colors duration-300 ${
                          isReached ? 'text-white' : 'text-sky-100/75'
                        }`}
                      >
                        {step.title}
                      </h3>
                      <p className="text-sm leading-relaxed text-sky-100/75">
                        {step.description}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ol>
          </div>
        </div>
      </section>

      {/* 5. WHY CHOOSE OHIS CYBER SPACE? — Rich Sky-Blue Asymmetric Editorial Section */}
      <section
        id="about-ohis"
        ref={whySectionRef}
        className="relative overflow-hidden bg-gradient-to-br from-[#CBE7FD] via-[#DDF1FE] to-[#C2E3FC] border-t border-sky-300/80 py-20 lg:py-28"
      >
        {/* Subtle Ambient Gradient Lighting & Delicate Architectural Arcs */}
        <div
          className="pointer-events-none absolute -top-28 -left-24 w-[460px] h-[460px] rounded-full opacity-55 blur-3xl ohis-ambient-drift"
          style={{ background: 'radial-gradient(circle, #7DD3FC 0%, transparent 70%)' }}
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -bottom-32 right-0 w-[520px] h-[520px] rounded-full opacity-45 blur-3xl ohis-ambient-drift-reverse"
          style={{ background: 'radial-gradient(circle, #38BDF8 0%, transparent 72%)' }}
          aria-hidden="true"
        />
        <svg
          className="pointer-events-none absolute inset-0 w-full h-full opacity-[0.42]"
          viewBox="0 0 1440 720"
          fill="none"
          preserveAspectRatio="xMidYMid slice"
          aria-hidden="true"
        >
          <circle cx="1240" cy="140" r="360" stroke="#38BDF8" strokeWidth="1" strokeOpacity="0.45" />
          <circle cx="1240" cy="140" r="520" stroke="#7DD3FC" strokeWidth="1" strokeOpacity="0.55" />
          <path
            d="M-80 620C240 460 560 490 880 610C1120 700 1320 650 1520 520"
            stroke="#38BDF8"
            strokeWidth="1"
            strokeOpacity="0.38"
          />
        </svg>

        <div className="relative z-10 max-w-7xl mx-auto px-5 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
          {/* Left Column — Anchored Editorial Intro */}
          <div
            className={`lg:col-span-5 space-y-4 lg:sticky lg:top-28 transition-[opacity,transform] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              whyVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'
            }`}
          >
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#0369A1]">
              Why Choose OHIS Cyber Space?
            </p>
            <h2 className="font-display text-3xl sm:text-4xl lg:text-[44px] font-bold tracking-tight text-[#0B1F3A] leading-[1.08] [text-wrap:balance]">
              A calmer, more dependable way to get digital work done.
            </h2>
            <p className="text-base leading-relaxed text-[#1E3A5F] max-w-md pt-1">
              OHIS Cyber Space replaces crowded physical cyber cafés and scattered messaging threads with one structured digital workspace—so your documents, quotations, and deadlines stay completely under control.
            </p>
            <button
              type="button"
              onClick={() => navigate('about')}
              className="pt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-[#0369A1] hover:text-[#0B1F3A] hover:underline"
            >
              <span>Learn more about OHIS Cyber Space</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          {/* Right Column — Airy Unboxed 2×2 Editorial Benefits (No Bulky Cards or Heavy Borders) */}
          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-x-10 gap-y-10">
            {WHY_BENEFITS.map((benefit, idx) => {
              const BenefitIcon = benefit.Icon;
              return (
                <div
                  key={benefit.title}
                  style={{ transitionDelay: `${90 + idx * 85}ms` }}
                  className={`group pt-6 border-t border-sky-400/50 space-y-3.5 transition-[opacity,transform] duration-600 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    whyVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-3'
                  }`}
                >
                  <div className="w-11 h-11 rounded-full bg-[#0B1F3A] text-[#38BDF8] flex items-center justify-center transition-colors duration-300 group-hover:bg-[#0369A1] group-hover:text-white">
                    <BenefitIcon className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div className="space-y-1.5">
                    <h3 className="font-display text-xl sm:text-[22px] font-bold text-[#0B1F3A] leading-snug">
                      {benefit.title}
                    </h3>
                    <p className="text-sm sm:text-[15px] leading-relaxed text-[#1E3A5F]">
                      {benefit.description}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Smooth Sky-Blue Transition Buffer Between Editorial & Photographic Showcase */}
      <div
        className="h-10 sm:h-14 bg-gradient-to-b from-[#C2E3FC] via-[#D6EEFE] to-[#DFF2FE]"
        aria-hidden="true"
      />

      {/* 6. YOUR PERSONAL WORKSPACE — Vibrant Natural Photo + Floating OHIS Customer Dashboard Preview */}
      <section
        ref={workspaceSectionRef}
        className="relative overflow-hidden bg-[#DFF2FE] md:min-h-[580px] lg:min-h-[640px] flex items-end md:items-center border-b border-sky-300/75"
      >
        {/* Full-Width Background Photograph with Subtle Scroll Depth Parallax */}
        <div
          ref={workspaceBgRef}
          className="absolute inset-0 z-0 will-change-transform"
          style={{ transform: 'translate3d(0, 0, 0) scale(1.05)' }}
        >
          <SafeImage
            src={ASSETS.portalPreview}
            alt="Customer managing digital orders comfortably inside the OHIS Cyber Space portal"
            className="w-full h-full object-cover object-[70%_16%] sm:object-[72%_18%] md:object-[74%_20%] lg:object-[right_center]"
            fallbackLabel="Customer Portal Workspace"
          />
        </div>

        {/* Mobile Overlay: Keeps the natural photo vivid across the top ~40%, softly fading into Sky Blue below */}
        <div
          className="md:hidden absolute inset-0 z-[1] bg-gradient-to-b from-transparent via-[#DFF2FE]/86 via-[40%] to-[#DFF2FE]"
          aria-hidden="true"
        />

        {/* Tablet & Desktop Localized Left Sky-Blue Scrim: keeps right photo vibrant */}
        <div
          className="hidden md:block absolute inset-0 z-[1] bg-gradient-to-r from-[#DFF2FE]/96 via-[#DFF2FE]/86 via-[42%] to-transparent"
          aria-hidden="true"
        />

        <div className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-8 pt-48 pb-14 sm:pt-64 sm:pb-16 md:py-20 lg:py-24 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-8 items-end">
          {/* Left Copy Column */}
          <div className="lg:col-span-6 max-w-xl space-y-6 lg:py-6">
            <div
              className={`space-y-3 transition-[opacity,transform] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                workspaceVisible ? 'opacity-100 translate-x-0' : 'opacity-0 -translate-x-5'
              }`}
            >
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#00668A]">
                Your Personal Workspace
              </p>
              <h2 className="font-display text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-tight text-[#0B192C] leading-tight [text-wrap:balance]">
                Every order, receipt, and completed file in one private portal.
              </h2>
              <p className="text-base leading-relaxed text-slate-700">
                Sign in anytime to review quotations, check live order stages, download completed documents, or message your assigned specialist without repeating yourself.
              </p>
            </div>

            <ul className="space-y-3.5 pt-1">
              {[
                'Live stage-by-stage order tracking with clear next steps',
                'Organised archive of uploaded documents and final deliverables',
                'Direct order messaging threads and Paystack digital receipts',
              ].map((line, idx) => (
                <li
                  key={line}
                  style={{ transitionDelay: `${140 + idx * 80}ms` }}
                  className={`flex items-start gap-3 transition-[opacity,transform] duration-600 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    workspaceVisible ? 'opacity-100 translate-x-0' : 'opacity-0 -translate-x-4'
                  }`}
                >
                  <CheckCircle2
                    className="w-5 h-5 text-[#00668A] shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <span className="text-sm sm:text-base font-medium text-[#0F172A]">{line}</span>
                </li>
              ))}
            </ul>

            <div
              style={{ transitionDelay: '360ms' }}
              className={`pt-2 transition-[opacity,transform] duration-600 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                workspaceVisible ? 'opacity-100 translate-x-0' : 'opacity-0 -translate-x-4'
              }`}
            >
              <button
                type="button"
                onClick={() => openPortal()}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-[10px] bg-[#0B192C] text-white text-sm font-semibold whitespace-nowrap shadow-[0_10px_24px_-10px_rgba(11,25,44,0.45)] hover:bg-[#00668A] hover:-translate-y-0.5 transition-all duration-200"
              >
                <span>Open Customer Portal</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Right Foreground Corner — Floating Compact OHIS Customer Dashboard Preview (Clear of Subject's Face & Laptop) */}
          <div
            style={{ transitionDelay: '240ms' }}
            className={`lg:col-span-6 flex lg:justify-end lg:self-end transition-[opacity,transform] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              workspaceVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-5'
            }`}
          >
            <div className="w-full sm:max-w-[340px] rounded-2xl bg-[#F2F9FF]/95 backdrop-blur-md border border-sky-300/90 p-4 sm:p-5 shadow-[0_24px_54px_-18px_rgba(11,31,58,0.28)] ohis-gentle-float space-y-3.5">
              <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-sky-200/80">
                <div>
                  <p className="font-mono text-[11px] font-semibold text-[#0369A1]">
                    ORDER #OHIS-1042
                  </p>
                  <p className="text-xs font-semibold text-[#0B1F3A]">
                    Final-Year Project Compilation
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#0369A1] bg-[#D4EEFE] px-2.5 py-1 rounded-full shrink-0">
                  In Progress
                </span>
              </div>

              {/* Order Progress Bar */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-medium text-[#33506E]">Stage 6 of 10 · Formatting</span>
                  <span className="font-mono font-semibold text-[#0369A1] tabular-nums">60%</span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-[#CBE7FD] overflow-hidden">
                  <div className="h-full w-3/5 rounded-full bg-gradient-to-r from-[#0B1F3A] to-[#38BDF8]" />
                </div>
              </div>

              {/* Quotation, Payment & Deliverable Rows */}
              <div className="space-y-2 pt-0.5 text-xs">
                <div className="flex items-center justify-between gap-2 rounded-lg bg-[#E6F4FE] px-3 py-2 border border-sky-200/80">
                  <span className="inline-flex items-center gap-2 text-[#1E3A5F]">
                    <Receipt className="w-3.5 h-3.5 text-[#0369A1]" aria-hidden="true" />
                    <span>Quotation Approved</span>
                  </span>
                  <span className="font-mono font-semibold text-[#0B1F3A] tabular-nums">
                    ₦12,500
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 rounded-lg bg-[#E6F4FE] px-3 py-2 border border-sky-200/80">
                  <span className="inline-flex items-center gap-2 text-[#1E3A5F]">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                    <span>Paystack Receipt</span>
                  </span>
                  <span className="font-medium text-emerald-700">Verified</span>
                </div>
                <button
                  type="button"
                  onClick={() => openPortal()}
                  className="w-full flex items-center justify-between gap-2 rounded-lg bg-[#0B1F3A] hover:bg-[#0369A1] px-3 py-2 text-white font-semibold transition-colors"
                >
                  <span className="inline-flex items-center gap-2 truncate">
                    <FileText className="w-3.5 h-3.5 text-[#7DD3FC] shrink-0" aria-hidden="true" />
                    <span className="truncate">Project_Final.pdf</span>
                  </span>
                  <span className="inline-flex items-center gap-1 text-[11px] text-[#7DD3FC] shrink-0">
                    <Download className="w-3 h-3" aria-hidden="true" />
                    Ready
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 7. CLIENT FEEDBACK — Dedicated Saturated Sky-Blue Testimonial Section */}
      <section className="relative overflow-hidden bg-gradient-to-b from-[#CBE7FD] via-[#D8EEFE] to-[#DFF2FE] py-20 lg:py-24">
        <div
          className="pointer-events-none absolute -top-20 right-10 w-[380px] h-[380px] rounded-full opacity-40 blur-3xl"
          style={{ background: 'radial-gradient(circle, #7DD3FC 0%, transparent 70%)' }}
          aria-hidden="true"
        />

        <div className="relative z-10 max-w-7xl mx-auto px-5 sm:px-8 space-y-12">
          <Reveal>
            <div className="max-w-2xl space-y-2">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#0369A1]">
                Client Feedback
              </p>
              <h2 className="font-display text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-tight text-[#0B1F3A] leading-tight">
                Trusted by students and professionals.
              </h2>
              <p className="text-base text-[#1E3A5F]">
                Real experiences from customers who get their digital tasks done online.
              </p>
            </div>
          </Reveal>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-7 items-stretch">
            {[
              ...publicReviews.map((rev) => ({
                id: rev.id,
                quote: rev.comment,
                name: rev.customerName,
                role: rev.customerRole
                  ? `${rev.customerRole} · ${rev.serviceTitle}`
                  : `Verified Customer · ${rev.serviceTitle}`,
                avatar: rev.photoUrl,
                rating: rev.rating,
              })),
              {
                id: 'default-amina',
                quote:
                  'I needed my final-year project compiled and formatted on a tight deadline. I uploaded my chapters at night and had the print-ready PDF by morning.',
                name: 'Amina Bello',
                role: 'Final-Year Student · UNILAG',
                avatar: ASSETS.avatarAmina,
                rating: 5,
              },
              {
                id: 'default-chinedu',
                quote:
                  'Finding the right CV and cover letter package took two minutes. Approving the quote, paying with Paystack, and tracking progress felt completely effortless.',
                name: 'Chinedu Okafor',
                role: 'Graduate Trainee · Abuja',
                avatar: undefined,
                rating: 5,
              },
              {
                id: 'default-folake',
                quote:
                  'My sister’s exam registration went smoothly without leaving home. Whenever we had a question, support answered directly inside the order thread.',
                name: 'Folake Adeyemi',
                role: 'Small Business Owner · Ibadan',
                avatar: undefined,
                rating: 5,
              },
            ].map((t, idx) => (
              <Reveal key={t.id} delayMs={Math.min(idx * 90, 270)} className="flex">
                <figure className="w-full rounded-2xl bg-[#F2F9FF] border border-sky-300/80 border-t-[3px] border-t-[#0B1F3A] p-7 sm:p-8 shadow-[0_14px_34px_-22px_rgba(11,31,58,0.22)] hover:shadow-[0_22px_44px_-22px_rgba(11,31,58,0.3)] hover:-translate-y-0.5 transition-all duration-300 flex flex-col justify-between gap-7">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="block font-display text-5xl leading-none text-[#7DD3FC] select-none -mb-2"
                        aria-hidden="true"
                      >
                        “
                      </span>
                      <div
                        className="inline-flex items-center gap-0.5"
                        aria-label={`${t.rating} out of 5 stars`}
                      >
                        {[1, 2, 3, 4, 5].map((s) => (
                          <Star
                            key={s}
                            className={`w-3.5 h-3.5 ${
                              s <= t.rating
                                ? 'fill-amber-400 text-amber-400'
                                : 'text-sky-200'
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                    <blockquote className="text-sm sm:text-[15px] leading-relaxed text-[#1E3A5F]">
                      {t.quote}
                    </blockquote>
                  </div>

                  <figcaption className="pt-5 border-t border-sky-200/80 flex items-center gap-3.5">
                    {t.avatar ? (
                      <SafeImage
                        src={t.avatar}
                        alt={t.name}
                        className="w-11 h-11 rounded-full object-cover shrink-0 border-2 border-[#7DD3FC]"
                        fallbackLabel={t.name.slice(0, 2)}
                      />
                    ) : (
                      <span className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-[#0B1F3A] text-[#38BDF8] text-xs font-bold shrink-0">
                        {t.name
                          .split(' ')
                          .map((p) => p[0])
                          .join('')
                          .slice(0, 2)
                          .toUpperCase()}
                      </span>
                    )}
                    <div>
                      <p className="text-sm font-semibold text-[#0B192C]">{t.name}</p>
                      <p className="text-xs text-[#4B6B8A]">{t.role}</p>
                    </div>
                  </figcaption>
                </figure>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* 8. FREQUENTLY ASKED QUESTIONS — Sky-Blue Asymmetric Split Accordion */}
      <section id="faq" className="bg-[#DFF2FE] border-t border-sky-300/75 py-20 lg:py-24">
        <div className="max-w-7xl mx-auto px-5 sm:px-8">
          <Reveal>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
              {/* Left Column — Anchored Header & Support Link */}
              <div className="lg:col-span-4 space-y-4 lg:sticky lg:top-28">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#0369A1]">
                  Frequently Asked Questions
                </p>
                <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#0B1F3A] leading-tight">
                  Clear answers before you start.
                </h2>
                <p className="text-sm sm:text-base leading-relaxed text-[#33506E]">
                  Have a specific request not listed here? Start a message directly inside the portal and our team will guide you.
                </p>
                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => openContactSupport({ topic: 'General Service Enquiry' })}
                    className="inline-flex items-center gap-2 text-sm font-semibold text-[#0369A1] hover:text-[#0B1F3A] transition-colors group"
                  >
                    <MessageSquare className="w-4 h-4" aria-hidden="true" />
                    <span>Contact Support</span>
                    <ArrowRight
                      className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1"
                      aria-hidden="true"
                    />
                  </button>
                </div>
              </div>

              {/* Right Column — Interactive Accordion with Distinct Sky-Blue Active Highlight */}
              <div className="lg:col-span-8 space-y-3.5">
                {FAQS.map((item, idx) => {
                  const isOpen = openFaq === idx;
                  return (
                    <div
                      key={item.q}
                      className={`rounded-xl border transition-all duration-300 ${
                        isOpen
                          ? 'bg-[#CBE7FD] border-[#0369A1] shadow-[0_12px_28px_-20px_rgba(11,31,58,0.26)]'
                          : 'bg-[#F2F9FF] border-sky-300/80 hover:border-[#0369A1]/60 hover:bg-[#EBF6FF]'
                      }`}
                    >
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                        className="w-full px-5 sm:px-6 py-5 flex items-center justify-between gap-4 text-left"
                      >
                        <span
                          className={`font-display text-lg sm:text-xl font-bold leading-snug transition-colors ${
                            isOpen ? 'text-[#0B1F3A]' : 'text-[#0B1F3A]'
                          }`}
                        >
                          {item.q}
                        </span>
                        <span
                          className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 transition-colors duration-300 ${
                            isOpen
                              ? 'bg-[#0B1F3A] text-[#38BDF8]'
                              : 'bg-[#D4EEFE] text-[#0369A1]'
                          }`}
                          aria-hidden="true"
                        >
                          <ChevronDown
                            className={`w-4 h-4 transition-transform duration-300 ${
                              isOpen ? 'rotate-180' : ''
                            }`}
                          />
                        </span>
                      </button>
                      <div
                        className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out ${
                          isOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
                        }`}
                      >
                        <div className="overflow-hidden">
                          <p className="px-5 sm:px-6 pb-5 pr-10 text-sm sm:text-base leading-relaxed text-[#1E3A5F]">
                            {item.a}
                          </p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* 9. FINAL CLOSING CTA BAND — Architectural Editorial Frame */}
      <EditorialCtaBand
        eyebrow="Get Started Today"
        headline="Ready to hand off your next digital task?"
        description="Submit a structured request in minutes—or describe what you need to OHIS—and follow every milestone cleanly from your personal OHIS Cyber Space portal."
        primaryLabel="Submit a Request"
        onPrimaryClick={() => navigate('request')}
        secondaryLabel="Browse Catalogue"
        onSecondaryClick={() => navigate('catalogue')}
        secondaryIcon="arrow"
      />
    </PublicLayout>
  );
}
