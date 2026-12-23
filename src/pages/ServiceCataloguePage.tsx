import { useMemo, useState } from 'react';
import { ArrowRight, ArrowUpRight, Search } from 'lucide-react';
import { PublicLayout } from '../components/PublicLayout';
import { Reveal } from '../components/Reveal';
import { ServiceIcon } from '../components/ServiceIcon';
import { useApp } from '../context/AppContext';
import { formatNaira } from '../data/seed';

type SortKey = 'popular' | 'price-asc' | 'fastest';

export function ServiceCataloguePage() {
  const {
    categories,
    services,
    searchQuery,
    setSearchQuery,
    selectedCategory,
    setSelectedCategory,
    navigate,
  } = useApp();
  const [sortBy, setSortBy] = useState<SortKey>('popular');

  const categoryOptions = useMemo(() => {
    const names = categories
      .filter((c) => c.isActive !== false)
      .map((c) => c.name);
    for (const s of services) {
      if (s.isActive !== false && !names.includes(s.category)) {
        names.push(s.category);
      }
    }
    return ['All Categories', ...names];
  }, [categories, services]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = services.filter((srv) => {
      if (srv.isActive === false) return false;
      const catMatch =
        selectedCategory === 'All Categories' || srv.category === selectedCategory;
      const textMatch =
        !q ||
        srv.name.toLowerCase().includes(q) ||
        srv.shortSubtitle.toLowerCase().includes(q) ||
        srv.description.toLowerCase().includes(q) ||
        srv.category.toLowerCase().includes(q);
      return catMatch && textMatch;
    });

    if (sortBy === 'price-asc') {
      return [...list].sort((a, b) => a.basePrice - b.basePrice);
    }
    if (sortBy === 'fastest') {
      return [...list].sort((a, b) => a.turnaroundHours - b.turnaroundHours);
    }
    return [...list].sort((a, b) => b.popularity - a.popularity);
  }, [services, searchQuery, selectedCategory, sortBy]);

  return (
    <PublicLayout>
      {/* Editorial Header & Filters */}
      <section className="bg-gradient-to-b from-[#F0F9FF] to-white border-b border-slate-200/80 py-12 lg:py-16">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 space-y-7">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#00668A]">
                OHIS Cyber Space Service Catalogue
              </p>
              <h1 className="mt-2 font-display text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-[#0B192C]">
                Clear, transparent digital services.
              </h1>
              <p className="text-sm sm:text-base text-slate-600 mt-2">
                Explore services across our eight categories or submit a custom request for tailored work.
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('request')}
              className="inline-flex items-center gap-1.5 self-start px-5 py-2.5 rounded-[10px] bg-white border border-slate-300 text-[#0F172A] text-sm font-semibold whitespace-nowrap hover:border-[#00668A] hover:text-[#00668A] transition-colors"
            >
              <span>Request Custom Quote</span>
              <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <label className="flex-1 relative flex items-center">
              <span className="sr-only">Search services</span>
              <Search
                className="w-4 h-4 text-slate-400 absolute left-4 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by service name, exam, document type, or skill..."
                className="w-full pl-11 pr-4 py-3 rounded-[10px] bg-white border border-slate-300/90 text-[#0F172A] placeholder:text-slate-400 text-sm focus:border-[#00668A] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]/30 transition-colors"
              />
            </label>
            <select
              aria-label="Sort services"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortKey)}
              className="px-4 py-3 rounded-[10px] bg-white border border-slate-300/90 text-[#0F172A] text-sm font-medium focus:border-[#00668A] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]/30"
            >
              <option value="popular">Most Popular</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="fastest">Fastest Turnaround</option>
            </select>
          </div>

          {/* Interactive Category Filter Bar — horizontal swipe strip on phones, wrapped grid on tablets+ */}
          <div
            className="flex overflow-x-auto sm:flex-wrap items-center gap-2 pb-1 sm:pb-0 ohis-no-scrollbar -mx-1 px-1"
            role="group"
            aria-label="Filter by category"
          >
            {categoryOptions.map((cat) => {
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3.5 py-2.5 sm:py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                    active
                      ? 'bg-[#0B192C] text-white'
                      : 'bg-white border border-slate-200 text-slate-600 hover:border-[#00668A] hover:text-[#00668A]'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Services Grid */}
      <section className="max-w-7xl mx-auto px-5 sm:px-8 py-14">
        <div className="flex items-center justify-between mb-8 text-xs sm:text-sm text-slate-500 pb-4 border-b border-slate-200">
          <span className="tabular-nums">
            Showing <strong className="text-[#0F172A]">{filtered.length}</strong>{' '}
            {filtered.length === 1 ? 'service' : 'services'}
          </span>
          {(searchQuery || selectedCategory !== 'All Categories') && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setSelectedCategory('All Categories');
              }}
              className="text-[#00668A] font-semibold hover:underline"
            >
              Clear filters
            </button>
          )}
        </div>

        {filtered.length === 0 ? (
          <div className="bg-[#F8FAFC] border border-slate-200 rounded-2xl p-12 text-center flex flex-col items-center gap-3">
            <h2 className="font-display text-2xl font-bold text-[#0F172A]">
              No matching services found
            </h2>
            <p className="text-sm text-slate-600 max-w-md">
              Try a broader search term or submit a custom request so our team can prepare a tailored quotation for you.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 mt-2">
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedCategory('All Categories');
                }}
                className="px-4 py-2.5 rounded-[10px] border border-slate-300 bg-white text-sm font-semibold text-[#0F172A] hover:border-[#00668A]"
              >
                Reset Search
              </button>
              <button
                type="button"
                onClick={() => navigate('request')}
                className="px-4 py-2.5 rounded-[10px] bg-[#00668A] text-white text-sm font-semibold hover:bg-[#00516E]"
              >
                Request Custom Service
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 items-stretch">
            {filtered.map((srv, idx) => (
              <Reveal key={srv.id} delayMs={Math.min(idx * 45, 220)} className="flex">
                <article className="group w-full bg-white border border-slate-200/90 rounded-2xl p-6 flex flex-col justify-between gap-6 transition-all duration-300 hover:border-[#38BDF8] hover:shadow-[0_16px_36px_-24px_rgba(0,102,138,0.22)]">
                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-3">
                      <span className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-[#F0F9FF] border border-sky-200/70 text-[#00668A] shrink-0 transition-colors group-hover:bg-[#00668A] group-hover:text-white">
                        <ServiceIcon iconKey={srv.iconKey} className="w-4 h-4" />
                      </span>
                      <p className="text-xs font-medium text-slate-500 text-right">
                        {srv.category} · {srv.turnaround}
                      </p>
                    </div>
                    <div>
                      <h2 className="font-display text-2xl font-bold text-[#0F172A] leading-snug">
                        {srv.name}
                      </h2>
                      <p className="mt-2 text-sm leading-relaxed text-slate-600">
                        {srv.description}
                      </p>
                    </div>
                  </div>

                  <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-[11px] uppercase tracking-wider text-slate-400">
                        Starting from
                      </p>
                      <p className="font-display text-2xl font-bold text-[#0F172A] tabular-nums">
                        {formatNaira(srv.basePrice)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => navigate('service-details', { serviceId: srv.id })}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-[10px] bg-[#00668A] text-white text-xs font-semibold whitespace-nowrap shrink-0 hover:bg-[#00516E] transition-colors"
                    >
                      <span>View Details</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </article>
              </Reveal>
            ))}
          </div>
        )}
      </section>
    </PublicLayout>
  );
}
