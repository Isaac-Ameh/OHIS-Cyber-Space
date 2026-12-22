import { createClerkClient, verifyToken } from '@clerk/backend';
import type { NextFunction, Request, Response } from 'express';
import { getSupabaseAdmin } from './supabase.ts';

export type UserRole = 'customer' | 'staff' | 'owner';

export interface AuthenticatedProfile {
  clerkUserId: string;
  email: string;
  fullName: string;
  avatarUrl: string | null;
  role: UserRole;
}

export interface AuthedRequest extends Request {
  authProfile?: AuthenticatedProfile;
}

const DEFAULT_OWNER_EMAIL = 'mularn622@gmail.com';

export function getClerkPublishableKey(): string {
  return (
    process.env.VITE_CLERK_PUBLISHABLE_KEY?.trim() ||
    process.env.CLERK_PUBLISHABLE_KEY?.trim() ||
    ''
  );
}

export function isClerkConfigured(): boolean {
  const pub = getClerkPublishableKey();
  const secret = process.env.CLERK_SECRET_KEY?.trim() ?? '';
  return Boolean(
    pub &&
      secret &&
      pub.startsWith('pk_') &&
      secret.startsWith('sk_') &&
      !pub.includes('...') &&
      !secret.includes('...')
  );
}

function getOwnerEmailSet(): Set<string> {
  const configured = process.env.OWNER_EMAILS?.trim();
  const rawList = configured ? configured.split(',') : [DEFAULT_OWNER_EMAIL];
  const emails = new Set<string>();
  for (const item of rawList) {
    const normalized = item.trim().toLowerCase();
    if (normalized) emails.add(normalized);
  }
  if (emails.size === 0) {
    emails.add(DEFAULT_OWNER_EMAIL);
  }
  return emails;
}

let cachedSecretKey: string | null = null;
let cachedClerkClient: ReturnType<typeof createClerkClient> | null = null;

function getClerkClient() {
  const secretKey = process.env.CLERK_SECRET_KEY?.trim() ?? '';
  if (!secretKey) return null;
  if (!cachedClerkClient || cachedSecretKey !== secretKey) {
    cachedSecretKey = secretKey;
    cachedClerkClient = createClerkClient({ secretKey });
  }
  return cachedClerkClient;
}

async function resolveAndSyncProfile(clerkUserId: string): Promise<AuthenticatedProfile> {
  const clerk = getClerkClient();
  if (!clerk) {
    throw new Error('Clerk secret key is not configured.');
  }

  const clerkUser = await clerk.users.getUser(clerkUserId);
  const primaryEmail =
    clerkUser.emailAddresses.find((e) => e.id === clerkUser.primaryEmailAddressId)?.emailAddress ??
    clerkUser.emailAddresses[0]?.emailAddress ??
    `${clerkUserId}@users.ohiscyberspace.local`;

  const normalizedEmail = primaryEmail.trim().toLowerCase();
  const fullName =
    [clerkUser.firstName, clerkUser.lastName].filter(Boolean).join(' ').trim() ||
    clerkUser.username ||
    normalizedEmail.split('@')[0] ||
    'OHIS Cyber Space Customer';
  const avatarUrl = clerkUser.imageUrl || null;

  const ownerEmails = getOwnerEmailSet();
  let role: UserRole = ownerEmails.has(normalizedEmail) ? 'owner' : 'customer';

  const supabase = getSupabaseAdmin();
  if (supabase) {
    // Check existing profile role (preserve staff/owner if assigned in DB; owner email always wins)
    const { data: existing } = await supabase
      .from('profiles')
      .select('role')
      .eq('clerk_user_id', clerkUserId)
      .maybeSingle();

    if (ownerEmails.has(normalizedEmail)) {
      role = 'owner';
    } else if (existing?.role === 'owner' || existing?.role === 'staff') {
      role = existing.role;
    }

    const { error: upsertErr } = await supabase.from('profiles').upsert(
      {
        clerk_user_id: clerkUserId,
        email: normalizedEmail,
        full_name: fullName,
        avatar_url: avatarUrl,
        role,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'clerk_user_id' }
    );

    if (upsertErr) {
      console.error('[Profile Sync Error]', upsertErr.message);
      throw new Error(
        'Database schema is not initialized yet. Please run supabase/migrations/001_phase3_schema.sql in your Supabase SQL Editor.'
      );
    }
  }

  return {
    clerkUserId,
    email: normalizedEmail,
    fullName,
    avatarUrl,
    role,
  };
}

export async function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  if (!isClerkConfigured()) {
    res.status(503).json({
      error:
        'Authentication is not configured yet. Please add VITE_CLERK_PUBLISHABLE_KEY and CLERK_SECRET_KEY in Settings > Secrets.',
    });
    return;
  }

  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Please sign in to access your OHIS Cyber Space account.' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Missing authentication token.' });
    return;
  }

  try {
    const payload = await verifyToken(token, {
      secretKey: process.env.CLERK_SECRET_KEY!.trim(),
    });
    const clerkUserId = payload.sub;
    if (!clerkUserId) {
      res.status(401).json({ error: 'Invalid authentication session.' });
      return;
    }

    const profile = await resolveAndSyncProfile(clerkUserId);
    req.authProfile = profile;
    next();
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Authentication failed.';
    if (msg.includes('Database schema is not initialized')) {
      res.status(503).json({ error: msg });
      return;
    }
    res.status(401).json({ error: 'Your session is invalid or expired. Please sign in again.' });
  }
}

export function isProtectedOwnerEmail(email: string): boolean {
  return getOwnerEmailSet().has(email.trim().toLowerCase());
}

export function requireStaffOrOwner(req: AuthedRequest, res: Response, next: NextFunction) {
  const role = req.authProfile?.role;
  if (role !== 'owner' && role !== 'staff') {
    res.status(403).json({
      error: 'Administrator access required. Only the OHIS Cyber Space owner or authorized staff can perform this action.',
    });
    return;
  }
  next();
}

export function requireOwnerOnly(req: AuthedRequest, res: Response, next: NextFunction) {
  if (req.authProfile?.role !== 'owner') {
    res.status(403).json({
      error: 'Owner access required. Only the OHIS Cyber Space owner can manage team roles.',
    });
    return;
  }
  next();
}
