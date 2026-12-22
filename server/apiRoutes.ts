import crypto from 'crypto';
import { Router, type Response } from 'express';
import {
  getClerkPublishableKey,
  isClerkConfigured,
  isProtectedOwnerEmail,
  requireAuth,
  requireOwnerOnly,
  requireStaffOrOwner,
  type AuthedRequest,
} from './auth.ts';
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
  sanitizeFileName,
} from './supabase.ts';

const VALID_QUOTE_MODES = new Set<string>(['Automatic', 'Per-Page', 'Owner Quote']);
const VALID_ROLES = new Set<string>(['customer', 'staff', 'owner']);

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
  router.get('/config/status', (_req, res) => {
    const clerkConfigured = isClerkConfigured();
    const supabaseConfigured = isSupabaseConfigured();
    const geminiConfigured = Boolean(process.env.GEMINI_API_KEY?.trim());
    res.json({
      clerkConfigured,
      supabaseConfigured,
      geminiConfigured,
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
      const [services, categories] = await Promise.all([
        fetchAllServices(supabase, false),
        fetchAllCategories(supabase, false),
      ]);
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
      const [services, categories] = await Promise.all([
        fetchAllServices(supabase, isAdmin),
        fetchAllCategories(supabase, isAdmin),
      ]);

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

      const orderRows = ordersRes.data ?? [];
      const orderIds = orderRows.map((o) => String(o.id));
      const quoteRows = quotesRes.data ?? [];
      const quoteIds = quoteRows.map((q) => String(q.id));
      const threadRows = threadsRes.data ?? [];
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

      const orders = orderRows.map((o) => ({
        id: String(o.id),
        customerId: String(o.customer_id),
        customerName: String(o.customer_name),
        serviceId: String(o.service_id),
        serviceTitle: String(o.service_title),
        amount: o.amount === null ? null : Number(o.amount),
        paidAmount: Number(o.paid_amount ?? 0),
        stageIndex: Number(o.stage_index ?? 1),
        statusLabel: String(o.status_label),
        expectedDelivery: String(o.expected_delivery),
        paystackRef: o.paystack_ref ? String(o.paystack_ref) : undefined,
        notes: String(o.notes ?? ''),
        speed: (o.speed === 'Express' ? 'Express' : 'Standard') as 'Standard' | 'Express',
        addonsSelected: Array.isArray(o.addons_selected) ? o.addons_selected : [],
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
      }));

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

      const receipts = (paymentsRes.data ?? []).map((p) => ({
        ref: String(p.ref),
        orderId: String(p.order_id),
        quoteId: p.quotation_id ? String(p.quotation_id) : undefined,
        serviceTitle: String(p.service_title),
        method: String(p.method),
        amount: Number(p.amount),
        status: 'Confirmed' as const,
        date: formatTimestampLabel(p.created_at),
      }));

      const threads = threadRows.map((t) => ({
        id: String(t.id),
        orderId: t.order_id ? String(t.order_id) : undefined,
        eyebrow: String(t.eyebrow),
        title: String(t.title),
        subtitle: String(t.subtitle),
        assignedTo: String(t.assigned_to),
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
            attachmentName: m.attachment_name ? String(m.attachment_name) : undefined,
          })),
      }));

      const escalations = (escalationsRes.data ?? []).map((esc) => ({
        id: String(esc.id),
        customerName: String(esc.customer_name),
        topic: String(esc.topic),
        summary: String(esc.summary),
        status: String(esc.status),
        threadId: esc.thread_id ? String(esc.thread_id) : undefined,
        createdAt: formatTimestampLabel(esc.created_at),
      }));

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
        isProtectedOwner: boolean;
        joinedAt: string;
      }[] = [];

      if (isAdmin) {
        const { data: profileRows, error: profErr } = await supabase
          .from('profiles')
          .select('clerk_user_id, email, full_name, phone, role, created_at')
          .order('created_at', { ascending: false });

        if (!profErr && profileRows) {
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
                joinedAt: formatTimestampLabel(p.created_at),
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
            isProtectedOwner: isProtectedOwnerEmail(String(p.email)),
            joinedAt: formatTimestampLabel(p.created_at),
          }));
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

  // Submit a new live service request (server calculates authoritative price from Supabase)
  router.post('/orders', requireAuth, async (req: AuthedRequest, res) => {
    const supabase = requireSupabase(res);
    if (!supabase) return;

    const profile = req.authProfile!;
    const serviceId = typeof req.body?.serviceId === 'string' ? req.body.serviceId.trim() : '';
    const speed = req.body?.speed === 'Express' ? 'Express' : 'Standard';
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
      const basePrice = Number(service.base_price);
      const expressCost = speed === 'Express' ? Number(service.express_fee) : 0;
      const addonsCost = selectedAddons.reduce((sum, a) => sum + Number(a.price), 0);
      const total = basePrice + expressCost + addonsCost;

      const isAutoQuote = service.quote_mode === 'Automatic';
      const orderId = generateReferenceId('OHIS');
      const quoteId = generateReferenceId('QT');
      const threadId = `thread-${orderId}`;

      const expectedDelivery =
        speed === 'Express'
          ? 'Within 6–12 hours after payment'
          : `${service.turnaround} after payment`;

      const { error: orderErr } = await supabase.from('orders').insert({
        id: orderId,
        customer_id: profile.clerkUserId,
        customer_name: profile.fullName,
        service_id: service.id,
        service_title: service.name,
        amount: isAutoQuote ? total : null,
        paid_amount: 0,
        stage_index: isAutoQuote ? 3 : 2,
        status_label: isAutoQuote ? 'Awaiting Payment' : 'Under Review',
        expected_delivery: isAutoQuote ? expectedDelivery : 'Pending owner quote',
        notes,
        speed,
        addons_selected: selectedAddons.map((a) => a.label),
      });
      if (orderErr) throw orderErr;

      const timelineRows = [
        {
          order_id: orderId,
          stage: 1,
          title: 'Request Received',
          detail: 'Service request submitted securely through your OHIS Cyber Space account.',
        },
        {
          order_id: orderId,
          stage: 2,
          title: 'Under Review',
          detail: isAutoQuote
            ? 'Standard scope verified automatically against OHIS Cyber Space pricing.'
            : 'Queued for OHIS Cyber Space owner review before formal quotation.',
        },
      ];

      if (isAutoQuote) {
        timelineRows.push({
          order_id: orderId,
          stage: 3,
          title: 'Quotation Issued',
          detail: `₦${total.toLocaleString('en-NG')} automatic quotation (${quoteId}).`,
        });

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

        const lineItems = [
          { quotation_id: quoteId, label: service.name, amount: basePrice, sort_order: 0 },
          ...selectedAddons.map((a, idx) => ({
            quotation_id: quoteId,
            label: a.label,
            amount: Number(a.price),
            sort_order: idx + 1,
          })),
          ...(speed === 'Express'
            ? [
                {
                  quotation_id: quoteId,
                  label: service.express_label,
                  amount: expressCost,
                  sort_order: selectedAddons.length + 1,
                },
              ]
            : []),
        ];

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
          ? `Hello ${profile.fullName}! We received your request ${orderId} for ${service.name}. Your automatic quotation ${quoteId} (₦${total.toLocaleString('en-NG')}) is ready for review in your Quotations tab.`
          : `Hello ${profile.fullName}! We received your request ${orderId} for ${service.name}. Because this service requires scope review, the OHIS Cyber Space owner will check your brief and uploaded files and issue your formal quotation shortly.`,
      });

      res.status(201).json({
        orderId,
        quoteId: isAutoQuote ? quoteId : null,
        isAutoQuote,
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
      const { error: updErr } = await supabase
        .from('orders')
        .update({
          stage_index: 10,
          status_label: 'Completed',
          expected_delivery: 'Delivered',
          updated_at: new Date().toISOString(),
        })
        .eq('id', order.id);
      if (updErr) throw updErr;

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
          detail: 'Customer confirmed delivery.',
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
      const { error: updErr } = await supabase
        .from('orders')
        .update({
          stage_index: 8,
          status_label: 'Revision Requested',
          updated_at: new Date().toISOString(),
        })
        .eq('id', order.id);
      if (updErr) throw updErr;

      await supabase.from('order_timeline_events').insert({
        order_id: order.id,
        stage: 8,
        title: 'Revision Requested',
        detail: note,
      });

      res.json({ ok: true });
    } catch (err) {
      console.error('[request-revision Error]', err);
      res.status(500).json({ error: 'Could not submit revision request.' });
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
        .select('id, customer_id')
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

      const { error: msgErr } = await supabase.from('messages').insert({
        thread_id: thread.id,
        sender: isAdmin ? 'specialist' : 'customer',
        sender_label: isAdmin ? 'OHIS Cyber Space Team' : profile.fullName,
        body: text,
        attachment_name: attachmentName,
      });
      if (msgErr) throw msgErr;

      await supabase
        .from('message_threads')
        .update({ updated_at: new Date().toISOString() })
        .eq('id', thread.id);

      res.status(201).json({ ok: true });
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

  // ==========================================================================
  // ADMIN / OWNER ROUTES (Server-Enforced RBAC)
  // ==========================================================================

  // Create unlimited custom service categories
  router.post(
    '/admin/categories',
    requireAuth,
    requireStaffOrOwner,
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

        const { error } = await supabase.from('service_categories').insert({
          id,
          name,
          display_title: displayTitle,
          description,
          image_url: imageUrl || null,
          image_alt: `${displayTitle} at OHIS Cyber Space`,
          icon_key: iconKey,
          sort_order: count ?? 8,
          is_active: true,
        });

        if (error) {
          if (error.code === '23505') {
            res.status(409).json({ error: 'A category with that name already exists.' });
            return;
          }
          throw error;
        }

        invalidateCatalogueCache();
        res.status(201).json({ ok: true, id, name });
      } catch (err) {
        console.error('[POST /api/admin/categories Error]', err);
        res.status(500).json({
          error:
            'Could not save category. Make sure supabase/migrations/002_categories_and_admin.sql has been run in your Supabase SQL Editor.',
        });
      }
    }
  );

  // Edit category details or active visibility
  router.patch(
    '/admin/categories/:categoryId',
    requireAuth,
    requireStaffOrOwner,
    async (req: AuthedRequest, res) => {
      const supabase = requireSupabase(res);
      if (!supabase) return;

      const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };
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

      try {
        const { error } = await supabase
          .from('service_categories')
          .update(updates)
          .eq('id', req.params.categoryId);

        if (error) throw error;
        invalidateCatalogueCache();
        res.json({ ok: true });
      } catch (err) {
        console.error('[PATCH /api/admin/categories Error]', err);
        res.status(500).json({ error: 'Could not update category.' });
      }
    }
  );

  // Create unlimited services with full pricing, add-ons, turnaround, and scope details
  router.post(
    '/admin/services',
    requireAuth,
    requireStaffOrOwner,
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
      const basePrice = Number(req.body?.basePrice);
      const expressFeeRaw = req.body?.expressFee !== undefined ? Number(req.body.expressFee) : Math.round(basePrice * 0.4);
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

      try {
        const { error } = await supabase.from('services').insert({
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
        });

        if (error) throw error;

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

        invalidateCatalogueCache();
        res.status(201).json({ ok: true, id });
      } catch (err) {
        console.error('[POST /api/admin/services Error]', err);
        res.status(500).json({ error: 'Could not add service to catalogue.' });
      }
    }
  );

  // Full service update (edits apply to new requests only; historical orders keep snapshot totals)
  router.patch(
    '/admin/services/:serviceId',
    requireAuth,
    requireStaffOrOwner,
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

      try {
        const { error: updErr } = await supabase
          .from('services')
          .update(updates)
          .eq('id', serviceId);

        if (updErr) throw updErr;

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

        invalidateCatalogueCache();
        res.json({ ok: true });
      } catch (err) {
        console.error('[PATCH /api/admin/services Error]', err);
        res.status(500).json({ error: 'Could not update service.' });
      }
    }
  );

  // Quick inline base price update
  router.patch(
    '/admin/services/:serviceId/price',
    requireAuth,
    requireStaffOrOwner,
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

  // Delete or archive service (preserves historical orders automatically)
  router.delete(
    '/admin/services/:serviceId',
    requireAuth,
    requireStaffOrOwner,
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

        await supabase
          .from('orders')
          .update({
            amount: rounded,
            stage_index: 3,
            status_label: 'Awaiting Payment',
            updated_at: new Date().toISOString(),
          })
          .eq('id', order.id);

        await supabase.from('order_timeline_events').insert({
          order_id: order.id,
          stage: 3,
          title: 'Quotation Issued',
          detail: `OHIS Cyber Space Owner issued ${quoteId} for ₦${rounded.toLocaleString('en-NG')}.`,
        });

        res.status(201).json({ ok: true, quoteId });
      } catch (err) {
        console.error('[POST quote Error]', err);
        res.status(500).json({ error: 'Could not issue quotation.' });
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
          .select('id')
          .eq('id', req.params.orderId)
          .maybeSingle();

        if (ordErr) throw ordErr;
        if (!order) {
          res.status(404).json({ error: 'Order not found.' });
          return;
        }

        const stageTitle = ORDER_STAGES_LIST[stageIndex - 1];
        const statusLabel = stageIndex === 3 ? 'Awaiting Payment' : stageTitle;

        const { error: updErr } = await supabase
          .from('orders')
          .update({
            stage_index: stageIndex,
            status_label: statusLabel,
            expected_delivery: stageIndex === 10 ? 'Delivered' : undefined,
            updated_at: new Date().toISOString(),
          })
          .eq('id', order.id);
        if (updErr) throw updErr;

        await supabase.from('order_timeline_events').insert({
          order_id: order.id,
          stage: stageIndex,
          title: stageTitle,
          detail: detail || `Updated to ${stageTitle} by OHIS Cyber Space admin.`,
        });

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
          .select('id, stage_index')
          .eq('id', req.params.orderId)
          .maybeSingle();

        if (ordErr) throw ordErr;
        if (!order) {
          res.status(404).json({ error: 'Order not found.' });
          return;
        }

        const nextStage = deliverableName ? 7 : Math.min(Number(order.stage_index) + 1, 10);
        const stageTitle = ORDER_STAGES_LIST[nextStage - 1];

        await supabase
          .from('orders')
          .update({
            stage_index: nextStage,
            status_label: stageTitle,
            updated_at: new Date().toISOString(),
          })
          .eq('id', order.id);

        await supabase.from('order_timeline_events').insert({
          order_id: order.id,
          stage: nextStage,
          title: stageTitle,
          detail: deliverableName
            ? `Uploaded deliverable ${deliverableName} for customer review.`
            : `Order moved to ${stageTitle} by OHIS Cyber Space admin.`,
        });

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

      try {
        const { error } = await supabase
          .from('escalations')
          .update({ status: 'Resolved' })
          .eq('id', req.params.escalationId);

        if (error) throw error;
        res.json({ ok: true });
      } catch (err) {
        console.error('[PATCH escalation Error]', err);
        res.status(500).json({ error: 'Could not resolve escalation.' });
      }
    }
  );

  // Owner-only team role management (Proposal Section 10.9)
  router.patch(
    '/admin/team/:clerkUserId/role',
    requireAuth,
    requireOwnerOnly,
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
        res.status(400).json({ error: 'You cannot change your own owner role.' });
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

        if (isProtectedOwnerEmail(String(target.email)) && newRole !== 'owner') {
          res.status(400).json({
            error:
              'This email is configured as a primary owner in OWNER_EMAILS and cannot be demoted here.',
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

  return router;
}
