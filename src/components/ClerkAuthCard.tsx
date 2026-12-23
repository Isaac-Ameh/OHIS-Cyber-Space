import React, { useState } from 'react';
import { useClerk, useSignIn, useSignUp } from '@clerk/react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
  User,
} from 'lucide-react';

interface ClerkAuthCardProps {
  mode: 'sign-in' | 'sign-up';
  onModeChange?: (next: 'sign-in' | 'sign-up') => void;
  onSuccess?: () => void;
}

type FlowStep =
  | 'sign-in-password'
  | 'sign-in-code-request'
  | 'sign-in-code-verify'
  | 'sign-in-mfa-verify'
  | 'forgot-password-request'
  | 'forgot-password-verify'
  | 'sign-up-form'
  | 'sign-up-verify';

function extractClerkError(err: unknown, fallback: string): string {
  if (!err) return fallback;
  if (typeof err === 'object') {
    const obj = err as {
      longMessage?: string;
      message?: string;
      errors?: Array<{ longMessage?: string; message?: string }>;
    };
    if (typeof obj.longMessage === 'string' && obj.longMessage.trim()) return obj.longMessage;
    const first = obj.errors?.[0];
    if (first?.longMessage) return first.longMessage;
    if (first?.message) return first.message;
    if (typeof obj.message === 'string' && obj.message.trim()) return obj.message;
  }
  return fallback;
}

export function ClerkAuthCard({ mode, onModeChange, onSuccess }: ClerkAuthCardProps) {
  const clerk = useClerk();
  const { signIn, fetchStatus: signInFetchStatus } = useSignIn();
  const { signUp, fetchStatus: signUpFetchStatus } = useSignUp();

  const [step, setStep] = useState<FlowStep>(
    mode === 'sign-up' ? 'sign-up-form' : 'sign-in-password'
  );
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [code, setCode] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  React.useEffect(() => {
    setError(null);
    setNotice(null);
    setCode('');
    setStep(mode === 'sign-up' ? 'sign-up-form' : 'sign-in-password');
  }, [mode]);

  const switchTab = (next: 'sign-in' | 'sign-up') => {
    setError(null);
    setNotice(null);
    setCode('');
    setStep(next === 'sign-up' ? 'sign-up-form' : 'sign-in-password');
    onModeChange?.(next);
  };

  const finishSignIn = async () => {
    const { error: finErr } = await signIn.finalize();
    if (finErr) {
      setError(extractClerkError(finErr, 'Could not activate your sign-in session. Please try again.'));
      return false;
    }
    onSuccess?.();
    return true;
  };

  const finishSignUp = async () => {
    const { error: finErr } = await signUp.finalize();
    if (finErr) {
      setError(extractClerkError(finErr, 'Could not activate your new account. Please try again.'));
      return false;
    }
    onSuccess?.();
    return true;
  };

  // Start email OTP sign-in (works even for accounts without a password)
  const startEmailCodeSignIn = async (targetEmail: string) => {
    const trimmedEmail = targetEmail.trim();
    if (!trimmedEmail) {
      setError('Please enter your email address first.');
      return;
    }

    setSubmitting(true);
    setError(null);
    setNotice(null);
    try {
      await signIn.reset();
      const { error: sendErr } = await signIn.emailCode.sendCode({
        emailAddress: trimmedEmail,
      });
      if (sendErr) {
        setError(extractClerkError(sendErr, 'Could not send a verification code. Check your email address.'));
        return;
      }
      setStep('sign-in-code-verify');
      setNotice(`We sent a 6-digit verification code to ${trimmedEmail}. Check your inbox or spam folder.`);
    } catch (err) {
      setError(extractClerkError(err, 'Could not send a verification code. Please try again.'));
    } finally {
      setSubmitting(false);
    }
  };

  // 1. Sign In with Email + Password (Clerk Core 3)
  const handlePasswordSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setError('Please enter both your email address and password.');
      return;
    }

    setSubmitting(true);
    setError(null);
    setNotice(null);
    try {
      await signIn.reset();
      const { error: pwdErr } = await signIn.password({
        emailAddress: trimmedEmail,
        password,
      });

      if (pwdErr) {
        const msg = extractClerkError(pwdErr, 'Invalid email or password. Please try again.');
        if (msg.toLowerCase().includes('password') && msg.toLowerCase().includes('not set')) {
          setError('This account does not have a password yet. Use "Email me a 6-digit sign-in code" below.');
        } else {
          setError(msg);
        }
        return;
      }

      if (signIn.status === 'complete') {
        await finishSignIn();
        return;
      }

      if (signIn.status === 'needs_client_trust' || signIn.status === 'needs_second_factor') {
        const { error: mfaSendErr } = await signIn.mfa.sendEmailCode();
        if (mfaSendErr) {
          setError(extractClerkError(mfaSendErr, 'Additional verification is required. Please try signing in with an email code.'));
          return;
        }
        setStep('sign-in-mfa-verify');
        setNotice(`New device verification: we sent a 6-digit security code to ${trimmedEmail}.`);
        return;
      }

      if (signIn.status === 'needs_first_factor') {
        const { error: codeErr } = await signIn.emailCode.sendCode();
        if (!codeErr) {
          setStep('sign-in-code-verify');
          setNotice(`Please enter the 6-digit verification code sent to ${trimmedEmail}.`);
          return;
        }
      }

      setError('Additional verification is required. Try signing in with an email code instead.');
    } catch (err) {
      setError(extractClerkError(err, 'Could not sign in right now. Please try again.'));
    } finally {
      setSubmitting(false);
    }
  };

  // 2. Verify Email Code (first factor) during Sign In
  const handleVerifySignInCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    const trimmedCode = code.trim();
    if (trimmedCode.length < 4) {
      setError('Please enter the 6-digit code from your email.');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const { error: verifyErr } = await signIn.emailCode.verifyCode({ code: trimmedCode });
      if (verifyErr) {
        setError(extractClerkError(verifyErr, 'That code is invalid or expired. Please try again.'));
        return;
      }

      if (signIn.status === 'complete') {
        await finishSignIn();
        return;
      }

      if (signIn.status === 'needs_client_trust' || signIn.status === 'needs_second_factor') {
        const { error: mfaErr } = await signIn.mfa.sendEmailCode();
        if (!mfaErr) {
          setCode('');
          setStep('sign-in-mfa-verify');
          setNotice(`Please enter the second security code sent to ${email.trim()}.`);
          return;
        }
      }

      setError('Verification could not be completed. Please request a fresh code.');
    } catch (err) {
      setError(extractClerkError(err, 'Verification failed. Please check the code and try again.'));
    } finally {
      setSubmitting(false);
    }
  };

  // 2b. Verify Client Trust / MFA Email Code
  const handleVerifyMfaCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    const trimmedCode = code.trim();
    if (trimmedCode.length < 4) {
      setError('Please enter the 6-digit security code from your email.');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const { error: verifyErr } = await signIn.mfa.verifyEmailCode({ code: trimmedCode });
      if (verifyErr) {
        setError(extractClerkError(verifyErr, 'That security code is invalid or expired.'));
        return;
      }

      if (signIn.status === 'complete') {
        await finishSignIn();
        return;
      }

      setError('Security verification is still pending. Please try again.');
    } catch (err) {
      setError(extractClerkError(err, 'Could not verify security code. Please try again.'));
    } finally {
      setSubmitting(false);
    }
  };

  // 3. Forgot Password — request reset code
  const handleForgotPasswordRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setError('Please enter the email address registered on your account.');
      return;
    }

    setSubmitting(true);
    setError(null);
    setNotice(null);
    try {
      await signIn.reset();
      const { error: createErr } = await signIn.create({ identifier: trimmedEmail });
      if (createErr) {
        setError(extractClerkError(createErr, 'Could not find an account with that email address.'));
        return;
      }
      const { error: sendErr } = await signIn.resetPasswordEmailCode.sendCode();
      if (sendErr) {
        setError(extractClerkError(sendErr, 'Could not send a password reset code.'));
        return;
      }
      setStep('forgot-password-verify');
      setNotice(`We sent a 6-digit password reset code to ${trimmedEmail}.`);
    } catch (err) {
      setError(extractClerkError(err, 'Could not start password reset. Please try again.'));
    } finally {
      setSubmitting(false);
    }
  };

  // 4. Forgot Password — verify code + set new password
  const handleForgotPasswordVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    if (!code.trim() || newPassword.length < 8) {
      setError('Enter the code from your email and choose a new password (at least 8 characters).');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const { error: verifyErr } = await signIn.resetPasswordEmailCode.verifyCode({
        code: code.trim(),
      });
      if (verifyErr) {
        setError(extractClerkError(verifyErr, 'That reset code is invalid or expired.'));
        return;
      }

      const { error: pwdErr } = await signIn.resetPasswordEmailCode.submitPassword({
        password: newPassword,
      });
      if (pwdErr) {
        setError(extractClerkError(pwdErr, 'Could not update password. Choose a stronger password and try again.'));
        return;
      }

      if (signIn.status === 'complete') {
        await finishSignIn();
        return;
      }

      setNotice('Password updated! You can now sign in with your new password.');
      setPassword('');
      setNewPassword('');
      setCode('');
      setStep('sign-in-password');
    } catch (err) {
      setError(extractClerkError(err, 'Could not reset password. Please try again.'));
    } finally {
      setSubmitting(false);
    }
  };

  // 5. Create Free Account (Clerk Core 3 Sign Up)
  const handleSignUpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    const trimmedEmail = email.trim();
    if (!firstName.trim() || !trimmedEmail || password.length < 8) {
      setError('Please fill in your name, email address, and a password of at least 8 characters.');
      return;
    }

    setSubmitting(true);
    setError(null);
    setNotice(null);
    try {
      await signUp.reset();
      const { error: createErr } = await signUp.password({
        firstName: firstName.trim(),
        lastName: lastName.trim() || undefined,
        emailAddress: trimmedEmail,
        password,
      });

      if (createErr) {
        setError(extractClerkError(createErr, 'Could not create your account. Please check your details.'));
        return;
      }

      if (signUp.status === 'complete') {
        await finishSignUp();
        return;
      }

      const { error: sendErr } = await signUp.verifications.sendEmailCode();
      if (sendErr) {
        setError(extractClerkError(sendErr, 'Account started, but we could not send the verification email. Please try again.'));
        return;
      }

      setStep('sign-up-verify');
      setNotice(`We sent a 6-digit verification code to ${trimmedEmail}. Enter it below to activate your account.`);
    } catch (err) {
      setError(extractClerkError(err, 'Could not create your account. Please try again.'));
    } finally {
      setSubmitting(false);
    }
  };

  // 6. Verify Email Code during Sign Up
  const handleVerifySignUpCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    const trimmedCode = code.trim();
    if (trimmedCode.length < 4) {
      setError('Please enter the 6-digit code sent to your email.');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const { error: verifyErr } = await signUp.verifications.verifyEmailCode({
        code: trimmedCode,
      });
      if (verifyErr) {
        setError(extractClerkError(verifyErr, 'Invalid or expired verification code. Please try again.'));
        return;
      }

      if (signUp.status === 'complete') {
        await finishSignUp();
        return;
      }

      setError('Account verification is still incomplete. Please double-check the code.');
    } catch (err) {
      setError(extractClerkError(err, 'Could not verify your email code. Please try again.'));
    } finally {
      setSubmitting(false);
    }
  };

  const isSignUpFlow = step === 'sign-up-form' || step === 'sign-up-verify';
  const authReady = clerk.loaded;
  const isBusy = submitting || signInFetchStatus === 'fetching' || signUpFetchStatus === 'fetching';

  return (
    <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200/90 shadow-[0_14px_40px_rgba(11,25,44,0.10)] overflow-hidden">
      {/* Header */}
      <div className="px-6 pt-6 pb-4 border-b border-slate-100 bg-gradient-to-b from-[#F0F9FF]/70 to-white">
        <div className="flex items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-[#0B192C] text-[#38BDF8] font-display font-bold text-sm">
              O
            </span>
            <div>
              <p className="font-display text-base font-bold text-[#0B192C] leading-none">
                OHIS Cyber Space
              </p>
              <p className="text-[11px] font-medium text-[#00668A] mt-0.5">
                Secure Account Access
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 bg-emerald-50 border border-emerald-200/80 px-2.5 py-1 rounded-lg">
            <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
            Protected
          </span>
        </div>

        {/* Mode Tabs */}
        <div className="grid grid-cols-2 gap-1 p-1 rounded-[10px] bg-slate-100">
          <button
            type="button"
            onClick={() => switchTab('sign-in')}
            className={`py-2 px-3 rounded-lg text-xs font-semibold transition-colors ${
              !isSignUpFlow
                ? 'bg-white text-[#0B192C] shadow-xs'
                : 'text-slate-600 hover:text-[#0B192C]'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => switchTab('sign-up')}
            className={`py-2 px-3 rounded-lg text-xs font-semibold transition-colors ${
              isSignUpFlow
                ? 'bg-white text-[#0B192C] shadow-xs'
                : 'text-slate-600 hover:text-[#0B192C]'
            }`}
          >
            Create Account
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="p-6 space-y-4">
        {!authReady && (
          <div className="py-8 flex flex-col items-center justify-center gap-2 text-slate-500">
            <Loader2 className="w-5 h-5 animate-spin text-[#00668A]" aria-hidden="true" />
            <p className="text-xs font-medium">Connecting secure sign-in...</p>
          </div>
        )}

        {authReady && error && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-[10px] bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs text-rose-800"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        {authReady && notice && (
          <div className="flex items-start gap-2.5 rounded-[10px] bg-sky-50 border border-sky-200 px-3.5 py-2.5 text-xs text-[#0B192C]">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#00668A]" aria-hidden="true" />
            <span>{notice}</span>
          </div>
        )}

        {/* STEP: Sign In with Email + Password */}
        {authReady && step === 'sign-in-password' && (
          <form onSubmit={handlePasswordSignIn} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="auth-email" className="block text-xs font-semibold text-[#0B192C]">
                Email Address
              </label>
              <div className="relative">
                <Mail
                  className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="auth-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-[10px] border border-slate-300 bg-white text-sm text-[#0F172A] placeholder:text-slate-400 focus:outline-none focus:border-[#00668A] focus:ring-2 focus:ring-sky-100"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label htmlFor="auth-password" className="block text-xs font-semibold text-[#0B192C]">
                  Password
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setNotice(null);
                    setStep('forgot-password-request');
                  }}
                  className="text-xs font-medium text-[#00668A] hover:underline"
                >
                  Forgot password?
                </button>
              </div>
              <div className="relative">
                <Lock
                  className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full pl-10 pr-10 py-2.5 rounded-[10px] border border-slate-300 bg-white text-sm text-[#0F172A] placeholder:text-slate-400 focus:outline-none focus:border-[#00668A] focus:ring-2 focus:ring-sky-100"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isBusy}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-[10px] bg-[#00668A] text-white text-sm font-semibold hover:bg-[#00516E] disabled:opacity-60 transition-colors"
            >
              {isBusy ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>Signing In...</span>
                </>
              ) : (
                <span>Sign In</span>
              )}
            </button>

            <div className="relative py-1">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-slate-200" />
              </div>
              <div className="relative flex justify-center">
                <span className="bg-white px-2.5 text-[11px] font-medium text-slate-500">
                  or passwordless sign-in
                </span>
              </div>
            </div>

            <button
              type="button"
              disabled={isBusy}
              onClick={() => {
                setError(null);
                setNotice(null);
                if (email.trim()) {
                  void startEmailCodeSignIn(email);
                } else {
                  setStep('sign-in-code-request');
                }
              }}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-[10px] border border-slate-300 bg-white text-xs font-semibold text-[#0B192C] hover:border-[#00668A] hover:bg-sky-50/40 disabled:opacity-60 transition-colors"
            >
              <KeyRound className="w-3.5 h-3.5 text-[#00668A]" aria-hidden="true" />
              <span>Email me a 6-digit sign-in code</span>
            </button>
          </form>
        )}

        {/* STEP: Request Email Code Sign In */}
        {authReady && step === 'sign-in-code-request' && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void startEmailCodeSignIn(email);
            }}
            className="space-y-4"
          >
            <p className="text-xs leading-relaxed text-slate-600">
              Enter your registered email address and we will send a one-time 6-digit code straight
              to your inbox.
            </p>
            <div className="space-y-1.5">
              <label htmlFor="auth-otp-email" className="block text-xs font-semibold text-[#0B192C]">
                Email Address
              </label>
              <div className="relative">
                <Mail
                  className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="auth-otp-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-[10px] border border-slate-300 bg-white text-sm text-[#0F172A] placeholder:text-slate-400 focus:outline-none focus:border-[#00668A] focus:ring-2 focus:ring-sky-100"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={isBusy}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-[10px] bg-[#00668A] text-white text-sm font-semibold hover:bg-[#00516E] disabled:opacity-60 transition-colors"
            >
              {isBusy ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>Sending Code...</span>
                </>
              ) : (
                <span>Send Verification Code</span>
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                setError(null);
                setNotice(null);
                setStep('sign-in-password');
              }}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-[#00668A]"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Back to password sign-in</span>
            </button>
          </form>
        )}

        {/* STEP: Verify Email Code Sign In */}
        {authReady && (step === 'sign-in-code-verify' || step === 'sign-in-mfa-verify') && (
          <form
            onSubmit={step === 'sign-in-mfa-verify' ? handleVerifyMfaCode : handleVerifySignInCode}
            className="space-y-4"
          >
            <div className="space-y-1.5">
              <label htmlFor="auth-signin-code" className="block text-xs font-semibold text-[#0B192C]">
                6-Digit Verification Code
              </label>
              <input
                id="auth-signin-code"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                required
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="123456"
                className="w-full px-3.5 py-2.5 rounded-[10px] border border-slate-300 bg-white text-center font-mono text-lg tracking-[0.25em] text-[#0F172A] placeholder:text-slate-300 focus:outline-none focus:border-[#00668A] focus:ring-2 focus:ring-sky-100"
              />
            </div>

            <button
              type="submit"
              disabled={isBusy}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-[10px] bg-[#00668A] text-white text-sm font-semibold hover:bg-[#00516E] disabled:opacity-60 transition-colors"
            >
              {isBusy ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>Verifying...</span>
                </>
              ) : (
                <span>Verify &amp; Sign In</span>
              )}
            </button>

            <div className="flex items-center justify-between text-xs">
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setCode('');
                  setStep('sign-in-password');
                }}
                className="inline-flex items-center gap-1 font-semibold text-slate-600 hover:text-[#00668A]"
              >
                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Back</span>
              </button>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => {
                  if (step === 'sign-in-mfa-verify') {
                    void signIn.mfa.sendEmailCode().then(({ error: err }) => {
                      if (err) setError(extractClerkError(err, 'Could not resend security code.'));
                      else setNotice(`A fresh security code was sent to ${email.trim()}.`);
                    });
                  } else {
                    void startEmailCodeSignIn(email);
                  }
                }}
                className="font-semibold text-[#00668A] hover:underline disabled:opacity-50"
              >
                Resend code
              </button>
            </div>
          </form>
        )}

        {/* STEP: Forgot Password Request */}
        {authReady && step === 'forgot-password-request' && (
          <form onSubmit={handleForgotPasswordRequest} className="space-y-4">
            <p className="text-xs leading-relaxed text-slate-600">
              Enter your email address and we will send you a 6-digit code to set a new password.
            </p>
            <div className="space-y-1.5">
              <label htmlFor="auth-reset-email" className="block text-xs font-semibold text-[#0B192C]">
                Email Address
              </label>
              <input
                id="auth-reset-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full px-3.5 py-2.5 rounded-[10px] border border-slate-300 bg-white text-sm text-[#0F172A] placeholder:text-slate-400 focus:outline-none focus:border-[#00668A] focus:ring-2 focus:ring-sky-100"
              />
            </div>
            <button
              type="submit"
              disabled={isBusy}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-[10px] bg-[#00668A] text-white text-sm font-semibold hover:bg-[#00516E] disabled:opacity-60 transition-colors"
            >
              {isBusy ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>Sending Reset Code...</span>
                </>
              ) : (
                <span>Send Reset Code</span>
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                setError(null);
                setNotice(null);
                setStep('sign-in-password');
              }}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-[#00668A]"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Back to sign in</span>
            </button>
          </form>
        )}

        {/* STEP: Forgot Password Verify */}
        {authReady && step === 'forgot-password-verify' && (
          <form onSubmit={handleForgotPasswordVerify} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="auth-reset-code" className="block text-xs font-semibold text-[#0B192C]">
                6-Digit Reset Code
              </label>
              <input
                id="auth-reset-code"
                type="text"
                inputMode="numeric"
                required
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="123456"
                className="w-full px-3.5 py-2.5 rounded-[10px] border border-slate-300 bg-white text-center font-mono text-lg tracking-[0.25em] text-[#0F172A] focus:outline-none focus:border-[#00668A] focus:ring-2 focus:ring-sky-100"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="auth-new-password" className="block text-xs font-semibold text-[#0B192C]">
                New Password
              </label>
              <input
                id="auth-new-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="At least 8 characters"
                className="w-full px-3.5 py-2.5 rounded-[10px] border border-slate-300 bg-white text-sm text-[#0F172A] focus:outline-none focus:border-[#00668A] focus:ring-2 focus:ring-sky-100"
              />
            </div>
            <button
              type="submit"
              disabled={isBusy}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-[10px] bg-[#00668A] text-white text-sm font-semibold hover:bg-[#00516E] disabled:opacity-60 transition-colors"
            >
              {isBusy ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>Updating Password...</span>
                </>
              ) : (
                <span>Reset Password &amp; Sign In</span>
              )}
            </button>
          </form>
        )}

        {/* STEP: Create Free Account (Sign Up) */}
        {authReady && step === 'sign-up-form' && (
          <form onSubmit={handleSignUpSubmit} className="space-y-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label htmlFor="auth-first-name" className="block text-xs font-semibold text-[#0B192C]">
                  First Name
                </label>
                <div className="relative">
                  <User
                    className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="auth-first-name"
                    type="text"
                    autoComplete="given-name"
                    required
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    placeholder="First name"
                    className="w-full pl-9 pr-3 py-2.5 rounded-[10px] border border-slate-300 bg-white text-sm text-[#0F172A] placeholder:text-slate-400 focus:outline-none focus:border-[#00668A] focus:ring-2 focus:ring-sky-100"
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <label htmlFor="auth-last-name" className="block text-xs font-semibold text-[#0B192C]">
                  Last Name
                </label>
                <input
                  id="auth-last-name"
                  type="text"
                  autoComplete="family-name"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  placeholder="Last name"
                  className="w-full px-3.5 py-2.5 rounded-[10px] border border-slate-300 bg-white text-sm text-[#0F172A] placeholder:text-slate-400 focus:outline-none focus:border-[#00668A] focus:ring-2 focus:ring-sky-100"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="auth-signup-email" className="block text-xs font-semibold text-[#0B192C]">
                Email Address
              </label>
              <div className="relative">
                <Mail
                  className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="auth-signup-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-[10px] border border-slate-300 bg-white text-sm text-[#0F172A] placeholder:text-slate-400 focus:outline-none focus:border-[#00668A] focus:ring-2 focus:ring-sky-100"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="auth-signup-password" className="block text-xs font-semibold text-[#0B192C]">
                Create Password
              </label>
              <div className="relative">
                <Lock
                  className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="auth-signup-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 8 characters"
                  className="w-full pl-10 pr-10 py-2.5 rounded-[10px] border border-slate-300 bg-white text-sm text-[#0F172A] placeholder:text-slate-400 focus:outline-none focus:border-[#00668A] focus:ring-2 focus:ring-sky-100"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Required mount target for Clerk Bot Protection if enabled */}
            <div id="clerk-captcha" />

            <button
              type="submit"
              disabled={isBusy}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-[10px] bg-[#00668A] text-white text-sm font-semibold hover:bg-[#00516E] disabled:opacity-60 transition-colors"
            >
              {isBusy ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>Creating Account...</span>
                </>
              ) : (
                <span>Create Free Account</span>
              )}
            </button>
          </form>
        )}

        {/* STEP: Verify Email Code during Sign Up */}
        {authReady && step === 'sign-up-verify' && (
          <form onSubmit={handleVerifySignUpCode} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="auth-signup-code" className="block text-xs font-semibold text-[#0B192C]">
                6-Digit Verification Code
              </label>
              <input
                id="auth-signup-code"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                required
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="123456"
                className="w-full px-3.5 py-2.5 rounded-[10px] border border-slate-300 bg-white text-center font-mono text-lg tracking-[0.25em] text-[#0F172A] placeholder:text-slate-300 focus:outline-none focus:border-[#00668A] focus:ring-2 focus:ring-sky-100"
              />
            </div>

            <button
              type="submit"
              disabled={isBusy}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-[10px] bg-[#00668A] text-white text-sm font-semibold hover:bg-[#00516E] disabled:opacity-60 transition-colors"
            >
              {isBusy ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>Verifying Account...</span>
                </>
              ) : (
                <span>Verify Email &amp; Continue</span>
              )}
            </button>

            <div className="flex items-center justify-between text-xs">
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setCode('');
                  setStep('sign-up-form');
                }}
                className="inline-flex items-center gap-1 font-semibold text-slate-600 hover:text-[#00668A]"
              >
                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Edit details</span>
              </button>
              <button
                type="button"
                disabled={isBusy}
                onClick={async () => {
                  setError(null);
                  const { error: resendErr } = await signUp.verifications.sendEmailCode();
                  if (resendErr) {
                    setError(extractClerkError(resendErr, 'Could not resend code. Please wait a moment.'));
                  } else {
                    setNotice(`A fresh verification code was sent to ${email.trim()}.`);
                  }
                }}
                className="font-semibold text-[#00668A] hover:underline disabled:opacity-50"
              >
                Resend code
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
