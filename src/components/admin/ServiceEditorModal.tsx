import React, { useRef, useState } from 'react';
import { ImagePlus, Layers, Plus, Star, Trash2, X } from 'lucide-react';
import type {
  QuoteMode,
  ServiceAddon,
  ServiceCategoryItem,
  ServiceIconKey,
  ServiceItem,
  ServicePricingTier,
} from '../../data/types';
import { resolveDisplayServiceContent } from '../../data/serviceContentPresets';
import { ServiceIcon } from '../ServiceIcon';

const ICON_OPTIONS: { key: ServiceIconKey; label: string }[] = [
  { key: 'description', label: 'Documents' },
  { key: 'how_to_reg', label: 'Registration' },
  { key: 'school', label: 'Academic' },
  { key: 'palette', label: 'Design' },
  { key: 'globe', label: 'Web' },
  { key: 'code', label: 'Code' },
  { key: 'analytics', label: 'Data' },
  { key: 'laptop', label: 'Computer' },
  { key: 'mail', label: 'Digital' },
];

export interface ServiceFormPayload {
  name: string;
  shortSubtitle: string;
  category: string;
  quoteMode: QuoteMode;
  turnaround: string;
  turnaroundHours: number;
  basePrice: number;
  expressFee: number;
  expressLabel: string;
  perPagePrice: number;
  complexSurcharge: number;
  approvalRequired: boolean;
  allowDeposit: boolean;
  depositPercent: number;
  includedRevisions: number;
  revisionPolicy: string;
  description: string;
  included: { title: string; detail: string }[];
  requiredDocs: string[];
  addons: ServiceAddon[];
  pricingTiers: ServicePricingTier[];
  iconKey: ServiceIconKey;
  imageUrl?: string;
  featured: boolean;
}

interface ServiceEditorModalProps {
  initialService: ServiceItem | null;
  categories: ServiceCategoryItem[];
  defaultCategory?: string;
  onClose: () => void;
  onSave: (payload: ServiceFormPayload) => Promise<boolean>;
  onOpenNewCategory: () => void;
  onUploadImage?: (file: File) => Promise<{ ok: boolean; imageUrl?: string; error?: string }>;
}

export function ServiceEditorModal({
  initialService,
  categories,
  defaultCategory,
  onClose,
  onSave,
  onOpenNewCategory,
  onUploadImage,
}: ServiceEditorModalProps) {
  const isEditing = Boolean(initialService);
  const initialCategoryName =
    initialService?.category ??
    (defaultCategory && defaultCategory !== 'All Categories' ? defaultCategory : undefined) ??
    categories[0]?.name ??
    'Typing & Documents';
  const initialCatDefaults = !isEditing
    ? categories.find((c) => c.name === initialCategoryName)?.pricingDefaults
    : undefined;

  const [name, setName] = useState(initialService?.name ?? '');
  const [shortSubtitle, setShortSubtitle] = useState(initialService?.shortSubtitle ?? '');
  const [category, setCategory] = useState(initialCategoryName);
  const [quoteMode, setQuoteMode] = useState<QuoteMode>(
    initialService?.quoteMode ?? initialCatDefaults?.quoteMode ?? 'Automatic'
  );
  const [basePrice, setBasePrice] = useState(
    String(initialService?.basePrice ?? initialCatDefaults?.basePrice ?? 5000)
  );
  const [expressFee, setExpressFee] = useState(
    String(initialService?.expressFee ?? initialCatDefaults?.expressFee ?? 2000)
  );
  const [expressLabel, setExpressLabel] = useState(
    initialService?.expressLabel ?? 'Express Priority Delivery'
  );
  const [turnaround, setTurnaround] = useState(
    initialService?.turnaround ?? initialCatDefaults?.turnaround ?? '24h Turnaround'
  );
  const [turnaroundHours, setTurnaroundHours] = useState(
    String(initialService?.turnaroundHours ?? 24)
  );
  const [perPagePrice, setPerPagePrice] = useState(
    String(
      initialService?.perPagePrice ??
        initialCatDefaults?.perPagePrice ??
        (initialService?.quoteMode === 'Per-Page' ? 150 : 0)
    )
  );
  const [complexSurcharge, setComplexSurcharge] = useState(
    String(initialService?.complexSurcharge ?? initialCatDefaults?.complexSurcharge ?? 2000)
  );
  const [approvalRequired, setApprovalRequired] = useState(
    initialService
      ? Boolean(initialService.approvalRequired)
      : Boolean(initialCatDefaults?.approvalRequired)
  );
  const [allowDeposit, setAllowDeposit] = useState(
    initialService?.allowDeposit !== undefined
      ? Boolean(initialService.allowDeposit)
      : initialCatDefaults
      ? Boolean(initialCatDefaults.allowDeposit)
      : (initialService?.basePrice ?? 5000) >= 10000
  );
  const [depositPercent, setDepositPercent] = useState(
    String(initialService?.depositPercent ?? initialCatDefaults?.depositPercent ?? 50)
  );
  const [includedRevisions, setIncludedRevisions] = useState(
    String(initialService?.includedRevisions ?? initialCatDefaults?.includedRevisions ?? 2)
  );
  const [revisionPolicy, setRevisionPolicy] = useState(
    initialService?.revisionPolicy ??
      'Includes up to 2 rounds of reasonable adjustments aligned to your original brief.'
  );
  const [appliedDefaultsCategory, setAppliedDefaultsCategory] = useState<string | null>(
    initialCatDefaults ? initialCategoryName : null
  );

  const handleCategoryChange = (nextCategoryName: string) => {
    setCategory(nextCategoryName);
    if (!isEditing) {
      const cat = categories.find((c) => c.name === nextCategoryName);
      if (cat?.pricingDefaults) {
        const d = cat.pricingDefaults;
        setQuoteMode(d.quoteMode);
        setBasePrice(String(d.basePrice));
        setExpressFee(String(d.expressFee));
        setPerPagePrice(String(d.perPagePrice));
        setComplexSurcharge(String(d.complexSurcharge));
        setTurnaround(d.turnaround);
        setApprovalRequired(d.approvalRequired);
        setAllowDeposit(d.allowDeposit);
        setDepositPercent(String(d.depositPercent));
        setIncludedRevisions(String(d.includedRevisions));
        setAppliedDefaultsCategory(nextCategoryName);
      } else {
        setAppliedDefaultsCategory(null);
      }
    }
  };
  const resolvedInitial = initialService ? resolveDisplayServiceContent(initialService) : null;
  const [description, setDescription] = useState(resolvedInitial?.description ?? '');
  const [iconKey, setIconKey] = useState<ServiceIconKey>(
    initialService?.iconKey ?? 'description'
  );
  const [imageUrl, setImageUrl] = useState(initialService?.imageUrl ?? '');
  const [uploadingImage, setUploadingImage] = useState(false);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const [featured, setFeatured] = useState(Boolean(initialService?.featured));

  const [included, setIncluded] = useState<{ title: string; detail: string }[]>(
    resolvedInitial?.included?.length
      ? resolvedInitial.included
      : [
          {
            title: 'Verified Quality Check',
            detail: 'Double-checked by our specialist team before final delivery.',
          },
          {
            title: 'Private Portal Delivery',
            detail: 'Completed files uploaded safely to your Customer Portal.',
          },
        ]
  );

  const [requiredDocsText, setRequiredDocsText] = useState(
    resolvedInitial?.requiredDocs?.length
      ? resolvedInitial.requiredDocs.join('\n')
      : 'Brief description of your requirements and any supporting files'
  );

  const [addons, setAddons] = useState<ServiceAddon[]>(
    initialService?.addons ? [...initialService.addons] : []
  );

  const [pricingTiers, setPricingTiers] = useState<ServicePricingTier[]>(
    initialService?.pricingTiers
      ? initialService.pricingTiers.map((t) => ({
          ...t,
          features: [...(t.features ?? [])],
        }))
      : []
  );

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const addTierRow = () => {
    if (pricingTiers.length >= 8) return;
    const baseNum = Math.max(500, Number(basePrice.replace(/[^0-9]/g, '')) || 5000);
    const defaultLabels = ['Basic', 'Standard', 'Pro', 'Enterprise'];
    const suggestedName =
      defaultLabels[pricingTiers.length] ?? `Package ${pricingTiers.length + 1}`;
    const multiplier = pricingTiers.length === 0 ? 1 : 1 + pricingTiers.length * 0.5;
    const suggestedPrice = Math.max(100, Math.round((baseNum * multiplier) / 500) * 500);
    setPricingTiers((prev) => [
      ...prev,
      {
        id: `tier-new-${Date.now()}-${prev.length}`,
        name: suggestedName,
        price: suggestedPrice,
        turnaround: turnaround.trim() || '24h Turnaround',
        summary: '',
        features: [],
        isPopular: prev.length === 1,
      },
    ]);
  };

  const loadStarterTiers = () => {
    const baseNum = Math.max(500, Number(basePrice.replace(/[^0-9]/g, '')) || 5000);
    const roundTo500 = (n: number) => Math.max(100, Math.round(n / 500) * 500);
    const now = Date.now();
    setPricingTiers([
      {
        id: `tier-basic-${now}`,
        name: 'Basic',
        price: roundTo500(baseNum),
        turnaround: turnaround.trim() || '24–48h Turnaround',
        summary: 'Essential scope for straightforward requests.',
        features: ['Core service delivery', 'Portal file delivery'],
        isPopular: false,
      },
      {
        id: `tier-standard-${now}`,
        name: 'Standard',
        price: roundTo500(baseNum * 1.6),
        turnaround: turnaround.trim() || '24h Turnaround',
        summary: 'Most popular balance of polish and turnaround.',
        features: ['Full formatting & QA review', '2 rounds of revisions', 'Editable + PDF files'],
        isPopular: true,
      },
      {
        id: `tier-pro-${now}`,
        name: 'Pro',
        price: roundTo500(baseNum * 2.5),
        turnaround: 'Priority Turnaround',
        summary: 'Comprehensive priority delivery for high-stakes briefs.',
        features: [
          'Priority specialist handling',
          'Extended revisions included',
          'Full editable source & ready-to-submit pack',
        ],
        isPopular: false,
      },
    ]);
  };

  const updateTier = (idx: number, patch: Partial<ServicePricingTier>) => {
    setPricingTiers((prev) =>
      prev.map((tier, i) => (i === idx ? { ...tier, ...patch } : tier))
    );
  };

  const togglePopularTier = (idx: number) => {
    setPricingTiers((prev) =>
      prev.map((tier, i) => ({
        ...tier,
        isPopular: i === idx ? !tier.isPopular : false,
      }))
    );
  };

  const removeTier = (idx: number) => {
    setPricingTiers((prev) => prev.filter((_, i) => i !== idx));
  };

  const lowestTierPrice = pricingTiers.reduce<number | null>(
    (min, t) => (t.price >= 100 && (min === null || t.price < min) ? t.price : min),
    null
  );

  const addAddonRow = () => {
    setAddons((prev) => [
      ...prev,
      { id: `addon-new-${Date.now()}-${prev.length}`, label: '', price: 1500 },
    ]);
  };

  const updateAddon = (idx: number, field: 'label' | 'price', value: string) => {
    setAddons((prev) =>
      prev.map((item, i) => {
        if (i !== idx) return item;
        if (field === 'price') {
          const parsed = Math.max(0, Number(value.replace(/[^0-9]/g, '')) || 0);
          return { ...item, price: parsed };
        }
        return { ...item, label: value };
      })
    );
  };

  const removeAddon = (idx: number) => {
    setAddons((prev) => prev.filter((_, i) => i !== idx));
  };

  const addIncludedRow = () => {
    setIncluded((prev) => [...prev, { title: '', detail: '' }]);
  };

  const updateIncluded = (idx: number, field: 'title' | 'detail', value: string) => {
    setIncluded((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, [field]: value } : item))
    );
  };

  const removeIncluded = (idx: number) => {
    setIncluded((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    const parsedBase = Number(basePrice.replace(/[^0-9]/g, ''));
    const parsedExpress = Number(expressFee.replace(/[^0-9]/g, '')) || 0;
    const parsedHours = Math.max(1, Number(turnaroundHours.replace(/[^0-9]/g, '')) || 24);
    const parsedPerPage = Math.max(0, Number(perPagePrice.replace(/[^0-9]/g, '')) || 0);
    const parsedComplex = Math.max(0, Number(complexSurcharge.replace(/[^0-9]/g, '')) || 0);
    const parsedDepositPct = Math.min(
      90,
      Math.max(10, Number(depositPercent.replace(/[^0-9]/g, '')) || 50)
    );
    const parsedRevisions = Math.min(
      10,
      Math.max(0, Number(includedRevisions.replace(/[^0-9]/g, '')) || 0)
    );

    if (trimmedName.length < 2) {
      setError('Please enter a service name (at least 2 characters).');
      return;
    }
    if (!Number.isFinite(parsedBase) || parsedBase < 100) {
      setError('Base price must be at least ₦100.');
      return;
    }
    const trimmedImage = imageUrl.trim();
    const isAllowedImg =
      !trimmedImage ||
      trimmedImage.startsWith('https://') ||
      trimmedImage.startsWith('/api/catalogue/media/') ||
      trimmedImage.startsWith('data:image/');
    if (!isAllowedImg) {
      setError('Service image must be uploaded from your device or a valid https:// link.');
      return;
    }

    setError(null);
    setSaving(true);
    try {
      const cleanedAddons = addons
        .map((a) => ({ ...a, label: a.label.trim() }))
        .filter((a) => a.label.length > 0);
      const cleanedTiers = pricingTiers
        .slice(0, 8)
        .map((t, idx) => ({
          id: t.id || `tier-${idx + 1}`,
          name: t.name.trim(),
          price: Math.max(0, Math.round(Number(t.price) || 0)),
          turnaround: t.turnaround?.trim() || undefined,
          summary: t.summary?.trim() || undefined,
          features: (t.features ?? []).map((f) => f.trim()).filter(Boolean).slice(0, 8),
          isPopular: Boolean(t.isPopular),
        }))
        .filter((t) => t.name.length > 0 && t.price >= 100);
      const cleanedIncluded = included
        .map((item) => ({ title: item.title.trim(), detail: item.detail.trim() }))
        .filter((item) => item.title.length > 0);
      const cleanedDocs = requiredDocsText
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean);

      const ok = await onSave({
        name: trimmedName,
        shortSubtitle: shortSubtitle.trim() || 'Online digital service',
        category: category.trim() || categories[0]?.name || 'Other Digital Services',
        quoteMode,
        turnaround: turnaround.trim() || '24h Turnaround',
        turnaroundHours: parsedHours,
        basePrice: parsedBase,
        expressFee: parsedExpress,
        expressLabel: expressLabel.trim() || 'Express Priority Delivery',
        perPagePrice: parsedPerPage,
        complexSurcharge: parsedComplex,
        approvalRequired,
        allowDeposit,
        depositPercent: parsedDepositPct,
        includedRevisions: parsedRevisions,
        revisionPolicy:
          revisionPolicy.trim() ||
          `Includes up to ${parsedRevisions} round${parsedRevisions === 1 ? '' : 's'} of reasonable adjustments aligned to your original brief.`,
        description:
          description.trim() ||
          `Fast, professionally handled ${trimmedName.toLowerCase()} delivered directly in your OHIS Cyber Space portal.`,
        included: cleanedIncluded,
        requiredDocs:
          cleanedDocs.length > 0
            ? cleanedDocs
            : ['Brief description and any supporting reference files'],
        addons: cleanedAddons,
        pricingTiers: cleanedTiers,
        iconKey,
        imageUrl: trimmedImage,
        featured,
      });
      if (ok) onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B192C]/50 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-label={isEditing ? 'Edit Service' : 'Create New Service'}
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-2xl max-h-[90vh] bg-white rounded-2xl border border-slate-200 shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4 bg-[#F8FBFE]">
          <div>
            <h3 className="font-display text-lg font-bold text-[#0B192C]">
              {isEditing ? `Edit Service` : 'Create New Service'}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Changes publish immediately to the Service Catalogue and OHIS AI pricing guidance.
            </p>
          </div>
          <button
            type="button"
            aria-label="Close service editor"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-[#0B192C] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {error && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs font-medium text-red-700">
              {error}
            </div>
          )}

          {/* Section 1: Core Details */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="sm:col-span-2 flex flex-col gap-1.5">
              <span className="text-xs font-semibold text-[#0B192C]">Service Name *</span>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Scholarship Essay Editing & Review"
                className="px-3.5 py-2.5 rounded-[10px] border border-slate-300 text-sm text-[#0B192C] focus:border-[#00668A] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]/30"
              />
            </label>

            <label className="sm:col-span-2 flex flex-col gap-1.5">
              <span className="text-xs font-semibold text-[#0B192C]">Short Subtitle</span>
              <input
                type="text"
                value={shortSubtitle}
                onChange={(e) => setShortSubtitle(e.target.value)}
                placeholder="e.g. Structure, clarity & academic tone refinement"
                className="px-3.5 py-2.5 rounded-[10px] border border-slate-300 text-sm text-[#0B192C] focus:border-[#00668A] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]/30"
              />
            </label>

            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#0B192C]">Category *</span>
                <button
                  type="button"
                  onClick={onOpenNewCategory}
                  className="text-[11px] font-semibold text-[#00668A] hover:underline"
                >
                  + New Category
                </button>
              </div>
              <select
                value={category}
                onChange={(e) => handleCategoryChange(e.target.value)}
                className="px-3.5 py-2.5 rounded-[10px] border border-slate-300 bg-white text-sm text-[#0B192C] focus:border-[#00668A] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]/30"
              >
                {categories.map((cat) => (
                  <option key={cat.id || cat.name} value={cat.name}>
                    {cat.name}
                  </option>
                ))}
                {!categories.some((c) => c.name === category) && category && (
                  <option value={category}>{category}</option>
                )}
              </select>
              {!isEditing && appliedDefaultsCategory && (
                <span className="text-[11px] font-medium text-[#0369A1]">
                  Pre-filled from &ldquo;{appliedDefaultsCategory}&rdquo; pricing defaults.
                </span>
              )}
            </div>

            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-semibold text-[#0B192C]">Quotation Mode *</span>
              <select
                value={quoteMode}
                onChange={(e) => setQuoteMode(e.target.value as QuoteMode)}
                className="px-3.5 py-2.5 rounded-[10px] border border-slate-300 bg-white text-sm text-[#0B192C] focus:border-[#00668A] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]/30"
              >
                <option value="Automatic">Automatic (Instant Quotation)</option>
                <option value="Per-Page">Per-Page (Reviewed Estimate)</option>
                <option value="Owner Quote">Owner Quote (Custom Scope Review)</option>
              </select>
            </label>
          </div>

          {/* Service Photo / Logo Upload */}
          <div className="rounded-xl border border-slate-200 bg-[#F8FBFE] p-4 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-[#0B192C]">
                  Service Picture or Logo (e.g. JAMB Logo, Military Banner)
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Displayed prominently on the service card, details page, and request page so customers recognize the service immediately.
                </p>
              </div>
              {imageUrl && (
                <button
                  type="button"
                  onClick={() => setImageUrl('')}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-red-600 hover:underline shrink-0"
                >
                  <Trash2 className="w-3 h-3" aria-hidden="true" />
                  <span>Remove</span>
                </button>
              )}
            </div>

            {imageUrl && (
              <div className="relative w-full aspect-[16/9] max-h-44 rounded-lg overflow-hidden border border-slate-200 bg-white">
                <img
                  src={imageUrl}
                  alt={name || 'Service image preview'}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2.5">
              {onUploadImage && (
                <>
                  <input
                    ref={imageInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      setError(null);
                      setUploadingImage(true);
                      try {
                        const res = await onUploadImage(file);
                        if (res.ok && res.imageUrl) {
                          setImageUrl(res.imageUrl);
                        } else if (res.error) {
                          setError(res.error);
                        }
                      } finally {
                        setUploadingImage(false);
                        if (imageInputRef.current) imageInputRef.current.value = '';
                      }
                    }}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={uploadingImage}
                    onClick={() => imageInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0B192C] text-white text-xs font-semibold hover:bg-[#00668A] disabled:opacity-55 transition-colors"
                  >
                    <ImagePlus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>
                      {uploadingImage
                        ? 'Uploading...'
                        : imageUrl
                        ? 'Replace Picture / Logo'
                        : 'Upload Picture / Logo'}
                    </span>
                  </button>
                </>
              )}
              <input
                type="text"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="Or paste an https:// image link"
                aria-label="Service image URL"
                className="flex-1 min-w-[200px] px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs text-[#0B192C] focus:border-[#00668A] focus:outline-none"
              />
            </div>
          </div>

          {/* Section 2: Pricing & Turnaround */}
          <div className="pt-4 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-semibold text-[#0B192C]">Base Price (₦) *</span>
              <input
                type="number"
                min={100}
                step={100}
                required
                value={basePrice}
                onChange={(e) => setBasePrice(e.target.value)}
                className="px-3.5 py-2.5 rounded-[10px] border border-slate-300 font-mono text-sm tabular-nums text-[#0B192C] focus:border-[#00668A] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]/30"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-semibold text-[#0B192C]">Express Fee (₦)</span>
              <input
                type="number"
                min={0}
                step={100}
                value={expressFee}
                onChange={(e) => setExpressFee(e.target.value)}
                className="px-3.5 py-2.5 rounded-[10px] border border-slate-300 font-mono text-sm tabular-nums text-[#0B192C] focus:border-[#00668A] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]/30"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-semibold text-[#0B192C]">Express Option Label</span>
              <input
                type="text"
                value={expressLabel}
                onChange={(e) => setExpressLabel(e.target.value)}
                placeholder="e.g. Express 6-Hour Delivery"
                className="px-3.5 py-2.5 rounded-[10px] border border-slate-300 text-sm text-[#0B192C] focus:border-[#00668A] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]/30"
              />
            </label>

            <div className="grid grid-cols-2 gap-2.5">
              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-semibold text-[#0B192C]">Turnaround Label</span>
                <input
                  type="text"
                  value={turnaround}
                  onChange={(e) => setTurnaround(e.target.value)}
                  placeholder="24h Turnaround"
                  className="px-3 py-2.5 rounded-[10px] border border-slate-300 text-sm text-[#0B192C] focus:border-[#00668A] focus:outline-none"
                />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-semibold text-[#0B192C]">Est. Hours</span>
                <input
                  type="number"
                  min={1}
                  max={720}
                  value={turnaroundHours}
                  onChange={(e) => setTurnaroundHours(e.target.value)}
                  className="px-3 py-2.5 rounded-[10px] border border-slate-300 font-mono text-sm tabular-nums text-[#0B192C] focus:border-[#00668A] focus:outline-none"
                />
              </label>
            </div>
          </div>

          {/* Section 2A: Optional Multi-Tier Packages (Basic / Standard / Pro) */}
          <div className="pt-4 border-t border-slate-200 space-y-3.5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wider text-[#0B192C] flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-[#00668A]" aria-hidden="true" />
                  <span>Pricing Packages / Tiers (Optional)</span>
                </h4>
                <p className="text-xs text-slate-500 mt-0.5">
                  Offer Basic / Standard / Pro tiers, or leave empty to charge a single base price.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {pricingTiers.length === 0 && (
                  <button
                    type="button"
                    onClick={loadStarterTiers}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-sky-200 bg-[#F0F9FF] text-xs font-semibold text-[#00668A] hover:border-[#00668A]"
                  >
                    <span>Load Basic / Standard / Pro</span>
                  </button>
                )}
                {pricingTiers.length < 8 && (
                  <button
                    type="button"
                    onClick={addTierRow}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-[#0B192C] hover:border-[#00668A] hover:text-[#00668A]"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Add Package</span>
                  </button>
                )}
              </div>
            </div>

            {pricingTiers.length === 0 ? (
              <p className="text-xs text-slate-500 italic">
                Single-rate pricing active ({`₦${(Number(basePrice) || 0).toLocaleString('en-NG')}`}). Add packages if customers should pick between tiers.
              </p>
            ) : (
              <div className="space-y-3">
                {lowestTierPrice !== null &&
                  lowestTierPrice !== Number(basePrice.replace(/[^0-9]/g, '')) && (
                    <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 rounded-xl bg-[#F0F9FF] border border-sky-200 text-xs text-[#0B192C]">
                      <span>
                        Lowest package is{' '}
                        <strong className="font-mono tabular-nums">
                          ₦{lowestTierPrice.toLocaleString('en-NG')}
                        </strong>{' '}
                        (base starting price is currently ₦
                        {(Number(basePrice.replace(/[^0-9]/g, '')) || 0).toLocaleString('en-NG')}).
                      </span>
                      <button
                        type="button"
                        onClick={() => setBasePrice(String(lowestTierPrice))}
                        className="font-semibold text-[#00668A] hover:underline shrink-0"
                      >
                        Sync Base Price
                      </button>
                    </div>
                  )}

                {pricingTiers.map((tier, idx) => (
                  <div
                    key={tier.id}
                    className={`rounded-xl border p-3.5 space-y-3 ${
                      tier.isPopular
                        ? 'border-[#00668A] bg-[#F0F9FF]/60'
                        : 'border-slate-200 bg-[#F8FBFE]'
                    }`}
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
                      <label className="sm:col-span-4 flex flex-col gap-1">
                        <span className="text-[11px] font-semibold text-slate-600">
                          Package Name *
                        </span>
                        <input
                          type="text"
                          value={tier.name}
                          onChange={(e) => updateTier(idx, { name: e.target.value })}
                          placeholder="e.g. Standard"
                          className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-[#0B192C] focus:border-[#00668A] focus:outline-none"
                        />
                      </label>
                      <label className="sm:col-span-3 flex flex-col gap-1">
                        <span className="text-[11px] font-semibold text-slate-600">Price (₦) *</span>
                        <input
                          type="number"
                          min={100}
                          step={100}
                          value={tier.price}
                          onChange={(e) =>
                            updateTier(idx, {
                              price: Math.max(0, Number(e.target.value.replace(/[^0-9]/g, '')) || 0),
                            })
                          }
                          className="px-3 py-2 rounded-lg border border-slate-300 bg-white font-mono text-xs tabular-nums text-[#0B192C] focus:border-[#00668A] focus:outline-none"
                        />
                      </label>
                      <label className="sm:col-span-3 flex flex-col gap-1">
                        <span className="text-[11px] font-semibold text-slate-600">Turnaround</span>
                        <input
                          type="text"
                          value={tier.turnaround ?? ''}
                          onChange={(e) => updateTier(idx, { turnaround: e.target.value })}
                          placeholder="24h"
                          className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs text-[#0B192C] focus:border-[#00668A] focus:outline-none"
                        />
                      </label>
                      <div className="sm:col-span-2 flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => togglePopularTier(idx)}
                          title={
                            tier.isPopular ? 'Remove Recommended highlight' : 'Mark as Recommended'
                          }
                          className={`inline-flex items-center gap-1 px-2 py-2 rounded-lg border text-[11px] font-semibold transition-colors ${
                            tier.isPopular
                              ? 'bg-[#00668A] border-[#00668A] text-white'
                              : 'bg-white border-slate-200 text-slate-500 hover:border-[#00668A] hover:text-[#00668A]'
                          }`}
                        >
                          <Star className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Remove ${tier.name || 'package'}`}
                          onClick={() => removeTier(idx)}
                          className="p-2 rounded-lg border border-slate-200 bg-white text-slate-400 hover:text-red-600 hover:border-red-200 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <label className="flex flex-col gap-1">
                        <span className="text-[11px] font-semibold text-slate-600">
                          Short Summary
                        </span>
                        <input
                          type="text"
                          value={tier.summary ?? ''}
                          onChange={(e) => updateTier(idx, { summary: e.target.value })}
                          placeholder="Who this package is best for"
                          className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs text-[#0B192C] focus:border-[#00668A] focus:outline-none"
                        />
                      </label>
                      <label className="flex flex-col gap-1">
                        <span className="text-[11px] font-semibold text-slate-600">
                          Included Features (comma-separated)
                        </span>
                        <input
                          type="text"
                          value={(tier.features ?? []).join(', ')}
                          onChange={(e) =>
                            updateTier(idx, {
                              features: e.target.value
                                .split(',')
                                .map((s) => s.trim())
                                .filter(Boolean),
                            })
                          }
                          placeholder="e.g. ATS layout, Cover letter, Editable DOCX"
                          className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs text-[#0B192C] focus:border-[#00668A] focus:outline-none"
                        />
                      </label>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Section 2B: Quotation Rules, Deposits & Revision Policy */}
          <div className="pt-4 border-t border-slate-200 space-y-4">
            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-[#0B192C]">
                Quotation Rules, Deposits &amp; Revisions
              </h4>
              <p className="text-xs text-slate-500 mt-0.5">
                Controls how OHIS calculates quotes, whether deposits are allowed, and customer revision limits.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-semibold text-[#0B192C]">Per-Page Rate (₦)</span>
                <input
                  type="number"
                  min={0}
                  step={50}
                  value={perPagePrice}
                  onChange={(e) => setPerPagePrice(e.target.value)}
                  className="px-3 py-2 rounded-[10px] border border-slate-300 font-mono text-sm tabular-nums text-[#0B192C] focus:border-[#00668A] focus:outline-none"
                />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-semibold text-[#0B192C]">Complex Surcharge (₦)</span>
                <input
                  type="number"
                  min={0}
                  step={500}
                  value={complexSurcharge}
                  onChange={(e) => setComplexSurcharge(e.target.value)}
                  className="px-3 py-2 rounded-[10px] border border-slate-300 font-mono text-sm tabular-nums text-[#0B192C] focus:border-[#00668A] focus:outline-none"
                />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-semibold text-[#0B192C]">Included Revisions</span>
                <input
                  type="number"
                  min={0}
                  max={10}
                  value={includedRevisions}
                  onChange={(e) => setIncludedRevisions(e.target.value)}
                  className="px-3 py-2 rounded-[10px] border border-slate-300 font-mono text-sm tabular-nums text-[#0B192C] focus:border-[#00668A] focus:outline-none"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="flex items-start gap-2.5 p-3 rounded-xl bg-[#F8FBFE] border border-slate-200 cursor-pointer text-xs text-slate-700">
                <input
                  type="checkbox"
                  checked={approvalRequired}
                  onChange={(e) => setApprovalRequired(e.target.checked)}
                  className="accent-[#00668A] w-4 h-4 rounded mt-0.5 shrink-0"
                />
                <span>
                  <strong className="text-[#0B192C] block">Require Owner Approval</strong>
                  Hold estimated quote for owner verification before payment opens.
                </span>
              </label>

              <div className="p-3 rounded-xl bg-[#F8FBFE] border border-slate-200 space-y-2">
                <label className="flex items-start gap-2.5 cursor-pointer text-xs text-slate-700">
                  <input
                    type="checkbox"
                    checked={allowDeposit}
                    onChange={(e) => setAllowDeposit(e.target.checked)}
                    className="accent-[#00668A] w-4 h-4 rounded mt-0.5 shrink-0"
                  />
                  <span>
                    <strong className="text-[#0B192C] block">Allow Partial Deposit</strong>
                    Let customers start work with an upfront percentage deposit.
                  </span>
                </label>
                {allowDeposit && (
                  <label className="flex items-center gap-2 pl-6 text-xs text-slate-600">
                    <span>Deposit %:</span>
                    <input
                      type="number"
                      min={10}
                      max={90}
                      step={5}
                      value={depositPercent}
                      onChange={(e) => setDepositPercent(e.target.value)}
                      className="w-20 px-2.5 py-1 rounded-lg border border-slate-300 bg-white font-mono text-xs tabular-nums text-[#0B192C]"
                    />
                  </label>
                )}
              </div>
            </div>

            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-semibold text-[#0B192C]">Revision Policy Terms</span>
              <input
                type="text"
                value={revisionPolicy}
                onChange={(e) => setRevisionPolicy(e.target.value)}
                placeholder="e.g. Includes up to 2 rounds of adjustments aligned to your original brief."
                className="px-3.5 py-2 rounded-[10px] border border-slate-300 text-xs text-[#0B192C] focus:border-[#00668A] focus:outline-none"
              />
            </label>
          </div>

          {/* Section 3: Description & Icon */}
          <div className="pt-4 border-t border-slate-200 space-y-4">
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-semibold text-[#0B192C]">Full Service Description</span>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Explain what customers receive, turnaround expectations, and deliverables..."
                className="px-3.5 py-2.5 rounded-[10px] border border-slate-300 text-sm text-[#0B192C] focus:border-[#00668A] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]/30"
              />
            </label>

            <div className="space-y-2">
              <span className="text-xs font-semibold text-[#0B192C]">Service Icon</span>
              <div className="flex flex-wrap gap-2">
                {ICON_OPTIONS.map((opt) => {
                  const active = iconKey === opt.key;
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => setIconKey(opt.key)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
                        active
                          ? 'bg-[#0B192C] text-white border-[#0B192C]'
                          : 'bg-white text-slate-600 border-slate-200 hover:border-[#00668A]'
                      }`}
                    >
                      <ServiceIcon iconKey={opt.key} className="w-3.5 h-3.5" />
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <label className="inline-flex items-center gap-2.5 cursor-pointer text-xs font-medium text-slate-700">
              <input
                type="checkbox"
                checked={featured}
                onChange={(e) => setFeatured(e.target.checked)}
                className="accent-[#00668A] w-4 h-4 rounded"
              />
              <span>Highlight as a featured service in the catalogue</span>
            </label>
          </div>

          {/* Section 4: Optional Add-ons Builder */}
          <div className="pt-4 border-t border-slate-200 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wider text-[#0B192C]">
                  Optional Add-ons
                </h4>
                <p className="text-xs text-slate-500">
                  Customers can tick these extras during request submission.
                </p>
              </div>
              <button
                type="button"
                onClick={addAddonRow}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-[#00668A] hover:border-[#00668A]"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Add Option</span>
              </button>
            </div>

            {addons.length === 0 ? (
              <p className="text-xs text-slate-500 italic">
                No add-ons configured yet. Click &ldquo;Add Option&rdquo; to attach paid extras.
              </p>
            ) : (
              <div className="space-y-2">
                {addons.map((addon, idx) => (
                  <div key={addon.id} className="flex items-center gap-2">
                    <input
                      type="text"
                      value={addon.label}
                      onChange={(e) => updateAddon(idx, 'label', e.target.value)}
                      placeholder="e.g. Tailored Cover Letter"
                      className="flex-1 px-3 py-2 rounded-lg border border-slate-300 text-xs text-[#0B192C] focus:border-[#00668A] focus:outline-none"
                    />
                    <input
                      type="number"
                      min={0}
                      step={100}
                      value={addon.price}
                      onChange={(e) => updateAddon(idx, 'price', e.target.value)}
                      aria-label="Add-on price in Naira"
                      className="w-28 px-3 py-2 rounded-lg border border-slate-300 font-mono text-xs tabular-nums text-[#0B192C] focus:border-[#00668A] focus:outline-none"
                    />
                    <button
                      type="button"
                      aria-label="Remove add-on"
                      onClick={() => removeAddon(idx)}
                      className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Section 5: What's Included & Required Documents */}
          <div className="pt-4 border-t border-slate-200 space-y-4">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-[#0B192C]">
                  Included Highlights
                </h4>
                <button
                  type="button"
                  onClick={addIncludedRow}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-[#00668A] hover:border-[#00668A]"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Add Point</span>
                </button>
              </div>
              <div className="space-y-2">
                {included.map((item, idx) => (
                  <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                    <input
                      type="text"
                      value={item.title}
                      onChange={(e) => updateIncluded(idx, 'title', e.target.value)}
                      placeholder="Highlight title"
                      className="sm:col-span-4 px-3 py-2 rounded-lg border border-slate-300 text-xs text-[#0B192C] focus:border-[#00668A] focus:outline-none"
                    />
                    <input
                      type="text"
                      value={item.detail}
                      onChange={(e) => updateIncluded(idx, 'detail', e.target.value)}
                      placeholder="Short explanation"
                      className="sm:col-span-7 px-3 py-2 rounded-lg border border-slate-300 text-xs text-[#0B192C] focus:border-[#00668A] focus:outline-none"
                    />
                    <button
                      type="button"
                      aria-label="Remove highlight"
                      onClick={() => removeIncluded(idx)}
                      className="sm:col-span-1 p-2 rounded-lg text-slate-400 hover:text-red-600 justify-self-end"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-semibold text-[#0B192C]">
                Required Documents (one item per line)
              </span>
              <textarea
                rows={3}
                value={requiredDocsText}
                onChange={(e) => setRequiredDocsText(e.target.value)}
                className="px-3.5 py-2.5 rounded-[10px] border border-slate-300 text-xs leading-relaxed text-[#0B192C] focus:border-[#00668A] focus:outline-none"
              />
            </label>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-200 bg-[#F8FBFE] flex items-center justify-between gap-3">
          <p className="text-[11px] text-slate-500">
            Existing submitted orders keep their original quoted prices.
          </p>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-[10px] border border-slate-300 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-[10px] bg-[#00668A] text-white text-sm font-semibold hover:bg-[#00516E] disabled:opacity-55 transition-colors"
            >
              {saving ? 'Saving...' : isEditing ? 'Save Changes' : 'Publish Service'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
