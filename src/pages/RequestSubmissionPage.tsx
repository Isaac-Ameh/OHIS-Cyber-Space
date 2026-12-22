import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CloudUpload,
  FileText,
  Sparkles,
  Trash2,
  Wifi,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatNaira } from '../data/seed';
import type { OrderFile } from '../data/types';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function RequestSubmissionPage() {
  const { services, selectedServiceId, isLiveBackend, navigate, submitServiceRequest } = useApp();
  const activeServices = useMemo(() => {
    const list = services.filter((s) => s.isActive !== false);
    return list.length > 0 ? list : services;
  }, [services]);
  const [serviceId, setServiceId] = useState<string>(
    activeServices.some((s) => s.id === selectedServiceId)
      ? selectedServiceId
      : activeServices[0].id
  );
  const [speed, setSpeed] = useState<'Standard' | 'Express'>('Standard');
  const [selectedAddonIds, setSelectedAddonIds] = useState<string[]>(() => {
    const first = activeServices.find((s) => s.id === selectedServiceId) ?? activeServices[0];
    return first.addons[0] ? [first.addons[0].id] : [];
  });
  const [notes, setNotes] = useState(
    isLiveBackend
      ? ''
      : 'Targeting Junior Data Analyst roles in Lagos. Please highlight my Python, SQL, and NYSC internship experience.'
  );
  const [files, setFiles] = useState<OrderFile[]>(() =>
    isLiveBackend
      ? []
      : [
          {
            id: 'draft-init',
            name: 'Amina_Bello_Draft_CV.docx',
            sizeLabel: '420 KB',
            uploadedAt: 'Just now',
            uploadedBy: 'customer',
            kind: 'input',
          },
        ]
  );
  const [rawFilesById, setRawFilesById] = useState<Record<string, File>>({});
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const activeService = useMemo(
    () => activeServices.find((s) => s.id === serviceId) ?? activeServices[0],
    [activeServices, serviceId]
  );

  const handleServiceChange = (nextId: string) => {
    setServiceId(nextId);
    const nextSvc = activeServices.find((s) => s.id === nextId);
    setSelectedAddonIds(nextSvc?.addons[0] ? [nextSvc.addons[0].id] : []);
  };

  const toggleAddon = (id: string) => {
    setSelectedAddonIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleFilesSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const list = e.target.files;
    if (!list || list.length === 0) return;
    const addedFiles: OrderFile[] = [];
    const addedRaw: Record<string, File> = {};
    Array.from(list).forEach((f, idx) => {
      const id = `up-${Date.now()}-${idx}-${f.name}`;
      addedFiles.push({
        id,
        name: f.name,
        sizeLabel: formatBytes(f.size),
        uploadedAt: 'Just now',
        uploadedBy: 'customer',
        kind: 'input',
      });
      addedRaw[id] = f;
    });
    setFiles((prev) => [...prev, ...addedFiles]);
    setRawFilesById((prev) => ({ ...prev, ...addedRaw }));
    e.target.value = '';
  };

  const removeFile = (id: string) => {
    setFiles((prev) => prev.filter((f) => f.id !== id));
    setRawFilesById((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
  };

  const selectedAddons = activeService.addons.filter((a) => selectedAddonIds.includes(a.id));
  const expressCost = speed === 'Express' ? activeService.expressFee : 0;
  const totalEstimate =
    activeService.basePrice +
    expressCost +
    selectedAddons.reduce((sum, a) => sum + a.price, 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!notes.trim()) {
      setErrorMsg('Please briefly describe your requirements before submitting.');
      return;
    }
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const rawFiles = files
        .map((f) => rawFilesById[f.id])
        .filter((f): f is File => Boolean(f));
      const result = await submitServiceRequest({
        serviceId: activeService.id,
        speed,
        addonIds: selectedAddonIds,
        notes,
        files,
        rawFiles,
      });
      navigate(result.quoteId ? 'quotations' : 'order-tracking', { orderId: result.orderId });
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Could not submit your request. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-surface-container-low text-on-surface">
      {/* Task Flow Header */}
      <header className="bg-surface border-b border-outline-variant">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => navigate('service-details', { serviceId: activeService.id })}
            className="inline-flex items-center gap-2 text-sm font-semibold text-on-surface-variant hover:text-primary whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Back to Service</span>
          </button>

          <button
            type="button"
            onClick={() => navigate('home')}
            className="flex items-center gap-2 whitespace-nowrap shrink-0"
          >
            <span className="inline-flex items-center justify-center w-7 h-7 rounded-md bg-primary text-on-primary">
              <Wifi className="w-4 h-4" aria-hidden="true" />
            </span>
            <span className="font-headline text-base font-bold text-on-surface">
              OHIS Cyber Space
            </span>
          </button>

          <span className="text-xs font-semibold text-on-secondary-container whitespace-nowrap shrink-0">
            Step 1 of 2
          </span>
        </div>
      </header>

      <main className="flex-1 max-w-5xl mx-auto w-full px-4 sm:px-6 py-10">
        <div className="mb-8">
          <h1 className="font-headline text-3xl md:text-4xl font-bold text-on-surface">
            Submit Service Request
          </h1>
          <p className="text-base text-on-surface-variant mt-1">
            Provide your requirements and upload supporting documents to receive your quotation.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Request Form */}
          <form
            onSubmit={handleSubmit}
            className="lg:col-span-8 bg-surface-container-lowest border border-outline-variant rounded-2xl p-6 md:p-8 flex flex-col gap-6"
          >
            <div className="flex flex-col gap-4">
              <h2 className="text-lg font-semibold text-on-surface">1. Service &amp; Options</h2>

              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-semibold text-on-surface">Selected Service</span>
                <select
                  value={serviceId}
                  onChange={(e) => handleServiceChange(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-[10px] bg-surface-container-lowest border border-outline-variant text-on-surface text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-brand-sky/30"
                >
                  {activeServices.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} (From {formatNaira(s.basePrice)})
                    </option>
                  ))}
                </select>
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label
                  className={`flex items-center gap-3 p-4 rounded-xl border cursor-pointer transition-colors ${
                    speed === 'Standard'
                      ? 'border-brand-sky bg-surface-container'
                      : 'border-outline-variant bg-surface-container-lowest hover:border-brand-sky'
                  }`}
                >
                  <input
                    type="radio"
                    name="speed"
                    checked={speed === 'Standard'}
                    onChange={() => setSpeed('Standard')}
                    className="accent-primary shrink-0"
                  />
                  <div>
                    <p className="text-sm font-semibold text-on-surface">
                      Standard ({activeService.turnaround})
                    </p>
                    <p className="text-xs text-on-surface-variant">Included in base price</p>
                  </div>
                </label>

                <label
                  className={`flex items-center gap-3 p-4 rounded-xl border cursor-pointer transition-colors ${
                    speed === 'Express'
                      ? 'border-brand-sky bg-surface-container'
                      : 'border-outline-variant bg-surface-container-lowest hover:border-brand-sky'
                  }`}
                >
                  <input
                    type="radio"
                    name="speed"
                    checked={speed === 'Express'}
                    onChange={() => setSpeed('Express')}
                    className="accent-primary shrink-0"
                  />
                  <div>
                    <p className="text-sm font-semibold text-on-surface">
                      {activeService.expressLabel}
                    </p>
                    <p className="text-xs text-on-surface-variant tabular-nums">
                      +{formatNaira(activeService.expressFee)} urgency fee
                    </p>
                  </div>
                </label>
              </div>

              {activeService.addons.length > 0 && (
                <div className="flex flex-col gap-2.5 pt-1">
                  <span className="text-xs font-semibold text-on-surface-variant">
                    Optional Add-ons
                  </span>
                  {activeService.addons.map((addon) => (
                    <label
                      key={addon.id}
                      className="flex items-center gap-3 cursor-pointer text-sm text-on-surface"
                    >
                      <input
                        type="checkbox"
                        checked={selectedAddonIds.includes(addon.id)}
                        onChange={() => toggleAddon(addon.id)}
                        className="accent-primary w-4 h-4 rounded"
                      />
                      <span>
                        {addon.label}{' '}
                        <span className="text-on-surface-variant tabular-nums">
                          (+{formatNaira(addon.price)})
                        </span>
                      </span>
                    </label>
                  ))}
                </div>
              )}
            </div>

            <div className="border-t border-surface-variant pt-6 flex flex-col gap-4">
              <h2 className="text-lg font-semibold text-on-surface">
                2. Instructions &amp; Documents
              </h2>

              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-semibold text-on-surface">
                  Describe your requirements
                </span>
                <textarea
                  rows={4}
                  value={notes}
                  onChange={(e) => {
                    setNotes(e.target.value);
                    if (errorMsg) setErrorMsg(null);
                  }}
                  placeholder="Target job title, key achievements to highlight, or any specific formatting guidelines..."
                  className="w-full px-3.5 py-2.5 rounded-[10px] bg-surface-container-lowest border border-outline-variant text-on-surface placeholder:text-outline text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-brand-sky/30"
                />
                {errorMsg && (
                  <span className="text-xs font-medium text-error">{errorMsg}</span>
                )}
              </label>

              {/* Upload Dropzone */}
              <div className="border-2 border-dashed border-outline-variant rounded-xl p-6 bg-surface-container-low flex flex-col items-center text-center gap-2">
                <span className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-secondary-container text-on-secondary-container">
                  <CloudUpload className="w-5 h-5" aria-hidden="true" />
                </span>
                <p className="text-sm font-semibold text-on-surface">
                  Upload your existing CV or supporting files
                </p>
                <p className="text-xs text-on-surface-variant">
                  PDF, DOCX, JPG, XLSX, or PNG up to 25 MB
                </p>
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  className="hidden"
                  onChange={handleFilesSelected}
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="mt-2 px-4 py-2 rounded-[10px] bg-surface-container-lowest border border-outline-variant text-sm font-semibold text-on-surface hover:border-brand-sky transition-colors"
                >
                  Choose Files
                </button>
              </div>

              {files.length > 0 && (
                <div className="flex flex-col gap-2">
                  {files.map((file) => (
                    <div
                      key={file.id}
                      className="flex items-center justify-between gap-3 p-3 rounded-[10px] bg-surface-container border border-outline-variant"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <FileText className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
                        <span className="text-sm text-on-surface truncate">{file.name}</span>
                        <span className="text-xs text-on-surface-variant tabular-nums shrink-0">
                          ({file.sizeLabel})
                        </span>
                      </div>
                      <button
                        type="button"
                        aria-label={`Remove ${file.name}`}
                        onClick={() => removeFile(file.id)}
                        className="text-on-surface-variant hover:text-error shrink-0 p-1"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="border-t border-surface-variant pt-6 flex flex-wrap items-center justify-between gap-4">
              <p className="text-xs text-on-surface-variant">
                You can review the final quotation before making payment.
              </p>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-[10px] bg-primary text-on-primary text-sm font-semibold whitespace-nowrap hover:opacity-90 disabled:opacity-55 transition-opacity"
              >
                <span>{submitting ? 'Submitting & Uploading...' : 'Submit Request & Get Quote'}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </form>

          {/* Live Quotation Preview & Assistant */}
          <aside className="lg:col-span-4 flex flex-col gap-6">
            <div className="bg-surface-container-lowest border border-outline-variant rounded-2xl p-6 flex flex-col gap-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-lg font-semibold text-on-surface">Estimated Quotation</h2>
                <span className="text-xs font-semibold text-success">
                  {activeService.quoteMode === 'Automatic' ? 'Auto Quote' : 'Estimate'}
                </span>
              </div>

              <div className="flex flex-col gap-2.5 text-sm">
                <div className="flex justify-between gap-2">
                  <span className="text-on-surface-variant">{activeService.name}</span>
                  <span className="tabular-nums text-on-surface shrink-0">
                    {formatNaira(activeService.basePrice)}
                  </span>
                </div>
                {selectedAddons.map((addon) => (
                  <div key={addon.id} className="flex justify-between gap-2">
                    <span className="text-on-surface-variant">{addon.label}</span>
                    <span className="tabular-nums text-on-surface shrink-0">
                      {formatNaira(addon.price)}
                    </span>
                  </div>
                ))}
                {speed === 'Express' && (
                  <div className="flex justify-between gap-2">
                    <span className="text-on-surface-variant">{activeService.expressLabel}</span>
                    <span className="tabular-nums text-on-surface shrink-0">
                      {formatNaira(activeService.expressFee)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between pt-3 border-t border-surface-variant font-semibold text-base">
                  <span className="text-on-surface">Total Estimate</span>
                  <span className="tabular-nums text-primary">{formatNaira(totalEstimate)}</span>
                </div>
              </div>
            </div>

            <div className="bg-surface-container border border-outline-variant rounded-2xl p-6 flex flex-col gap-3">
              <div className="flex items-center gap-2 text-primary">
                <Sparkles className="w-5 h-5" aria-hidden="true" />
                <h3 className="text-base font-semibold text-on-surface">AI Request Assistant</h3>
              </div>
              <p className="text-sm leading-relaxed text-on-surface-variant">
                Not sure if your file is enough? Ask our assistant—it checks requirements before you submit.
              </p>
              <button
                type="button"
                onClick={() => navigate('messaging', { threadId: 'thread-ai-data' })}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline self-start"
              >
                <span>Chat with Assistant</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}
