import React, { useState } from 'react';
import { ArrowLeft, KeyRound, Lock, ShieldAlert } from 'lucide-react';
import { useAppAuth } from '../context/AuthBridge';
import { useApp } from '../context/AppContext';
import { ClerkAuthCard } from './ClerkAuthCard';
import { PublicLayout } from './PublicLayout';

interface AuthGateProps {
  requireAdmin?: boolean;
  title?: string;
  subtitle?: string;
  children: React.ReactNode;
}

export function AuthGate({
  requireAdmin = false,
  title = 'Sign in to your OHIS Cyber Space account',
  subtitle = 'Your orders, quotations, private documents, and Paystack receipts are protected inside your personal account.',
  children,
}: AuthGateProps) {
  const { configLoaded, clerkConfigured, clerkHealth, supabaseConfigured, authLoaded, isSignedIn, user } =
    useAppAuth();
  const { currentUserProfile, backendLoading, backendError, isAdminUser, navigate } = useApp();
  const [mode, setMode] = useState<'sign-in' | 'sign-up'>('sign-in');

  if (!configLoaded || (clerkConfigured && !authLoaded)) {
    return (
      <PublicLayout>
        <section className="max-w-3xl mx-auto px-5 sm:px-8 py-20 text-center">
          <p className="text-sm font-medium text-slate-600">Loading your OHIS Cyber Space workspace...</p>
        </section>
      </PublicLayout>
    );
  }

  // If Clerk is configured and user is not signed in, require real Clerk sign-in
  if (clerkConfigured && !isSignedIn) {
    return (
      <PublicLayout>
        <section className="bg-gradient-to-b from-[#CBE7FD] via-[#DFF2FE] to-[#DFF2FE] py-14 sm:py-20">
          <div className="max-w-5xl mx-auto px-5 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-5 space-y-4 lg:pt-6">
              <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.18em] text-[#0369A1]">
                <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Private Account Access</span>
              </p>
              <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#0B1F3A] leading-tight">
                {title}
              </h1>
              <p className="text-sm sm:text-base leading-relaxed text-[#33506E]">{subtitle}</p>

              {clerkHealth && !clerkHealth.valid && clerkHealth.message && (
                <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-xs text-amber-900">
                  <strong>Authentication Key Notice:</strong> {clerkHealth.message}
                </div>
              )}

              <div className="pt-2 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setMode('sign-in')}
                  className={`px-4 py-2 rounded-[10px] text-xs font-semibold border transition-colors ${
                    mode === 'sign-in'
                      ? 'bg-[#0B1F3A] text-white border-[#0B1F3A]'
                      : 'bg-[#F2F9FF] text-[#0B1F3A] border-sky-300/80 hover:border-[#0369A1]'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => setMode('sign-up')}
                  className={`px-4 py-2 rounded-[10px] text-xs font-semibold border transition-colors ${
                    mode === 'sign-up'
                      ? 'bg-[#0B1F3A] text-white border-[#0B1F3A]'
                      : 'bg-[#F2F9FF] text-[#0B1F3A] border-sky-300/80 hover:border-[#0369A1]'
                  }`}
                >
                  Create Free Account
                </button>
              </div>

              <button
                type="button"
                onClick={() => navigate('home')}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#00668A] hover:underline pt-3"
              >
                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Back to Public Website</span>
              </button>
            </div>

            <div className="lg:col-span-7 flex flex-col items-center lg:items-end">
              <ClerkAuthCard mode={mode} onModeChange={setMode} />
            </div>
          </div>
        </section>
      </PublicLayout>
    );
  }

  // Wait briefly for server-verified role & workspace sync on sign-in so owners auto-route directly to Admin Portal
  if (clerkConfigured && isSignedIn && backendLoading && !currentUserProfile) {
    return (
      <PublicLayout>
        <section className="max-w-3xl mx-auto px-5 sm:px-8 py-20 text-center space-y-2">
          <p className="text-sm font-semibold text-[#0B192C]">
            {requireAdmin
              ? 'Loading OHIS Cyber Space Administration Portal...'
              : 'Loading your OHIS Cyber Space portal...'}
          </p>
          <p className="text-xs text-slate-500">
            Verifying your account and syncing your private workspace.
          </p>
        </section>
      </PublicLayout>
    );
  }

  // Block non-owner/non-staff accounts from Administration Dashboard
  if (clerkConfigured && isSignedIn && requireAdmin && !isAdminUser) {
    return (
      <PublicLayout>
        <section className="max-w-2xl mx-auto px-5 sm:px-8 py-20">
          <div className="rounded-2xl bg-[#F2F9FF] border border-sky-300/80 p-8 shadow-xs space-y-4">
            <div className="inline-flex items-center justify-center w-11 h-11 rounded-xl bg-amber-50 text-amber-700 border border-amber-200">
              <ShieldAlert className="w-5 h-5" aria-hidden="true" />
            </div>
            <h1 className="font-display text-2xl font-bold text-[#0B1F3A]">
              Owner or Staff Access Required
            </h1>
            <p className="text-sm leading-relaxed text-[#33506E]">
              You are currently signed in as{' '}
              <strong className="text-[#0B1F3A]">{user?.email || 'a customer account'}</strong>.
              Only the OHIS Cyber Space owner or authorized staff can access the Administration
              Dashboard.
            </p>
            <div className="pt-2 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => navigate('customer-dashboard')}
                className="px-5 py-2.5 rounded-[10px] bg-[#0B1F3A] text-white text-sm font-semibold hover:bg-[#132E54] transition-colors"
              >
                Go to Customer Portal
              </button>
              <button
                type="button"
                onClick={() => navigate('home')}
                className="px-5 py-2.5 rounded-[10px] bg-[#E5F4FE] border border-sky-300/80 text-sm font-semibold text-[#0B1F3A] hover:border-[#0369A1]"
              >
                Return Home
              </button>
            </div>
          </div>
        </section>
      </PublicLayout>
    );
  }

  // Calm setup banner ONLY if secrets or SQL migration are not yet completed
  const missingSecrets: string[] = [];
  if (!clerkConfigured) missingSecrets.push('VITE_CLERK_PUBLISHABLE_KEY & CLERK_SECRET_KEY');
  if (!supabaseConfigured) missingSecrets.push('SUPABASE_URL & SUPABASE_SERVICE_ROLE_KEY');

  return (
    <>
      {(missingSecrets.length > 0 || backendError) && (
        <div className="bg-[#F0F9FF] border-b border-sky-200 px-4 py-2.5 text-xs text-[#0B192C]">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <KeyRound className="w-3.5 h-3.5 text-[#00668A] shrink-0" aria-hidden="true" />
              {missingSecrets.length > 0 ? (
                <span>
                  <strong>Preview Mode:</strong> Add {missingSecrets.join(' and ')} in{' '}
                  <strong>Settings &gt; Secrets</strong> to activate live accounts and cloud
                  storage.
                </span>
              ) : (
                <span>
                  <strong>Database Setup Notice:</strong> {backendError}
                </span>
              )}
            </div>
          </div>
        </div>
      )}
      {children}
    </>
  );
}
