import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import type { ServiceCategoryItem, ServiceIconKey } from '../../data/types';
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

interface CategoryEditorModalProps {
  initialCategory: ServiceCategoryItem | null;
  onClose: () => void;
  onCreate: (payload: Omit<ServiceCategoryItem, 'id' | 'sortOrder' | 'isActive'>) => Promise<boolean>;
  onUpdate: (
    categoryId: string,
    updates: Partial<Omit<ServiceCategoryItem, 'id'>>
  ) => Promise<boolean>;
}

export function CategoryEditorModal({
  initialCategory,
  onClose,
  onCreate,
  onUpdate,
}: CategoryEditorModalProps) {
  const isEditing = Boolean(initialCategory);
  const [name, setName] = useState(initialCategory?.name ?? '');
  const [displayTitle, setDisplayTitle] = useState(initialCategory?.displayTitle ?? '');
  const [description, setDescription] = useState(initialCategory?.description ?? '');
  const [image, setImage] = useState(initialCategory?.image ?? '');
  const [iconKey, setIconKey] = useState<ServiceIconKey>(
    initialCategory?.iconKey ?? 'description'
  );
  const [isActive, setIsActive] = useState(initialCategory?.isActive !== false);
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (trimmedName.length < 2) {
      setError('Category name must be at least 2 characters.');
      return;
    }
    const trimmedImage = image.trim();
    if (trimmedImage && !trimmedImage.startsWith('https://')) {
      setError(
        'Cover image URL must begin with https:// (or leave blank for a clean branded header).'
      );
      return;
    }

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
        });
      } else {
        ok = await onCreate({
          name: trimmedName,
          displayTitle: displayTitle.trim() || trimmedName,
          description: description.trim() || `Digital services under ${trimmedName}.`,
          image: trimmedImage,
          imageAlt: `${displayTitle.trim() || trimmedName} at OHIS Cyber Space`,
          iconKey,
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
        className="relative z-10 w-full max-w-lg max-h-[90dvh] bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden flex flex-col"
      >
        {/* Pinned Header */}
        <div className="shrink-0 px-5 sm:px-6 py-4 border-b border-slate-200 bg-[#F8FBFE] flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="font-display text-lg font-bold text-[#0B192C] leading-tight">
              {isEditing ? 'Edit Category' : 'New Service Category'}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Appears across the homepage, Service Catalogue, and OHIS guidance.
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

          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold text-[#0B192C]">
              Cover Image URL (Optional https:// link)
            </span>
            <input
              type="url"
              value={image}
              onChange={(e) => setImage(e.target.value)}
              placeholder="https://images.unsplash.com/..."
              className="px-3.5 py-2.5 rounded-[10px] border border-slate-300 text-sm text-[#0B192C] focus:border-[#00668A] focus:outline-none"
            />
          </label>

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
