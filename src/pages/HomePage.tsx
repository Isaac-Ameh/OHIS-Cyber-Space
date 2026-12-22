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
  MessageSquare,
  PackageCheck,
  Receipt,
  Search,
  Send,
  ShieldCheck,
} from 'lucide-react';
import { PublicLayout } from '../components/PublicLayout';
import { Reveal } from '../components/Reveal';
import { SafeImage } from '../components/SafeImage';
import { ServiceCategoriesSection } from '../components/ServiceCategoriesSection';
import { useApp } from '../context/AppContext';
import { ASSETS } from '../data/seed';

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
  const { navigate } = useApp();
  const [searchText, setSearchText] = useState('');
  const [openFaq, setOpenFaq] = useState<number>(0);

  // Scroll-driven "How OHIS Cyber Space Works" timeline state & refs
  const [activeStepIndex, setActiveStepIndex] = useState<number>(0);
  const howSectionRef = useRef<HTMLElement>(null);
  const timelineListRef = useRef<HTMLOListElement>(null);
  const desktopLineFillRef = useRef<HTMLDivElement>(null);
  const mobileLineFillRef = useRef<HTMLDivElement>(null);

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

  // Scroll-linked progression for "How OHIS Cyber Space Works" + subtle parallax for "Your Personal Workspace"
  useEffect(() => {
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    if (reduced) {
      if (desktopLineFillRef.current) desktopLineFillRef.current.style.transform = 'scaleX(1)';
      if (mobileLineFillRef.current) mobileLineFillRef.current.style.transform = 'scaleY(1)';
      setActiveStepIndex(JOURNEY_STEPS.length - 1);
      return;
    }

    let rafId = 0;

    const updateOnScroll = () => {
      rafId = 0;
      const vh = window.innerHeight || 1;
      const isDesktop = window.innerWidth >= 1024;

      // 1. Scroll-driven "How OHIS Cyper Space Works" progress
      const sectionEl = howSectionRef.current;
      const listEl = timelineListRef.current;
      if (sectionEl && listEl) {
        let progress = 0;

        if (isDesktop) {
          const rect = sectionEl.getBoundingClientRect();
          // Starts smoothly right as the section settles into view and completes before unsticking
          const startTop = vh * 0.14;
          const totalTravel = Math.max(rect.height - vh * 0.88, 1);
          progress = Math.max(0, Math.min(1, (startTop - rect.top) / totalTravel));
        } else {
          const listRect = listEl.getBoundingClientRect();
          // Vertical mobile progression tracks the reader's eye line down the 6 steps
          const triggerY = vh * 0.62;
          const totalTravel = Math.max(listRect.height * 0.82, 1);
          progress = Math.max(0, Math.min(1, (triggerY - listRect.top) / totalTravel));
        }

        if (desktopLineFillRef.current) {
          desktopLineFillRef.current.style.transform = `scaleX(${progress.toFixed(4)})`;
        }
        if (mobileLineFillRef.current) {
          mobileLineFillRef.current.style.transform = `scaleY(${progress.toFixed(4)})`;
        }

        // Step nodes sit evenly at 0%, 20%, 40%, 60%, 80%, 100% along the connecting line
        const nextActive = Math.min(
          JOURNEY_STEPS.length - 1,
          Math.max(0, Math.floor((progress + 0.04) * (JOURNEY_STEPS.length - 1)))
        );
        setActiveStepIndex((prev) => (prev === nextActive ? prev : nextActive));
      }

      // 2. Subtle vertical depth parallax for "Your Personal Workspace" background photo
      const wsEl = workspaceSectionRef.current;
      const wsBgEl = workspaceBgRef.current;
      if (wsEl && wsBgEl) {
        const wsRect = wsEl.getBoundingClientRect();
        if (wsRect.bottom > -80 && wsRect.top < vh + 80) {
          const ratio = (vh - wsRect.top) / (vh + wsRect.height);
          const clamped = Math.max(0, Math.min(1, ratio));
          const offsetPx = (clamped - 0.5) * 24; // Gentle ±12px depth drift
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

  // Viewport observers for "Why Choose OHIS" and "Your Personal Workspace" distinct entrances
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') {
      setWhyVisible(true);
      setWorkspaceVisible(true);
      return;
    }

    const observers: IntersectionObserver[] = [];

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
  }, [whyVisible, workspaceVisible]);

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
      {/* 1. HERO SECTION — Welcoming shared laptop workspace with natural colours & localized readability scrim */}
      <section className="relative overflow-hidden bg-white border-b border-slate-200/80">
        <div className="absolute inset-0 z-0">
          <SafeImage
            src={ASSETS.heroWorkspace}
            alt="People collaborating over laptops in a welcoming digital workspace"
            className="w-full h-full object-cover object-[64%_26%] md:object-[72%_center] lg:object-right"
            fallbackLabel="OHIS Cyber Space"
          />
          {/* Mobile vertical scrim: preserves vibrant photo across upper portion while ensuring crisp copy below */}
          <div
            className="md:hidden absolute inset-0 bg-gradient-to-b from-transparent via-white/82 via-[42%] to-white"
            aria-hidden="true"
          />
          {/* Tablet & Desktop localized left scrim: keeps right half in rich natural colour */}
          <div
            className="hidden md:block absolute inset-0 bg-gradient-to-r from-white via-white/90 via-[38%] to-transparent"
            aria-hidden="true"
          />
          <div
            className="hidden md:block absolute inset-0 bg-gradient-to-t from-white/55 via-transparent to-white/15 lg:from-white/30"
            aria-hidden="true"
          />
        </div>

        <div className="relative z-10 max-w-7xl mx-auto px-5 sm:px-8 pt-56 pb-24 sm:pt-64 sm:pb-28 md:pt-24 md:pb-32 lg:pt-28 lg:pb-36">
          <div className="max-w-xl lg:max-w-2xl space-y-6">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#00668A]">
              OHIS Cyber Space · Study. Work. Achieve.
            </p>

            <h1 className="font-display font-bold text-5xl sm:text-6xl lg:text-[68px] leading-[1.01] tracking-[-0.03em] text-[#0B192C] [text-wrap:balance]">
              Your Online Cyber Café.
            </h1>

            <p className="text-base sm:text-lg leading-relaxed text-slate-700 max-w-xl">
              School and exam registrations, professional CVs, academic formatting, graphic design, and dependable tech assistance—handled carefully online from one organised place.
            </p>

            <div className="flex flex-wrap items-center gap-3.5 pt-2">
              <button
                type="button"
                onClick={() => navigate('catalogue')}
                className="inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-[10px] bg-[#00668A] text-white text-sm font-semibold whitespace-nowrap shadow-[0_8px_24px_-8px_rgba(0,102,138,0.55)] hover:bg-[#00516E] hover:-translate-y-0.5 transition-all duration-200"
              >
                <span>Explore Services</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => navigate('request')}
                className="inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-[10px] bg-white/95 text-[#0F172A] border border-slate-300/90 text-sm font-semibold whitespace-nowrap hover:border-[#00668A] hover:text-[#00668A] hover:bg-white transition-all duration-200"
              >
                <span>Request Assistance</span>
              </button>
            </div>

            <div className="pt-5 border-t border-slate-300/70 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs sm:text-sm font-medium text-slate-600">
              <span className="tabular-nums">80+ Clients Served</span>
              <span className="text-slate-300" aria-hidden="true">|</span>
              <span>Paystack Secured</span>
              <span className="text-slate-300" aria-hidden="true">|</span>
              <span>Real-Time Order Tracking</span>
            </div>
          </div>
        </div>
      </section>

      {/* 2. INTEGRATED SERVICE SEARCH — Natural, human, zero "AI" badges */}
      <section className="max-w-5xl mx-auto px-5 sm:px-8 -mt-12 pb-14 sm:pb-16 relative z-20">
        <div className="bg-white border border-slate-200/90 rounded-2xl p-6 sm:p-8 shadow-[0_20px_50px_-24px_rgba(11,25,44,0.16)] space-y-5">
          <div className="space-y-1">
            <h2 className="font-display text-2xl sm:text-[26px] font-bold tracking-tight text-[#0F172A]">
              What do you need help with today?
            </h2>
            <p className="text-sm text-slate-600">
              Search our catalogue or type the task you want to complete.
            </p>
          </div>

          <form onSubmit={handleSearchSubmit} className="flex flex-col sm:flex-row gap-3">
            <label className="flex-1 relative flex items-center">
              <span className="sr-only">Search services or describe your task</span>
              <Search
                className="w-4 h-4 text-slate-400 absolute left-4 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="e.g. JAMB registration, ATS CV, project formatting, flyer design..."
                className="w-full pl-11 pr-4 py-3.5 rounded-[10px] bg-[#F8FAFC] border border-slate-200 text-[#0F172A] placeholder:text-slate-400 text-sm sm:text-base focus:bg-white focus:border-[#00668A] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]/30 transition-colors"
              />
            </label>
            <button
              type="submit"
              className="inline-flex items-center justify-center px-6 py-3.5 rounded-[10px] bg-[#0B192C] text-white text-sm font-semibold whitespace-nowrap shrink-0 hover:bg-[#00668A] transition-colors duration-200"
            >
              Find Service
            </button>
          </form>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1 text-xs">
            <span className="text-slate-400 font-medium">Common requests:</span>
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
                className="text-slate-600 hover:text-[#00668A] font-medium underline-offset-4 hover:underline transition-colors"
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* 3. SERVICE CATEGORIES — Promoted directly below search; Featured Services removed */}
      <ServiceCategoriesSection />

      {/* 4. HOW OHIS WORKS — Preserved 6-Step Connected Timeline with Smooth Scroll-Driven Progression */}
      <section
        id="how-it-works"
        ref={howSectionRef}
        className="bg-white py-20 lg:py-0 lg:min-h-[168vh] motion-reduce:lg:min-h-0 motion-reduce:lg:py-24 relative"
      >
        <div className="lg:sticky lg:top-16 lg:min-h-[calc(100vh-4rem)] lg:flex lg:items-center motion-reduce:lg:static motion-reduce:lg:min-h-0">
          <div className="w-full max-w-7xl mx-auto px-5 sm:px-8 lg:py-16">
            <div className="max-w-2xl mb-14">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#00668A]">
                How OHIS Cyber Space Works
              </p>
              <h2 className="mt-2 font-display text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-tight text-[#0F172A] leading-tight">
                Six straightforward steps from request to finished delivery.
              </h2>
              <p className="mt-2 text-base text-slate-600">
                A clear, trackable journey designed so you always know what happens next.
              </p>
            </div>

            {/* Connected Stepper */}
            <div className="relative">
              {/* Desktop Horizontal Connecting Line */}
              <div
                className="hidden lg:block absolute top-6 left-[8.333%] right-[8.333%] h-[2px] bg-[#E0F2FE] overflow-hidden rounded-full"
                aria-hidden="true"
              >
                <div
                  ref={desktopLineFillRef}
                  className="h-full w-full bg-gradient-to-r from-[#00668A] via-[#0284C7] to-[#38BDF8] origin-left will-change-transform"
                  style={{ transform: 'scaleX(0)' }}
                />
              </div>

              {/* Mobile/Tablet Vertical Connecting Line */}
              <div
                className="lg:hidden absolute top-6 bottom-6 left-6 w-[2px] bg-[#E0F2FE] overflow-hidden rounded-full"
                aria-hidden="true"
              >
                <div
                  ref={mobileLineFillRef}
                  className="w-full h-full bg-gradient-to-b from-[#00668A] via-[#0284C7] to-[#38BDF8] origin-top will-change-transform"
                  style={{ transform: 'scaleY(0)' }}
                />
              </div>

              <ol
                ref={timelineListRef}
                className="grid grid-cols-1 lg:grid-cols-6 gap-8 lg:gap-5 relative"
              >
                {JOURNEY_STEPS.map((step, index) => {
                  const StepIcon = step.Icon;
                  const isActive = index === activeStepIndex;
                  const isCompleted = index < activeStepIndex;

                  return (
                    <li
                      key={step.number}
                      className="flex lg:flex-col items-start lg:items-center lg:text-center gap-5 lg:gap-4"
                    >
                      {/* Milestone Node */}
                      <div
                        className={`relative z-10 w-12 h-12 rounded-full flex items-center justify-center shrink-0 border-2 transition-all duration-300 ease-out ${
                          isActive
                            ? 'bg-[#00668A] border-[#00668A] text-white scale-[1.08] ring-[6px] ring-[#38BDF8]/25 shadow-[0_10px_24px_-6px_rgba(0,102,138,0.52)]'
                            : isCompleted
                            ? 'bg-[#00668A] border-[#00668A] text-white shadow-[0_4px_12px_-4px_rgba(0,102,138,0.35)]'
                            : 'bg-white border-[#7DD3FC] text-[#00668A]/75'
                        }`}
                      >
                        <StepIcon className="w-5 h-5" aria-hidden="true" />
                      </div>

                      <div
                        className={`space-y-1.5 pt-0.5 lg:pt-1 transition-all duration-300 ease-out ${
                          isActive
                            ? 'opacity-100 lg:-translate-y-0.5'
                            : isCompleted
                            ? 'opacity-95'
                            : 'opacity-55'
                        }`}
                      >
                        <p
                          className={`font-mono text-[11px] font-semibold tracking-wider transition-colors duration-300 ${
                            isActive
                              ? 'text-[#0284C7]'
                              : isCompleted
                              ? 'text-[#00668A]'
                              : 'text-[#00668A]/70'
                          }`}
                        >
                          STEP {step.number}
                        </p>
                        <h3
                          className={`font-display text-lg font-bold leading-snug transition-colors duration-300 ${
                            isActive ? 'text-[#00668A]' : 'text-[#0F172A]'
                          }`}
                        >
                          {step.title}
                        </h3>
                        <p
                          className={`text-sm leading-relaxed transition-colors duration-300 ${
                            isActive ? 'text-slate-800' : 'text-slate-600'
                          }`}
                        >
                          {step.description}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ol>
            </div>
          </div>
        </div>
      </section>

      {/* 5. WHY CHOOSE OHIS CYBER SPACE? — Minimalist Light-Blue Asymmetric Editorial Section */}
      <section
        id="about-ohis"
        ref={whySectionRef}
        className="relative overflow-hidden bg-gradient-to-br from-[#F0F9FF] via-[#F7FBFF] to-[#E0F2FE]/80 border-t border-sky-200/75 py-20 lg:py-28"
      >
        {/* Subtle Ambient Gradient Lighting & Delicate Architectural Arcs */}
        <div
          className="pointer-events-none absolute -top-28 -left-24 w-[460px] h-[460px] rounded-full opacity-55 blur-3xl ohis-ambient-drift"
          style={{ background: 'radial-gradient(circle, #BAE6FD 0%, transparent 70%)' }}
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -bottom-32 right-0 w-[520px] h-[520px] rounded-full opacity-45 blur-3xl ohis-ambient-drift-reverse"
          style={{ background: 'radial-gradient(circle, #7DD3FC 0%, transparent 72%)' }}
          aria-hidden="true"
        />
        <svg
          className="pointer-events-none absolute inset-0 w-full h-full opacity-[0.38]"
          viewBox="0 0 1440 720"
          fill="none"
          preserveAspectRatio="xMidYMid slice"
          aria-hidden="true"
        >
          <circle cx="1240" cy="140" r="360" stroke="#7DD3FC" strokeWidth="1" strokeOpacity="0.45" />
          <circle cx="1240" cy="140" r="520" stroke="#BAE6FD" strokeWidth="1" strokeOpacity="0.55" />
          <path
            d="M-80 620C240 460 560 490 880 610C1120 700 1320 650 1520 520"
            stroke="#7DD3FC"
            strokeWidth="1"
            strokeOpacity="0.35"
          />
        </svg>

        <div className="relative z-10 max-w-7xl mx-auto px-5 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
          {/* Left Column — Anchored Editorial Intro */}
          <div
            className={`lg:col-span-5 space-y-4 lg:sticky lg:top-28 transition-[opacity,transform] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              whyVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'
            }`}
          >
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#00668A]">
              Why Choose OHIS Cyber Space?
            </p>
            <h2 className="font-display text-3xl sm:text-4xl lg:text-[44px] font-bold tracking-tight text-[#0B192C] leading-[1.08] [text-wrap:balance]">
              A calmer, more dependable way to get digital work done.
            </h2>
            <p className="text-base leading-relaxed text-slate-600 max-w-md pt-1">
              OHIS Cyber Space replaces crowded physical cyber cafés and scattered messaging threads with one structured digital workspace—so your documents, quotations, and deadlines stay completely under control.
            </p>
          </div>

          {/* Right Column — Airy Unboxed 2×2 Editorial Benefits (No Bulky Cards or Heavy Borders) */}
          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-x-10 gap-y-10">
            {WHY_BENEFITS.map((benefit, idx) => {
              const BenefitIcon = benefit.Icon;
              return (
                <div
                  key={benefit.title}
                  style={{ transitionDelay: `${90 + idx * 85}ms` }}
                  className={`group pt-6 border-t border-[#BAE6FD]/90 space-y-3.5 transition-[opacity,transform] duration-600 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    whyVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-3'
                  }`}
                >
                  <div className="w-11 h-11 rounded-full bg-[#E0F2FE] text-[#00668A] flex items-center justify-center transition-colors duration-300 group-hover:bg-[#00668A] group-hover:text-white">
                    <BenefitIcon className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div className="space-y-1.5">
                    <h3 className="font-display text-xl sm:text-[22px] font-bold text-[#0B192C] leading-snug">
                      {benefit.title}
                    </h3>
                    <p className="text-sm sm:text-[15px] leading-relaxed text-slate-600">
                      {benefit.description}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Smooth Luminous Transition Buffer Between Minimalist Editorial & Photographic Showcase */}
      <div
        className="h-10 sm:h-14 bg-gradient-to-b from-[#E0F2FE]/55 via-[#F0F9FF]/60 to-white"
        aria-hidden="true"
      />

      {/* 6. YOUR PERSONAL WORKSPACE — Vibrant Natural Photo + Floating OHIS Customer Dashboard Preview */}
      <section
        ref={workspaceSectionRef}
        className="relative overflow-hidden bg-white md:min-h-[580px] lg:min-h-[640px] flex items-end md:items-center border-b border-sky-100"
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

        {/* Mobile Overlay: Keeps the natural photo vivid across the top ~40%, softly fading into crisp white below */}
        <div
          className="md:hidden absolute inset-0 z-[1] bg-gradient-to-b from-transparent via-white/84 via-[40%] to-white"
          aria-hidden="true"
        />

        {/* Tablet & Desktop Localized Left Scrim: Minimal white fade strictly behind left copy so right photo stays vibrant */}
        <div
          className="hidden md:block absolute inset-0 z-[1] bg-gradient-to-r from-white/95 via-white/82 via-[40%] to-transparent"
          aria-hidden="true"
        />

        <div className="relative z-10 w-full max-w-7xl mx-auto px-5 sm:px-8 pt-60 pb-16 sm:pt-72 md:py-20 lg:py-24 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-end">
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
                onClick={() => navigate('customer-dashboard')}
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-[10px] bg-[#0B192C] text-white text-sm font-semibold whitespace-nowrap shadow-[0_10px_24px_-10px_rgba(11,25,44,0.45)] hover:bg-[#00668A] hover:-translate-y-0.5 transition-all duration-200"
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
            <div className="w-full max-w-[320px] rounded-2xl bg-white/93 backdrop-blur-md border border-sky-200/90 p-4 sm:p-5 shadow-[0_24px_54px_-18px_rgba(11,25,44,0.26)] ohis-gentle-float space-y-3.5">
              <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
                <div>
                  <p className="font-mono text-[11px] font-semibold text-[#00668A]">
                    ORDER #OHIS-1042
                  </p>
                  <p className="text-xs font-semibold text-[#0B192C]">
                    Final-Year Project Compilation
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#00668A] bg-[#E0F2FE] px-2.5 py-1 rounded-full shrink-0">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#0284C7]" aria-hidden="true" />
                  In Progress
                </span>
              </div>

              {/* Order Progress Bar */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-medium text-slate-600">Stage 6 of 10 · Formatting</span>
                  <span className="font-mono font-semibold text-[#00668A] tabular-nums">60%</span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-[#E0F2FE] overflow-hidden">
                  <div className="h-full w-3/5 rounded-full bg-gradient-to-r from-[#00668A] to-[#38BDF8]" />
                </div>
              </div>

              {/* Quotation, Payment & Deliverable Rows */}
              <div className="space-y-2 pt-0.5 text-xs">
                <div className="flex items-center justify-between gap-2 rounded-lg bg-[#F8FAFC] px-3 py-2 border border-slate-100">
                  <span className="inline-flex items-center gap-2 text-slate-600">
                    <Receipt className="w-3.5 h-3.5 text-[#00668A]" aria-hidden="true" />
                    <span>Quotation Approved</span>
                  </span>
                  <span className="font-mono font-semibold text-[#0B192C] tabular-nums">
                    ₦12,500
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 rounded-lg bg-[#F8FAFC] px-3 py-2 border border-slate-100">
                  <span className="inline-flex items-center gap-2 text-slate-600">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                    <span>Paystack Receipt</span>
                  </span>
                  <span className="font-medium text-emerald-700">Verified</span>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('customer-dashboard')}
                  className="w-full flex items-center justify-between gap-2 rounded-lg bg-[#F0F9FF] hover:bg-[#E0F2FE] px-3 py-2 border border-sky-200/80 text-[#00668A] font-semibold transition-colors"
                >
                  <span className="inline-flex items-center gap-2 truncate">
                    <FileText className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">Project_Final.pdf</span>
                  </span>
                  <span className="inline-flex items-center gap-1 text-[11px] shrink-0">
                    <Download className="w-3 h-3" aria-hidden="true" />
                    Ready
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 7. CLIENT FEEDBACK — Dedicated Airy Light-Blue Testimonial Section (No Auto Carousel) */}
      <section className="relative overflow-hidden bg-gradient-to-b from-[#F0F9FF] via-[#F5FAFF] to-[#EBF7FE]/65 py-20 lg:py-24">
        <div
          className="pointer-events-none absolute -top-20 right-10 w-[380px] h-[380px] rounded-full opacity-40 blur-3xl"
          style={{ background: 'radial-gradient(circle, #BAE6FD 0%, transparent 70%)' }}
          aria-hidden="true"
        />

        <div className="relative z-10 max-w-7xl mx-auto px-5 sm:px-8 space-y-12">
          <Reveal>
            <div className="max-w-2xl space-y-2">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#00668A]">
                Client Feedback
              </p>
              <h2 className="font-display text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-tight text-[#0B192C] leading-tight">
                Trusted by students and professionals.
              </h2>
              <p className="text-base text-slate-600">
                Real experiences from customers who get their digital tasks done online.
              </p>
            </div>
          </Reveal>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-7 items-stretch">
            {[
              {
                quote:
                  'I needed my final-year project compiled and formatted on a tight deadline. I uploaded my chapters at night and had the print-ready PDF by morning.',
                name: 'Amina Bello',
                role: 'Final-Year Student · UNILAG',
                avatar: ASSETS.avatarAmina,
              },
              {
                quote:
                  'Finding the right CV and cover letter package took two minutes. Approving the quote, paying with Paystack, and tracking progress felt completely effortless.',
                name: 'Chinedu Okafor',
                role: 'Graduate Trainee · Abuja',
              },
              {
                quote:
                  'My sister’s exam registration went smoothly without leaving home. Whenever we had a question, support answered directly inside the order thread.',
                name: 'Folake Adeyemi',
                role: 'Small Business Owner · Ibadan',
              },
            ].map((t, idx) => (
              <Reveal key={t.name} delayMs={idx * 90} className="flex">
                <figure className="w-full rounded-2xl bg-white border border-sky-100 border-t-[3px] border-t-[#38BDF8] p-7 sm:p-8 shadow-[0_14px_34px_-22px_rgba(0,102,138,0.18)] hover:shadow-[0_22px_44px_-22px_rgba(0,102,138,0.24)] hover:-translate-y-0.5 transition-all duration-300 flex flex-col justify-between gap-7">
                  <div className="space-y-3">
                    <span
                      className="block font-display text-5xl leading-none text-[#BAE6FD] select-none -mb-2"
                      aria-hidden="true"
                    >
                      “
                    </span>
                    <blockquote className="text-sm sm:text-[15px] leading-relaxed text-slate-700">
                      {t.quote}
                    </blockquote>
                  </div>

                  <figcaption className="pt-5 border-t border-slate-100 flex items-center gap-3.5">
                    {t.avatar ? (
                      <SafeImage
                        src={t.avatar}
                        alt={t.name}
                        className="w-11 h-11 rounded-full object-cover shrink-0 border-2 border-[#E0F2FE]"
                        fallbackLabel={t.name.slice(0, 2)}
                      />
                    ) : (
                      <span className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-[#E0F2FE] text-[#00668A] text-xs font-bold shrink-0">
                        {t.name
                          .split(' ')
                          .map((p) => p[0])
                          .join('')}
                      </span>
                    )}
                    <div>
                      <p className="text-sm font-semibold text-[#0B192C]">{t.name}</p>
                      <p className="text-xs text-slate-500">{t.role}</p>
                    </div>
                  </figcaption>
                </figure>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* 8. FREQUENTLY ASKED QUESTIONS — Dedicated Crisp White Asymmetric Split Accordion */}
      <section id="faq" className="bg-white border-t border-sky-200/70 py-20 lg:py-24">
        <div className="max-w-7xl mx-auto px-5 sm:px-8">
          <Reveal>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
              {/* Left Column — Anchored Header & Support Link */}
              <div className="lg:col-span-4 space-y-4 lg:sticky lg:top-28">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#00668A]">
                  Frequently Asked Questions
                </p>
                <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#0B192C] leading-tight">
                  Clear answers before you start.
                </h2>
                <p className="text-sm sm:text-base leading-relaxed text-slate-600">
                  Have a specific request not listed here? Start a message directly inside the portal and our team will guide you.
                </p>
                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => navigate('messaging')}
                    className="inline-flex items-center gap-2 text-sm font-semibold text-[#00668A] hover:text-[#0B192C] transition-colors group"
                  >
                    <MessageSquare className="w-4 h-4" aria-hidden="true" />
                    <span>Message Support</span>
                    <ArrowRight
                      className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1"
                      aria-hidden="true"
                    />
                  </button>
                </div>
              </div>

              {/* Right Column — Interactive Accordion with Distinct Light-Blue Active Highlight */}
              <div className="lg:col-span-8 space-y-3.5">
                {FAQS.map((item, idx) => {
                  const isOpen = openFaq === idx;
                  return (
                    <div
                      key={item.q}
                      className={`rounded-xl border transition-all duration-300 ${
                        isOpen
                          ? 'bg-[#F0F9FF] border-[#7DD3FC] border-l-[3px] border-l-[#0284C7] shadow-[0_10px_28px_-18px_rgba(0,102,138,0.24)]'
                          : 'bg-white border-slate-200/90 hover:border-[#BAE6FD] hover:bg-[#F8FCFF]'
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
                            isOpen ? 'text-[#00668A]' : 'text-[#0B192C]'
                          }`}
                        >
                          {item.q}
                        </span>
                        <span
                          className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 transition-colors duration-300 ${
                            isOpen
                              ? 'bg-[#00668A] text-white'
                              : 'bg-[#F0F9FF] text-[#00668A]'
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
                          <p className="px-5 sm:px-6 pb-5 pr-10 text-sm sm:text-base leading-relaxed text-slate-700">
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

      {/* 9. FINAL CLOSING CTA BAND */}
      <section className="bg-gradient-to-br from-[#0B192C] via-[#0F243F] to-[#004A66] text-white py-18 lg:py-22 relative overflow-hidden">
        <div
          className="pointer-events-none absolute -top-24 right-0 w-[420px] h-[420px] rounded-full opacity-20 blur-3xl"
          style={{ background: 'radial-gradient(circle, #38BDF8 0%, transparent 70%)' }}
          aria-hidden="true"
        />
        <Reveal>
          <div className="max-w-7xl mx-auto px-5 sm:px-8 relative flex flex-col lg:flex-row items-start lg:items-center justify-between gap-8">
            <div className="max-w-2xl space-y-2.5">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#38BDF8]">
                Get Started Today
              </p>
              <h2 className="font-display text-3xl sm:text-4xl lg:text-[44px] font-bold tracking-tight leading-tight">
                Ready to hand off your next digital task?
              </h2>
              <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
                Submit a structured request in minutes and follow every milestone cleanly from your OHIS Cyber Space workspace.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3.5 shrink-0">
              <button
                type="button"
                onClick={() => navigate('request')}
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-[10px] bg-[#38BDF8] text-[#0B192C] text-sm font-bold whitespace-nowrap hover:bg-sky-300 transition-colors"
              >
                <span>Submit a Request</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => navigate('catalogue')}
                className="inline-flex items-center justify-center px-6 py-3.5 rounded-[10px] border border-white/25 text-white text-sm font-semibold whitespace-nowrap hover:border-[#38BDF8] hover:text-[#38BDF8] transition-colors"
              >
                Browse Catalogue
              </button>
            </div>
          </div>
        </Reveal>
      </section>
    </PublicLayout>
  );
}
