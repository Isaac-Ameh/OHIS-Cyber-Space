import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Compass,
  CreditCard,
  FileText,
  Lock,
  PackageCheck,
  Receipt,
  RefreshCw,
  Send,
  ShieldCheck,
} from 'lucide-react';
import { EditorialCtaBand } from '../components/EditorialCtaBand';
import { PublicLayout } from '../components/PublicLayout';
import { Reveal } from '../components/Reveal';
import { SafeImage } from '../components/SafeImage';
import { useApp } from '../context/AppContext';
import { ASSETS } from '../data/seed';

const FULL_STEPS = [
  {
    number: '01',
    title: 'Choose or describe the digital service you need',
    summary: 'Browse organised categories or tell OHIS in ordinary language.',
    details:
      'Every service page displays starting prices, standard and express delivery windows, included deliverables, revision terms, and required documents—or simply explain your task to OHIS and let it match the right package.',
    Icon: Compass,
  },
  {
    number: '02',
    title: 'Submit your instructions & files privately',
    summary: 'Upload exam slips, drafts, datasets, or briefs into one private order vault.',
    details:
      'Instead of scattering sensitive IDs and documents across casual chats, your files upload into a private order vault tied strictly to your personal OHIS Cyber Space account. You only sign in at final submission.',
    Icon: Send,
  },
  {
    number: '03',
    title: 'Receive a transparent, rule-bound quotation',
    summary: 'Review a line-by-line cost breakdown before paying anything.',
    details:
      'Straightforward tasks generate an automatic quotation right away. Multi-page compilations, custom designs, and complex requests are reviewed carefully by the OHIS Cyber Space owner before a formal quotation is issued.',
    Icon: Receipt,
  },
  {
    number: '04',
    title: 'Approve and pay safely via Paystack',
    summary: 'Pay with Debit Card, Bank Transfer, or USSD—with instant digital receipts.',
    details:
      'You are never charged without approving your quotation first. Once approved, complete full or deposit payment securely via Paystack. Your order moves directly into active production and your receipt stays saved in your portal.',
    Icon: CreditCard,
  },
  {
    number: '05',
    title: 'Track every stage live in your portal',
    summary: 'Follow 10 clearly defined progress stages with dedicated order messaging.',
    details:
      'Monitor your order from Request Received through Work in Progress and Delivery. Whenever OHIS Cyber Space needs clarification or extra files, your portal highlights the exact action needed.',
    Icon: FileText,
  },
  {
    number: '06',
    title: 'Inspect, request revisions if needed, and download',
    summary: 'Confirm satisfaction before closing your completed order.',
    details:
      'Finished files are delivered straight to your My Files vault. Review everything calmly—if any formatting or brief-aligned adjustment is needed, request a revision directly on your order page before confirming completion.',
    Icon: PackageCheck,
  },
];

const QUOTATION_MODELS = [
  {
    index: '01',
    name: 'Automatic Instant Quote',
    timing: 'Generated immediately',
    audience: 'Standard registrations, CVs, cover letters, and fixed-scope tasks',
    description:
      'Calculated directly from the owner-approved base price plus any optional add-ons or express turnaround you select—ready to approve immediately.',
  },
  {
    index: '02',
    name: 'Quotation Requiring Approval',
    timing: 'Verified before payment',
    audience: 'Multi-page typing, academic project compilation, and complex briefs',
    description:
      'Produces a structured rule-based estimate using page count and complexity tier, then gets confirmed by OHIS Cyber Space before payment opens.',
  },
  {
    index: '03',
    name: 'Owner-Managed Custom Quote',
    timing: 'Tailored review',
    audience: 'Websites, Python & data analysis, and multi-asset brand packages',
    description:
      'Your brief and uploaded files are assessed directly by the OHIS Cyber Space owner before a clear, itemised quotation is sent for your approval.',
  },
];

export function HowItWorksPage() {
  const { navigate, openContactSupport } = useApp();
  const timelineRef = useRef<HTMLOListElement>(null);
  const [scrollProgress, setScrollProgress] = useState<number>(0);
  const [activeStepIndex, setActiveStepIndex] = useState<number>(0);

  // Smooth scroll-driven vertical progress fill without any sticky scroll-lock
  useEffect(() => {
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    if (reduced) {
      setScrollProgress(1);
      setActiveStepIndex(FULL_STEPS.length - 1);
      return;
    }

    let rafId = 0;
    const updateProgress = () => {
      rafId = 0;
      const el = timelineRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight || 1;
      const anchorY = vh * 0.52;
      const raw = (anchorY - rect.top) / Math.max(rect.height, 1);
      const clamped = Math.max(0.08, Math.min(1, raw));
      setScrollProgress(clamped);
      const idx = Math.min(
        FULL_STEPS.length - 1,
        Math.max(0, Math.floor(clamped * FULL_STEPS.length))
      );
      setActiveStepIndex(idx);
    };

    const schedule = () => {
      if (!rafId) rafId = window.requestAnimationFrame(updateProgress);
    };

    updateProgress();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule, { passive: true });
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, []);

  return (
    <PublicLayout>
      {/* Editorial Photographic Hero (Matching About Page) */}
      <section className="relative overflow-hidden bg-[#0B192C] border-b border-slate-200/80 min-h-[420px] sm:min-h-[500px] lg:min-h-[540px] flex items-end md:items-center">
        <div className="absolute inset-0 z-0">
          <SafeImage
            src={ASSETS.howItWorksHero}
            alt="Organized modern desk with laptop and printed documents illustrating the OHIS Cyber Space workflow"
            className="w-full h-full object-cover object-[72%_28%] md:object-[76%_center]"
            fallbackLabel="How OHIS Cyber Space Works"
          />
          {/* Mobile vertical readability scrim */}
          <div
            className="md:hidden absolute inset-0 bg-gradient-to-b from-[#0B192C]/35 via-[#0B192C]/82 via-[42%] to-[#0B192C]"
            aria-hidden="true"
          />
          {/* Desktop directional contrast scrim preserving natural workspace photography on right */}
          <div
            className="hidden md:block absolute inset-0 bg-gradient-to-r from-[#0B192C]/96 via-[#0B192C]/82 via-[46%] to-[#0B192C]/22"
            aria-hidden="true"
          />
        </div>

        <div className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-8 pt-32 pb-14 sm:pt-48 sm:pb-16 md:py-24 lg:py-28">
          <div className="max-w-2xl space-y-4 sm:space-y-5">
            <p className="text-xs font-semibold tracking-[0.18em] text-[#7DD3FC]">
              How OHIS Cyber Space Works
            </p>
            <h1 className="font-display text-3xl sm:text-5xl lg:text-[58px] font-bold tracking-tight text-white leading-[1.06] [text-wrap:balance]">
              From request to finished delivery, without ever visiting a physical café.
            </h1>
            <p className="text-sm sm:text-base md:text-lg leading-relaxed text-slate-200 max-w-xl">
              Every registration, document, design, and technical task follows a clear six-step
              workflow with upfront quotations, private file handling, and live order tracking.
            </p>
            <div className="pt-2 flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3">
              <button
                type="button"
                onClick={() => navigate('request')}
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-[10px] bg-white text-[#0B192C] text-sm font-semibold hover:bg-sky-50 transition-colors whitespace-nowrap"
              >
                <span>Start a Service Request</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => navigate('catalogue')}
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-[10px] bg-white/10 backdrop-blur-sm border border-white/25 text-white text-sm font-semibold hover:bg-white/20 transition-colors whitespace-nowrap"
              >
                <span>Browse Service Catalogue</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Six-Step Animated Vertical Timeline Walkthrough */}
      <section className="py-16 sm:py-24 bg-[#DFF2FE]">
        <div className="max-w-6xl mx-auto px-5 sm:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-12 sm:mb-16">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold tracking-[0.16em] text-[#0369A1]">
                Step-by-Step Guide
              </p>
              <h2 className="mt-2 font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#0B1F3A] [text-wrap:balance]">
                Six structured steps designed for speed and clarity
              </h2>
            </div>
            <p className="font-mono text-xs text-[#33506E] tabular-nums shrink-0">
              Step 0{activeStepIndex + 1} / 0{FULL_STEPS.length}
            </p>
          </div>

          <div className="relative">
            {/* Vertical Animated Progress Track */}
            <div
              className="hidden md:block absolute left-[23px] top-6 bottom-6 w-[2px] bg-sky-300 rounded-full overflow-hidden"
              aria-hidden="true"
            >
              <div
                className="w-full h-full bg-gradient-to-b from-[#0B1F3A] via-[#0369A1] to-[#38BDF8] origin-top transition-transform duration-150 ease-out"
                style={{ transform: `scaleY(${scrollProgress})` }}
              />
            </div>

            <ol ref={timelineRef} className="space-y-6 sm:space-y-8">
              {FULL_STEPS.map(({ number, title, summary, details, Icon }, idx) => {
                const isReached = idx <= activeStepIndex;
                const isCurrent = idx === activeStepIndex;
                return (
                  <li
                    key={number}
                    onMouseEnter={() => setActiveStepIndex(idx)}
                    className="relative md:pl-16 transition-all duration-300"
                  >
                    {/* Timeline Node */}
                    <span
                      className={`hidden md:inline-flex absolute left-0 top-6 w-12 h-12 rounded-full items-center justify-center border-2 transition-all duration-300 ${
                        isCurrent
                          ? 'bg-[#0B1F3A] border-[#0B1F3A] text-[#38BDF8] scale-105 shadow-[0_10px_22px_-8px_rgba(11,31,58,0.45)]'
                          : isReached
                          ? 'bg-[#0369A1] border-[#0369A1] text-white'
                          : 'bg-[#F2F9FF] border-sky-300 text-[#5A7FA3]'
                      }`}
                      aria-hidden="true"
                    >
                      <Icon className="w-5 h-5" />
                    </span>

                    <div
                      className={`rounded-2xl border p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-5 items-start transition-all duration-300 ${
                        isCurrent
                          ? 'bg-[#CBE7FD] border-[#0369A1] shadow-[0_16px_36px_-26px_rgba(11,31,58,0.3)]'
                          : 'bg-[#F2F9FF] border-sky-300/80 hover:border-[#0369A1]/60'
                      }`}
                    >
                      <div className="lg:col-span-5 space-y-2">
                        <div className="flex items-center gap-2.5">
                          <span className="md:hidden inline-flex items-center justify-center w-9 h-9 rounded-full bg-[#0B192C] text-white">
                            <Icon className="w-4 h-4" aria-hidden="true" />
                          </span>
                          <span className="font-mono text-xs font-semibold text-[#00668A] tabular-nums">
                            Step {number}
                          </span>
                        </div>
                        <h3 className="font-display text-xl sm:text-2xl font-bold text-[#0B192C] leading-snug">
                          {title}
                        </h3>
                        <p className="text-sm font-medium text-[#00668A]">{summary}</p>
                      </div>
                      <div className="lg:col-span-7">
                        <p className="text-sm sm:text-[15px] leading-relaxed text-slate-600">
                          {details}
                        </p>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ol>
          </div>
        </div>
      </section>

      {/* Transparent Quotation Models — Architectural Dark Editorial Showcase */}
      <section className="relative overflow-hidden py-20 sm:py-28 bg-[#0B192C] text-white">
        {/* Subtle Architectural Geometric Arcs */}
        <svg
          className="pointer-events-none absolute inset-0 w-full h-full opacity-[0.14]"
          viewBox="0 0 1440 720"
          fill="none"
          preserveAspectRatio="xMidYMid slice"
          aria-hidden="true"
        >
          <circle cx="1280" cy="110" r="340" stroke="#7DD3FC" strokeWidth="1" />
          <circle cx="1280" cy="110" r="520" stroke="#38BDF8" strokeWidth="1" strokeOpacity="0.6" />
          <circle cx="140" cy="640" r="360" stroke="#7DD3FC" strokeWidth="1" strokeOpacity="0.5" />
        </svg>

        <div className="relative z-10 max-w-7xl mx-auto px-5 sm:px-8 space-y-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
            <div className="lg:col-span-7 space-y-3">
              <p className="text-xs font-semibold tracking-[0.18em] text-[#7DD3FC]">
                Transparent Pricing Architecture
              </p>
              <h2 className="font-display text-3xl sm:text-4xl lg:text-[44px] font-bold tracking-tight text-white leading-[1.08] [text-wrap:balance]">
                How quotations are calculated
              </h2>
            </div>
            <div className="lg:col-span-5">
              <p className="text-sm sm:text-base leading-relaxed text-slate-300">
                You always review and approve the exact breakdown before paying. OHIS never invents
                prices—every figure obeys OHIS Cyber Space approved pricing rules.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {QUOTATION_MODELS.map((model, idx) => (
              <Reveal key={model.name} delayMs={idx * 75} className="flex">
                <article className="w-full rounded-2xl bg-white/[0.04] border border-white/12 p-7 sm:p-8 flex flex-col justify-between gap-6 hover:bg-white/[0.065] hover:border-[#7DD3FC]/40 transition-all duration-200">
                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-3 pb-4 border-b border-white/10">
                      <span className="font-mono text-2xl font-bold text-[#7DD3FC] tabular-nums">
                        {model.index}
                      </span>
                      <span className="text-xs font-medium text-slate-300">{model.timing}</span>
                    </div>
                    <h3 className="font-display text-2xl font-bold text-white leading-snug">
                      {model.name}
                    </h3>
                    <p className="text-sm leading-relaxed text-slate-300">{model.description}</p>
                  </div>

                  <div className="pt-4 border-t border-white/10 space-y-1">
                    <p className="text-[11px] font-semibold tracking-wider text-slate-400">
                      Best suited for
                    </p>
                    <p className="text-xs leading-relaxed text-slate-200">{model.audience}</p>
                  </div>
                </article>
              </Reveal>
            ))}
          </div>

          {/* Bottom Rule-Bound Guarantee Strip */}
          <div className="pt-6 border-t border-white/10 flex flex-wrap items-center justify-between gap-4 text-xs sm:text-sm text-slate-300">
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
              <span className="inline-flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#7DD3FC] shrink-0" aria-hidden="true" />
                <span>Approve, decline, or adjust before payment</span>
              </span>
              <span className="inline-flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#7DD3FC] shrink-0" aria-hidden="true" />
                <span>Zero unapproved charges or hidden café surcharges</span>
              </span>
            </div>
            <button
              type="button"
              onClick={() => navigate('policies')}
              className="inline-flex items-center gap-1.5 font-semibold text-[#7DD3FC] hover:text-white transition-colors whitespace-nowrap"
            >
              <span>Read Pricing &amp; Deposit Policy</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </section>

      {/* Privacy, Revisions & Turnaround Guarantees */}
      <section className="py-16 sm:py-20 bg-[#CBE7FD]">
        <div className="max-w-6xl mx-auto px-5 sm:px-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
            <div className="space-y-3 rounded-2xl bg-[#F2F9FF] border border-sky-300/80 p-6">
              <div className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-[#0B1F3A] text-[#38BDF8]">
                <Lock className="w-5 h-5" aria-hidden="true" />
              </div>
              <h3 className="font-display text-xl font-bold text-[#0B1F3A]">
                Private document vault
              </h3>
              <p className="text-sm leading-relaxed text-[#33506E]">
                Uploaded credentials, academic drafts, and finished deliverables stay locked inside
                your personal portal—never exposed publicly or mixed with other accounts.
              </p>
            </div>

            <div className="space-y-3 rounded-2xl bg-[#F2F9FF] border border-sky-300/80 p-6">
              <div className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-[#0B1F3A] text-[#38BDF8]">
                <RefreshCw className="w-5 h-5" aria-hidden="true" />
              </div>
              <h3 className="font-display text-xl font-bold text-[#0B1F3A]">
                Built-in revision check
              </h3>
              <p className="text-sm leading-relaxed text-[#33506E]">
                When your work reaches customer review, you can inspect every deliverable and
                request adjustments directly from your order tracking page before confirming
                completion.
              </p>
            </div>

            <div className="space-y-3 rounded-2xl bg-[#F2F9FF] border border-sky-300/80 p-6">
              <div className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-[#0B1F3A] text-[#38BDF8]">
                <Clock className="w-5 h-5" aria-hidden="true" />
              </div>
              <h3 className="font-display text-xl font-bold text-[#0B1F3A]">
                Standard &amp; express options
              </h3>
              <p className="text-sm leading-relaxed text-[#33506E]">
                Choose standard delivery for everyday tasks or select express priority turnaround
                whenever you are working against a tight submission or registration deadline.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Architectural Editorial CTA */}
      <EditorialCtaBand
        eyebrow="Ready When You Are"
        headline="Have a task ready or want to speak with a specialist first?"
        description="Submit your request directly in minutes, describe what you need to OHIS, or send a note to OHIS Cyber Space human support for custom guidance."
        primaryLabel="Start a Request"
        onPrimaryClick={() => navigate('request')}
        secondaryLabel="Contact Human Support"
        onSecondaryClick={() => openContactSupport({ topic: 'Question about How It Works' })}
        secondaryIcon="headset"
      />
    </PublicLayout>
  );
}
