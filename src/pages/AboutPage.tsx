import {
  ArrowRight,
  Briefcase,
  CheckCircle2,
  GraduationCap,
  Laptop,
  Mail,
  Phone,
  ShieldCheck,
} from 'lucide-react';
import { EditorialCtaBand } from '../components/EditorialCtaBand';
import { PublicLayout } from '../components/PublicLayout';
import { Reveal } from '../components/Reveal';
import { SafeImage } from '../components/SafeImage';
import { useApp } from '../context/AppContext';
import { buildWhatsAppSupportUrl } from '../data/pricing';
import { ASSETS } from '../data/seed';

const AUDIENCES = [
  {
    number: '01',
    title: 'Students & Applicants',
    description:
      'JAMB, WAEC, NECO, post-UTME, scholarship applications, assignment typing, and thesis/project compilation formatted strictly to school guidelines.',
    Icon: GraduationCap,
  },
  {
    number: '02',
    title: 'Job Seekers & Professionals',
    description:
      'ATS-ready CVs, tailored cover letters, LinkedIn profile refinement, official correspondence, and clean document presentation for interviews.',
    Icon: Briefcase,
  },
  {
    number: '03',
    title: 'Small Businesses & Creators',
    description:
      'Promotional flyers, brand graphics, clean websites, spreadsheet automation, Python data analysis, and dependable remote tech assistance.',
    Icon: Laptop,
  },
];

const PRINCIPLES = [
  {
    number: '01',
    title: 'Built like a real cyber café—only calmer and online',
    detail:
      'Traditional cyber cafés mean commuting, waiting in queues, and juggling USB drives. OHIS Cyber Space delivers every essential digital service from your phone or laptop inside one organised workspace.',
  },
  {
    number: '02',
    title: 'Strict respect for private documents',
    detail:
      'Academic transcripts, exam slips, identification files, and business records stay isolated inside your authenticated customer portal—never shared with other users.',
  },
  {
    number: '03',
    title: 'Honest quotations & verifiable payments',
    detail:
      'Every service displays transparent starting prices and clear turnaround windows. Payments run through Paystack with permanent digital receipts saved in your account.',
  },
  {
    number: '04',
    title: 'Real human specialists backed by smart guidance',
    detail:
      'OHIS, our AI customer representative, helps you find the right service and prepare your files anytime—and you can reach our human team directly whenever you need hands-on help.',
  },
];

export function AboutPage() {
  const { navigate, openContactSupport } = useApp();

  return (
    <PublicLayout>
      {/* Editorial Photographic Hero */}
      <section className="relative overflow-hidden bg-[#0B192C] border-b border-slate-200/80 min-h-[420px] sm:min-h-[500px] lg:min-h-[540px] flex items-end md:items-center">
        <div className="absolute inset-0 z-0">
          <SafeImage
            src={ASSETS.aboutHero}
            alt="Professionals collaborating in the sunlit modern OHIS Cyber Space digital studio"
            className="w-full h-full object-cover object-[72%_28%] md:object-[76%_center]"
            fallbackLabel="OHIS Cyber Space Studio"
          />
          {/* Mobile vertical contrast scrim */}
          <div
            className="md:hidden absolute inset-0 bg-gradient-to-b from-[#0B192C]/35 via-[#0B192C]/82 via-[42%] to-[#0B192C]"
            aria-hidden="true"
          />
          {/* Desktop directional contrast scrim preserving natural studio photography on right */}
          <div
            className="hidden md:block absolute inset-0 bg-gradient-to-r from-[#0B192C]/96 via-[#0B192C]/82 via-[46%] to-[#0B192C]/20"
            aria-hidden="true"
          />
        </div>

        <div className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-8 pt-32 pb-14 sm:pt-48 sm:pb-16 md:py-24 lg:py-28">
          <div className="max-w-2xl space-y-4 sm:space-y-5">
            <p className="text-xs font-semibold tracking-[0.18em] text-[#7DD3FC]">
              About OHIS Cyber Space
            </p>
            <h1 className="font-display text-3xl sm:text-5xl lg:text-[58px] font-bold tracking-tight text-white leading-[1.06] [text-wrap:balance]">
              Your Online Cyber Café — built to help you study, work, and achieve.
            </h1>
            <p className="text-sm sm:text-base md:text-lg leading-relaxed text-slate-200 max-w-xl">
              OHIS Cyber Space brings dependable online registrations, career writing, academic
              formatting, graphic design, web solutions, and data assistance into one trustworthy
              digital workspace—accessible from anywhere without stepping into a crowded shop.
            </p>
            <div className="pt-2 flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3">
              <button
                type="button"
                onClick={() => navigate('catalogue')}
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-[10px] bg-white text-[#0B192C] text-sm font-semibold hover:bg-sky-50 transition-colors whitespace-nowrap"
              >
                <span>Explore Services</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => openContactSupport({ topic: 'About OHIS Cyber Space Enquiry' })}
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-[10px] bg-white/10 backdrop-blur-sm border border-white/25 text-white text-sm font-semibold hover:bg-white/20 transition-colors whitespace-nowrap"
              >
                <span>Contact Our Team</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Who We Serve — Clean Asymmetric Architectural Grid */}
      <section className="py-16 sm:py-24 bg-white">
        <div className="max-w-7xl mx-auto px-5 sm:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold tracking-[0.16em] text-[#00668A]">Who We Serve</p>
              <h2 className="mt-2 font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#0B192C] [text-wrap:balance]">
                Practical digital support for everyday milestones
              </h2>
            </div>
            <p className="text-sm text-slate-500 max-w-sm">
              Structured workflows tailored for Nigerian students, job applicants, and growing teams
              working remotely.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {AUDIENCES.map(({ number, title, description, Icon }, idx) => (
              <Reveal key={title} delayMs={idx * 65}>
                <article className="h-full bg-[#F8FAFC] border border-slate-200/85 rounded-2xl p-7 space-y-4 hover:border-slate-300 transition-colors">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-white text-[#00668A] border border-slate-200">
                      <Icon className="w-5 h-5" aria-hidden="true" />
                    </span>
                    <span className="font-mono text-xs font-semibold text-slate-400 tabular-nums">
                      {number}
                    </span>
                  </div>
                  <h3 className="font-display text-xl font-bold text-[#0B192C]">{title}</h3>
                  <p className="text-sm leading-relaxed text-slate-600">{description}</p>
                </article>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* Operating Principles — Elevated Dark Architectural 2×2 Showcase */}
      <section className="relative overflow-hidden py-20 sm:py-28 bg-[#0B192C] text-white">
        <svg
          className="pointer-events-none absolute inset-0 w-full h-full opacity-[0.14]"
          viewBox="0 0 1440 720"
          fill="none"
          preserveAspectRatio="xMidYMid slice"
          aria-hidden="true"
        >
          <circle cx="1260" cy="120" r="350" stroke="#7DD3FC" strokeWidth="1" />
          <circle cx="1260" cy="120" r="520" stroke="#38BDF8" strokeWidth="1" strokeOpacity="0.6" />
          <path
            d="M-80 620C240 460 560 490 880 610C1120 700 1320 650 1520 520"
            stroke="#7DD3FC"
            strokeWidth="1"
            strokeOpacity="0.5"
          />
        </svg>

        <div className="relative z-10 max-w-7xl mx-auto px-5 sm:px-8 space-y-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
            <div className="lg:col-span-7 space-y-3">
              <p className="text-xs font-semibold tracking-[0.18em] text-[#7DD3FC]">
                Our Standards
              </p>
              <h2 className="font-display text-3xl sm:text-4xl lg:text-[44px] font-bold tracking-tight text-white leading-[1.08] [text-wrap:balance]">
                Why clients trust OHIS Cyber Space
              </h2>
            </div>
            <div className="lg:col-span-5 space-y-3">
              <p className="text-sm sm:text-base leading-relaxed text-slate-300">
                Every detail of our platform—from private file handling to clear progress
                milestones—is designed to eliminate stress around important deadlines.
              </p>
              <button
                type="button"
                onClick={() => navigate('policies')}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#7DD3FC] hover:text-white transition-colors"
              >
                <span>Read Privacy, Revision &amp; Payment Policies</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {PRINCIPLES.map((item, idx) => (
              <Reveal key={item.number} delayMs={idx * 65} className="flex">
                <article className="w-full rounded-2xl bg-white/[0.04] border border-white/12 p-7 sm:p-8 space-y-4 hover:bg-white/[0.065] hover:border-[#7DD3FC]/40 transition-all duration-200">
                  <div className="flex items-center justify-between pb-3 border-b border-white/10">
                    <span className="font-mono text-2xl font-bold text-[#7DD3FC] tabular-nums">
                      {item.number}
                    </span>
                    <span className="text-xs font-medium text-slate-400">
                      OHIS Cyber Space Standard
                    </span>
                  </div>
                  <h3 className="font-display text-xl sm:text-2xl font-bold text-white leading-snug">
                    {item.title}
                  </h3>
                  <p className="text-sm sm:text-[15px] leading-relaxed text-slate-300">
                    {item.detail}
                  </p>
                </article>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* Verified Contact Channels */}
      <section className="py-16 sm:py-20 bg-white">
        <div className="max-w-7xl mx-auto px-5 sm:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-5 space-y-2">
              <p className="text-xs font-semibold tracking-[0.16em] text-[#00668A]">
                Official Contact Details
              </p>
              <h2 className="font-display text-3xl font-bold tracking-tight text-[#0B192C]">
                Verified OHIS Cyber Space channels
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                Reach us through your private customer portal, official email, or verified WhatsApp
                support lines.
              </p>
            </div>

            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div className="rounded-2xl bg-[#F8FAFC] border border-slate-200/90 p-6 space-y-3">
                <div className="flex items-center gap-2.5 text-sm font-semibold text-[#0B192C]">
                  <Phone className="w-4 h-4 text-[#00668A]" aria-hidden="true" />
                  <span>Phone &amp; WhatsApp Lines</span>
                </div>
                <div className="font-mono text-sm text-slate-700 tabular-nums space-y-1">
                  <p>0911 338 0413</p>
                  <p>0903 979 9238</p>
                </div>
                <a
                  href={buildWhatsAppSupportUrl(
                    'Hello OHIS Cyber Space, I would like to speak with your support team.'
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#00668A] hover:underline pt-1"
                >
                  <span>Chat on WhatsApp</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </a>
              </div>

              <div className="rounded-2xl bg-[#F8FAFC] border border-slate-200/90 p-6 space-y-3">
                <div className="flex items-center gap-2.5 text-sm font-semibold text-[#0B192C]">
                  <Mail className="w-4 h-4 text-[#00668A]" aria-hidden="true" />
                  <span>Official Email &amp; Delivery</span>
                </div>
                <a
                  href="mailto:support@ohiscyberspace.com"
                  className="block text-sm text-[#00668A] font-medium hover:underline break-all"
                >
                  support@ohiscyberspace.com
                </a>
                <div className="pt-1 space-y-1.5 text-xs text-slate-600">
                  <p className="flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#00668A] shrink-0" aria-hidden="true" />
                    <span>Private portal file vault &amp; Paystack receipts</span>
                  </p>
                  <p className="flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#00668A] shrink-0" aria-hidden="true" />
                    <span>Serving clients across Nigeria &amp; remotely worldwide</span>
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Architectural Editorial CTA */}
      <EditorialCtaBand
        eyebrow="Direct Access to Our Team"
        headline="Need advice before placing an order?"
        description="Send a message through our Contact Support screen and our owners and specialists will receive an immediate notification to assist you."
        primaryLabel="Open Contact Support"
        onPrimaryClick={() => openContactSupport({ topic: 'General Inquiry' })}
        secondaryLabel="See How It Works"
        onSecondaryClick={() => navigate('how-it-works')}
        secondaryIcon="arrow"
      />
    </PublicLayout>
  );
}
