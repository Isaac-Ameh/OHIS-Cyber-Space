import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Layers,
  Mail,
  MessageCircle,
  Search,
  X,
} from 'lucide-react';
import { PublicLayout } from '../components/PublicLayout';
import { Reveal } from '../components/Reveal';
import { SafeImage } from '../components/SafeImage';
import { ServiceIcon } from '../components/ServiceIcon';
import { useApp } from '../context/AppContext';
import { buildCustomServiceWhatsAppUrl, buildWhatsAppSupportUrl } from '../data/pricing';
import { formatNaira } from '../data/seed';
import { resolveDisplayServiceContent } from '../data/serviceContentPresets';
import type { ServiceCategoryItem, ServiceItem } from '../data/types';

type SortKey = 'popular' | 'price-asc' | 'fastest';

function getStartingPrice(srv: ServiceItem): number {
  const tiers = srv.pricingTiers ?? [];
  if (tiers.length > 0) {
    return Math.min(srv.basePrice, ...tiers.map((t) => t.price));
  }
  return srv.basePrice;
}

export function ServiceCataloguePage() {
  const {
    categories,
    services,
    searchQuery,
    setSearchQuery,
    selectedCategory,
    setSelectedCategory,
    navigate,
    openRequestWithHandoff,
  } = useApp();
  const [sortBy, setSortBy] = useState<SortKey>('popular');
  const [showAllServicesInRoot, setShowAllServicesInRoot] = useState(false);

  const activeServices = useMemo(
    () => services.filter((s) => s.isActive !== false),
    [services]
  );

  // Merge configured categories with any extra category name found on active services
  const activeCategories = useMemo(() => {
    const sorted = [...categories]
      .filter((c) => c.isActive !== false)
      .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));

    const seen = new Set(sorted.map((c) => c.name));
    const extras: ServiceCategoryItem[] = [];
    for (const srv of activeServices) {
      if (!seen.has(srv.category)) {
        seen.add(srv.category);
        extras.push({
          id: `cat-auto-${srv.category.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
          name: srv.category,
          displayTitle: srv.category,
          description: `Digital services under ${srv.category}.`,
          image: '',
          imageAlt: `${srv.category} at OHIS Cyber Space`,
          iconKey: srv.iconKey,
          sortOrder: sorted.length + extras.length,
          isActive: true,
        });
      }
    }
    return [...sorted, ...extras];
  }, [categories, activeServices]);

  const categoryCardsData = useMemo(() => {
    return activeCategories.map((cat, idx) => {
      const catServices = activeServices
        .filter((s) => s.category === cat.name)
        .sort((a, b) => b.popularity - a.popularity);
      const minPrice =
        catServices.length > 0
          ? Math.min(...catServices.map((s) => getStartingPrice(s)))
          : null;
      return {
        category: cat,
        indexLabel: String(idx + 1).padStart(2, '0'),
        services: catServices,
        count: catServices.length,
        minPrice,
      };
    });
  }, [activeCategories, activeServices]);

  const activeCategoryMeta = useMemo(
    () => categoryCardsData.find((item) => item.category.name === selectedCategory) ?? null,
    [categoryCardsData, selectedCategory]
  );

  const filteredServices = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = activeServices.filter((srv) => {
      const catMatch =
        q.length > 0 ||
        selectedCategory === 'All Categories' ||
        srv.category === selectedCategory;
      const textMatch =
        !q ||
        srv.name.toLowerCase().includes(q) ||
        srv.shortSubtitle.toLowerCase().includes(q) ||
        srv.description.toLowerCase().includes(q) ||
        srv.category.toLowerCase().includes(q) ||
        (srv.pricingTiers ?? []).some((t) => t.name.toLowerCase().includes(q));
      return catMatch && textMatch;
    });

    if (sortBy === 'price-asc') {
      return [...list].sort((a, b) => getStartingPrice(a) - getStartingPrice(b));
    }
    if (sortBy === 'fastest') {
      return [...list].sort((a, b) => a.turnaroundHours - b.turnaroundHours);
    }
    return [...list].sort((a, b) => b.popularity - a.popularity);
  }, [activeServices, searchQuery, selectedCategory, sortBy]);

  const isSearching = searchQuery.trim().length > 0;
  const isCategoryDrilldown = !isSearching && selectedCategory !== 'All Categories';

  const handleOpenCategory = (categoryName: string) => {
    setSelectedCategory(categoryName);
    setShowAllServicesInRoot(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const categoryImageByName = useMemo(() => {
    const map = new Map<string, string>();
    for (const cat of activeCategories) {
      if (cat.image) map.set(cat.name, cat.image);
    }
    return map;
  }, [activeCategories]);

  const renderServiceCard = (srv: ServiceItem, idx: number) => {
    const tiers = srv.pricingTiers ?? [];
    const startingPrice = getStartingPrice(srv);
    const displayContent = resolveDisplayServiceContent(srv);
    const cardImage = srv.imageUrl || categoryImageByName.get(srv.category) || '';
    const isCustomServiceImage = Boolean(srv.imageUrl);
    return (
      <Reveal key={srv.id} delayMs={Math.min(idx * 40, 200)} className="flex">
        <article className="group w-full bg-[#F2F9FF] border border-sky-300/80 rounded-2xl overflow-hidden flex flex-col justify-between transition-all duration-300 hover:border-[#0B1F3A] hover:shadow-[0_18px_38px_-24px_rgba(11,31,58,0.28)]">
          <div>
            {/* Visual Card Header — Uploaded Service Photo/Logo, Category Cover, or Architectural Fallback */}
            <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#0B1F3A]">
              {cardImage ? (
                <>
                  <SafeImage
                    src={cardImage}
                    alt={srv.name}
                    fallbackLabel={srv.name}
                    className={`w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.04] ${
                      isCustomServiceImage ? '' : 'opacity-85'
                    }`}
                  />
                  <div
                    className={`absolute inset-0 ${
                      isCustomServiceImage
                        ? 'bg-gradient-to-t from-[#0B1F3A]/60 via-transparent to-transparent'
                        : 'bg-gradient-to-t from-[#0B1F3A]/80 via-[#0B1F3A]/30 to-[#0B1F3A]/10'
                    }`}
                    aria-hidden="true"
                  />
                </>
              ) : (
                <div
                  className="w-full h-full bg-gradient-to-br from-[#0B1F3A] via-[#12345C] to-[#0369A1] flex items-center justify-center"
                  aria-hidden="true"
                >
                  <ServiceIcon iconKey={srv.iconKey} className="w-11 h-11 text-[#7DD3FC]/80" />
                </div>
              )}

              <div className="absolute inset-x-4 bottom-3 flex items-end justify-between gap-2">
                <span className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-[#0B1F3A]/85 border border-sky-300/30 text-[#7DD3FC] backdrop-blur-xs shrink-0">
                  <ServiceIcon iconKey={srv.iconKey} className="w-4 h-4" />
                </span>
                <p className="text-[11px] font-semibold text-white drop-shadow-xs text-right leading-snug">
                  <span>{srv.turnaround}</span>
                  <span className="block text-[10px] text-sky-200/95 font-medium">
                    {isSearching || !isCategoryDrilldown ? `${srv.category} · ` : ''}
                    {srv.quoteMode === 'Owner Quote' ? 'Custom Quote' : srv.quoteMode}
                  </span>
                </p>
              </div>
            </div>

            <div className="p-6 pb-4 space-y-4">
              <div>
                <h3 className="font-display text-xl sm:text-2xl font-bold text-[#0B1F3A] leading-snug tracking-tight">
                  {srv.name}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#33506E] line-clamp-3">
                  {displayContent.description}
                </p>
              </div>

              {tiers.length > 0 && (
                <div className="pt-3 border-t border-sky-200/80 space-y-1">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#5A7FA3] flex items-center gap-1">
                    <Layers className="w-3 h-3 text-[#0369A1]" aria-hidden="true" />
                    <span>{tiers.length} Packages Available</span>
                  </p>
                  <p className="text-xs font-mono text-[#1E3A5F] tabular-nums leading-relaxed">
                    {tiers
                      .slice(0, 3)
                      .map((t) => `${t.name} ${formatNaira(t.price)}`)
                      .join(' · ')}
                  </p>
                </div>
              )}
            </div>
          </div>

          <div className="px-6 pb-6 pt-4 border-t border-sky-200/80 space-y-4">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#5A7FA3]">
                {srv.quoteMode === 'Owner Quote'
                  ? 'Estimate from'
                  : tiers.length > 0
                  ? 'Starting from'
                  : 'Price'}
              </span>
              <p className="font-display text-2xl font-bold text-[#0B1F3A] tabular-nums">
                {formatNaira(startingPrice)}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => navigate('service-details', { serviceId: srv.id })}
                className="px-3.5 py-2.5 rounded-[10px] border border-sky-300 bg-[#E5F4FE] text-[#0B1F3A] text-xs font-semibold hover:border-[#0B1F3A] transition-colors text-center"
              >
                View Details
              </button>
              {srv.quoteMode === 'Owner Quote' ? (
                <a
                  href={buildCustomServiceWhatsAppUrl(srv.name)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-[10px] bg-[#16A34A] text-white text-xs font-semibold hover:bg-[#15803D] transition-colors text-center"
                >
                  <MessageCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>WhatsApp Quote</span>
                </a>
              ) : (
                <button
                  type="button"
                  onClick={() => openRequestWithHandoff({ mode: 'browse', serviceId: srv.id })}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-[10px] bg-[#0B1F3A] text-white text-xs font-semibold hover:bg-[#0369A1] transition-colors"
                >
                  <span>Request Now</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
        </article>
      </Reveal>
    );
  };

  return (
    <PublicLayout>
      {/* Architectural Storefront Top Bar */}
      <section className="bg-gradient-to-b from-[#CBE7FD] to-[#DFF2FE] border-b border-sky-300/80 pt-10 pb-8 lg:pt-14 lg:pb-10">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 space-y-7">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-5">
            <div className="max-w-2xl">
              <p className="font-mono text-xs font-semibold uppercase tracking-[0.18em] text-[#0369A1]">
                OHIS Cyber Space Catalogue
              </p>
              <h1 className="mt-2 font-display text-4xl sm:text-5xl font-bold tracking-tight text-[#0B1F3A] leading-[1.06]">
                {isCategoryDrilldown && activeCategoryMeta
                  ? activeCategoryMeta.category.displayTitle || activeCategoryMeta.category.name
                  : 'Pick a category. Get it done online.'}
              </h1>
              <p className="text-sm sm:text-base text-[#1E3A5F] mt-2.5 leading-relaxed">
                {isCategoryDrilldown && activeCategoryMeta
                  ? activeCategoryMeta.category.description
                  : `${activeCategories.length} organised service categories and ${activeServices.length} transparent digital services — submitted, tracked, and delivered inside your portal.`}
              </p>
            </div>
            <a
              href={buildCustomServiceWhatsAppUrl(
                undefined,
                isCategoryDrilldown && activeCategoryMeta
                  ? activeCategoryMeta.category.name
                  : undefined
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 self-start px-5 py-3 rounded-[10px] bg-[#16A34A] text-white text-sm font-semibold whitespace-nowrap hover:bg-[#15803D] transition-colors"
            >
              <MessageCircle className="w-4 h-4" aria-hidden="true" />
              <span>Request Custom Service</span>
            </a>
          </div>

          {/* Search & Sort Controls */}
          <div className="flex flex-col sm:flex-row gap-3">
            <label className="flex-1 relative flex items-center">
              <span className="sr-only">Search services</span>
              <Search
                className="w-4 h-4 text-[#5A7FA3] absolute left-4 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search any service (e.g. JAMB, CV, Project Formatting, NIN, Flyer)..."
                className="w-full pl-11 pr-10 py-3 rounded-[10px] bg-[#F2F9FF] border border-sky-300/90 text-[#0B1F3A] placeholder:text-[#5A7FA3] text-sm focus:bg-[#F7FBFF] focus:border-[#0369A1] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]/35 transition-colors"
              />
              {searchQuery && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 p-1 rounded-md text-[#5A7FA3] hover:text-[#0B1F3A]"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </label>
            <select
              aria-label="Sort services"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortKey)}
              className="px-4 py-3 rounded-[10px] bg-[#F2F9FF] border border-sky-300/90 text-[#0B1F3A] text-sm font-semibold focus:bg-[#F7FBFF] focus:border-[#0369A1] focus:outline-none"
            >
              <option value="popular">Sort: Most Popular</option>
              <option value="price-asc">Sort: Price Low to High</option>
              <option value="fastest">Sort: Fastest Turnaround</option>
            </select>
          </div>

          {/* Fast Category Switcher Strip — horizontal scroll on mobile, clean wrap on desktop */}
          <div
            className="flex overflow-x-auto lg:flex-wrap items-center gap-2 pb-1 lg:pb-0 ohis-no-scrollbar -mx-1 px-1"
            role="group"
            aria-label="Switch service category"
          >
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('All Categories');
                setSearchQuery('');
              }}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                selectedCategory === 'All Categories' && !isSearching
                  ? 'bg-[#0B1F3A] text-white'
                  : 'bg-[#F2F9FF] border border-sky-300/80 text-[#1E3A5F] hover:border-[#0B1F3A]'
              }`}
            >
              All Categories ({activeCategories.length})
            </button>
            {categoryCardsData.map(({ category, count }) => {
              const active = !isSearching && selectedCategory === category.name;
              return (
                <button
                  key={category.id}
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    handleOpenCategory(category.name);
                  }}
                  className={`px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors tabular-nums ${
                    active
                      ? 'bg-[#0369A1] text-white'
                      : 'bg-[#F2F9FF] border border-sky-300/80 text-[#1E3A5F] hover:border-[#0369A1] hover:text-[#0369A1]'
                  }`}
                >
                  {category.name}{' '}
                  <span className={active ? 'opacity-85' : 'text-[#5A7FA3]'}>({count})</span>
                </button>
              );
            })}
          </div>

          {/* Concise 3-Step Reassurance + Direct Contact & Policy Strip */}
          <div className="pt-4 border-t border-sky-300/75 flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs text-[#1E3A5F]">
            <p className="leading-relaxed">
              <strong className="text-[#0B1F3A]">How it works:</strong> 1. Choose a service or tell us what you need{' '}
              <span className="text-[#0369A1] font-semibold">→</span> 2. We confirm your price before work begins{' '}
              <span className="text-[#0369A1] font-semibold">→</span> 3. Track progress &amp; download your files.
            </p>
            <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1.5 shrink-0">
              <a
                href={buildWhatsAppSupportUrl(
                  'Hello OHIS Cyber Space, I am browsing your services and need a quick recommendation.'
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-[#15803D] hover:underline whitespace-nowrap"
              >
                <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                <span>0911 338 0413</span>
              </a>
              <span className="text-sky-400/70" aria-hidden="true">·</span>
              <a
                href="mailto:ohisexceptionals@gmail.com"
                className="inline-flex items-center gap-1 font-semibold text-[#0B1F3A] hover:text-[#0369A1] whitespace-nowrap"
              >
                <Mail className="w-3.5 h-3.5 text-[#0369A1]" aria-hidden="true" />
                <span>ohisexceptionals@gmail.com</span>
              </a>
              <span className="text-sky-400/70" aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => navigate('privacy')}
                className="font-medium hover:text-[#0369A1] underline underline-offset-4 whitespace-nowrap"
              >
                File privacy
              </button>
              <span className="text-sky-400/70" aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => navigate('terms')}
                className="font-medium hover:text-[#0369A1] underline underline-offset-4 whitespace-nowrap"
              >
                Revisions, refunds &amp; cancellations
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Main Storefront Viewport */}
      <section className="max-w-7xl mx-auto px-5 sm:px-8 py-12 lg:py-16 space-y-12">
        {/* ================================================================
            VIEW A: INSTANT GLOBAL SEARCH RESULTS
           ================================================================ */}
        {isSearching && (
          <div className="space-y-8">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200">
              <p className="text-sm text-slate-600 tabular-nums">
                Showing <strong className="text-[#0B192C]">{filteredServices.length}</strong>{' '}
                matching {filteredServices.length === 1 ? 'service' : 'services'} for &ldquo;
                <span className="font-semibold text-[#0B192C]">{searchQuery.trim()}</span>&rdquo;
              </p>
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="text-xs font-semibold text-[#00668A] hover:underline"
              >
                Clear search
              </button>
            </div>

            {filteredServices.length === 0 ? (
              <div className="bg-[#F2F9FF] border border-sky-300/80 rounded-2xl p-12 text-center flex flex-col items-center gap-3">
                <h2 className="font-display text-2xl font-bold text-[#0B1F3A]">
                  No matching services found
                </h2>
                <p className="text-sm text-[#33506E] max-w-md">
                  Don&apos;t see what you need? Submit a custom request and our specialists will
                  prepare a clear Naira quote directly in your portal.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-3 mt-2">
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="px-4 py-2.5 rounded-[10px] border border-sky-300 bg-[#E5F4FE] text-sm font-semibold text-[#0B1F3A] hover:border-[#0369A1]"
                  >
                    Browse All Categories
                  </button>
                  <a
                    href={buildCustomServiceWhatsAppUrl(undefined, searchQuery)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-[10px] bg-[#16A34A] text-white text-sm font-semibold hover:bg-[#15803D] transition-colors"
                  >
                    <MessageCircle className="w-4 h-4" aria-hidden="true" />
                    <span>Request Custom Service on WhatsApp</span>
                  </a>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 items-stretch">
                {filteredServices.map((srv, idx) => renderServiceCard(srv, idx))}
              </div>
            )}
          </div>
        )}

        {/* ================================================================
            VIEW B: STAGE 1 — BOLD CATEGORY BOXES GRID
           ================================================================ */}
        {!isSearching && !isCategoryDrilldown && (
          <div className="space-y-12">
            <div className="space-y-6">
              <div className="flex flex-wrap items-end justify-between gap-4 pb-4 border-b border-sky-300/75">
                <div>
                  <p className="font-mono text-xs font-semibold uppercase tracking-[0.16em] text-[#0369A1]">
                    Step 01 · Choose a Department
                  </p>
                  <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0B1F3A] mt-1">
                    Service Categories
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAllServicesInRoot((prev) => !prev)}
                  className="text-xs sm:text-sm font-semibold text-[#0369A1] hover:text-[#0B1F3A] transition-colors"
                >
                  {showAllServicesInRoot
                    ? 'Hide full service list'
                    : `View all ${activeServices.length} services at once →`}
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 items-stretch">
                {categoryCardsData.map(
                  ({ category, indexLabel, services: catServices, count, minPrice }, idx) => (
                    <Reveal key={category.id} delayMs={Math.min(idx * 45, 220)} className="flex">
                      <button
                        type="button"
                        onClick={() => handleOpenCategory(category.name)}
                        className="group w-full text-left bg-[#F2F9FF] border border-sky-300/85 rounded-2xl overflow-hidden flex flex-col justify-between transition-all duration-300 hover:border-[#0B1F3A] hover:-translate-y-0.5 hover:shadow-[0_22px_44px_-26px_rgba(11,31,58,0.34)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0369A1]"
                      >
                        <div>
                          {/* Bold Framed Header Band (Image or Architectural Ink Block) */}
                          <div className="relative h-40 w-full bg-[#0B1F3A] overflow-hidden">
                            {category.image ? (
                              <>
                                <SafeImage
                                  src={category.image}
                                  alt={category.imageAlt || category.name}
                                  fallbackLabel={category.displayTitle || category.name}
                                  className="w-full h-full object-cover opacity-85 transition-transform duration-500 group-hover:scale-[1.04]"
                                />
                                <div
                                  className="absolute inset-0 bg-gradient-to-t from-[#0B1F3A]/90 via-[#0B1F3A]/35 to-[#0B1F3A]/15"
                                  aria-hidden="true"
                                />
                              </>
                            ) : (
                              <div
                                className="absolute inset-0 opacity-25"
                                style={{
                                  backgroundImage:
                                    'radial-gradient(circle at 1px 1px, #38BDF8 1px, transparent 0)',
                                  backgroundSize: '20px 20px',
                                }}
                                aria-hidden="true"
                              />
                            )}
                            <div className="absolute inset-x-5 top-4 flex items-center justify-between">
                              <span className="font-mono text-xs font-bold tracking-widest text-[#38BDF8]">
                                {indexLabel}
                              </span>
                              <span className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-white/10 border border-sky-300/25 text-white backdrop-blur-xs">
                                <ServiceIcon iconKey={category.iconKey} className="w-4 h-4" />
                              </span>
                            </div>
                            <div className="absolute inset-x-5 bottom-4">
                              <h3 className="font-display text-2xl sm:text-[26px] font-bold text-white leading-tight tracking-tight">
                                {category.displayTitle || category.name}
                              </h3>
                            </div>
                          </div>

                          {/* Category Description & Top Services Preview */}
                          <div className="p-6 space-y-4">
                            <p className="text-sm text-[#33506E] leading-relaxed line-clamp-2">
                              {category.description}
                            </p>

                            <div className="space-y-1.5">
                              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#5A7FA3]">
                                Includes
                              </p>
                              {catServices.length > 0 ? (
                                <p className="text-xs font-medium text-[#0B1F3A] leading-relaxed">
                                  {catServices
                                    .slice(0, 3)
                                    .map((s) => s.name)
                                    .join(' · ')}
                                  {catServices.length > 3
                                    ? ` · +${catServices.length - 3} more`
                                    : ''}
                                </p>
                              ) : (
                                <p className="text-xs text-[#4B6B8A]">
                                  Custom requests accepted in this department
                                </p>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Hairline Metric & Explore Footer */}
                        <div className="px-6 py-4 border-t border-sky-200/80 bg-[#E5F4FE] flex items-center justify-between gap-3">
                          <div className="text-xs text-[#33506E] tabular-nums">
                            <strong className="text-[#0B1F3A] font-mono">
                              {count} {count === 1 ? 'service' : 'services'}
                            </strong>
                            {minPrice !== null && (
                              <span> · From {formatNaira(minPrice)}</span>
                            )}
                          </div>
                          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0369A1] group-hover:text-[#0B1F3A] transition-colors whitespace-nowrap">
                            <span>Explore</span>
                            <ArrowRight
                              className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1"
                              aria-hidden="true"
                            />
                          </span>
                        </div>
                      </button>
                    </Reveal>
                  )
                )}
              </div>
            </div>

            {/* Optional Full Catalogue Grid Below Category Boxes */}
            {showAllServicesInRoot && (
              <div className="space-y-6 pt-4 border-t border-sky-300/75">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-2xl font-bold text-[#0B1F3A]">
                      All Available Services
                    </h2>
                    <p className="text-xs text-[#4B6B8A] mt-0.5 tabular-nums">
                      Showing all {filteredServices.length} active services across every category
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 items-stretch">
                  {filteredServices.map((srv, idx) => renderServiceCard(srv, idx))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ================================================================
            VIEW C: STAGE 2 — FOCUSED CATEGORY DRILL-DOWN SHOWCASE
           ================================================================ */}
        {isCategoryDrilldown && (
          <div className="space-y-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => handleOpenCategory('All Categories')}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-sky-300 bg-[#F2F9FF] text-xs font-semibold text-[#0B1F3A] hover:border-[#0369A1] hover:text-[#0369A1] transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                <span>All Categories</span>
              </button>
              <span className="text-xs text-[#33506E] tabular-nums">
                Showing <strong className="text-[#0B1F3A]">{filteredServices.length}</strong>{' '}
                {filteredServices.length === 1 ? 'service' : 'services'} in {selectedCategory}
              </span>
            </div>

            {/* Bold Deep-Blue Category Showcase Banner */}
            {activeCategoryMeta && (
              <div className="rounded-2xl bg-[#0B1F3A] border border-sky-400/20 text-white p-6 sm:p-8 lg:p-10 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center overflow-hidden shadow-[0_22px_48px_-24px_rgba(8,23,43,0.45)]">
                <div
                  className={`${
                    activeCategoryMeta.category.image ? 'lg:col-span-8' : 'lg:col-span-12'
                  } space-y-4`}
                >
                  <div className="flex items-center gap-3 text-xs font-mono uppercase tracking-[0.18em] text-[#38BDF8]">
                    <span>{activeCategoryMeta.indexLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span>Service Category</span>
                  </div>
                  <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight leading-tight">
                    {activeCategoryMeta.category.displayTitle || activeCategoryMeta.category.name}
                  </h2>
                  <p className="text-sm sm:text-base text-sky-100/85 max-w-2xl leading-relaxed">
                    {activeCategoryMeta.category.description}
                  </p>
                  <div className="pt-2 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-sky-200/85 font-mono tabular-nums">
                    <span>
                      {activeCategoryMeta.count}{' '}
                      {activeCategoryMeta.count === 1 ? 'Service' : 'Services'} Available
                    </span>
                    {activeCategoryMeta.minPrice !== null && (
                      <>
                        <span className="text-sky-400/45" aria-hidden="true">
                          ·
                        </span>
                        <span>Starting from {formatNaira(activeCategoryMeta.minPrice)}</span>
                      </>
                    )}
                    <span className="text-sky-400/45" aria-hidden="true">
                      ·
                    </span>
                    <span>Direct Portal Delivery &amp; Support</span>
                  </div>
                </div>

                {activeCategoryMeta.category.image && (
                  <div className="lg:col-span-4">
                    <div className="aspect-[16/10] w-full rounded-xl overflow-hidden border border-sky-300/20 bg-[#08172B]">
                      <SafeImage
                        src={activeCategoryMeta.category.image}
                        alt={
                          activeCategoryMeta.category.imageAlt || activeCategoryMeta.category.name
                        }
                        fallbackLabel={activeCategoryMeta.category.displayTitle || activeCategoryMeta.category.name}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Category Services Grid */}
            {filteredServices.length === 0 ? (
              <div className="bg-[#F2F9FF] border border-sky-300/80 rounded-2xl p-12 text-center flex flex-col items-center gap-3">
                <h3 className="font-display text-2xl font-bold text-[#0B1F3A]">
                  Services for {selectedCategory} are being added
                </h3>
                <p className="text-sm text-[#33506E] max-w-md">
                  Need something in this category right away? Submit a custom request and our
                  specialists will review and quote it promptly.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-3 mt-2">
                  <button
                    type="button"
                    onClick={() => handleOpenCategory('All Categories')}
                    className="px-4 py-2.5 rounded-[10px] border border-sky-300 bg-[#E5F4FE] text-sm font-semibold text-[#0B1F3A]"
                  >
                    Back to Categories
                  </button>
                  <a
                    href={buildCustomServiceWhatsAppUrl(undefined, selectedCategory)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-[10px] bg-[#16A34A] text-white text-sm font-semibold hover:bg-[#15803D] transition-colors"
                  >
                    <MessageCircle className="w-4 h-4" aria-hidden="true" />
                    <span>Request Custom Service on WhatsApp</span>
                  </a>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 items-stretch">
                {filteredServices.map((srv, idx) => renderServiceCard(srv, idx))}
              </div>
            )}
          </div>
        )}
      </section>
    </PublicLayout>
  );
}
