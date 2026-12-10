import React, { useState } from 'react';
import {
  ArrowRight,
  Award,
  CalendarCheck,
  Eye,
  EyeOff,
  Gift,
  KeyRound,
  LogIn,
  MessageSquare,
  RefreshCw,
  ShieldCheck,
  User,
  UserPlus,
} from 'lucide-react';
import { FUNDING_CONSTANTS, formatUGX } from '../data/crestPlans';

interface AuthScreenProps {
  isAdminLogin?: boolean;
  onEnterAdminLogin?: () => void;
  onExitAdminLogin?: () => void;
  onAuthenticate: (payload: {
    mode: 'demo' | 'login' | 'register';
    name: string;
    phone: string;
    password: string;
    referralCode: string;
  }) => Promise<{ ok: boolean; error?: string }>;
}

export function AuthScreen({
  isAdminLogin = false,
  onEnterAdminLogin,
  onExitAdminLogin,
  onAuthenticate,
}: AuthScreenProps) {
  const initialRef =
    typeof window !== 'undefined' && !isAdminLogin
      ? (new URLSearchParams(window.location.search).get('ref') ?? '').trim().toUpperCase()
      : '';
  const [mode, setMode] = useState<'login' | 'register'>(
    !isAdminLogin && initialRef ? 'register' : 'login'
  );
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [referralCode, setReferralCode] = useState(initialRef);
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [resetNotice, setResetNotice] = useState('');

  const effectiveMode = isAdminLogin ? 'login' : mode;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetNotice('');

    const cleanedPhone = phone.replace(/\s+/g, '');
    if (!/^(\+?256|0)?7\d{8}$|^\+?\d{9,13}$/.test(cleanedPhone)) {
      setError('Enter a valid Ugandan phone number (07XXXXXXXX or +2567XXXXXXXX).');
      return;
    }

    if (password.trim().length < 4) {
      setError('Password must be at least 4 characters.');
      return;
    }

    if (effectiveMode === 'register' && name.trim().length < 2) {
      setError('Enter your full name to register your Crest Foam account.');
      return;
    }

    setError('');
    setIsSubmitting(true);
    const res = await onAuthenticate({
      mode: effectiveMode,
      name: effectiveMode === 'register' ? name.trim() : 'Crest Investor',
      phone: cleanedPhone,
      password,
      referralCode: effectiveMode === 'register' ? referralCode.trim() : '',
    });
    setIsSubmitting(false);
    if (!res.ok) {
      setError(res.error || 'Authentication failed.');
    }
  };

  return (
    <div className="crest-auth-backdrop flex min-h-screen flex-col items-center justify-center px-4 py-8">
      <div className="w-full max-w-md">
        {/* Brand Header */}
        <div className="text-center">
          <div className="mx-auto inline-flex items-center gap-2.5">
            <svg
              viewBox="0 0 40 40"
              className="h-10 w-10 text-sky-600"
              aria-hidden="true"
            >
              <rect x="3" y="10" width="34" height="6" rx="3" fill="#0284C7" />
              <rect x="3" y="18" width="34" height="6" rx="3" fill="#38BDF8" />
              <rect x="3" y="26" width="34" height="6" rx="3" fill="#0F172A" />
            </svg>
            <span className="font-display text-3xl font-extrabold tracking-tight text-slate-900">
              {isAdminLogin ? 'CREST FOAM ADMIN' : 'CREST FOAM'}
            </span>
          </div>
          <p className="mt-2 text-xs font-bold tracking-[0.14em] text-sky-800 uppercase">
            {isAdminLogin
              ? 'Authorized Administrator Access'
              : "Uganda's Premier Mattress Investment"}
          </p>
          <p className="mt-1.5 font-display text-xl font-semibold italic text-amber-800">
            {isAdminLogin ? 'Operations & Deposit Approval Console' : 'Rest Assured, Earn Daily'}
          </p>
        </div>

        {/* Auth Card */}
        <div className="mt-6 rounded-3xl border border-sky-100 bg-white/95 p-5 shadow-xl shadow-sky-900/5 sm:p-6">
          {isAdminLogin ? (
            <div className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-900 px-4 py-3 text-white">
              <ShieldCheck className="h-5 w-5 shrink-0 text-sky-400" aria-hidden="true" />
              <p className="text-center text-xs font-bold leading-snug tracking-wide">
                ADMIN SIGN IN · ENTER ADMIN PHONE &amp; PASSWORD
              </p>
              <ShieldCheck className="h-5 w-5 shrink-0 text-sky-400" aria-hidden="true" />
            </div>
          ) : (
            <div className="flex items-center justify-between gap-3 rounded-2xl border border-sky-200 bg-sky-50 px-4 py-3 text-sky-900">
              <Gift className="h-5 w-5 shrink-0 text-sky-600" aria-hidden="true" />
              <p className="text-center text-xs font-bold leading-snug tracking-wide">
                FREE REGISTRATION · GET {formatUGX(FUNDING_CONSTANTS.registrationBonus)} WELCOME BONUS
              </p>
              <Award className="h-5 w-5 shrink-0 text-sky-600" aria-hidden="true" />
            </div>
          )}

          {/* Login / Register Toggle */}
          {!isAdminLogin && (
            <div
              role="tablist"
              aria-label="Account authentication mode"
              className="mt-5 grid grid-cols-2 gap-1.5 rounded-2xl bg-sky-50 p-1.5"
            >
              <button
                type="button"
                role="tab"
                aria-selected={effectiveMode === 'login'}
                onClick={() => {
                  setMode('login');
                  setError('');
                }}
                className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
                  effectiveMode === 'login'
                    ? 'bg-sky-600 text-white shadow-sm'
                    : 'text-sky-900 hover:bg-sky-100/70'
                }`}
              >
                <LogIn className="h-4 w-4" aria-hidden="true" />
                Login
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={effectiveMode === 'register'}
                onClick={() => {
                  setMode('register');
                  setError('');
                }}
                className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
                  effectiveMode === 'register'
                    ? 'bg-sky-600 text-white shadow-sm'
                    : 'text-sky-900 hover:bg-sky-100/70'
                }`}
              >
                <UserPlus className="h-4 w-4" aria-hidden="true" />
                Register
              </button>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
            {effectiveMode === 'register' && (
              <div className="relative">
                <User
                  className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-sky-600"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Full Name (e.g., Sarah Namukasa)"
                  aria-label="Full name"
                  className="min-h-[48px] w-full rounded-xl border border-slate-200 bg-white pr-4 pl-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-600 focus:outline-none"
                />
              </div>
            )}

            <div className="relative">
              <MessageSquare
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-sky-600"
                aria-hidden="true"
              />
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="07XXXXXXXX or +2567XXXXXXXX"
                aria-label="Phone number"
                className="min-h-[48px] w-full rounded-xl border border-slate-200 bg-white pr-4 pl-10 font-mono text-sm text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:border-sky-600 focus:outline-none"
              />
            </div>

            <div className="relative">
              <KeyRound
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-sky-600"
                aria-hidden="true"
              />
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password"
                aria-label="Password"
                className="min-h-[48px] w-full rounded-xl border border-slate-200 bg-white pr-11 pl-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-600 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute top-1/2 right-1.5 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-sky-700 hover:bg-sky-50 cursor-pointer"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>

            {effectiveMode === 'register' && (
              <div className="space-y-1.5">
                <div className="relative">
                  <UserPlus
                    className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-sky-600"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={referralCode}
                    onChange={(e) => setReferralCode(e.target.value)}
                    placeholder="Sponsor Referral Code (Optional · From Invite Link)"
                    aria-label="Sponsor referral code"
                    className="min-h-[48px] w-full rounded-xl border border-slate-200 bg-white pr-4 pl-10 font-mono text-sm text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:border-sky-600 focus:outline-none"
                  />
                </div>
                <p className="px-1 text-[11px] text-slate-500">
                  Your own personal referral code will be generated automatically by the system.
                </p>
              </div>
            )}

            {!isAdminLogin && (
              <div className="flex items-center justify-between pt-1 text-xs">
                <label className="inline-flex cursor-pointer items-center gap-2 text-slate-600">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 accent-sky-600"
                  />
                  Remember me
                </label>
                <button
                  type="button"
                  onClick={() =>
                    setResetNotice(
                      'Enter your phone number above and contact Crest Foam support or register a new account.'
                    )
                  }
                  className="font-semibold text-sky-700 hover:text-sky-800 cursor-pointer"
                >
                  Forgot password?
                </button>
              </div>
            )}

            {error && (
              <p className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                {error}
              </p>
            )}

            {resetNotice && (
              <p className="rounded-xl border border-sky-200 bg-sky-50 px-3.5 py-2.5 text-xs font-medium text-sky-800">
                {resetNotice}
              </p>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className={`mt-2 inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl px-5 text-sm font-bold text-white shadow-md transition-colors disabled:opacity-60 cursor-pointer ${
                isAdminLogin
                  ? 'bg-slate-900 shadow-slate-900/20 hover:bg-slate-800'
                  : 'bg-sky-600 shadow-sky-600/20 hover:bg-sky-700'
              }`}
            >
              {isSubmitting
                ? 'Signing in...'
                : isAdminLogin
                ? 'Sign In to Admin Console'
                : effectiveMode === 'login'
                ? 'Login'
                : 'Register & Claim 5,000 UGX'}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </form>

          {isAdminLogin ? (
            <div className="mt-4 flex flex-col items-center gap-2 text-center text-xs text-slate-600">
              {onExitAdminLogin && (
                <button
                  type="button"
                  onClick={onExitAdminLogin}
                  className="font-semibold text-sky-700 hover:underline cursor-pointer"
                >
                  Return to Investor Portal
                </button>
              )}
            </div>
          ) : (
            <div className="mt-4 flex flex-col items-center gap-2 text-center text-xs text-slate-600">
              <p>
                {effectiveMode === 'login' ? "Don't have an account? " : 'Already have an account? '}
                <button
                  type="button"
                  onClick={() => {
                    setMode(effectiveMode === 'login' ? 'register' : 'login');
                    setError('');
                  }}
                  className="font-bold text-sky-700 hover:underline cursor-pointer"
                >
                  {effectiveMode === 'login' ? 'Register Now' : 'Login'}
                </button>
              </p>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() =>
                  onAuthenticate({
                    mode: 'demo',
                    name: 'Crest Investor',
                    phone: '+256772000111',
                    password: '',
                    referralCode: '',
                  })
                }
                className="font-semibold text-slate-500 hover:text-sky-700 cursor-pointer"
              >
                Continue with Preview Investor Account
              </button>
              {onEnterAdminLogin && (
                <button
                  type="button"
                  onClick={() => {
                    setError('');
                    onEnterAdminLogin();
                  }}
                  className="inline-flex items-center gap-1.5 pt-1 font-bold text-slate-700 hover:text-sky-700 cursor-pointer"
                >
                  <ShieldCheck className="h-3.5 w-3.5 text-sky-600" aria-hidden="true" />
                  Admin Console Sign In
                </button>
              )}
            </div>
          )}
        </div>

        {/* Bottom 3-Column Trust Strip */}
        <div className="mt-5 grid grid-cols-3 divide-x divide-sky-200/70 rounded-2xl border border-sky-100 bg-white/80 py-3.5 text-center">
          <div className="px-2">
            <ShieldCheck className="mx-auto h-4 w-4 text-sky-600" aria-hidden="true" />
            <p className="mt-1.5 text-[10px] font-semibold tracking-wider text-slate-600 uppercase">
              Secure Experience
            </p>
          </div>
          <div className="px-2">
            <RefreshCw className="mx-auto h-4 w-4 text-sky-600" aria-hidden="true" />
            <p className="mt-1.5 text-[10px] font-semibold tracking-wider text-slate-600 uppercase">
              Fast Transactions
            </p>
          </div>
          <div className="px-2">
            <CalendarCheck className="mx-auto h-4 w-4 text-sky-600" aria-hidden="true" />
            <p className="mt-1.5 text-[10px] font-semibold tracking-wider text-slate-600 uppercase">
              Daily Earnings
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
