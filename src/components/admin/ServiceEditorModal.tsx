import React, { useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import type {
  QuoteMode,
  ServiceAddon,
  ServiceCategoryItem,
  ServiceIconKey,
  ServiceItem,
} from '../../data/types';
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
  iconKey: ServiceIconKey;
  featured: boolean;
}

interface ServiceEditorModalProps {
  initialService: ServiceItem | null;
  categories: ServiceCategoryItem[];
  onClose: () => void;
  onSave: (payload: ServiceFormPayload) => Promise<boolean>;
  onOpenNewCategory: () => void;
}

export function ServiceEditorModal({
  initialService,
  categories,
  onClose,
  onSave,
  onOpenNewCategory,
}: ServiceEditorModalProps) {
  const isEditing = Boolean(initialService);
  const [name, setName] = useState(initialService?.name ?? '');
  const [shortSubtitle, setShortSubtitle] = useState(initialService?.shortSubtitle ?? '');
  const [category, setCategory] = useState(
    initialService?.category ?? categories[0]?.name ?? 'Typing & Documents'
  );
  const [quoteMode, setQuoteMode] = useState<QuoteMode>(
    initialService?.quoteMode ?? 'Automatic'
  );
  const [basePrice, setBasePrice] = useState(String(initialService?.basePrice ?? 5000));
  const [expressFee, setExpressFee] = useState(String(initialService?.expressFee ?? 2000));
  const [expressLabel, setExpressLabel] = useState(
    initialService?.expressLabel ?? 'Express Priority Delivery'
  );
  const [turnaround, setTurnaround] = useState(initialService?.turnaround ?? '24h Turnaround');
  const [turnaroundHours, setTurnaroundHours] = useState(
    String(initialService?.turnaroundHours ?? 24)
  );
  const [perPagePrice, setPerPagePrice] = useState(
    String(initialService?.perPagePrice ?? (initialService?.quoteMode === 'Per-Page' ? 150 : 0))
  );
  const [complexSurcharge, setComplexSurcharge] = useState(
    String(initialService?.complexSurcharge ?? 2000)
  );
  const [approvalRequired, setApprovalRequired] = useState(
    Boolean(initialService?.approvalRequired)
  );
  const [allowDeposit, setAllowDeposit] = useState(
    initialService?.allowDeposit !== undefined
      ? Boolean(initialService.allowDeposit)
      : (initialService?.basePrice ?? 5000) >= 10000
  );
  const [depositPercent, setDepositPercent] = useState(
    String(initialService?.depositPercent ?? 50)
  );
  const [includedRevisions, setIncludedRevisions] = useState(
    String(initialService?.includedRevisions ?? 2)
  );
  const [revisionPolicy, setRevisionPolicy] = useState(
    initialService?.revisionPolicy ??
      'Includes up to 2 rounds of reasonable adjustments aligned to your original brief.'
  );
  const [description, setDescription] = useState(initialService?.description ?? '');
  const [iconKey, setIconKey] = useState<ServiceIconKey>(
    initialService?.iconKey ?? 'description'
  );
  const [featured, setFeatured] = useState(Boolean(initialService?.featured));

  const [included, setIncluded] = useState<{ title: string; detail: string }[]>(
    initialService?.included?.length
      ? initialService.included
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
    initialService?.requiredDocs?.length
      ? initialService.requiredDocs.join('\n')
      : 'Brief description of your requirements and any supporting files'
  );

  const [addons, setAddons] = useState<ServiceAddon[]>(
    initialService?.addons ? [...initialService.addons] : []
  );

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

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

    setError(null);
    setSaving(true);
    try {
      const cleanedAddons = addons
        .map((a) => ({ ...a, label: a.label.trim() }))
        .filter((a) => a.label.length > 0);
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
        iconKey,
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
                onChange={(e) => setCategory(e.target.value)}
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
