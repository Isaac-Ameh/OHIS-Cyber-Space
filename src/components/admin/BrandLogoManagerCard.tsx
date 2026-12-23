import React, { useRef, useState } from 'react';
import { Image as ImageIcon, Loader2, RotateCcw, Upload } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { BrandLogo } from '../BrandLogo';

/**
 * Admin Portal card allowing the OHIS Cyber Space owner to upload
 * or replace the official website logo with live light/dark surface previews.
 */
export function BrandLogoManagerCard() {
  const { brandLogoUrl, brandLogoFileName, adminUploadBrandLogo, adminRemoveBrandLogo } = useApp();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [dragActive, setDragActive] = useState(false);

  const handleSelectedFile = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    await adminUploadBrandLogo(file);
    setUploading(false);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    void handleSelectedFile(file);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    void handleSelectedFile(file);
  };

  const handleReset = async () => {
    setRemoving(true);
    await adminRemoveBrandLogo();
    setRemoving(false);
  };

  return (
    <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
      <div className="px-6 py-4 border-b border-slate-200 bg-[#F8FBFE] flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-base font-bold text-[#0B192C]">
            Website Brand Logo
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Upload your official OHIS Cyber Space logo. It updates automatically across the public
            header, footer, mobile menu, customer portal, and admin workspace.
          </p>
        </div>
        {brandLogoUrl && (
          <button
            type="button"
            disabled={removing || uploading}
            onClick={() => void handleReset()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-600 hover:text-rose-700 hover:border-rose-200 disabled:opacity-50 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{removing ? 'Reverting...' : 'Revert to Default'}</span>
          </button>
        )}
      </div>

      <div className="p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Upload Zone */}
        <div className="lg:col-span-5 space-y-3">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={handleDrop}
            className={`rounded-xl border-2 border-dashed p-6 text-center transition-colors ${
              dragActive
                ? 'border-[#00668A] bg-[#F0F9FF]'
                : 'border-slate-300 bg-[#F8FAFC] hover:border-[#00668A]/60'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleFileChange}
              className="hidden"
            />
            <span className="inline-flex items-center justify-center w-11 h-11 rounded-xl bg-white border border-slate-200 text-[#00668A] mb-3">
              {uploading ? (
                <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
              ) : (
                <ImageIcon className="w-5 h-5" aria-hidden="true" />
              )}
            </span>
            <p className="text-sm font-semibold text-[#0B192C]">
              {brandLogoUrl ? 'Replace current brand logo' : 'Upload OHIS Cyber Space logo'}
            </p>
            <p className="text-xs text-slate-500 mt-1 leading-relaxed">
              PNG with transparent background recommended (JPG or WebP also supported, max 2 MB).
            </p>
            <button
              type="button"
              disabled={uploading || removing}
              onClick={() => fileInputRef.current?.click()}
              className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-[10px] bg-[#0B192C] text-white text-xs font-semibold hover:bg-[#00668A] disabled:opacity-50 transition-colors"
            >
              <Upload className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{uploading ? 'Uploading Logo...' : 'Choose Logo File'}</span>
            </button>
          </div>

          {brandLogoUrl && (
            <p className="text-xs text-slate-500">
              Active file:{' '}
              <span className="font-mono text-[#0B192C] font-medium">
                {brandLogoFileName || 'Custom brand logo'}
              </span>
            </p>
          )}
        </div>

        {/* Live Responsive Light & Dark Previews */}
        <div className="lg:col-span-7 space-y-4">
          <p className="text-xs font-semibold tracking-wider text-slate-500">
            Live Website Appearance Preview
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Light Navigation Bar Preview */}
            <div className="rounded-xl border border-slate-200 overflow-hidden bg-white">
              <div className="px-4 py-2 border-b border-slate-100 bg-slate-50 text-[11px] font-medium text-slate-500">
                Header &amp; Portal (Light Surface)
              </div>
              <div className="p-5 flex items-center justify-between gap-3 min-h-[76px]">
                <BrandLogo surface="light" size="md" />
                <span className="text-[11px] font-medium text-slate-400">Nav · CTA</span>
              </div>
            </div>

            {/* Dark Footer Preview */}
            <div className="rounded-xl border border-slate-800 overflow-hidden bg-[#09111E]">
              <div className="px-4 py-2 border-b border-white/10 bg-white/[0.03] text-[11px] font-medium text-slate-400">
                Footer (Dark Surface)
              </div>
              <div className="p-5 flex items-center justify-between gap-3 min-h-[76px]">
                <BrandLogo surface="dark" size="md" />
              </div>
            </div>
          </div>

          <p className="text-xs text-slate-500 leading-relaxed">
            Your logo scales automatically across phones, tablets, and desktops without stretching
            or clipping. Dark surfaces add subtle contrast framing automatically so dark-ink logos
            remain clearly visible.
          </p>
        </div>
      </div>
    </section>
  );
}
