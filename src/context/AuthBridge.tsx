import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  ClerkProvider,
  useAuth as useClerkAuth,
  useClerk,
  useUser,
} from '@clerk/react';
import { X } from 'lucide-react';
import { ClerkAuthCard } from '../components/ClerkAuthCard';

export interface AppAuthUser {
  id: string;
  fullName: string;
  email: string;
  avatarUrl: string | null;
}

export interface ClerkHealthInfo {
  valid: boolean;
  issue?: string;
  message?: string;
}

export interface AppAuthContextValue {
  configLoaded: boolean;
  clerkConfigured: boolean;
  clerkHealth: ClerkHealthInfo | null;
  supabaseConfigured: boolean;
  paystackConfigured: boolean;
  emailConfigured: boolean;
  authLoaded: boolean;
  isSignedIn: boolean;
  user: AppAuthUser | null;
  getToken: () => Promise<string | null>;
  openSignIn: () => void;
  openSignUp: () => void;
  signOut: () => Promise<void>;
}

const AppAuthContext = createContext<AppAuthContextValue | null>(null);

// Stable top-level appearance object so ClerkProvider never re-runs __unstable__updateProps
// and Clerk's UserButton styles integrate cleanly with Tailwind CSS v4's @layer clerk declaration.
const CLERK_APPEARANCE = {
  cssLayerName: 'clerk',
} as const;

interface RuntimeConfig {
  loaded: boolean;
  clerkConfigured: boolean;
  clerkHealth: ClerkHealthInfo | null;
  supabaseConfigured: boolean;
  paystackConfigured: boolean;
  emailConfigured: boolean;
  clerkPublishableKey: string;
}

function cleanPubKey(raw: string | undefined): string {
  if (!raw) return '';
  let val = raw.trim();
  if (
    (val.startsWith('"') && val.endsWith('"')) ||
    (val.startsWith("'") && val.endsWith("'"))
  ) {
    val = val.slice(1, -1).trim();
  }
  val = val.replace(/\s+/g, '');
  return val.startsWith('pk_') && !val.includes('...') ? val : '';
}

function decodeClerkKeyAllowedRootDomain(pubKey: string): string | null {
  if (!pubKey.startsWith('pk_live_')) return null;
  try {
    const encoded = pubKey.slice('pk_live_'.length);
    const padded = encoded.padEnd(encoded.length + ((4 - (encoded.length % 4)) % 4), '=');
    const decoded = atob(padded).replace(/\$$/, '').trim().toLowerCase();
    if (!decoded || !decoded.includes('.')) return null;
    // Production Frontend API host is typically "clerk.<domain>"
    return decoded.startsWith('clerk.') ? decoded.slice('clerk.'.length) : decoded;
  } catch {
    return null;
  }
}

function isClerkKeyAllowedOnCurrentHost(pubKey: string): boolean {
  if (!pubKey) return false;
  if (!pubKey.startsWith('pk_live_')) return true;
  if (typeof window === 'undefined') return true;
  const allowedRoot = decodeClerkKeyAllowedRootDomain(pubKey);
  if (!allowedRoot) return true;
  const currentHost = window.location.hostname.trim().toLowerCase();
  return currentHost === allowedRoot || currentHost.endsWith(`.${allowedRoot}`);
}

function ClerkAuthModal({
  mode,
  onSwitchMode,
  onClose,
}: {
  mode: 'sign-in' | 'sign-up';
  onSwitchMode: (next: 'sign-in' | 'sign-up') => void;
  onClose: () => void;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={mode === 'sign-in' ? 'Sign in to OHIS Cyber Space' : 'Create OHIS Cyber Space account'}
      className="fixed inset-0 z-[70] flex items-center justify-center bg-[#0B192C]/55 backdrop-blur-xs p-4 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-md flex flex-col items-center">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close sign in dialog"
          className="self-end mb-2 inline-flex items-center justify-center w-9 h-9 rounded-full bg-white text-[#0B192C] shadow-md hover:bg-sky-50 transition-colors"
        >
          <X className="w-4 h-4" />
        </button>

        <ClerkAuthCard mode={mode} onModeChange={onSwitchMode} onSuccess={onClose} />
      </div>
    </div>
  );
}

function ClerkConnectedBridge({
  config,
  children,
}: {
  config: RuntimeConfig;
  children: React.ReactNode;
}) {
  const { isLoaded, isSignedIn, getToken } = useClerkAuth();
  const { user: clerkUser } = useUser();
  const clerk = useClerk();
  const [modalMode, setModalMode] = useState<'sign-in' | 'sign-up' | null>(null);

  useEffect(() => {
    if (isSignedIn && modalMode) {
      setModalMode(null);
    }
  }, [isSignedIn, modalMode]);

  const user = useMemo<AppAuthUser | null>(() => {
    if (!isSignedIn || !clerkUser) return null;
    const email = clerkUser.primaryEmailAddress?.emailAddress ?? '';
    const fullName =
      clerkUser.fullName?.trim() ||
      [clerkUser.firstName, clerkUser.lastName].filter(Boolean).join(' ').trim() ||
      email.split('@')[0] ||
      'OHIS Cyber Space Customer';
    return {
      id: clerkUser.id,
      fullName,
      email,
      avatarUrl: clerkUser.imageUrl || null,
    };
  }, [isSignedIn, clerkUser]);

  const safeGetToken = useCallback(async () => {
    try {
      return await getToken();
    } catch {
      return null;
    }
  }, [getToken]);

  const signOut = useCallback(async () => {
    await clerk.signOut();
  }, [clerk]);

  const value = useMemo<AppAuthContextValue>(
    () => ({
      configLoaded: config.loaded,
      clerkConfigured: true,
      clerkHealth: config.clerkHealth,
      supabaseConfigured: config.supabaseConfigured,
      paystackConfigured: config.paystackConfigured,
      emailConfigured: config.emailConfigured,
      authLoaded: isLoaded,
      isSignedIn: Boolean(isSignedIn),
      user,
      getToken: safeGetToken,
      openSignIn: () => setModalMode('sign-in'),
      openSignUp: () => setModalMode('sign-up'),
      signOut,
    }),
    [
      config.loaded,
      config.clerkHealth,
      config.supabaseConfigured,
      config.paystackConfigured,
      config.emailConfigured,
      isLoaded,
      isSignedIn,
      user,
      safeGetToken,
      signOut,
    ]
  );

  return (
    <AppAuthContext.Provider value={value}>
      {children}
      {modalMode && (
        <ClerkAuthModal
          mode={modalMode}
          onSwitchMode={setModalMode}
          onClose={() => setModalMode(null)}
        />
      )}
    </AppAuthContext.Provider>
  );
}

export function AuthBridgeProvider({ children }: { children: React.ReactNode }) {
  const rawInitialKey = cleanPubKey(
    import.meta.env.VITE_CLERK_PUBLISHABLE_KEY as string | undefined
  );
  const initialValidKey = isClerkKeyAllowedOnCurrentHost(rawInitialKey) ? rawInitialKey : '';

  // If a user accidentally visits the *.vercel.app URL while live production keys target ohiscyberspace.com.ng,
  // redirect seamlessly to the live custom domain so sign-in and Google OAuth always work.
  useEffect(() => {
    if (typeof window === 'undefined' || !rawInitialKey.startsWith('pk_live_')) return;
    const host = window.location.hostname.trim().toLowerCase();
    const allowedRoot = decodeClerkKeyAllowedRootDomain(rawInitialKey);
    if (allowedRoot && host.endsWith('.vercel.app')) {
      const target = `https://${allowedRoot}${window.location.pathname}${window.location.search}${window.location.hash}`;
      window.location.replace(target);
    }
  }, [rawInitialKey]);

  const [config, setConfig] = useState<RuntimeConfig>({
    loaded: Boolean(initialValidKey),
    clerkConfigured: Boolean(initialValidKey),
    clerkHealth: null,
    supabaseConfigured: Boolean(initialValidKey),
    paystackConfigured: false,
    emailConfigured: false,
    clerkPublishableKey: initialValidKey,
  });

  useEffect(() => {
    let active = true;
    fetch('/api/config/status')
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          data: {
            clerkConfigured?: boolean;
            clerkHealth?: ClerkHealthInfo;
            supabaseConfigured?: boolean;
            paystackConfigured?: boolean;
            emailConfigured?: boolean;
            clerkPublishableKey?: string;
          } | null
        ) => {
          if (!active || !data) {
            if (active) setConfig((prev) => ({ ...prev, loaded: true }));
            return;
          }
          const candidateKey = cleanPubKey(data.clerkPublishableKey) || rawInitialKey;
          const allowedOnHost = isClerkKeyAllowedOnCurrentHost(candidateKey);
          const key = allowedOnHost ? candidateKey : '';
          setConfig((prev) => ({
            loaded: true,
            clerkConfigured: Boolean(
              allowedOnHost && key && (data.clerkConfigured || Boolean(initialValidKey))
            ),
            clerkHealth: data.clerkHealth ?? prev.clerkHealth,
            supabaseConfigured: Boolean(data.supabaseConfigured),
            paystackConfigured: Boolean(data.paystackConfigured),
            emailConfigured: Boolean(data.emailConfigured),
            clerkPublishableKey: key,
          }));
        }
      )
      .catch(() => {
        if (active) setConfig((prev) => ({ ...prev, loaded: true }));
      });
    return () => {
      active = false;
    };
  }, [rawInitialKey, initialValidKey]);

  const fallbackValue = useMemo<AppAuthContextValue>(
    () => ({
      configLoaded: config.loaded,
      clerkConfigured: false,
      clerkHealth: config.clerkHealth,
      supabaseConfigured: config.supabaseConfigured,
      paystackConfigured: config.paystackConfigured,
      emailConfigured: config.emailConfigured,
      authLoaded: config.loaded,
      isSignedIn: false,
      user: null,
      getToken: async () => null,
      openSignIn: () => {},
      openSignUp: () => {},
      signOut: async () => {},
    }),
    [
      config.loaded,
      config.clerkHealth,
      config.supabaseConfigured,
      config.paystackConfigured,
      config.emailConfigured,
    ]
  );

  if (
    config.clerkConfigured &&
    config.clerkPublishableKey &&
    isClerkKeyAllowedOnCurrentHost(config.clerkPublishableKey)
  ) {
    return (
      <ClerkProvider
        publishableKey={config.clerkPublishableKey}
        afterSignOutUrl="/"
        appearance={CLERK_APPEARANCE}
      >
        <ClerkConnectedBridge config={config}>{children}</ClerkConnectedBridge>
      </ClerkProvider>
    );
  }

  return <AppAuthContext.Provider value={fallbackValue}>{children}</AppAuthContext.Provider>;
}

export function useAppAuth(): AppAuthContextValue {
  const ctx = useContext(AppAuthContext);
  if (!ctx) {
    throw new Error('useAppAuth must be used inside AuthBridgeProvider');
  }
  return ctx;
}
