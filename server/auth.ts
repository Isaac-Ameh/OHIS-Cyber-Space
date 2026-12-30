import { createClerkClient, verifyToken } from '@clerk/backend';
import type { NextFunction, Request, Response } from 'express';
import { extractSupabaseError, getSupabaseAdmin } from './supabase.js';

export type UserRole = 'customer' | 'staff' | 'owner';

export interface AuthenticatedProfile {
  clerkUserId: string;
  email: string;
  fullName: string;
  avatarUrl: string | null;
  role: UserRole;
  isPrimaryOwner: boolean;
  specialties?: string[];
}

export interface AuthedRequest extends Request {
  authProfile?: AuthenticatedProfile;
}

const PRIMARY_OWNER_EMAIL = 'ohisemmy14@gmail.com';
const INITIAL_REMOVABLE_ADMIN_EMAILS = new Set<string>(['mularn622@gmail.com']);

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

export function getClerkPublishableKey(): string {
  return (
    cleanEnvValue(process.env.VITE_CLERK_PUBLISHABLE_KEY).replace(/\s+/g, '') ||
    cleanEnvValue(process.env.CLERK_PUBLISHABLE_KEY).replace(/\s+/g, '') ||
    ''
  );
}

function getClerkSecretKey(): string {
  return cleanEnvValue(process.env.CLERK_SECRET_KEY).replace(/\s+/g, '');
}

export function isClerkConfigured(): boolean {
  const pub = getClerkPublishableKey();
  const secret = getClerkSecretKey();
  return Boolean(
    pub &&
      secret &&
      pub.startsWith('pk_') &&
      secret.startsWith('sk_') &&
      !pub.includes('...') &&
      !secret.includes('...')
  );
}

export function isPrimaryOwnerEmail(email: string): boolean {
  return email.trim().toLowerCase() === PRIMARY_OWNER_EMAIL;
}

function getInitialAdminEmailSet(): Set<string> {
  const emails = new Set<string>([PRIMARY_OWNER_EMAIL, ...INITIAL_REMOVABLE_ADMIN_EMAILS]);
  const configured = cleanEnvValue(process.env.OWNER_EMAILS);
  if (configured) {
    for (const item of configured.split(',')) {
      const normalized = item.trim().toLowerCase();
      if (normalized) emails.add(normalized);
    }
  }
  return emails;
}

export interface ClerkHealthStatus {
  valid: boolean;
  issue?: 'missing_keys' | 'invalid_publishable_key' | 'invalid_secret_key' | 'key_mismatch' | 'network_error';
  message?: string;
}

export function decodePublishableKeyDomain(pubKey: string): string | null {
  if (!pubKey || (!pubKey.startsWith('pk_test_') && !pubKey.startsWith('pk_live_'))) {
    return null;
  }
  try {
    const encoded = pubKey.replace(/^pk_(test|live)_/, '');
    const decoded = Buffer.from(encoded, 'base64').toString('utf8').replace(/\$$/, '').trim().toLowerCase();
    if (!decoded || !decoded.includes('.')) return null;
    return decoded;
  } catch {
    return null;
  }
}

let cachedSecretKey: string | null = null;
let cachedClerkClient: ReturnType<typeof createClerkClient> | null = null;
let cachedHealth: { keyPairHash: string; checkedAt: number; result: ClerkHealthStatus } | null = null;
const HEALTH_CACHE_MS = 60_000;

function getClerkClient() {
  const secretKey = getClerkSecretKey();
  if (!secretKey) return null;
  if (!cachedClerkClient || cachedSecretKey !== secretKey) {
    cachedSecretKey = secretKey;
    cachedClerkClient = createClerkClient({ secretKey });
  }
  return cachedClerkClient;
}

export async function checkClerkHealth(): Promise<ClerkHealthStatus> {
  if (!isClerkConfigured()) {
    return {
      valid: false,
      issue: 'missing_keys',
      message: 'Add VITE_CLERK_PUBLISHABLE_KEY and CLERK_SECRET_KEY in Settings > Secrets.',
    };
  }

  const pubKey = getClerkPublishableKey();
  const secretKey = getClerkSecretKey();
  const pubDomain = decodePublishableKeyDomain(pubKey);
  if (!pubDomain) {
    return {
      valid: false,
      issue: 'invalid_publishable_key',
      message: 'VITE_CLERK_PUBLISHABLE_KEY is malformed. Copy the exact Publishable Key from Clerk Dashboard > API Keys.',
    };
  }

  const keyPairHash = `${pubKey.slice(-10)}:${secretKey.slice(-6)}`;
  if (cachedHealth && cachedHealth.keyPairHash === keyPairHash && Date.now() - cachedHealth.checkedAt < HEALTH_CACHE_MS) {
    return cachedHealth.result;
  }

  const clerk = getClerkClient();
  if (!clerk) {
    return {
      valid: false,
      issue: 'missing_keys',
      message: 'CLERK_SECRET_KEY is missing.',
    };
  }

  try {
    const domainsRes = await clerk.domains.list();
    const domains = Array.isArray(domainsRes?.data) ? domainsRes.data : [];
    const instanceDomains = domains
      .flatMap((d) => [d.frontendApiUrl, d.name])
      .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
      .map((v) => v.replace(/^https?:\/\//i, '').replace(/\/+$/, '').toLowerCase());

    if (instanceDomains.length > 0 && !instanceDomains.some((d) => d === pubDomain || d.includes(pubDomain) || pubDomain.includes(d))) {
      const result: ClerkHealthStatus = {
        valid: false,
        issue: 'key_mismatch',
        message:
          'VITE_CLERK_PUBLISHABLE_KEY and CLERK_SECRET_KEY belong to different Clerk applications. Copy both keys from the same Clerk app under API Keys.',
      };
      cachedHealth = { keyPairHash, checkedAt: Date.now(), result };
      return result;
    }

    const result: ClerkHealthStatus = { valid: true };
    cachedHealth = { keyPairHash, checkedAt: Date.now(), result };
    return result;
  } catch (err) {
    const status = (err as { status?: number })?.status;
    const clerkErrors = (err as { errors?: Array<{ code?: string; message?: string }> })?.errors;
    const code = clerkErrors?.[0]?.code || '';
    if (status === 401 || status === 403 || code.includes('authentication') || code.includes('invalid')) {
      const result: ClerkHealthStatus = {
        valid: false,
        issue: 'invalid_secret_key',
        message:
          'CLERK_SECRET_KEY was rejected by Clerk. Copy the exact Secret Key (sk_test_... or sk_live_...) from Clerk Dashboard > API Keys into Settings > Secrets.',
      };
      cachedHealth = { keyPairHash, checkedAt: Date.now(), result };
      return result;
    }

    console.warn('[Clerk Health Check Warning]', status ?? 'network', code || (err instanceof Error ? err.message : 'unknown'));
    return {
      valid: true,
      issue: 'network_error',
    };
  }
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

  const initialAdmins = getInitialAdminEmailSet();
  let role: UserRole = initialAdmins.has(normalizedEmail) ? 'owner' : 'customer';
  let specialties: string[] = [];

  const supabase = getSupabaseAdmin();
  if (supabase) {
    let existingById: { clerk_user_id?: string; role?: string; specialties?: unknown } | null = null;
    const { data: existingRow, error: lookupErr } = await supabase
      .from('profiles')
      .select('clerk_user_id, role, specialties')
      .eq('clerk_user_id', clerkUserId)
      .maybeSingle();

    if (lookupErr) {
      const info = extractSupabaseError(lookupErr);
      const isMissingCol =
        info.code === '42703' ||
        info.code === 'PGRST204' ||
        info.message.toLowerCase().includes('specialties');
      if (isMissingCol) {
        const { data: fallbackRow, error: fallbackErr } = await supabase
          .from('profiles')
          .select('clerk_user_id, role')
          .eq('clerk_user_id', clerkUserId)
          .maybeSingle();
        if (fallbackErr) {
          const fInfo = extractSupabaseError(fallbackErr);
          if (fInfo.isMissingTable) {
            throw new Error(
              'Database schema is not initialized yet. Please run supabase/migrations/001_phase3_schema.sql in your Supabase SQL Editor.'
            );
          }
        } else {
          existingById = fallbackRow;
        }
      } else if (info.isMissingTable) {
        throw new Error(
          'Database schema is not initialized yet. Please run supabase/migrations/001_phase3_schema.sql in your Supabase SQL Editor.'
        );
      } else {
        console.warn('[Profile Lookup Warning]', info.code || 'WARN', info.message);
      }
    } else {
      existingById = existingRow;
    }

    if (Array.isArray(existingById?.specialties)) {
      specialties = existingById.specialties
        .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
        .slice(0, 8);
    }

    const isPrimary = isPrimaryOwnerEmail(normalizedEmail);
    const initialAdmins = getInitialAdminEmailSet();

    if (isPrimary) {
      role = 'owner';
    } else if (existingById?.role === 'owner' || existingById?.role === 'staff' || existingById?.role === 'customer') {
      // Respect the exact role stored in the database so the Primary Owner can demote/remove any other admin
      role = existingById.role;
    } else if (initialAdmins.has(normalizedEmail)) {
      role = 'owner';
    }

    // Check if this email has a pre-approved staff invite from the Owner
    let matchedInviteId: string | null = null;
    try {
      const { data: inviteRow, error: invErr } = await supabase
        .from('staff_invites')
        .select('id, role, specialties')
        .eq('email', normalizedEmail)
        .maybeSingle();

      if (!invErr && inviteRow) {
        matchedInviteId = String(inviteRow.id);
        if (!isPrimary) {
          if (inviteRow.role === 'owner' || inviteRow.role === 'staff') {
            role = inviteRow.role;
          }
        }
        if (Array.isArray(inviteRow.specialties) && inviteRow.specialties.length > 0) {
          specialties = inviteRow.specialties
            .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
            .slice(0, 8);
        }
      }
    } catch {
      // Ignore if staff_invites table has not been migrated yet
    }

    const baseUpsertPayload: Record<string, unknown> = {
      clerk_user_id: clerkUserId,
      email: normalizedEmail,
      full_name: fullName,
      avatar_url: avatarUrl,
      role,
      updated_at: new Date().toISOString(),
    };

    const upsertPayload: Record<string, unknown> =
      specialties.length > 0 ? { ...baseUpsertPayload, specialties } : baseUpsertPayload;

    // Handle the case where an account with the same email was re-created in Clerk
    let { error: upsertErr } = await supabase
      .from('profiles')
      .upsert(upsertPayload, { onConflict: 'clerk_user_id' });

    if (upsertErr && extractSupabaseError(upsertErr).message.toLowerCase().includes('specialties')) {
      const retry = await supabase
        .from('profiles')
        .upsert(baseUpsertPayload, { onConflict: 'clerk_user_id' });
      upsertErr = retry.error;
    }

    if (upsertErr) {
      const info = extractSupabaseError(upsertErr);
      if (info.isMissingTable) {
        throw new Error(
          'Database schema is not initialized yet. Please run supabase/migrations/001_phase3_schema.sql in your Supabase SQL Editor.'
        );
      }

      // Unique email collision (23505): reuse/re-link existing row safely without crashing sign-in
      if (info.code === '23505' || info.message.toLowerCase().includes('duplicate key')) {
        const { data: existingByEmail } = await supabase
          .from('profiles')
          .select('clerk_user_id, role')
          .eq('email', normalizedEmail)
          .maybeSingle();

        if (existingByEmail) {
          if (
            !isPrimaryOwnerEmail(normalizedEmail) &&
            (existingByEmail.role === 'owner' ||
              existingByEmail.role === 'staff' ||
              existingByEmail.role === 'customer')
          ) {
            role = existingByEmail.role;
          }
          // Update the legacy profile email to avoid blocking this fresh Clerk ID, then upsert cleanly
          const archiveEmail = `${existingByEmail.clerk_user_id}.archived@ohiscyberspace.local`;
          await supabase
            .from('profiles')
            .update({ email: archiveEmail, updated_at: new Date().toISOString() })
            .eq('clerk_user_id', existingByEmail.clerk_user_id);

          await supabase.from('profiles').upsert(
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
        }
      } else {
        console.warn('[Profile Sync Warning]', info.code || 'WARN', info.message);
      }
    }

    if (matchedInviteId) {
      await supabase.from('staff_invites').delete().eq('id', matchedInviteId);
    }
  }

  return {
    clerkUserId,
    email: normalizedEmail,
    fullName,
    avatarUrl,
    role,
    isPrimaryOwner: isPrimaryOwnerEmail(normalizedEmail),
    specialties,
  };
}

export async function resolveOptionalAuth(req: Request): Promise<AuthenticatedProfile | null> {
  if (!isClerkConfigured()) return null;
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) return null;
  try {
    const payload = await verifyToken(token, {
      secretKey: getClerkSecretKey(),
      clockSkewInMs: 60_000,
    });
    if (!payload.sub) return null;
    return await resolveAndSyncProfile(payload.sub);
  } catch {
    return null;
  }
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
      secretKey: getClerkSecretKey(),
      clockSkewInMs: 60_000,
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
    const status = (err as { status?: number })?.status;
    const reason = (err as { reason?: string })?.reason;
    const msg = err instanceof Error ? err.message : 'Authentication failed.';

    if (reason === 'jwk-kid-mismatch' || msg.includes('jwk-kid-mismatch')) {
      res.clearCookie('__session', { path: '/' });
      res.status(401).json({
        error: 'Your previous session expired after a security update. Please sign in again.',
        code: 'session_rotated',
      });
      return;
    }

    console.warn('[Clerk requireAuth Error]', reason || status || 'unknown', msg);

    if (msg.includes('Database schema is not initialized')) {
      res.status(503).json({ error: msg });
      return;
    }
    if (
      status === 401 ||
      status === 403 ||
      reason === 'jwk-failed-to-load' ||
      reason === 'secret-key-missing' ||
      msg.toLowerCase().includes('secret key') ||
      msg.toLowerCase().includes('invalid_authentication')
    ) {
      const health = await checkClerkHealth();
      if (!health.valid && health.message) {
        res.status(503).json({ error: health.message });
        return;
      }
    }
    res.status(401).json({ error: 'Your session is invalid or expired. Please sign in again.' });
  }
}

export function isProtectedOwnerEmail(email: string): boolean {
  return isPrimaryOwnerEmail(email);
}

export function requireStaffOrOwner(req: AuthedRequest, res: Response, next: NextFunction) {
  const role = req.authProfile?.role;
  if (role !== 'owner' && role !== 'staff') {
    res.status(403).json({
      error:
        'Administrator access required. Only the OHIS Cyber Space owner or authorized staff can perform this action.',
    });
    return;
  }
  next();
}

export function requireOwnerOnly(req: AuthedRequest, res: Response, next: NextFunction) {
  if (req.authProfile?.role !== 'owner') {
    res.status(403).json({
      error: 'Owner access required. Only the OHIS Cyber Space owner can perform this action.',
    });
    return;
  }
  next();
}

export function requirePrimaryOwnerOnly(req: AuthedRequest, res: Response, next: NextFunction) {
  if (!req.authProfile || !isPrimaryOwnerEmail(req.authProfile.email)) {
    res.status(403).json({
      error:
        'Primary Owner access required. Only the Primary Owner (ohisemmy14@gmail.com) can promote, demote, or remove Admins and team roles.',
    });
    return;
  }
  next();
}
