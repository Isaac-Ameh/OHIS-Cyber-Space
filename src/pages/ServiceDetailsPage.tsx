import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  FileUp,
  MessageCircle,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { OhisMark } from '../components/OhisMark';
import { PublicLayout } from '../components/PublicLayout';
import { SafeImage } from '../components/SafeImage';
import { useApp } from '../context/AppContext';
import {
  buildCustomServiceWhatsAppUrl,
  getServiceDefaults,
  resolveServiceProposalMode,
} from '../data/pricing';
import { formatNaira } from '../data/seed';
import { resolveDisplayServiceContent } from '../data/serviceContentPresets';

export function ServiceDetailsPage() {
  const { categories, services, selectedServiceId, navigate, openRequestWithHandoff } = useApp();
  const service = services.find((s) => s.id === selectedServiceId) ?? services[0];
  const heroImage =
    service.imageUrl || categories.find((c) => c.name === service.category)?.image || '';
  const displayContent = useMemo(() => resolveDisplayServiceContent(service), [service]);
  const defaults = getServiceDefaults(service);
  const proposalMode = resolveServiceProposalMode(service, 'Standard', 1);
  const tiers = useMemo(() => service.pricingTiers ?? [], [service.pricingTiers]);

  const [selectedTierId, setSelectedTierId] = useState<string>(
    () => tiers.find((t) => t.isPopular)?.id ?? tiers[0]?.id ?? ''
  );

  useEffect(() => {
    setSelectedTierId(tiers.find((t) => t.isPopular)?.id ?? tiers[0]?.id ?? '');
  }, [service.id, tiers]);

  const selectedTier = useMemo(
    () =>
      tiers.length > 0
        ? tiers.find((t) => t.id === selectedTierId) ?? tiers[0]
        : null,
    [tiers, selectedTierId]
  );

  return (
    <PublicLayout>
      <section className="bg-gradient-to-b from-[#CBE7FD] to-[#DFF2FE] border-b border-sky-300/80 py-10 lg:py-14">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 space-y-5">
          <nav
            aria-label="Breadcrumb"
            className="flex flex-wrap items-center gap-2 text-xs font-medium text-[#33506E]"
          >
            <button
              type="button"
              onClick={() => navigate('catalogue')}
              className="inline-flex items-center gap-1.5 hover:text-[#0369A1] transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Service Catalogue</span>
            </button>
            <span aria-hidden="true">/</span>
            <span className="text-[#0B1F3A] font-semibold">{service.name}</span>
          </nav>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            <div className={`${heroImage ? 'lg:col-span-8' : 'lg:col-span-10'} space-y-3`}>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#0369A1]">
                {service.category} · {proposalMode} Quotation · {service.turnaround}
              </p>
              <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-[#0B1F3A] [text-wrap:balance]">
                {service.name}
              </h1>
              <p className="text-base leading-relaxed text-[#1E3A5F]">{displayContent.description}</p>
            </div>
            {heroImage && (
              <div className="lg:col-span-4">
                <div className="aspect-[16/10] w-full rounded-2xl overflow-hidden border border-sky-300/90 bg-white shadow-[0_14px_30px_-18px_rgba(11,31,58,0.3)]">
                  <SafeImage
                    src={heroImage}
                    alt={service.name}
                    fallbackLabel={service.name}
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      <div className="max-w-7xl mx-auto w-full px-5 sm:px-8 py-12 lg:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          {/* Main Detail Column */}
          <div className="lg:col-span-8 space-y-10">
            {/* Optional Multi-Tier Pricing Packages */}
            {tiers.length > 0 && (
              <section className="space-y-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A]">
                    Choose a Package
                  </h2>
                  <p className="text-xs font-medium text-slate-500">
                    {tiers.length} transparent packages · Select one to prefill your request
                  </p>
                </div>
                <div
                  className={`grid grid-cols-1 ${
                    tiers.length === 2 ? 'sm:grid-cols-2' : 'sm:grid-cols-2 md:grid-cols-3'
                  } gap-4`}
                >
                  {tiers.map((tier) => {
                    const isSelected = selectedTier?.id === tier.id;
                    return (
                      <button
                        key={tier.id}
                        type="button"
                        onClick={() => setSelectedTierId(tier.id)}
                        className={`text-left rounded-2xl border p-5 flex flex-col justify-between gap-4 transition-all ${
                          isSelected
                            ? 'border-[#0B1F3A] bg-[#CBE7FD] ring-2 ring-[#38BDF8]/45'
                            : 'border-sky-300/80 bg-[#F2F9FF] hover:border-[#0369A1]'
                        }`}
                      >
                        <div className="space-y-2.5">
                          <div className="flex items-baseline justify-between gap-2">
                            <p className="font-display text-lg font-bold text-[#0B192C]">
                              {tier.name}
                              {tier.isPopular && (
                                <span className="ml-2 text-[11px] font-sans font-semibold text-[#00668A]">
                                  · Recommended
                                </span>
                              )}
                            </p>
                          </div>
                          <div>
                            <p className="font-display text-3xl font-bold text-[#0B192C] tabular-nums">
                              {formatNaira(tier.price)}
                            </p>
                            <p className="text-xs text-slate-500 mt-0.5">
                              {tier.turnaround || service.turnaround}
                            </p>
                          </div>
                          {tier.summary && (
                            <p className="text-xs text-slate-600 leading-relaxed">{tier.summary}</p>
                          )}
                          {(tier.features?.length ?? 0) > 0 && (
                            <ul className="pt-2 border-t border-slate-200/70 space-y-1.5 text-xs text-slate-700">
                              {tier.features!.map((feat) => (
                                <li key={feat} className="flex items-start gap-2">
                                  <Check
                                    className="w-3.5 h-3.5 text-[#00668A] shrink-0 mt-0.5"
                                    aria-hidden="true"
                                  />
                                  <span>{feat}</span>
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                        <p
                          className={`text-xs font-semibold pt-1 ${
                            isSelected ? 'text-[#00668A]' : 'text-slate-500'
                          }`}
                        >
                          {isSelected ? 'Selected package' : 'Select package'}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </section>
            )}

            {/* What Is Included */}
            <section className="space-y-5">
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A]">
                What Is Included
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-5 border-t border-slate-200">
                {displayContent.included.map((item) => (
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
            <section className="bg-[#CBE7FD] border border-sky-300/90 rounded-2xl p-6 sm:p-7 space-y-3.5">
              <h2 className="font-display text-2xl font-bold text-[#0B1F3A]">
                What You Will Need to Upload
              </h2>
              <ul className="space-y-2.5 text-sm text-[#1E3A5F]">
                {displayContent.requiredDocs.map((doc) => (
                  <li key={doc} className="flex items-start gap-2.5">
                    <FileUp
                      className="w-4 h-4 text-[#0369A1] shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <span>{doc}</span>
                  </li>
                ))}
              </ul>
            </section>

            {/* Revision & Payment Policies */}
            <section className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div className="bg-[#F2F9FF] border border-sky-300/80 rounded-2xl p-6 space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#0369A1] flex items-center gap-1.5">
                  <RefreshCw className="w-4 h-4" aria-hidden="true" />
                  <span>Revision Policy ({defaults.includedRevisions} rounds)</span>
                </p>
                <p className="text-sm text-[#33506E] leading-relaxed">{defaults.revisionPolicy}</p>
              </div>
              <div className="bg-[#F2F9FF] border border-sky-300/80 rounded-2xl p-6 space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#0369A1] flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                  <span>Quotation &amp; Payment Policy</span>
                </p>
                <p className="text-sm text-[#33506E] leading-relaxed">
                  {defaults.allowDeposit
                    ? `${proposalMode} quotation. Supports ${defaults.depositPercent}% deposit upfront or full Paystack payment upon quotation approval.`
                    : `${proposalMode} quotation. Paid securely via Paystack only after you review and approve the final quotation.`}
                </p>
              </div>
            </section>
          </div>

          {/* Sticky Pricing & CTA Sidebar */}
          <aside className="lg:col-span-4 lg:sticky lg:top-24 bg-[#F2F9FF] border border-sky-300/90 rounded-2xl p-6 sm:p-7 shadow-[0_18px_38px_-24px_rgba(11,31,58,0.24)] space-y-6">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#5A7FA3]">
                {selectedTier ? `${selectedTier.name} Package` : 'Standard Package'}
              </p>
              <p className="font-display text-4xl font-bold text-[#0B1F3A] tabular-nums mt-1">
                {formatNaira(selectedTier ? selectedTier.price : service.basePrice)}
              </p>
              <p className="text-sm text-[#33506E] mt-1">
                {displayContent.shortSubtitle} · {selectedTier?.turnaround || service.turnaround}
              </p>
            </div>

            <div className="border-t border-sky-200/80 pt-5 space-y-3 text-sm">
              {defaults.perPagePrice > 0 && (
                <div className="flex items-center justify-between gap-3">
                  <span className="text-slate-600">Additional page rate</span>
                  <span className="font-mono text-xs font-semibold text-[#0F172A] tabular-nums shrink-0">
                    +{formatNaira(defaults.perPagePrice)}/pg
                  </span>
                </div>
              )}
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
              {service.quoteMode === 'Owner Quote' ? (
                <>
                  <a
                    href={buildCustomServiceWhatsAppUrl(
                      service.name,
                      selectedTier ? `${selectedTier.name} package` : undefined
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-[10px] bg-[#16A34A] text-white text-sm font-semibold whitespace-nowrap hover:bg-[#15803D] transition-colors"
                  >
                    <MessageCircle className="w-4 h-4" aria-hidden="true" />
                    <span>Chat on WhatsApp for Quote</span>
                  </a>

                  <button
                    type="button"
                    onClick={() => {
                      if (selectedTier) {
                        openRequestWithHandoff({
                          mode: 'browse',
                          serviceId: service.id,
                          tierId: selectedTier.id,
                        });
                      } else {
                        navigate('request', { serviceId: service.id });
                      }
                    }}
                    className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-[10px] bg-[#F0F9FF] text-[#0B1F3A] border border-sky-300 text-xs font-semibold whitespace-nowrap hover:bg-[#E0F2FE] hover:border-[#0369A1] transition-colors"
                  >
                    <span>Or Submit Brief &amp; Files in Portal</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      if (selectedTier) {
                        openRequestWithHandoff({
                          mode: 'browse',
                          serviceId: service.id,
                          tierId: selectedTier.id,
                        });
                      } else {
                        navigate('request', { serviceId: service.id });
                      }
                    }}
                    className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-[10px] bg-[#00668A] text-white text-sm font-semibold whitespace-nowrap hover:bg-[#00516E] transition-colors"
                  >
                    <span>
                      {selectedTier
                        ? `Request ${selectedTier.name} Package`
                        : 'Start Service Request'}
                    </span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      openRequestWithHandoff({
                        mode: 'describe',
                        serviceId: service.id,
                        tierId: selectedTier?.id,
                        descriptionPrompt: `I need help with ${service.name}${
                          selectedTier ? ` (${selectedTier.name} package)` : ''
                        }. `,
                      })
                    }
                    className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-[10px] bg-[#F0F9FF] text-[#00668A] border border-sky-200 text-sm font-semibold whitespace-nowrap hover:bg-[#E0F2FE] hover:border-[#00668A] transition-colors"
                  >
                    <OhisMark className="w-4 h-4" />
                    <span>Describe Needs with OHIS</span>
                  </button>
                </>
              )}
            </div>
          </aside>
        </div>
      </div>
    </PublicLayout>
  );
}
