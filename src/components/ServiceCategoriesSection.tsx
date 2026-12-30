import React, { useMemo, useRef, useState } from 'react';
import { ArrowRight, ArrowUpRight, Check, MessageCircle, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { buildCustomServiceWhatsAppUrl } from '../data/pricing';
import { formatNaira } from '../data/seed';
import type { ServiceCategory } from '../data/types';
import { Reveal } from './Reveal';
import { SafeImage } from './SafeImage';
import { ServiceIcon } from './ServiceIcon';

export function ServiceCategoriesSection() {
  const { categories, services, navigate } = useApp();
  const [selectedCategory, setSelectedCategory] = useState<ServiceCategory | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  const activeCategories = useMemo(
    () => categories.filter((c) => c.isActive !== false),
    [categories]
  );

  const activeServices = useMemo(
    () => services.filter((srv) => srv.isActive !== false),
    [services]
  );

  const activeCategoryMeta = useMemo(
    () => activeCategories.find((c) => c.name === selectedCategory) ?? null,
    [activeCategories, selectedCategory]
  );

  const groupedServices = useMemo(() => {
    if (!selectedCategory) return [];
    return activeServices.filter((srv) => srv.category === selectedCategory);
  }, [selectedCategory, activeServices]);

  const handleSelectCategory = (categoryName: ServiceCategory) => {
    if (selectedCategory === categoryName) {
      setSelectedCategory(null);
      return;
    }
    setSelectedCategory(categoryName);
    window.setTimeout(() => {
      panelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 60);
  };

  return (
    <section
      id="service-categories"
      className="bg-[#CBE7FD] border-y border-sky-300/80 py-20 lg:py-24"
    >
      <div className="max-w-7xl mx-auto px-5 sm:px-8 space-y-12">
        {/* Section Heading */}
        <Reveal>
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#0369A1]">
                Service Categories
              </p>
              <h2 className="mt-2 font-display text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-tight text-[#0B1F3A] leading-tight">
                Organised by the work you need done.
              </h2>
            </div>
            <p className="text-sm text-[#33506E] max-w-sm">
              Select any category below to view the services available within it and start a request.
            </p>
          </div>
        </Reveal>

        {/* Responsive Grid of Visually Rich Category Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5 sm:gap-6 items-stretch">
          {activeCategories.map((cat, idx) => {
            const isSelected = selectedCategory === cat.name;
            return (
              <Reveal key={cat.id || cat.name} delayMs={Math.min(idx * 45, 240)} className="flex">
                <button
                  type="button"
                  aria-expanded={isSelected}
                  onClick={() => handleSelectCategory(cat.name)}
                  className={`group w-full text-left rounded-2xl bg-[#F2F9FF] overflow-hidden flex flex-col justify-between transition-all duration-300 ${
                    isSelected
                      ? 'border-2 border-[#0B1F3A] shadow-[0_20px_44px_-22px_rgba(11,31,58,0.38)] -translate-y-0.5'
                      : 'border border-sky-300/80 hover:border-[#0369A1] hover:shadow-[0_18px_38px_-24px_rgba(11,31,58,0.28)] hover:-translate-y-0.5'
                  }`}
                >
                  {/* Consistent 16:10 Category Photograph with Gentle Hover Zoom & Refined Overlay */}
                  <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#D4EEFE] shrink-0">
                    {cat.image ? (
                      <SafeImage
                        src={cat.image}
                        alt={cat.imageAlt}
                        className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
                        fallbackLabel={cat.displayTitle}
                      />
                    ) : (
                      <div className="w-full h-full bg-gradient-to-br from-[#0B1F3A] via-[#12345C] to-[#0369A1] flex items-center justify-center text-[#7DD3FC]">
                        <ServiceIcon iconKey={cat.iconKey} className="w-10 h-10 opacity-90" />
                      </div>
                    )}
                    <div
                      className={`absolute inset-0 transition-opacity duration-300 ${
                        isSelected
                          ? 'bg-gradient-to-t from-[#0B1F3A]/65 via-[#0B1F3A]/15 to-transparent'
                          : 'bg-gradient-to-t from-[#0B1F3A]/55 via-[#0B1F3A]/10 to-transparent group-hover:opacity-80'
                      }`}
                    />
                  </div>

                  {/* Card Body — Consistent Typography, Spacing & Action */}
                  <div className="p-5 flex-1 flex flex-col justify-between gap-5">
                    <div className="space-y-2">
                      <h3 className="font-display text-xl font-bold text-[#0B1F3A] leading-snug group-hover:text-[#0369A1] transition-colors">
                        {cat.displayTitle}
                      </h3>
                      <p className="text-sm leading-relaxed text-[#33506E] line-clamp-2">
                        {cat.description}
                      </p>
                    </div>

                    <div className="pt-3.5 border-t border-sky-200/80 flex items-center justify-between gap-2">
                      <span
                        className={`text-xs font-semibold transition-colors ${
                          isSelected
                            ? 'text-[#0369A1]'
                            : 'text-[#0B1F3A] group-hover:text-[#0369A1]'
                        }`}
                      >
                        {isSelected ? 'Viewing services' : 'Explore services'}
                      </span>
                      <ArrowRight
                        className={`w-4 h-4 transition-transform duration-200 ${
                          isSelected
                            ? 'text-[#00668A] translate-x-0.5'
                            : 'text-slate-400 group-hover:text-[#00668A] group-hover:translate-x-1'
                        }`}
                        aria-hidden="true"
                      />
                    </div>
                  </div>
                </button>
              </Reveal>
            );
          })}
        </div>

        {/* Interactive Grouped Services Drawer — Shows Relevant Services When a Category Is Selected */}
        {activeCategoryMeta && (
          <div
            ref={panelRef}
            className="ohis-page-enter rounded-2xl bg-[#F2F9FF] border border-sky-300/90 shadow-[0_24px_56px_-26px_rgba(11,31,58,0.28)] overflow-hidden"
          >
            {/* Panel Header — Deep Blue Showcase */}
            <div className="px-5 sm:px-8 py-5 sm:py-6 bg-[#0B1F3A] border-b border-sky-400/20 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1 min-w-0">
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#7DD3FC]">
                  Selected Category · {groupedServices.length}{' '}
                  {groupedServices.length === 1 ? 'Service' : 'Services'}
                </p>
                <h3 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight">
                  {activeCategoryMeta.displayTitle}
                </h3>
                <p className="text-sm text-sky-100/80 max-w-2xl">
                  {activeCategoryMeta.description}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    navigate('catalogue', {
                      category: activeCategoryMeta.name,
                      searchQuery: '',
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-[10px] border border-sky-300/35 bg-white/10 text-xs font-semibold text-white hover:border-[#7DD3FC] hover:bg-white/18 transition-colors whitespace-nowrap"
                >
                  <span>Open Full Catalogue</span>
                  <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedCategory(null)}
                  aria-label="Close category services"
                  className="inline-flex items-center justify-center w-10 h-10 rounded-lg border border-sky-300/30 bg-white/10 text-sky-100 hover:text-white hover:bg-white/20 transition-colors"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Services Listed Under This Category */}
            <div className="p-6 sm:p-8 divide-y divide-sky-200/80">
              {groupedServices.length === 0 ? (
                <div className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <p className="font-display text-lg font-bold text-[#0B192C]">
                      Custom requests available in {activeCategoryMeta.displayTitle}
                    </p>
                    <p className="text-sm text-slate-600 mt-1">
                      Submit your task details and our team will prepare a tailored quotation for you.
                    </p>
                  </div>
                  <a
                    href={buildCustomServiceWhatsAppUrl(undefined, activeCategoryMeta.displayTitle)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 self-start sm:self-auto px-4 py-2.5 rounded-[10px] bg-[#16A34A] text-white text-xs font-semibold hover:bg-[#15803D] whitespace-nowrap transition-colors"
                  >
                    <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Start Custom Request on WhatsApp</span>
                  </a>
                </div>
              ) : (
                groupedServices.map((srv) => (
                <div
                  key={srv.id}
                  className="py-5 first:pt-0 last:pb-0 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center"
                >
                  <div className="lg:col-span-8 flex flex-col sm:flex-row items-start gap-4">
                    {srv.imageUrl ? (
                      <div className="w-full sm:w-28 aspect-[16/10] sm:aspect-square rounded-xl overflow-hidden border border-sky-200 bg-white shrink-0">
                        <SafeImage
                          src={srv.imageUrl}
                          alt={srv.name}
                          fallbackLabel={srv.name}
                          className="w-full h-full object-cover"
                        />
                      </div>
                    ) : (
                      <span className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-[#0B1F3A] text-[#7DD3FC] shrink-0">
                        <ServiceIcon iconKey={srv.iconKey} className="w-5 h-5" />
                      </span>
                    )}
                    <div className="space-y-2.5 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-[#00668A]">
                        <span>{srv.turnaround}</span>
                        <span className="text-slate-300" aria-hidden="true">·</span>
                        <span>
                          {srv.quoteMode === 'Automatic'
                            ? 'Instant Quotation'
                            : srv.quoteMode === 'Per-Page'
                            ? 'Per-Page Quotation'
                            : 'Owner-Reviewed Quotation'}
                        </span>
                      </div>

                      <h4 className="font-display text-2xl font-bold text-[#0F172A]">
                        {srv.name}
                      </h4>

                      <p className="text-sm leading-relaxed text-slate-600 max-w-2xl">
                        {srv.description}
                      </p>

                      {srv.included.length > 0 && (
                        <ul className="pt-1 flex flex-wrap gap-x-6 gap-y-1.5 text-xs text-slate-600">
                          {srv.included.slice(0, 3).map((item) => (
                            <li key={item.title} className="inline-flex items-center gap-1.5">
                              <Check className="w-3.5 h-3.5 text-[#00668A] shrink-0" aria-hidden="true" />
                              <span>{item.title}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>

                  <div className="lg:col-span-4 flex flex-col sm:flex-row lg:flex-col sm:items-center lg:items-end justify-between gap-4 lg:border-l lg:border-sky-200/80 lg:pl-6">
                    <div className="lg:text-right">
                      <p className="text-[11px] uppercase tracking-wider text-[#5A7FA3]">
                        Starting from
                      </p>
                      <p className="font-display text-3xl font-bold text-[#0B1F3A] tabular-nums">
                        {formatNaira(srv.basePrice)}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
                      <button
                        type="button"
                        onClick={() => navigate('service-details', { serviceId: srv.id })}
                        className="flex-1 sm:flex-none text-center px-4 py-2.5 rounded-[10px] border border-sky-300 bg-[#E6F4FE] text-xs font-semibold text-[#0B1F3A] hover:border-[#0369A1] hover:text-[#0369A1] transition-colors whitespace-nowrap"
                      >
                        View Details
                      </button>
                      {srv.quoteMode === 'Owner Quote' ? (
                        <a
                          href={buildCustomServiceWhatsAppUrl(srv.name)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-[10px] bg-[#16A34A] text-white text-xs font-semibold hover:bg-[#15803D] transition-colors whitespace-nowrap"
                        >
                          <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>WhatsApp Quote</span>
                        </a>
                      ) : (
                        <button
                          type="button"
                          onClick={() => navigate('request', { serviceId: srv.id })}
                          className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-[10px] bg-[#0B1F3A] text-white text-xs font-semibold hover:bg-[#0369A1] transition-colors whitespace-nowrap"
                        >
                          <span>Start Request</span>
                          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
