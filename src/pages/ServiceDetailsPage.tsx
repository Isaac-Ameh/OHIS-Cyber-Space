import { ArrowLeft, ArrowRight, CheckCircle2, FileUp, MessageSquare } from 'lucide-react';
import { PublicLayout } from '../components/PublicLayout';
import { useApp } from '../context/AppContext';
import { formatNaira } from '../data/seed';

export function ServiceDetailsPage() {
  const { services, selectedServiceId, navigate } = useApp();
  const service = services.find((s) => s.id === selectedServiceId) ?? services[0];

  return (
    <PublicLayout>
      <section className="bg-gradient-to-b from-[#F0F9FF] to-white border-b border-slate-200/80 py-10 lg:py-14">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 space-y-5">
          <nav
            aria-label="Breadcrumb"
            className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-500"
          >
            <button
              type="button"
              onClick={() => navigate('catalogue')}
              className="inline-flex items-center gap-1.5 hover:text-[#00668A] transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Service Catalogue</span>
            </button>
            <span aria-hidden="true">/</span>
            <span className="text-[#0F172A]">{service.name}</span>
          </nav>

          <div className="max-w-3xl space-y-3">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#00668A]">
              {service.category} ·{' '}
              {service.quoteMode === 'Automatic'
                ? 'Instant Quotation'
                : service.quoteMode === 'Per-Page'
                ? 'Per-Page Quotation'
                : 'Owner-Reviewed Quotation'}
              {' · '}
              {service.turnaround}
            </p>
            <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-[#0B192C] [text-wrap:balance]">
              {service.name}
            </h1>
            <p className="text-base leading-relaxed text-slate-600">{service.description}</p>
          </div>
        </div>
      </section>

      <div className="max-w-7xl mx-auto w-full px-5 sm:px-8 py-12 lg:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          {/* Main Detail Column */}
          <div className="lg:col-span-8 space-y-10">
            {/* What Is Included */}
            <section className="space-y-5">
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A]">
                What Is Included
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-5 border-t border-slate-200">
                {service.included.map((item) => (
                  <div key={item.title} className="flex items-start gap-3">
                    <CheckCircle2
                      className="w-5 h-5 text-[#00668A] shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <div>
                      <p className="text-sm font-semibold text-[#0F172A]">{item.title}</p>
                      <p className="text-sm leading-relaxed text-slate-600 mt-1">{item.detail}</p>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Required Documents */}
            <section className="bg-[#F8FAFC] border border-slate-200 rounded-2xl p-6 sm:p-7 space-y-3.5">
              <h2 className="font-display text-2xl font-bold text-[#0F172A]">
                What You Will Need to Upload
              </h2>
              <ul className="space-y-2.5 text-sm text-slate-700">
                {service.requiredDocs.map((doc) => (
                  <li key={doc} className="flex items-start gap-2.5">
                    <FileUp
                      className="w-4 h-4 text-[#00668A] shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <span>{doc}</span>
                  </li>
                ))}
              </ul>
            </section>
          </div>

          {/* Sticky Pricing & CTA Sidebar */}
          <aside className="lg:col-span-4 lg:sticky lg:top-24 bg-white border border-slate-200 rounded-2xl p-6 sm:p-7 shadow-[0_12px_32px_-20px_rgba(11,25,44,0.12)] space-y-6">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Standard Package
              </p>
              <p className="font-display text-4xl font-bold text-[#0B192C] tabular-nums mt-1">
                {formatNaira(service.basePrice)}
              </p>
              <p className="text-sm text-slate-600 mt-1">
                {service.shortSubtitle} · {service.turnaround}
              </p>
            </div>

            <div className="border-t border-slate-200 pt-5 space-y-3 text-sm">
              {service.addons.map((addon) => (
                <div key={addon.id} className="flex items-center justify-between gap-3">
                  <span className="text-slate-600">{addon.label}</span>
                  <span className="font-mono text-xs font-semibold text-[#0F172A] tabular-nums shrink-0">
                    +{formatNaira(addon.price)}
                  </span>
                </div>
              ))}
              <div className="flex items-center justify-between gap-3">
                <span className="text-slate-600">{service.expressLabel}</span>
                <span className="font-mono text-xs font-semibold text-[#0F172A] tabular-nums shrink-0">
                  +{formatNaira(service.expressFee)}
                </span>
              </div>
            </div>

            <div className="space-y-2.5 pt-1">
              <button
                type="button"
                onClick={() => navigate('request', { serviceId: service.id })}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-[10px] bg-[#00668A] text-white text-sm font-semibold whitespace-nowrap hover:bg-[#00516E] transition-colors"
              >
                <span>Start Service Request</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => navigate('messaging', { threadId: 'thread-ai-data' })}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-[10px] bg-[#F8FAFC] text-[#0F172A] border border-slate-200 text-sm font-semibold whitespace-nowrap hover:border-[#00668A] hover:text-[#00668A] transition-colors"
              >
                <MessageSquare className="w-4 h-4 text-[#00668A]" aria-hidden="true" />
                <span>Ask a Question First</span>
              </button>
            </div>
          </aside>
        </div>
      </div>
    </PublicLayout>
  );
}
