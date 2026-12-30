import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  Edit3,
  Eye,
  EyeOff,
  FolderPlus,
  Layers,
  Lock,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Search,
  SlidersHorizontal,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type {
  BulkImportServiceRow,
  BulkImportSummary,
  QuoteMode,
  ServiceCategoryItem,
  ServiceItem,
} from '../../data/types';
import { formatNaira } from '../../data/seed';
import {
  getCategorySuggestionPresets,
  getSmartServiceContent,
  type ServiceSuggestionPreset,
} from '../../data/serviceContentPresets';
import { ServiceIcon } from '../ServiceIcon';

const TIERS_SQL_SNIPPET = `alter table public.services
  add column if not exists pricing_tiers jsonb not null default '[]'::jsonb;
create index if not exists idx_service_categories_sort_order
  on public.service_categories (sort_order asc, created_at asc);`;

interface CatalogueStudioProps {
  isOwner: boolean;
  categories: ServiceCategoryItem[];
  services: ServiceItem[];
  tiersSchemaPending: boolean;
  onDismissTiersSchemaNotice: () => void;
  onCreateCategory: (
    payload: Omit<ServiceCategoryItem, 'id' | 'sortOrder' | 'isActive'>
  ) => Promise<boolean>;
  onEditCategoryModal: (category: ServiceCategoryItem | null) => void;
  onDeleteCategory: (
    categoryId: string,
    options?: { reassignToCategory?: string; archiveOnly?: boolean }
  ) => Promise<{ ok: boolean; error?: string }>;
  onReorderCategories: (orderedIds: string[]) => Promise<boolean>;
  onAddServiceQuick: (service: Omit<ServiceItem, 'id' | 'slug' | 'popularity'>) => Promise<boolean>;
  onOpenServiceModal: (service: ServiceItem | null, defaultCategory?: string) => void;
  onUpdateServicePrice: (serviceId: string, newBasePrice: number) => Promise<void>;
  onToggleServiceActive: (serviceId: string, isActive: boolean) => Promise<void>;
  onDeleteService: (serviceId: string) => Promise<void>;
  onDuplicateService: (service: ServiceItem) => Promise<void>;
  onOpenBulkImport: (defaultCategory?: string) => void;
  onBulkImport?: (
    rows: BulkImportServiceRow[],
    duplicateStrategy: 'skip' | 'update'
  ) => Promise<BulkImportSummary>;
}

export function CatalogueStudio({
  isOwner,
  categories,
  services,
  tiersSchemaPending,
  onDismissTiersSchemaNotice,
  onCreateCategory,
  onEditCategoryModal,
  onDeleteCategory,
  onReorderCategories,
  onAddServiceQuick,
  onOpenServiceModal,
  onUpdateServicePrice,
  onToggleServiceActive,
  onDeleteService,
  onDuplicateService,
  onOpenBulkImport,
}: CatalogueStudioProps) {
  const [selectedCategoryName, setSelectedCategoryName] = useState<string>(
    () => categories[0]?.name ?? 'All Categories'
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'paused'>('all');
  const [categoriesRailOpen, setCategoriesRailOpen] = useState<boolean>(true);

  // Quick-Add Category state (left rail)
  const [quickCatName, setQuickCatName] = useState('');
  const [addingCat, setAddingCat] = useState(false);

  // Quick-Add Service state (pinned bar inside active category)
  const [quickSrvName, setQuickSrvName] = useState('');
  const [quickSrvPrice, setQuickSrvPrice] = useState('');
  const [quickSrvMode, setQuickSrvMode] = useState<QuoteMode>('Automatic');
  const [quickSrvTurnaround, setQuickSrvTurnaround] = useState('24h Turnaround');
  const [quickSrvCategoryOverride, setQuickSrvCategoryOverride] = useState(
    categories[0]?.name ?? 'Other Digital Services'
  );
  const [addingSrv, setAddingSrv] = useState(false);

  // Inline price edit state
  const [inlinePriceId, setInlinePriceId] = useState<string | null>(null);
  const [inlinePriceVal, setInlinePriceVal] = useState('');

  // Safe category delete dialog state
  const [deletingCategory, setDeletingCategory] = useState<ServiceCategoryItem | null>(null);
  const [reassignTarget, setReassignTarget] = useState('');
  const [deletingCatBusy, setDeletingCatBusy] = useState(false);
  const [copiedSql, setCopiedSql] = useState(false);

  const sortedCategories = useMemo(
    () => [...categories].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0)),
    [categories]
  );

  // Keep selected category valid if deleted/renamed
  const effectiveCategoryName = useMemo(() => {
    if (selectedCategoryName === 'All Categories') return 'All Categories';
    if (sortedCategories.some((c) => c.name === selectedCategoryName)) {
      return selectedCategoryName;
    }
    return sortedCategories[0]?.name ?? 'All Categories';
  }, [selectedCategoryName, sortedCategories]);

  const activeCategoryObj = useMemo(
    () => sortedCategories.find((c) => c.name === effectiveCategoryName) ?? null,
    [sortedCategories, effectiveCategoryName]
  );

  // Auto-sync Quick-Add Service defaults when switching categories or updating category pricing benchmarks
  useEffect(() => {
    const defaults = activeCategoryObj?.pricingDefaults;
    if (!defaults) return;
    setQuickSrvMode(defaults.quoteMode);
    if (defaults.turnaround) {
      setQuickSrvTurnaround(defaults.turnaround);
    }
    setQuickSrvPrice((prev) => (prev.trim() === '' && defaults.basePrice > 0 ? String(defaults.basePrice) : prev));
  }, [activeCategoryObj?.id, activeCategoryObj?.pricingDefaults]);

  const serviceCountsByCategory = useMemo(() => {
    const map = new Map<string, number>();
    for (const s of services) {
      map.set(s.category, (map.get(s.category) ?? 0) + 1);
    }
    return map;
  }, [services]);

  const filteredServices = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return services.filter((s) => {
      if (effectiveCategoryName !== 'All Categories' && s.category !== effectiveCategoryName) {
        return false;
      }
      if (statusFilter === 'active' && s.isActive === false) return false;
      if (statusFilter === 'paused' && s.isActive !== false) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q) ||
        s.shortSubtitle.toLowerCase().includes(q) ||
        (s.pricingTiers ?? []).some((t) => t.name.toLowerCase().includes(q))
      );
    });
  }, [services, effectiveCategoryName, statusFilter, searchQuery]);

  const suggestedPresets = useMemo(
    () => getCategorySuggestionPresets(effectiveCategoryName, services),
    [effectiveCategoryName, services]
  );

  const applySuggestionPreset = (preset: ServiceSuggestionPreset) => {
    setQuickSrvName(preset.name);
    setQuickSrvPrice(String(preset.price));
    setQuickSrvMode(preset.mode);
    setQuickSrvTurnaround(preset.turnaround);
  };

  const handleQuickAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isOwner) return;
    const trimmed = quickCatName.trim();
    if (trimmed.length < 2) return;
    setAddingCat(true);
    try {
      const ok = await onCreateCategory({
        name: trimmed,
        displayTitle: trimmed,
        description: `Digital services under ${trimmed}.`,
        image: '',
        imageAlt: `${trimmed} at OHIS Cyber Space`,
        iconKey: 'description',
      });
      if (ok) {
        setQuickCatName('');
        setSelectedCategoryName(trimmed);
      }
    } finally {
      setAddingCat(false);
    }
  };

  const handleQuickAddService = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isOwner) return;
    const trimmedName = quickSrvName.trim();
    const parsedPrice = Number(quickSrvPrice.replace(/[^0-9]/g, ''));
    const targetCategory =
      effectiveCategoryName !== 'All Categories'
        ? effectiveCategoryName
        : quickSrvCategoryOverride || sortedCategories[0]?.name || 'Other Digital Services';

    if (trimmedName.length < 2 || !Number.isFinite(parsedPrice) || parsedPrice < 100) return;

    const targetCategoryObj =
      sortedCategories.find((c) => c.name === targetCategory) ?? activeCategoryObj;
    const catDefaults = targetCategoryObj?.pricingDefaults;
    const smartContent = getSmartServiceContent(trimmedName, targetCategory);

    setAddingSrv(true);
    try {
      const includedRevs = catDefaults?.includedRevisions ?? 2;
      const ok = await onAddServiceQuick({
        name: trimmedName,
        shortSubtitle: smartContent.shortSubtitle,
        category: targetCategory,
        quoteMode: quickSrvMode,
        turnaround: quickSrvTurnaround.trim() || catDefaults?.turnaround || '24h Turnaround',
        turnaroundHours: (
          quickSrvTurnaround.trim() ||
          catDefaults?.turnaround ||
          '24h Turnaround'
        )
          .toLowerCase()
          .includes('same')
          ? 6
          : 24,
        basePrice: Math.round(parsedPrice),
        expressFee: catDefaults?.expressFee ?? 0,
        expressLabel: 'Express Priority Delivery',
        perPagePrice:
          catDefaults?.perPagePrice ?? (quickSrvMode === 'Per-Page' ? 150 : 0),
        complexSurcharge: catDefaults?.complexSurcharge ?? 2000,
        approvalRequired: catDefaults?.approvalRequired ?? quickSrvMode !== 'Automatic',
        allowDeposit: catDefaults?.allowDeposit ?? parsedPrice >= 10000,
        depositPercent: catDefaults?.depositPercent ?? 50,
        includedRevisions: includedRevs,
        revisionPolicy:
          includedRevs > 0
            ? `Includes up to ${includedRevs} ${includedRevs === 1 ? 'round' : 'rounds'} of reasonable adjustments aligned to your original brief.`
            : 'Revisions quoted separately once initial scope is delivered.',
        pricingTiers: [],
        description: smartContent.description,
        included: smartContent.included,
        requiredDocs: smartContent.requiredDocs,
        addons: [],
        iconKey: targetCategoryObj?.iconKey ?? 'description',
        featured: false,
      });
      if (ok) {
        setQuickSrvName('');
        setQuickSrvPrice(catDefaults?.basePrice ? String(catDefaults.basePrice) : '');
      }
    } finally {
      setAddingSrv(false);
    }
  };

  const handleMoveCategory = async (index: number, direction: -1 | 1) => {
    if (!isOwner) return;
    const swapIndex = index + direction;
    if (swapIndex < 0 || swapIndex >= sortedCategories.length) return;
    const nextOrder = [...sortedCategories];
    const [moved] = nextOrder.splice(index, 1);
    nextOrder.splice(swapIndex, 0, moved);
    await onReorderCategories(nextOrder.map((c) => c.id));
  };

  const openDeleteCategoryDialog = (cat: ServiceCategoryItem) => {
    setDeletingCategory(cat);
    const otherCat = sortedCategories.find((c) => c.id !== cat.id);
    setReassignTarget(otherCat?.name ?? '');
  };

  const handleConfirmDeleteCategory = async (archiveOnly: boolean) => {
    if (!deletingCategory) return;
    setDeletingCatBusy(true);
    try {
      const attachedCount = serviceCountsByCategory.get(deletingCategory.name) ?? 0;
      const res = await onDeleteCategory(deletingCategory.id, {
        archiveOnly,
        reassignToCategory: !archiveOnly && attachedCount > 0 ? reassignTarget : undefined,
      });
      if (res.ok) {
        if (!archiveOnly && effectiveCategoryName === deletingCategory.name) {
          setSelectedCategoryName(reassignTarget || 'All Categories');
        }
        setDeletingCategory(null);
      }
    } finally {
      setDeletingCatBusy(false);
    }
  };

  const handleCopySql = () => {
    void navigator.clipboard?.writeText(TIERS_SQL_SNIPPET);
    setCopiedSql(true);
    window.setTimeout(() => setCopiedSql(false), 2500);
  };

  return (
    <div className="space-y-4">
      {/* Staff Read-Only Banner */}
      {!isOwner && (
        <div className="rounded-xl bg-[#F8FAFC] border border-slate-200 px-4 py-3 flex items-center gap-3 text-xs text-slate-600">
          <Lock className="w-4 h-4 text-[#00668A] shrink-0" aria-hidden="true" />
          <span>
            <strong className="text-[#0B192C]">Read-only catalogue view.</strong> Only the OHIS Cyber Space Owner can add, edit, reorder, import, or delete categories, services, and prices.
          </span>
        </div>
      )}

      {/* Optional SQL Migration 004 Helper Notice (shown only if pricing_tiers column isn't created in Supabase yet) */}
      {isOwner && tiersSchemaPending && (
        <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-amber-900">
          <div className="space-y-0.5">
            <p className="font-semibold">
              One-time database upgrade needed to save multi-tier pricing packages
            </p>
            <p className="text-amber-800">
              Your base prices saved safely. Run <code className="font-mono">004_catalogue_tiers_and_ordering.sql</code> in Supabase SQL Editor to enable persistent Basic/Standard/Pro tier packages.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopySql}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-900 text-white font-semibold hover:bg-amber-950 whitespace-nowrap"
            >
              <Copy className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{copiedSql ? 'SQL Copied' : 'Copy SQL'}</span>
            </button>
            <button
              type="button"
              aria-label="Dismiss notice"
              onClick={onDismissTiersSchemaNotice}
              className="p-1.5 rounded-lg text-amber-700 hover:bg-amber-100"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Master-Detail Category-First Studio */}
      <div
        className={`grid grid-cols-1 gap-5 items-start ${
          categoriesRailOpen ? 'xl:grid-cols-[260px_minmax(0,1fr)]' : ''
        }`}
      >
        {/* LEFT RAIL: COLLAPSIBLE CATEGORY DIRECTORY */}
        {categoriesRailOpen && (
          <aside className="bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col">
            <div className="px-4 py-3.5 border-b border-slate-200 bg-[#F8FAFC] flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h2 className="font-display text-base font-bold text-[#0B192C]">
                  Categories ({sortedCategories.length})
                </h2>
                <p className="text-[11px] text-slate-500">
                  Select a category to manage its services
                </p>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                {isOwner && (
                  <button
                    type="button"
                    title="Create category with cover image & icon"
                    onClick={() => onEditCategoryModal(null)}
                    className="p-1.5 rounded-lg border border-slate-200 bg-white text-[#00668A] hover:border-[#00668A]"
                  >
                    <FolderPlus className="w-4 h-4" />
                  </button>
                )}
                <button
                  type="button"
                  title="Collapse categories panel"
                  aria-label="Collapse categories panel"
                  onClick={() => setCategoriesRailOpen(false)}
                  className="hidden xl:inline-flex p-1.5 rounded-lg border border-slate-200 bg-white text-slate-500 hover:text-[#0B192C] hover:border-slate-300"
                >
                  <PanelLeftClose className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Quick-Add Category Inline Bar (Owner-only) */}
            {isOwner && (
              <form
                onSubmit={(e) => void handleQuickAddCategory(e)}
                className="p-3 border-b border-slate-200 flex items-center gap-1.5 bg-white"
              >
                <input
                  type="text"
                  value={quickCatName}
                  onChange={(e) => setQuickCatName(e.target.value)}
                  placeholder="Quick add category..."
                  className="flex-1 min-w-0 px-3 py-2 rounded-lg border border-slate-200 bg-[#F8FAFC] focus:bg-white text-xs text-[#0B192C] placeholder:text-slate-400 focus:border-[#00668A] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={addingCat || quickCatName.trim().length < 2}
                  aria-label="Add category"
                  className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-[#00668A] text-white hover:bg-[#00516E] disabled:opacity-45 shrink-0"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </form>
            )}

            {/* Mobile & Laptop Compact Category Selector (< xl) */}
            <div className="p-3 border-b border-slate-100 xl:hidden">
              <select
                aria-label="Select category"
                value={effectiveCategoryName}
                onChange={(e) => setSelectedCategoryName(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-[#0B192C]"
              >
                <option value="All Categories">All Categories ({services.length})</option>
                {sortedCategories.map((cat) => (
                  <option key={cat.id} value={cat.name}>
                    {cat.name} ({serviceCountsByCategory.get(cat.name) ?? 0})
                  </option>
                ))}
              </select>
            </div>

            {/* Wide Desktop Category List (xl+) */}
            <div className="hidden xl:flex flex-col divide-y divide-slate-100 max-h-[68vh] overflow-y-auto">
              <button
                type="button"
                onClick={() => setSelectedCategoryName('All Categories')}
                className={`px-4 py-3 text-left flex items-center justify-between gap-2 text-xs font-semibold transition-colors ${
                  effectiveCategoryName === 'All Categories'
                    ? 'bg-[#0B192C] text-white'
                    : 'text-slate-700 hover:bg-[#F8FAFC]'
                }`}
              >
                <span>All Categories</span>
                <span
                  className={`font-mono text-[11px] tabular-nums ${
                    effectiveCategoryName === 'All Categories' ? 'text-[#38BDF8]' : 'text-slate-400'
                  }`}
                >
                  {services.length}
                </span>
              </button>

              {sortedCategories.map((cat, idx) => {
                const count = serviceCountsByCategory.get(cat.name) ?? 0;
                const isSelected = effectiveCategoryName === cat.name;
                const isHidden = cat.isActive === false;
                return (
                  <div
                    key={cat.id}
                    className={`group px-3 py-2.5 flex items-center gap-2 transition-colors ${
                      isSelected ? 'bg-[#F0F9FF]' : 'hover:bg-[#F8FAFC]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedCategoryName(cat.name)}
                      className="flex-1 min-w-0 text-left flex items-center gap-2.5 py-0.5"
                    >
                      {cat.image ? (
                        <img
                          src={cat.image}
                          alt={cat.name}
                          referrerPolicy="no-referrer"
                          className="w-8 h-8 rounded-lg object-cover shrink-0 border border-slate-200 bg-white"
                        />
                      ) : (
                        <span
                          className={`inline-flex items-center justify-center w-8 h-8 rounded-lg shrink-0 ${
                            isSelected
                              ? 'bg-[#00668A] text-white'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          <ServiceIcon iconKey={cat.iconKey} className="w-3.5 h-3.5" />
                        </span>
                      )}
                      <div className="min-w-0 flex-1">
                        <p
                          className={`text-xs font-semibold truncate ${
                            isSelected ? 'text-[#0B192C]' : 'text-slate-700'
                          }`}
                        >
                          {cat.name}
                        </p>
                        <p className="text-[11px] text-slate-500 font-mono tabular-nums">
                          {count} {count === 1 ? 'service' : 'services'}
                          {isHidden ? ' · Hidden' : ''}
                        </p>
                      </div>
                    </button>

                    {isOwner && (
                      <div className="flex items-center gap-0.5 opacity-80 group-hover:opacity-100 shrink-0">
                        <button
                          type="button"
                          disabled={idx === 0}
                          aria-label={`Move ${cat.name} up`}
                          onClick={() => void handleMoveCategory(idx, -1)}
                          className="p-1 rounded text-slate-400 hover:text-[#0B192C] disabled:opacity-25"
                        >
                          <ArrowUp className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === sortedCategories.length - 1}
                          aria-label={`Move ${cat.name} down`}
                          onClick={() => void handleMoveCategory(idx, 1)}
                          className="p-1 rounded text-slate-400 hover:text-[#0B192C] disabled:opacity-25"
                        >
                          <ArrowDown className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Edit ${cat.name}`}
                          onClick={() => onEditCategoryModal(cat)}
                          className="p-1 rounded text-slate-400 hover:text-[#00668A]"
                        >
                          <Edit3 className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete ${cat.name}`}
                          onClick={() => openDeleteCategoryDialog(cat)}
                          className="p-1 rounded text-slate-400 hover:text-red-600"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </aside>
        )}

        {/* RIGHT WORKSPACE: ACTIVE CATEGORY HEADER, QUICK-ADD SERVICE & PRICING TABLE */}
        <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col min-w-0">
          {/* Compact Category Strip shown when Categories Rail is collapsed */}
          {!categoriesRailOpen && (
            <div className="px-4 sm:px-5 py-2.5 border-b border-slate-200 bg-white flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0 flex-1">
                <button
                  type="button"
                  onClick={() => setCategoriesRailOpen(true)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-[#F8FAFC] text-xs font-semibold text-[#0B192C] hover:border-[#00668A] hover:text-[#00668A] shrink-0"
                >
                  <PanelLeftOpen className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Show Categories ({sortedCategories.length})</span>
                </button>
                <select
                  aria-label="Switch category"
                  value={effectiveCategoryName}
                  onChange={(e) => setSelectedCategoryName(e.target.value)}
                  className="min-w-0 max-w-xs px-3 py-1.5 rounded-lg border border-slate-200 bg-[#F8FAFC] text-xs font-semibold text-[#0B192C] focus:border-[#00668A] focus:outline-none"
                >
                  <option value="All Categories">All Categories ({services.length})</option>
                  {sortedCategories.map((cat) => (
                    <option key={cat.id} value={cat.name}>
                      {cat.name} ({serviceCountsByCategory.get(cat.name) ?? 0})
                    </option>
                  ))}
                </select>
              </div>
              {isOwner && (
                <button
                  type="button"
                  onClick={() => onEditCategoryModal(null)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-[#00668A] hover:border-[#00668A] shrink-0"
                >
                  <FolderPlus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>New Category</span>
                </button>
              )}
            </div>
          )}

          {/* Category Workspace Header */}
          <div className="px-4 sm:px-5 py-4 border-b border-slate-200 bg-[#F8FAFC] flex flex-col gap-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                  <h2 className="font-display text-lg font-bold text-[#0B192C]">
                    {activeCategoryObj ? activeCategoryObj.name : 'All Categories'}
                  </h2>
                  <span className="text-xs font-mono tabular-nums text-slate-500 whitespace-nowrap">
                    · {filteredServices.length}{' '}
                    {filteredServices.length === 1 ? 'service' : 'services'}
                  </span>
                  {activeCategoryObj?.isActive === false && (
                    <span className="text-xs font-medium text-amber-700 whitespace-nowrap">
                      · Hidden
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  {activeCategoryObj
                    ? activeCategoryObj.description
                    : 'Browse or search every service across all categories. Price updates sync immediately to checkout and OHIS AI.'}
                </p>
                {activeCategoryObj?.pricingDefaults && (
                  <p className="text-[11px] font-medium text-[#00668A] mt-1 tabular-nums">
                    Category Rules: {activeCategoryObj.pricingDefaults.quoteMode} · Base{' '}
                    {formatNaira(activeCategoryObj.pricingDefaults.basePrice)}
                    {activeCategoryObj.pricingDefaults.expressFee > 0
                      ? ` · Express +${formatNaira(activeCategoryObj.pricingDefaults.expressFee)}`
                      : ''}
                    {activeCategoryObj.pricingDefaults.perPagePrice > 0
                      ? ` · +${formatNaira(activeCategoryObj.pricingDefaults.perPagePrice)}/pg`
                      : ''}
                    {activeCategoryObj.pricingDefaults.allowDeposit
                      ? ` · ${activeCategoryObj.pricingDefaults.depositPercent}% Deposit`
                      : ''}
                  </p>
                )}
              </div>

              {isOwner && (
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {activeCategoryObj && (
                    <>
                      <button
                        type="button"
                        onClick={() => onEditCategoryModal(activeCategoryObj)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-[10px] border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:border-[#00668A] hover:text-[#00668A] whitespace-nowrap"
                      >
                        <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Category &amp; Pricing Rules</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => openDeleteCategoryDialog(activeCategoryObj)}
                        aria-label={`Delete ${activeCategoryObj.name}`}
                        className="xl:hidden inline-flex items-center gap-1 px-2.5 py-2 rounded-[10px] border border-slate-300 bg-white text-xs font-semibold text-red-600 hover:border-red-300"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      onOpenBulkImport(
                        activeCategoryObj?.name ?? sortedCategories[0]?.name
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-[10px] border border-slate-300 bg-white text-xs font-semibold text-[#0B192C] hover:border-[#00668A] hover:text-[#00668A] whitespace-nowrap"
                  >
                    <Upload className="w-3.5 h-3.5 text-[#00668A]" aria-hidden="true" />
                    <span>Bulk Import</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onOpenServiceModal(
                        null,
                        activeCategoryObj?.name ?? sortedCategories[0]?.name
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[10px] bg-[#00668A] text-white text-xs font-semibold hover:bg-[#00516E] whitespace-nowrap"
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Full Service &amp; Tiers</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Pinned Quick-Add Service Bar (Owner-only) */}
          {isOwner && (
            <form
              onSubmit={(e) => void handleQuickAddService(e)}
              className="px-4 sm:px-5 py-3.5 border-b border-slate-200 bg-[#F0F9FF]/60 space-y-2.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold text-[#0B192C]">
                  Quick-add service{' '}
                  {activeCategoryObj ? `into ${activeCategoryObj.name}` : 'to catalogue'}
                </p>
                <span className="text-[11px] text-slate-500 hidden md:inline">
                  Press Enter to attach instantly · click Edit on any row to add photos, tiers &amp; add-ons
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-6 xl:grid-cols-12 gap-2.5">
                {effectiveCategoryName === 'All Categories' && (
                  <select
                    aria-label="Category for new service"
                    value={quickSrvCategoryOverride}
                    onChange={(e) => setQuickSrvCategoryOverride(e.target.value)}
                    className="sm:col-span-2 md:col-span-3 xl:col-span-3 px-3 py-2 rounded-[10px] border border-slate-300 bg-white text-xs text-[#0B192C] focus:border-[#00668A] focus:outline-none"
                  >
                    {sortedCategories.map((c) => (
                      <option key={c.id} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                )}
                <input
                  type="text"
                  required
                  value={quickSrvName}
                  onChange={(e) => setQuickSrvName(e.target.value)}
                  placeholder="Service name (e.g. NIN Slip Reprint)"
                  className={`${
                    effectiveCategoryName === 'All Categories'
                      ? 'sm:col-span-2 md:col-span-3 xl:col-span-3'
                      : 'sm:col-span-2 md:col-span-6 xl:col-span-4'
                  } px-3 py-2 rounded-[10px] border border-slate-300 bg-white text-xs text-[#0B192C] placeholder:text-slate-400 focus:border-[#00668A] focus:outline-none`}
                />
                <input
                  type="number"
                  required
                  min={100}
                  step={100}
                  value={quickSrvPrice}
                  onChange={(e) => setQuickSrvPrice(e.target.value)}
                  placeholder="Price (₦)"
                  className="md:col-span-2 xl:col-span-2 px-3 py-2 rounded-[10px] border border-slate-300 bg-white font-mono text-xs tabular-nums text-[#0B192C] placeholder:text-slate-400 focus:border-[#00668A] focus:outline-none"
                />
                <select
                  aria-label="Pricing mode"
                  value={quickSrvMode}
                  onChange={(e) => setQuickSrvMode(e.target.value as QuoteMode)}
                  className="md:col-span-2 xl:col-span-2 px-2.5 py-2 rounded-[10px] border border-slate-300 bg-white text-xs text-[#0B192C] focus:border-[#00668A] focus:outline-none"
                >
                  <option value="Automatic">Fixed / Auto</option>
                  <option value="Per-Page">Per-Page</option>
                  <option value="Owner Quote">Owner Quote</option>
                </select>
                <input
                  type="text"
                  value={quickSrvTurnaround}
                  onChange={(e) => setQuickSrvTurnaround(e.target.value)}
                  placeholder="Turnaround"
                  className={`${
                    effectiveCategoryName === 'All Categories'
                      ? 'md:col-span-1 xl:col-span-1'
                      : 'md:col-span-1 xl:col-span-2'
                  } px-3 py-2 rounded-[10px] border border-slate-300 bg-white text-xs text-[#0B192C] placeholder:text-slate-400 focus:border-[#00668A] focus:outline-none`}
                />
                <button
                  type="submit"
                  disabled={
                    addingSrv ||
                    quickSrvName.trim().length < 2 ||
                    Number(quickSrvPrice) < 100
                  }
                  className={`${
                    effectiveCategoryName === 'All Categories'
                      ? 'sm:col-span-2 md:col-span-1 xl:col-span-1'
                      : 'sm:col-span-2 md:col-span-1 xl:col-span-2'
                  } inline-flex items-center justify-center gap-1 px-3 py-2 rounded-[10px] bg-[#0B192C] text-white text-xs font-semibold hover:bg-[#00668A] disabled:opacity-45 whitespace-nowrap`}
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{addingSrv ? '...' : 'Add'}</span>
                </button>
              </div>
              {suggestedPresets.length > 0 && (
                <div className="pt-2 border-t border-sky-200/60 flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-semibold text-slate-500 mr-1">
                    Quick suggestions:
                  </span>
                  {suggestedPresets.map((preset) => (
                    <button
                      key={preset.name}
                      type="button"
                      onClick={() => applySuggestionPreset(preset)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-[11px] font-medium text-[#0B192C] hover:border-[#00668A] hover:text-[#00668A] transition-colors"
                    >
                      <Plus className="w-3 h-3 text-[#00668A]" aria-hidden="true" />
                      <span>{preset.name}</span>
                      <span className="font-mono text-[10px] text-slate-400 tabular-nums">
                        {formatNaira(preset.price)}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </form>
          )}

          {/* Filter Toolbar */}
          <div className="px-5 py-3 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <label className="relative flex items-center w-full sm:w-64">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search services or tiers..."
                className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-[#F8FAFC] border border-slate-200 text-xs text-[#0B192C] focus:bg-white focus:border-[#00668A] focus:outline-none"
              />
            </label>

            <div className="flex items-center gap-1 bg-slate-100 rounded-lg p-0.5">
              {(['all', 'active', 'paused'] as const).map((status) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => setStatusFilter(status)}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold capitalize transition-colors ${
                    statusFilter === status
                      ? 'bg-white text-[#0B192C] shadow-xs'
                      : 'text-slate-600 hover:text-[#0B192C]'
                  }`}
                >
                  {status}
                </button>
              ))}
            </div>
          </div>

          {/* Services Pricing Table */}
          <div className="overflow-x-auto">
            {filteredServices.length === 0 ? (
              <div className="p-12 text-center space-y-3">
                <p className="text-sm font-semibold text-[#0B192C]">
                  {searchQuery
                    ? 'No services match your search'
                    : activeCategoryObj
                    ? `No services attached to ${activeCategoryObj.name} yet`
                    : 'No services in this view yet'}
                </p>
                <p className="text-xs text-slate-500 max-w-md mx-auto">
                  {isOwner
                    ? 'Use the quick-add row above to attach a service in seconds, open the full editor for multi-tier packages, or import a price list.'
                    : 'Check another category on the left to view live services and pricing.'}
                </p>
                {isOwner && (
                  <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() =>
                        onOpenServiceModal(
                          null,
                          activeCategoryObj?.name ?? sortedCategories[0]?.name
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[10px] bg-[#00668A] text-white text-xs font-semibold hover:bg-[#00516E]"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Full Service</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onOpenBulkImport(activeCategoryObj?.name ?? sortedCategories[0]?.name)
                      }
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[10px] border border-slate-300 bg-white text-xs font-semibold text-[#0B192C] hover:border-[#00668A]"
                    >
                      <Upload className="w-3.5 h-3.5 text-[#00668A]" />
                      <span>Bulk Import</span>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <>
                {/* Mobile Card List (< md) */}
                <div className="md:hidden divide-y divide-slate-100">
                  {filteredServices.map((srv) => {
                    const isActive = srv.isActive !== false;
                    const tiers = srv.pricingTiers ?? [];
                    const tierMin =
                      tiers.length > 0 ? Math.min(...tiers.map((t) => t.price)) : null;
                    const tierMax =
                      tiers.length > 0 ? Math.max(...tiers.map((t) => t.price)) : null;
                    return (
                      <div
                        key={srv.id}
                        className={`p-4 space-y-3 ${!isActive ? 'opacity-60' : ''}`}
                      >
                        <div className="flex items-start gap-3">
                          {srv.imageUrl ? (
                            <img
                              src={srv.imageUrl}
                              alt={srv.name}
                              referrerPolicy="no-referrer"
                              className="w-11 h-11 rounded-lg object-cover shrink-0 border border-slate-200 bg-white"
                            />
                          ) : (
                            <span className="inline-flex items-center justify-center w-11 h-11 rounded-lg bg-slate-100 text-slate-500 shrink-0 border border-slate-200/80">
                              <ServiceIcon iconKey={srv.iconKey} className="w-4 h-4" />
                            </span>
                          )}
                          <div className="min-w-0 flex-1">
                            <p className="font-semibold text-[#0B192C] text-sm leading-snug">
                              {srv.name}
                            </p>
                            <p className="text-xs text-slate-500 mt-0.5">
                              {srv.shortSubtitle} · {srv.turnaround}
                            </p>
                            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 mt-1.5 text-xs">
                              <span className="font-mono font-bold text-[#00668A] tabular-nums">
                                {tiers.length > 0 && tierMin !== null && tierMax !== null
                                  ? tierMin === tierMax
                                    ? formatNaira(tierMin)
                                    : `${formatNaira(tierMin)} – ${formatNaira(tierMax)}`
                                  : srv.quoteMode === 'Owner Quote'
                                  ? `From ${formatNaira(srv.basePrice)}`
                                  : formatNaira(srv.basePrice)}
                              </span>
                              <span className="text-slate-300" aria-hidden="true">·</span>
                              <span
                                className={`font-semibold ${
                                  isActive ? 'text-[#15803D]' : 'text-[#B45309]'
                                }`}
                              >
                                {isActive ? 'Active' : 'Paused'}
                              </span>
                              <span className="text-slate-300" aria-hidden="true">·</span>
                              <span className="text-slate-500">{srv.quoteMode}</span>
                            </div>
                          </div>
                        </div>
                        {isOwner && (
                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => onOpenServiceModal(srv, srv.category)}
                              className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-[#0B192C] hover:border-[#00668A] hover:text-[#00668A]"
                            >
                              Edit Service
                            </button>
                            <button
                              type="button"
                              onClick={() => void onDuplicateService(srv)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-600"
                            >
                              <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Copy</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => void onToggleServiceActive(srv.id, !isActive)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-600"
                            >
                              {isActive ? (
                                <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                              ) : (
                                <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                              )}
                              <span>{isActive ? 'Pause' : 'Activate'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => void onDeleteService(srv.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-red-600"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Delete</span>
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Desktop & Tablet Table (md+) */}
                <table className="hidden md:table w-full min-w-[680px] text-left border-collapse">
                <thead className="bg-[#F8FAFC] border-b border-slate-200">
                  <tr>
                    <th className="px-5 py-2.5 text-xs font-semibold text-slate-500 whitespace-nowrap">
                      Service
                    </th>
                    <th className="px-4 py-2.5 text-xs font-semibold text-slate-500 whitespace-nowrap">
                      Pricing Rules
                    </th>
                    <th className="px-4 py-2.5 text-xs font-semibold text-slate-500 whitespace-nowrap text-right">
                      Price {isOwner ? '(Click to Edit)' : ''}
                    </th>
                    <th className="px-4 py-2.5 text-xs font-semibold text-slate-500 whitespace-nowrap">
                      Status
                    </th>
                    {isOwner && (
                      <th className="px-5 py-2.5 text-xs font-semibold text-slate-500 whitespace-nowrap text-right">
                        Actions
                      </th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filteredServices.map((srv) => {
                    const isActive = srv.isActive !== false;
                    const isInlineEditing = inlinePriceId === srv.id;
                    const tiers = srv.pricingTiers ?? [];
                    const tierMin =
                      tiers.length > 0 ? Math.min(...tiers.map((t) => t.price)) : null;
                    const tierMax =
                      tiers.length > 0 ? Math.max(...tiers.map((t) => t.price)) : null;

                    const ruleParts = [
                      srv.quoteMode,
                      srv.perPagePrice && srv.perPagePrice > 0
                        ? `+${formatNaira(srv.perPagePrice)}/pg`
                        : null,
                      srv.expressFee > 0 ? `Express +${formatNaira(srv.expressFee)}` : null,
                      srv.addons.length > 0
                        ? `${srv.addons.length} ${srv.addons.length === 1 ? 'add-on' : 'add-ons'}`
                        : null,
                    ].filter(Boolean);

                    return (
                      <tr
                        key={srv.id}
                        className={`hover:bg-[#F8FAFC] transition-colors ${
                          !isActive ? 'opacity-60' : ''
                        }`}
                      >
                        <td className="px-5 py-3">
                          <div className="flex items-center gap-3 min-w-0">
                            {srv.imageUrl ? (
                              <img
                                src={srv.imageUrl}
                                alt={srv.name}
                                referrerPolicy="no-referrer"
                                className="w-11 h-11 rounded-lg object-cover shrink-0 border border-slate-200 bg-white"
                              />
                            ) : (
                              <span className="inline-flex items-center justify-center w-11 h-11 rounded-lg bg-slate-100 text-slate-500 shrink-0 border border-slate-200/80">
                                <ServiceIcon iconKey={srv.iconKey} className="w-4 h-4" />
                              </span>
                            )}
                            <div className="min-w-0">
                              <p className="font-semibold text-[#0B192C] text-[13.5px] leading-snug">
                                {srv.name}
                              </p>
                              <p className="text-xs text-slate-500 mt-0.5">
                                {effectiveCategoryName === 'All Categories'
                                  ? `${srv.category} · `
                                  : ''}
                                {srv.shortSubtitle} · {srv.turnaround}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600">
                          <p className="font-medium text-[#0B192C]">
                            {tiers.length > 0 ? (
                              <span className="inline-flex items-center gap-1 text-[#00668A]">
                                <Layers className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>
                                  {tiers.length} packages ({tiers.map((t) => t.name).join(' / ')})
                                </span>
                              </span>
                            ) : (
                              srv.quoteMode
                            )}
                          </p>
                          <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                            {ruleParts.join(' · ')}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          {isOwner && isInlineEditing ? (
                            <form
                              className="inline-flex items-center gap-1 justify-end"
                              onSubmit={(e) => {
                                e.preventDefault();
                                const parsed = Number(inlinePriceVal.replace(/[^0-9]/g, ''));
                                if (parsed >= 100) {
                                  void onUpdateServicePrice(srv.id, parsed);
                                }
                                setInlinePriceId(null);
                              }}
                            >
                              <input
                                type="number"
                                min={100}
                                step={100}
                                autoFocus
                                value={inlinePriceVal}
                                onChange={(e) => setInlinePriceVal(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Escape') setInlinePriceId(null);
                                }}
                                className="w-24 px-2 py-1 rounded-md border border-[#00668A] font-mono text-xs tabular-nums text-right focus:outline-none"
                              />
                              <button
                                type="submit"
                                aria-label="Save price"
                                className="p-1 rounded-md bg-[#00668A] text-white"
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                aria-label="Cancel price edit"
                                onClick={() => setInlinePriceId(null)}
                                className="p-1 rounded-md border border-slate-200 text-slate-500"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </form>
                          ) : tiers.length > 0 && tierMin !== null && tierMax !== null ? (
                            <button
                              type="button"
                              disabled={!isOwner}
                              onClick={() => isOwner && onOpenServiceModal(srv, srv.category)}
                              className="font-mono text-xs font-bold text-[#00668A] tabular-nums hover:underline disabled:no-underline"
                            >
                              {tierMin === tierMax
                                ? formatNaira(tierMin)
                                : `${formatNaira(tierMin)} – ${formatNaira(tierMax)}`}
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={!isOwner}
                              onClick={() => {
                                if (!isOwner) return;
                                setInlinePriceId(srv.id);
                                setInlinePriceVal(String(srv.basePrice));
                              }}
                              className="font-mono text-sm font-bold text-[#00668A] tabular-nums hover:underline disabled:no-underline"
                            >
                              {srv.quoteMode === 'Owner Quote'
                                ? `From ${formatNaira(srv.basePrice)}`
                                : formatNaira(srv.basePrice)}
                            </button>
                          )}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span
                            className={`text-xs font-semibold ${
                              isActive ? 'text-[#15803D]' : 'text-[#B45309]'
                            }`}
                          >
                            {isActive ? 'Active' : 'Paused'}
                          </span>
                        </td>
                        {isOwner && (
                          <td className="px-5 py-3 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => onOpenServiceModal(srv, srv.category)}
                                className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-[#0B192C] hover:border-[#00668A] hover:text-[#00668A]"
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                title="Duplicate service"
                                aria-label={`Duplicate ${srv.name}`}
                                onClick={() => void onDuplicateService(srv)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-[#00668A] hover:bg-slate-100"
                              >
                                <Copy className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                title={isActive ? 'Pause service' : 'Activate service'}
                                aria-label={isActive ? `Pause ${srv.name}` : `Activate ${srv.name}`}
                                onClick={() => void onToggleServiceActive(srv.id, !isActive)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-[#0B192C] hover:bg-slate-100"
                              >
                                {isActive ? (
                                  <EyeOff className="w-3.5 h-3.5" />
                                ) : (
                                  <Eye className="w-3.5 h-3.5" />
                                )}
                              </button>
                              <button
                                type="button"
                                title="Delete or archive service"
                                aria-label={`Delete ${srv.name}`}
                                onClick={() => void onDeleteService(srv.id)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              </>
            )}
          </div>
        </section>
      </div>

      {/* Safe Delete Category Modal */}
      {deletingCategory && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B192C]/55 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Delete Category"
        >
          <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 bg-[#F8FAFC] flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-[#0B192C]">
                Remove &ldquo;{deletingCategory.name}&rdquo;
              </h3>
              <button
                type="button"
                aria-label="Close delete dialog"
                onClick={() => setDeletingCategory(null)}
                className="p-1 rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-4 text-xs text-slate-600">
              {(serviceCountsByCategory.get(deletingCategory.name) ?? 0) > 0 ? (
                <>
                  <p className="leading-relaxed">
                    This category currently contains{' '}
                    <strong className="text-[#0B192C] font-mono tabular-nums">
                      {serviceCountsByCategory.get(deletingCategory.name)}
                    </strong>{' '}
                    attached service(s). Choose another category to move them into before deleting, or hide this category instead.
                  </p>
                  {sortedCategories.filter((c) => c.id !== deletingCategory.id).length > 0 && (
                    <label className="flex flex-col gap-1.5">
                      <span className="font-semibold text-[#0B192C]">
                        Move services to category:
                      </span>
                      <select
                        value={reassignTarget}
                        onChange={(e) => setReassignTarget(e.target.value)}
                        className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs text-[#0B192C]"
                      >
                        {sortedCategories
                          .filter((c) => c.id !== deletingCategory.id)
                          .map((c) => (
                            <option key={c.id} value={c.name}>
                              {c.name}
                            </option>
                          ))}
                      </select>
                    </label>
                  )}
                </>
              ) : (
                <p className="leading-relaxed">
                  This category has no services attached. You can permanently delete it or hide it from the public website.
                </p>
              )}
            </div>
            <div className="px-6 py-4 border-t border-slate-200 bg-[#F8FAFC] flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeletingCategory(null)}
                className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deletingCatBusy}
                onClick={() => void handleConfirmDeleteCategory(true)}
                className="px-3.5 py-2 rounded-lg border border-amber-300 bg-amber-50 text-xs font-semibold text-amber-800 hover:bg-amber-100"
              >
                Hide Instead
              </button>
              <button
                type="button"
                disabled={
                  deletingCatBusy ||
                  ((serviceCountsByCategory.get(deletingCategory.name) ?? 0) > 0 && !reassignTarget)
                }
                onClick={() => void handleConfirmDeleteCategory(false)}
                className="px-4 py-2 rounded-lg bg-red-600 text-white text-xs font-semibold hover:bg-red-700 disabled:opacity-50"
              >
                {deletingCatBusy
                  ? 'Removing...'
                  : (serviceCountsByCategory.get(deletingCategory.name) ?? 0) > 0
                  ? 'Move & Delete'
                  : 'Delete Category'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
