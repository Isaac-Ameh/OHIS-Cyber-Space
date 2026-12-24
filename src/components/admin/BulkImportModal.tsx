import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardPaste,
  Download,
  FileSpreadsheet,
  Loader2,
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
  ServicePricingTier,
} from '../../data/types';

interface ParsedRow {
  rowKey: string;
  selected: boolean;
  category: string;
  name: string;
  quoteMode: QuoteMode;
  basePrice: number;
  perPagePrice: number;
  expressFee: number;
  turnaround: string;
  pricingTiers: ServicePricingTier[];
  addons: { label: string; price: number }[];
  error?: string;
}

interface BulkImportModalProps {
  existingCategories: ServiceCategoryItem[];
  existingServices: ServiceItem[];
  defaultCategory?: string;
  onClose: () => void;
  onImport: (
    rows: BulkImportServiceRow[],
    duplicateStrategy: 'skip' | 'update'
  ) => Promise<BulkImportSummary>;
}

const SAMPLE_PASTE_TEXT = `[Online Applications]
JAMB Direct Entry Registration | 4000 | Automatic | Same-Day | Express:1500
WAEC Result Checker & Slip | 2500 | Automatic | 2 Hours
NYSC Mobilisation & Call-Up | 4500 | Automatic | Same-Day | Express:1500

[Typing & Documents]
Document Typesetting | 1000 | Per-Page | 24h Turnaround | PerPage:200
Business Plan & Proposal | 15000 | Owner Quote | 3 Days | Tiers: Basic=15000, Standard=25000, Pro=45000

[NIN & Identity Services]
NIN Slip Reprint & Verification | 2000 | Automatic | Same-Day
BVN & NIN Linkage Support | 3000 | Automatic | Same-Day | Addons: Print-Ready PDF=500`;

const SAMPLE_CSV_CONTENT = `Category,Service Name,Quote Mode,Base Price,Per-Page Rate,Express Fee,Turnaround,Tiers,Add-ons
Online Applications,JAMB Direct Entry Registration,Automatic,4000,0,1500,Same-Day,,Passport Photo Cleanup=1000
Online Applications,WAEC Result Checker & Slip,Automatic,2500,0,500,2 Hours,,
Typing & Documents,Document Typesetting,Per-Page,1000,200,1000,24h Turnaround,,
Typing & Documents,Business Plan & Proposal,Owner Quote,15000,0,5000,3 Days,"Basic=15000; Standard=25000; Pro=45000",Pitch Deck Slides=7500
NIN & Identity Services,NIN Slip Reprint & Verification,Automatic,2000,0,500,Same-Day,,Laminated PDF Copy=500
`;

function parseMoney(raw: string): number {
  const cleaned = raw.replace(/[^0-9.]/g, '');
  if (!cleaned) return 0;
  const num = Number(cleaned);
  return Number.isFinite(num) ? Math.round(num) : 0;
}

function normalizeQuoteMode(raw: string): QuoteMode {
  const lower = raw.trim().toLowerCase();
  if (lower.includes('page')) return 'Per-Page';
  if (lower.includes('owner') || lower.includes('custom') || lower.includes('quote')) {
    return 'Owner Quote';
  }
  return 'Automatic';
}

function parseTiersSpec(raw: string): ServicePricingTier[] {
  if (!raw.trim()) return [];
  const parts = raw.split(/[;,]/).map((p) => p.trim()).filter(Boolean);
  const tiers: ServicePricingTier[] = [];
  parts.forEach((part, idx) => {
    const eq = part.indexOf('=');
    const colon = part.indexOf(':');
    const sep = eq > 0 ? eq : colon;
    if (sep <= 0) return;
    const name = part.slice(0, sep).trim();
    const price = parseMoney(part.slice(sep + 1));
    if (name && price >= 100) {
      tiers.push({
        id: `tier-imp-${Date.now()}-${idx}`,
        name,
        price,
        features: [],
        isPopular: idx === 1,
      });
    }
  });
  return tiers;
}

function parseAddonsSpec(raw: string): { label: string; price: number }[] {
  if (!raw.trim()) return [];
  const parts = raw.split(/[;,]/).map((p) => p.trim()).filter(Boolean);
  const addons: { label: string; price: number }[] = [];
  for (const part of parts) {
    const eq = part.indexOf('=');
    if (eq <= 0) continue;
    const label = part.slice(0, eq).trim();
    const price = parseMoney(part.slice(eq + 1));
    if (label && price >= 0) {
      addons.push({ label, price });
    }
  }
  return addons;
}

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function validateParsedRow(row: Omit<ParsedRow, 'error'>): ParsedRow {
  let error: string | undefined;
  if (row.category.trim().length < 2) {
    error = 'Missing category name';
  } else if (row.name.trim().length < 2) {
    error = 'Missing service name';
  } else if (!Number.isFinite(row.basePrice) || row.basePrice < 100) {
    error = 'Price must be at least ₦100';
  }
  return { ...row, error };
}

function parseQuickPaste(text: string, fallbackCategory: string): ParsedRow[] {
  const lines = text.split(/\r?\n/);
  const rows: ParsedRow[] = [];
  let currentCategory = fallbackCategory || 'General Services';

  lines.forEach((rawLine, idx) => {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) return;

    // Bracketed category header: [Category Name]
    const bracketMatch = line.match(/^\[([^\]]+)\]$/);
    if (bracketMatch) {
      currentCategory = bracketMatch[1].trim();
      return;
    }

    // Header ending with colon and no pipe/tab separator: Category Name:
    if (line.endsWith(':') && !line.includes('|') && !line.includes('\t') && line.length < 70) {
      currentCategory = line.slice(0, -1).trim();
      return;
    }

    // Split by pipe, tab, or dash-with-spaces
    const cells = line.includes('|')
      ? line.split('|').map((c) => c.trim())
      : line.includes('\t')
      ? line.split('\t').map((c) => c.trim())
      : line.split(/\s+-\s+/).map((c) => c.trim());

    if (cells.length < 2) {
      // Try trailing price extraction: "JAMB Registration 3500"
      const m = line.match(/^(.+?)\s+₦?([\d,]+)$/);
      if (m) {
        const name = m[1].trim();
        const price = parseMoney(m[2]);
        rows.push(
          validateParsedRow({
            rowKey: `paste-${idx}-${Date.now()}`,
            selected: true,
            category: currentCategory,
            name,
            quoteMode: 'Automatic',
            basePrice: price,
            perPagePrice: 0,
            expressFee: 0,
            turnaround: '24h Turnaround',
            pricingTiers: [],
            addons: [],
          })
        );
      }
      return;
    }

    const name = cells[0];
    let basePrice = parseMoney(cells[1]);
    let quoteMode: QuoteMode = cells[2] ? normalizeQuoteMode(cells[2]) : 'Automatic';
    let turnaround = cells[3] && !cells[3].includes(':') ? cells[3] : '24h Turnaround';
    let perPagePrice = 0;
    let expressFee = 0;
    let pricingTiers: ServicePricingTier[] = [];
    let addons: { label: string; price: number }[] = [];

    for (let c = 2; c < cells.length; c += 1) {
      const token = cells[c];
      const lower = token.toLowerCase();
      if (lower.startsWith('express:')) {
        expressFee = parseMoney(token.slice(8));
      } else if (lower.startsWith('perpage:') || lower.startsWith('per-page:')) {
        perPagePrice = parseMoney(token.slice(token.indexOf(':') + 1));
        if (perPagePrice > 0) quoteMode = 'Per-Page';
      } else if (lower.startsWith('tiers:') || lower.startsWith('packages:')) {
        pricingTiers = parseTiersSpec(token.slice(token.indexOf(':') + 1));
      } else if (lower.startsWith('addons:') || lower.startsWith('add-ons:')) {
        addons = parseAddonsSpec(token.slice(token.indexOf(':') + 1));
      }
    }

    if (basePrice < 100 && pricingTiers.length > 0) {
      basePrice = Math.min(...pricingTiers.map((t) => t.price));
    }

    rows.push(
      validateParsedRow({
        rowKey: `paste-${idx}-${Date.now()}`,
        selected: true,
        category: currentCategory,
        name,
        quoteMode,
        basePrice,
        perPagePrice,
        expressFee,
        turnaround,
        pricingTiers,
        addons,
      })
    );
  });

  return rows;
}

function parseCsvText(csv: string, fallbackCategory: string): ParsedRow[] {
  const lines = csv
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return [];

  const firstCells = parseCsvLine(lines[0]).map((c) => c.toLowerCase());
  const hasHeader =
    firstCells.some((c) => c.includes('category') || c.includes('service') || c.includes('price'));

  const startIdx = hasHeader ? 1 : 0;
  const rows: ParsedRow[] = [];

  for (let i = startIdx; i < lines.length; i += 1) {
    const cols = parseCsvLine(lines[i]);
    if (cols.length < 2) continue;

    const category = cols[0] || fallbackCategory || 'General Services';
    const name = cols[1] || '';
    const quoteMode = cols[2] ? normalizeQuoteMode(cols[2]) : 'Automatic';
    let basePrice = parseMoney(cols[3] || '');
    const perPagePrice = parseMoney(cols[4] || '');
    const expressFee = parseMoney(cols[5] || '');
    const turnaround = cols[6] || '24h Turnaround';
    const pricingTiers = parseTiersSpec(cols[7] || '');
    const addons = parseAddonsSpec(cols[8] || '');

    if (basePrice < 100 && pricingTiers.length > 0) {
      basePrice = Math.min(...pricingTiers.map((t) => t.price));
    }

    rows.push(
      validateParsedRow({
        rowKey: `csv-${i}-${Date.now()}`,
        selected: true,
        category,
        name,
        quoteMode,
        basePrice,
        perPagePrice,
        expressFee,
        turnaround,
        pricingTiers,
        addons,
      })
    );
  }

  return rows;
}

export function BulkImportModal({
  existingCategories,
  existingServices,
  defaultCategory,
  onClose,
  onImport,
}: BulkImportModalProps) {
  const [inputMode, setInputMode] = useState<'paste' | 'csv'>('paste');
  const [step, setStep] = useState<'input' | 'preview'>('input');
  const [pasteText, setPasteText] = useState('');
  const [csvFileName, setCsvFileName] = useState<string | null>(null);
  const [parsedRows, setParsedRows] = useState<ParsedRow[]>([]);
  const [duplicateStrategy, setDuplicateStrategy] = useState<'skip' | 'update'>('update');
  const [parseError, setParseError] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const existingCatNamesLower = useMemo(
    () => new Set(existingCategories.map((c) => c.name.trim().toLowerCase())),
    [existingCategories]
  );

  const existingServiceKeys = useMemo(
    () =>
      new Set(
        existingServices.map(
          (s) => `${s.category.trim().toLowerCase()}::${s.name.trim().toLowerCase()}`
        )
      ),
    [existingServices]
  );

  const previewStats = useMemo(() => {
    const selectedRows = parsedRows.filter((r) => r.selected);
    const validRows = selectedRows.filter((r) => !r.error);
    const invalidCount = selectedRows.length - validRows.length;
    const newCats = new Set<string>();
    let duplicates = 0;

    for (const r of validRows) {
      const catLower = r.category.trim().toLowerCase();
      if (!existingCatNamesLower.has(catLower)) {
        newCats.add(r.category.trim());
      }
      const key = `${catLower}::${r.name.trim().toLowerCase()}`;
      if (existingServiceKeys.has(key)) {
        duplicates += 1;
      }
    }

    return {
      totalSelected: selectedRows.length,
      validCount: validRows.length,
      invalidCount,
      newCategoriesCount: newCats.size,
      newCategoriesList: Array.from(newCats),
      duplicatesCount: duplicates,
    };
  }, [parsedRows, existingCatNamesLower, existingServiceKeys]);

  const handleParsePaste = () => {
    const rows = parseQuickPaste(pasteText, defaultCategory || existingCategories[0]?.name || 'General Services');
    if (rows.length === 0) {
      setParseError('No service lines detected. Follow the format: Service Name | Price | Mode | Turnaround');
      return;
    }
    if (rows.length > 200) {
      setParseError('Please import up to 200 services at a time.');
      return;
    }
    setParseError(null);
    setParsedRows(rows);
    setStep('preview');
  };

  const handleCsvUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCsvFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      const content = String(reader.result || '');
      const rows = parseCsvText(content, defaultCategory || existingCategories[0]?.name || 'General Services');
      if (rows.length === 0) {
        setParseError('Could not read any rows from that CSV file. Download the template to check column order.');
        return;
      }
      if (rows.length > 200) {
        setParseError('Maximum 200 rows per CSV import. Please split larger files.');
        return;
      }
      setParseError(null);
      setParsedRows(rows);
      setStep('preview');
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleDownloadTemplate = () => {
    const blob = new Blob([SAMPLE_CSV_CONTENT], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'ohis-cyber-space-catalogue-template.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const updateRowField = (
    rowKey: string,
    field: 'category' | 'name' | 'basePrice' | 'quoteMode' | 'turnaround' | 'selected',
    value: string | number | boolean
  ) => {
    setParsedRows((prev) =>
      prev.map((row) => {
        if (row.rowKey !== rowKey) return row;
        const next = { ...row, [field]: value };
        return validateParsedRow(next);
      })
    );
  };

  const removeRow = (rowKey: string) => {
    setParsedRows((prev) => prev.filter((r) => r.rowKey !== rowKey));
  };

  const handleConfirmImport = async () => {
    const validRows = parsedRows.filter((r) => r.selected && !r.error);
    if (validRows.length === 0) return;

    setImporting(true);
    try {
      const payload: BulkImportServiceRow[] = validRows.map((r) => ({
        category: r.category.trim(),
        name: r.name.trim(),
        quoteMode: r.quoteMode,
        basePrice: Math.round(r.basePrice),
        perPagePrice: r.perPagePrice,
        expressFee: r.expressFee,
        turnaround: r.turnaround.trim() || '24h Turnaround',
        pricingTiers: r.pricingTiers,
        addons: r.addons,
      }));
      const res = await onImport(payload, duplicateStrategy);
      if (res.ok) {
        onClose();
      } else if (res.error) {
        setParseError(res.error);
      }
    } finally {
      setImporting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B192C]/55 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Bulk Import Categories & Services"
    >
      <div className="w-full max-w-4xl max-h-[90vh] bg-white rounded-2xl border border-slate-200 shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 bg-[#F8FAFC] flex items-center justify-between gap-4">
          <div>
            <h3 className="font-display text-xl font-bold text-[#0B192C]">
              Bulk Import Price List
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Add multiple categories, services, pricing tiers, and add-ons in one step. Missing categories are created automatically.
            </p>
          </div>
          <button
            type="button"
            aria-label="Close bulk importer"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-[#0B192C]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {parseError && (
            <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-xs font-medium text-red-700 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{parseError}</span>
            </div>
          )}

          {step === 'input' ? (
            <>
              {/* Input Mode Switcher */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setInputMode('paste')}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                      inputMode === 'paste'
                        ? 'bg-white text-[#0B192C] shadow-xs'
                        : 'text-slate-600 hover:text-[#0B192C]'
                    }`}
                  >
                    <ClipboardPaste className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Quick Paste Text</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setInputMode('csv')}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                      inputMode === 'csv'
                        ? 'bg-white text-[#0B192C] shadow-xs'
                        : 'text-slate-600 hover:text-[#0B192C]'
                    }`}
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Upload CSV File</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleDownloadTemplate}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-[#00668A] hover:border-[#00668A] whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Download CSV Template</span>
                </button>
              </div>

              {inputMode === 'paste' ? (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs text-slate-600">
                      Group services under <code className="font-mono text-[#00668A]">[Category Name]</code>, then put one service per line:{' '}
                      <code className="font-mono text-[#0B192C]">Service Name | Price | Mode | Turnaround</code>
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setPasteText(SAMPLE_PASTE_TEXT);
                        setParseError(null);
                      }}
                      className="text-xs font-semibold text-[#00668A] hover:underline whitespace-nowrap"
                    >
                      Load Example List
                    </button>
                  </div>

                  <textarea
                    rows={12}
                    value={pasteText}
                    onChange={(e) => setPasteText(e.target.value)}
                    placeholder={SAMPLE_PASTE_TEXT}
                    className="w-full px-4 py-3 rounded-xl border border-slate-300 bg-[#F8FAFC] focus:bg-white font-mono text-xs leading-relaxed text-[#0B192C] focus:border-[#00668A] focus:outline-none"
                  />

                  <p className="text-[11px] text-slate-500">
                    Optional extras on any line: <code className="font-mono">Express:1500</code> ·{' '}
                    <code className="font-mono">PerPage:200</code> ·{' '}
                    <code className="font-mono">Tiers: Basic=3500, Standard=5000, Pro=8500</code> ·{' '}
                    <code className="font-mono">Addons: Cover Letter=2500</code>
                  </p>
                </div>
              ) : (
                <div className="border-2 border-dashed border-slate-300 rounded-xl p-10 bg-[#F8FAFC] flex flex-col items-center text-center gap-3">
                  <span className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-[#E0F2FE] text-[#00668A]">
                    <Upload className="w-5 h-5" aria-hidden="true" />
                  </span>
                  <div className="space-y-1">
                    <p className="text-sm font-semibold text-[#0B192C]">
                      Upload your OHIS Cyber Space CSV price list
                    </p>
                    <p className="text-xs text-slate-500 max-w-md">
                      Columns: Category, Service Name, Quote Mode, Base Price, Per-Page Rate, Express Fee, Turnaround, Tiers, Add-ons.
                    </p>
                  </div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".csv,text/csv"
                    className="hidden"
                    onChange={handleCsvUpload}
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="px-4 py-2 rounded-[10px] bg-[#00668A] text-white text-xs font-semibold hover:bg-[#00516E]"
                  >
                    {csvFileName ? `Choose Another CSV (${csvFileName})` : 'Choose CSV File'}
                  </button>
                </div>
              )}
            </>
          ) : (
            /* STEP 2: INTERACTIVE PREVIEW & VALIDATION */
            <div className="space-y-4">
              {/* Summary Strip (Unboxed Tabular Metrics) */}
              <div className="flex flex-wrap items-center justify-between gap-4 pb-3 border-b border-slate-200">
                <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
                  <span>
                    Ready:{' '}
                    <strong className="font-mono tabular-nums text-[#0B192C]">
                      {previewStats.validCount}
                    </strong>{' '}
                    services
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    New categories:{' '}
                    <strong className="font-mono tabular-nums text-[#00668A]">
                      {previewStats.newCategoriesCount}
                    </strong>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    Existing matches:{' '}
                    <strong className="font-mono tabular-nums text-[#0B192C]">
                      {previewStats.duplicatesCount}
                    </strong>
                  </span>
                  {previewStats.invalidCount > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-red-700 font-semibold">
                        Needs fix:{' '}
                        <span className="font-mono tabular-nums">{previewStats.invalidCount}</span>
                      </span>
                    </>
                  )}
                </div>

                {/* Duplicate Strategy */}
                <div className="flex items-center gap-2 text-xs">
                  <span className="text-slate-500 font-medium">If service exists:</span>
                  <select
                    value={duplicateStrategy}
                    onChange={(e) => setDuplicateStrategy(e.target.value as 'skip' | 'update')}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-[#0B192C] focus:border-[#00668A] focus:outline-none"
                  >
                    <option value="update">Update Price &amp; Details</option>
                    <option value="skip">Skip Duplicate</option>
                  </select>
                </div>
              </div>

              {previewStats.newCategoriesList.length > 0 && (
                <p className="text-xs text-[#00668A] bg-[#F0F9FF] border border-sky-200 rounded-xl px-3.5 py-2.5">
                  New categories to be created automatically:{' '}
                  <strong>{previewStats.newCategoriesList.join(', ')}</strong>
                </p>
              )}

              <div className="border border-slate-200 rounded-xl overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="bg-[#F8FAFC] border-b border-slate-200 text-slate-500">
                    <tr>
                      <th className="px-3 py-2.5 w-8"></th>
                      <th className="px-3 py-2.5 font-semibold">Category</th>
                      <th className="px-3 py-2.5 font-semibold">Service Name</th>
                      <th className="px-3 py-2.5 font-semibold text-right">Base Price (₦)</th>
                      <th className="px-3 py-2.5 font-semibold">Mode</th>
                      <th className="px-3 py-2.5 font-semibold">Turnaround</th>
                      <th className="px-3 py-2.5 font-semibold">Extras</th>
                      <th className="px-3 py-2.5 w-8"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {parsedRows.map((row) => {
                      const isDup = existingServiceKeys.has(
                        `${row.category.trim().toLowerCase()}::${row.name.trim().toLowerCase()}`
                      );
                      return (
                        <tr
                          key={row.rowKey}
                          className={
                            row.error
                              ? 'bg-red-50/60'
                              : !row.selected
                              ? 'opacity-50'
                              : 'hover:bg-[#F8FAFC]'
                          }
                        >
                          <td className="px-3 py-2">
                            <input
                              type="checkbox"
                              checked={row.selected}
                              onChange={(e) =>
                                updateRowField(row.rowKey, 'selected', e.target.checked)
                              }
                              className="accent-[#00668A] w-3.5 h-3.5"
                            />
                          </td>
                          <td className="px-3 py-2">
                            <input
                              type="text"
                              value={row.category}
                              onChange={(e) =>
                                updateRowField(row.rowKey, 'category', e.target.value)
                              }
                              className="w-36 px-2 py-1 rounded border border-slate-200 bg-white text-xs text-[#0B192C] focus:border-[#00668A] focus:outline-none"
                            />
                          </td>
                          <td className="px-3 py-2">
                            <input
                              type="text"
                              value={row.name}
                              onChange={(e) => updateRowField(row.rowKey, 'name', e.target.value)}
                              className="w-44 px-2 py-1 rounded border border-slate-200 bg-white text-xs font-medium text-[#0B192C] focus:border-[#00668A] focus:outline-none"
                            />
                            {row.error && (
                              <p className="text-[11px] text-red-700 mt-0.5">{row.error}</p>
                            )}
                            {!row.error && isDup && (
                              <p className="text-[11px] text-amber-700 mt-0.5">
                                {duplicateStrategy === 'update' ? 'Will update existing' : 'Will skip duplicate'}
                              </p>
                            )}
                          </td>
                          <td className="px-3 py-2 text-right">
                            <input
                              type="number"
                              min={100}
                              step={100}
                              value={row.basePrice}
                              onChange={(e) =>
                                updateRowField(
                                  row.rowKey,
                                  'basePrice',
                                  Math.max(0, Number(e.target.value) || 0)
                                )
                              }
                              className="w-24 px-2 py-1 rounded border border-slate-200 bg-white font-mono text-xs tabular-nums text-right text-[#0B192C] focus:border-[#00668A] focus:outline-none"
                            />
                          </td>
                          <td className="px-3 py-2">
                            <select
                              value={row.quoteMode}
                              onChange={(e) =>
                                updateRowField(row.rowKey, 'quoteMode', e.target.value as QuoteMode)
                              }
                              className="px-2 py-1 rounded border border-slate-200 bg-white text-xs text-[#0B192C] focus:border-[#00668A] focus:outline-none"
                            >
                              <option value="Automatic">Automatic</option>
                              <option value="Per-Page">Per-Page</option>
                              <option value="Owner Quote">Owner Quote</option>
                            </select>
                          </td>
                          <td className="px-3 py-2">
                            <input
                              type="text"
                              value={row.turnaround}
                              onChange={(e) =>
                                updateRowField(row.rowKey, 'turnaround', e.target.value)
                              }
                              className="w-28 px-2 py-1 rounded border border-slate-200 bg-white text-xs text-[#0B192C] focus:border-[#00668A] focus:outline-none"
                            />
                          </td>
                          <td className="px-3 py-2 text-[11px] text-slate-500 whitespace-nowrap">
                            {[
                              row.pricingTiers.length > 0
                                ? `${row.pricingTiers.length} tiers`
                                : null,
                              row.perPagePrice > 0 ? `+₦${row.perPagePrice}/pg` : null,
                              row.expressFee > 0 ? `Exp +₦${row.expressFee}` : null,
                              row.addons.length > 0 ? `${row.addons.length} add-on` : null,
                            ]
                              .filter(Boolean)
                              .join(' · ') || 'Base only'}
                          </td>
                          <td className="px-3 py-2 text-right">
                            <button
                              type="button"
                              aria-label="Remove row"
                              onClick={() => removeRow(row.rowKey)}
                              className="p-1 rounded text-slate-400 hover:text-red-600"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-200 bg-[#F8FAFC] flex items-center justify-between gap-3">
          {step === 'preview' ? (
            <button
              type="button"
              onClick={() => setStep('input')}
              className="px-4 py-2 rounded-[10px] border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Back to Input
            </button>
          ) : (
            <span className="text-xs text-slate-500">
              All imported items sync immediately to the storefront and OHIS AI.
            </span>
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-[10px] border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            {step === 'input' ? (
              <button
                type="button"
                disabled={inputMode === 'paste' && !pasteText.trim()}
                onClick={handleParsePaste}
                className="px-5 py-2 rounded-[10px] bg-[#00668A] text-white text-xs font-semibold hover:bg-[#00516E] disabled:opacity-50"
              >
                Preview &amp; Validate
              </button>
            ) : (
              <button
                type="button"
                disabled={importing || previewStats.validCount === 0}
                onClick={() => void handleConfirmImport()}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-[10px] bg-[#00668A] text-white text-xs font-semibold hover:bg-[#00516E] disabled:opacity-50"
              >
                {importing ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                    <span>Importing...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>
                      Import {previewStats.validCount} Service
                      {previewStats.validCount === 1 ? '' : 's'}
                    </span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
