import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import crypto from 'crypto';

export const ORDER_DOCUMENTS_BUCKET = 'order-documents';
export const MAX_FILE_BYTES = 25 * 1024 * 1024; // 25 MB

export const ALLOWED_MIME_TYPES = new Set<string>([
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'text/csv',
  'text/plain',
  'image/png',
  'image/jpeg',
  'image/webp',
  'application/zip',
  'application/x-zip-compressed',
]);

export const ALLOWED_EXTENSIONS = new Set<string>([
  'pdf',
  'doc',
  'docx',
  'xls',
  'xlsx',
  'ppt',
  'pptx',
  'csv',
  'txt',
  'png',
  'jpg',
  'jpeg',
  'webp',
  'zip',
]);

export const ORDER_STAGES_LIST = [
  'Request Received',
  'Under Review',
  'Quotation Issued',
  'Awaiting Payment',
  'Payment Confirmed',
  'Work in Progress',
  'Awaiting Customer Review',
  'Revision Requested',
  'Ready for Delivery',
  'Completed',
] as const;

let cachedUrl: string | null = null;
let cachedKey: string | null = null;
let cachedClient: SupabaseClient | null = null;

function cleanEnvValue(raw: string | undefined): string {
  if (!raw) return '';
  let val = raw.trim();
  if (
    (val.startsWith('"') && val.endsWith('"')) ||
    (val.startsWith("'") && val.endsWith("'"))
  ) {
    val = val.slice(1, -1).trim();
  }
  return val;
}

function getCleanSupabaseCredentials(): { url: string; key: string } {
  const rawUrl = cleanEnvValue(process.env.SUPABASE_URL);
  const url = rawUrl.replace(/\/rest\/v1\/?$/i, '').replace(/\/+$/, '');
  const key = cleanEnvValue(process.env.SUPABASE_SERVICE_ROLE_KEY).replace(/\s+/g, '');
  return { url, key };
}

export function isSupabaseConfigured(): boolean {
  const { url, key } = getCleanSupabaseCredentials();
  return Boolean(
    url &&
      key &&
      url.startsWith('https://') &&
      !url.includes('your-project-ref') &&
      key.length > 20
  );
}

export function extractSupabaseError(err: unknown): {
  code: string;
  message: string;
  details: string;
  isMissingTable: boolean;
  isInvalidKey: boolean;
} {
  if (err && typeof err === 'object') {
    const obj = err as { code?: unknown; message?: unknown; details?: unknown; hint?: unknown };
    const code = typeof obj.code === 'string' ? obj.code : '';
    const message =
      typeof obj.message === 'string' && obj.message.trim()
        ? obj.message.trim()
        : err instanceof Error
        ? err.message
        : 'Unknown database error';
    const details = typeof obj.details === 'string' ? obj.details : '';
    const lower = `${code} ${message}`.toLowerCase();
    const isMissingTable =
      code === '42P01' ||
      code === 'PGRST205' ||
      lower.includes('could not find the table') ||
      lower.includes('does not exist') ||
      lower.includes('relation "public.');
    const isInvalidKey =
      lower.includes('invalid api key') ||
      lower.includes('invalid jwt') ||
      lower.includes('no api key found');
    return { code, message, details, isMissingTable, isInvalidKey };
  }
  const msg = typeof err === 'string' ? err : 'Unknown database error';
  return {
    code: '',
    message: msg,
    details: '',
    isMissingTable: false,
    isInvalidKey: msg.toLowerCase().includes('invalid api key'),
  };
}

export function getSupabaseAdmin(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null;
  const { url, key } = getCleanSupabaseCredentials();
  if (!cachedClient || cachedUrl !== url || cachedKey !== key) {
    cachedUrl = url;
    cachedKey = key;
    cachedClient = createClient(url, key, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
  }
  return cachedClient;
}

export function formatBytesLabel(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatTimestampLabel(iso?: string | null): string {
  if (!iso) return 'Just now';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Just now';
  return date.toLocaleString('en-NG', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function sanitizeFileName(rawName: string): { safeName: string; ext: string } | null {
  const trimmed = rawName.trim();
  if (!trimmed || trimmed.length > 180) return null;
  const base = trimmed.split(/[/\\]/).pop() ?? '';
  const dotIdx = base.lastIndexOf('.');
  if (dotIdx <= 0 || dotIdx === base.length - 1) return null;

  const ext = base.slice(dotIdx + 1).toLowerCase();
  if (!ALLOWED_EXTENSIONS.has(ext)) return null;

  const stem = base
    .slice(0, dotIdx)
    .replace(/[^a-zA-Z0-9._-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 100);

  if (!stem) return null;
  return { safeName: `${stem}.${ext}`, ext };
}

export function buildSafeOrderStoragePath(
  orderId: string,
  kind: 'input' | 'deliverable',
  safeFileName: string
): string {
  const cleanOrderId = orderId.replace(/[^a-zA-Z0-9_-]/g, '');
  const uniquePrefix = crypto.randomUUID().slice(0, 12);
  return `orders/${cleanOrderId}/${kind}s/${uniquePrefix}_${safeFileName}`;
}

export interface SeedServiceRow {
  id: string;
  slug: string;
  name: string;
  short_subtitle: string;
  category: string;
  quote_mode: 'Automatic' | 'Per-Page' | 'Owner Quote';
  turnaround: string;
  turnaround_hours: number;
  base_price: number;
  express_fee: number;
  express_label: string;
  description: string;
  included: { title: string; detail: string }[];
  required_docs: string[];
  popularity: number;
  featured: boolean;
  icon_key: string;
  addons: { id: string; label: string; price: number }[];
}

export const DEFAULT_SERVICES_SEED: SeedServiceRow[] = [
  {
    id: 'srv-registrations',
    slug: 'exam-school-registrations',
    name: 'Online Registrations',
    short_subtitle: 'School, job, military & portal forms',
    category: 'Online Applications',
    quote_mode: 'Automatic',
    turnaround: 'Same-Day',
    turnaround_hours: 4,
    base_price: 3500,
    express_fee: 1500,
    express_label: 'Express 2-Hour Priority',
    description:
      'Accurate form completion for JAMB, WAEC, NECO, university post-UTME, scholarship portals, and job applications with clean confirmation slip delivery.',
    included: [
      {
        title: 'Verified Form Submission',
        detail: 'Every field double-checked against your uploaded credentials before submission.',
      },
      {
        title: 'Confirmation Slip & Receipt',
        detail: 'High-resolution PDF confirmation slip saved directly in your portal files.',
      },
      {
        title: 'Document Scanning & Resizing',
        detail: 'Passport photographs and PDFs optimised to exact portal upload limits.',
      },
      {
        title: 'Same-Day Completion',
        detail: 'Most registrations are finalised within 4 hours of payment confirmation.',
      },
    ],
    required_docs: [
      'Valid ID, birth certificate, or previous exam registration slip',
      'Passport photograph (white or plain background) and active email address',
    ],
    popularity: 99,
    featured: true,
    icon_key: 'how_to_reg',
    addons: [
      { id: 'addon-passport-edit', label: 'Passport Photo Background Clean-Up', price: 1000 },
      { id: 'addon-print-pack', label: 'Print-Ready A4 PDF Bundle', price: 500 },
    ],
  },
  {
    id: 'srv-cv',
    slug: 'professional-cv-resume',
    name: 'Professional CV & Resume Creation',
    short_subtitle: 'ATS-ready formatting & cover letter',
    category: 'Typing & Documents',
    quote_mode: 'Automatic',
    turnaround: '24h Turnaround',
    turnaround_hours: 24,
    base_price: 5000,
    express_fee: 2000,
    express_label: 'Express 6-Hour Delivery',
    description:
      'We craft clean, ATS-compatible CVs and tailored cover letters designed for graduate roles, NYSC applications, scholarships, and experienced professionals.',
    included: [
      {
        title: 'ATS-Optimised Layout',
        detail: 'Structured headings and clean typography that pass recruiter screening tools.',
      },
      {
        title: 'PDF & Editable Word Files',
        detail: "Delivered directly to your portal's file vault for easy future updates.",
      },
      {
        title: '2 Rounds of Revisions',
        detail: 'Request edits directly on your order page before confirming completion.',
      },
      {
        title: '24-Hour Standard Delivery',
        detail: 'Optional 6-hour express turnaround available during request submission.',
      },
    ],
    required_docs: [
      'Your current CV, draft notes, or a list of education and work history',
      'Target job role or scholarship description (optional, helps us tailor keywords)',
    ],
    popularity: 96,
    featured: true,
    icon_key: 'description',
    addons: [
      { id: 'addon-cover-letter', label: 'Add Tailored Cover Letter', price: 2500 },
      { id: 'addon-linkedin', label: 'LinkedIn Headline & Summary Rewrite', price: 2000 },
    ],
  },
  {
    id: 'srv-python-data',
    slug: 'python-data-analysis',
    name: 'Python & Data Analysis',
    short_subtitle: 'Beginner-friendly & academic support',
    category: 'Data & Research',
    quote_mode: 'Owner Quote',
    turnaround: '48h Turnaround',
    turnaround_hours: 48,
    base_price: 10000,
    express_fee: 3500,
    express_label: 'Express 18-Hour Delivery',
    description:
      'Clean Python or Excel scripts, dataset cleaning, visual charts, and guided walkthrough notes tailored for final-year projects or small business reporting.',
    included: [
      {
        title: 'Clean, Commented Scripts',
        detail: 'Readable Jupyter notebook or Python script with reproducible steps.',
      },
      {
        title: 'Visual Charts & Tables',
        detail: 'High-DPI Matplotlib, Seaborn, or Excel charts ready for slides and chapters.',
      },
      {
        title: 'Plain-English Summary',
        detail: 'Clear written explanation of findings so you can present confidently.',
      },
      {
        title: 'Owner-Reviewed Scope',
        detail: 'Every dataset is checked before quoting so you only pay for what you need.',
      },
    ],
    required_docs: [
      'Dataset file (CSV, XLSX, or survey export) and research questions',
      'Any supervisor rubric or preferred chart formatting notes',
    ],
    popularity: 90,
    featured: true,
    icon_key: 'code',
    addons: [
      { id: 'addon-charts-pack', label: '3 Custom Matplotlib / Seaborn Charts + Notes', price: 2500 },
      { id: 'addon-slides', label: 'Presentation Summary Slides (6–8 slides)', price: 3000 },
    ],
  },
  {
    id: 'srv-project-compilation',
    slug: 'project-compilation-formatting',
    name: 'Project Compilation & Formatting',
    short_subtitle: 'Chapters, TOC, citations & PDF export',
    category: 'School & Educational',
    quote_mode: 'Per-Page',
    turnaround: '24h Turnaround',
    turnaround_hours: 24,
    base_price: 6000,
    express_fee: 2500,
    express_label: 'Express Overnight Turnaround',
    description:
      'Complete academic formatting for final-year projects, theses, and SIWES reports including automated table of contents, list of figures, APA/MLA citations, and print-ready PDF export.',
    included: [
      {
        title: 'Automated TOC & Numbering',
        detail: 'Dynamic page numbering, roman numerals for preliminaries, and clickable headings.',
      },
      {
        title: 'Reference Consistency',
        detail: 'APA 7th, Harvard, or MLA bibliography cleanup across all chapters.',
      },
      {
        title: 'Print & Binding Ready',
        detail: 'Margin, line spacing, and typography verified to Nigerian university guidelines.',
      },
      {
        title: 'DOCX + Locked PDF',
        detail: 'Editable source file plus layout-locked PDF for safe printing.',
      },
    ],
    required_docs: [
      'Draft chapters (DOCX or PDF) and university formatting guide if available',
      'Preliminary details: matric number, supervisor name, and submission date',
    ],
    popularity: 88,
    featured: false,
    icon_key: 'school',
    addons: [
      { id: 'addon-proofread', label: 'Grammar & Formatting Proofread Pass', price: 2500 },
      { id: 'addon-defence-deck', label: 'Defence PowerPoint Deck (10 slides)', price: 4000 },
    ],
  },
  {
    id: 'srv-graphics',
    slug: 'business-flyers-brand-graphics',
    name: 'Business Flyers & Brand Graphics',
    short_subtitle: 'Event flyers, banners & pitch decks',
    category: 'Graphics & Design',
    quote_mode: 'Automatic',
    turnaround: '48h Turnaround',
    turnaround_hours: 48,
    base_price: 7500,
    express_fee: 2500,
    express_label: 'Express 12-Hour Delivery',
    description:
      'Sharp event flyers, social media promotional banners, church/campus posters, and presentation slides delivered in both web-optimised and print-ready formats.',
    included: [
      {
        title: '2 Design Directions',
        detail: 'Initial layout concepts tailored to your brand colours and audience.',
      },
      {
        title: 'Print & Social Exports',
        detail: 'High-DPI CMYK PDF for printing plus crisp PNGs for WhatsApp and Instagram.',
      },
      {
        title: '2 Revision Rounds',
        detail: 'Quick text, colour, or image adjustments right in your order thread.',
      },
      {
        title: 'Editable Source File',
        detail: 'Canva or layered export included upon final approval.',
      },
    ],
    required_docs: [
      'Text copy, event date/venue, contact info, and preferred colours',
      'Logo or product photos you want featured in the layout',
    ],
    popularity: 82,
    featured: false,
    icon_key: 'palette',
    addons: [
      { id: 'addon-story-sizes', label: 'Extra WhatsApp & Instagram Story Resizes', price: 1500 },
      { id: 'addon-source', label: 'Priority Source File Pack (PNG/PDF/Editable)', price: 1000 },
    ],
  },
  {
    id: 'srv-laptop-support',
    slug: 'laptop-support-software-setup',
    name: 'Laptop Support & Software Setup',
    short_subtitle: 'Remote troubleshooting & installs',
    category: 'Computer Assistance',
    quote_mode: 'Automatic',
    turnaround: 'Same-Day',
    turnaround_hours: 6,
    base_price: 4000,
    express_fee: 1500,
    express_label: 'Express Live Session (1 Hour)',
    description:
      'Guided remote troubleshooting, essential productivity app setup, browser/driver fixes, Windows or macOS updates, and safe system clean-up from anywhere.',
    included: [
      {
        title: 'Guided Remote Session',
        detail: 'Step-by-step live support via AnyDesk or Google Meet screen share.',
      },
      {
        title: 'Safe Software Setup',
        detail: 'Install Python, Office suites, PDF tools, or exam proctoring software cleanly.',
      },
      {
        title: 'Performance Checkup',
        detail: 'Startup clean-up, storage check, and basic malware/update verification.',
      },
      {
        title: 'Follow-Up Notes',
        detail: 'Short checklist saved in your portal so you stay up to date.',
      },
    ],
    required_docs: [
      'Brief description of the issue or screenshot of any error message',
      'Laptop OS version (Windows 10/11 or macOS) and preferred session window',
    ],
    popularity: 79,
    featured: false,
    icon_key: 'laptop',
    addons: [{ id: 'addon-dev-env', label: 'Developer Environment Setup (VS Code + Git)', price: 2500 }],
  },
  {
    id: 'srv-web-landing',
    slug: 'business-website-landing-page',
    name: 'Business Website & Landing Page',
    short_subtitle: 'Responsive sites & portfolio hubs',
    category: 'Web & Technology',
    quote_mode: 'Owner Quote',
    turnaround: '5 Days',
    turnaround_hours: 120,
    base_price: 35000,
    express_fee: 10000,
    express_label: 'Express 48-Hour Launch',
    description:
      'Fast, mobile-ready personal portfolios, school portals, and small-business landing pages with clean WhatsApp enquiry links and SEO setup.',
    included: [
      {
        title: 'Responsive Design',
        detail: 'Looks sharp on phones, tablets, and desktop browsers.',
      },
      {
        title: 'Contact & WhatsApp Integration',
        detail: 'Direct lead capture form and instant WhatsApp chat routing.',
      },
      {
        title: 'Basic SEO & Speed Tuning',
        detail: 'Clean page metadata, fast load times, and custom domain readiness.',
      },
      {
        title: 'Handover Guide',
        detail: 'Walkthrough video showing how to update copy and images.',
      },
    ],
    required_docs: [
      'Business overview, service list, and contact details',
      'Brand logo, colours, and any example websites you like',
    ],
    popularity: 85,
    featured: false,
    icon_key: 'globe',
    addons: [
      { id: 'addon-domain-help', label: 'Domain & DNS Connection Assistance', price: 5000 },
      { id: 'addon-copywriting', label: 'Landing Page Copywriting', price: 7500 },
    ],
  },
  {
    id: 'srv-account-recovery',
    slug: 'email-setup-digital-tasks',
    name: 'Email Setup & Digital Tasks',
    short_subtitle: 'Accounts, verification & custom requests',
    category: 'Other Digital Services',
    quote_mode: 'Automatic',
    turnaround: 'Same-Day',
    turnaround_hours: 3,
    base_price: 2500,
    express_fee: 1000,
    express_label: 'Express 1-Hour Support',
    description:
      'Professional email configuration, Google Workspace setup, account recovery guidance, PDF merging/splitting, and everyday digital errands handled privately.',
    included: [
      {
        title: 'Private Guided Setup',
        detail: 'Step-by-step security setup with recovery options and 2FA guidance.',
      },
      {
        title: 'Document Conversion',
        detail: 'Scan clean-up, PDF compression, merging, or format conversion.',
      },
      {
        title: 'Zero Credential Storage',
        detail: 'Passwords are never kept after task completion.',
      },
    ],
    required_docs: ['Task summary and any reference document needing conversion or setup'],
    popularity: 74,
    featured: false,
    icon_key: 'mail',
    addons: [{ id: 'addon-signature', label: 'Custom Email Signature Card', price: 1500 }],
  },
];

export interface SeedCategoryRow {
  id: string;
  name: string;
  display_title: string;
  description: string;
  image_url: string;
  image_alt: string;
  icon_key: string;
  sort_order: number;
}

export const DEFAULT_CATEGORIES_SEED: SeedCategoryRow[] = [
  {
    id: 'cat-school',
    name: 'School & Educational',
    display_title: 'School and Educational Services',
    description:
      'Academic formatting, project compilation, citations, and print-ready school submissions.',
    image_url:
      'https://images.unsplash.com/photo-1522202176988-66273c2fd55f?auto=format&fit=crop&w=1000&q=80',
    image_alt: 'Students studying and working together on laptops in a bright workspace',
    icon_key: 'school',
    sort_order: 0,
  },
  {
    id: 'cat-applications',
    name: 'Online Applications',
    display_title: 'Online Applications and Registrations',
    description:
      'Accurate exam portals, university forms, scholarships, and job applications.',
    image_url:
      'https://images.unsplash.com/photo-1499750310107-5fef28a66643?auto=format&fit=crop&w=1000&q=80',
    image_alt: 'Clean laptop and desk setup for completing online applications and registrations',
    icon_key: 'how_to_reg',
    sort_order: 1,
  },
  {
    id: 'cat-documents',
    name: 'Typing & Documents',
    display_title: 'Typing and Document Services',
    description: 'ATS-ready CVs, cover letters, clean typesetting, and formatted reports.',
    image_url:
      'https://images.unsplash.com/photo-1586281380349-632531db7ed4?auto=format&fit=crop&w=1000&q=80',
    image_alt: 'Professional workspace with documents and writing tools for document services',
    icon_key: 'description',
    sort_order: 2,
  },
  {
    id: 'cat-graphics',
    name: 'Graphics & Design',
    display_title: 'Graphics and Design',
    description: 'Event flyers, promotional banners, brand kits, and presentation visuals.',
    image_url:
      'https://images.unsplash.com/photo-1561070791-2526d30994b5?auto=format&fit=crop&w=1000&q=80',
    image_alt: 'Creative graphic design workstation and layout planning desk',
    icon_key: 'palette',
    sort_order: 3,
  },
  {
    id: 'cat-web',
    name: 'Web & Technology',
    display_title: 'Web Development and Technology',
    description: 'Responsive personal, school, and business websites built for modern browsers.',
    image_url:
      'https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=1000&q=80',
    image_alt: 'Modern web development laptop workstation displaying clean code',
    icon_key: 'globe',
    sort_order: 4,
  },
  {
    id: 'cat-data',
    name: 'Data & Research',
    display_title: 'Data and Research Services',
    description:
      'Dataset cleaning, Python and Excel analysis, visual charts, and clear summaries.',
    image_url:
      'https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=1000&q=80',
    image_alt: 'Laptop displaying data charts and research analytics',
    icon_key: 'analytics',
    sort_order: 5,
  },
  {
    id: 'cat-computer',
    name: 'Computer Assistance',
    display_title: 'Computer Assistance',
    description:
      'Guided remote troubleshooting, safe software installation, and system checkups.',
    image_url:
      'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=1000&q=80',
    image_alt: 'Specialist providing computer setup and software assistance on a laptop',
    icon_key: 'laptop',
    sort_order: 6,
  },
  {
    id: 'cat-other',
    name: 'Other Digital Services',
    display_title: 'Other Digital Services',
    description:
      'Professional email configuration, PDF conversion, and everyday online errands.',
    image_url:
      'https://images.unsplash.com/photo-1593642632559-0c6d3fc62b89?auto=format&fit=crop&w=1000&q=80',
    image_alt: 'Minimalist modern laptop desk representing everyday online digital assistance',
    icon_key: 'mail',
    sort_order: 7,
  },
];

export const ALLOWED_ICON_KEYS = new Set<string>([
  'how_to_reg',
  'description',
  'code',
  'school',
  'palette',
  'laptop',
  'globe',
  'analytics',
  'mail',
]);

export const SAFE_CATALOGUE_MEDIA_PATH_REGEX =
  /^\/api\/catalogue\/media\/[a-zA-Z0-9_-]+\.(png|jpg|jpeg|webp)$/;

export function isValidHttpsImageUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return true; // optional
  if (trimmed.length > 500) return false;
  if (SAFE_CATALOGUE_MEDIA_PATH_REGEX.test(trimmed)) return true;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return false;
    if (parsed.username || parsed.password) return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host.endsWith('.local') ||
      host.startsWith('127.') ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host === '0.0.0.0' ||
      host === '::1' ||
      /^169\.254\./.test(host) ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export function getDefaultCategoriesFormatted() {
  return DEFAULT_CATEGORIES_SEED.map((cat) => ({
    id: cat.id,
    name: cat.name,
    displayTitle: cat.display_title,
    description: cat.description,
    image: cat.image_url,
    imageAlt: cat.image_alt,
    iconKey: cat.icon_key,
    sortOrder: cat.sort_order,
    isActive: true,
  }));
}

export interface PricingTierRecord {
  id: string;
  name: string;
  price: number;
  turnaround?: string;
  summary?: string;
  features: string[];
  isPopular?: boolean;
}

export function sanitizePricingTiers(raw: unknown): PricingTierRecord[] {
  if (!Array.isArray(raw)) return [];
  const out: PricingTierRecord[] = [];
  for (let i = 0; i < raw.length; i += 1) {
    const item = raw[i];
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const name = typeof rec.name === 'string' ? rec.name.trim().slice(0, 60) : '';
    const price = Number(rec.price);
    if (!name || !Number.isFinite(price) || price < 100 || price > 50_000_000) continue;
    const rawId = typeof rec.id === 'string' && rec.id.trim() ? rec.id.trim().slice(0, 64) : '';
    const id = rawId || `tier-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 24)}-${i + 1}`;
    const turnaround =
      typeof rec.turnaround === 'string' && rec.turnaround.trim()
        ? rec.turnaround.trim().slice(0, 60)
        : undefined;
    const summary =
      typeof rec.summary === 'string' && rec.summary.trim()
        ? rec.summary.trim().slice(0, 180)
        : undefined;
    const features = Array.isArray(rec.features)
      ? rec.features
          .filter((f): f is string => typeof f === 'string')
          .map((f) => f.trim().slice(0, 140))
          .filter(Boolean)
          .slice(0, 10)
      : [];
    out.push({
      id,
      name,
      price: Math.round(price),
      turnaround,
      summary,
      features,
      isPopular: Boolean(rec.isPopular),
    });
    if (out.length >= 8) break;
  }
  return out;
}

export function getDefaultServicesFormatted() {
  return DEFAULT_SERVICES_SEED.map((row) => ({
    id: row.id,
    slug: row.slug,
    name: row.name,
    shortSubtitle: row.short_subtitle,
    category: row.category,
    quoteMode: row.quote_mode,
    turnaround: row.turnaround,
    turnaroundHours: row.turnaround_hours,
    basePrice: row.base_price,
    expressFee: row.express_fee,
    expressLabel: row.express_label,
    perPagePrice: row.quote_mode === 'Per-Page' ? 150 : 0,
    complexSurcharge:
      row.id === 'srv-web-landing' ? 15000 : row.id === 'srv-python-data' ? 5000 : 2000,
    approvalRequired: row.quote_mode !== 'Automatic',
    allowDeposit: row.base_price >= 10000,
    depositPercent: 50,
    includedRevisions: row.id === 'srv-web-landing' ? 3 : 2,
    revisionPolicy:
      row.id === 'srv-project-compilation'
        ? 'Includes 2 rounds of formatting & citation adjustments within 5 days of draft delivery.'
        : row.id === 'srv-web-landing'
        ? 'Includes 3 rounds of design & copy revisions prior to final launch handover.'
        : 'Includes up to 2 rounds of reasonable adjustments aligned to your original brief.',
    pricingTiers: [] as PricingTierRecord[],
    description: row.description,
    included: row.included,
    requiredDocs: row.required_docs,
    addons: row.addons,
    popularity: row.popularity,
    featured: row.featured,
    iconKey: row.icon_key,
    isActive: true,
  }));
}

let seededChecked = false;
let categoriesSeededChecked = false;

export async function ensureCategoriesSeeded(supabase: SupabaseClient): Promise<boolean> {
  if (categoriesSeededChecked) return true;
  const { count, error } = await supabase
    .from('service_categories')
    .select('id', { count: 'exact' })
    .limit(1);

  if (error) {
    // Gracefully allow pre-002 databases to keep operating using default category metadata
    return false;
  }

  if ((count ?? 0) === 0) {
    const rows = DEFAULT_CATEGORIES_SEED.map((cat) => ({
      ...cat,
      is_active: true,
    }));
    const { error: insertErr } = await supabase
      .from('service_categories')
      .upsert(rows, { onConflict: 'id' });
    if (insertErr) throw insertErr;
  }

  categoriesSeededChecked = true;
  return true;
}

export interface SanitizedCategoryPricingDefaults {
  quoteMode: 'Automatic' | 'Per-Page' | 'Owner Quote';
  basePrice: number;
  expressFee: number;
  perPagePrice: number;
  complexSurcharge: number;
  approvalRequired: boolean;
  allowDeposit: boolean;
  depositPercent: number;
  includedRevisions: number;
  turnaround: string;
}

export function sanitizeCategoryPricingDefaults(
  raw: unknown
): SanitizedCategoryPricingDefaults | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Record<string, unknown>;
  const quoteMode: 'Automatic' | 'Per-Page' | 'Owner Quote' =
    obj.quoteMode === 'Per-Page' || obj.quoteMode === 'Owner Quote'
      ? obj.quoteMode
      : 'Automatic';
  const basePrice = Math.max(500, Math.min(50_000_000, Math.round(Number(obj.basePrice) || 5000)));
  const expressFee = Math.max(0, Math.min(10_000_000, Math.round(Number(obj.expressFee) || 0)));
  const perPagePrice = Math.max(0, Math.min(500_000, Math.round(Number(obj.perPagePrice) || 0)));
  const complexSurcharge = Math.max(
    0,
    Math.min(10_000_000, Math.round(Number(obj.complexSurcharge) || 0))
  );
  const depositPercent = Math.max(10, Math.min(90, Math.round(Number(obj.depositPercent) || 50)));
  const includedRevisions = Math.max(0, Math.min(10, Math.round(Number(obj.includedRevisions) || 2)));
  const turnaround =
    typeof obj.turnaround === 'string' && obj.turnaround.trim()
      ? obj.turnaround.trim().slice(0, 48)
      : '24h Turnaround';

  return {
    quoteMode,
    basePrice,
    expressFee,
    perPagePrice,
    complexSurcharge,
    approvalRequired: Boolean(obj.approvalRequired),
    allowDeposit: Boolean(obj.allowDeposit),
    depositPercent,
    includedRevisions,
    turnaround,
  };
}

export async function fetchAllCategories(supabase: SupabaseClient, includeInactive = false) {
  const tableReady = await ensureCategoriesSeeded(supabase);
  if (!tableReady) {
    return DEFAULT_CATEGORIES_SEED.map((cat) => ({
      id: cat.id,
      name: cat.name,
      displayTitle: cat.display_title,
      description: cat.description,
      image: cat.image_url,
      imageAlt: cat.image_alt,
      iconKey: cat.icon_key,
      sortOrder: cat.sort_order,
      isActive: true,
    }));
  }

  let query = supabase
    .from('service_categories')
    .select('*')
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: true });

  if (!includeInactive) {
    query = query.eq('is_active', true);
  }

  const { data, error } = await query;
  if (error) throw error;

  return (data ?? []).map((row) => ({
    id: String(row.id),
    name: String(row.name),
    displayTitle: String(row.display_title),
    description: String(row.description),
    image: row.image_url ? String(row.image_url) : '',
    imageAlt: row.image_alt ? String(row.image_alt) : String(row.display_title),
    iconKey: ALLOWED_ICON_KEYS.has(String(row.icon_key)) ? String(row.icon_key) : 'description',
    sortOrder: Number(row.sort_order ?? 0),
    isActive: Boolean(row.is_active ?? true),
    pricingDefaults: sanitizeCategoryPricingDefaults(
      (row as Record<string, unknown>).pricing_defaults
    ),
  }));
}

export async function ensureServicesSeeded(supabase: SupabaseClient): Promise<void> {
  if (seededChecked) return;
  const { count, error } = await supabase
    .from('services')
    .select('id', { count: 'exact' })
    .limit(1);

  if (error) {
    // Table may not be migrated yet; do not crash boot, allow caller to surface helpful error
    throw error;
  }

  if ((count ?? 0) === 0) {
    const serviceRows = DEFAULT_SERVICES_SEED.map(({ addons: _addons, ...row }) => ({
      ...row,
      is_active: true,
    }));
    const { error: insertServicesErr } = await supabase
      .from('services')
      .upsert(serviceRows, { onConflict: 'id' });
    if (insertServicesErr) throw insertServicesErr;

    const addonRows = DEFAULT_SERVICES_SEED.flatMap((svc) =>
      svc.addons.map((addon, idx) => ({
        id: addon.id,
        service_id: svc.id,
        label: addon.label,
        price: addon.price,
        sort_order: idx,
      }))
    );
    if (addonRows.length > 0) {
      const { error: insertAddonsErr } = await supabase
        .from('service_addons')
        .upsert(addonRows, { onConflict: 'id' });
      if (insertAddonsErr) throw insertAddonsErr;
    }
  }

  seededChecked = true;
}

export async function fetchAllServices(supabase: SupabaseClient, includeInactive = false) {
  await ensureServicesSeeded(supabase);

  let query = supabase
    .from('services')
    .select('*')
    .order('popularity', { ascending: false })
    .order('created_at', { ascending: false });

  if (!includeInactive) {
    query = query.eq('is_active', true);
  }

  const { data: serviceRows, error: srvErr } = await query;
  if (srvErr) throw srvErr;

  const { data: addonRows, error: addonErr } = await supabase
    .from('service_addons')
    .select('*')
    .order('sort_order', { ascending: true });

  if (addonErr) throw addonErr;

  const addonsByService = new Map<string, { id: string; label: string; price: number }[]>();
  for (const row of addonRows ?? []) {
    const list = addonsByService.get(row.service_id) ?? [];
    list.push({ id: row.id, label: row.label, price: Number(row.price) });
    addonsByService.set(row.service_id, list);
  }

  return (serviceRows ?? []).map((row) => {
    const id = String(row.id);
    const rawQuoteMode = String(row.quote_mode);
    const quoteMode: 'Automatic' | 'Per-Page' | 'Owner Quote' =
      rawQuoteMode === 'Per-Page'
        ? 'Per-Page'
        : rawQuoteMode === 'Owner Quote'
        ? 'Owner Quote'
        : 'Automatic';
    const basePrice = Number(row.base_price);
    const includedRevisions =
      typeof row.included_revisions === 'number' ? row.included_revisions : id === 'srv-web-landing' ? 3 : 2;
    return {
      id,
      slug: String(row.slug),
      name: String(row.name),
      shortSubtitle: String(row.short_subtitle),
      category: String(row.category),
      quoteMode,
      turnaround: String(row.turnaround),
      turnaroundHours: Number(row.turnaround_hours),
      basePrice,
      expressFee: Number(row.express_fee),
      expressLabel: String(row.express_label),
      perPagePrice:
        typeof row.per_page_price === 'number'
          ? row.per_page_price
          : quoteMode === 'Per-Page'
          ? 150
          : 0,
      complexSurcharge:
        typeof row.complex_surcharge === 'number'
          ? row.complex_surcharge
          : id === 'srv-web-landing'
          ? 15000
          : id === 'srv-python-data'
          ? 5000
          : 2000,
      approvalRequired:
        typeof row.approval_required === 'boolean'
          ? row.approval_required
          : quoteMode !== 'Automatic',
      allowDeposit:
        typeof row.allow_deposit === 'boolean' ? row.allow_deposit : basePrice >= 10000,
      depositPercent:
        typeof row.deposit_percent === 'number' ? row.deposit_percent : 50,
      includedRevisions,
      revisionPolicy:
        typeof row.revision_policy === 'string' && row.revision_policy.trim()
          ? row.revision_policy.trim()
          : `Includes up to ${includedRevisions} rounds of reasonable adjustments aligned to your original brief.`,
      pricingTiers: sanitizePricingTiers(row.pricing_tiers),
      description: String(row.description),
      included: Array.isArray(row.included) ? row.included : [],
      requiredDocs: Array.isArray(row.required_docs) ? row.required_docs : [],
      addons: addonsByService.get(id) ?? [],
      popularity: Number(row.popularity ?? 80),
      featured: Boolean(row.featured),
      iconKey: ALLOWED_ICON_KEYS.has(String(row.icon_key)) ? String(row.icon_key) : 'description',
      isActive: Boolean(row.is_active ?? true),
    };
  });
}

// ============================================================================
// Live OHIS AI Catalogue Prompt Sync (30s TTL cache, invalidated on admin writes)
// ============================================================================
let cachedCataloguePrompt: string | null = null;
let cachedCatalogueExpiresAt = 0;

export function invalidateCatalogueCache(): void {
  cachedCataloguePrompt = null;
  cachedCatalogueExpiresAt = 0;
}

function formatCataloguePrompt(
  categories: { name: string; displayTitle: string }[],
  services: {
    name: string;
    category: string;
    quoteMode: string;
    basePrice: number;
    perPagePrice?: number;
    turnaround: string;
    expressFee: number;
    expressLabel: string;
    description: string;
    pricingTiers?: PricingTierRecord[];
    addons: { label: string; price: number }[];
  }[]
): string {
  const grouped = new Map<string, typeof services>();
  for (const cat of categories) {
    grouped.set(cat.name, []);
  }
  for (const svc of services) {
    const existing = grouped.get(svc.category) ?? [];
    existing.push(svc);
    grouped.set(svc.category, existing);
  }

  const lines: string[] = [];
  let idx = 1;
  for (const [catName, list] of grouped.entries()) {
    const meta = categories.find((c) => c.name === catName);
    const title = meta?.displayTitle || catName;
    lines.push(`${idx}. ${title} (${catName})`);
    if (list.length === 0) {
      lines.push(`   - Custom requests available upon owner review.`);
    } else {
      for (const s of list) {
        const tiersPart =
          s.pricingTiers && s.pricingTiers.length > 0
            ? ` Packages: ${s.pricingTiers
                .map(
                  (t) =>
                    `${t.name} ₦${t.price.toLocaleString('en-NG')}${
                      t.turnaround ? ` (${t.turnaround})` : ''
                    }`
                )
                .join(' | ')}.`
            : '';
        const perPagePart =
          s.perPagePrice && s.perPagePrice > 0
            ? `; +₦${s.perPagePrice.toLocaleString('en-NG')}/extra page`
            : '';
        const expressPart =
          s.expressFee > 0
            ? `; ${s.expressLabel} +₦${s.expressFee.toLocaleString('en-NG')}`
            : '';
        const addonPart =
          s.addons.length > 0
            ? ` Add-ons: ${s.addons
                .map((a) => `${a.label} (+₦${a.price.toLocaleString('en-NG')})`)
                .join(', ')}.`
            : '';
        lines.push(
          `   - ${s.name}: from ₦${s.basePrice.toLocaleString('en-NG')} (${s.quoteMode} quotation; ${s.turnaround}${perPagePart}${expressPart}).${tiersPart} ${s.description}${addonPart}`
        );
      }
    }
    idx += 1;
  }
  return lines.join('\n');
}

export async function buildLiveOhisCatalogueSection(): Promise<string> {
  const now = Date.now();
  if (cachedCataloguePrompt && now < cachedCatalogueExpiresAt) {
    return cachedCataloguePrompt;
  }

  const supabase = getSupabaseAdmin();
  if (supabase) {
    try {
      const [categories, services] = await Promise.all([
        fetchAllCategories(supabase, false),
        fetchAllServices(supabase, false),
      ]);
      if (services.length > 0) {
        cachedCataloguePrompt = formatCataloguePrompt(categories, services);
        cachedCatalogueExpiresAt = now + 30_000;
        return cachedCataloguePrompt;
      }
    } catch (err) {
      const info = extractSupabaseError(err);
      console.warn('[OHIS Catalogue Sync Fallback]', info.code || 'WARN', info.message);
    }
  }

  const fallbackCategories = DEFAULT_CATEGORIES_SEED.map((c) => ({
    name: c.name,
    displayTitle: c.display_title,
  }));
  const fallbackServices = DEFAULT_SERVICES_SEED.map((s) => ({
    name: s.name,
    category: s.category,
    quoteMode: s.quote_mode,
    basePrice: s.base_price,
    perPagePrice: s.quote_mode === 'Per-Page' ? 150 : 0,
    turnaround: s.turnaround,
    expressFee: s.express_fee,
    expressLabel: s.express_label,
    description: s.description,
    pricingTiers: [] as PricingTierRecord[],
    addons: s.addons,
  }));
  return formatCataloguePrompt(fallbackCategories, fallbackServices);
}
