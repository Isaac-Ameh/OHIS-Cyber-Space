import crypto from 'crypto';
import express, { Router, type Response } from 'express';
import {
  checkClerkHealth,
  getClerkPublishableKey,
  isClerkConfigured,
  isPrimaryOwnerEmail,
  isProtectedOwnerEmail,
  requireAuth,
  requireOwnerOnly,
  requirePrimaryOwnerOnly,
  requireStaffOrOwner,
  resolveOptionalAuth,
  type AuthedRequest,
} from './auth.js';
import {
  ALLOWED_ICON_KEYS,
  ALLOWED_MIME_TYPES,
  buildSafeOrderStoragePath,
  extractSupabaseError,
  fetchAllCategories,
  fetchAllServices,
  formatBytesLabel,
  formatTimestampLabel,
  getDefaultCategoriesFormatted,
  getDefaultServicesFormatted,
  getSupabaseAdmin,
  invalidateCatalogueCache,
  isSupabaseConfigured,
  isValidHttpsImageUrl,
  MAX_FILE_BYTES,
  ORDER_DOCUMENTS_BUCKET,
  ORDER_STAGES_LIST,
  sanitizeCategoryPricingDefaults,
  sanitizeFileName,
  sanitizePricingTiers,
} from './supabase.js';
import { calculateAuthoritativeQuote } from './pricing.js';
import {
  getOwnerNotificationEmails,
  isEmailConfigured,
  sendTransactionalEmail,
} from './notifications.js';
import { getGroqKeyCount, getGroqModel, isGroqConfigured } from './groqRotator.js';

function isPaystackConfigured(): boolean {
  const key = process.env.PAYSTACK_SECRET_KEY?.trim();
  return Boolean(key && key.startsWith('sk_') && key.length > 20);
}

function getPaystackMode(): 'live' | 'test' | 'unconfigured' {
  const key = process.env.PAYSTACK_SECRET_KEY?.trim() || '';
  if (!isPaystackConfigured()) return 'unconfigured';
  return key.startsWith('sk_live_') ? 'live' : 'test';
}

function resolvePublicOrigin(req: express.Request): string {
  const explicitAppUrl = process.env.APP_URL?.trim().replace(/\/+$/, '');
  if (explicitAppUrl && /^https?:\/\//i.test(explicitAppUrl)) {
    return explicitAppUrl;
  }
  const forwardedHost =
    (typeof req.headers['x-forwarded-host'] === 'string' &&
      req.headers['x-forwarded-host'].split(',')[0]?.trim()) ||
    req.get('host') ||
    '';
  if (forwardedHost) {
    const isLocal = /^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(forwardedHost);
    const forwardedProto =
      typeof req.headers['x-forwarded-proto'] === 'string'
        ? req.headers['x-forwarded-proto'].split(',')[0]?.trim()
        : req.protocol;
    const proto = isLocal ? forwardedProto || 'http' : 'https';
    return `${proto}://${forwardedHost}`.replace(/\/+$/, '');
  }
  const vercelUrl = process.env.VERCEL_URL?.trim();
  if (vercelUrl) {
    return `https://${vercelUrl.replace(/^https?:\/\//, '').replace(/\/+$/, '')}`;
  }
  return 'https://ohiscyberspace.com.ng';
}

function isMissingColumnError(err: unknown): boolean {
  const info = extractSupabaseError(err);
  return (
    info.code === '42703' ||
    info.code === 'PGRST204' ||
    info.message.toLowerCase().includes('column')
  );
}

function sanitizeSpecialties(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const cleaned: string[] = [];
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const trimmed = item.trim().slice(0, 40);
    if (trimmed.length < 2) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    cleaned.push(trimmed);
    if (cleaned.length >= 8) break;
  }
  return cleaned;
}

function isValidEmailAddress(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) && email.length <= 160;
}

function canProfileAccessOrder(
  profile: NonNullable<AuthedRequest['authProfile']>,
  orderRow: { customer_id?: unknown; assigned_to_user_id?: unknown }
): boolean {
  if (profile.role === 'owner') return true;
  if (profile.role === 'staff') {
    const assignee =
      typeof orderRow.assigned_to_user_id === 'string' && orderRow.assigned_to_user_id.trim()
        ? orderRow.assigned_to_user_id.trim()
        : null;
    return !assignee || assignee === profile.clerkUserId;
  }
  return String(orderRow.customer_id ?? '') === profile.clerkUserId;
}

function formatResponderLabel(profile: NonNullable<AuthedRequest['authProfile']>): string {
  if (profile.role === 'owner') return `${profile.fullName} · Owner`;
  if (profile.role === 'staff') return `${profile.fullName} · Staff`;
  return profile.fullName;
}

async function lookupCustomerEmail(
  supabase: NonNullable<ReturnType<typeof getSupabaseAdmin>>,
  customerId: string
): Promise<string | null> {
  const { data } = await supabase
    .from('profiles')
    .select('email')
    .eq('clerk_user_id', customerId)
    .maybeSingle();
  return typeof data?.email === 'string' && data.email.includes('@') ? data.email : null;
}

const VALID_QUOTE_MODES = new Set<string>(['Automatic', 'Per-Page', 'Owner Quote']);
const VALID_ROLES = new Set<string>(['customer', 'staff', 'owner']);
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

// Lightweight per-IP rate limiter for public Contact Support submissions (8 req / 10 min)
const contactRateMap = new Map<string, number[]>();
const CONTACT_RATE_WINDOW_MS = 10 * 60 * 1000;
const CONTACT_RATE_MAX = 8;

// Fallback in-memory read tracking when 002_support_and_notifications.sql has not been applied yet
const fallbackReadEscalationIds = new Set<string>();

// Brand logo storage paths & in-memory cache (zero SQL migration required)
const BRAND_LOGO_STORAGE_PATH = 'branding/logo-current';
const BRAND_LOGO_META_PATH = 'branding/logo-meta.json';
const MAX_LOGO_BYTES = 2 * 1024 * 1024; // 2 MB
const ALLOWED_LOGO_MIMES = new Set(['image/png', 'image/jpeg', 'image/webp']);

interface BrandLogoCache {
  checkedAt: number;
  hasLogo: boolean;
  buffer: Buffer | null;
  mimeType: string | null;
  updatedAt: string | null;
  fileName: string | null;
}

let brandLogoCache: BrandLogoCache | null = null;
const BRAND_LOGO_CACHE_TTL_MS = 60_000;

// Legal documents storage path & in-memory cache (zero SQL migration required)
const LEGAL_DOCS_STORAGE_PATH = 'legal/legal-documents.json';
interface LegalDocsCache {
  checkedAt: number;
  documents: Record<string, unknown> | null;
}
let legalDocsCache: LegalDocsCache | null = null;
const LEGAL_DOCS_CACHE_TTL_MS = 60_000;

// Catalogue service images map & media storage (zero SQL migration required)
const SERVICE_IMAGES_STORAGE_PATH = 'catalogue/service-images.json';
const CATALOGUE_MEDIA_PREFIX = 'catalogue/media/';
const MAX_CATALOGUE_IMAGE_BYTES = 3 * 1024 * 1024; // 3 MB
const SAFE_MEDIA_FILE_KEY_REGEX = /^[a-zA-Z0-9_-]+\.(png|jpg|jpeg|webp)$/;

interface ServiceImagesCache {
  checkedAt: number;
  map: Record<string, string>;
}
let serviceImagesCache: ServiceImagesCache | null = null;
const SERVICE_IMAGES_CACHE_TTL_MS = 60_000;

async function loadServiceImagesMap(): Promise<Record<string, string>> {
  const now = Date.now();
  if (serviceImagesCache && now - serviceImagesCache.checkedAt < SERVICE_IMAGES_CACHE_TTL_MS) {
    return serviceImagesCache.map;
  }
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    serviceImagesCache = { checkedAt: now, map: {} };
    return {};
  }
  try {
    const { data, error } = await supabase.storage
      .from(ORDER_DOCUMENTS_BUCKET)
      .download(SERVICE_IMAGES_STORAGE_PATH);
    if (error || !data) {
      serviceImagesCache = { checkedAt: now, map: {} };
      return {};
    }
    const text = await data.text();
    const parsed = JSON.parse(text) as Record<string, unknown>;
    const clean: Record<string, string> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (typeof v === 'string' && v.trim() && isValidHttpsImageUrl(v)) {
        clean[k] = v.trim();
      }
    }
    serviceImagesCache = { checkedAt: now, map: clean };
    return clean;
  } catch {
    serviceImagesCache = { checkedAt: now, map: {} };
    return {};
  }
}

async function saveServiceImageMapping(serviceId: string, imageUrl: string): Promise<void> {
  const supabase = getSupabaseAdmin();
  if (!supabase) return;
  const current = { ...(await loadServiceImagesMap()) };
  const trimmed = imageUrl.trim();
  if (trimmed) {
    current[serviceId] = trimmed;
  } else {
    delete current[serviceId];
  }
  const buffer = Buffer.from(JSON.stringify(current, null, 2), 'utf-8');
  const { error } = await supabase.storage
    .from(ORDER_DOCUMENTS_BUCKET)
    .upload(SERVICE_IMAGES_STORAGE_PATH, buffer, {
      contentType: 'text/plain',
      upsert: true,
    });
  if (error) throw error;
  serviceImagesCache = { checkedAt: Date.now(), map: current };
}

function attachServiceImages<T extends { id: string }>(
  services: T[],
  imageMap: Record<string, string>
): (T & { imageUrl?: string })[] {
  return services.map((s) => {
    const img = imageMap[s.id];
    return img ? { ...s, imageUrl: img } : s;
  });
}

const REVIEWS_STORAGE_PATH = 'reviews/customer-reviews.json';
const REVIEW_PHOTOS_PREFIX = 'reviews/photos/';
const MAX_REVIEW_PHOTO_BYTES = 2 * 1024 * 1024;
const REVIEWS_CACHE_TTL_MS = 60_000;
const SAFE_REVIEW_PHOTO_PATH_REGEX = /^\/api\/reviews\/photo\/[a-zA-Z0-9_-]+\.(png|jpg|jpeg|webp)$/;

interface StoredCustomerReview {
  id: string;
  orderId: string;
  serviceId?: string;
  serviceTitle: string;
  customerId?: string;
  customerName: string;
  customerRole?: string;
  rating: number;
  comment: string;
  photoUrl?: string;
  allowPublicTestimonial: boolean;
  approvedForPublic: boolean;
  createdAt: string;
  reviewedAt?: string;
}

let reviewsCache: { checkedAt: number; reviews: StoredCustomerReview[] } | null = null;

async function loadCustomerReviewsFromStorage(): Promise<StoredCustomerReview[]> {
  const now = Date.now();
  if (reviewsCache && now - reviewsCache.checkedAt < REVIEWS_CACHE_TTL_MS) {
    return reviewsCache.reviews;
  }
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    reviewsCache = { checkedAt: now, reviews: [] };
    return [];
  }
  try {
    const { data, error } = await supabase.storage
      .from(ORDER_DOCUMENTS_BUCKET)
      .download(REVIEWS_STORAGE_PATH);
    if (error || !data) {
      reviewsCache = { checkedAt: now, reviews: [] };
      return [];
    }
    const text = await data.text();
    const parsed = JSON.parse(text);
    const list: StoredCustomerReview[] = Array.isArray(parsed)
      ? parsed.filter((r): r is StoredCustomerReview => Boolean(r && typeof r === 'object' && r.id && r.orderId))
      : [];
    reviewsCache = { checkedAt: now, reviews: list };
    return list;
  } catch {
    reviewsCache = { checkedAt: now, reviews: [] };
    return [];
  }
}

async function saveCustomerReviewsToStorage(reviews: StoredCustomerReview[]): Promise<void> {
  const supabase = getSupabaseAdmin();
  if (!supabase) return;
  const buffer = Buffer.from(JSON.stringify(reviews, null, 2), 'utf-8');
  const { error } = await supabase.storage
    .from(ORDER_DOCUMENTS_BUCKET)
    .upload(REVIEWS_STORAGE_PATH, buffer, {
      contentType: 'text/plain',
      upsert: true,
    });
  if (error) throw error;
  reviewsCache = { checkedAt: Date.now(), reviews };
}

async function loadLegalDocumentsFromStorage(): Promise<Record<string, unknown> | null> {
  const now = Date.now();
  if (legalDocsCache && now - legalDocsCache.checkedAt < LEGAL_DOCS_CACHE_TTL_MS) {
    return legalDocsCache.documents;
  }
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    legalDocsCache = { checkedAt: now, documents: null };
    return null;
  }
  try {
    const { data, error } = await supabase.storage
      .from(ORDER_DOCUMENTS_BUCKET)
      .download(LEGAL_DOCS_STORAGE_PATH);
    if (error || !data) {
      legalDocsCache = { checkedAt: now, documents: null };
      return null;
    }
    const text = await data.text();
    const parsed = JSON.parse(text) as Record<string, unknown>;
    legalDocsCache = { checkedAt: now, documents: parsed };
    return parsed;
  } catch {
    legalDocsCache = { checkedAt: now, documents: null };
    return null;
  }
}

function sanitizeIncomingLegalDoc(raw: unknown): Record<string, unknown> | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const title = typeof obj.title === 'string' ? obj.title.trim().slice(0, 120) : '';
  const subtitle = typeof obj.subtitle === 'string' ? obj.subtitle.trim().slice(0, 500) : '';
  const effectiveDate =
    typeof obj.effectiveDate === 'string' ? obj.effectiveDate.trim().slice(0, 60) : '';
  const contactEmail =
    typeof obj.contactEmail === 'string' ? obj.contactEmail.trim().slice(0, 120) : '';
  const contactPhone =
    typeof obj.contactPhone === 'string' ? obj.contactPhone.trim().slice(0, 120) : '';
  const rawSections = Array.isArray(obj.sections) ? obj.sections : [];
  const sections = rawSections
    .filter((s): s is Record<string, unknown> => Boolean(s && typeof s === 'object'))
    .map((s, idx) => ({
      id:
        typeof s.id === 'string' && s.id.trim()
          ? s.id.trim().slice(0, 60)
          : `sec-${idx + 1}`,
      heading: typeof s.heading === 'string' ? s.heading.trim().slice(0, 200) : '',
      body: typeof s.body === 'string' ? s.body.trim().slice(0, 8000) : '',
    }))
    .filter((s) => s.heading.length > 0 && s.body.length > 0)
    .slice(0, 30);

  if (!title || sections.length === 0) return null;
  return {
    title,
    subtitle,
    effectiveDate,
    contactEmail,
    contactPhone,
    sections,
  };
}

function detectImageMimeFromMagicBytes(buf: Buffer): string | null {
  if (buf.length < 12) return null;
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return 'image/png';
  }
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return 'image/jpeg';
  }
  // WebP: RIFF....WEBP
  if (
    buf[0] === 0x52 &&
    buf[1] === 0x49 &&
    buf[2] === 0x46 &&
    buf[3] === 0x46 &&
    buf[8] === 0x57 &&
    buf[9] === 0x45 &&
    buf[10] === 0x42 &&
    buf[11] === 0x50
  ) {
    return 'image/webp';
  }
  return null;
}

async function loadBrandLogoFromStorage(): Promise<BrandLogoCache> {
  const now = Date.now();
  if (brandLogoCache && now - brandLogoCache.checkedAt < BRAND_LOGO_CACHE_TTL_MS) {
    return brandLogoCache;
  }

  const supabase = getSupabaseAdmin();
  if (!supabase) {
    brandLogoCache = {
      checkedAt: now,
      hasLogo: false,
      buffer: null,
      mimeType: null,
      updatedAt: null,
      fileName: null,
    };
    return brandLogoCache;
  }

  try {
    const { data: metaBlob, error: metaErr } = await supabase.storage
      .from(ORDER_DOCUMENTS_BUCKET)
      .download(BRAND_LOGO_META_PATH);

    if (metaErr || !metaBlob) {
      brandLogoCache = {
        checkedAt: now,
        hasLogo: false,
        buffer: null,
        mimeType: null,
        updatedAt: null,
        fileName: null,
      };
      return brandLogoCache;
    }

    const metaText = await metaBlob.text();
    const meta = JSON.parse(metaText) as {
      mimeType?: string;
      updatedAt?: string;
      fileName?: string;
    };

    const { data: imgBlob, error: imgErr } = await supabase.storage
      .from(ORDER_DOCUMENTS_BUCKET)
      .download(BRAND_LOGO_STORAGE_PATH);

    if (imgErr || !imgBlob) {
      brandLogoCache = {
        checkedAt: now,
        hasLogo: false,
        buffer: null,
        mimeType: null,
        updatedAt: null,
        fileName: null,
      };
      return brandLogoCache;
    }

    const arrayBuf = await imgBlob.arrayBuffer();
    const buffer = Buffer.from(arrayBuf);
    const detectedMime = detectImageMimeFromMagicBytes(buffer);
    const mimeType =
      detectedMime && ALLOWED_LOGO_MIMES.has(detectedMime)
        ? detectedMime
        : meta.mimeType && ALLOWED_LOGO_MIMES.has(meta.mimeType)
        ? meta.mimeType
        : 'image/png';

    brandLogoCache = {
      checkedAt: now,
      hasLogo: buffer.length > 0,
      buffer,
      mimeType,
      updatedAt: meta.updatedAt || new Date().toISOString(),
      fileName: meta.fileName || 'ohis-logo.png',
    };
    return brandLogoCache;
  } catch {
    brandLogoCache = {
      checkedAt: now,
      hasLogo: false,
      buffer: null,
      mimeType: null,
      updatedAt: null,
      fileName: null,
    };
    return brandLogoCache;
  }
}

function isContactRateLimited(ipKey: string): boolean {
  const now = Date.now();
  const recent = (contactRateMap.get(ipKey) ?? []).filter((ts) => now - ts < CONTACT_RATE_WINDOW_MS);
  if (recent.length >= CONTACT_RATE_MAX) {
    contactRateMap.set(ipKey, recent);
    return true;
  }
  recent.push(now);
  contactRateMap.set(ipKey, recent);
  if (contactRateMap.size > 500) {
    for (const [k, list] of contactRateMap.entries()) {
      if (list.every((ts) => now - ts >= CONTACT_RATE_WINDOW_MS)) {
        contactRateMap.delete(k);
      }
    }
  }
  return false;
}

function encodeFallbackSummary(meta: {
  ticketRef: string;
  email: string;
  phone?: string;
  urgency: 'Normal' | 'Urgent';
  message: string;
  ohisSummary?: string;
}): string {
  const parts = [`Ticket: ${meta.ticketRef}`, `Email: ${meta.email}`];
  if (meta.phone) parts.push(`Phone: ${meta.phone}`);
  parts.push(`Urgency: ${meta.urgency}`);
  let body = `[${parts.join(' | ')}]\n${meta.message}`;
  if (meta.ohisSummary) {
    body += `\n\nOHIS Chat Context: ${meta.ohisSummary}`;
  }
  return body;
}

function mapEscalationRow(esc: Record<string, unknown>) {
  const rawSummary = String(esc.summary ?? '');
  let cleanSummary = rawSummary;
  let ticketRef = typeof esc.ticket_ref === 'string' && esc.ticket_ref ? esc.ticket_ref : undefined;
  let contactEmail =
    typeof esc.contact_email === 'string' && esc.contact_email ? esc.contact_email : undefined;
  let contactPhone =
    typeof esc.contact_phone === 'string' && esc.contact_phone ? esc.contact_phone : undefined;
  let urgency: 'Normal' | 'Urgent' = esc.urgency === 'Urgent' ? 'Urgent' : 'Normal';
  let ohisSummary =
    typeof esc.ohis_summary === 'string' && esc.ohis_summary ? esc.ohis_summary : undefined;

  // Parse fallback header block if extended columns were not populated
  const headerMatch = rawSummary.match(/^\[([^\]]+)\]\n([\s\S]*)$/);
  if (headerMatch) {
    const metaTokens = headerMatch[1].split('|').map((t) => t.trim());
    for (const token of metaTokens) {
      if (token.startsWith('Ticket:') && !ticketRef) ticketRef = token.slice(7).trim();
      if (token.startsWith('Email:') && !contactEmail) contactEmail = token.slice(6).trim();
      if (token.startsWith('Phone:') && !contactPhone) contactPhone = token.slice(6).trim();
      if (token.startsWith('Urgency:') && token.slice(8).trim() === 'Urgent') urgency = 'Urgent';
    }
    cleanSummary = headerMatch[2].trim();
    const ctxSplit = cleanSummary.split('\n\nOHIS Chat Context:');
    if (ctxSplit.length === 2) {
      cleanSummary = ctxSplit[0].trim();
      if (!ohisSummary) ohisSummary = ctxSplit[1].trim();
    }
  }

  const id = String(esc.id);
  const status = String(esc.status ?? 'Open');
  const dbRead = typeof esc.admin_read === 'boolean' ? esc.admin_read : false;
  const adminRead = dbRead || status === 'Resolved' || fallbackReadEscalationIds.has(id);

  return {
    id,
    customerId: esc.customer_id ? String(esc.customer_id) : undefined,
    customerName: String(esc.customer_name ?? 'Visitor'),
    contactEmail,
    contactPhone,
    ticketRef,
    urgency,
    topic: String(esc.topic ?? 'Support Request'),
    summary: cleanSummary,
    ohisSummary,
    status,
    adminRead,
    threadId: esc.thread_id ? String(esc.thread_id) : undefined,
    createdAt: formatTimestampLabel(typeof esc.created_at === 'string' ? esc.created_at : null),
  };
}

function sanitizeStringArray(raw: unknown, maxItems = 12, maxLen = 220): string[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is string => typeof item === 'string')
    .map((s) => s.trim().slice(0, maxLen))
    .filter(Boolean)
    .slice(0, maxItems);
}

function sanitizeIncludedArray(raw: unknown): { title: string; detail: string }[] {
  if (!Array.isArray(raw)) return [];
  const out: { title: string; detail: string }[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const title = typeof (item as { title?: unknown }).title === 'string'
      ? (item as { title: string }).title.trim().slice(0, 120)
      : '';
    const detail = typeof (item as { detail?: unknown }).detail === 'string'
      ? (item as { detail: string }).detail.trim().slice(0, 260)
      : '';
    if (title) out.push({ title, detail: detail || 'Included in your OHIS Cyber Space delivery.' });
    if (out.length >= 10) break;
  }
  return out;
}

function sanitizeAddonsArray(raw: unknown): { id?: string; label: string; price: number }[] {
  if (!Array.isArray(raw)) return [];
  const out: { id?: string; label: string; price: number }[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const label = typeof (item as { label?: unknown }).label === 'string'
      ? (item as { label: string }).label.trim().slice(0, 120)
      : '';
    const price = Number((item as { price?: unknown }).price);
    const id = typeof (item as { id?: unknown }).id === 'string'
      ? (item as { id: string }).id.trim().slice(0, 64)
      : undefined;
    if (label && Number.isFinite(price) && price >= 0 && price <= 50_000_000) {
      out.push({ id, label, price: Math.round(price) });
    }
    if (out.length >= 16) break;
  }
  return out;
}

function requireSupabase(res: Response) {
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    res.status(503).json({
      error:
        'Supabase is not configured yet. Please add SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in Settings > Secrets.',
    });
    return null;
  }
  return supabase;
}

function generateReferenceId(prefix: string): string {
  const year = new Date().getFullYear();
  const num = crypto.randomInt(1000, 9999);
  return `${prefix}-${year}-${num}`;
}

async function assertOrderAccess(
  orderId: string,
  req: AuthedRequest,
  res: Response
): Promise<{ id: string; customer_id: string; customer_name: string; service_title: string; stage_index: number } | null> {
  const supabase = requireSupabase(res);
  if (!supabase) return null;

  const { data: order, error } = await supabase
    .from('orders')
    .select('id, customer_id, customer_name, service_title, stage_index')
    .eq('id', orderId)
    .maybeSingle();

  if (error) {
    res.status(500).json({ error: 'Could not verify order access.' });
    return null;
  }
  if (!order) {
    res.status(404).json({ error: 'Order not found.' });
    return null;
  }

  const profile = req.authProfile!;
  const isAdmin = profile.role === 'owner' || profile.role === 'staff';
  if (!isAdmin && order.customer_id !== profile.clerkUserId) {
    res.status(403).json({ error: 'You do not have permission to access this order.' });
    return null;
  }

  return order;
}

export function createApiRouter(): Router {
  const router = Router();

  // Public runtime configuration status (ONLY public publishable key, zero secrets)
  router.get('/config/status', async (_req, res) => {
    const clerkConfigured = isClerkConfigured();
    const supabaseConfigured = isSupabaseConfigured();
    const groqConfigured = isGroqConfigured();
    const groqKeyCount = getGroqKeyCount();
    const groqModel = getGroqModel();
    const geminiConfigured = Boolean(process.env.GEMINI_API_KEY?.trim());
    const paystackConfigured = isPaystackConfigured();
    const paystackMode = getPaystackMode();
    const emailConfigured = isEmailConfigured();
    const clerkHealth = clerkConfigured ? await checkClerkHealth() : { valid: false, issue: 'missing_keys' as const };
    res.json({
      clerkConfigured,
      clerkHealth,
      supabaseConfigured,
      groqConfigured,
      groqKeyCount,
      groqModel,
      geminiConfigured,
      paystackConfigured,
      paystackMode,
      emailConfigured,
      clerkPublishableKey: clerkConfigured ? getClerkPublishableKey() : '',
    });
  });

  // Public read-only Service Catalogue & Categories
  router.get('/services', async (_req, res) => {
    const supabase = getSupabaseAdmin();
    if (!supabase) {
      res.json({
        mode: 'unconfigured',
        services: getDefaultServicesFormatted(),
        categories: getDefaultCategoriesFormatted(),
      });
      return;
    }

    try {
      const [rawServices, categories, serviceImagesMap] = await Promise.all([
        fetchAllServices(supabase, false),
        fetchAllCategories(supabase, false),
        loadServiceImagesMap(),
      ]);
      const services = attachServiceImages(rawServices, serviceImagesMap);
      res.json({ mode: 'live', services, categories });
    } catch (err) {
      const info = extractSupabaseError(err);
      if (info.isMissingTable) {
        // Supabase keys are added, but 001_phase3_schema.sql has not been executed yet.
        // Return 200 with bundled defaults so the public website loads cleanly without crashing.
        res.json({
          mode: 'schema_pending',
          services: getDefaultServicesFormatted(),
          categories: getDefaultCategoriesFormatted(),
          setupMessage:
            'Supabase is connected! Run supabase/migrations/001_phase3_schema.sql in your Supabase SQL Editor to create the live database tables.',
        });
        return;
      }

      const setupMessage = info.isInvalidKey
        ? 'Supabase rejected SUPABASE_SERVICE_ROLE_KEY ("Invalid API key"). In Supabase Dashboard > Project Settings > API Keys, copy the Secret / service_role key matching your SUPABASE_URL project and update Settings > Secrets.'
        : `Could not query Supabase (${info.code || 'connection error'}: ${info.message}). Verify SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in Settings > Secrets.`;

      console.warn('[GET /api/services Fallback]', info.code || 'WARN', info.message);
      res.json({
        mode: 'fallback',
        services: getDefaultServicesFormatted(),
        categories: getDefaultCategoriesFormatted(),
        setupMessage,
      });
    }
  });

  // Verified signed-in profile & server-assigned role
  router.get('/me', requireAuth, (req: AuthedRequest, res) => {
    res.json({ profile: req.authProfile });
  });

  // Full scoped workspace for authenticated customer (or all records for owner/staff)
  router.get('/workspace', requireAuth, async (req: AuthedRequest, res) => {
    const supabase = requireSupabase(res);
    if (!supabase) return;

    const profile = req.authProfile!;
    const isAdmin = profile.role === 'owner' || profile.role === 'staff';

    try {
      const [rawServices, categories, serviceImagesMap] = await Promise.all([
        fetchAllServices(supabase, isAdmin),
        fetchAllCategories(supabase, isAdmin),
        loadServiceImagesMap(),
      ]);
      const services = attachServiceImages(rawServices, serviceImagesMap);

      const ordersQuery = supabase
        .from('orders')
        .select('*')
        .order('created_at', { ascending: false });
      if (!isAdmin) ordersQuery.eq('customer_id', profile.clerkUserId);

      const quotesQuery = supabase
        .from('quotations')
        .select('*')
        .order('created_at', { ascending: false });
      if (!isAdmin) quotesQuery.eq('customer_id', profile.clerkUserId);

      const paymentsQuery = supabase
        .from('payments')
        .select('*')
        .order('created_at', { ascending: false });
      if (!isAdmin) paymentsQuery.eq('customer_id', profile.clerkUserId);

      const threadsQuery = supabase
        .from('message_threads')
        .select('*')
        .order('updated_at', { ascending: false });
      if (!isAdmin) threadsQuery.eq('customer_id', profile.clerkUserId);

      const escalationsQuery = isAdmin
        ? supabase.from('escalations').select('*').order('created_at', { ascending: false })
        : supabase
            .from('escalations')
            .select('*')
            .eq('customer_id', profile.clerkUserId)
            .order('created_at', { ascending: false });

      const [ordersRes, quotesRes, paymentsRes, threadsRes, escalationsRes] = await Promise.all([
        ordersQuery,
        quotesQuery,
        paymentsQuery,
        threadsQuery,
        escalationsQuery,
      ]);

      if (ordersRes.error) throw ordersRes.error;
      if (quotesRes.error) throw quotesRes.error;
      if (paymentsRes.error) throw paymentsRes.error;
      if (threadsRes.error) throw threadsRes.error;
      if (escalationsRes.error) throw escalationsRes.error;

      const allOrderRows = ordersRes.data ?? [];
      // Staff see orders explicitly assigned to them plus the Unassigned Queue; Owners see all.
      const orderRows =
        profile.role === 'staff'
          ? allOrderRows.filter((o) => canProfileAccessOrder(profile, o))
          : allOrderRows;
      const orderIds = orderRows.map((o) => String(o.id));
      const allowedOrderIdSet = new Set(orderIds);
      const orderAssigneeMap = new Map<string, string | null>();
      for (const o of allOrderRows) {
        orderAssigneeMap.set(
          String(o.id),
          typeof o.assigned_to_user_id === 'string' && o.assigned_to_user_id.trim()
            ? String(o.assigned_to_user_id)
            : null
        );
      }

      const quoteRows =
        profile.role === 'staff'
          ? (quotesRes.data ?? []).filter((q) => allowedOrderIdSet.has(String(q.order_id)))
          : quotesRes.data ?? [];
      const quoteIds = quoteRows.map((q) => String(q.id));
      const paymentRows =
        profile.role === 'staff'
          ? (paymentsRes.data ?? []).filter((p) => allowedOrderIdSet.has(String(p.order_id)))
          : paymentsRes.data ?? [];
      const threadRows =
        profile.role === 'staff'
          ? (threadsRes.data ?? []).filter(
              (t) => !t.order_id || allowedOrderIdSet.has(String(t.order_id))
            )
          : threadsRes.data ?? [];
      const threadIds = threadRows.map((t) => String(t.id));

      const [timelineRes, filesRes, lineItemsRes, messagesRes] = await Promise.all([
        orderIds.length > 0
          ? supabase
              .from('order_timeline_events')
              .select('*')
              .in('order_id', orderIds)
              .order('created_at', { ascending: true })
          : Promise.resolve({ data: [], error: null }),
        orderIds.length > 0
          ? supabase
              .from('order_files')
              .select('*')
              .in('order_id', orderIds)
              .order('created_at', { ascending: true })
          : Promise.resolve({ data: [], error: null }),
        quoteIds.length > 0
          ? supabase
              .from('quotation_line_items')
              .select('*')
              .in('quotation_id', quoteIds)
              .order('sort_order', { ascending: true })
          : Promise.resolve({ data: [], error: null }),
        threadIds.length > 0
          ? supabase
              .from('messages')
              .select('*')
              .in('thread_id', threadIds)
              .order('created_at', { ascending: true })
          : Promise.resolve({ data: [], error: null }),
      ]);

      if (timelineRes.error) throw timelineRes.error;
      if (filesRes.error) throw filesRes.error;
      if (lineItemsRes.error) throw lineItemsRes.error;
      if (messagesRes.error) throw messagesRes.error;

      const orders = orderRows.map((o) => {
        const stageIndex = Number(o.stage_index ?? 1);
        const statusLabel = String(o.status_label);
        const derivedCustomerAction =
          typeof o.action_required_by === 'string'
            ? (o.action_required_by as 'none' | 'customer' | 'admin')
            : statusLabel === 'Declined'
            ? 'none'
            : stageIndex === 3 || stageIndex === 4 || stageIndex === 7
            ? 'customer'
            : stageIndex === 1 || stageIndex === 2 || stageIndex === 8
            ? 'admin'
            : 'none';

        return {
          id: String(o.id),
          customerId: String(o.customer_id),
          customerName: String(o.customer_name),
          serviceId: String(o.service_id),
          serviceTitle: String(o.service_title),
          amount: o.amount === null ? null : Number(o.amount),
          paidAmount: Number(o.paid_amount ?? 0),
          stageIndex,
          statusLabel,
          expectedDelivery: String(o.expected_delivery),
          paystackRef: o.paystack_ref ? String(o.paystack_ref) : undefined,
          notes: String(o.notes ?? ''),
          speed: (o.speed === 'Express' ? 'Express' : 'Standard') as 'Standard' | 'Express',
          pageCount: typeof o.page_count === 'number' ? o.page_count : 1,
          complexityTier: (o.complexity_tier === 'Complex' ? 'Complex' : 'Standard') as
            | 'Standard'
            | 'Complex',
          actionRequiredBy: derivedCustomerAction,
          actionRequiredNote:
            typeof o.action_required_note === 'string' && o.action_required_note
              ? o.action_required_note
              : undefined,
          declineReason:
            typeof o.decline_reason === 'string' && o.decline_reason
              ? o.decline_reason
              : undefined,
          revisionsUsed: typeof o.revisions_used === 'number' ? o.revisions_used : 0,
          includedRevisions: typeof o.included_revisions === 'number' ? o.included_revisions : 2,
          revisionPolicy:
            typeof o.revision_policy === 'string' && o.revision_policy
              ? o.revision_policy
              : 'Includes up to 2 rounds of reasonable adjustments aligned to your original brief.',
          quotationModeSnapshot:
            typeof o.quotation_mode_snapshot === 'string'
              ? o.quotation_mode_snapshot
              : undefined,
          addonsSelected: Array.isArray(o.addons_selected) ? o.addons_selected : [],
          assignedToUserId:
            typeof o.assigned_to_user_id === 'string' && o.assigned_to_user_id.trim()
              ? String(o.assigned_to_user_id)
              : null,
          assignedToName:
            typeof o.assigned_to_name === 'string' && o.assigned_to_name.trim()
              ? String(o.assigned_to_name)
              : null,
          assignedAt: o.assigned_at ? formatTimestampLabel(String(o.assigned_at)) : undefined,
          createdAt: formatTimestampLabel(o.created_at),
          files: (filesRes.data ?? [])
            .filter((f) => f.order_id === o.id)
            .map((f) => ({
              id: String(f.id),
              name: String(f.name),
              sizeLabel: String(f.size_label),
              uploadedAt: formatTimestampLabel(f.created_at),
              uploadedBy: (f.uploaded_by === 'admin' ? 'admin' : 'customer') as 'customer' | 'admin',
              kind: (f.kind === 'deliverable' ? 'deliverable' : 'input') as 'input' | 'deliverable',
              storagePath: String(f.storage_path),
            })),
          timeline: (timelineRes.data ?? [])
            .filter((e) => e.order_id === o.id)
            .map((e) => ({
              stage: Number(e.stage),
              title: String(e.title),
              detail: String(e.detail),
              timestamp: formatTimestampLabel(e.created_at),
            })),
        };
      });

      const quotations = quoteRows.map((q) => ({
        id: String(q.id),
        orderId: String(q.order_id),
        customerId: String(q.customer_id),
        customerName: String(q.customer_name),
        serviceTitle: String(q.service_title),
        type: (q.type === 'Automatic' ? 'Automatic' : 'Owner-Reviewed') as
          | 'Automatic'
          | 'Owner-Reviewed',
        amount: Number(q.amount),
        validDays: Number(q.valid_days ?? 7),
        status: String(q.status),
        createdAt: formatTimestampLabel(q.created_at),
        lineItems: (lineItemsRes.data ?? [])
          .filter((li) => li.quotation_id === q.id)
          .map((li) => ({
            label: String(li.label),
            amount: Number(li.amount),
          })),
      }));

      const receipts = paymentRows.map((p) => {
        const refStr = String(p.ref);
        const isLiveProvider = p.provider === 'paystack' && !refStr.startsWith('DEMO-');
        return {
          ref: refStr,
          orderId: String(p.order_id),
          customerId: p.customer_id ? String(p.customer_id) : undefined,
          quoteId: p.quotation_id ? String(p.quotation_id) : undefined,
          serviceTitle: String(p.service_title),
          method: isLiveProvider ? String(p.method) : 'Demo Payment (Test Mode)',
          provider: isLiveProvider ? ('paystack' as const) : ('manual' as const),
          paymentType:
            p.payment_type === 'deposit' || p.payment_type === 'balance'
              ? (p.payment_type as 'deposit' | 'balance')
              : ('full' as const),
          amount: Number(p.amount),
          status: 'Confirmed' as const,
          date: formatTimestampLabel(p.created_at),
        };
      });

      const threads = threadRows.map((t) => ({
        id: String(t.id),
        orderId: t.order_id ? String(t.order_id) : undefined,
        customerId: t.customer_id ? String(t.customer_id) : undefined,
        eyebrow: String(t.eyebrow),
        title: String(t.title),
        subtitle: String(t.subtitle),
        assignedTo: String(t.assigned_to),
        assignedToUserId: t.order_id ? (orderAssigneeMap.get(String(t.order_id)) ?? null) : null,
        unreadCount: Number(t.unread_count ?? 0),
        lastUpdated: formatTimestampLabel(t.updated_at),
        isAiThread: Boolean(t.is_ai_thread),
        messages: (messagesRes.data ?? [])
          .filter((m) => m.thread_id === t.id)
          .map((m) => ({
            id: String(m.id),
            sender: String(m.sender),
            senderLabel: String(m.sender_label),
            text: String(m.body),
            timestamp: formatTimestampLabel(m.created_at),
            createdAtIso: typeof m.created_at === 'string' ? m.created_at : undefined,
            attachmentName: m.attachment_name ? String(m.attachment_name) : undefined,
          })),
      }));

      const escalations = (escalationsRes.data ?? []).map((esc) =>
        mapEscalationRow(esc as Record<string, unknown>)
      );

      let customers: {
        clerkUserId: string;
        fullName: string;
        email: string;
        phone: string | null;
        role: string;
        ordersCount: number;
        totalSpent: number;
        joinedAt: string;
      }[] = [];

      let teamMembers: {
        clerkUserId: string;
        fullName: string;
        email: string;
        role: 'customer' | 'staff' | 'owner';
        specialties: string[];
        isProtectedOwner: boolean;
        joinedAt: string;
      }[] = [];

      let staffInvites: {
        id: string;
        email: string;
        fullName: string;
        role: 'staff' | 'owner';
        specialties: string[];
        createdAt: string;
      }[] = [];

      let dispatchSchemaPending = false;

      if (isAdmin) {
        let profileRows: Record<string, unknown>[] | null = null;
        const { data: fullProfRows, error: profErr } = await supabase
          .from('profiles')
          .select('clerk_user_id, email, full_name, phone, role, specialties, created_at')
          .order('created_at', { ascending: false });

        if (profErr && isMissingColumnError(profErr)) {
          dispatchSchemaPending = true;
          const { data: fbRows } = await supabase
            .from('profiles')
            .select('clerk_user_id, email, full_name, phone, role, created_at')
            .order('created_at', { ascending: false });
          profileRows = (fbRows as Record<string, unknown>[] | null) ?? null;
        } else if (!profErr && fullProfRows) {
          profileRows = fullProfRows as Record<string, unknown>[];
        }

        if (profileRows) {
          const orderStatsByCustomer = new Map<string, { count: number; spent: number }>();
          for (const o of orders) {
            if (!o.customerId) continue;
            const prev = orderStatsByCustomer.get(o.customerId) ?? { count: 0, spent: 0 };
            prev.count += 1;
            prev.spent += o.paidAmount;
            orderStatsByCustomer.set(o.customerId, prev);
          }

          customers = profileRows
            .filter((p) => p.role === 'customer' || orderStatsByCustomer.has(String(p.clerk_user_id)))
            .map((p) => {
              const cid = String(p.clerk_user_id);
              const stats = orderStatsByCustomer.get(cid) ?? { count: 0, spent: 0 };
              return {
                clerkUserId: cid,
                fullName: String(p.full_name),
                email: String(p.email),
                phone: p.phone ? String(p.phone) : null,
                role: String(p.role),
                ordersCount: stats.count,
                totalSpent: stats.spent,
                joinedAt: formatTimestampLabel(p.created_at as string | null),
              };
            });

          teamMembers = profileRows.map((p) => ({
            clerkUserId: String(p.clerk_user_id),
            fullName: String(p.full_name),
            email: String(p.email),
            role: (VALID_ROLES.has(String(p.role)) ? String(p.role) : 'customer') as
              | 'customer'
              | 'staff'
              | 'owner',
            specialties: sanitizeSpecialties(p.specialties),
            isProtectedOwner: isProtectedOwnerEmail(String(p.email)),
            joinedAt: formatTimestampLabel(p.created_at as string | null),
          }));
        }

        if (profile.role === 'owner') {
          const { data: invRows, error: invErr } = await supabase
            .from('staff_invites')
            .select('id, email, full_name, role, specialties, created_at')
            .order('created_at', { ascending: false });

          if (invErr) {
            const info = extractSupabaseError(invErr);
            if (info.isMissingTable) {
              dispatchSchemaPending = true;
            }
          } else if (invRows) {
            staffInvites = invRows.map((inv) => ({
              id: String(inv.id),
              email: String(inv.email),
              fullName: String(inv.full_name || inv.email),
              role: inv.role === 'owner' ? 'owner' : 'staff',
              specialties: sanitizeSpecialties(inv.specialties),
              createdAt: formatTimestampLabel(inv.created_at),
            }));
          }
        }
      }

      res.json({
        profile,
        categories,
        services,
        orders,
        quotations,
        receipts,
        threads,
        escalations,
        customers,
        teamMembers,
        staffInvites,
        dispatchSchemaPending,
      });
    } catch (err) {
      const info = extractSupabaseError(err);
      if (info.isMissingTable) {
        console.warn('[GET /api/workspace Setup]', info.code || 'SCHEMA', info.message);
        res.status(503).json({
          error:
            'Database tables are not created yet. Please run supabase/migrations/001_phase3_schema.sql in your Supabase SQL Editor and refresh.',
        });
        return;
      }
      if (info.isInvalidKey) {
        console.warn('[GET /api/workspace Setup]', 'INVALID_KEY', info.message);
        res.status(503).json({
          error:
            'Supabase rejected SUPABASE_SERVICE_ROLE_KEY ("Invalid API key"). Copy the Secret / service_role key matching your SUPABASE_URL project in Supabase Dashboard > Project Settings > API Keys and update Settings > Secrets.',
        });
        return;
      }
      console.error('[GET /api/workspace Error]', info.code || 'ERR', info.message);
      res.status(500).json({ error: 'Could not load your OHIS Cyber Space workspace right now.' });
    }
  });

  // Submit a new live service request (server calculates authoritative 3-mode quote from Supabase rules)
  router.post('/orders', requireAuth, async (req: AuthedRequest, res) => {
    const supabase = requireSupabase(res);
    if (!supabase) return;

    const profile = req.authProfile!;
    const serviceId = typeof req.body?.serviceId === 'string' ? req.body.serviceId.trim() : '';
    const tierId = typeof req.body?.tierId === 'string' ? req.body.tierId.trim() : '';
    const speed: 'Standard' | 'Express' = req.body?.speed === 'Express' ? 'Express' : 'Standard';
    const complexity: 'Standard' | 'Complex' =
      req.body?.complexity === 'Complex' ? 'Complex' : 'Standard';
    const pageCountRaw = Number(req.body?.pageCount ?? 1);
    const pageCount = Number.isFinite(pageCountRaw)
      ? Math.max(1, Math.min(500, Math.round(pageCountRaw)))
      : 1;
    const rawAddonIds = Array.isArray(req.body?.addonIds) ? req.body.addonIds : [];
    const addonIds = rawAddonIds.filter((id: unknown): id is string => typeof id === 'string');
    const notes = typeof req.body?.notes === 'string' ? req.body.notes.trim() : '';

    if (!serviceId) {
      res.status(400).json({ error: 'Please select a valid service.' });
      return;
    }
    if (!notes || notes.length > 4000) {
      res.status(400).json({ error: 'Please describe your requirements (under 4,000 characters).' });
      return;
    }

    try {
      const { data: service, error: srvErr } = await supabase
        .from('services')
        .select('*')
        .eq('id', serviceId)
        .eq('is_active', true)
        .maybeSingle();

      if (srvErr) throw srvErr;
      if (!service) {
        res.status(404).json({ error: 'Selected service was not found.' });
        return;
      }

      const { data: serviceAddons, error: addonErr } = await supabase
        .from('service_addons')
        .select('*')
        .eq('service_id', service.id);
      if (addonErr) throw addonErr;

      const selectedAddons = (serviceAddons ?? []).filter((a) => addonIds.includes(String(a.id)));
      const availableTiers = sanitizePricingTiers(service.pricing_tiers);
      const selectedTier =
        tierId && availableTiers.length > 0
          ? availableTiers.find((t) => t.id === tierId) ?? null
          : null;

      const includedRevisions =
        typeof service.included_revisions === 'number' ? service.included_revisions : 2;
      const revisionPolicy =
        typeof service.revision_policy === 'string' && service.revision_policy.trim()
          ? service.revision_policy.trim()
          : `Includes up to ${includedRevisions} rounds of reasonable adjustments aligned to your original brief.`;

      const quoteCalc = calculateAuthoritativeQuote({
        service: {
          name: String(service.name),
          quoteMode: String(service.quote_mode),
          basePrice: Number(service.base_price),
          expressFee: Number(service.express_fee),
          expressLabel: String(service.express_label),
          perPagePrice:
            typeof service.per_page_price === 'number'
              ? service.per_page_price
              : service.quote_mode === 'Per-Page'
              ? 150
              : 0,
          complexSurcharge:
            typeof service.complex_surcharge === 'number' ? service.complex_surcharge : 2000,
          approvalRequired:
            typeof service.approval_required === 'boolean' ? service.approval_required : false,
          allowDeposit:
            typeof service.allow_deposit === 'boolean'
              ? service.allow_deposit
              : Number(service.base_price) >= 10000,
          depositPercent:
            typeof service.deposit_percent === 'number' ? service.deposit_percent : 50,
          includedRevisions,
          revisionPolicy,
        },
        selectedTier,
        speed,
        complexity,
        pageCount,
        selectedAddons: selectedAddons.map((a) => ({
          label: String(a.label),
          price: Number(a.price),
        })),
      });

      const isAutoQuote = quoteCalc.isInstantQuote;
      const total = quoteCalc.total;
      const orderId = generateReferenceId('OHIS');
      const quoteId = generateReferenceId('QT');
      const threadId = `thread-${orderId}`;
      const orderServiceTitle = selectedTier
        ? `${service.name} — ${selectedTier.name}`
        : String(service.name);

      const effectiveTurnaround = selectedTier?.turnaround || String(service.turnaround);
      const expectedDelivery =
        speed === 'Express'
          ? 'Within 6–12 hours after payment'
          : `${effectiveTurnaround} after payment`;

      const baseOrderRow = {
        id: orderId,
        customer_id: profile.clerkUserId,
        customer_name: profile.fullName,
        service_id: service.id,
        service_title: orderServiceTitle,
        amount: isAutoQuote ? total : null,
        paid_amount: 0,
        stage_index: isAutoQuote ? 4 : 2,
        status_label: isAutoQuote ? 'Awaiting Payment' : 'Under Review',
        expected_delivery: isAutoQuote ? expectedDelivery : 'Pending owner quote',
        notes: selectedTier ? `[Selected Package: ${selectedTier.name}]\n${notes}` : notes,
        speed,
        addons_selected: selectedAddons.map((a) => a.label),
      };

      const extendedOrderRow = {
        ...baseOrderRow,
        page_count: pageCount,
        complexity_tier: complexity,
        action_required_by: isAutoQuote ? 'customer' : 'admin',
        action_required_note: isAutoQuote
          ? `Automatic quotation ${quoteId} (₦${total.toLocaleString('en-NG')}) is ready for payment.`
          : null,
        included_revisions: includedRevisions,
        revision_policy: revisionPolicy,
        quotation_mode_snapshot: quoteCalc.proposalMode,
      };

      const { error: orderErr } = await supabase.from('orders').insert(extendedOrderRow);
      if (orderErr) {
        if (isMissingColumnError(orderErr)) {
          const { error: baseErr } = await supabase.from('orders').insert(baseOrderRow);
          if (baseErr) throw baseErr;
        } else {
          throw orderErr;
        }
      }

      const timelineRows = [
        {
          order_id: orderId,
          stage: 1,
          title: 'Request Received',
          detail: `Service request submitted (${selectedTier ? `${selectedTier.name} package, ` : ''}${complexity} scope${pageCount > 1 ? `, ${pageCount} pages` : ''}).`,
        },
        {
          order_id: orderId,
          stage: 2,
          title: 'Under Review',
          detail: isAutoQuote
            ? 'Standard scope verified automatically against OHIS Cyber Space pricing rules.'
            : quoteCalc.requiresOwnerReview
            ? `Estimated at ₦${total.toLocaleString('en-NG')} — queued for OHIS Cyber Space owner approval before payment opens.`
            : 'Queued for OHIS Cyber Space owner assessment and custom quotation.',
        },
      ];

      if (isAutoQuote) {
        timelineRows.push(
          {
            order_id: orderId,
            stage: 3,
            title: 'Quotation Issued',
            detail: `₦${total.toLocaleString('en-NG')} automatic quotation (${quoteId}).`,
          },
          {
            order_id: orderId,
            stage: 4,
            title: 'Awaiting Payment',
            detail: `Ready for secure Paystack checkout (${quoteId}).`,
          }
        );

        const { error: quoteErr } = await supabase.from('quotations').insert({
          id: quoteId,
          order_id: orderId,
          customer_id: profile.clerkUserId,
          customer_name: profile.fullName,
          service_title: service.name,
          type: 'Automatic',
          amount: total,
          valid_days: 7,
          status: 'Awaiting Approval',
        });
        if (quoteErr) throw quoteErr;

        const lineItems = quoteCalc.lineItems.map((item, idx) => ({
          quotation_id: quoteId,
          label: item.label,
          amount: item.amount,
          sort_order: idx,
        }));

        const { error: lineErr } = await supabase.from('quotation_line_items').insert(lineItems);
        if (lineErr) throw lineErr;
      }

      const { error: tlErr } = await supabase.from('order_timeline_events').insert(timelineRows);
      if (tlErr) throw tlErr;

      // Create direct order support thread
      await supabase.from('message_threads').insert({
        id: threadId,
        order_id: orderId,
        customer_id: profile.clerkUserId,
        eyebrow: orderId,
        title: service.name,
        subtitle: 'Assigned to OHIS Cyber Space Specialist · Direct Order Thread',
        assigned_to: 'OHIS Cyber Space Specialist',
        is_ai_thread: false,
        unread_count: 0,
      });

      await supabase.from('messages').insert({
        thread_id: threadId,
        sender: 'assistant',
        sender_label: 'OHIS',
        body: isAutoQuote
          ? `Hello ${profile.fullName}! We received your request ${orderId} for ${service.name}. Your automatic quotation ${quoteId} (₦${total.toLocaleString('en-NG')}) is ready for checkout in your Quotations tab.`
          : quoteCalc.requiresOwnerReview
          ? `Hello ${profile.fullName}! We received your request ${orderId} for ${service.name} (provisional rule estimate ₦${total.toLocaleString('en-NG')}). Our OHIS Cyber Space owner will verify your scope and confirm your quotation shortly.`
          : `Hello ${profile.fullName}! We received your custom request ${orderId} for ${service.name}. The OHIS Cyber Space owner will assess your requirements and send a tailored quotation shortly.`,
      });

      // Fire non-blocking email alerts (active when RESEND_API_KEY is configured)
      void sendTransactionalEmail({
        to: profile.email,
        subject: isAutoQuote
          ? `Quotation Ready (${orderId}) — OHIS Cyber Space`
          : `Request Received (${orderId}) — OHIS Cyber Space`,
        heading: isAutoQuote
          ? `Your quotation for ${service.name} is ready`
          : `We received your request for ${service.name}`,
        intro: isAutoQuote
          ? `Hello ${profile.fullName}, your request ${orderId} has been priced automatically using OHIS Cyber Space approved rates.`
          : `Hello ${profile.fullName}, thank you for submitting request ${orderId}. Our team is reviewing your details and will issue a confirmed quotation shortly.`,
        details: [
          { label: 'Order Reference', value: orderId },
          { label: 'Service', value: String(service.name) },
          { label: 'Quotation Type', value: quoteCalc.proposalMode },
          ...(isAutoQuote
            ? [{ label: 'Total Amount', value: `₦${total.toLocaleString('en-NG')}` }]
            : []),
        ],
      });

      void sendTransactionalEmail({
        to: getOwnerNotificationEmails(),
        subject: `[New Request] ${orderId} · ${service.name}`,
        heading: `New ${quoteCalc.proposalMode} Request`,
        intro: `${profile.fullName} (${profile.email}) submitted a new request for ${service.name}.`,
        details: [
          { label: 'Order ID', value: orderId },
          { label: 'Customer', value: `${profile.fullName} (${profile.email})` },
          { label: 'Mode', value: quoteCalc.proposalMode },
          { label: 'Estimate / Total', value: `₦${total.toLocaleString('en-NG')}` },
        ],
        actionNote: notes.slice(0, 320),
      });

      res.status(201).json({
        orderId,
        quoteId: isAutoQuote ? quoteId : null,
        isAutoQuote,
        proposalMode: quoteCalc.proposalMode,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Order creation failed';
      console.error('[POST /api/orders Error]', msg);
      res.status(500).json({ error: 'Could not submit your request. Please try again.' });
    }
  });

  // Issue short-lived signed upload URL for private order document vault
  router.post('/orders/:orderId/files/upload-url', requireAuth, async (req: AuthedRequest, res) => {
    const supabase = requireSupabase(res);
    if (!supabase) return;

    const orderId = req.params.orderId;
    const order = await assertOrderAccess(orderId, req, res);
    if (!order) return;

    const rawFileName = typeof req.body?.fileName === 'string' ? req.body.fileName : '';
    const mimeType =
      typeof req.body?.mimeType === 'string' && req.body.mimeType.trim()
        ? req.body.mimeType.trim().toLowerCase()
        : 'application/octet-stream';
    const sizeBytes = Number(req.body?.sizeBytes);
    const requestedKind = req.body?.kind === 'deliverable' ? 'deliverable' : 'input';

    const profile = req.authProfile!;
    const isAdmin = profile.role === 'owner' || profile.role === 'staff';
    if (requestedKind === 'deliverable' && !isAdmin) {
      res.status(403).json({ error: 'Only OHIS Cyber Space administrators can upload deliverables.' });
      return;
    }

    const sanitized = sanitizeFileName(rawFileName);
    if (!sanitized) {
      res.status(400).json({
        error:
          'Unsupported file type or invalid filename. Allowed formats: PDF, DOC, DOCX, XLS, XLSX, PPT, PPTX, CSV, TXT, PNG, JPG, WEBP, ZIP.',
      });
      return;
    }

    if (mimeType !== 'application/octet-stream' && !ALLOWED_MIME_TYPES.has(mimeType)) {
      res.status(400).json({ error: 'This file MIME type is not permitted for upload.' });
      return;
    }

    if (!Number.isFinite(sizeBytes) || sizeBytes <= 0 || sizeBytes > MAX_FILE_BYTES) {
      res.status(400).json({ error: 'File size must be greater than 0 bytes and under 25 MB.' });
      return;
    }

    const storagePath = buildSafeOrderStoragePath(order.id, requestedKind, sanitized.safeName);

    try {
      const { data, error } = await supabase.storage
        .from(ORDER_DOCUMENTS_BUCKET)
        .createSignedUploadUrl(storagePath);

      if (error || !data) {
        console.error('[Signed Upload URL Error]', error?.message);
        res.status(503).json({
          error:
            'Could not initialize private file storage. Ensure the order-documents bucket exists by running supabase/migrations/001_phase3_schema.sql.',
        });
        return;
      }

      res.json({
        signedUrl: data.signedUrl,
        token: data.token,
        storagePath,
        safeFileName: sanitized.safeName,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Upload URL error';
      console.error('[POST upload-url Error]', msg);
      res.status(500).json({ error: 'Could not prepare file upload.' });
    }
  });

  // Record uploaded private file metadata after successful upload to Supabase Storage
  router.post('/orders/:orderId/files', requireAuth, async (req: AuthedRequest, res) => {
    const supabase = requireSupabase(res);
    if (!supabase) return;

    const orderId = req.params.orderId;
    const order = await assertOrderAccess(orderId, req, res);
    if (!order) return;

    const profile = req.authProfile!;
    const isAdmin = profile.role === 'owner' || profile.role === 'staff';
    const kind = req.body?.kind === 'deliverable' ? 'deliverable' : 'input';
    if (kind === 'deliverable' && !isAdmin) {
      res.status(403).json({ error: 'Only OHIS Cyber Space administrators can attach deliverables.' });
      return;
    }

    const storagePath = typeof req.body?.storagePath === 'string' ? req.body.storagePath.trim() : '';
    const expectedPrefix = `orders/${order.id.replace(/[^a-zA-Z0-9_-]/g, '')}/${kind}s/`;
    if (!storagePath.startsWith(expectedPrefix) || storagePath.includes('..')) {
      res.status(400).json({ error: 'Invalid storage path for this order.' });
      return;
    }

    const sanitized = sanitizeFileName(typeof req.body?.name === 'string' ? req.body.name : '');
    if (!sanitized) {
      res.status(400).json({ error: 'Invalid file name.' });
      return;
    }

    const sizeBytes = Number(req.body?.sizeBytes);
    if (!Number.isFinite(sizeBytes) || sizeBytes <= 0 || sizeBytes > MAX_FILE_BYTES) {
      res.status(400).json({ error: 'Invalid file size.' });
      return;
    }

    const mimeType =
      typeof req.body?.mimeType === 'string' && ALLOWED_MIME_TYPES.has(req.body.mimeType.toLowerCase())
        ? req.body.mimeType.toLowerCase()
        : 'application/octet-stream';

    try {
      const { data: inserted, error } = await supabase
        .from('order_files')
        .insert({
          order_id: order.id,
          uploader_id: profile.clerkUserId,
          name: sanitized.safeName,
          storage_path: storagePath,
          mime_type: mimeType,
          size_bytes: Math.round(sizeBytes),
          size_label: formatBytesLabel(sizeBytes),
          uploaded_by: isAdmin && kind === 'deliverable' ? 'admin' : 'customer',
          kind,
        })
        .select('*')
        .single();

      if (error) throw error;

      res.status(201).json({
        file: {
          id: String(inserted.id),
          name: String(inserted.name),
          sizeLabel: String(inserted.size_label),
          uploadedAt: formatTimestampLabel(inserted.created_at),
          uploadedBy: inserted.uploaded_by,
          kind: inserted.kind,
          storagePath: String(inserted.storage_path),
        },
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Metadata save failed';
      console.error('[POST order files Error]', msg);
      res.status(500).json({ error: 'Could not save uploaded file record.' });
    }
  });

  // Generate 120-second signed private download URL after strict ownership/admin check
  router.get('/orders/:orderId/files/:fileId/download-url', requireAuth, async (req: AuthedRequest, res) => {
    const supabase = requireSupabase(res);
    if (!supabase) return;

    const order = await assertOrderAccess(req.params.orderId, req, res);
    if (!order) return;

    try {
      const { data: fileRow, error: rowErr } = await supabase
        .from('order_files')
        .select('id, name, storage_path')
        .eq('id', req.params.fileId)
        .eq('order_id', order.id)
        .maybeSingle();

      if (rowErr) throw rowErr;
      if (!fileRow) {
        res.status(404).json({ error: 'File not found on this order.' });
        return;
      }

      const { data: signed, error: signErr } = await supabase.storage
        .from(ORDER_DOCUMENTS_BUCKET)
        .createSignedUrl(fileRow.storage_path, 120, { download: fileRow.name });

      if (signErr || !signed) {
        res.status(500).json({ error: 'Could not generate secure download link.' });
        return;
      }

      res.json({ signedUrl: signed.signedUrl, name: fileRow.name });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Download URL error';
      console.error('[GET download-url Error]', msg);
      res.status(500).json({ error: 'Could not download file.' });
    }
  });

  // Customer confirms completed delivery
  router.post('/orders/:orderId/confirm-delivery', requireAuth, async (req: AuthedRequest, res) => {
    const supabase = requireSupabase(res);
    if (!supabase) return;

    const order = await assertOrderAccess(req.params.orderId, req, res);
    if (!order) return;

    try {
      const baseUpdate = {
        stage_index: 10,
        status_label: 'Completed',
        expected_delivery: 'Delivered',
        updated_at: new Date().toISOString(),
      };
      const { error: updErr } = await supabase
        .from('orders')
        .update({ ...baseUpdate, action_required_by: 'none', action_required_note: null })
        .eq('id', order.id);
      if (updErr) {
        if (isMissingColumnError(updErr)) {
          const { error: fallbackErr } = await supabase
            .from('orders')
            .update(baseUpdate)
            .eq('id', order.id);
          if (fallbackErr) throw fallbackErr;
        } else {
          throw updErr;
        }
      }

      await supabase.from('order_timeline_events').insert([
        {
          order_id: order.id,
          stage: 9,
          title: 'Ready for Delivery',
          detail: 'Final deliverables unlocked.',
        },
        {
          order_id: order.id,
          stage: 10,
          title: 'Completed',
          detail: 'Customer confirmed delivery as satisfactory.',
        },
      ]);

      res.json({ ok: true });
    } catch (err) {
      console.error('[confirm-delivery Error]', err);
      res.status(500).json({ error: 'Could not confirm order delivery.' });
    }
  });

  // Customer requests revision
  router.post('/orders/:orderId/request-revision', requireAuth, async (req: AuthedRequest, res) => {
    const supabase = requireSupabase(res);
    if (!supabase) return;

    const order = await assertOrderAccess(req.params.orderId, req, res);
    if (!order) return;

    const note =
      typeof req.body?.note === 'string' && req.body.note.trim()
        ? req.body.note.trim().slice(0, 1500)
        : 'Requested adjustments to deliverable.';

    try {
      const { data: fullOrder } = await supabase
        .from('orders')
        .select('revisions_used')
        .eq('id', order.id)
        .maybeSingle();
      const nextRevisions =
        typeof fullOrder?.revisions_used === 'number' ? fullOrder.revisions_used + 1 : 1;

      const baseUpdate = {
        stage_index: 8,
        status_label: 'Revision Requested',
        updated_at: new Date().toISOString(),
      };
      const { error: updErr } = await supabase
        .from('orders')
        .update({
          ...baseUpdate,
          revisions_used: nextRevisions,
          action_required_by: 'admin',
          action_required_note: `Customer requested revision #${nextRevisions}: ${note.slice(0, 200)}`,
        })
        .eq('id', order.id);
      if (updErr) {
        if (isMissingColumnError(updErr)) {
          const { error: fallbackErr } = await supabase
            .from('orders')
            .update(baseUpdate)
            .eq('id', order.id);
          if (fallbackErr) throw fallbackErr;
        } else {
          throw updErr;
        }
      }

      await supabase.from('order_timeline_events').insert({
        order_id: order.id,
        stage: 8,
        title: 'Revision Requested',
        detail: note,
      });

      const threadId = `thread-${order.id}`;
      const { data: existingThread } = await supabase
        .from('message_threads')
        .select('id')
        .eq('id', threadId)
        .maybeSingle();
      if (existingThread) {
        await supabase.from('messages').insert({
          thread_id: threadId,
          sender: 'customer',
          sender_label: order.customer_name,
          body: `[Revision Requested] ${note}`,
        });
      }

      void sendTransactionalEmail({
        to: getOwnerNotificationEmails(),
        subject: `[Revision Requested] ${order.id} · ${order.service_title}`,
        heading: `Revision requested on ${order.id}`,
        intro: `${order.customer_name} requested a revision on ${order.service_title}.`,
        actionNote: note,
      });

      res.json({ ok: true });
    } catch (err) {
      console.error('[request-revision Error]', err);
      res.status(500).json({ error: 'Could not submit revision request.' });
    }
  });

  // Customer responds to an owner "Request Additional Information" prompt
  router.post('/orders/:orderId/respond-info', requireAuth, async (req: AuthedRequest, res) => {
    const supabase = requireSupabase(res);
    if (!supabase) return;

    const order = await assertOrderAccess(req.params.orderId, req, res);
    if (!order) return;

    const responseText =
      typeof req.body?.response === 'string' ? req.body.response.trim().slice(0, 2000) : '';
    if (responseText.length < 2) {
      res.status(400).json({ error: 'Please provide the requested details before submitting.' });
      return;
    }

    try {
      const { error: updErr } = await supabase
        .from('orders')
        .update({
          action_required_by: 'admin',
          action_required_note: null,
          updated_at: new Date().toISOString(),
        })
        .eq('id', order.id);

      if (updErr && !isMissingColumnError(updErr)) throw updErr;

      await supabase.from('order_timeline_events').insert({
        order_id: order.id,
        stage: Math.max(1, Math.min(10, order.stage_index)),
        title: 'Additional Information Provided',
        detail: responseText.slice(0, 320),
      });

      const threadId = `thread-${order.id}`;
      const { data: existingThread } = await supabase
        .from('message_threads')
        .select('id')
        .eq('id', threadId)
        .maybeSingle();
      if (existingThread) {
        await supabase.from('messages').insert({
          thread_id: threadId,
          sender: 'customer',
          sender_label: order.customer_name,
          body: `[Additional Information Provided] ${responseText}`,
        });
        await supabase
          .from('message_threads')
          .update({ updated_at: new Date().toISOString() })
          .eq('id', threadId);
      }

      void sendTransactionalEmail({
        to: getOwnerNotificationEmails(),
        subject: `[Info Received] ${order.id} · ${order.service_title}`,
        heading: `Customer provided requested info for ${order.id}`,
        intro: `${order.customer_name} replied to your request for additional information.`,
        actionNote: responseText.slice(0, 400),
      });

      res.json({ ok: true });
    } catch (err) {
      console.error('[respond-info Error]', err);
      res.status(500).json({ error: 'Could not submit your response.' });
    }
  });

  // ==========================================================================
  // ONLINE PAYMENT SYSTEM — PAYSTACK CHECKOUT & SERVER VERIFICATION (Section 9)
  // ==========================================================================
  router.post('/payments/paystack/initialize', requireAuth, async (req: AuthedRequest, res) => {
    const supabase = requireSupabase(res);
    if (!supabase) return;

    const orderId = typeof req.body?.orderId === 'string' ? req.body.orderId.trim() : '';
    const quoteId = typeof req.body?.quoteId === 'string' ? req.body.quoteId.trim() : undefined;
    const paymentType: 'full' | 'deposit' | 'balance' =
      req.body?.paymentType === 'deposit'
        ? 'deposit'
        : req.body?.paymentType === 'balance'
        ? 'balance'
        : 'full';
    const method =
      req.body?.method === 'Bank Transfer' || req.body?.method === 'USSD'
        ? req.body.method
        : 'Paystack Card';

    if (!orderId) {
      res.status(400).json({ error: 'Order ID is required to start checkout.' });
      return;
    }

    const access = await assertOrderAccess(orderId, req, res);
    if (!access) return;

    try {
      const { data: order, error: ordErr } = await supabase
        .from('orders')
        .select('*')
        .eq('id', orderId)
        .single();
      if (ordErr || !order) {
        res.status(404).json({ error: 'Order not found.' });
        return;
      }

      if (order.amount === null || Number(order.amount) <= 0) {
        res.status(400).json({ error: 'This order does not have a confirmed quotation amount yet.' });
        return;
      }

      const totalAmount = Number(order.amount);
      const alreadyPaid = Number(order.paid_amount ?? 0);
      const remaining = Math.max(0, totalAmount - alreadyPaid);
      if (remaining <= 0) {
        res.status(400).json({ error: 'This order is already paid in full.' });
        return;
      }

      let authoritativeAmount = remaining;
      let resolvedType: 'full' | 'deposit' | 'balance' = alreadyPaid > 0 ? 'balance' : 'full';

      if (paymentType === 'deposit' && alreadyPaid === 0) {
        const { data: svc } = await supabase
          .from('services')
          .select('allow_deposit, deposit_percent, base_price')
          .eq('id', order.service_id)
          .maybeSingle();
        const allowDeposit =
          typeof svc?.allow_deposit === 'boolean'
            ? svc.allow_deposit
            : Number(svc?.base_price ?? 0) >= 10000;
        if (allowDeposit) {
          const pct = Math.max(10, Math.min(90, Number(svc?.deposit_percent ?? 50)));
          authoritativeAmount = Math.max(100, Math.round((totalAmount * pct) / 100));
          resolvedType = 'deposit';
        }
      }

      const paystackKey = process.env.PAYSTACK_SECRET_KEY?.trim();
      const usingLivePaystack = Boolean(isPaystackConfigured() && paystackKey);
      const reference = `${usingLivePaystack ? 'PSK' : 'DEMO'}-${Date.now().toString().slice(-6)}${crypto.randomInt(100, 999)}`;

      if (!usingLivePaystack || !paystackKey) {
        res.json({
          mode: 'simulated',
          reference,
          amount: authoritativeAmount,
          paymentType: resolvedType,
          method: 'Demo Payment (Test Mode)',
        });
        return;
      }

      const appBaseUrl = resolvePublicOrigin(req);
      const callbackUrl = `${appBaseUrl}/payments?paystack_ref=${encodeURIComponent(
        reference
      )}&order_id=${encodeURIComponent(orderId)}`;

      const initRes = await fetch('https://api.paystack.co/transaction/initialize', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${paystackKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email: req.authProfile!.email,
          amount: Math.round(authoritativeAmount * 100), // kobo
          reference,
          callback_url: callbackUrl,
          channels: ['card', 'bank', 'ussd', 'bank_transfer', 'mobile_money'],
          metadata: {
            order_id: orderId,
            quote_id: quoteId ?? null,
            payment_type: resolvedType,
            customer_id: req.authProfile!.clerkUserId,
          },
        }),
      });

      const initData = (await initRes.json().catch(() => ({}))) as {
        status?: boolean;
        message?: string;
        data?: { authorization_url?: string; access_code?: string; reference?: string };
      };

      const authUrl = initData?.data?.authorization_url ?? '';
      const validPaystackUrl =
        authUrl.startsWith('https://checkout.paystack.com/') ||
        authUrl.startsWith('https://paystack.com/');

      if (!initRes.ok || !initData.status || !validPaystackUrl) {
        console.error('[Paystack Init Error]', initData?.message || initRes.status);
        res.status(502).json({
          error:
            initData?.message ||
            'Could not initialize Paystack checkout right now. Please try again shortly.',
        });
        return;
      }

      res.json({
        mode: 'live',
        reference: initData.data?.reference || reference,
        authorizationUrl: authUrl,
        amount: authoritativeAmount,
        paymentType: resolvedType,
      });
    } catch (err) {
      console.error('[POST paystack/initialize Error]', err);
      res.status(500).json({ error: 'Could not start online checkout.' });
    }
  });

  // Server-to-Server Paystack Webhook (HMAC-SHA512 verified) — guarantees paid orders confirm
  // automatically even if a customer's mobile browser closes right after USSD/Bank Transfer.
  router.post('/payments/paystack/webhook', async (req, res) => {
    const paystackKey = process.env.PAYSTACK_SECRET_KEY?.trim();
    if (!isPaystackConfigured() || !paystackKey) {
      res.status(503).json({ error: 'Paystack is not configured.' });
      return;
    }

    const signatureHeader =
      typeof req.headers['x-paystack-signature'] === 'string'
        ? req.headers['x-paystack-signature'].trim()
        : '';
    if (!signatureHeader) {
      res.status(401).json({ error: 'Missing Paystack signature.' });
      return;
    }

    const rawBody =
      (req as express.Request & { rawBody?: Buffer }).rawBody ??
      Buffer.from(JSON.stringify(req.body ?? {}), 'utf8');
    const expectedHex = crypto.createHmac('sha512', paystackKey).update(rawBody).digest('hex');

    const sigBuf = Buffer.from(signatureHeader, 'utf8');
    const expBuf = Buffer.from(expectedHex, 'utf8');
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      res.status(401).json({ error: 'Invalid Paystack signature.' });
      return;
    }

    const eventType = typeof req.body?.event === 'string' ? req.body.event : '';
    if (eventType !== 'charge.success') {
      res.status(200).json({ received: true });
      return;
    }

    const supabase = getSupabaseAdmin();
    if (!supabase) {
      res.status(200).json({ received: true, skipped: 'database_unavailable' });
      return;
    }

    try {
      const tx = req.body?.data ?? {};
      const reference = typeof tx.reference === 'string' ? tx.reference.trim().slice(0, 64) : '';
      const orderId =
        typeof tx.metadata?.order_id === 'string' ? tx.metadata.order_id.trim() : '';
      const quoteId =
        typeof tx.metadata?.quote_id === 'string' && tx.metadata.quote_id.trim()
          ? tx.metadata.quote_id.trim()
          : null;
      const verifiedAmount = Math.round(Number(tx.amount ?? 0) / 100);

      if (!reference || !orderId || verifiedAmount <= 0) {
        res.status(200).json({ received: true, ignored: true });
        return;
      }

      // Idempotency guard
      const { data: existingPay } = await supabase
        .from('payments')
        .select('ref')
        .eq('ref', reference)
        .maybeSingle();
      if (existingPay) {
        res.status(200).json({ received: true, alreadyRecorded: true });
        return;
      }

      const { data: order } = await supabase
        .from('orders')
        .select('*')
        .eq('id', orderId)
        .maybeSingle();
      if (!order) {
        res.status(200).json({ received: true, ignored: 'order_not_found' });
        return;
      }

      const totalAmount = Number(order.amount ?? verifiedAmount);
      const alreadyPaid = Number(order.paid_amount ?? 0);
      const newPaidAmount = Math.min(totalAmount, alreadyPaid + verifiedAmount);
      const isFullyPaid = newPaidAmount >= totalAmount;
      const paymentType: 'full' | 'deposit' | 'balance' =
        tx.metadata?.payment_type === 'deposit'
          ? 'deposit'
          : alreadyPaid > 0
          ? 'balance'
          : 'full';
      const channel = String(tx.channel ?? '').toLowerCase();
      const methodLabel =
        channel === 'bank_transfer' || channel === 'bank'
          ? 'Bank Transfer'
          : channel === 'ussd'
          ? 'USSD'
          : 'Paystack Card';

      const basePaymentRow = {
        ref: reference,
        order_id: order.id,
        quotation_id: quoteId,
        customer_id: order.customer_id,
        service_title: order.service_title,
        method: methodLabel,
        amount: verifiedAmount,
        status: 'Confirmed',
      };

      const { error: payErr } = await supabase.from('payments').insert({
        ...basePaymentRow,
        provider: 'paystack',
        paystack_reference: reference,
        payment_type: paymentType,
      });
      if (payErr && isMissingColumnError(payErr)) {
        await supabase.from('payments').insert(basePaymentRow);
      }

      if (quoteId) {
        await supabase
          .from('quotations')
          .update({ status: 'Approved & Paid' })
          .eq('id', quoteId);
      } else {
        await supabase
          .from('quotations')
          .update({ status: 'Approved & Paid' })
          .eq('order_id', order.id);
      }

      const nextStage = Math.max(Number(order.stage_index ?? 0), 6);
      const baseOrderUpdate = {
        paid_amount: newPaidAmount,
        paystack_ref: reference,
        stage_index: nextStage,
        status_label: nextStage === 6 ? 'Work in Progress' : String(order.status_label),
        updated_at: new Date().toISOString(),
      };
      const { error: ordUpdErr } = await supabase
        .from('orders')
        .update({
          ...baseOrderUpdate,
          action_required_by: 'admin',
          action_required_note: isFullyPaid
            ? null
            : `Deposit paid; balance of ₦${(totalAmount - newPaidAmount).toLocaleString('en-NG')} remaining.`,
        })
        .eq('id', order.id);
      if (ordUpdErr && isMissingColumnError(ordUpdErr)) {
        await supabase.from('orders').update(baseOrderUpdate).eq('id', order.id);
      }

      res.status(200).json({ received: true, recorded: true });
    } catch (err) {
      console.error('[POST paystack/webhook Error]', err);
      res.status(500).json({ error: 'Webhook processing failed.' });
    }
  });

  // Admin-only one-tap Paystack connection & mode verifier (never exposes secrets)
  router.get('/admin/paystack-status', requireAuth, requireStaffOrOwner, async (req, res) => {
    const mode = getPaystackMode();
    const webhookUrl = `${resolvePublicOrigin(req)}/api/payments/paystack/webhook`;
    const paystackKey = process.env.PAYSTACK_SECRET_KEY?.trim();

    if (mode === 'unconfigured' || !paystackKey) {
      res.json({
        configured: false,
        connected: false,
        mode: 'unconfigured',
        webhookUrl,
        message:
          'PAYSTACK_SECRET_KEY is not set in Vercel Environment Variables yet. Add your sk_live_... (or sk_test_...) key in Vercel and redeploy.',
      });
      return;
    }

    try {
      const pingRes = await fetch('https://api.paystack.co/transaction?perPage=1', {
        headers: { Authorization: `Bearer ${paystackKey}` },
      });
      const pingData = (await pingRes.json().catch(() => ({}))) as {
        status?: boolean;
        message?: string;
      };

      if (!pingRes.ok || !pingData.status) {
        res.json({
          configured: true,
          connected: false,
          mode,
          webhookUrl,
          message:
            pingData.message ||
            'Paystack rejected the configured PAYSTACK_SECRET_KEY. Double-check for extra spaces or expired keys in Vercel.',
        });
        return;
      }

      res.json({
        configured: true,
        connected: true,
        mode,
        webhookUrl,
        message:
          mode === 'live'
            ? 'Paystack Live checkout is connected and ready to accept real customer payments.'
            : 'Paystack Test key is connected. Swap to sk_live_... in Vercel whenever ready for real payments.',
      });
    } catch (err) {
      console.error('[GET admin/paystack-status Error]', err);
      res.json({
        configured: true,
        connected: false,
        mode,
        webhookUrl,
        message: 'Could not reach Paystack API right now. Please try again in a moment.',
      });
    }
  });

  router.post('/payments/paystack/verify', requireAuth, async (req: AuthedRequest, res) => {
    const supabase = requireSupabase(res);
    if (!supabase) return;

    const orderId = typeof req.body?.orderId === 'string' ? req.body.orderId.trim() : '';
    const reference = typeof req.body?.reference === 'string' ? req.body.reference.trim().slice(0, 64) : '';
    const quoteId = typeof req.body?.quoteId === 'string' ? req.body.quoteId.trim() : undefined;
    const method: 'Paystack Card' | 'Bank Transfer' | 'USSD' =
      req.body?.method === 'Bank Transfer' || req.body?.method === 'USSD'
        ? req.body.method
        : 'Paystack Card';
    const requestedType: 'full' | 'deposit' | 'balance' =
      req.body?.paymentType === 'deposit'
        ? 'deposit'
        : req.body?.paymentType === 'balance'
        ? 'balance'
        : 'full';

    if (!orderId || !reference) {
      res.status(400).json({ error: 'Order ID and payment reference are required.' });
      return;
    }

    const access = await assertOrderAccess(orderId, req, res);
    if (!access) return;

    try {
      // Idempotency guard: if this reference was already recorded, return existing receipt
      const { data: existingPay } = await supabase
        .from('payments')
        .select('*')
        .eq('ref', reference)
        .maybeSingle();
      if (existingPay) {
        const refStr = String(existingPay.ref);
        const isLiveProvider = existingPay.provider === 'paystack' && !refStr.startsWith('DEMO-');
        res.json({
          ok: true,
          alreadyRecorded: true,
          receipt: {
            ref: refStr,
            orderId: String(existingPay.order_id),
            quoteId: existingPay.quotation_id ? String(existingPay.quotation_id) : undefined,
            serviceTitle: String(existingPay.service_title),
            method: isLiveProvider ? String(existingPay.method) : 'Demo Payment (Test Mode)',
            provider: isLiveProvider ? 'paystack' : 'manual',
            paymentType: existingPay.payment_type || 'full',
            amount: Number(existingPay.amount),
            status: 'Confirmed',
            date: formatTimestampLabel(existingPay.created_at),
          },
        });
        return;
      }

      const { data: order, error: ordErr } = await supabase
        .from('orders')
        .select('*')
        .eq('id', orderId)
        .single();
      if (ordErr || !order) {
        res.status(404).json({ error: 'Order not found.' });
        return;
      }

      const totalAmount = Number(order.amount ?? 0);
      const alreadyPaid = Number(order.paid_amount ?? 0);
      const remaining = Math.max(0, totalAmount - alreadyPaid);
      if (totalAmount <= 0 || remaining <= 0) {
        res.status(400).json({ error: 'No outstanding balance remains on this order.' });
        return;
      }

      let verifiedAmount = remaining;
      let provider: 'paystack' | 'manual' = 'manual';
      let paymentType: 'full' | 'deposit' | 'balance' = alreadyPaid > 0 ? 'balance' : 'full';
      const paystackKey = process.env.PAYSTACK_SECRET_KEY?.trim();
      const usingLivePaystack = Boolean(isPaystackConfigured() && paystackKey);

      if (usingLivePaystack && paystackKey) {
        const verifyRes = await fetch(
          `https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`,
          {
            headers: {
              Authorization: `Bearer ${paystackKey}`,
            },
          }
        );
        const verifyData = (await verifyRes.json().catch(() => ({}))) as {
          status?: boolean;
          data?: { status?: string; amount?: number; channel?: string; metadata?: { payment_type?: string } };
        };

        if (!verifyRes.ok || !verifyData.status || verifyData.data?.status !== 'success') {
          res.status(400).json({
            error: 'Payment has not been confirmed by Paystack yet. Please complete checkout and try again.',
          });
          return;
        }
        verifiedAmount = Math.round(Number(verifyData.data.amount ?? 0) / 100);
        if (verifiedAmount <= 0) {
          res.status(400).json({ error: 'Verified Paystack amount is invalid.' });
          return;
        }
        provider = 'paystack';
        if (verifyData.data.metadata?.payment_type === 'deposit') paymentType = 'deposit';
      } else if (requestedType === 'deposit' && alreadyPaid === 0) {
        const { data: svc } = await supabase
          .from('services')
          .select('allow_deposit, deposit_percent, base_price')
          .eq('id', order.service_id)
          .maybeSingle();
        const allowDeposit =
          typeof svc?.allow_deposit === 'boolean'
            ? svc.allow_deposit
            : Number(svc?.base_price ?? 0) >= 10000;
        if (allowDeposit) {
          const pct = Math.max(10, Math.min(90, Number(svc?.deposit_percent ?? 50)));
          verifiedAmount = Math.max(100, Math.round((totalAmount * pct) / 100));
          paymentType = 'deposit';
        }
      }

      const dbSafeMethod = usingLivePaystack ? method : 'Paystack Card';
      const recordedMethod = usingLivePaystack ? method : 'Demo Payment (Test Mode)';
      const newPaidAmount = Math.min(totalAmount, alreadyPaid + verifiedAmount);
      const isFullyPaid = newPaidAmount >= totalAmount;

      const basePaymentRow = {
        ref: reference,
        order_id: order.id,
        quotation_id: quoteId ?? null,
        customer_id: order.customer_id,
        service_title: order.service_title,
        method: dbSafeMethod,
        amount: verifiedAmount,
        status: 'Confirmed',
      };

      const { error: payErr } = await supabase.from('payments').insert({
        ...basePaymentRow,
        provider,
        paystack_reference: provider === 'paystack' ? reference : null,
        payment_type: paymentType,
      });
      if (payErr) {
        if (isMissingColumnError(payErr)) {
          const { error: fbPayErr } = await supabase.from('payments').insert(basePaymentRow);
          if (fbPayErr) throw fbPayErr;
        } else {
          throw payErr;
        }
      }

      // Mark matching quotation approved & paid
      const quoteFilter = quoteId
        ? supabase.from('quotations').update({ status: 'Approved & Paid' }).eq('id', quoteId)
        : supabase.from('quotations').update({ status: 'Approved & Paid' }).eq('order_id', order.id);
      await quoteFilter;

      const nextStage = Math.max(Number(order.stage_index), 6);
      const baseOrderUpdate = {
        paid_amount: newPaidAmount,
        paystack_ref: reference,
        stage_index: nextStage,
        status_label: nextStage === 6 ? 'Work in Progress' : String(order.status_label),
        updated_at: new Date().toISOString(),
      };
      const { error: ordUpdErr } = await supabase
        .from('orders')
        .update({
          ...baseOrderUpdate,
          action_required_by: 'admin',
          action_required_note: isFullyPaid
            ? null
            : `Deposit paid; balance of ₦${(totalAmount - newPaidAmount).toLocaleString('en-NG')} remaining.`,
        })
        .eq('id', order.id);
      if (ordUpdErr && isMissingColumnError(ordUpdErr)) {
        await supabase.from('orders').update(baseOrderUpdate).eq('id', order.id);
      }

      const paymentSuffix =
        paymentType === 'deposit' ? ' deposit' : paymentType === 'balance' ? ' balance' : '';
      await supabase.from('order_timeline_events').insert([
        {
          order_id: order.id,
          stage: 5,
          title: usingLivePaystack ? 'Payment Confirmed' : 'Demo Payment Recorded (Test Mode)',
          detail: usingLivePaystack
            ? `${recordedMethod} Ref: ${reference} (₦${verifiedAmount.toLocaleString('en-NG')}${paymentSuffix}).`
            : `Demo Payment (Test Mode) Ref: ${reference} (₦${verifiedAmount.toLocaleString('en-NG')}${paymentSuffix}) — Not real money; for testing until Paystack is linked.`,
        },
        ...(Number(order.stage_index) < 6
          ? [
              {
                order_id: order.id,
                stage: 6,
                title: 'Work in Progress',
                detail: usingLivePaystack
                  ? 'Payment verified. Assigned to OHIS Cyber Space specialist.'
                  : 'Demo payment recorded (Test Mode). Assigned to OHIS Cyber Space specialist.',
              },
            ]
          : []),
      ]);

      const customerEmail = await lookupCustomerEmail(supabase, String(order.customer_id));
      if (customerEmail) {
        void sendTransactionalEmail({
          to: customerEmail,
          subject: `Payment Receipt (${reference}) — OHIS Cyber Space`,
          heading: `Payment confirmed for ${order.service_title}`,
          intro: `Thank you ${order.customer_name}. We confirmed your payment of ₦${verifiedAmount.toLocaleString('en-NG')}.`,
          details: [
            { label: 'Receipt Reference', value: reference },
            { label: 'Order Reference', value: String(order.id) },
            { label: 'Amount Paid', value: `₦${verifiedAmount.toLocaleString('en-NG')}` },
            {
              label: 'Balance Remaining',
              value: `₦${Math.max(0, totalAmount - newPaidAmount).toLocaleString('en-NG')}`,
            },
          ],
        });
      }

      res.json({
        ok: true,
        receipt: {
          ref: reference,
          orderId: String(order.id),
          quoteId,
          serviceTitle: String(order.service_title),
          method: recordedMethod,
          provider,
          paymentType,
          amount: verifiedAmount,
          status: 'Confirmed' as const,
          date: 'Just now',
        },
      });
    } catch (err) {
      console.error('[POST paystack/verify Error]', err);
      res.status(500).json({ error: 'Could not verify payment right now.' });
    }
  });

  // Customer declines a pending quotation (prevents accidental payment and notifies owner)
  router.post('/quotations/:quoteId/decline', requireAuth, async (req: AuthedRequest, res) => {
    const supabase = requireSupabase(res);
    if (!supabase) return;

    const profile = req.authProfile!;
    const isAdmin = profile.role === 'owner' || profile.role === 'staff';
    const quoteId = String(req.params.quoteId || '').trim();
    const reason =
      typeof req.body?.reason === 'string' ? req.body.reason.trim().slice(0, 600) : '';

    try {
      const { data: quote, error: qErr } = await supabase
        .from('quotations')
        .select('id, order_id, customer_id, service_title, status, amount')
        .eq('id', quoteId)
        .maybeSingle();

      if (qErr) throw qErr;
      if (!quote) {
        res.status(404).json({ error: 'Quotation not found.' });
        return;
      }
      if (!isAdmin && quote.customer_id !== profile.clerkUserId) {
        res.status(403).json({ error: 'You do not have access to this quotation.' });
        return;
      }
      if (quote.status === 'Approved & Paid') {
        res.status(409).json({ error: 'This quotation has already been approved and paid.' });
        return;
      }

      const { error: updQuoteErr } = await supabase
        .from('quotations')
        .update({ status: 'Declined' })
        .eq('id', quote.id);
      if (updQuoteErr) throw updQuoteErr;

      const noteText = reason
        ? `Customer declined quotation ${quote.id}: ${reason}`
        : `Customer declined quotation ${quote.id}.`;

      const baseOrderUpdate = {
        stage_index: 2,
        status_label: 'Under Review',
        updated_at: new Date().toISOString(),
      };
      const { error: ordUpdErr } = await supabase
        .from('orders')
        .update({
          ...baseOrderUpdate,
          action_required_by: 'admin',
          action_required_note: noteText,
        })
        .eq('id', quote.order_id);
      if (ordUpdErr && isMissingColumnError(ordUpdErr)) {
        await supabase.from('orders').update(baseOrderUpdate).eq('id', quote.order_id);
      }

      await supabase.from('order_timeline_events').insert({
        order_id: quote.order_id,
        stage: 2,
        title: 'Quotation Declined by Customer',
        detail: noteText,
      });

      const { data: thread } = await supabase
        .from('message_threads')
        .select('id')
        .eq('order_id', quote.order_id)
        .maybeSingle();

      if (thread?.id) {
        await supabase.from('messages').insert({
          thread_id: thread.id,
          sender: 'customer',
          sender_label: profile.fullName || 'Customer',
          text: noteText,
        });
        await supabase
          .from('message_threads')
          .update({ last_updated_at: new Date().toISOString() })
          .eq('id', thread.id);
      }

      res.json({ ok: true, quoteId: quote.id, status: 'Declined' });
    } catch (err) {
      console.error('[POST quotations/decline Error]', err);
      res.status(500).json({ error: 'Could not decline quotation right now.' });
    }
  });

  // Live delta message fetch for an open thread (authorized for Customer owner, Owner, or assigned/unassigned Staff)
  router.get('/threads/:threadId/messages', requireAuth, async (req: AuthedRequest, res) => {
    const supabase = requireSupabase(res);
    if (!supabase) return;

    const profile = req.authProfile!;
    const isAdmin = profile.role === 'owner' || profile.role === 'staff';
    const afterIso =
      typeof req.query?.after === 'string' && req.query.after.trim().length > 0
        ? req.query.after.trim()
        : null;

    try {
      const { data: thread, error: thErr } = await supabase
        .from('message_threads')
        .select('id, order_id, customer_id, assigned_to, updated_at')
        .eq('id', req.params.threadId)
        .maybeSingle();

      if (thErr) throw thErr;
      if (!thread) {
        res.status(404).json({ error: 'Conversation thread not found.' });
        return;
      }

      if (!isAdmin && thread.customer_id !== profile.clerkUserId) {
        res.status(403).json({ error: 'You do not have access to this conversation.' });
        return;
      }

      let assignedToUserId: string | null = null;
      if (thread.order_id) {
        const { data: parentOrd } = await supabase
          .from('orders')
          .select('customer_id, assigned_to_user_id')
          .eq('id', thread.order_id)
          .maybeSingle();
        if (parentOrd) {
          assignedToUserId =
            typeof parentOrd.assigned_to_user_id === 'string' && parentOrd.assigned_to_user_id.trim()
              ? String(parentOrd.assigned_to_user_id)
              : null;
          if (profile.role === 'staff' && !canProfileAccessOrder(profile, parentOrd)) {
            res.status(403).json({ error: 'This order conversation is assigned to another specialist.' });
            return;
          }
        }
      }

      let msgQuery = supabase
        .from('messages')
        .select('*')
        .eq('thread_id', thread.id)
        .order('created_at', { ascending: true });

      if (afterIso && !Number.isNaN(Date.parse(afterIso))) {
        msgQuery = msgQuery.gt('created_at', afterIso);
      }

      const { data: rows, error: msgErr } = await msgQuery;
      if (msgErr) throw msgErr;

      res.json({
        threadId: String(thread.id),
        assignedTo: String(thread.assigned_to),
        assignedToUserId,
        lastUpdated: formatTimestampLabel(thread.updated_at),
        messages: (rows ?? []).map((m) => ({
          id: String(m.id),
          sender: String(m.sender),
          senderLabel: String(m.sender_label),
          text: String(m.body),
          timestamp: formatTimestampLabel(m.created_at),
          createdAtIso: typeof m.created_at === 'string' ? m.created_at : undefined,
          attachmentName: m.attachment_name ? String(m.attachment_name) : undefined,
        })),
      });
    } catch (err) {
      console.error('[GET thread messages Error]', err);
      res.status(500).json({ error: 'Could not sync conversation messages.' });
    }
  });

  // Send message inside an order or support thread
  router.post('/threads/:threadId/messages', requireAuth, async (req: AuthedRequest, res) => {
    const supabase = requireSupabase(res);
    if (!supabase) return;

    const profile = req.authProfile!;
    const isAdmin = profile.role === 'owner' || profile.role === 'staff';
    const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
    const attachmentName =
      typeof req.body?.attachmentName === 'string' ? req.body.attachmentName.trim().slice(0, 180) : null;

    if (!text || text.length > 2000) {
      res.status(400).json({ error: 'Message text must be between 1 and 2,000 characters.' });
      return;
    }

    try {
      const { data: thread, error: thErr } = await supabase
        .from('message_threads')
        .select('id, order_id, customer_id')
        .eq('id', req.params.threadId)
        .maybeSingle();

      if (thErr) throw thErr;
      if (!thread) {
        res.status(404).json({ error: 'Conversation thread not found.' });
        return;
      }
      if (!isAdmin && thread.customer_id !== profile.clerkUserId) {
        res.status(403).json({ error: 'You do not have access to this conversation.' });
        return;
      }

      if (profile.role === 'staff' && thread.order_id) {
        const { data: parentOrd } = await supabase
          .from('orders')
          .select('customer_id, assigned_to_user_id')
          .eq('id', thread.order_id)
          .maybeSingle();
        if (parentOrd && !canProfileAccessOrder(profile, parentOrd)) {
          res.status(403).json({ error: 'This order is assigned to another specialist.' });
          return;
        }
      }

      const senderLabel = formatResponderLabel(profile);
      const { data: inserted, error: msgErr } = await supabase
        .from('messages')
        .insert({
          thread_id: thread.id,
          sender: isAdmin ? 'specialist' : 'customer',
          sender_label: senderLabel,
          body: text,
          attachment_name: attachmentName,
        })
        .select('*')
        .single();
      if (msgErr) throw msgErr;

      await supabase
        .from('message_threads')
        .update({
          updated_at: new Date().toISOString(),
          unread_count: isAdmin ? 1 : 0,
        })
        .eq('id', thread.id);

      res.status(201).json({
        ok: true,
        message: inserted
          ? {
              id: String(inserted.id),
              sender: String(inserted.sender),
              senderLabel: String(inserted.sender_label),
              text: String(inserted.body),
              timestamp: formatTimestampLabel(inserted.created_at),
              createdAtIso: typeof inserted.created_at === 'string' ? inserted.created_at : undefined,
              attachmentName: inserted.attachment_name ? String(inserted.attachment_name) : undefined,
            }
          : undefined,
      });
    } catch (err) {
      console.error('[POST message Error]', err);
      res.status(500).json({ error: 'Could not send message.' });
    }
  });

  // Persist escalation from OHIS chat or support thread
  router.post('/escalations', requireAuth, async (req: AuthedRequest, res) => {
    const supabase = requireSupabase(res);
    if (!supabase) return;

    const profile = req.authProfile!;
    const topic =
      typeof req.body?.topic === 'string' && req.body.topic.trim()
        ? req.body.topic.trim().slice(0, 160)
        : 'Support Escalation via OHIS';
    const summary =
      typeof req.body?.summary === 'string' && req.body.summary.trim()
        ? req.body.summary.trim().slice(0, 1000)
        : 'Customer requested human support.';

    try {
      const supportThreadId = `thread-support-${profile.clerkUserId.slice(-8)}`;
      const { data: existingThread } = await supabase
        .from('message_threads')
        .select('id')
        .eq('id', supportThreadId)
        .maybeSingle();

      if (!existingThread) {
        await supabase.from('message_threads').insert({
          id: supportThreadId,
          customer_id: profile.clerkUserId,
          eyebrow: 'AI + Human Support',
          title: 'OHIS Cyber Space Direct Support',
          subtitle: 'Escalated from OHIS · Human specialist support',
          assigned_to: 'OHIS Cyber Space Owner',
          is_ai_thread: true,
          unread_count: 0,
        });
      }

      await supabase.from('messages').insert({
        thread_id: supportThreadId,
        sender: 'assistant',
        sender_label: 'OHIS',
        body: `Escalated to OHIS Cyber Space human support — ${summary}`,
      });

      const { error: escErr } = await supabase.from('escalations').insert({
        customer_id: profile.clerkUserId,
        customer_name: profile.fullName,
        topic,
        summary,
        status: 'Open',
        thread_id: supportThreadId,
      });
      if (escErr) throw escErr;

      res.status(201).json({ ok: true, threadId: supportThreadId });
    } catch (err) {
      console.error('[POST escalation Error]', err);
      res.status(500).json({ error: 'Could not escalate conversation.' });
    }
  });

  // Public + Signed-In Human Support Contact submission (notifies main admins immediately)
  router.post('/contact-support', async (req, res) => {
    const ipKey =
      (typeof req.headers['x-forwarded-for'] === 'string'
        ? req.headers['x-forwarded-for'].split(',')[0]?.trim()
        : req.ip) || 'unknown';

    if (isContactRateLimited(ipKey)) {
      res.status(429).json({
        error:
          'You have sent several support messages recently. Please wait a few minutes or call OHIS Cyber Space at 0911 338 0413.',
      });
      return;
    }

    const optionalProfile = await resolveOptionalAuth(req);

    const rawName = typeof req.body?.fullName === 'string' ? req.body.fullName.trim() : '';
    const fullName = (rawName || optionalProfile?.fullName || '').slice(0, 120);
    const rawEmail = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const email = (rawEmail || optionalProfile?.email || '').slice(0, 160);
    const phone =
      typeof req.body?.phone === 'string'
        ? req.body.phone.trim().replace(/[^\d+\-\s()]/g, '').slice(0, 32)
        : '';
    const topic =
      typeof req.body?.topic === 'string' && req.body.topic.trim()
        ? req.body.topic.trim().slice(0, 120)
        : 'General Support';
    const urgency: 'Normal' | 'Urgent' = req.body?.urgency === 'Urgent' ? 'Urgent' : 'Normal';
    const message = typeof req.body?.message === 'string' ? req.body.message.trim().slice(0, 2000) : '';
    const ohisSummary =
      typeof req.body?.ohisSummary === 'string' ? req.body.ohisSummary.trim().slice(0, 800) : '';

    if (fullName.length < 2) {
      res.status(400).json({ error: 'Please enter your full name.' });
      return;
    }
    if (!EMAIL_REGEX.test(email)) {
      res.status(400).json({ error: 'Please enter a valid email address so our team can reply.' });
      return;
    }
    if (message.length < 8) {
      res.status(400).json({
        error: 'Please describe how our team can help (at least 8 characters).',
      });
      return;
    }

    const ticketRef = generateReferenceId('SUP');
    const supabase = getSupabaseAdmin();

    if (!supabase) {
      res.status(201).json({
        ok: true,
        ticketRef,
        mode: 'local',
      });
      return;
    }

    try {
      let linkedThreadId: string | null = null;
      if (optionalProfile) {
        const supportThreadId = `thread-support-${optionalProfile.clerkUserId.slice(-8)}`;
        const { data: existingThread } = await supabase
          .from('message_threads')
          .select('id')
          .eq('id', supportThreadId)
          .maybeSingle();

        if (!existingThread) {
          await supabase.from('message_threads').insert({
            id: supportThreadId,
            customer_id: optionalProfile.clerkUserId,
            eyebrow: 'Direct Human Support',
            title: 'OHIS Cyber Space Direct Support',
            subtitle: 'Human specialist support & escalations',
            assigned_to: 'OHIS Cyber Space Owner',
            is_ai_thread: false,
            unread_count: 1,
          });
        }

        await supabase.from('messages').insert({
          thread_id: supportThreadId,
          sender: 'customer',
          sender_label: fullName,
          body: `[${ticketRef} · ${topic}${urgency === 'Urgent' ? ' · Urgent' : ''}] ${message}${
            ohisSummary ? `\n\nContext from OHIS chat: ${ohisSummary}` : ''
          }`,
        });

        await supabase
          .from('message_threads')
          .update({ updated_at: new Date().toISOString() })
          .eq('id', supportThreadId);

        linkedThreadId = supportThreadId;
      }

      // Try enriched insert first (if 002_support_and_notifications.sql has been run)
      const enrichedPayload = {
        customer_id: optionalProfile?.clerkUserId ?? null,
        customer_name: fullName,
        topic,
        summary: message,
        status: 'Open',
        thread_id: linkedThreadId,
        ticket_ref: ticketRef,
        contact_email: email,
        contact_phone: phone || null,
        urgency,
        ohis_summary: ohisSummary || null,
        admin_read: false,
      };

      const { data: inserted, error: insertErr } = await supabase
        .from('escalations')
        .insert(enrichedPayload)
        .select('id')
        .single();

      if (insertErr) {
        const info = extractSupabaseError(insertErr);
        const missingExtendedCols =
          info.code === '42703' ||
          info.code === 'PGRST204' ||
          info.message.toLowerCase().includes('column');

        if (!missingExtendedCols) {
          throw insertErr;
        }

        // Graceful fallback onto base 001_phase3_schema.sql columns
        const fallbackSummary = encodeFallbackSummary({
          ticketRef,
          email,
          phone: phone || undefined,
          urgency,
          message,
          ohisSummary: ohisSummary || undefined,
        });

        const { data: fallbackInserted, error: fallbackErr } = await supabase
          .from('escalations')
          .insert({
            customer_id: optionalProfile?.clerkUserId ?? null,
            customer_name: fullName,
            topic,
            summary: fallbackSummary,
            status: 'Open',
            thread_id: linkedThreadId,
          })
          .select('id')
          .single();

        if (fallbackErr) throw fallbackErr;

        res.status(201).json({
          ok: true,
          id: String(fallbackInserted.id),
          ticketRef,
          threadId: linkedThreadId,
        });
        return;
      }

      void sendTransactionalEmail({
        to: getOwnerNotificationEmails(),
        subject: `[Human Support · ${urgency}] ${ticketRef} · ${topic}`,
        heading: `New Support Escalation (${ticketRef})`,
        intro: `${fullName} (${email}${phone ? ` · ${phone}` : ''}) submitted a support request.`,
        details: [
          { label: 'Ticket Ref', value: ticketRef },
          { label: 'Topic', value: topic },
          { label: 'Urgency', value: urgency },
          { label: 'Customer Email', value: email },
        ],
        actionNote: message.slice(0, 600),
      });

      res.status(201).json({
        ok: true,
        id: String(inserted.id),
        ticketRef,
        threadId: linkedThreadId,
      });
    } catch (err) {
      const info = extractSupabaseError(err);
      console.error('[POST /api/contact-support Error]', info.code || 'ERR', info.message);
      res.status(500).json({
        error:
          'We could not deliver your support request right now. Please try again or call 0911 338 0413.',
      });
    }
  });

  // ==========================================================================
  // ADMIN / OWNER ROUTES (Server-Enforced RBAC)
  // ==========================================================================

  // Create unlimited custom service categories (Owner-only)
  router.post(
    '/admin/categories',
    requireAuth,
    requireOwnerOnly,
    async (req: AuthedRequest, res) => {
      const supabase = requireSupabase(res);
      if (!supabase) return;

      const name = typeof req.body?.name === 'string' ? req.body.name.trim().slice(0, 80) : '';
      const displayTitle =
        typeof req.body?.displayTitle === 'string' && req.body.displayTitle.trim()
          ? req.body.displayTitle.trim().slice(0, 110)
          : name;
      const description =
        typeof req.body?.description === 'string' && req.body.description.trim()
          ? req.body.description.trim().slice(0, 260)
          : `Digital services under ${name}.`;
      const imageUrl = typeof req.body?.image === 'string' ? req.body.image.trim() : '';
      const iconKey =
        typeof req.body?.iconKey === 'string' && ALLOWED_ICON_KEYS.has(req.body.iconKey)
          ? req.body.iconKey
          : 'description';
      const pricingDefaults = sanitizeCategoryPricingDefaults(req.body?.pricingDefaults);

      if (name.length < 2) {
        res.status(400).json({ error: 'Category name must be at least 2 characters.' });
        return;
      }
      if (!isValidHttpsImageUrl(imageUrl)) {
        res.status(400).json({ error: 'Cover image URL must be a valid public https:// link.' });
        return;
      }

      const id = `cat-${crypto.randomUUID().slice(0, 8)}`;

      try {
        const { count } = await supabase
          .from('service_categories')
          .select('id', { count: 'exact' })
          .limit(1);

        const baseRow: Record<string, unknown> = {
          id,
          name,
          display_title: displayTitle,
          description,
          image_url: imageUrl || null,
          image_alt: `${displayTitle} at OHIS Cyber Space`,
          icon_key: iconKey,
          sort_order: count ?? 8,
          is_active: true,
        };

        const insertRow: Record<string, unknown> = pricingDefaults
          ? { ...baseRow, pricing_defaults: pricingDefaults }
          : baseRow;

        let { error } = await supabase.from('service_categories').insert(insertRow);

        if (error && isMissingColumnError(error)) {
          const retry = await supabase.from('service_categories').insert(baseRow);
          error = retry.error;
        }

        if (error) {
          if (error.code === '23505') {
            res.status(409).json({ error: 'A category with that name already exists.' });
            return;
          }
          throw error;
        }

        invalidateCatalogueCache();
        res.status(201).json({ ok: true, id, name, pricingDefaults });
      } catch (err) {
        console.error('[POST /api/admin/categories Error]', err);
        res.status(500).json({
          error:
            'Could not save category. Make sure supabase/migrations/002_categories_and_admin.sql has been run in your Supabase SQL Editor.',
        });
      }
    }
  );

  // Reorder categories cleanly (Owner-only)
  router.put(
    '/admin/categories/reorder',
    requireAuth,
    requireOwnerOnly,
    async (req: AuthedRequest, res) => {
      const supabase = requireSupabase(res);
      if (!supabase) return;

      const orderedIds = Array.isArray(req.body?.orderedIds)
        ? req.body.orderedIds
            .filter((id: unknown): id is string => typeof id === 'string' && id.trim().length > 0)
            .slice(0, 120)
        : [];

      if (orderedIds.length === 0) {
        res.status(400).json({ error: 'Provide an ordered list of category IDs.' });
        return;
      }

      try {
        const nowIso = new Date().toISOString();
        await Promise.all(
          orderedIds.map((catId: string, index: number) =>
            supabase
              .from('service_categories')
              .update({ sort_order: index, updated_at: nowIso })
              .eq('id', catId)
          )
        );
        invalidateCatalogueCache();
        res.json({ ok: true });
      } catch (err) {
        console.error('[PUT /api/admin/categories/reorder Error]', err);
        res.status(500).json({ error: 'Could not save category order.' });
      }
    }
  );

  // Edit category details, rename (cascading to child services), or toggle visibility (Owner-only)
  router.patch(
    '/admin/categories/:categoryId',
    requireAuth,
    requireOwnerOnly,
    async (req: AuthedRequest, res) => {
      const supabase = requireSupabase(res);
      if (!supabase) return;

      const categoryId = req.params.categoryId;
      const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };
      const requestedName =
        typeof req.body?.name === 'string' ? req.body.name.trim().slice(0, 80) : '';

      if (typeof req.body?.name === 'string' && requestedName.length < 2) {
        res.status(400).json({ error: 'Category name must be at least 2 characters.' });
        return;
      }
      if (typeof req.body?.displayTitle === 'string' && req.body.displayTitle.trim()) {
        updates.display_title = req.body.displayTitle.trim().slice(0, 110);
      }
      if (typeof req.body?.description === 'string' && req.body.description.trim()) {
        updates.description = req.body.description.trim().slice(0, 260);
      }
      if (typeof req.body?.image === 'string') {
        const imageUrl = req.body.image.trim();
        if (!isValidHttpsImageUrl(imageUrl)) {
          res.status(400).json({ error: 'Cover image URL must be a valid public https:// link.' });
          return;
        }
        updates.image_url = imageUrl || null;
      }
      if (typeof req.body?.iconKey === 'string' && ALLOWED_ICON_KEYS.has(req.body.iconKey)) {
        updates.icon_key = req.body.iconKey;
      }
      if (typeof req.body?.isActive === 'boolean') {
        updates.is_active = req.body.isActive;
      }
      const pricingDefaults = sanitizeCategoryPricingDefaults(req.body?.pricingDefaults);
      const applyDefaultsToExistingServices = Boolean(req.body?.applyDefaultsToExistingServices);
      const applyBasePriceToExisting = Boolean(req.body?.applyBasePriceToExisting);

      try {
        const { data: existingCat, error: fetchErr } = await supabase
          .from('service_categories')
          .select('id, name')
          .eq('id', categoryId)
          .maybeSingle();
        if (fetchErr) throw fetchErr;
        if (!existingCat) {
          res.status(404).json({ error: 'Category not found.' });
          return;
        }

        const oldName = String(existingCat.name);
        if (requestedName && oldName !== requestedName) {
          updates.name = requestedName;
        }

        const fullUpdates = pricingDefaults
          ? { ...updates, pricing_defaults: pricingDefaults }
          : updates;

        let { error } = await supabase
          .from('service_categories')
          .update(fullUpdates)
          .eq('id', categoryId);

        if (error && isMissingColumnError(error)) {
          const retry = await supabase
            .from('service_categories')
            .update(updates)
            .eq('id', categoryId);
          error = retry.error;
        }

        if (error) {
          if (error.code === '23505') {
            res.status(409).json({ error: 'Another category already uses that name.' });
            return;
          }
          throw error;
        }

        const activeCategoryName = requestedName || oldName;

        // Cascade rename cleanly to all services attached to this category
        if (oldName && requestedName && oldName !== requestedName) {
          const { error: cascadeErr } = await supabase
            .from('services')
            .update({ category: requestedName, updated_at: new Date().toISOString() })
            .eq('category', oldName);
          if (cascadeErr) throw cascadeErr;
        }

        // Optional one-tap benchmark sync: push this category's pricing rules to all its services
        let appliedServicesCount = 0;
        if (applyDefaultsToExistingServices && pricingDefaults) {
          const nowIso = new Date().toISOString();
          const serviceRuleUpdate: Record<string, unknown> = {
            quote_mode: pricingDefaults.quoteMode,
            express_fee: pricingDefaults.expressFee,
            per_page_price: pricingDefaults.perPagePrice,
            complex_surcharge: pricingDefaults.complexSurcharge,
            approval_required: pricingDefaults.approvalRequired,
            allow_deposit: pricingDefaults.allowDeposit,
            deposit_percent: pricingDefaults.depositPercent,
            included_revisions: pricingDefaults.includedRevisions,
            turnaround: pricingDefaults.turnaround,
            updated_at: nowIso,
          };
          if (applyBasePriceToExisting) {
            serviceRuleUpdate.base_price = pricingDefaults.basePrice;
          }

          let { data: updatedRows, error: applyErr } = await supabase
            .from('services')
            .update(serviceRuleUpdate)
            .eq('category', activeCategoryName)
            .select('id');

          if (applyErr && isMissingColumnError(applyErr)) {
            const minimalUpdate: Record<string, unknown> = {
              quote_mode: pricingDefaults.quoteMode,
              express_fee: pricingDefaults.expressFee,
              turnaround: pricingDefaults.turnaround,
              updated_at: nowIso,
            };
            if (applyBasePriceToExisting) {
              minimalUpdate.base_price = pricingDefaults.basePrice;
            }
            const fb = await supabase
              .from('services')
              .update(minimalUpdate)
              .eq('category', activeCategoryName)
              .select('id');
            updatedRows = fb.data;
            applyErr = fb.error;
          }

          if (applyErr) throw applyErr;
          appliedServicesCount = updatedRows?.length ?? 0;
        }

        invalidateCatalogueCache();
        res.json({
          ok: true,
          renamedFrom: oldName,
          name: activeCategoryName,
          pricingDefaults,
          appliedServicesCount,
        });
      } catch (err) {
        console.error('[PATCH /api/admin/categories Error]', err);
        res.status(500).json({ error: 'Could not update category.' });
      }
    }
  );

  // Safely delete or archive a category (with optional reassignment of child services; Owner-only)
  router.delete(
    '/admin/categories/:categoryId',
    requireAuth,
    requireOwnerOnly,
    async (req: AuthedRequest, res) => {
      const supabase = requireSupabase(res);
      if (!supabase) return;

      const categoryId = req.params.categoryId;
      const reassignToCategory =
        typeof req.body?.reassignToCategory === 'string'
          ? req.body.reassignToCategory.trim().slice(0, 80)
          : '';
      const archiveOnly = Boolean(req.body?.archiveOnly);

      try {
        const { data: cat, error: findErr } = await supabase
          .from('service_categories')
          .select('id, name')
          .eq('id', categoryId)
          .maybeSingle();

        if (findErr) throw findErr;
        if (!cat) {
          res.status(404).json({ error: 'Category not found.' });
          return;
        }

        if (archiveOnly) {
          const { error: archErr } = await supabase
            .from('service_categories')
            .update({ is_active: false, updated_at: new Date().toISOString() })
            .eq('id', categoryId);
          if (archErr) throw archErr;
          invalidateCatalogueCache();
          res.json({ ok: true, archived: true });
          return;
        }

        const catName = String(cat.name);
        const { count: serviceCount, error: countErr } = await supabase
          .from('services')
          .select('id', { count: 'exact' })
          .eq('category', catName)
          .limit(1);
        if (countErr) throw countErr;

        const attachedCount = serviceCount ?? 0;
        if (attachedCount > 0) {
          if (!reassignToCategory || reassignToCategory === catName) {
            res.status(409).json({
              error: `This category currently has ${attachedCount} service${attachedCount === 1 ? '' : 's'}. Move them to another category or hide this category instead.`,
              serviceCount: attachedCount,
            });
            return;
          }

          const { error: moveErr } = await supabase
            .from('services')
            .update({ category: reassignToCategory, updated_at: new Date().toISOString() })
            .eq('category', catName);
          if (moveErr) throw moveErr;
        }

        const { error: delErr } = await supabase
          .from('service_categories')
          .delete()
          .eq('id', categoryId);
        if (delErr) throw delErr;

        invalidateCatalogueCache();
        res.json({ ok: true, archived: false, movedCount: attachedCount });
      } catch (err) {
        console.error('[DELETE /api/admin/categories Error]', err);
        res.status(500).json({ error: 'Could not delete category.' });
      }
    }
  );

  // Create unlimited services with full pricing, tiers, add-ons, turnaround, and scope details (Owner-only)
  router.post(
    '/admin/services',
    requireAuth,
    requireOwnerOnly,
    async (req: AuthedRequest, res) => {
      const supabase = requireSupabase(res);
      if (!supabase) return;

      const name = typeof req.body?.name === 'string' ? req.body.name.trim().slice(0, 120) : '';
      const shortSubtitle =
        typeof req.body?.shortSubtitle === 'string' && req.body.shortSubtitle.trim()
          ? req.body.shortSubtitle.trim().slice(0, 160)
          : 'Online digital service';
      const category =
        typeof req.body?.category === 'string' ? req.body.category.trim().slice(0, 80) : '';
      const quoteMode = typeof req.body?.quoteMode === 'string' ? req.body.quoteMode.trim() : '';
      const pricingTiers = sanitizePricingTiers(req.body?.pricingTiers);
      const rawBasePrice = Number(req.body?.basePrice);
      const minTierPrice =
        pricingTiers.length > 0 ? Math.min(...pricingTiers.map((t) => t.price)) : null;
      const basePrice =
        Number.isFinite(rawBasePrice) && rawBasePrice >= 100
          ? rawBasePrice
          : minTierPrice ?? rawBasePrice;
      const expressFeeRaw =
        req.body?.expressFee !== undefined ? Number(req.body.expressFee) : Math.round(basePrice * 0.4);
      const expressLabel =
        typeof req.body?.expressLabel === 'string' && req.body.expressLabel.trim()
          ? req.body.expressLabel.trim().slice(0, 80)
          : 'Express Priority Delivery';
      const turnaround =
        typeof req.body?.turnaround === 'string' && req.body.turnaround.trim()
          ? req.body.turnaround.trim().slice(0, 60)
          : '24h Turnaround';
      const turnaroundHoursRaw = Number(req.body?.turnaroundHours ?? 24);
      const description =
        typeof req.body?.description === 'string' && req.body.description.trim()
          ? req.body.description.trim().slice(0, 1200)
          : `Fast, professionally handled ${name.toLowerCase()} delivered directly in your OHIS Cyber Space portal.`;
      const iconKey =
        typeof req.body?.iconKey === 'string' && ALLOWED_ICON_KEYS.has(req.body.iconKey)
          ? req.body.iconKey
          : 'description';
      const included = sanitizeIncludedArray(req.body?.included);
      const requiredDocs = sanitizeStringArray(req.body?.requiredDocs, 10, 220);
      const addons = sanitizeAddonsArray(req.body?.addons);
      const imageUrl = typeof req.body?.imageUrl === 'string' ? req.body.imageUrl.trim() : '';

      if (!isValidHttpsImageUrl(imageUrl)) {
        res.status(400).json({ error: 'Service image URL must be an uploaded image or valid https:// link.' });
        return;
      }

      if (name.length < 2 || category.length < 2 || !VALID_QUOTE_MODES.has(quoteMode)) {
        res.status(400).json({ error: 'Please provide a valid service name, category, and quotation mode.' });
        return;
      }
      if (!Number.isFinite(basePrice) || basePrice < 100 || basePrice > 50_000_000) {
        res.status(400).json({ error: 'Base price must be between ₦100 and ₦50,000,000.' });
        return;
      }
      if (!Number.isFinite(expressFeeRaw) || expressFeeRaw < 0 || expressFeeRaw > 50_000_000) {
        res.status(400).json({ error: 'Express fee must be ₦0 or higher.' });
        return;
      }

      const id = `srv-${crypto.randomUUID().slice(0, 8)}`;
      const slug = `${name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 60)}-${id.slice(-4)}`;

      const perPagePrice = Math.max(0, Math.min(500_000, Math.round(Number(req.body?.perPagePrice) || 0)));
      const complexSurcharge = Math.max(0, Math.min(5_000_000, Math.round(Number(req.body?.complexSurcharge) || 0)));
      const approvalRequired = Boolean(req.body?.approvalRequired);
      const allowDeposit = Boolean(req.body?.allowDeposit);
      const depositPercent = Math.max(10, Math.min(90, Math.round(Number(req.body?.depositPercent) || 50)));
      const includedRevisions = Math.max(0, Math.min(10, Math.round(Number(req.body?.includedRevisions ?? 2))));
      const revisionPolicy =
        typeof req.body?.revisionPolicy === 'string' && req.body.revisionPolicy.trim()
          ? req.body.revisionPolicy.trim().slice(0, 400)
          : `Includes up to ${includedRevisions} rounds of reasonable adjustments aligned to your original brief.`;

      try {
        const baseServiceRow = {
          id,
          slug,
          name,
          short_subtitle: shortSubtitle,
          category,
          quote_mode: quoteMode,
          turnaround,
          turnaround_hours:
            Number.isFinite(turnaroundHoursRaw) && turnaroundHoursRaw > 0
              ? Math.min(Math.round(turnaroundHoursRaw), 720)
              : 24,
          base_price: Math.round(basePrice),
          express_fee: Math.round(expressFeeRaw),
          express_label: expressLabel,
          description,
          included:
            included.length > 0
              ? included
              : [
                  {
                    title: 'Verified Quality Check',
                    detail: 'Reviewed by our OHIS Cyber Space specialist before delivery.',
                  },
                  {
                    title: 'Private Portal Delivery',
                    detail: 'Download completed files securely from your order page.',
                  },
                ],
          required_docs:
            requiredDocs.length > 0
              ? requiredDocs
              : ['Brief description and any supporting reference files'],
          popularity: 80,
          featured: Boolean(req.body?.featured),
          icon_key: iconKey,
          is_active: true,
        };

        const extendedNoTiersRow = {
          ...baseServiceRow,
          per_page_price: perPagePrice,
          complex_surcharge: complexSurcharge,
          approval_required: approvalRequired,
          allow_deposit: allowDeposit,
          deposit_percent: depositPercent,
          included_revisions: includedRevisions,
          revision_policy: revisionPolicy,
        };

        let tiersSchemaPending = false;
        const { error } = await supabase.from('services').insert({
          ...extendedNoTiersRow,
          pricing_tiers: pricingTiers,
        });

        if (error) {
          if (isMissingColumnError(error)) {
            if (pricingTiers.length > 0) tiersSchemaPending = true;
            const { error: extErr } = await supabase.from('services').insert(extendedNoTiersRow);
            if (extErr) {
              if (isMissingColumnError(extErr)) {
                const { error: baseErr } = await supabase.from('services').insert(baseServiceRow);
                if (baseErr) throw baseErr;
              } else {
                throw extErr;
              }
            }
          } else {
            throw error;
          }
        }

        if (addons.length > 0) {
          const addonRows = addons.map((a, idx) => ({
            id: `addon-${id.slice(-4)}-${crypto.randomUUID().slice(0, 6)}`,
            service_id: id,
            label: a.label,
            price: a.price,
            sort_order: idx,
          }));
          const { error: addonErr } = await supabase.from('service_addons').insert(addonRows);
          if (addonErr) throw addonErr;
        }

        if (imageUrl) {
          try {
            await saveServiceImageMapping(id, imageUrl);
          } catch (imgErr) {
            console.warn('[POST /api/admin/services Image Save Warning]', imgErr);
          }
        }

        invalidateCatalogueCache();
        res.status(201).json({ ok: true, id, tiersSchemaPending });
      } catch (err) {
        console.error('[POST /api/admin/services Error]', err);
        res.status(500).json({ error: 'Could not add service to catalogue.' });
      }
    }
  );

  // Full service update (Owner-only; edits apply to new requests only, historical orders keep snapshot totals)
  router.patch(
    '/admin/services/:serviceId',
    requireAuth,
    requireOwnerOnly,
    async (req: AuthedRequest, res) => {
      const supabase = requireSupabase(res);
      if (!supabase) return;

      const serviceId = req.params.serviceId;
      const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };

      if (typeof req.body?.name === 'string') {
        const name = req.body.name.trim().slice(0, 120);
        if (name.length < 2) {
          res.status(400).json({ error: 'Service name must be at least 2 characters.' });
          return;
        }
        updates.name = name;
      }
      if (typeof req.body?.shortSubtitle === 'string') {
        updates.short_subtitle = req.body.shortSubtitle.trim().slice(0, 160) || 'Online digital service';
      }
      if (typeof req.body?.category === 'string' && req.body.category.trim().length >= 2) {
        updates.category = req.body.category.trim().slice(0, 80);
      }
      if (typeof req.body?.quoteMode === 'string') {
        if (!VALID_QUOTE_MODES.has(req.body.quoteMode)) {
          res.status(400).json({ error: 'Invalid quotation mode.' });
          return;
        }
        updates.quote_mode = req.body.quoteMode;
      }
      if (req.body?.basePrice !== undefined) {
        const bp = Number(req.body.basePrice);
        if (!Number.isFinite(bp) || bp < 100 || bp > 50_000_000) {
          res.status(400).json({ error: 'Base price must be between ₦100 and ₦50,000,000.' });
          return;
        }
        updates.base_price = Math.round(bp);
      }
      if (req.body?.expressFee !== undefined) {
        const ef = Number(req.body.expressFee);
        if (!Number.isFinite(ef) || ef < 0 || ef > 50_000_000) {
          res.status(400).json({ error: 'Express fee must be ₦0 or higher.' });
          return;
        }
        updates.express_fee = Math.round(ef);
      }
      if (typeof req.body?.expressLabel === 'string' && req.body.expressLabel.trim()) {
        updates.express_label = req.body.expressLabel.trim().slice(0, 80);
      }
      if (typeof req.body?.turnaround === 'string' && req.body.turnaround.trim()) {
        updates.turnaround = req.body.turnaround.trim().slice(0, 60);
      }
      if (req.body?.turnaroundHours !== undefined) {
        const th = Number(req.body.turnaroundHours);
        if (Number.isFinite(th) && th > 0) {
          updates.turnaround_hours = Math.min(Math.round(th), 720);
        }
      }
      if (typeof req.body?.description === 'string' && req.body.description.trim()) {
        updates.description = req.body.description.trim().slice(0, 1200);
      }
      if (Array.isArray(req.body?.included)) {
        updates.included = sanitizeIncludedArray(req.body.included);
      }
      if (Array.isArray(req.body?.requiredDocs)) {
        updates.required_docs = sanitizeStringArray(req.body.requiredDocs, 10, 220);
      }
      if (typeof req.body?.iconKey === 'string' && ALLOWED_ICON_KEYS.has(req.body.iconKey)) {
        updates.icon_key = req.body.iconKey;
      }
      if (typeof req.body?.isActive === 'boolean') {
        updates.is_active = req.body.isActive;
      }
      if (typeof req.body?.featured === 'boolean') {
        updates.featured = req.body.featured;
      }

      const extendedNoTiers: Record<string, unknown> = { ...updates };
      if (req.body?.perPagePrice !== undefined) {
        const ppp = Number(req.body.perPagePrice);
        if (Number.isFinite(ppp) && ppp >= 0 && ppp <= 500_000) {
          extendedNoTiers.per_page_price = Math.round(ppp);
        }
      }
      if (req.body?.complexSurcharge !== undefined) {
        const cs = Number(req.body.complexSurcharge);
        if (Number.isFinite(cs) && cs >= 0 && cs <= 5_000_000) {
          extendedNoTiers.complex_surcharge = Math.round(cs);
        }
      }
      if (typeof req.body?.approvalRequired === 'boolean') {
        extendedNoTiers.approval_required = req.body.approvalRequired;
      }
      if (typeof req.body?.allowDeposit === 'boolean') {
        extendedNoTiers.allow_deposit = req.body.allowDeposit;
      }
      if (req.body?.depositPercent !== undefined) {
        const dp = Number(req.body.depositPercent);
        if (Number.isFinite(dp) && dp >= 10 && dp <= 90) {
          extendedNoTiers.deposit_percent = Math.round(dp);
        }
      }
      if (req.body?.includedRevisions !== undefined) {
        const ir = Number(req.body.includedRevisions);
        if (Number.isFinite(ir) && ir >= 0 && ir <= 10) {
          extendedNoTiers.included_revisions = Math.round(ir);
        }
      }
      if (typeof req.body?.revisionPolicy === 'string' && req.body.revisionPolicy.trim()) {
        extendedNoTiers.revision_policy = req.body.revisionPolicy.trim().slice(0, 400);
      }

      const extendedWithTiers: Record<string, unknown> = { ...extendedNoTiers };
      const hasTiersUpdate = Array.isArray(req.body?.pricingTiers);
      const sanitizedTiers = hasTiersUpdate ? sanitizePricingTiers(req.body.pricingTiers) : [];
      if (hasTiersUpdate) {
        extendedWithTiers.pricing_tiers = sanitizedTiers;
      }

      try {
        let tiersSchemaPending = false;
        const { error: updErr } = await supabase
          .from('services')
          .update(extendedWithTiers)
          .eq('id', serviceId);

        if (updErr) {
          if (isMissingColumnError(updErr)) {
            if (hasTiersUpdate && sanitizedTiers.length > 0) tiersSchemaPending = true;
            const { error: extErr } = await supabase
              .from('services')
              .update(extendedNoTiers)
              .eq('id', serviceId);
            if (extErr) {
              if (isMissingColumnError(extErr)) {
                const { error: baseErr } = await supabase
                  .from('services')
                  .update(updates)
                  .eq('id', serviceId);
                if (baseErr) throw baseErr;
              } else {
                throw extErr;
              }
            }
          } else {
            throw updErr;
          }
        }

        if (Array.isArray(req.body?.addons)) {
          const addons = sanitizeAddonsArray(req.body.addons);
          const { error: delErr } = await supabase
            .from('service_addons')
            .delete()
            .eq('service_id', serviceId);
          if (delErr) throw delErr;

          if (addons.length > 0) {
            const rows = addons.map((a, idx) => ({
              id: a.id && a.id.startsWith('addon-')
                ? a.id
                : `addon-${serviceId.slice(-4)}-${crypto.randomUUID().slice(0, 6)}`,
              service_id: serviceId,
              label: a.label,
              price: a.price,
              sort_order: idx,
            }));
            const { error: insErr } = await supabase.from('service_addons').insert(rows);
            if (insErr) throw insErr;
          }
        }

        if (typeof req.body?.imageUrl === 'string') {
          const cleanImageUrl = req.body.imageUrl.trim();
          if (!isValidHttpsImageUrl(cleanImageUrl)) {
            res.status(400).json({
              error: 'Service image URL must be an uploaded image or valid https:// link.',
            });
            return;
          }
          try {
            await saveServiceImageMapping(serviceId, cleanImageUrl);
          } catch (imgErr) {
            console.warn('[PATCH /api/admin/services Image Save Warning]', imgErr);
          }
        }

        invalidateCatalogueCache();
        res.json({ ok: true, tiersSchemaPending });
      } catch (err) {
        console.error('[PATCH /api/admin/services Error]', err);
        res.status(500).json({ error: 'Could not update service.' });
      }
    }
  );

  // Quick inline base price update (Owner-only)
  router.patch(
    '/admin/services/:serviceId/price',
    requireAuth,
    requireOwnerOnly,
    async (req: AuthedRequest, res) => {
      const supabase = requireSupabase(res);
      if (!supabase) return;

      const newBasePrice = Number(req.body?.basePrice);
      if (!Number.isFinite(newBasePrice) || newBasePrice < 100 || newBasePrice > 50_000_000) {
        res.status(400).json({ error: 'Base price must be at least ₦100.' });
        return;
      }

      try {
        const { error } = await supabase
          .from('services')
          .update({
            base_price: Math.round(newBasePrice),
            updated_at: new Date().toISOString(),
          })
          .eq('id', req.params.serviceId);

        if (error) throw error;
        invalidateCatalogueCache();
        res.json({ ok: true });
      } catch (err) {
        console.error('[PATCH price Error]', err);
        res.status(500).json({ error: 'Could not update service price.' });
      }
    }
  );

  // Delete or archive service (Owner-only; preserves historical orders automatically)
  router.delete(
    '/admin/services/:serviceId',
    requireAuth,
    requireOwnerOnly,
    async (req: AuthedRequest, res) => {
      const supabase = requireSupabase(res);
      if (!supabase) return;

      const serviceId = req.params.serviceId;
      try {
        const { count } = await supabase
          .from('orders')
          .select('id', { count: 'exact' })
          .eq('service_id', serviceId)
          .limit(1);

        if ((count ?? 0) > 0) {
          const { error: archErr } = await supabase
            .from('services')
            .update({ is_active: false, updated_at: new Date().toISOString() })
            .eq('id', serviceId);
          if (archErr) throw archErr;
          invalidateCatalogueCache();
          res.json({ ok: true, archived: true });
          return;
        }

        const { error: delErr } = await supabase.from('services').delete().eq('id', serviceId);
        if (delErr) throw delErr;
        invalidateCatalogueCache();
        res.json({ ok: true, archived: false });
      } catch (err) {
        console.error('[DELETE /api/admin/services Error]', err);
        res.status(500).json({ error: 'Could not remove service.' });
      }
    }
  );

  // Bulk import categories, services, pricing tiers & add-ons in one validated batch (Owner-only)
  router.post(
    '/admin/catalogue/bulk-import',
    requireAuth,
    requireOwnerOnly,
    async (req: AuthedRequest, res) => {
      const supabase = requireSupabase(res);
      if (!supabase) return;

      const rawRows = Array.isArray(req.body?.rows) ? req.body.rows : [];
      const duplicateStrategy: 'skip' | 'update' =
        req.body?.duplicateStrategy === 'update' ? 'update' : 'skip';

      if (rawRows.length === 0) {
        res.status(400).json({ error: 'Provide at least one service row to import.' });
        return;
      }
      if (rawRows.length > 200) {
        res.status(400).json({ error: 'Maximum 200 services per import batch. Split larger lists into two imports.' });
        return;
      }

      try {
        const [existingCatsRes, existingSrvsRes] = await Promise.all([
          supabase.from('service_categories').select('id, name, sort_order'),
          supabase.from('services').select('id, name, category'),
        ]);

        const existingCats = existingCatsRes.data ?? [];
        const existingSrvs = existingSrvsRes.data ?? [];

        const catMapByLower = new Map<string, string>();
        let nextSortOrder = 0;
        for (const c of existingCats) {
          catMapByLower.set(String(c.name).trim().toLowerCase(), String(c.name));
          nextSortOrder = Math.max(nextSortOrder, Number(c.sort_order ?? 0) + 1);
        }

        const srvMapByKey = new Map<string, string>();
        for (const s of existingSrvs) {
          srvMapByKey.set(
            `${String(s.category).trim().toLowerCase()}::${String(s.name).trim().toLowerCase()}`,
            String(s.id)
          );
        }

        let categoriesCreated = 0;
        let servicesCreated = 0;
        let servicesUpdated = 0;
        let servicesSkipped = 0;
        let tiersSchemaPending = false;

        for (const raw of rawRows) {
          if (!raw || typeof raw !== 'object') continue;
          const rec = raw as Record<string, unknown>;
          const rawCategory =
            typeof rec.category === 'string' ? rec.category.trim().slice(0, 80) : '';
          const name = typeof rec.name === 'string' ? rec.name.trim().slice(0, 120) : '';
          if (rawCategory.length < 2 || name.length < 2) continue;

          const pricingTiers = sanitizePricingTiers(rec.pricingTiers);
          const rawPrice = Number(rec.basePrice);
          const minTierPrice =
            pricingTiers.length > 0 ? Math.min(...pricingTiers.map((t) => t.price)) : null;
          const basePrice =
            Number.isFinite(rawPrice) && rawPrice >= 100
              ? Math.round(rawPrice)
              : minTierPrice ?? 0;
          if (!Number.isFinite(basePrice) || basePrice < 100 || basePrice > 50_000_000) continue;

          // Ensure category exists (auto-create if new)
          const catKey = rawCategory.toLowerCase();
          let canonicalCategory = catMapByLower.get(catKey);
          if (!canonicalCategory) {
            const newCatId = `cat-${crypto.randomUUID().slice(0, 8)}`;
            const { error: catErr } = await supabase.from('service_categories').insert({
              id: newCatId,
              name: rawCategory,
              display_title: rawCategory,
              description: `Digital services under ${rawCategory}.`,
              image_url: null,
              image_alt: `${rawCategory} at OHIS Cyber Space`,
              icon_key: 'description',
              sort_order: nextSortOrder,
              is_active: true,
            });
            if (!catErr) {
              categoriesCreated += 1;
              nextSortOrder += 1;
            }
            canonicalCategory = rawCategory;
            catMapByLower.set(catKey, canonicalCategory);
          }

          const quoteMode =
            typeof rec.quoteMode === 'string' && VALID_QUOTE_MODES.has(rec.quoteMode.trim())
              ? rec.quoteMode.trim()
              : 'Automatic';
          const perPagePrice = Math.max(
            0,
            Math.min(500_000, Math.round(Number(rec.perPagePrice) || 0))
          );
          const expressFee =
            rec.expressFee !== undefined && Number.isFinite(Number(rec.expressFee))
              ? Math.max(0, Math.min(50_000_000, Math.round(Number(rec.expressFee))))
              : 0;
          const turnaround =
            typeof rec.turnaround === 'string' && rec.turnaround.trim()
              ? rec.turnaround.trim().slice(0, 60)
              : '24h Turnaround';
          const shortSubtitle =
            typeof rec.shortSubtitle === 'string' && rec.shortSubtitle.trim()
              ? rec.shortSubtitle.trim().slice(0, 160)
              : `${canonicalCategory} service`;
          const description =
            typeof rec.description === 'string' && rec.description.trim()
              ? rec.description.trim().slice(0, 1200)
              : `Fast, professionally handled ${name.toLowerCase()} delivered directly in your OHIS Cyber Space portal.`;
          const addons = sanitizeAddonsArray(rec.addons);

          const srvKey = `${canonicalCategory.toLowerCase()}::${name.toLowerCase()}`;
          const existingId = srvMapByKey.get(srvKey);

          if (existingId) {
            if (duplicateStrategy === 'skip') {
              servicesSkipped += 1;
              continue;
            }
            const baseUpd = {
              quote_mode: quoteMode,
              base_price: basePrice,
              express_fee: expressFee,
              turnaround,
              short_subtitle: shortSubtitle,
              description,
              is_active: true,
              updated_at: new Date().toISOString(),
            };
            const extNoTiers = { ...baseUpd, per_page_price: perPagePrice };
            const { error: updErr } = await supabase
              .from('services')
              .update({ ...extNoTiers, pricing_tiers: pricingTiers })
              .eq('id', existingId);
            if (updErr) {
              if (isMissingColumnError(updErr)) {
                if (pricingTiers.length > 0) tiersSchemaPending = true;
                const { error: fbErr } = await supabase
                  .from('services')
                  .update(extNoTiers)
                  .eq('id', existingId);
                if (fbErr && isMissingColumnError(fbErr)) {
                  await supabase.from('services').update(baseUpd).eq('id', existingId);
                } else if (fbErr) {
                  throw fbErr;
                }
              } else {
                throw updErr;
              }
            }
            if (addons.length > 0) {
              await supabase.from('service_addons').delete().eq('service_id', existingId);
              await supabase.from('service_addons').insert(
                addons.map((a, idx) => ({
                  id: `addon-${existingId.slice(-4)}-${crypto.randomUUID().slice(0, 6)}`,
                  service_id: existingId,
                  label: a.label,
                  price: a.price,
                  sort_order: idx,
                }))
              );
            }
            servicesUpdated += 1;
          } else {
            const newId = `srv-${crypto.randomUUID().slice(0, 8)}`;
            const slug = `${name
              .toLowerCase()
              .replace(/[^a-z0-9]+/g, '-')
              .replace(/^-+|-+$/g, '')
              .slice(0, 60)}-${newId.slice(-4)}`;

            const baseRow = {
              id: newId,
              slug,
              name,
              short_subtitle: shortSubtitle,
              category: canonicalCategory,
              quote_mode: quoteMode,
              turnaround,
              turnaround_hours: turnaround.toLowerCase().includes('same') ? 6 : 24,
              base_price: basePrice,
              express_fee: expressFee,
              express_label: 'Express Priority Delivery',
              description,
              included: [
                {
                  title: 'Verified Quality Check',
                  detail: 'Reviewed by our OHIS Cyber Space specialist before delivery.',
                },
                {
                  title: 'Private Portal Delivery',
                  detail: 'Download completed files securely from your order page.',
                },
              ],
              required_docs: ['Brief description and any supporting reference files'],
              popularity: 80,
              featured: false,
              icon_key: 'description',
              is_active: true,
            };
            const extNoTiers = {
              ...baseRow,
              per_page_price: perPagePrice,
              complex_surcharge: 2000,
              approval_required: quoteMode !== 'Automatic',
              allow_deposit: basePrice >= 10000,
              deposit_percent: 50,
              included_revisions: 2,
              revision_policy:
                'Includes up to 2 rounds of reasonable adjustments aligned to your original brief.',
            };

            const { error: insErr } = await supabase
              .from('services')
              .insert({ ...extNoTiers, pricing_tiers: pricingTiers });
            if (insErr) {
              if (isMissingColumnError(insErr)) {
                if (pricingTiers.length > 0) tiersSchemaPending = true;
                const { error: fbErr } = await supabase.from('services').insert(extNoTiers);
                if (fbErr && isMissingColumnError(fbErr)) {
                  const { error: bErr } = await supabase.from('services').insert(baseRow);
                  if (bErr) throw bErr;
                } else if (fbErr) {
                  throw fbErr;
                }
              } else {
                throw insErr;
              }
            }

            if (addons.length > 0) {
              await supabase.from('service_addons').insert(
                addons.map((a, idx) => ({
                  id: `addon-${newId.slice(-4)}-${crypto.randomUUID().slice(0, 6)}`,
                  service_id: newId,
                  label: a.label,
                  price: a.price,
                  sort_order: idx,
                }))
              );
            }

            srvMapByKey.set(srvKey, newId);
            servicesCreated += 1;
          }
        }

        invalidateCatalogueCache();
        res.status(201).json({
          ok: true,
          categoriesCreated,
          servicesCreated,
          servicesUpdated,
          servicesSkipped,
          tiersSchemaPending,
        });
      } catch (err) {
        console.error('[POST /api/admin/catalogue/bulk-import Error]', err);
        res.status(500).json({ error: 'Bulk import failed. Please verify your rows and try again.' });
      }
    }
  );

  router.post(
    '/admin/orders/:orderId/quote',
    requireAuth,
    requireStaffOrOwner,
    async (req: AuthedRequest, res) => {
      const supabase = requireSupabase(res);
      if (!supabase) return;

      const amount = Number(req.body?.amount);
      const note = typeof req.body?.note === 'string' ? req.body.note.trim().slice(0, 240) : '';
      if (!Number.isFinite(amount) || amount < 100 || amount > 50_000_000) {
        res.status(400).json({ error: 'Quote amount must be at least ₦100.' });
        return;
      }

      try {
        const { data: order, error: ordErr } = await supabase
          .from('orders')
          .select('*')
          .eq('id', req.params.orderId)
          .maybeSingle();

        if (ordErr) throw ordErr;
        if (!order) {
          res.status(404).json({ error: 'Order not found.' });
          return;
        }
        if (!canProfileAccessOrder(req.authProfile!, order)) {
          res.status(403).json({ error: 'This order is assigned to another specialist.' });
          return;
        }

        const quoteId = generateReferenceId('QT');
        const rounded = Math.round(amount);

        const { error: qErr } = await supabase.from('quotations').insert({
          id: quoteId,
          order_id: order.id,
          customer_id: order.customer_id,
          customer_name: order.customer_name,
          service_title: order.service_title,
          type: 'Owner-Reviewed',
          amount: rounded,
          valid_days: 7,
          status: 'Awaiting Approval',
        });
        if (qErr) throw qErr;

        await supabase.from('quotation_line_items').insert({
          quotation_id: quoteId,
          label: note || `${order.service_title} (Owner-Reviewed Scope)`,
          amount: rounded,
          sort_order: 0,
        });

        const baseQuoteOrdUpd = {
          amount: rounded,
          stage_index: 4,
          status_label: 'Awaiting Payment',
          updated_at: new Date().toISOString(),
        };
        const { error: qOrdErr } = await supabase
          .from('orders')
          .update({
            ...baseQuoteOrdUpd,
            action_required_by: 'customer',
            action_required_note: `Quotation ${quoteId} (₦${rounded.toLocaleString('en-NG')}) is ready for payment.`,
          })
          .eq('id', order.id);
        if (qOrdErr && isMissingColumnError(qOrdErr)) {
          await supabase.from('orders').update(baseQuoteOrdUpd).eq('id', order.id);
        }

        await supabase.from('order_timeline_events').insert([
          {
            order_id: order.id,
            stage: 3,
            title: 'Quotation Issued',
            detail: `OHIS Cyber Space Owner issued ${quoteId} for ₦${rounded.toLocaleString('en-NG')}.`,
          },
          {
            order_id: order.id,
            stage: 4,
            title: 'Awaiting Payment',
            detail: `Ready for checkout in your Quotations & Payments portal (${quoteId}).`,
          },
        ]);

        const customerEmail = await lookupCustomerEmail(supabase, String(order.customer_id));
        if (customerEmail) {
          void sendTransactionalEmail({
            to: customerEmail,
            subject: `New Quotation ${quoteId} (${order.id}) — OHIS Cyber Space`,
            heading: `Your quotation for ${order.service_title} is ready`,
            intro: `Hello ${order.customer_name}, OHIS Cyber Space has reviewed your request and issued a formal quotation.`,
            details: [
              { label: 'Order Reference', value: String(order.id) },
              { label: 'Quotation ID', value: quoteId },
              { label: 'Amount', value: `₦${rounded.toLocaleString('en-NG')}` },
            ],
            actionNote: note || 'Sign in to your Customer Portal to review and complete payment via Paystack.',
          });
        }

        res.status(201).json({ ok: true, quoteId });
      } catch (err) {
        console.error('[POST quote Error]', err);
        res.status(500).json({ error: 'Could not issue quotation.' });
      }
    }
  );

  // Admin: Approve incoming request (moves to Under Review / Approved for quoting)
  router.post(
    '/admin/orders/:orderId/approve',
    requireAuth,
    requireStaffOrOwner,
    async (req: AuthedRequest, res) => {
      const supabase = requireSupabase(res);
      if (!supabase) return;

      const note =
        typeof req.body?.note === 'string' && req.body.note.trim()
          ? req.body.note.trim().slice(0, 400)
          : 'Request approved by OHIS Cyber Space owner and accepted for processing.';

      try {
        const { data: order, error: ordErr } = await supabase
          .from('orders')
          .select('*')
          .eq('id', req.params.orderId)
          .maybeSingle();
        if (ordErr) throw ordErr;
        if (!order) {
          res.status(404).json({ error: 'Order not found.' });
          return;
        }
        if (!canProfileAccessOrder(req.authProfile!, order)) {
          res.status(403).json({ error: 'This order is assigned to another specialist.' });
          return;
        }

        const nextStage = Math.max(2, Number(order.stage_index));
        const baseUpd = {
          stage_index: nextStage,
          status_label: nextStage === 2 ? 'Under Review' : String(order.status_label),
          updated_at: new Date().toISOString(),
        };
        const { error: updErr } = await supabase
          .from('orders')
          .update({
            ...baseUpd,
            decline_reason: null,
            action_required_by: order.amount === null ? 'admin' : 'none',
            action_required_note: null,
          })
          .eq('id', order.id);
        if (updErr && isMissingColumnError(updErr)) {
          await supabase.from('orders').update(baseUpd).eq('id', order.id);
        }

        await supabase.from('order_timeline_events').insert({
          order_id: order.id,
          stage: nextStage,
          title: 'Request Approved',
          detail: note,
        });

        res.json({ ok: true });
      } catch (err) {
        console.error('[POST approve Error]', err);
        res.status(500).json({ error: 'Could not approve request.' });
      }
    }
  );

  // Admin: Decline incoming request with customer-facing reason
  router.post(
    '/admin/orders/:orderId/decline',
    requireAuth,
    requireStaffOrOwner,
    async (req: AuthedRequest, res) => {
      const supabase = requireSupabase(res);
      if (!supabase) return;

      const reason =
        typeof req.body?.reason === 'string' ? req.body.reason.trim().slice(0, 600) : '';
      if (reason.length < 4) {
        res.status(400).json({ error: 'Please enter a brief explanation for declining this request.' });
        return;
      }

      try {
        const { data: order, error: ordErr } = await supabase
          .from('orders')
          .select('*')
          .eq('id', req.params.orderId)
          .maybeSingle();
        if (ordErr) throw ordErr;
        if (!order) {
          res.status(404).json({ error: 'Order not found.' });
          return;
        }
        if (!canProfileAccessOrder(req.authProfile!, order)) {
          res.status(403).json({ error: 'This order is assigned to another specialist.' });
          return;
        }

        const baseUpd = {
          status_label: 'Declined',
          expected_delivery: 'Declined',
          updated_at: new Date().toISOString(),
        };
        const { error: updErr } = await supabase
          .from('orders')
          .update({
            ...baseUpd,
            decline_reason: reason,
            action_required_by: 'none',
            action_required_note: null,
          })
          .eq('id', order.id);
        if (updErr && isMissingColumnError(updErr)) {
          await supabase.from('orders').update(baseUpd).eq('id', order.id);
        }

        await supabase.from('order_timeline_events').insert({
          order_id: order.id,
          stage: Math.max(1, Math.min(10, Number(order.stage_index))),
          title: 'Request Declined',
          detail: reason,
        });

        const threadId = `thread-${order.id}`;
        const { data: existingThread } = await supabase
          .from('message_threads')
          .select('id')
          .eq('id', threadId)
          .maybeSingle();
        if (existingThread) {
          await supabase.from('messages').insert({
            thread_id: threadId,
            sender: 'specialist',
            sender_label: 'OHIS Cyber Space Owner',
            body: `We are unable to proceed with request ${order.id}: ${reason}`,
          });
        }

        const customerEmail = await lookupCustomerEmail(supabase, String(order.customer_id));
        if (customerEmail) {
          void sendTransactionalEmail({
            to: customerEmail,
            subject: `Update on Request ${order.id} — OHIS Cyber Space`,
            heading: `Request ${order.id} could not be accepted`,
            intro: `Hello ${order.customer_name}, we reviewed your request for ${order.service_title}.`,
            actionNote: reason,
          });
        }

        res.json({ ok: true });
      } catch (err) {
        console.error('[POST decline Error]', err);
        res.status(500).json({ error: 'Could not decline request.' });
      }
    }
  );

  // Admin: Request Additional Information / Missing Documents from Customer
  router.post(
    '/admin/orders/:orderId/request-info',
    requireAuth,
    requireStaffOrOwner,
    async (req: AuthedRequest, res) => {
      const supabase = requireSupabase(res);
      if (!supabase) return;

      const note =
        typeof req.body?.note === 'string' ? req.body.note.trim().slice(0, 1000) : '';
      if (note.length < 4) {
        res.status(400).json({ error: 'Please specify what additional information or file is needed.' });
        return;
      }

      try {
        const { data: order, error: ordErr } = await supabase
          .from('orders')
          .select('*')
          .eq('id', req.params.orderId)
          .maybeSingle();
        if (ordErr) throw ordErr;
        if (!order) {
          res.status(404).json({ error: 'Order not found.' });
          return;
        }
        if (!canProfileAccessOrder(req.authProfile!, order)) {
          res.status(403).json({ error: 'This order is assigned to another specialist.' });
          return;
        }

        const baseUpd = {
          updated_at: new Date().toISOString(),
        };
        const { error: updErr } = await supabase
          .from('orders')
          .update({
            ...baseUpd,
            action_required_by: 'customer',
            action_required_note: note,
          })
          .eq('id', order.id);
        if (updErr && isMissingColumnError(updErr)) {
          await supabase.from('orders').update(baseUpd).eq('id', order.id);
        }

        await supabase.from('order_timeline_events').insert({
          order_id: order.id,
          stage: Math.max(1, Math.min(10, Number(order.stage_index))),
          title: 'Additional Information Requested',
          detail: note,
        });

        const threadId = `thread-${order.id}`;
        const { data: existingThread } = await supabase
          .from('message_threads')
          .select('id')
          .eq('id', threadId)
          .maybeSingle();
        if (existingThread) {
          await supabase.from('messages').insert({
            thread_id: threadId,
            sender: 'specialist',
            sender_label: 'OHIS Cyber Space Owner',
            body: `[Additional Information Needed] ${note}`,
          });
          await supabase
            .from('message_threads')
            .update({ unread_count: 1, updated_at: new Date().toISOString() })
            .eq('id', threadId);
        }

        const customerEmail = await lookupCustomerEmail(supabase, String(order.customer_id));
        if (customerEmail) {
          void sendTransactionalEmail({
            to: customerEmail,
            subject: `Action Required on ${order.id} — OHIS Cyber Space`,
            heading: `Additional details needed for ${order.service_title}`,
            intro: `Hello ${order.customer_name}, our team needs a quick detail or file to keep order ${order.id} moving.`,
            actionNote: note,
          });
        }

        res.json({ ok: true });
      } catch (err) {
        console.error('[POST request-info Error]', err);
        res.status(500).json({ error: 'Could not send information request.' });
      }
    }
  );

  // Set any specific order stage (1..10) with an optional note
  router.post(
    '/admin/orders/:orderId/stage',
    requireAuth,
    requireStaffOrOwner,
    async (req: AuthedRequest, res) => {
      const supabase = requireSupabase(res);
      if (!supabase) return;

      const stageIndex = Number(req.body?.stageIndex);
      const detail =
        typeof req.body?.detail === 'string' && req.body.detail.trim()
          ? req.body.detail.trim().slice(0, 400)
          : '';

      if (!Number.isInteger(stageIndex) || stageIndex < 1 || stageIndex > 10) {
        res.status(400).json({ error: 'Stage must be between 1 and 10.' });
        return;
      }

      try {
        const { data: order, error: ordErr } = await supabase
          .from('orders')
          .select('*')
          .eq('id', req.params.orderId)
          .maybeSingle();

        if (ordErr) throw ordErr;
        if (!order) {
          res.status(404).json({ error: 'Order not found.' });
          return;
        }
        if (!canProfileAccessOrder(req.authProfile!, order)) {
          res.status(403).json({ error: 'This order is assigned to another specialist.' });
          return;
        }

        const stageTitle = ORDER_STAGES_LIST[stageIndex - 1];
        const statusLabel = stageIndex === 3 || stageIndex === 4 ? 'Awaiting Payment' : stageTitle;
        const actionBy =
          stageIndex === 3 || stageIndex === 4 || stageIndex === 7
            ? 'customer'
            : stageIndex === 10
            ? 'none'
            : 'admin';

        const baseUpd = {
          stage_index: stageIndex,
          status_label: statusLabel,
          expected_delivery: stageIndex === 10 ? 'Delivered' : undefined,
          updated_at: new Date().toISOString(),
        };

        const { error: updErr } = await supabase
          .from('orders')
          .update({
            ...baseUpd,
            action_required_by: actionBy,
            action_required_note:
              stageIndex === 7
                ? 'Your completed draft is ready for review in your portal.'
                : null,
          })
          .eq('id', order.id);
        if (updErr) {
          if (isMissingColumnError(updErr)) {
            const { error: fbErr } = await supabase
              .from('orders')
              .update(baseUpd)
              .eq('id', order.id);
            if (fbErr) throw fbErr;
          } else {
            throw updErr;
          }
        }

        await supabase.from('order_timeline_events').insert({
          order_id: order.id,
          stage: stageIndex,
          title: stageTitle,
          detail: detail || `Updated to ${stageTitle} by OHIS Cyber Space admin.`,
        });

        if (stageIndex === 7 || stageIndex === 9 || stageIndex === 10) {
          const customerEmail = await lookupCustomerEmail(supabase, String(order.customer_id));
          if (customerEmail) {
            void sendTransactionalEmail({
              to: customerEmail,
              subject: `${stageTitle}: ${order.id} — OHIS Cyber Space`,
              heading: `Order ${order.id} is now ${stageTitle}`,
              intro: `Hello ${order.customer_name}, there is a new milestone update on ${order.service_title}.`,
              actionNote:
                detail ||
                'Sign in to your OHIS Cyber Space portal to view progress and access your files.',
            });
          }
        }

        res.json({ ok: true, stageIndex, statusLabel });
      } catch (err) {
        console.error('[POST stage Error]', err);
        res.status(500).json({ error: 'Could not update order stage.' });
      }
    }
  );

  router.post(
    '/admin/orders/:orderId/advance',
    requireAuth,
    requireStaffOrOwner,
    async (req: AuthedRequest, res) => {
      const supabase = requireSupabase(res);
      if (!supabase) return;

      const deliverableName =
        typeof req.body?.deliverableName === 'string' ? req.body.deliverableName.trim().slice(0, 180) : '';

      try {
        const { data: order, error: ordErr } = await supabase
          .from('orders')
          .select('*')
          .eq('id', req.params.orderId)
          .maybeSingle();

        if (ordErr) throw ordErr;
        if (!order) {
          res.status(404).json({ error: 'Order not found.' });
          return;
        }
        if (!canProfileAccessOrder(req.authProfile!, order)) {
          res.status(403).json({ error: 'This order is assigned to another specialist.' });
          return;
        }

        // Prevent publishing a deliverable stage update without a real uploaded deliverable file
        if (deliverableName) {
          const { data: uploadedDeliverables, error: delivCheckErr } = await supabase
            .from('order_files')
            .select('id, name')
            .eq('order_id', order.id)
            .eq('kind', 'deliverable')
            .limit(1);
          if (delivCheckErr) throw delivCheckErr;
          if (!uploadedDeliverables || uploadedDeliverables.length === 0) {
            res.status(400).json({
              error:
                'No deliverable file has been uploaded for this order yet. Please choose a real file from your device and upload it before notifying the customer.',
            });
            return;
          }
        }

        const nextStage = deliverableName ? 7 : Math.min(Number(order.stage_index) + 1, 10);
        const stageTitle = ORDER_STAGES_LIST[nextStage - 1];
        const actionBy =
          nextStage === 3 || nextStage === 4 || nextStage === 7
            ? 'customer'
            : nextStage === 10
            ? 'none'
            : 'admin';

        const baseUpd = {
          stage_index: nextStage,
          status_label: stageTitle,
          updated_at: new Date().toISOString(),
        };

        const { error: updErr } = await supabase
          .from('orders')
          .update({
            ...baseUpd,
            action_required_by: actionBy,
            action_required_note: deliverableName
              ? `Deliverable ${deliverableName} is ready for your review.`
              : null,
          })
          .eq('id', order.id);
        if (updErr && isMissingColumnError(updErr)) {
          await supabase.from('orders').update(baseUpd).eq('id', order.id);
        }

        await supabase.from('order_timeline_events').insert({
          order_id: order.id,
          stage: nextStage,
          title: stageTitle,
          detail: deliverableName
            ? `Uploaded deliverable ${deliverableName} for customer review.`
            : `Order moved to ${stageTitle} by OHIS Cyber Space admin.`,
        });

        if (deliverableName || nextStage === 7 || nextStage === 9 || nextStage === 10) {
          const customerEmail = await lookupCustomerEmail(supabase, String(order.customer_id));
          if (customerEmail) {
            void sendTransactionalEmail({
              to: customerEmail,
              subject: deliverableName
                ? `Deliverable Ready for Review (${order.id}) — OHIS Cyber Space`
                : `${stageTitle} (${order.id}) — OHIS Cyber Space`,
              heading: deliverableName
                ? `Your file for ${order.service_title} is ready to review`
                : `Order ${order.id} moved to ${stageTitle}`,
              intro: `Hello ${order.customer_name}, please review your update inside your OHIS Cyber Space Customer Portal.`,
              actionNote: deliverableName
                ? `Uploaded file: ${deliverableName}. Download it from My Files or your Order page to approve or request a revision.`
                : `Current stage: ${stageTitle}.`,
            });
          }
        }

        res.json({ ok: true, stageIndex: nextStage, statusLabel: stageTitle });
      } catch (err) {
        console.error('[POST advance Error]', err);
        res.status(500).json({ error: 'Could not update order stage.' });
      }
    }
  );

  router.patch(
    '/admin/escalations/:escalationId/resolve',
    requireAuth,
    requireStaffOrOwner,
    async (req: AuthedRequest, res) => {
      const supabase = requireSupabase(res);
      if (!supabase) return;

      const escalationId = req.params.escalationId;
      try {
        fallbackReadEscalationIds.add(escalationId);
        const { error } = await supabase
          .from('escalations')
          .update({ status: 'Resolved', admin_read: true })
          .eq('id', escalationId);

        if (error) {
          const info = extractSupabaseError(error);
          if (info.code === '42703' || info.code === 'PGRST204') {
            const { error: baseErr } = await supabase
              .from('escalations')
              .update({ status: 'Resolved' })
              .eq('id', escalationId);
            if (baseErr) throw baseErr;
          } else {
            throw error;
          }
        }
        res.json({ ok: true });
      } catch (err) {
        console.error('[PATCH escalation Error]', err);
        res.status(500).json({ error: 'Could not resolve escalation.' });
      }
    }
  );

  // Mark a single support escalation notification as read
  router.patch(
    '/admin/escalations/:escalationId/read',
    requireAuth,
    requireStaffOrOwner,
    async (req: AuthedRequest, res) => {
      const supabase = requireSupabase(res);
      if (!supabase) return;

      const escalationId = req.params.escalationId;
      fallbackReadEscalationIds.add(escalationId);
      try {
        const { error } = await supabase
          .from('escalations')
          .update({ admin_read: true })
          .eq('id', escalationId);

        if (error) {
          const info = extractSupabaseError(error);
          if (info.code !== '42703' && info.code !== 'PGRST204') {
            throw error;
          }
        }
        res.json({ ok: true });
      } catch (err) {
        console.error('[PATCH escalation read Error]', err);
        res.status(500).json({ error: 'Could not update notification status.' });
      }
    }
  );

  // Mark all open support notifications as read
  router.patch(
    '/admin/notifications/read-all',
    requireAuth,
    requireStaffOrOwner,
    async (req: AuthedRequest, res) => {
      const supabase = requireSupabase(res);
      if (!supabase) return;

      try {
        const { data: openRows } = await supabase
          .from('escalations')
          .select('id')
          .eq('status', 'Open');
        for (const row of openRows ?? []) {
          fallbackReadEscalationIds.add(String(row.id));
        }

        const { error } = await supabase
          .from('escalations')
          .update({ admin_read: true })
          .eq('admin_read', false);

        if (error) {
          const info = extractSupabaseError(error);
          if (info.code !== '42703' && info.code !== 'PGRST204') {
            throw error;
          }
        }
        res.json({ ok: true });
      } catch (err) {
        console.error('[PATCH read-all notifications Error]', err);
        res.status(500).json({ error: 'Could not mark notifications as read.' });
      }
    }
  );

  // Primary-Owner-only team role management: only ohisemmy14@gmail.com can promote/demote/remove Admins or Staff
  router.patch(
    '/admin/team/:clerkUserId/role',
    requireAuth,
    requirePrimaryOwnerOnly,
    async (req: AuthedRequest, res) => {
      const supabase = requireSupabase(res);
      if (!supabase) return;

      const targetId = req.params.clerkUserId;
      const newRole = typeof req.body?.role === 'string' ? req.body.role.trim() : '';

      if (!VALID_ROLES.has(newRole)) {
        res.status(400).json({ error: 'Role must be customer, staff, or owner.' });
        return;
      }

      if (targetId === req.authProfile?.clerkUserId) {
        res.status(400).json({ error: 'You cannot change your own Primary Owner role.' });
        return;
      }

      try {
        const { data: target, error: findErr } = await supabase
          .from('profiles')
          .select('clerk_user_id, email, role')
          .eq('clerk_user_id', targetId)
          .maybeSingle();

        if (findErr) throw findErr;
        if (!target) {
          res.status(404).json({ error: 'User profile not found.' });
          return;
        }

        if (isPrimaryOwnerEmail(String(target.email)) && newRole !== 'owner') {
          res.status(400).json({
            error: 'The Primary Owner account cannot be demoted or removed.',
          });
          return;
        }

        const { error: updErr } = await supabase
          .from('profiles')
          .update({ role: newRole, updated_at: new Date().toISOString() })
          .eq('clerk_user_id', targetId);

        if (updErr) throw updErr;
        res.json({ ok: true, role: newRole });
      } catch (err) {
        console.error('[PATCH team role Error]', err);
        res.status(500).json({ error: 'Could not update team member role.' });
      }
    }
  );

  // Owner-only: Assign or reassign a customer order to a staff member, Owner, or back to Unassigned Queue
  router.patch(
    '/admin/orders/:orderId/assign',
    requireAuth,
    requireOwnerOnly,
    async (req: AuthedRequest, res) => {
      const supabase = requireSupabase(res);
      if (!supabase) return;

      const rawAssignee = req.body?.assigneeUserId;
      const assigneeUserId =
        typeof rawAssignee === 'string' && rawAssignee.trim().length > 0
          ? rawAssignee.trim()
          : null;

      try {
        const { data: order, error: ordErr } = await supabase
          .from('orders')
          .select('id, stage_index, service_title')
          .eq('id', req.params.orderId)
          .maybeSingle();

        if (ordErr) throw ordErr;
        if (!order) {
          res.status(404).json({ error: 'Order not found.' });
          return;
        }

        let assigneeName: string | null = null;
        if (assigneeUserId) {
          const { data: targetProfile, error: profErr } = await supabase
            .from('profiles')
            .select('clerk_user_id, full_name, role')
            .eq('clerk_user_id', assigneeUserId)
            .maybeSingle();

          if (profErr) throw profErr;
          if (!targetProfile || (targetProfile.role !== 'staff' && targetProfile.role !== 'owner')) {
            res.status(400).json({ error: 'Selected assignee must be an active Staff or Owner member.' });
            return;
          }
          assigneeName = String(targetProfile.full_name);
        }

        const nowIso = new Date().toISOString();
        const { error: updErr } = await supabase
          .from('orders')
          .update({
            assigned_to_user_id: assigneeUserId,
            assigned_to_name: assigneeName,
            assigned_at: assigneeUserId ? nowIso : null,
            updated_at: nowIso,
          })
          .eq('id', order.id);

        if (updErr) {
          if (isMissingColumnError(updErr)) {
            res.status(400).json({
              error:
                'Run supabase/migrations/005_staff_dispatch_and_live_messaging.sql in Supabase SQL Editor to enable order assignment.',
              dispatchSchemaPending: true,
            });
            return;
          }
          throw updErr;
        }

        const threadLabel = assigneeName || 'OHIS Cyber Space Specialist';
        await supabase
          .from('message_threads')
          .update({ assigned_to: threadLabel, updated_at: nowIso })
          .eq('order_id', order.id);

        await supabase.from('order_timeline_events').insert({
          order_id: order.id,
          stage: Math.max(1, Math.min(10, Number(order.stage_index ?? 1))),
          title: assigneeName ? `Assigned to ${assigneeName}` : 'Returned to Unassigned Queue',
          detail: assigneeName
            ? `Order dispatched to ${assigneeName} for fulfillment and customer messaging.`
            : 'Order moved back to the open team queue.',
        });

        res.json({ ok: true, assignedToUserId: assigneeUserId, assignedToName: assigneeName });
      } catch (err) {
        console.error('[PATCH order assign Error]', err);
        res.status(500).json({ error: 'Could not update order assignment.' });
      }
    }
  );

  // Staff or Owner: Claim an unassigned order from the queue
  router.post(
    '/admin/orders/:orderId/claim',
    requireAuth,
    requireStaffOrOwner,
    async (req: AuthedRequest, res) => {
      const supabase = requireSupabase(res);
      if (!supabase) return;

      const profile = req.authProfile!;

      try {
        const { data: order, error: ordErr } = await supabase
          .from('orders')
          .select('*')
          .eq('id', req.params.orderId)
          .maybeSingle();

        if (ordErr) throw ordErr;
        if (!order) {
          res.status(404).json({ error: 'Order not found.' });
          return;
        }

        const existingAssignee =
          typeof order.assigned_to_user_id === 'string' && order.assigned_to_user_id.trim()
            ? String(order.assigned_to_user_id)
            : null;
        if (existingAssignee && existingAssignee !== profile.clerkUserId) {
          res.status(409).json({
            error: `This order is already assigned to ${order.assigned_to_name || 'another specialist'}.`,
          });
          return;
        }

        const nowIso = new Date().toISOString();
        const { error: updErr } = await supabase
          .from('orders')
          .update({
            assigned_to_user_id: profile.clerkUserId,
            assigned_to_name: profile.fullName,
            assigned_at: nowIso,
            updated_at: nowIso,
          })
          .eq('id', order.id);

        if (updErr) {
          if (isMissingColumnError(updErr)) {
            res.status(400).json({
              error:
                'Run supabase/migrations/005_staff_dispatch_and_live_messaging.sql in Supabase SQL Editor to enable claiming orders.',
              dispatchSchemaPending: true,
            });
            return;
          }
          throw updErr;
        }

        await supabase
          .from('message_threads')
          .update({ assigned_to: profile.fullName, updated_at: nowIso })
          .eq('order_id', order.id);

        await supabase.from('order_timeline_events').insert({
          order_id: order.id,
          stage: Math.max(1, Math.min(10, Number(order.stage_index ?? 1))),
          title: `Claimed by ${profile.fullName}`,
          detail: `${formatResponderLabel(profile)} claimed this request from the team queue.`,
        });

        res.json({
          ok: true,
          assignedToUserId: profile.clerkUserId,
          assignedToName: profile.fullName,
        });
      } catch (err) {
        console.error('[POST order claim Error]', err);
        res.status(500).json({ error: 'Could not claim this order.' });
      }
    }
  );

  // Owner-only: Add/Pre-approve a staff member by email with specialty tags (or upgrade existing user)
  router.post(
    '/admin/team/invite',
    requireAuth,
    requireOwnerOnly,
    async (req: AuthedRequest, res) => {
      const supabase = requireSupabase(res);
      if (!supabase) return;

      const email =
        typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
      const fullName =
        typeof req.body?.fullName === 'string' ? req.body.fullName.trim().slice(0, 100) : '';
      const role = req.body?.role === 'owner' ? 'owner' : 'staff';
      const specialties = sanitizeSpecialties(req.body?.specialties);
      const callerIsPrimaryOwner = isPrimaryOwnerEmail(req.authProfile!.email);

      if (!isValidEmailAddress(email)) {
        res.status(400).json({ error: 'Please enter a valid email address.' });
        return;
      }

      if (role === 'owner' && !callerIsPrimaryOwner) {
        res.status(403).json({
          error: 'Only the Primary Owner can add or promote another Admin / Co-Owner.',
        });
        return;
      }

      try {
        const nowIso = new Date().toISOString();
        const { data: existingProfile } = await supabase
          .from('profiles')
          .select('clerk_user_id, email, full_name, role')
          .eq('email', email)
          .maybeSingle();

        if (existingProfile) {
          if (isPrimaryOwnerEmail(email) && role !== 'owner') {
            res.status(400).json({ error: 'The Primary Owner account cannot be demoted to staff.' });
            return;
          }
          if (existingProfile.role === 'owner' && !callerIsPrimaryOwner) {
            res.status(403).json({
              error: 'Only the Primary Owner can modify or remove an Admin account.',
            });
            return;
          }
          const baseUpd = { role, updated_at: nowIso };
          const { error: updErr } = await supabase
            .from('profiles')
            .update({ ...baseUpd, specialties })
            .eq('clerk_user_id', existingProfile.clerk_user_id);

          if (updErr) {
            if (isMissingColumnError(updErr)) {
              const { error: fbErr } = await supabase
                .from('profiles')
                .update(baseUpd)
                .eq('clerk_user_id', existingProfile.clerk_user_id);
              if (fbErr) throw fbErr;
              res.json({ ok: true, mode: 'upgraded', dispatchSchemaPending: true });
              return;
            }
            throw updErr;
          }
          res.json({ ok: true, mode: 'upgraded' });
          return;
        }

        const inviteId = `inv-${crypto.randomUUID().slice(0, 12)}`;
        const { data: inviteRow, error: invErr } = await supabase
          .from('staff_invites')
          .upsert(
            {
              id: inviteId,
              email,
              full_name: fullName || email.split('@')[0],
              role,
              specialties,
              invited_by: req.authProfile!.clerkUserId,
              updated_at: nowIso,
            },
            { onConflict: 'email' }
          )
          .select('*')
          .single();

        if (invErr) {
          const info = extractSupabaseError(invErr);
          if (info.isMissingTable) {
            res.status(400).json({
              error:
                'Run supabase/migrations/005_staff_dispatch_and_live_messaging.sql in Supabase SQL Editor to enable pre-approved staff invites.',
              dispatchSchemaPending: true,
            });
            return;
          }
          throw invErr;
        }

        res.status(201).json({
          ok: true,
          mode: 'invited',
          invite: inviteRow
            ? {
                id: String(inviteRow.id),
                email: String(inviteRow.email),
                fullName: String(inviteRow.full_name || inviteRow.email),
                role: inviteRow.role === 'owner' ? 'owner' : 'staff',
                specialties: sanitizeSpecialties(inviteRow.specialties),
                createdAt: formatTimestampLabel(inviteRow.created_at),
              }
            : undefined,
        });
      } catch (err) {
        console.error('[POST team invite Error]', err);
        res.status(500).json({ error: 'Could not save staff invitation.' });
      }
    }
  );

  // Revoke a pending staff/admin invite (Co-Owner invites restricted to Primary Owner)
  router.delete(
    '/admin/team/invites/:inviteId',
    requireAuth,
    requireOwnerOnly,
    async (req: AuthedRequest, res) => {
      const supabase = requireSupabase(res);
      if (!supabase) return;

      try {
        const { data: inv } = await supabase
          .from('staff_invites')
          .select('id, role')
          .eq('id', req.params.inviteId)
          .maybeSingle();

        if (inv?.role === 'owner' && !isPrimaryOwnerEmail(req.authProfile!.email)) {
          res.status(403).json({
            error: 'Only the Primary Owner can revoke an Admin / Co-Owner invite.',
          });
          return;
        }

        const { error } = await supabase
          .from('staff_invites')
          .delete()
          .eq('id', req.params.inviteId);
        if (error) throw error;
        res.json({ ok: true });
      } catch (err) {
        console.error('[DELETE team invite Error]', err);
        res.status(500).json({ error: 'Could not remove pending invite.' });
      }
    }
  );

  // Owner-only: Update specialty tags for an existing team member
  router.patch(
    '/admin/team/:clerkUserId/specialties',
    requireAuth,
    requireOwnerOnly,
    async (req: AuthedRequest, res) => {
      const supabase = requireSupabase(res);
      if (!supabase) return;

      const specialties = sanitizeSpecialties(req.body?.specialties);

      try {
        const { error } = await supabase
          .from('profiles')
          .update({ specialties, updated_at: new Date().toISOString() })
          .eq('clerk_user_id', req.params.clerkUserId);

        if (error) {
          if (isMissingColumnError(error)) {
            res.status(400).json({
              error:
                'Run supabase/migrations/005_staff_dispatch_and_live_messaging.sql in Supabase SQL Editor to save staff specialties.',
              dispatchSchemaPending: true,
            });
            return;
          }
          throw error;
        }
        res.json({ ok: true, specialties });
      } catch (err) {
        console.error('[PATCH team specialties Error]', err);
        res.status(500).json({ error: 'Could not update staff specialties.' });
      }
    }
  );

  // ============================================================================
  // Brand Logo Settings (Public read + Owner/Staff upload & reset)
  // ============================================================================
  router.get('/branding', async (_req, res) => {
    const cached = await loadBrandLogoFromStorage();
    res.json({
      logoUrl:
        cached.hasLogo && cached.updatedAt
          ? `/api/branding/logo?v=${encodeURIComponent(cached.updatedAt)}`
          : null,
      updatedAt: cached.updatedAt,
      fileName: cached.fileName,
    });
  });

  router.get('/branding/logo', async (_req, res) => {
    const cached = await loadBrandLogoFromStorage();
    if (!cached.hasLogo || !cached.buffer || !cached.mimeType) {
      res.status(404).end();
      return;
    }
    res.setHeader('Content-Type', cached.mimeType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=300');
    res.send(cached.buffer);
  });

  router.post(
    '/admin/branding/logo',
    requireAuth,
    requireStaffOrOwner,
    express.raw({
      type: ['image/png', 'image/jpeg', 'image/webp'],
      limit: '2mb',
    }),
    async (req: AuthedRequest, res) => {
      const supabase = requireSupabase(res);
      if (!supabase) return;

      const rawBody = req.body;
      if (!Buffer.isBuffer(rawBody) || rawBody.length === 0) {
        res.status(400).json({
          error: 'Please upload a valid PNG, JPG, or WebP logo image (max 2 MB).',
        });
        return;
      }

      if (rawBody.length > MAX_LOGO_BYTES) {
        res.status(400).json({ error: 'Logo image must be 2 MB or smaller.' });
        return;
      }

      const detectedMime = detectImageMimeFromMagicBytes(rawBody);
      if (!detectedMime || !ALLOWED_LOGO_MIMES.has(detectedMime)) {
        res.status(400).json({
          error: 'Only valid PNG, JPG, or WebP image files are permitted for the brand logo.',
        });
        return;
      }

      const rawFileNameHeader = String(req.headers['x-file-name'] || 'ohis-logo.png');
      const safeFileName =
        rawFileNameHeader
          .replace(/[^a-zA-Z0-9._-]/g, '_')
          .slice(0, 80) || 'ohis-logo.png';
      const updatedAt = new Date().toISOString();

      try {
        const { error: uploadErr } = await supabase.storage
          .from(ORDER_DOCUMENTS_BUCKET)
          .upload(BRAND_LOGO_STORAGE_PATH, rawBody, {
            contentType: detectedMime,
            upsert: true,
          });
        if (uploadErr) throw uploadErr;

        const metaPayload = Buffer.from(
          JSON.stringify({ mimeType: detectedMime, updatedAt, fileName: safeFileName }),
          'utf-8'
        );
        const { error: metaErr } = await supabase.storage
          .from(ORDER_DOCUMENTS_BUCKET)
          .upload(BRAND_LOGO_META_PATH, metaPayload, {
            contentType: 'text/plain',
            upsert: true,
          });
        if (metaErr) throw metaErr;

        brandLogoCache = {
          checkedAt: Date.now(),
          hasLogo: true,
          buffer: rawBody,
          mimeType: detectedMime,
          updatedAt,
          fileName: safeFileName,
        };

        res.json({
          ok: true,
          logoUrl: `/api/branding/logo?v=${encodeURIComponent(updatedAt)}`,
          updatedAt,
          fileName: safeFileName,
        });
      } catch (err) {
        console.error('[POST admin/branding/logo Error]', err);
        res.status(500).json({
          error:
            'Could not save the brand logo to storage. Ensure the order-documents bucket exists in Supabase.',
        });
      }
    }
  );

  router.delete(
    '/admin/branding/logo',
    requireAuth,
    requireStaffOrOwner,
    async (_req: AuthedRequest, res) => {
      const supabase = requireSupabase(res);
      if (!supabase) return;

      try {
        await supabase.storage
          .from(ORDER_DOCUMENTS_BUCKET)
          .remove([BRAND_LOGO_STORAGE_PATH, BRAND_LOGO_META_PATH]);

        brandLogoCache = {
          checkedAt: Date.now(),
          hasLogo: false,
          buffer: null,
          mimeType: null,
          updatedAt: null,
          fileName: null,
        };

        res.json({ ok: true, logoUrl: null });
      } catch (err) {
        console.error('[DELETE admin/branding/logo Error]', err);
        res.status(500).json({ error: 'Could not remove the brand logo.' });
      }
    }
  );

  // ============================================================================
  // Legal Documents (Privacy Policy & Terms of Service — Public read + Owner edit)
  // ============================================================================
  router.get('/legal-documents', async (_req, res) => {
    const documents = await loadLegalDocumentsFromStorage();
    res.setHeader('Cache-Control', 'public, max-age=60');
    res.json({
      custom: Boolean(documents),
      documents,
    });
  });

  router.put(
    '/admin/legal-documents',
    requireAuth,
    requireOwnerOnly,
    async (req: AuthedRequest, res) => {
      const supabase = requireSupabase(res);
      if (!supabase) return;

      const body = (req.body || {}) as Record<string, unknown>;
      const privacy = sanitizeIncomingLegalDoc(body.privacy);
      const terms = sanitizeIncomingLegalDoc(body.terms);

      if (!privacy || !terms) {
        res.status(400).json({
          error:
            'Both Privacy Policy and Terms of Service must include a title and at least one non-empty section.',
        });
        return;
      }

      const payload: Record<string, unknown> = {
        privacy,
        terms,
        updatedAt: new Date().toISOString(),
        updatedBy: req.authProfile?.email || 'owner',
      };

      try {
        const buffer = Buffer.from(JSON.stringify(payload, null, 2), 'utf-8');
        const { error: uploadErr } = await supabase.storage
          .from(ORDER_DOCUMENTS_BUCKET)
          .upload(LEGAL_DOCS_STORAGE_PATH, buffer, {
            contentType: 'text/plain',
            upsert: true,
          });
        if (uploadErr) throw uploadErr;

        legalDocsCache = { checkedAt: Date.now(), documents: payload };
        res.json({ ok: true, documents: payload });
      } catch (err) {
        console.error('[PUT admin/legal-documents Error]', err);
        res.status(500).json({
          error:
            'Could not save legal documents to storage. Ensure the order-documents bucket exists in Supabase.',
        });
      }
    }
  );

  router.delete(
    '/admin/legal-documents',
    requireAuth,
    requireOwnerOnly,
    async (_req: AuthedRequest, res) => {
      const supabase = requireSupabase(res);
      if (!supabase) return;

      try {
        await supabase.storage
          .from(ORDER_DOCUMENTS_BUCKET)
          .remove([LEGAL_DOCS_STORAGE_PATH]);

        legalDocsCache = { checkedAt: Date.now(), documents: null };
        res.json({ ok: true, documents: null });
      } catch (err) {
        console.error('[DELETE admin/legal-documents Error]', err);
        res.status(500).json({ error: 'Could not reset legal documents.' });
      }
    }
  );

  // ============================================================================
  // Catalogue Media Upload & Serving (Services & Categories photos/logos)
  // ============================================================================
  router.get('/catalogue/media/:fileKey', async (req, res) => {
    const fileKey = String(req.params.fileKey || '').trim();
    if (!SAFE_MEDIA_FILE_KEY_REGEX.test(fileKey)) {
      res.status(400).end();
      return;
    }
    const supabase = getSupabaseAdmin();
    if (!supabase) {
      res.status(404).end();
      return;
    }
    try {
      const { data, error } = await supabase.storage
        .from(ORDER_DOCUMENTS_BUCKET)
        .download(`${CATALOGUE_MEDIA_PREFIX}${fileKey}`);
      if (error || !data) {
        res.status(404).end();
        return;
      }
      const buffer = Buffer.from(await data.arrayBuffer());
      const detected = detectImageMimeFromMagicBytes(buffer);
      const extMime = fileKey.endsWith('.webp')
        ? 'image/webp'
        : fileKey.endsWith('.jpg') || fileKey.endsWith('.jpeg')
        ? 'image/jpeg'
        : 'image/png';
      res.setHeader('Content-Type', detected || extMime);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.send(buffer);
    } catch {
      res.status(404).end();
    }
  });

  router.post(
    '/admin/catalogue/media',
    requireAuth,
    requireStaffOrOwner,
    express.raw({
      type: ['image/png', 'image/jpeg', 'image/webp'],
      limit: '3mb',
    }),
    async (req: AuthedRequest, res) => {
      const supabase = requireSupabase(res);
      if (!supabase) return;

      const rawBody = req.body;
      if (!Buffer.isBuffer(rawBody) || rawBody.length === 0) {
        res.status(400).json({
          error: 'Please choose a valid PNG, JPG, or WebP image (max 3 MB).',
        });
        return;
      }
      if (rawBody.length > MAX_CATALOGUE_IMAGE_BYTES) {
        res.status(400).json({ error: 'Image must be 3 MB or smaller.' });
        return;
      }

      const detectedMime = detectImageMimeFromMagicBytes(rawBody);
      if (!detectedMime || !ALLOWED_LOGO_MIMES.has(detectedMime)) {
        res.status(400).json({
          error: 'Only valid PNG, JPG, or WebP image files are permitted.',
        });
        return;
      }

      const ext =
        detectedMime === 'image/webp'
          ? 'webp'
          : detectedMime === 'image/jpeg'
          ? 'jpg'
          : 'png';
      const fileKey = `catimg_${Date.now()}_${crypto.randomBytes(6).toString('hex')}.${ext}`;
      const storagePath = `${CATALOGUE_MEDIA_PREFIX}${fileKey}`;

      try {
        const { error: uploadErr } = await supabase.storage
          .from(ORDER_DOCUMENTS_BUCKET)
          .upload(storagePath, rawBody, {
            contentType: detectedMime,
            upsert: false,
          });
        if (uploadErr) throw uploadErr;

        res.status(201).json({
          ok: true,
          imageUrl: `/api/catalogue/media/${fileKey}`,
          fileKey,
        });
      } catch (err) {
        console.error('[POST admin/catalogue/media Error]', err);
        res.status(500).json({
          error: 'Could not save the image right now. Please try again.',
        });
      }
    }
  );

  // ============================================================================
  // Post-Completion Customer Reviews & Public Testimonial Moderation
  // ============================================================================
  router.get('/reviews/photo/:fileKey', async (req, res) => {
    const fileKey = String(req.params.fileKey || '').trim();
    if (!SAFE_MEDIA_FILE_KEY_REGEX.test(fileKey)) {
      res.status(400).end();
      return;
    }
    const supabase = getSupabaseAdmin();
    if (!supabase) {
      res.status(404).end();
      return;
    }
    try {
      const { data, error } = await supabase.storage
        .from(ORDER_DOCUMENTS_BUCKET)
        .download(`${REVIEW_PHOTOS_PREFIX}${fileKey}`);
      if (error || !data) {
        res.status(404).end();
        return;
      }
      const buffer = Buffer.from(await data.arrayBuffer());
      const detected = detectImageMimeFromMagicBytes(buffer);
      const extMime = fileKey.endsWith('.webp')
        ? 'image/webp'
        : fileKey.endsWith('.jpg') || fileKey.endsWith('.jpeg')
        ? 'image/jpeg'
        : 'image/png';
      res.setHeader('Content-Type', detected || extMime);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.send(buffer);
    } catch {
      res.status(404).end();
    }
  });

  router.post(
    '/reviews/photo',
    requireAuth,
    express.raw({
      type: ['image/png', 'image/jpeg', 'image/webp'],
      limit: '2mb',
    }),
    async (req: AuthedRequest, res) => {
      const supabase = requireSupabase(res);
      if (!supabase) return;

      const rawBody = req.body;
      if (!Buffer.isBuffer(rawBody) || rawBody.length === 0) {
        res.status(400).json({
          error: 'Please choose a valid PNG, JPG, or WebP picture (max 2 MB).',
        });
        return;
      }
      if (rawBody.length > MAX_REVIEW_PHOTO_BYTES) {
        res.status(400).json({ error: 'Picture must be 2 MB or smaller.' });
        return;
      }

      const detectedMime = detectImageMimeFromMagicBytes(rawBody);
      if (!detectedMime || !ALLOWED_LOGO_MIMES.has(detectedMime)) {
        res.status(400).json({
          error: 'Only valid PNG, JPG, or WebP image files are permitted.',
        });
        return;
      }

      const ext =
        detectedMime === 'image/webp'
          ? 'webp'
          : detectedMime === 'image/jpeg'
          ? 'jpg'
          : 'png';
      const fileKey = `revimg_${Date.now()}_${crypto.randomBytes(6).toString('hex')}.${ext}`;

      try {
        const { error: uploadErr } = await supabase.storage
          .from(ORDER_DOCUMENTS_BUCKET)
          .upload(`${REVIEW_PHOTOS_PREFIX}${fileKey}`, rawBody, {
            contentType: detectedMime,
            upsert: false,
          });
        if (uploadErr) throw uploadErr;

        res.status(201).json({
          ok: true,
          photoUrl: `/api/reviews/photo/${fileKey}`,
        });
      } catch (err) {
        console.error('[POST reviews/photo Error]', err);
        res.status(500).json({
          error: 'Could not upload your picture right now. Please try again.',
        });
      }
    }
  );

  // Publicly approved & customer-consented testimonials only
  router.get('/reviews/public', async (_req, res) => {
    const reviews = await loadCustomerReviewsFromStorage();
    const publicOnly = reviews
      .filter((r) => r.allowPublicTestimonial === true && r.approvedForPublic === true)
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
    res.setHeader('Cache-Control', 'public, max-age=60');
    res.json({ reviews: publicOnly });
  });

  // Customer's own submitted reviews
  router.get('/reviews/mine', requireAuth, async (req: AuthedRequest, res) => {
    const profile = req.authProfile!;
    const reviews = await loadCustomerReviewsFromStorage();
    const mine = reviews
      .filter((r) => r.customerId === profile.clerkUserId)
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
    res.json({ reviews: mine });
  });

  // Submit review after completing an order (Stage 10)
  router.post('/orders/:orderId/review', requireAuth, async (req: AuthedRequest, res) => {
    const supabase = requireSupabase(res);
    if (!supabase) return;

    const profile = req.authProfile!;
    const orderId = String(req.params.orderId || '').trim();
    const ratingNum = Math.round(Number(req.body?.rating));
    const comment = typeof req.body?.comment === 'string' ? req.body.comment.trim().slice(0, 1000) : '';
    const customerRole =
      typeof req.body?.customerRole === 'string' ? req.body.customerRole.trim().slice(0, 80) : '';
    const photoUrlRaw = typeof req.body?.photoUrl === 'string' ? req.body.photoUrl.trim() : '';
    const allowPublicTestimonial = Boolean(req.body?.allowPublicTestimonial);

    if (!Number.isFinite(ratingNum) || ratingNum < 1 || ratingNum > 5) {
      res.status(400).json({ error: 'Please select a star rating between 1 and 5.' });
      return;
    }
    if (comment.length < 5) {
      res.status(400).json({ error: 'Please write at least a short comment (5 characters minimum).' });
      return;
    }
    if (photoUrlRaw && !SAFE_REVIEW_PHOTO_PATH_REGEX.test(photoUrlRaw)) {
      res.status(400).json({ error: 'Invalid review photo reference.' });
      return;
    }

    try {
      const { data: order, error: ordErr } = await supabase
        .from('orders')
        .select('id, service_id, service_title, customer_id, customer_name, stage_index')
        .eq('id', orderId)
        .maybeSingle();

      if (ordErr) throw ordErr;
      if (!order) {
        res.status(404).json({ error: 'Order not found.' });
        return;
      }

      if (String(order.customer_id) !== profile.clerkUserId) {
        res.status(403).json({ error: 'Only the customer who placed this order can submit a review.' });
        return;
      }

      if (Number(order.stage_index ?? 0) < 10) {
        res.status(400).json({ error: 'You can submit a review once your order delivery is confirmed.' });
        return;
      }

      const existing = await loadCustomerReviewsFromStorage();
      const nowIso = new Date().toISOString();
      const existingIdx = existing.findIndex(
        (r) => r.orderId === orderId && r.customerId === profile.clerkUserId
      );

      const savedReview: StoredCustomerReview = {
        id:
          existingIdx >= 0
            ? existing[existingIdx].id
            : `rev-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
        orderId: String(order.id),
        serviceId: order.service_id ? String(order.service_id) : undefined,
        serviceTitle: String(order.service_title || 'OHIS Cyber Space Service'),
        customerId: profile.clerkUserId,
        customerName: profile.fullName || String(order.customer_name || 'OHIS Customer'),
        customerRole: customerRole || undefined,
        rating: ratingNum,
        comment,
        photoUrl: photoUrlRaw || undefined,
        allowPublicTestimonial,
        approvedForPublic: false,
        createdAt: existingIdx >= 0 ? existing[existingIdx].createdAt : nowIso,
        reviewedAt: nowIso,
      };

      const nextList =
        existingIdx >= 0
          ? existing.map((r, i) => (i === existingIdx ? savedReview : r))
          : [savedReview, ...existing];

      await saveCustomerReviewsToStorage(nextList);

      void sendTransactionalEmail({
        to: getOwnerNotificationEmails(),
        subject: `New ${ratingNum}★ Customer Review (${order.id}) — OHIS Cyber Space`,
        heading: `${savedReview.customerName} rated ${savedReview.serviceTitle} (${ratingNum}/5)`,
        intro: allowPublicTestimonial
          ? 'The customer allowed you to feature this review publicly in the Testimonials section once you approve it in the Admin Portal.'
          : 'This review is private feedback for the OHIS Cyber Space team only (customer did not opt into public testimonial display).',
        details: [
          { label: 'Order Reference', value: savedReview.orderId },
          { label: 'Service', value: savedReview.serviceTitle },
          { label: 'Rating', value: `${ratingNum} / 5` },
          {
            label: 'Public Testimonial Consent',
            value: allowPublicTestimonial ? 'Allowed (Awaiting Your Approval)' : 'Private to Admin Only',
          },
        ],
        actionNote: comment.slice(0, 600),
      });

      res.status(201).json({ ok: true, review: savedReview });
    } catch (err) {
      console.error('[POST orders/:orderId/review Error]', err);
      res.status(500).json({ error: 'Could not save your review right now. Please try again.' });
    }
  });

  // Main Admin Portal: view ALL customer reviews (consented + private)
  router.get('/admin/reviews', requireAuth, requireStaffOrOwner, async (_req, res) => {
    const reviews = await loadCustomerReviewsFromStorage();
    const sorted = [...reviews].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
    res.json({ reviews: sorted });
  });

  // Owner approves/unpublishes a consented review for the public Testimonials section
  router.patch(
    '/admin/reviews/:reviewId',
    requireAuth,
    requireOwnerOnly,
    async (req: AuthedRequest, res) => {
      const reviewId = String(req.params.reviewId || '').trim();
      const approved = Boolean(req.body?.approvedForPublic);

      try {
        const reviews = await loadCustomerReviewsFromStorage();
        const target = reviews.find((r) => r.id === reviewId);
        if (!target) {
          res.status(404).json({ error: 'Review not found.' });
          return;
        }
        if (approved && !target.allowPublicTestimonial) {
          res.status(400).json({
            error:
              'This customer chose to keep their review private. Only consented reviews can be published publicly.',
          });
          return;
        }

        const updated: StoredCustomerReview = {
          ...target,
          approvedForPublic: approved,
          reviewedAt: new Date().toISOString(),
        };
        const nextList = reviews.map((r) => (r.id === reviewId ? updated : r));
        await saveCustomerReviewsToStorage(nextList);

        res.json({ ok: true, review: updated });
      } catch (err) {
        console.error('[PATCH admin/reviews/:reviewId Error]', err);
        res.status(500).json({ error: 'Could not update review visibility.' });
      }
    }
  );

  router.delete(
    '/admin/reviews/:reviewId',
    requireAuth,
    requireOwnerOnly,
    async (req: AuthedRequest, res) => {
      const reviewId = String(req.params.reviewId || '').trim();
      try {
        const reviews = await loadCustomerReviewsFromStorage();
        const exists = reviews.some((r) => r.id === reviewId);
        if (!exists) {
          res.status(404).json({ error: 'Review not found.' });
          return;
        }
        const nextList = reviews.filter((r) => r.id !== reviewId);
        await saveCustomerReviewsToStorage(nextList);
        res.json({ ok: true });
      } catch (err) {
        console.error('[DELETE admin/reviews/:reviewId Error]', err);
        res.status(500).json({ error: 'Could not delete review.' });
      }
    }
  );

  return router;
}
