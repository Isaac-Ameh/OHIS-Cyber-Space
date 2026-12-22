import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  ClerkProvider,
  SignIn,
  SignUp,
  useAuth as useClerkAuth,
  useClerk,
  useUser,
} from '@clerk/clerk-react';
import { X } from 'lucide-react';

export interface AppAuthUser {
  id: string;
  fullName: string;
  email: string;
  avatarUrl: string | null;
}

export interface AppAuthContextValue {
  configLoaded: boolean;
  clerkConfigured: boolean;
  supabaseConfigured: boolean;
  authLoaded: boolean;
  isSignedIn: boolean;
  user: AppAuthUser | null;
  getToken: () => Promise<string | null>;
  openSignIn: () => void;
  openSignUp: () => void;
  signOut: () => Promise<void>;
}

const AppAuthContext = createContext<AppAuthContextValue | null>(null);

interface RuntimeConfig {
  loaded: boolean;
  clerkConfigured: boolean;
  supabaseConfigured: boolean;
  clerkPublishableKey: string;
}

function ClerkAuthModal({
  mode,
  onClose,
}: {
  mode: 'sign-in' | 'sign-up';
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
        {mode === 'sign-in' ? (
          <SignIn routing="virtual" />
        ) : (
          <SignUp routing="virtual" />
        )}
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
      supabaseConfigured: config.supabaseConfigured,
      authLoaded: isLoaded,
      isSignedIn: Boolean(isSignedIn),
      user,
      getToken: safeGetToken,
      openSignIn: () => setModalMode('sign-in'),
      openSignUp: () => setModalMode('sign-up'),
      signOut,
    }),
    [config.loaded, config.supabaseConfigured, isLoaded, isSignedIn, user, safeGetToken, signOut]
  );

  return (
    <AppAuthContext.Provider value={value}>
      {children}
      {modalMode && <ClerkAuthModal mode={modalMode} onClose={() => setModalMode(null)} />}
    </AppAuthContext.Provider>
  );
}

export function AuthBridgeProvider({ children }: { children: React.ReactNode }) {
  const envPubKey = (import.meta.env.VITE_CLERK_PUBLISHABLE_KEY as string | undefined)?.trim() ?? '';
  const initialValidKey =
    envPubKey.startsWith('pk_') && !envPubKey.includes('...') ? envPubKey : '';

  const [config, setConfig] = useState<RuntimeConfig>({
    loaded: false,
    clerkConfigured: Boolean(initialValidKey),
    supabaseConfigured: false,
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
            supabaseConfigured?: boolean;
            clerkPublishableKey?: string;
          } | null
        ) => {
          if (!active || !data) {
            if (active) setConfig((prev) => ({ ...prev, loaded: true }));
            return;
          }
          const key = data.clerkPublishableKey?.trim() || initialValidKey;
          setConfig({
            loaded: true,
            clerkConfigured: Boolean(data.clerkConfigured && key),
            supabaseConfigured: Boolean(data.supabaseConfigured),
            clerkPublishableKey: key,
          });
        }
      )
      .catch(() => {
        if (active) setConfig((prev) => ({ ...prev, loaded: true }));
      });
    return () => {
      active = false;
    };
  }, [initialValidKey]);

  const fallbackValue = useMemo<AppAuthContextValue>(
    () => ({
      configLoaded: config.loaded,
      clerkConfigured: false,
      supabaseConfigured: config.supabaseConfigured,
      authLoaded: config.loaded,
      isSignedIn: false,
      user: null,
      getToken: async () => null,
      openSignIn: () => {},
      openSignUp: () => {},
      signOut: async () => {},
    }),
    [config.loaded, config.supabaseConfigured]
  );

  if (config.clerkConfigured && config.clerkPublishableKey) {
    return (
      <ClerkProvider publishableKey={config.clerkPublishableKey}>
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
