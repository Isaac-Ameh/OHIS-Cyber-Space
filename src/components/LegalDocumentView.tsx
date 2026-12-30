import { ArrowRight, Calendar, FileText, Mail, Phone, ShieldCheck } from 'lucide-react';
import { EditorialCtaBand } from './EditorialCtaBand';
import { PublicLayout } from './PublicLayout';
import { useApp } from '../context/AppContext';
import type { LegalDocumentContent } from '../data/types';

interface LegalDocumentViewProps {
  kind: 'privacy' | 'terms';
  doc: LegalDocumentContent;
}

export function LegalDocumentView({ kind, doc }: LegalDocumentViewProps) {
  const { navigate, openContactSupport } = useApp();

  const scrollToSection = (sectionId: string) => {
    const el = document.getElementById(`legal-${sectionId}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const renderParagraphs = (body: string) => {
    return body
      .split(/\n{2,}/)
      .map((block) => block.trim())
      .filter(Boolean)
      .map((block, idx) => {
        const lines = block.split('\n').map((l) => l.trim()).filter(Boolean);
        const isBulletList = lines.length > 0 && lines.every((l) => l.startsWith('•') || l.startsWith('-'));
        if (isBulletList) {
          return (
            <ul key={idx} className="space-y-2 pl-1">
              {lines.map((line, lineIdx) => (
                <li
                  key={lineIdx}
                  className="flex items-start gap-2.5 text-sm sm:text-[15px] leading-relaxed text-[#1E3A5F]"
                >
                  <span
                    className="mt-2 w-1.5 h-1.5 rounded-full bg-[#0369A1] shrink-0"
                    aria-hidden="true"
                  />
                  <span>{line.replace(/^[•-]\s*/, '')}</span>
                </li>
              ))}
            </ul>
          );
        }
        return (
          <p
            key={idx}
            className="text-sm sm:text-[15px] leading-relaxed text-[#1E3A5F] whitespace-pre-line"
          >
            {block}
          </p>
        );
      });
  };

  return (
    <PublicLayout>
      {/* Hero Header */}
      <section className="bg-gradient-to-b from-[#CBE7FD] to-[#DFF2FE] border-b border-sky-300/80 py-14 sm:py-18">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 space-y-6">
          {/* Legal Page Switcher */}
          <nav
            aria-label="Legal documents"
            className="flex flex-wrap items-center gap-2 border-b border-sky-300/70 pb-4"
          >
            <button
              type="button"
              onClick={() => navigate('privacy')}
              className={`px-3.5 py-2 rounded-[10px] text-xs sm:text-sm font-semibold transition-colors ${
                kind === 'privacy'
                  ? 'bg-[#0B1F3A] text-white'
                  : 'bg-white/80 text-[#0B1F3A] border border-sky-300/80 hover:border-[#0369A1] hover:text-[#0369A1]'
              }`}
            >
              Privacy Policy
            </button>
            <button
              type="button"
              onClick={() => navigate('terms')}
              className={`px-3.5 py-2 rounded-[10px] text-xs sm:text-sm font-semibold transition-colors ${
                kind === 'terms'
                  ? 'bg-[#0B1F3A] text-white'
                  : 'bg-white/80 text-[#0B1F3A] border border-sky-300/80 hover:border-[#0369A1] hover:text-[#0369A1]'
              }`}
            >
              Terms of Service
            </button>
            <button
              type="button"
              onClick={() => navigate('policies')}
              className="px-3.5 py-2 rounded-[10px] text-xs sm:text-sm font-semibold bg-white/80 text-[#0B1F3A] border border-sky-300/80 hover:border-[#0369A1] hover:text-[#0369A1] transition-colors"
            >
              Service Standards
            </button>
          </nav>

          <div className="space-y-4 max-w-3xl">
            <div className="inline-flex items-center gap-2 text-xs font-semibold tracking-[0.15em] text-[#0369A1] uppercase">
              {kind === 'privacy' ? (
                <ShieldCheck className="w-4 h-4" aria-hidden="true" />
              ) : (
                <FileText className="w-4 h-4" aria-hidden="true" />
              )}
              <span>OHIS Cyber Space Legal Documentation</span>
            </div>
            <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-[#0B1F3A] leading-[1.08] [text-wrap:balance]">
              {doc.title}
            </h1>
            <p className="text-base sm:text-lg text-[#1E3A5F] leading-relaxed">{doc.subtitle}</p>
          </div>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-2.5 pt-2 text-xs sm:text-sm text-[#1E3A5F]">
            <span className="inline-flex items-center gap-2 font-medium">
              <Calendar className="w-4 h-4 text-[#0369A1]" aria-hidden="true" />
              <span>Effective: {doc.effectiveDate}</span>
            </span>
            <a
              href={`mailto:${doc.contactEmail}`}
              className="inline-flex items-center gap-2 font-medium text-[#0369A1] hover:underline"
            >
              <Mail className="w-4 h-4" aria-hidden="true" />
              <span>{doc.contactEmail}</span>
            </a>
            <span className="inline-flex items-center gap-2 font-mono text-xs sm:text-[13px] tabular-nums">
              <Phone className="w-4 h-4 text-[#0369A1]" aria-hidden="true" />
              <span>{doc.contactPhone}</span>
            </span>
          </div>
        </div>
      </section>

      {/* Main Reader Grid */}
      <section className="py-14 sm:py-18 bg-[#DFF2FE]">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          {/* Left Table of Contents Rail */}
          <aside className="lg:col-span-4 lg:sticky lg:top-24 bg-white/90 border border-sky-300/80 rounded-2xl p-5 sm:p-6 space-y-4">
            <h2 className="text-xs font-semibold tracking-[0.14em] uppercase text-[#0369A1]">
              On This Page
            </h2>
            <nav aria-label="Document sections" className="space-y-1.5">
              {doc.sections.map((section) => (
                <button
                  key={section.id}
                  type="button"
                  onClick={() => scrollToSection(section.id)}
                  className="w-full text-left px-2.5 py-1.5 rounded-lg text-xs sm:text-[13px] font-medium text-[#1E3A5F] hover:bg-sky-50 hover:text-[#0B1F3A] transition-colors leading-snug"
                >
                  {section.heading}
                </button>
              ))}
            </nav>

            <div className="pt-4 border-t border-sky-200 space-y-2.5 text-xs text-[#1E3A5F]">
              <p className="font-semibold text-[#0B1F3A]">Need clarification?</p>
              <p className="leading-relaxed">
                Contact OHIS Cyber Space directly if you have questions about data handling,
                confidentiality, or custom service terms.
              </p>
              <button
                type="button"
                onClick={() =>
                  openContactSupport({
                    topic: kind === 'privacy' ? 'Privacy & Data Request' : 'Terms of Service Enquiry',
                  })
                }
                className="inline-flex items-center gap-1.5 font-semibold text-[#0369A1] hover:text-[#0B1F3A] transition-colors"
              >
                <span>Open Support Desk</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </aside>

          {/* Right Full Legal Clauses */}
          <div className="lg:col-span-8 bg-white border border-sky-300/80 rounded-2xl p-6 sm:p-10 shadow-xs">
            <div className="divide-y divide-sky-200/80">
              {doc.sections.map((section) => (
                <article
                  key={section.id}
                  id={`legal-${section.id}`}
                  className="py-7 first:pt-0 last:pb-0 scroll-mt-24 space-y-3.5"
                >
                  <h2 className="font-display text-xl sm:text-2xl font-bold text-[#0B1F3A] leading-snug">
                    {section.heading}
                  </h2>
                  <div className="space-y-3">{renderParagraphs(section.body)}</div>
                </article>
              ))}
            </div>

            <div className="mt-10 pt-6 border-t border-sky-200 flex flex-wrap items-center justify-between gap-4 text-xs sm:text-sm text-[#1E3A5F]">
              <p>
                Applicable to <strong className="text-[#0B1F3A]">OHIS Cyber Space</strong> (
                <span className="font-mono text-xs">ohiscyberspace.com.ng</span>)
              </p>
              <button
                type="button"
                onClick={() => navigate(kind === 'privacy' ? 'terms' : 'privacy')}
                className="inline-flex items-center gap-1.5 font-semibold text-[#0369A1] hover:text-[#0B1F3A] transition-colors"
              >
                <span>
                  {kind === 'privacy' ? 'Read Terms of Service' : 'Read Privacy Policy'}
                </span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </section>

      <EditorialCtaBand
        eyebrow="Protected & Transparent"
        headline="Ready to submit your service request?"
        description="Every quotation is reviewed and approved by you before payment, with private document handling inside your OHIS Cyber Space portal."
        primaryLabel="Start a Service Request"
        onPrimaryClick={() => navigate('request')}
        secondaryLabel="Contact Support"
        onSecondaryClick={() =>
          openContactSupport({
            topic: kind === 'privacy' ? 'Privacy Policy Question' : 'Terms of Service Question',
          })
        }
        secondaryIcon="headset"
      />
    </PublicLayout>
  );
}
