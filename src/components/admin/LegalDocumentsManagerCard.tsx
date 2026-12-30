import React, { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  FileText,
  Plus,
  RotateCcw,
  Save,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { LegalDocumentContent, LegalDocumentsBundle, LegalSection } from '../../data/types';

type ActiveDocTab = 'privacy' | 'terms';

/**
 * Admin Portal editor allowing OHIS Cyber Space Owners to inspect, update,
 * add/remove clauses, and publish the live Privacy Policy (/privacy) and
 * Terms of Service (/terms) directly from the dashboard.
 */
export function LegalDocumentsManagerCard() {
  const {
    legalDocuments,
    isOwnerUser,
    navigate,
    adminSaveLegalDocuments,
    adminResetLegalDocuments,
  } = useApp();

  const [activeDoc, setActiveDoc] = useState<ActiveDocTab>('privacy');
  const [draft, setDraft] = useState<LegalDocumentsBundle>(legalDocuments);
  const [expandedSectionId, setExpandedSectionId] = useState<string | null>(
    legalDocuments.privacy.sections[0]?.id ?? null
  );
  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [dirty, setDirty] = useState(false);

  // Sync draft when remote legalDocuments finish loading (unless user has unsaved edits)
  useEffect(() => {
    if (!dirty) {
      setDraft(legalDocuments);
    }
  }, [legalDocuments, dirty]);

  const currentDoc: LegalDocumentContent = draft[activeDoc];

  const updateCurrentDoc = (patch: Partial<LegalDocumentContent>) => {
    setDraft((prev) => ({
      ...prev,
      [activeDoc]: {
        ...prev[activeDoc],
        ...patch,
      },
    }));
    setDirty(true);
  };

  const updateSection = (sectionId: string, patch: Partial<LegalSection>) => {
    updateCurrentDoc({
      sections: currentDoc.sections.map((sec) =>
        sec.id === sectionId ? { ...sec, ...patch } : sec
      ),
    });
  };

  const moveSection = (idx: number, delta: -1 | 1) => {
    const target = idx + delta;
    if (target < 0 || target >= currentDoc.sections.length) return;
    const next = [...currentDoc.sections];
    const [moved] = next.splice(idx, 1);
    next.splice(target, 0, moved);
    updateCurrentDoc({ sections: next });
  };

  const removeSection = (sectionId: string) => {
    if (currentDoc.sections.length <= 1) return;
    updateCurrentDoc({
      sections: currentDoc.sections.filter((s) => s.id !== sectionId),
    });
    if (expandedSectionId === sectionId) {
      setExpandedSectionId(null);
    }
  };

  const addSection = () => {
    const nextNum = currentDoc.sections.length + 1;
    const newId = `${activeDoc}-${Date.now().toString(36)}`;
    const newSec: LegalSection = {
      id: newId,
      heading: `${nextNum}. New Policy Clause`,
      body: 'Write the details of this clause here.',
    };
    updateCurrentDoc({ sections: [...currentDoc.sections, newSec] });
    setExpandedSectionId(newId);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isOwnerUser) return;
    setSaving(true);
    try {
      const res = await adminSaveLegalDocuments(draft);
      if (res.ok) {
        setDirty(false);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    if (!confirmReset) {
      setConfirmReset(true);
      window.setTimeout(() => setConfirmReset(false), 5000);
      return;
    }
    setResetting(true);
    setConfirmReset(false);
    try {
      const ok = await adminResetLegalDocuments();
      if (ok) {
        setDirty(false);
      }
    } finally {
      setResetting(false);
    }
  };

  const switchDocTab = (tab: ActiveDocTab) => {
    setActiveDoc(tab);
    setExpandedSectionId(draft[tab].sections[0]?.id ?? null);
  };

  return (
    <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
      {/* Header */}
      <div className="px-6 py-4 border-b border-slate-200 bg-[#F8FBFE] flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-base font-bold text-[#0B192C]">
            Privacy Policy &amp; Terms of Service
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Inspect or edit your public legal pages (<span className="font-mono">/privacy</span> and{' '}
            <span className="font-mono">/terms</span>). Saved changes go live immediately.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => navigate('privacy')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:border-[#00668A] hover:text-[#00668A]"
          >
            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            <span>View Privacy</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('terms')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:border-[#00668A] hover:text-[#00668A]"
          >
            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            <span>View Terms</span>
          </button>
          {isOwnerUser && (
            <button
              type="button"
              disabled={resetting || saving}
              onClick={() => void handleReset()}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold disabled:opacity-50 transition-colors ${
                confirmReset
                  ? 'border-rose-300 bg-rose-50 text-rose-700'
                  : 'border-slate-200 bg-white text-slate-600 hover:text-rose-700 hover:border-rose-200'
              }`}
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                {resetting
                  ? 'Restoring...'
                  : confirmReset
                  ? 'Click again to confirm reset'
                  : 'Restore Defaults'}
              </span>
            </button>
          )}
        </div>
      </div>

      <form onSubmit={(e) => void handleSave(e)} className="p-6 space-y-6">
        {/* Document Selector Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
          <div className="inline-flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl">
            <button
              type="button"
              onClick={() => switchDocTab('privacy')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
                activeDoc === 'privacy'
                  ? 'bg-[#0B192C] text-white shadow-xs'
                  : 'text-slate-600 hover:text-[#0B192C]'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Privacy Policy ({draft.privacy.sections.length})</span>
            </button>
            <button
              type="button"
              onClick={() => switchDocTab('terms')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
                activeDoc === 'terms'
                  ? 'bg-[#0B192C] text-white shadow-xs'
                  : 'text-slate-600 hover:text-[#0B192C]'
              }`}
            >
              <FileText className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Terms of Service ({draft.terms.sections.length})</span>
            </button>
          </div>

          {dirty && (
            <span className="text-xs font-semibold text-amber-700">
              Unsaved edits — click Save &amp; Publish below
            </span>
          )}
        </div>

        {/* Document Header Metadata */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-[#0B192C]">Document Title</span>
            <input
              type="text"
              required
              disabled={!isOwnerUser}
              value={currentDoc.title}
              onChange={(e) => updateCurrentDoc({ title: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs text-[#0B192C] focus:border-[#00668A] focus:outline-none disabled:bg-slate-50"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-[#0B192C]">Effective Date</span>
            <input
              type="text"
              required
              disabled={!isOwnerUser}
              value={currentDoc.effectiveDate}
              onChange={(e) => updateCurrentDoc({ effectiveDate: e.target.value })}
              placeholder="e.g. January 2026"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs text-[#0B192C] focus:border-[#00668A] focus:outline-none disabled:bg-slate-50"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-[#0B192C]">Contact Email</span>
            <input
              type="email"
              required
              disabled={!isOwnerUser}
              value={currentDoc.contactEmail}
              onChange={(e) => updateCurrentDoc({ contactEmail: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs text-[#0B192C] focus:border-[#00668A] focus:outline-none disabled:bg-slate-50"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-[#0B192C]">Contact Phone / WhatsApp</span>
            <input
              type="text"
              required
              disabled={!isOwnerUser}
              value={currentDoc.contactPhone}
              onChange={(e) => updateCurrentDoc({ contactPhone: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white font-mono text-xs text-[#0B192C] focus:border-[#00668A] focus:outline-none disabled:bg-slate-50"
            />
          </label>

          <label className="block space-y-1.5 sm:col-span-2 lg:col-span-4">
            <span className="text-xs font-semibold text-[#0B192C]">Introductory Summary</span>
            <textarea
              rows={2}
              disabled={!isOwnerUser}
              value={currentDoc.subtitle}
              onChange={(e) => updateCurrentDoc({ subtitle: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs text-[#0B192C] leading-relaxed focus:border-[#00668A] focus:outline-none disabled:bg-slate-50"
            />
          </label>
        </div>

        {/* Editable Sections Accordion */}
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-[#0B192C]">
              Clauses &amp; Sections ({currentDoc.sections.length})
            </p>
            {isOwnerUser && (
              <button
                type="button"
                onClick={addSection}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-[#F8FAFC] text-xs font-semibold text-[#00668A] hover:border-[#00668A] hover:bg-white transition-colors"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Add Clause</span>
              </button>
            )}
          </div>

          <div className="space-y-2.5">
            {currentDoc.sections.map((section, idx) => {
              const isOpen = expandedSectionId === section.id;
              return (
                <div
                  key={section.id}
                  className="border border-slate-200 rounded-xl overflow-hidden bg-white"
                >
                  <div className="px-4 py-3 bg-[#F8FAFC] flex items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedSectionId(isOpen ? null : section.id)
                      }
                      className="flex-1 min-w-0 text-left flex items-center gap-2.5"
                    >
                      {isOpen ? (
                        <ChevronUp className="w-4 h-4 text-[#00668A] shrink-0" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                      )}
                      <span className="text-xs sm:text-[13px] font-semibold text-[#0B192C] truncate">
                        {section.heading || `Clause ${idx + 1}`}
                      </span>
                    </button>

                    {isOwnerUser && (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          disabled={idx === 0}
                          aria-label="Move clause up"
                          onClick={() => moveSection(idx, -1)}
                          className="p-1 rounded text-slate-400 hover:text-[#0B192C] disabled:opacity-30"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === currentDoc.sections.length - 1}
                          aria-label="Move clause down"
                          onClick={() => moveSection(idx, 1)}
                          className="p-1 rounded text-slate-400 hover:text-[#0B192C] disabled:opacity-30"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={currentDoc.sections.length <= 1}
                          aria-label="Remove clause"
                          onClick={() => removeSection(section.id)}
                          className="p-1 rounded text-slate-400 hover:text-rose-600 disabled:opacity-30"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>

                  {isOpen && (
                    <div className="p-4 space-y-3 border-t border-slate-200 bg-white">
                      <label className="block space-y-1">
                        <span className="text-[11px] font-semibold text-slate-500">
                          Section Heading
                        </span>
                        <input
                          type="text"
                          required
                          disabled={!isOwnerUser}
                          value={section.heading}
                          onChange={(e) =>
                            updateSection(section.id, { heading: e.target.value })
                          }
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-[#0B192C] focus:border-[#00668A] focus:outline-none disabled:bg-slate-50"
                        />
                      </label>
                      <label className="block space-y-1">
                        <span className="text-[11px] font-semibold text-slate-500">
                          Clause Text (start lines with &ldquo;•&rdquo; for bullet points)
                        </span>
                        <textarea
                          rows={5}
                          required
                          disabled={!isOwnerUser}
                          value={section.body}
                          onChange={(e) =>
                            updateSection(section.id, { body: e.target.value })
                          }
                          className="w-full px-3 py-2.5 rounded-lg border border-slate-300 text-xs text-slate-700 leading-relaxed focus:border-[#00668A] focus:outline-none disabled:bg-slate-50"
                        />
                      </label>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Save Bar */}
        {isOwnerUser && (
          <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-slate-500">
              Changes apply to both <span className="font-mono">/privacy</span> and{' '}
              <span className="font-mono">/terms</span> for all visitors immediately.
            </p>
            <button
              type="submit"
              disabled={saving || resetting}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-[10px] bg-[#0B192C] text-white text-xs font-semibold hover:bg-[#00668A] disabled:opacity-50 transition-colors"
            >
              <Save className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{saving ? 'Publishing...' : 'Save & Publish Legal Pages'}</span>
            </button>
          </div>
        )}
      </form>
    </section>
  );
}
