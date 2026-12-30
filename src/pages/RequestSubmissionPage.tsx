import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  CloudUpload,
  FileText,
  Headset,
  Info,
  Loader2,
  Lock,
  MessageSquareText,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Wifi,
} from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { OhisMark } from '../components/OhisMark';
import { ServiceIcon } from '../components/ServiceIcon';
import { useApp } from '../context/AppContext';
import { useAppAuth } from '../context/AuthBridge';
import { calculateClientQuoteEstimate, getServiceDefaults, resolveServiceProposalMode } from '../data/pricing';
import { formatNaira } from '../data/seed';
import { resolveDisplayServiceContent } from '../data/serviceContentPresets';
import type { OrderFile } from '../data/types';

const DRAFT_STORAGE_KEY = 'ohis_request_draft_v1';

interface SavedDraft {
  mode: 'browse' | 'describe';
  serviceId: string;
  tierId?: string;
  speed: 'Standard' | 'Express';
  complexity: 'Standard' | 'Complex';
  pageCount: number;
  selectedAddonIds: string[];
  notes: string;
  describeInput: string;
  step: 1 | 2;
}

interface OhisAssistResult {
  matchedServiceId: string;
  matchedServiceName: string;
  recommendedSpeed: 'Standard' | 'Express';
  recommendedComplexity: 'Standard' | 'Complex';
  estimatedPageCount: number;
  structuredBrief: string;
  assistantGuidance: string;
  followUpQuestions: string[];
  requiredDocs: string[];
  quotation: {
    proposalMode: 'Automatic' | 'Requires Approval' | 'Owner-Managed';
    total: number;
    depositEligible: boolean;
    depositAmount: number | null;
    includedRevisions: number;
    revisionPolicy: string;
  };
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function loadSavedDraft(): SavedDraft | null {
  try {
    const raw = window.sessionStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as SavedDraft;
  } catch {
    return null;
  }
}

export function RequestSubmissionPage() {
  const {
    services,
    selectedServiceId,
    requestPreselectedService,
    isLiveBackend,
    workspaceSynced,
    requestHandoff,
    clearRequestHandoff,
    openContactSupport,
    navigate,
    submitServiceRequest,
  } = useApp();
  const { clerkConfigured, isSignedIn, openSignIn, openSignUp } = useAppAuth();

  const activeServices = useMemo(() => {
    const list = services.filter((s) => s.isActive !== false);
    return list.length > 0 ? list : services;
  }, [services]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    activeServices.forEach((s) => set.add(s.category));
    return ['All', ...Array.from(set)];
  }, [activeServices]);

  const initialDraft = useMemo(() => loadSavedDraft(), []);
  const hasExplicitService = Boolean(requestHandoff?.serviceId || requestPreselectedService);

  const [entryMode, setEntryMode] = useState<'browse' | 'describe'>(
    requestHandoff?.mode ?? (hasExplicitService ? 'browse' : initialDraft?.mode ?? 'browse')
  );
  const [step, setStep] = useState<1 | 2>(
    requestHandoff || hasExplicitService ? 1 : initialDraft?.step ?? 1
  );
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [showServicePicker, setShowServicePicker] = useState<boolean>(() => !hasExplicitService);

  const [serviceId, setServiceId] = useState<string>(() => {
    const preferred =
      requestHandoff?.serviceId ||
      (requestPreselectedService ? selectedServiceId : initialDraft?.serviceId || selectedServiceId);
    return activeServices.some((s) => s.id === preferred) ? preferred : activeServices[0].id;
  });
  const [selectedTierId, setSelectedTierId] = useState<string>(
    () =>
      requestHandoff?.tierId ||
      (hasExplicitService ? '' : initialDraft?.tierId || '')
  );
  const [speed, setSpeed] = useState<'Standard' | 'Express'>(
    requestHandoff?.speed ?? initialDraft?.speed ?? 'Standard'
  );
  const [complexity, setComplexity] = useState<'Standard' | 'Complex'>(
    requestHandoff?.complexity ?? initialDraft?.complexity ?? 'Standard'
  );
  const [pageCount, setPageCount] = useState<number>(
    requestHandoff?.pageCount ?? initialDraft?.pageCount ?? 1
  );
  const [selectedAddonIds, setSelectedAddonIds] = useState<string[]>(() => {
    if (initialDraft?.selectedAddonIds && !requestHandoff) {
      return initialDraft.selectedAddonIds;
    }
    return [];
  });
  const [notes, setNotes] = useState<string>(
    requestHandoff?.notes ?? initialDraft?.notes ?? ''
  );

  // Option 2 (Describe with OHIS AI) state
  const [describeInput, setDescribeInput] = useState<string>(
    requestHandoff?.descriptionPrompt ?? initialDraft?.describeInput ?? ''
  );
  const [analyzingOhis, setAnalyzingOhis] = useState<boolean>(false);
  const [ohisResult, setOhisResult] = useState<OhisAssistResult | null>(null);
  const [ohisError, setOhisError] = useState<string | null>(null);
  const [handoffBanner, setHandoffBanner] = useState<string | null>(
    requestHandoff?.assistantSummary ?? null
  );

  const [files, setFiles] = useState<OrderFile[]>([]);
  const [rawFilesById, setRawFilesById] = useState<Record<string, File>>({});
  const [submitting, setSubmitting] = useState(false);
  const [pendingAutoSubmit, setPendingAutoSubmit] = useState(false);
  const [authPromptVisible, setAuthPromptVisible] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const autoAnalyzedRef = useRef<boolean>(false);

  const activeService = useMemo(
    () => activeServices.find((s) => s.id === serviceId) ?? activeServices[0],
    [activeServices, serviceId]
  );

  const serviceDefaults = useMemo(() => getServiceDefaults(activeService), [activeService]);

  const serviceTiers = useMemo(
    () => activeService.pricingTiers ?? [],
    [activeService.pricingTiers]
  );

  const selectedTier = useMemo(() => {
    if (serviceTiers.length === 0) return null;
    return (
      serviceTiers.find((t) => t.id === selectedTierId) ??
      serviceTiers.find((t) => t.isPopular) ??
      serviceTiers[0]
    );
  }, [serviceTiers, selectedTierId]);

  const selectedAddons = useMemo(
    () => activeService.addons.filter((a) => selectedAddonIds.includes(a.id)),
    [activeService.addons, selectedAddonIds]
  );

  const quoteEstimate = useMemo(
    () =>
      calculateClientQuoteEstimate({
        service: activeService,
        speed,
        complexity,
        pageCount,
        selectedAddons,
        selectedTier,
      }),
    [activeService, speed, complexity, pageCount, selectedAddons, selectedTier]
  );

  const filteredServices = useMemo(() => {
    if (categoryFilter === 'All') return activeServices;
    return activeServices.filter((s) => s.category === categoryFilter);
  }, [activeServices, categoryFilter]);

  // Persist draft cleanly in sessionStorage so signing in at final submit never loses inputs
  useEffect(() => {
    try {
      const payload: SavedDraft = {
        mode: entryMode,
        serviceId,
        tierId: selectedTier?.id,
        speed,
        complexity,
        pageCount,
        selectedAddonIds,
        notes,
        describeInput,
        step,
      };
      window.sessionStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }
  }, [
    entryMode,
    serviceId,
    selectedTier?.id,
    speed,
    complexity,
    pageCount,
    selectedAddonIds,
    notes,
    describeInput,
    step,
  ]);

  const runOhisAnalysis = useCallback(
    async (promptText: string, explicitServiceId?: string) => {
      const cleaned = promptText.trim();
      if (cleaned.length < 4) {
        setOhisError('Tell OHIS a little more about what you need (at least a few words).');
        return;
      }
      setOhisError(null);
      setAnalyzingOhis(true);
      try {
        const res = await fetch('/api/ohis-assist-request', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            description: cleaned,
            preferredServiceId: explicitServiceId,
          }),
        });
        const data = (await res.json().catch(() => ({}))) as Partial<OhisAssistResult> & {
          error?: string;
        };
        if (!res.ok || !data.matchedServiceId) {
          throw new Error(
            data.error ||
              'OHIS could not analyse your description right now. You can pick any service directly below.'
          );
        }

        const typed = data as OhisAssistResult;
        setOhisResult(typed);
        if (activeServices.some((s) => s.id === typed.matchedServiceId)) {
          setServiceId(typed.matchedServiceId);
          setSelectedAddonIds([]);
        }
        setSpeed(typed.recommendedSpeed || 'Standard');
        setComplexity(typed.recommendedComplexity || 'Standard');
        setPageCount(Math.max(1, typed.estimatedPageCount || 1));
        setNotes((prev) => (prev.trim().length >= 15 ? prev : typed.structuredBrief || cleaned));
      } catch (err) {
        setOhisError(
          err instanceof Error
            ? err.message
            : 'Could not reach OHIS right now. Please select a service manually or try again.'
        );
      } finally {
        setAnalyzingOhis(false);
      }
    },
    [activeServices]
  );

  // Consume one-time handoff from Homepage Search, Service Catalogue, Service Details, or OhisChatWidget
  useEffect(() => {
    if (!requestHandoff) return;
    if (requestHandoff.mode === 'describe') {
      setEntryMode('describe');
      if (requestHandoff.descriptionPrompt && !autoAnalyzedRef.current) {
        autoAnalyzedRef.current = true;
        setDescribeInput(requestHandoff.descriptionPrompt);
        void runOhisAnalysis(requestHandoff.descriptionPrompt, requestHandoff.serviceId);
      }
    } else if (requestHandoff.serviceId) {
      setEntryMode('browse');
      setServiceId(requestHandoff.serviceId);
      setSelectedAddonIds([]);
      setShowServicePicker(false);
    }
    if (requestHandoff.tierId) {
      setSelectedTierId(requestHandoff.tierId);
    }
    if (requestHandoff.assistantSummary) {
      setHandoffBanner(requestHandoff.assistantSummary);
    }
    clearRequestHandoff();
  }, [requestHandoff, clearRequestHandoff, runOhisAnalysis]);

  // Keep locked onto the clicked service whenever the user clicks a specific service card/button
  useEffect(() => {
    if (!requestPreselectedService || !selectedServiceId) return;
    if (!activeServices.some((s) => s.id === selectedServiceId)) return;
    setServiceId(selectedServiceId);
    setShowServicePicker(false);
  }, [requestPreselectedService, selectedServiceId, activeServices]);

  const handleServiceChange = (nextId: string) => {
    setServiceId(nextId);
    setSelectedAddonIds([]);
    const nextSvc = activeServices.find((s) => s.id === nextId);
    const nextTiers = nextSvc?.pricingTiers ?? [];
    setSelectedTierId(nextTiers.find((t) => t.isPopular)?.id ?? nextTiers[0]?.id ?? '');
    if (nextSvc && nextSvc.quoteMode !== 'Per-Page' && (nextSvc.perPagePrice ?? 0) === 0) {
      setPageCount(1);
    }
    setShowServicePicker(false);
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

  const appendQuestionPrompt = (question: string) => {
    setNotes((prev) => {
      const prefix = prev.trim() ? `${prev.trim()}\n\n` : '';
      return `${prefix}Re: ${question}\n- `;
    });
  };

  const goToReviewStep = () => {
    const finalNotes = notes.trim() || describeInput.trim();
    if (!finalNotes) {
      setErrorMsg('Please briefly describe your requirements before proceeding to review.');
      return;
    }
    if (!notes.trim() && describeInput.trim()) {
      setNotes(describeInput.trim());
    }
    setErrorMsg(null);
    setStep(2);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const executeFinalSubmit = useCallback(async () => {
    const finalNotes = notes.trim() || describeInput.trim();
    if (!finalNotes) {
      setErrorMsg('Please describe your requirements before submitting.');
      setStep(1);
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
        tierId: selectedTier?.id,
        speed,
        complexity,
        pageCount,
        addonIds: selectedAddonIds,
        notes: finalNotes,
        files,
        rawFiles,
      });
      try {
        window.sessionStorage.removeItem(DRAFT_STORAGE_KEY);
      } catch {
        // Ignore storage error
      }
      navigate(result.quoteId ? 'quotations' : 'order-tracking', { orderId: result.orderId });
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Could not submit your request. Please try again.'
      );
    } finally {
      setSubmitting(false);
      setPendingAutoSubmit(false);
    }
  }, [
    notes,
    describeInput,
    files,
    rawFilesById,
    submitServiceRequest,
    activeService.id,
    selectedTier?.id,
    speed,
    complexity,
    pageCount,
    selectedAddonIds,
    navigate,
  ]);

  // If the customer just finished signing in after clicking Final Submit, auto-complete their preserved submission
  useEffect(() => {
    if (!pendingAutoSubmit || submitting) return;
    if (!clerkConfigured || (isSignedIn && (!isLiveBackend || workspaceSynced))) {
      setAuthPromptVisible(false);
      void executeFinalSubmit();
    }
  }, [pendingAutoSubmit, submitting, clerkConfigured, isSignedIn, isLiveBackend, workspaceSynced, executeFinalSubmit]);

  const handleConfirmSubmitClick = () => {
    if (clerkConfigured && !isSignedIn) {
      setAuthPromptVisible(true);
      setPendingAutoSubmit(true);
      openSignIn();
      return;
    }
    void executeFinalSubmit();
  };

  const showPageCountControl =
    serviceDefaults.perPagePrice > 0 ||
    activeService.quoteMode === 'Per-Page' ||
    activeService.category.toLowerCase().includes('document') ||
    activeService.category.toLowerCase().includes('academic');

  const proposalModeMeta = {
    Automatic: {
      label: 'Automatic Quotation',
      tone: 'text-emerald-700',
      summary:
        'Straightforward OHIS Cyber Space service pricing — your formal quotation is issued instantly upon submission so you can proceed straight to checkout.',
    },
    'Requires Approval': {
      label: 'Quotation Requiring Approval',
      tone: 'text-[#00668A]',
      summary:
        'OHIS Cyber Space reviews your document volume or complexity against approved pricing rules and confirms your exact quotation before payment opens.',
    },
    'Owner-Managed': {
      label: 'Owner-Managed Quotation',
      tone: 'text-amber-800',
      summary:
        'Custom or technical scope — forwarded directly to the OHIS Cyber Space owner for careful scope assessment and tailored quotation.',
    },
  }[quoteEstimate.proposalMode];

  return (
    <div className="min-h-screen flex flex-col bg-[#DFF2FE] text-[#0B1F3A]">
      {/* Task Flow Header — Deep Blue */}
      <header className="bg-[#0B1F3A]/95 backdrop-blur-md border-b border-sky-400/20 sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-3.5 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-4">
          <button
            type="button"
            onClick={() =>
              step === 2 ? setStep(1) : navigate('service-details', { serviceId: activeService.id })
            }
            className="inline-flex items-center gap-1.5 sm:gap-2 text-xs sm:text-sm font-semibold text-sky-100 hover:text-[#7DD3FC] whitespace-nowrap shrink-0 py-2"
          >
            <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="sm:hidden">{step === 2 ? 'Edit' : 'Back'}</span>
            <span className="hidden sm:inline">{step === 2 ? 'Back to Edit' : 'Back to Service'}</span>
          </button>

          <button
            type="button"
            onClick={() => navigate('home')}
            className="flex items-center whitespace-nowrap shrink-0 min-w-0 group"
          >
            <BrandLogo surface="dark" size="sm" />
          </button>

          <div className="flex items-center gap-2 text-xs font-semibold text-[#7DD3FC] whitespace-nowrap shrink-0">
            <span className="tabular-nums">Step {step}/2</span>
            <span className="hidden md:inline text-sky-400/50">·</span>
            <span className="hidden md:inline text-sky-100/85">
              {step === 1 ? 'Configure Request' : 'Review & Submit'}
            </span>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl mx-auto w-full px-4 sm:px-6 py-8 sm:py-10">
        {/* Heading & Two Convenient Paths */}
        <div className="mb-8 flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#0369A1]">
              Service Request Workspace
            </p>
            <h1 className="mt-1 font-display text-3xl md:text-4xl font-bold text-[#0B1F3A] tracking-tight">
              {step === 1 ? 'Start Your Service Request' : 'Review & Confirm Your Request'}
            </h1>
            <p className="text-sm sm:text-base text-[#1E3A5F] mt-1.5 max-w-2xl">
              {step === 1
                ? 'Choose a service directly or describe what you need in ordinary language so OHIS can guide you. No account is required until you confirm final submission.'
                : 'Double-check your scope, quotation policy, attached files, and revision terms before submitting to OHIS Cyber Space.'}
            </p>
          </div>

          {step === 1 && (
            <div
              role="tablist"
              aria-label="Request entry path"
              className="grid grid-cols-2 sm:inline-flex rounded-xl bg-[#F2F9FF] border border-sky-300/85 p-1 w-full sm:w-auto shrink-0"
            >
              <button
                type="button"
                role="tab"
                aria-selected={entryMode === 'browse'}
                onClick={() => setEntryMode('browse')}
                className={`inline-flex items-center justify-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2.5 sm:py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
                  entryMode === 'browse'
                    ? 'bg-[#0B192C] text-white'
                    : 'text-slate-600 hover:text-[#0B192C]'
                }`}
              >
                <ClipboardList className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Browse Services</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={entryMode === 'describe'}
                onClick={() => setEntryMode('describe')}
                className={`inline-flex items-center justify-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2.5 sm:py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
                  entryMode === 'describe'
                    ? 'bg-[#00668A] text-white'
                    : 'text-slate-600 hover:text-[#00668A]'
                }`}
              >
                <OhisMark className="w-4 h-4 shrink-0" />
                <span>Ask OHIS</span>
              </button>
            </div>
          )}
        </div>

        {/* Context carried over from OHIS chat */}
        {handoffBanner && step === 1 && (
          <div className="mb-6 rounded-xl bg-[#F0F9FF] border border-sky-200 p-4 flex items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <MessageSquareText className="w-5 h-5 text-[#00668A] shrink-0 mt-0.5" aria-hidden="true" />
              <div className="text-sm text-slate-700 space-y-1">
                <p className="font-semibold text-[#0B192C]">
                  Conversation carried over from OHIS
                </p>
                <p className="leading-relaxed line-clamp-3">{handoffBanner}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setHandoffBanner(null)}
              className="text-xs font-semibold text-slate-500 hover:text-[#0B192C] shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Primary Column */}
          <div className="lg:col-span-8 flex flex-col gap-6">
            {step === 1 ? (
              <>
                {/* OPTION 2: DESCRIBE WHAT YOU NEED (OHIS AI GUIDED MATCHING) */}
                {entryMode === 'describe' && (
                  <section className="bg-white border border-sky-200/90 rounded-2xl p-6 md:p-7 space-y-4 shadow-[0_12px_32px_-24px_rgba(0,102,138,0.22)]">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h2 className="font-display text-xl font-bold text-[#0B192C] flex items-center gap-2.5">
                          <span className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-[#0B192C] text-[#38BDF8] shrink-0">
                            <OhisMark className="w-4 h-4" />
                          </span>
                          <span>Describe what you need in plain language</span>
                        </h2>
                        <p className="text-sm text-slate-600 mt-1">
                          For example: “I need help registering for JAMB this week” or “Format my 42-page final-year project in APA style.” OHIS will match the right OHIS Cyber Space service, checklist, and rule-bound estimate.
                        </p>
                      </div>
                    </div>

                    <textarea
                      rows={3}
                      value={describeInput}
                      onChange={(e) => {
                        setDescribeInput(e.target.value);
                        if (ohisError) setOhisError(null);
                      }}
                      placeholder="Explain your goal, deadline, document count, or any requirements..."
                      className="w-full px-4 py-3 rounded-xl bg-[#F8FAFC] border border-slate-200 text-sm text-[#0F172A] placeholder:text-slate-400 focus:bg-white focus:border-[#00668A] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]/30"
                    />

                    {ohisError && (
                      <div className="rounded-lg bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs text-amber-900 flex items-start gap-2">
                        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" aria-hidden="true" />
                        <span>{ohisError}</span>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <span className="text-xs text-slate-500">
                        OHIS strictly uses OHIS Cyber Space approved pricing rules — never invented quotes.
                      </span>
                      <button
                        type="button"
                        disabled={analyzingOhis || !describeInput.trim()}
                        onClick={() => void runOhisAnalysis(describeInput)}
                        className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-[10px] bg-[#00668A] text-white text-sm font-semibold hover:bg-[#00516E] disabled:opacity-50 transition-colors"
                      >
                        {analyzingOhis ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                            <span>OHIS is matching...</span>
                          </>
                        ) : (
                          <>
                            <OhisMark className="w-4 h-4" />
                            <span>Match Service &amp; Requirements</span>
                          </>
                        )}
                      </button>
                    </div>

                    {ohisResult && (
                      <div className="mt-2 rounded-xl bg-[#F0F9FF] border border-sky-200 p-4 sm:p-5 space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-sky-200/80">
                          <div>
                            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#00668A]">
                              OHIS Recommended Service
                            </p>
                            <p className="font-display text-lg font-bold text-[#0B192C]">
                              {ohisResult.matchedServiceName}
                            </p>
                          </div>
                          <span className="text-xs font-semibold text-[#00668A] font-mono tabular-nums">
                            {ohisResult.quotation.proposalMode} · Est.{' '}
                            {formatNaira(ohisResult.quotation.total)}
                          </span>
                        </div>

                        <p className="text-sm text-slate-700 leading-relaxed">
                          {ohisResult.assistantGuidance}
                        </p>

                        {ohisResult.followUpQuestions.length > 0 && (
                          <div className="space-y-2">
                            <p className="text-xs font-semibold text-[#0B192C]">
                              Helpful details to include in your brief (click any to answer below):
                            </p>
                            <div className="flex flex-col gap-1.5">
                              {ohisResult.followUpQuestions.map((q) => (
                                <button
                                  key={q}
                                  type="button"
                                  onClick={() => appendQuestionPrompt(q)}
                                  className="text-left text-xs px-3 py-2 rounded-lg bg-white border border-sky-200 text-slate-700 hover:border-[#00668A] hover:text-[#00668A] transition-colors"
                                >
                                  + {q}
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </section>
                )}

                {/* OPTION 1: FOCUSED SELECTED SERVICE BANNER OR EXPANDED SERVICE PICKER */}
                {entryMode === 'browse' && (
                  showServicePicker ? (
                    <section className="bg-white border border-slate-200/90 rounded-2xl p-6 md:p-7 space-y-4">
                      <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-3">
                        <div className="flex items-center justify-between gap-3 w-full sm:w-auto">
                          <h2 className="font-display text-xl font-bold text-[#0B192C]">
                            Choose Your Service
                          </h2>
                          {activeService && (
                            <button
                              type="button"
                              onClick={() => setShowServicePicker(false)}
                              className="text-xs font-semibold text-[#00668A] hover:underline whitespace-nowrap"
                            >
                              Keep {activeService.name}
                            </button>
                          )}
                        </div>
                        <div className="flex overflow-x-auto sm:flex-wrap gap-1.5 pb-1 sm:pb-0 ohis-no-scrollbar w-full sm:w-auto">
                          {categories.map((cat) => (
                            <button
                              key={cat}
                              type="button"
                              onClick={() => setCategoryFilter(cat)}
                              className={`px-3 py-2 sm:py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                                categoryFilter === cat
                                  ? 'bg-[#0B192C] text-white'
                                  : 'bg-slate-100 text-slate-600 hover:bg-sky-50 hover:text-[#00668A]'
                              }`}
                            >
                              {cat}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {filteredServices.map((srv) => {
                          const isSelected = srv.id === activeService.id;
                          const modeLabel = resolveServiceProposalMode(srv, 'Standard', 1);
                          return (
                            <button
                              key={srv.id}
                              type="button"
                              onClick={() => handleServiceChange(srv.id)}
                              className={`text-left p-4 rounded-xl border transition-all flex items-start gap-3 ${
                                isSelected
                                  ? 'border-[#00668A] bg-[#F0F9FF] ring-2 ring-[#38BDF8]/30'
                                  : 'border-slate-200 bg-white hover:border-sky-300 hover:bg-[#F8FCFF]'
                              }`}
                            >
                              {srv.imageUrl ? (
                                <img
                                  src={srv.imageUrl}
                                  alt={srv.name}
                                  referrerPolicy="no-referrer"
                                  className="w-12 h-12 rounded-lg object-cover border border-sky-200 shrink-0"
                                />
                              ) : (
                                <span className="inline-flex items-center justify-center w-10 h-10 rounded-lg bg-[#0B1F3A] text-[#38BDF8] shrink-0">
                                  <ServiceIcon iconKey={srv.iconKey} className="w-4 h-4" />
                                </span>
                              )}
                              <div className="min-w-0 flex-1">
                                <div className="flex items-start justify-between gap-2">
                                  <span className="font-display text-base font-bold text-[#0B192C] leading-snug">
                                    {srv.name}
                                  </span>
                                  <span className="font-mono text-xs font-semibold text-[#00668A] tabular-nums shrink-0">
                                    {formatNaira(srv.basePrice)}
                                  </span>
                                </div>
                                <p className="text-xs text-slate-600 mt-1 line-clamp-2">
                                  {srv.shortSubtitle}
                                </p>
                                <div className="mt-2 flex items-center justify-between gap-2 text-[11px] font-medium text-slate-500">
                                  <span>
                                    {(srv.pricingTiers?.length ?? 0) > 0
                                      ? `${srv.pricingTiers!.length} packages · ${srv.turnaround}`
                                      : srv.turnaround}
                                  </span>
                                  <span className="text-[#00668A]">{modeLabel}</span>
                                </div>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </section>
                  ) : (
                    <section className="bg-white border border-sky-300/90 rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-[0_12px_28px_-24px_rgba(11,31,58,0.22)]">
                      <div className="flex items-start sm:items-center gap-4 min-w-0">
                        {activeService.imageUrl ? (
                          <img
                            src={activeService.imageUrl}
                            alt={activeService.name}
                            referrerPolicy="no-referrer"
                            className="w-16 h-16 rounded-xl object-cover border border-sky-200 shrink-0"
                          />
                        ) : (
                          <span className="inline-flex items-center justify-center w-14 h-14 rounded-xl bg-[#0B1F3A] text-[#38BDF8] shrink-0">
                            <ServiceIcon iconKey={activeService.iconKey} className="w-6 h-6" />
                          </span>
                        )}
                        <div className="min-w-0">
                          <p className="text-[11px] font-semibold text-[#0369A1]">
                            Selected Service · {activeService.category}
                          </p>
                          <h2 className="font-display text-xl sm:text-2xl font-bold text-[#0B192C] leading-snug">
                            {activeService.name}
                          </h2>
                          <p className="text-xs text-slate-600 mt-0.5 line-clamp-2">
                            {activeService.shortSubtitle} ·{' '}
                            <span className="font-mono font-semibold text-[#00668A] tabular-nums">
                              From {formatNaira(activeService.basePrice)}
                            </span>{' '}
                            · {activeService.turnaround}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowServicePicker(true)}
                        className="self-start sm:self-center px-3.5 py-2 rounded-lg border border-sky-300 bg-[#F2F9FF] text-xs font-semibold text-[#0B1F3A] hover:border-[#0B1F3A] transition-colors whitespace-nowrap shrink-0"
                      >
                        Change Service
                      </button>
                    </section>
                  )
                )}

                {/* CONFIGURE OPTIONS, BRIEF & DOCUMENTS */}
                <section className="bg-white border border-slate-200/90 rounded-2xl p-6 md:p-7 flex flex-col gap-6">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                    <div>
                      <h2 className="font-display text-xl font-bold text-[#0B192C]">
                        {entryMode === 'browse'
                          ? 'Scope, Instructions & File Upload'
                          : 'Confirm Matched Service & Scope'}
                      </h2>
                      <p className="text-xs text-slate-500 mt-0.5">
                        For: <strong className="text-[#0B192C]">{activeService.name}</strong>
                      </p>
                    </div>
                    {entryMode === 'describe' && (
                      <select
                        aria-label="Switch matched service"
                        value={serviceId}
                        onChange={(e) => handleServiceChange(e.target.value)}
                        className="px-3 py-1.5 rounded-lg bg-[#F8FAFC] border border-slate-200 text-xs font-semibold text-[#0B192C] focus:border-[#00668A] focus:outline-none"
                      >
                        {activeServices.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name} ({formatNaira(s.basePrice)})
                          </option>
                        ))}
                      </select>
                    )}
                  </div>

                  {/* Optional Multi-Tier Package Selector */}
                  {serviceTiers.length > 0 && (
                    <div className="space-y-2.5">
                      <span className="text-xs font-semibold text-[#0B192C]">
                        Choose Package Tier
                      </span>
                      <div
                        className={`grid grid-cols-1 ${
                          serviceTiers.length === 2
                            ? 'sm:grid-cols-2'
                            : 'sm:grid-cols-2 md:grid-cols-3'
                        } gap-3`}
                      >
                        {serviceTiers.map((tier) => {
                          const active = selectedTier?.id === tier.id;
                          return (
                            <button
                              key={tier.id}
                              type="button"
                              onClick={() => setSelectedTierId(tier.id)}
                              className={`text-left p-4 rounded-xl border transition-all flex flex-col justify-between gap-2 ${
                                active
                                  ? 'border-[#00668A] bg-[#F0F9FF] ring-2 ring-[#38BDF8]/30'
                                  : 'border-slate-200 bg-white hover:border-sky-300'
                              }`}
                            >
                              <div className="space-y-1">
                                <div className="flex items-baseline justify-between gap-2">
                                  <span className="text-sm font-bold text-[#0B192C]">
                                    {tier.name}
                                    {tier.isPopular && (
                                      <span className="ml-1.5 text-[11px] font-semibold text-[#00668A]">
                                        · Popular
                                      </span>
                                    )}
                                  </span>
                                  <span className="font-mono text-xs font-bold text-[#00668A] tabular-nums shrink-0">
                                    {formatNaira(tier.price)}
                                  </span>
                                </div>
                                {tier.summary && (
                                  <p className="text-xs text-slate-600 leading-snug">
                                    {tier.summary}
                                  </p>
                                )}
                                {(tier.features?.length ?? 0) > 0 && (
                                  <p className="text-[11px] text-slate-500 pt-1">
                                    {tier.features!.slice(0, 3).join(' · ')}
                                  </p>
                                )}
                              </div>
                              <p className="text-[11px] text-slate-500">
                                {tier.turnaround || activeService.turnaround}
                              </p>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Scope Complexity & Document Volume */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <span className="text-xs font-semibold text-[#0B192C]">Scope Complexity</span>
                      <div className="grid grid-cols-2 gap-2.5">
                        {(['Standard', 'Complex'] as const).map((tier) => (
                          <button
                            key={tier}
                            type="button"
                            onClick={() => setComplexity(tier)}
                            className={`p-3 rounded-xl border text-left transition-colors ${
                              complexity === tier
                                ? 'border-[#00668A] bg-[#F0F9FF]'
                                : 'border-slate-200 bg-white hover:border-sky-300'
                            }`}
                          >
                            <p className="text-sm font-semibold text-[#0B192C]">{tier}</p>
                            <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                              {tier === 'Standard'
                                ? 'Standard brief'
                                : serviceDefaults.complexSurcharge > 0
                                ? `+${formatNaira(serviceDefaults.complexSurcharge)} · Review`
                                : 'Owner review'}
                            </p>
                          </button>
                        ))}
                      </div>
                    </div>

                    {showPageCountControl && (
                      <label className="space-y-2 block">
                        <span className="text-xs font-semibold text-[#0B192C]">
                          Document / Page Count
                        </span>
                        <div className="flex items-center gap-3">
                          <input
                            type="number"
                            min={1}
                            max={500}
                            value={pageCount}
                            onChange={(e) =>
                              setPageCount(Math.max(1, Math.min(500, Number(e.target.value) || 1)))
                            }
                            className="w-28 px-3.5 py-2.5 rounded-xl bg-[#F8FAFC] border border-slate-200 text-sm font-mono font-semibold text-[#0B192C] focus:bg-white focus:border-[#00668A] focus:outline-none"
                          />
                          <span className="text-xs text-slate-500 leading-snug">
                            {serviceDefaults.perPagePrice > 0
                              ? `₦${serviceDefaults.perPagePrice.toLocaleString('en-NG')} per additional page beyond page 1.`
                              : 'Helps our specialist plan accurate formatting & delivery time.'}
                          </span>
                        </div>
                      </label>
                    )}
                  </div>

                  {/* Turnaround Speed */}
                  <div className="space-y-2">
                    <span className="text-xs font-semibold text-[#0B192C]">Turnaround Speed</span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <label
                        className={`flex items-center gap-3 p-4 rounded-xl border cursor-pointer transition-colors ${
                          speed === 'Standard'
                            ? 'border-[#00668A] bg-[#F0F9FF]'
                            : 'border-slate-200 bg-white hover:border-sky-300'
                        }`}
                      >
                        <input
                          type="radio"
                          name="speed"
                          checked={speed === 'Standard'}
                          onChange={() => setSpeed('Standard')}
                          className="accent-[#00668A] shrink-0"
                        />
                        <div>
                          <p className="text-sm font-semibold text-[#0B192C]">
                            Standard ({activeService.turnaround})
                          </p>
                          <p className="text-xs text-slate-500">Included in base price</p>
                        </div>
                      </label>

                      <label
                        className={`flex items-center gap-3 p-4 rounded-xl border cursor-pointer transition-colors ${
                          speed === 'Express'
                            ? 'border-[#00668A] bg-[#F0F9FF]'
                            : 'border-slate-200 bg-white hover:border-sky-300'
                        }`}
                      >
                        <input
                          type="radio"
                          name="speed"
                          checked={speed === 'Express'}
                          onChange={() => setSpeed('Express')}
                          className="accent-[#00668A] shrink-0"
                        />
                        <div>
                          <p className="text-sm font-semibold text-[#0B192C]">
                            {activeService.expressLabel}
                          </p>
                          <p className="text-xs text-slate-500 tabular-nums">
                            +{formatNaira(activeService.expressFee)} urgency fee
                          </p>
                        </div>
                      </label>
                    </div>
                  </div>

                  {/* Optional Add-ons */}
                  {activeService.addons.length > 0 && (
                    <div className="space-y-2.5">
                      <span className="text-xs font-semibold text-[#0B192C]">Optional Add-ons</span>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {activeService.addons.map((addon) => (
                          <label
                            key={addon.id}
                            className={`flex items-center gap-3 p-3 rounded-xl border cursor-pointer text-sm transition-colors ${
                              selectedAddonIds.includes(addon.id)
                                ? 'border-[#00668A] bg-[#F0F9FF]'
                                : 'border-slate-200 bg-white hover:border-sky-200'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={selectedAddonIds.includes(addon.id)}
                              onChange={() => toggleAddon(addon.id)}
                              className="accent-[#00668A] w-4 h-4 rounded shrink-0"
                            />
                            <span className="text-[#0F172A]">
                              {addon.label}{' '}
                              <span className="text-slate-500 tabular-nums text-xs">
                                (+{formatNaira(addon.price)})
                              </span>
                            </span>
                          </label>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Required Documents Checklist */}
                  {(() => {
                    const docs = resolveDisplayServiceContent(activeService).requiredDocs;
                    if (docs.length === 0) return null;
                    return (
                      <div className="rounded-xl bg-[#F8FAFC] border border-slate-200/80 p-4 space-y-2">
                        <p className="text-xs font-semibold text-[#0B192C] flex items-center gap-1.5">
                          <CheckCircle2 className="w-4 h-4 text-[#00668A]" aria-hidden="true" />
                          <span>Required documents for {activeService.name}</span>
                        </p>
                        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs text-slate-600">
                          {docs.map((doc) => (
                            <li key={doc} className="flex items-start gap-2">
                              <span className="text-[#00668A] font-bold">·</span>
                              <span>{doc}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    );
                  })()}

                  {/* Project Brief */}
                  <label className="flex flex-col gap-1.5">
                    <span className="text-xs font-semibold text-[#0B192C]">
                      Project Instructions &amp; Requirements *
                    </span>
                    <textarea
                      rows={4}
                      value={notes}
                      onChange={(e) => {
                        setNotes(e.target.value);
                        if (errorMsg) setErrorMsg(null);
                      }}
                      placeholder="Share exact instructions, target deadlines, formatting style, or portal details..."
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 text-sm text-[#0F172A] placeholder:text-slate-400 focus:border-[#00668A] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]/30"
                    />
                  </label>

                  {/* File Upload Dropzone */}
                  <div className="space-y-3">
                    <div className="border-2 border-dashed border-sky-200 rounded-xl p-6 bg-[#F8FBFE] flex flex-col items-center text-center gap-2">
                      <span className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-[#E0F2FE] text-[#00668A]">
                        <CloudUpload className="w-5 h-5" aria-hidden="true" />
                      </span>
                      <p className="text-sm font-semibold text-[#0B192C]">
                        Attach supporting documents (optional now — you can add more later)
                      </p>
                      <p className="text-xs text-slate-500">
                        PDF, DOCX, XLSX, JPG, PNG, or ZIP up to 25 MB each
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
                        className="mt-1 px-4 py-2 rounded-[10px] bg-white border border-slate-300 text-sm font-semibold text-[#0B192C] hover:border-[#00668A] hover:text-[#00668A] transition-colors"
                      >
                        Choose Files
                      </button>
                    </div>

                    {files.length > 0 && (
                      <div className="flex flex-col gap-2">
                        {files.map((file) => (
                          <div
                            key={file.id}
                            className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#F0F9FF] border border-sky-200"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <FileText className="w-4 h-4 text-[#00668A] shrink-0" aria-hidden="true" />
                              <span className="text-sm text-[#0B192C] font-medium truncate">
                                {file.name}
                              </span>
                              <span className="text-xs text-slate-500 tabular-nums shrink-0">
                                ({file.sizeLabel})
                              </span>
                            </div>
                            <button
                              type="button"
                              aria-label={`Remove ${file.name}`}
                              onClick={() => removeFile(file.id)}
                              className="text-slate-500 hover:text-red-600 shrink-0 p-1"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {errorMsg && (
                    <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-xs font-medium text-red-700 flex items-start gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                      <span>{errorMsg}</span>
                    </div>
                  )}

                  <div className="border-t border-slate-100 pt-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <p className="text-xs text-slate-500">
                      Next: Review your itemized quotation mode &amp; revision policy before submitting.
                    </p>
                    <button
                      type="button"
                      onClick={goToReviewStep}
                      className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-[10px] bg-[#0B192C] text-white text-sm font-semibold whitespace-nowrap hover:bg-[#00668A] transition-colors"
                    >
                      <span>Continue to Review</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </section>
              </>
            ) : (
              /* STEP 2: REVIEW & SUBMIT (SIGN-IN ONLY HERE) */
              <section className="bg-white border border-slate-200/90 rounded-2xl p-6 md:p-8 flex flex-col gap-6">
                <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-slate-100">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-[#00668A]">
                      Order Summary
                    </p>
                    <h2 className="font-display text-2xl font-bold text-[#0B192C] mt-0.5">
                      {activeService.name}
                      {selectedTier ? ` — ${selectedTier.name}` : ''}
                    </h2>
                    <p className="text-xs text-slate-500 mt-1">
                      {activeService.category}
                      {selectedTier ? ` · ${selectedTier.name} Package` : ''} · {complexity} Scope ·{' '}
                      {speed} Turnaround
                      {pageCount > 1 ? ` · ${pageCount} Pages` : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="text-xs font-semibold text-[#00668A] hover:underline"
                  >
                    Edit details
                  </button>
                </div>

                {/* Quotation Mode Explanation */}
                <div className="rounded-xl bg-[#F0F9FF] border border-sky-200 p-4 space-y-1.5">
                  <p className={`text-xs font-bold uppercase tracking-wider ${proposalModeMeta.tone}`}>
                    {proposalModeMeta.label}
                  </p>
                  <p className="text-sm text-slate-700 leading-relaxed">
                    {proposalModeMeta.summary}
                  </p>
                </div>

                {/* Instructions & Files Recap */}
                <div className="space-y-4">
                  <div>
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Your Instructions
                    </h3>
                    <p className="mt-1.5 text-sm text-[#0F172A] leading-relaxed whitespace-pre-wrap rounded-xl bg-[#F8FAFC] border border-slate-200/80 p-4">
                      {notes}
                    </p>
                  </div>

                  <div>
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Attached Documents ({files.length})
                    </h3>
                    {files.length > 0 ? (
                      <ul className="mt-1.5 space-y-1.5">
                        {files.map((f) => (
                          <li
                            key={f.id}
                            className="flex items-center gap-2 text-sm text-[#0B192C] bg-[#F8FAFC] border border-slate-200/80 px-3.5 py-2 rounded-lg"
                          >
                            <FileText className="w-4 h-4 text-[#00668A] shrink-0" aria-hidden="true" />
                            <span className="truncate">{f.name}</span>
                            <span className="text-xs text-slate-500 tabular-nums ml-auto">
                              {f.sizeLabel}
                            </span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="mt-1 text-xs text-slate-500">
                        No files attached yet — you can upload files anytime inside your order page or My Files vault.
                      </p>
                    )}
                  </div>

                  {/* Revision & Deposit Terms */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <div className="rounded-xl border border-slate-200 p-4 space-y-1">
                      <p className="text-xs font-semibold text-[#0B192C] flex items-center gap-1.5">
                        <RefreshCw className="w-3.5 h-3.5 text-[#00668A]" aria-hidden="true" />
                        <span>Revision Policy ({quoteEstimate.includedRevisions} rounds)</span>
                      </p>
                      <p className="text-xs text-slate-600 leading-relaxed">
                        {quoteEstimate.revisionPolicy}
                      </p>
                    </div>

                    <div className="rounded-xl border border-slate-200 p-4 space-y-1">
                      <p className="text-xs font-semibold text-[#0B192C] flex items-center gap-1.5">
                        <ShieldCheck className="w-3.5 h-3.5 text-[#00668A]" aria-hidden="true" />
                        <span>Payment Terms</span>
                      </p>
                      <p className="text-xs text-slate-600 leading-relaxed">
                        {quoteEstimate.depositEligible && quoteEstimate.depositAmount
                          ? `Deposit option available (${quoteEstimate.depositPercent}% upfront = ${formatNaira(
                              quoteEstimate.depositAmount
                            )}) or full Paystack payment after quotation approval.`
                          : 'Paid securely via Paystack only after you review and approve the issued quotation.'}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Inline Sign-In Gate Prompt if Visitor Not Yet Signed In */}
                {clerkConfigured && !isSignedIn && (
                  <div className="rounded-xl bg-[#0B192C] text-white p-5 space-y-3">
                    <div className="flex items-start gap-3">
                      <Lock className="w-5 h-5 text-[#38BDF8] shrink-0 mt-0.5" aria-hidden="true" />
                      <div className="space-y-1">
                        <p className="font-display text-base font-bold">
                          Sign in or create a free account to submit
                        </p>
                        <p className="text-xs text-slate-300 leading-relaxed">
                          Your request details and files are safely preserved. Creating your OHIS Cyber Space account keeps your order tracking, files, receipts, and messages private.
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2.5 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setPendingAutoSubmit(true);
                          openSignIn();
                        }}
                        className="px-4 py-2 rounded-lg bg-[#38BDF8] text-[#0B192C] text-xs font-bold hover:bg-sky-300 transition-colors"
                      >
                        Sign In &amp; Submit
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setPendingAutoSubmit(true);
                          openSignUp();
                        }}
                        className="px-4 py-2 rounded-lg bg-white/10 text-white border border-white/20 text-xs font-semibold hover:bg-white/20 transition-colors"
                      >
                        Create Free Account
                      </button>
                    </div>
                    {authPromptVisible && (
                      <p className="text-[11px] text-sky-200">
                        Complete sign-in in the dialog — your request will submit automatically right after.
                      </p>
                    )}
                  </div>
                )}

                {errorMsg && (
                  <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-xs font-medium text-red-700 flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                <div className="border-t border-slate-100 pt-5 flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-4">
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="inline-flex items-center justify-center sm:justify-start gap-1.5 text-sm font-semibold text-slate-600 hover:text-[#0B192C] py-2 sm:py-0"
                  >
                    <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                    <span>Back to Edit</span>
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={handleConfirmSubmitClick}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 sm:px-7 py-3.5 rounded-[10px] bg-[#00668A] text-white text-sm font-semibold whitespace-nowrap hover:bg-[#00516E] disabled:opacity-55 transition-colors"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                        <span>Submitting &amp; Uploading...</span>
                      </>
                    ) : (
                      <>
                        <span>
                          {clerkConfigured && !isSignedIn
                            ? 'Sign In & Submit Request'
                            : quoteEstimate.isInstantQuote
                            ? 'Confirm & Generate Quotation'
                            : 'Submit for OHIS Cyber Space Quote'}
                        </span>
                        <ArrowRight className="w-4 h-4" aria-hidden="true" />
                      </>
                    )}
                  </button>
                </div>
              </section>
            )}
          </div>

          {/* Right Sidebar — Rule-Bound Live Quotation Breakdown & Human Support */}
          <aside className="lg:col-span-4 flex flex-col gap-5 lg:sticky lg:top-24">
            <div className="bg-white border border-slate-200/90 rounded-2xl p-6 flex flex-col gap-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#0B192C]">
                    Quotation Summary
                  </h2>
                  <p className={`text-xs font-semibold mt-0.5 ${proposalModeMeta.tone}`}>
                    {proposalModeMeta.label}
                  </p>
                </div>
                <span className="font-mono text-[11px] font-semibold text-slate-500 uppercase">
                  {selectedTier?.turnaround || activeService.turnaround}
                </span>
              </div>

              <div className="flex flex-col gap-2.5 text-sm pt-2 border-t border-slate-100">
                {quoteEstimate.lineItems.map((item) => (
                  <div key={item.label} className="flex justify-between gap-3">
                    <span className="text-slate-600">{item.label}</span>
                    <span className="font-mono tabular-nums text-[#0B192C] shrink-0">
                      {formatNaira(item.amount)}
                    </span>
                  </div>
                ))}

                <div className="flex justify-between pt-3 border-t border-slate-200 font-bold text-base">
                  <span className="text-[#0B192C]">
                    {quoteEstimate.isInstantQuote ? 'Total Quotation' : 'Estimated Total'}
                  </span>
                  <span className="font-mono tabular-nums text-[#00668A]">
                    {formatNaira(quoteEstimate.total)}
                  </span>
                </div>

                {quoteEstimate.depositEligible && quoteEstimate.depositAmount && (
                  <div className="flex justify-between text-xs text-slate-600 pt-1">
                    <span>Optional {quoteEstimate.depositPercent}% deposit</span>
                    <span className="font-mono tabular-nums font-semibold text-[#0B192C]">
                      {formatNaira(quoteEstimate.depositAmount)}
                    </span>
                  </div>
                )}
              </div>

              <div className="rounded-xl bg-[#F8FAFC] border border-slate-200/80 p-3.5 text-xs text-slate-600 space-y-1">
                <p className="font-semibold text-[#0B192C] flex items-center gap-1.5">
                  <Info className="w-3.5 h-3.5 text-[#00668A]" aria-hidden="true" />
                  <span>Revisions Included: {quoteEstimate.includedRevisions}</span>
                </p>
                <p className="leading-relaxed">{quoteEstimate.revisionPolicy}</p>
              </div>
            </div>

            <div className="bg-[#F0F9FF] border border-sky-200/90 rounded-2xl p-6 flex flex-col gap-3">
              <div className="flex items-center gap-2 text-[#00668A]">
                <Headset className="w-5 h-5" aria-hidden="true" />
                <h3 className="font-display text-base font-bold text-[#0B192C]">
                  Need Personal Guidance?
                </h3>
              </div>
              <p className="text-sm leading-relaxed text-slate-600">
                Unsure which package fits or have an unusual project? Switch to OHIS Describe mode or reach OHIS Cyber Space support directly.
              </p>
              <div className="flex flex-wrap gap-3 pt-1">
                {entryMode !== 'describe' && step === 1 && (
                  <button
                    type="button"
                    onClick={() => setEntryMode('describe')}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#00668A] hover:underline"
                  >
                    <OhisMark className="w-3.5 h-3.5" />
                    <span>Ask OHIS to Match</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() =>
                    openContactSupport({
                      topic: `Pre-Request Help: ${activeService.name}`,
                      ohisSummary: notes.trim() || describeInput.trim() || undefined,
                    })
                  }
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0B192C] hover:text-[#00668A] hover:underline"
                >
                  <span>Contact Human Support</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}
