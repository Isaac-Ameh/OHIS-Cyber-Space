import React, { useEffect, useRef, useState } from 'react';
import { ImagePlus, SlidersHorizontal, Trash2, X } from 'lucide-react';
import type {
  CategoryPricingDefaults,
  QuoteMode,
  ServiceCategoryItem,
  ServiceIconKey,
} from '../../data/types';
import { ServiceIcon } from '../ServiceIcon';

const ICON_OPTIONS: { key: ServiceIconKey; label: string }[] = [
  { key: 'school', label: 'Academic' },
  { key: 'how_to_reg', label: 'Applications' },
  { key: 'description', label: 'Documents' },
  { key: 'palette', label: 'Design' },
  { key: 'globe', label: 'Web' },
  { key: 'analytics', label: 'Data' },
  { key: 'laptop', label: 'Computer' },
  { key: 'code', label: 'Code' },
  { key: 'mail', label: 'Digital' },
];

export interface CategoryUpdatePayload extends Partial<Omit<ServiceCategoryItem, 'id'>> {
  applyDefaultsToExistingServices?: boolean;
  applyBasePriceToExisting?: boolean;
}

interface CategoryEditorModalProps {
  initialCategory: ServiceCategoryItem | null;
  onClose: () => void;
  onCreate: (payload: Omit<ServiceCategoryItem, 'id' | 'sortOrder' | 'isActive'>) => Promise<boolean>;
  onUpdate: (categoryId: string, updates: CategoryUpdatePayload) => Promise<boolean>;
  onUploadImage?: (file: File) => Promise<{ ok: boolean; imageUrl?: string; error?: string }>;
}

export function CategoryEditorModal({
  initialCategory,
  onClose,
  onCreate,
  onUpdate,
  onUploadImage,
}: CategoryEditorModalProps) {
  const isEditing = Boolean(initialCategory);
  const existingDefaults = initialCategory?.pricingDefaults;

  const [name, setName] = useState(initialCategory?.name ?? '');
  const [displayTitle, setDisplayTitle] = useState(initialCategory?.displayTitle ?? '');
  const [description, setDescription] = useState(initialCategory?.description ?? '');
  const [image, setImage] = useState(initialCategory?.image ?? '');
  const [uploadingImage, setUploadingImage] = useState(false);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const [iconKey, setIconKey] = useState<ServiceIconKey>(
    initialCategory?.iconKey ?? 'description'
  );
  const [isActive, setIsActive] = useState(initialCategory?.isActive !== false);

  // Category Pricing Defaults & Quotation Rules
  const [quoteMode, setQuoteMode] = useState<QuoteMode>(
    existingDefaults?.quoteMode ?? 'Automatic'
  );
  const [basePrice, setBasePrice] = useState(String(existingDefaults?.basePrice ?? 5000));
  const [expressFee, setExpressFee] = useState(String(existingDefaults?.expressFee ?? 2000));
  const [perPagePrice, setPerPagePrice] = useState(String(existingDefaults?.perPagePrice ?? 0));
  const [complexSurcharge, setComplexSurcharge] = useState(
    String(existingDefaults?.complexSurcharge ?? 2000)
  );
  const [turnaround, setTurnaround] = useState(existingDefaults?.turnaround ?? '24h Turnaround');
  const [approvalRequired, setApprovalRequired] = useState(
    Boolean(existingDefaults?.approvalRequired)
  );
  const [allowDeposit, setAllowDeposit] = useState(Boolean(existingDefaults?.allowDeposit));
  const [depositPercent, setDepositPercent] = useState(
    String(existingDefaults?.depositPercent ?? 50)
  );
  const [includedRevisions, setIncludedRevisions] = useState(
    String(existingDefaults?.includedRevisions ?? 2)
  );
  const [applyToExisting, setApplyToExisting] = useState(false);
  const [applyBasePriceToExisting, setApplyBasePriceToExisting] = useState(false);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, saving]);

  const handleUploadFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !onUploadImage) return;
    setError(null);
    setUploadingImage(true);
    try {
      const res = await onUploadImage(file);
      if (res.ok && res.imageUrl) {
        setImage(res.imageUrl);
      } else if (res.error) {
        setError(res.error);
      }
    } finally {
      setUploadingImage(false);
      if (imageInputRef.current) imageInputRef.current.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (trimmedName.length < 2) {
      setError('Category name must be at least 2 characters.');
      return;
    }
    const trimmedImage = image.trim();
    const isAllowedImage =
      !trimmedImage ||
      trimmedImage.startsWith('https://') ||
      trimmedImage.startsWith('/api/catalogue/media/') ||
      trimmedImage.startsWith('data:image/');
    if (!isAllowedImage) {
      setError(
        'Please upload an image from your device or enter a valid https:// image link.'
      );
      return;
    }

    const parsedBase = Math.max(500, Math.round(Number(basePrice.replace(/[^0-9]/g, '')) || 5000));
    const parsedExpress = Math.max(0, Math.round(Number(expressFee.replace(/[^0-9]/g, '')) || 0));
    const parsedPerPage = Math.max(0, Math.round(Number(perPagePrice.replace(/[^0-9]/g, '')) || 0));
    const parsedComplex = Math.max(
      0,
      Math.round(Number(complexSurcharge.replace(/[^0-9]/g, '')) || 0)
    );
    const parsedDepositPct = Math.max(
      10,
      Math.min(90, Math.round(Number(depositPercent.replace(/[^0-9]/g, '')) || 50))
    );
    const parsedRevisions = Math.max(
      0,
      Math.min(10, Math.round(Number(includedRevisions.replace(/[^0-9]/g, '')) || 2))
    );

    const pricingDefaults: CategoryPricingDefaults = {
      quoteMode,
      basePrice: parsedBase,
      expressFee: parsedExpress,
      perPagePrice: parsedPerPage,
      complexSurcharge: parsedComplex,
      approvalRequired,
      allowDeposit,
      depositPercent: parsedDepositPct,
      includedRevisions: parsedRevisions,
      turnaround: turnaround.trim() || '24h Turnaround',
    };

    setError(null);
    setSaving(true);
    try {
      let ok = false;
      if (isEditing && initialCategory) {
        ok = await onUpdate(initialCategory.id, {
          name: trimmedName,
          displayTitle: displayTitle.trim() || trimmedName,
          description: description.trim() || `Digital services under ${trimmedName}.`,
          image: trimmedImage,
          imageAlt: `${displayTitle.trim() || trimmedName} at OHIS Cyber Space`,
          iconKey,
          isActive,
          pricingDefaults,
          applyDefaultsToExistingServices: applyToExisting,
          applyBasePriceToExisting: applyToExisting && applyBasePriceToExisting,
        });
      } else {
        ok = await onCreate({
          name: trimmedName,
          displayTitle: displayTitle.trim() || trimmedName,
          description: description.trim() || `Digital services under ${trimmedName}.`,
          image: trimmedImage,
          imageAlt: `${displayTitle.trim() || trimmedName} at OHIS Cyber Space`,
          iconKey,
          pricingDefaults,
        });
      }
      if (ok) onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-[#0B192C]/55 backdrop-blur-[2px] p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label={isEditing ? 'Edit Category' : 'Create Category'}
    >
      <div
        className="fixed inset-0"
        onClick={() => {
          if (!saving) onClose();
        }}
        aria-hidden="true"
      />
      <form
        onSubmit={handleSubmit}
        className="relative z-10 w-full max-w-xl max-h-[90dvh] bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden flex flex-col"
      >
        {/* Pinned Header */}
        <div className="shrink-0 px-5 sm:px-6 py-4 border-b border-slate-200 bg-[#F8FBFE] flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="font-display text-lg font-bold text-[#0B192C] leading-tight">
              {isEditing ? 'Edit Category & Pricing Defaults' : 'New Service Category'}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Appears across the homepage, Service Catalogue, and auto-fills new services in this category.
            </p>
          </div>
          <button
            type="button"
            aria-label="Close category modal"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-[#0B192C] shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Form Body */}
        <div className="flex-1 min-h-0 overflow-y-auto px-5 sm:px-6 py-5 space-y-4">
          {error && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs font-medium text-red-700">
              {error}
            </div>
          )}

          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold text-[#0B192C]">Short Category Name *</span>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Business & CAC Filing"
              className="px-3.5 py-2.5 rounded-[10px] border border-slate-300 text-sm text-[#0B192C] focus:border-[#00668A] focus:outline-none"
            />
            {isEditing && initialCategory && name.trim() !== initialCategory.name && (
              <span className="text-[11px] text-[#00668A]">
                All services currently under &ldquo;{initialCategory.name}&rdquo; will automatically
                move to the new name.
              </span>
            )}
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold text-[#0B192C]">Display Heading</span>
            <input
              type="text"
              value={displayTitle}
              onChange={(e) => setDisplayTitle(e.target.value)}
              placeholder="e.g. Business Registration & Corporate Filing"
              className="px-3.5 py-2.5 rounded-[10px] border border-slate-300 text-sm text-[#0B192C] focus:border-[#00668A] focus:outline-none"
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold text-[#0B192C]">Short Description</span>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Summarise the services grouped in this category..."
              className="px-3.5 py-2.5 rounded-[10px] border border-slate-300 text-sm text-[#0B192C] focus:border-[#00668A] focus:outline-none"
            />
          </label>

          {/* Category Cover Photo / Logo Upload */}
          <div className="rounded-xl border border-slate-200 bg-[#F8FBFE] p-4 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-[#0B192C]">
                  Category Cover Image / Picture
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Upload a photo or logo from your phone or computer (PNG, JPG, or WebP, max 3 MB).
                </p>
              </div>
              {image && (
                <button
                  type="button"
                  onClick={() => setImage('')}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-red-600 hover:underline shrink-0"
                >
                  <Trash2 className="w-3 h-3" aria-hidden="true" />
                  <span>Remove</span>
                </button>
              )}
            </div>

            {image && (
              <div className="relative w-full aspect-[16/9] max-h-44 rounded-lg overflow-hidden border border-slate-200 bg-white">
                <img
                  src={image}
                  alt={displayTitle || name || 'Category cover preview'}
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
                    onChange={(e) => void handleUploadFileChange(e)}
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
                        : image
                        ? 'Replace Picture'
                        : 'Upload Picture from Device'}
                    </span>
                  </button>
                </>
              )}
              <input
                type="text"
                value={image}
                onChange={(e) => setImage(e.target.value)}
                placeholder="Or paste an https:// image link"
                aria-label="Cover image URL"
                className="flex-1 min-w-[200px] px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs text-[#0B192C] focus:border-[#00668A] focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-2">
            <span className="text-xs font-semibold text-[#0B192C]">Category Icon</span>
            <div className="flex flex-wrap gap-1.5">
              {ICON_OPTIONS.map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setIconKey(opt.key)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
                    iconKey === opt.key
                      ? 'bg-[#0B192C] text-white border-[#0B192C]'
                      : 'bg-white text-slate-600 border-slate-200 hover:border-[#00668A]'
                  }`}
                >
                  <ServiceIcon iconKey={opt.key} className="w-3.5 h-3.5" />
                  <span>{opt.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Category Pricing Defaults & Quotation Rules */}
          <div className="rounded-xl border border-sky-200 bg-[#F4FAFF] p-4 space-y-3.5">
            <div className="flex items-start gap-2">
              <SlidersHorizontal
                className="w-4 h-4 text-[#0369A1] shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <div>
                <p className="text-xs font-bold text-[#0B1F3A]">
                  Category Pricing Defaults &amp; Quotation Rules
                </p>
                <p className="text-[11px] text-[#33506E] mt-0.5">
                  Set your default quotation mode and fee benchmarks once — every new service you
                  add under this category will automatically inherit these rules.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="flex flex-col gap-1">
                <span className="text-[11px] font-semibold text-[#0B1F3A]">
                  Default Quotation Mode
                </span>
                <select
                  value={quoteMode}
                  onChange={(e) => setQuoteMode(e.target.value as QuoteMode)}
                  className="px-3 py-2 rounded-lg border border-sky-200 bg-white text-xs font-semibold text-[#0B1F3A] focus:border-[#0369A1] focus:outline-none"
                >
                  <option value="Automatic">Automatic Instant Quote (Mode 01)</option>
                  <option value="Per-Page">Per-Page / Verified Estimate (Mode 02)</option>
                  <option value="Owner Quote">Owner-Managed Custom Quote (Mode 03)</option>
                </select>
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-[11px] font-semibold text-[#0B1F3A]">
                  Default Turnaround
                </span>
                <input
                  type="text"
                  value={turnaround}
                  onChange={(e) => setTurnaround(e.target.value)}
                  placeholder="e.g. 24h Turnaround"
                  className="px-3 py-2 rounded-lg border border-sky-200 bg-white text-xs text-[#0B1F3A] focus:border-[#0369A1] focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-[11px] font-semibold text-[#0B1F3A]">
                  Default Base Price (₦)
                </span>
                <input
                  type="number"
                  min={500}
                  step={500}
                  value={basePrice}
                  onChange={(e) => setBasePrice(e.target.value)}
                  className="px-3 py-2 rounded-lg border border-sky-200 bg-white text-xs font-mono text-[#0B1F3A] focus:border-[#0369A1] focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-[11px] font-semibold text-[#0B1F3A]">
                  Express Priority Fee (₦)
                </span>
                <input
                  type="number"
                  min={0}
                  step={500}
                  value={expressFee}
                  onChange={(e) => setExpressFee(e.target.value)}
                  className="px-3 py-2 rounded-lg border border-sky-200 bg-white text-xs font-mono text-[#0B1F3A] focus:border-[#0369A1] focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-[11px] font-semibold text-[#0B1F3A]">
                  Per-Extra-Page Rate (₦)
                </span>
                <input
                  type="number"
                  min={0}
                  step={50}
                  value={perPagePrice}
                  onChange={(e) => setPerPagePrice(e.target.value)}
                  className="px-3 py-2 rounded-lg border border-sky-200 bg-white text-xs font-mono text-[#0B1F3A] focus:border-[#0369A1] focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-[11px] font-semibold text-[#0B1F3A]">
                  Complex Scope Surcharge (₦)
                </span>
                <input
                  type="number"
                  min={0}
                  step={500}
                  value={complexSurcharge}
                  onChange={(e) => setComplexSurcharge(e.target.value)}
                  className="px-3 py-2 rounded-lg border border-sky-200 bg-white text-xs font-mono text-[#0B1F3A] focus:border-[#0369A1] focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-[11px] font-semibold text-[#0B1F3A]">
                  Included Revisions
                </span>
                <input
                  type="number"
                  min={0}
                  max={10}
                  value={includedRevisions}
                  onChange={(e) => setIncludedRevisions(e.target.value)}
                  className="px-3 py-2 rounded-lg border border-sky-200 bg-white text-xs font-mono text-[#0B1F3A] focus:border-[#0369A1] focus:outline-none"
                />
              </label>

              {allowDeposit && (
                <label className="flex flex-col gap-1">
                  <span className="text-[11px] font-semibold text-[#0B1F3A]">
                    Deposit Percentage (%)
                  </span>
                  <input
                    type="number"
                    min={10}
                    max={90}
                    step={5}
                    value={depositPercent}
                    onChange={(e) => setDepositPercent(e.target.value)}
                    className="px-3 py-2 rounded-lg border border-sky-200 bg-white text-xs font-mono text-[#0B1F3A] focus:border-[#0369A1] focus:outline-none"
                  />
                </label>
              )}
            </div>

            <div className="flex flex-wrap gap-4 pt-1">
              <label className="inline-flex items-center gap-2 cursor-pointer text-xs font-medium text-[#0B1F3A]">
                <input
                  type="checkbox"
                  checked={approvalRequired}
                  onChange={(e) => setApprovalRequired(e.target.checked)}
                  className="accent-[#0369A1] w-4 h-4 rounded"
                />
                <span>Require owner review before payment</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer text-xs font-medium text-[#0B1F3A]">
                <input
                  type="checkbox"
                  checked={allowDeposit}
                  onChange={(e) => setAllowDeposit(e.target.checked)}
                  className="accent-[#0369A1] w-4 h-4 rounded"
                />
                <span>Allow part-payment deposit</span>
              </label>
            </div>

            {isEditing && (
              <div className="pt-2.5 border-t border-sky-200 space-y-2">
                <label className="inline-flex items-start gap-2 cursor-pointer text-xs font-semibold text-[#0369A1]">
                  <input
                    type="checkbox"
                    checked={applyToExisting}
                    onChange={(e) => {
                      setApplyToExisting(e.target.checked);
                      if (!e.target.checked) setApplyBasePriceToExisting(false);
                    }}
                    className="accent-[#0369A1] w-4 h-4 rounded mt-0.5 shrink-0"
                  />
                  <span>
                    Apply these quotation rules &amp; fees to all existing services in this category
                    now
                  </span>
                </label>
                {applyToExisting && (
                  <label className="ml-6 inline-flex items-center gap-2 cursor-pointer text-xs font-medium text-[#33506E]">
                    <input
                      type="checkbox"
                      checked={applyBasePriceToExisting}
                      onChange={(e) => setApplyBasePriceToExisting(e.target.checked)}
                      className="accent-[#0369A1] w-3.5 h-3.5 rounded"
                    />
                    <span>
                      Also overwrite existing services&apos; base prices to ₦
                      {(Number(basePrice) || 5000).toLocaleString('en-NG')}
                    </span>
                  </label>
                )}
              </div>
            )}
          </div>

          {isEditing && (
            <label className="inline-flex items-center gap-2.5 cursor-pointer text-xs font-medium text-slate-700 pt-1">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="accent-[#00668A] w-4 h-4 rounded"
              />
              <span>Visible on public homepage and Service Catalogue</span>
            </label>
          )}
        </div>

        {/* Pinned Footer */}
        <div className="shrink-0 px-5 sm:px-6 py-3.5 border-t border-slate-200 bg-[#F8FBFE] flex items-center justify-end gap-2">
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
            className="px-5 py-2 rounded-[10px] bg-[#00668A] text-white text-sm font-semibold hover:bg-[#00516E] disabled:opacity-55"
          >
            {saving ? 'Saving...' : isEditing ? 'Save Category' : 'Create Category'}
          </button>
        </div>
      </form>
    </div>
  );
}
