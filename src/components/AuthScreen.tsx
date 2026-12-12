import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  CalendarCheck,
  CheckCircle2,
  Eye,
  EyeOff,
  Gift,
  KeyRound,
  LogIn,
  RefreshCw,
  ShieldCheck,
  User,
  UserPlus,
} from 'lucide-react';
import {
  FUNDING_CONSTANTS,
  formatUGX,
} from '../data/crestPlans';
import { CrestBrandMark } from './CrestBrandMark';
import { UgandaPhonePrefix } from './UgandaPhonePrefix';

interface AuthScreenProps {
  isAdminLogin?: boolean;
  adminExists?: boolean | null;
  onExitAdminLogin?: () => void;
  onAuthenticate: (payload: {
    mode: 'login' | 'register';
    name: string;
    phone: string;
    password: string;
    referralCode: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  onRegisterAdmin?: (payload: {
    name: string;
    phone: string;
    password: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  onResetPassword: (payload: {
    phone: string;
    name: string;
    newPassword: string;
  }) => Promise<{ ok: boolean; message?: string; error?: string }>;
}

export function AuthScreen({
  isAdminLogin = false,
  adminExists = true,
  onExitAdminLogin,
  onAuthenticate,
  onRegisterAdmin,
  onResetPassword,
}: AuthScreenProps) {
  const urlRef =
    typeof window !== 'undefined' && !isAdminLogin
      ? (new URLSearchParams(window.location.search).get('ref') ?? '')
          .trim()
          .toUpperCase()
          .replace(/\s+/g, '')
      : '';
  const [mode, setMode] = useState<'login' | 'register'>(
    !isAdminLogin && urlRef ? 'register' : 'login'
  );
  const [isResetMode, setIsResetMode] = useState(false);
  const [resetName, setResetName] = useState('');
  const [resetNewPassword, setResetNewPassword] = useState('');
  const [resetConfirmPassword, setResetConfirmPassword] = useState('');
  const [showResetPassword, setShowResetPassword] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [referralCode, setReferralCode] = useState(urlRef);
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [resetNotice, setResetNotice] = useState('');

  const isAdminFirstRun = isAdminLogin && adminExists === false;
  const effectiveMode = isAdminFirstRun ? 'register' : isAdminLogin ? 'login' : mode;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetNotice('');

    const cleanedPhone = phone.replace(/[\s().-]+/g, '').trim();
    if (!/^(\+?(?:00)?2560?|0)?7\d{8}$|^\+?\d{9,13}$/.test(cleanedPhone)) {
      setError('Enter a valid Ugandan phone number (07XXXXXXXX or +2567XXXXXXXX).');
      return;
    }

    if (isAdminFirstRun) {
      if (name.trim().length < 2) {
        setError('Enter your Administrator username.');
        return;
      }
      if (password.trim().length < 6) {
        setError('Administrator password must be at least 6 characters.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Password and confirmation do not match.');
        return;
      }
      if (!onRegisterAdmin) {
        setError('Admin registration handler is unavailable.');
        return;
      }
      setError('');
      setIsSubmitting(true);
      const res = await onRegisterAdmin({
        name: name.trim(),
        phone: cleanedPhone,
        password,
      });
      setIsSubmitting(false);
      if (!res.ok) {
        setError(res.error || 'Could not register Admin account.');
      }
      return;
    }

    if (password.trim().length < 4) {
      setError('Password must be at least 4 characters.');
      return;
    }

    if (effectiveMode === 'register' && name.trim().length < 2) {
      setError('Enter a username to register your Crest Foam account.');
      return;
    }

    const cleanReferralCode = referralCode.trim().toUpperCase().replace(/\s+/g, '');
    if (effectiveMode === 'register' && !cleanReferralCode) {
      setError('Enter your Sponsor Referral Code to register.');
      return;
    }

    setError('');
    setIsSubmitting(true);
    const res = await onAuthenticate({
      mode: effectiveMode,
      name: effectiveMode === 'register' ? name.trim() : 'Crest Investor',
      phone: cleanedPhone,
      password,
      referralCode: effectiveMode === 'register' ? cleanReferralCode : '',
    });
    setIsSubmitting(false);
    if (!res.ok) {
      if (res.error && res.error.toLowerCase().includes('referral')) {
        window.sessionStorage.removeItem('crest_pending_ref');
      }
      setError(res.error || 'Authentication failed.');
    }
  };

  const handleSelfResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setResetNotice('');

    const cleanedPhone = phone.replace(/[\s().-]+/g, '').trim();
    const cleanedName = resetName.trim();

    if (!/^(\+?(?:00)?2560?|0)?7\d{8}$|^\+?\d{9,13}$/.test(cleanedPhone)) {
      setError('Enter your registered Ugandan phone number (07XXXXXXXX or +2567XXXXXXXX).');
      return;
    }
    if (cleanedName.length < 2) {
      setError('Enter the username registered on your account.');
      return;
    }
    if (resetNewPassword.trim().length < 6) {
      setError('New password must be at least 6 characters.');
      return;
    }
    if (resetNewPassword !== resetConfirmPassword) {
      setError('New password and confirmation do not match.');
      return;
    }

    setIsSubmitting(true);
    const res = await onResetPassword({
      phone: cleanedPhone,
      name: cleanedName,
      newPassword: resetNewPassword,
    });
    setIsSubmitting(false);

    if (!res.ok) {
      setError(res.error || 'Could not reset password.');
      return;
    }

    setIsResetMode(false);
    setResetName('');
    setResetNewPassword('');
    setResetConfirmPassword('');
    setPassword('');
    setMode('login');
    setResetNotice(res.message || 'Password reset complete. Sign in with your new password.');
  };

  return (
    <div className="crest-auth-backdrop flex min-h-screen flex-col items-center justify-center px-4 py-8">
      <div className="w-full max-w-md">
        {/* Brand Header */}
        <div className="text-center">
          <div className="mx-auto inline-flex items-center gap-2.5">
            <CrestBrandMark size="md" />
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
                {adminExists === null
                  ? 'CHECKING ADMIN CONSOLE STATUS...'
                  : isAdminFirstRun
                  ? 'REGISTER ADMIN ACCOUNT · ONE-TIME SETUP'
                  : 'ADMIN SIGN IN · ENTER ADMIN PHONE & PASSWORD'}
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

          {/* Login / Register Toggle or Password Reset Mode */}
          {!isAdminLogin && isResetMode ? (
            <div className="mt-5">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsResetMode(false);
                    setError('');
                    setResetNotice('');
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-sky-700 hover:text-sky-800 cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  Back to Login
                </button>
                <span className="rounded-lg bg-sky-50 px-2.5 py-1 text-[11px] font-bold text-sky-800">
                  Instant Reset
                </span>
              </div>

              <h2 className="mt-3 font-display text-lg font-bold text-slate-900">
                Reset Account Password
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                Enter your registered Ugandan phone number and username to set a new password on your own right away.
              </p>

              <form onSubmit={handleSelfResetSubmit} className="mt-4 space-y-3.5">
                <div className="flex min-h-[48px] w-full overflow-hidden rounded-xl border border-slate-200 bg-white focus-within:border-sky-600">
                  <UgandaPhonePrefix />
                  <input
                    type="tel"
                    name="phone"
                    autoComplete="tel-national"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="7XXXXXXXX or 07XXXXXXXX"
                    aria-label="Registered phone number"
                    className="min-h-[48px] w-full min-w-0 bg-transparent px-3 font-mono text-sm text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:outline-none"
                  />
                </div>

                <div className="relative">
                  <User
                    className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-sky-600"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    name="username"
                    autoComplete="username"
                    value={resetName}
                    onChange={(e) => setResetName(e.target.value)}
                    placeholder="Registered Username (e.g., SarahN)"
                    aria-label="Registered username"
                    className="min-h-[48px] w-full rounded-xl border border-slate-200 bg-white pr-4 pl-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-600 focus:outline-none"
                  />
                </div>

                <div className="relative">
                  <KeyRound
                    className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-sky-600"
                    aria-hidden="true"
                  />
                  <input
                    type={showResetPassword ? 'text' : 'password'}
                    name="new-password"
                    autoComplete="new-password"
                    value={resetNewPassword}
                    onChange={(e) => setResetNewPassword(e.target.value)}
                    placeholder="New Password (min 6 characters)"
                    aria-label="New password"
                    className="min-h-[48px] w-full rounded-xl border border-slate-200 bg-white pr-11 pl-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-600 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowResetPassword((prev) => !prev)}
                    aria-label={showResetPassword ? 'Hide password' : 'Show password'}
                    className="absolute top-1/2 right-1.5 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-sky-700 hover:bg-sky-50 cursor-pointer"
                  >
                    {showResetPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>

                <div className="relative">
                  <KeyRound
                    className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-sky-600"
                    aria-hidden="true"
                  />
                  <input
                    type={showResetPassword ? 'text' : 'password'}
                    name="confirm-new-password"
                    autoComplete="new-password"
                    value={resetConfirmPassword}
                    onChange={(e) => setResetConfirmPassword(e.target.value)}
                    placeholder="Confirm New Password"
                    aria-label="Confirm new password"
                    className="min-h-[48px] w-full rounded-xl border border-slate-200 bg-white pr-4 pl-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-600 focus:outline-none"
                  />
                </div>

                {error && (
                  <p className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-sky-600 px-5 text-sm font-bold text-white shadow-md shadow-sky-600/20 hover:bg-sky-700 disabled:opacity-60 cursor-pointer"
                >
                  {isSubmitting ? 'Updating Password...' : 'Reset Password'}
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </form>
            </div>
          ) : (
            <>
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
                      name="username"
                      autoComplete="username"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder={
                        isAdminFirstRun
                          ? 'Administrator Username'
                          : 'Username (e.g., SarahN)'
                      }
                      aria-label="Username"
                      className="min-h-[48px] w-full rounded-xl border border-slate-200 bg-white pr-4 pl-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-600 focus:outline-none"
                    />
                  </div>
                )}

                <div className="flex min-h-[48px] w-full overflow-hidden rounded-xl border border-slate-200 bg-white focus-within:border-sky-600">
                  <UgandaPhonePrefix />
                  <input
                    type="tel"
                    name="phone"
                    autoComplete="tel-national"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="7XXXXXXXX or 07XXXXXXXX"
                    aria-label="Phone number"
                    className="min-h-[48px] w-full min-w-0 bg-transparent px-3 font-mono text-sm text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:outline-none"
                  />
                </div>

                <div className="relative">
                  <KeyRound
                    className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-sky-600"
                    aria-hidden="true"
                  />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    name="password"
                    autoComplete={effectiveMode === 'login' ? 'current-password' : 'new-password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={
                      isAdminFirstRun ? 'Create Admin Password (min 6 characters)' : 'Password'
                    }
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

                {isAdminFirstRun && (
                  <div className="space-y-1.5">
                    <div className="relative">
                      <KeyRound
                        className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-sky-600"
                        aria-hidden="true"
                      />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        name="confirm-password"
                        autoComplete="new-password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Confirm Admin Password"
                        aria-label="Confirm admin password"
                        className="min-h-[48px] w-full rounded-xl border border-slate-200 bg-white pr-4 pl-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-600 focus:outline-none"
                      />
                    </div>
                    <p className="px-1 text-[11px] text-slate-500">
                      This one-time setup registers the main Admin account and generates your system referral code automatically. Admin registration locks permanently after completion.
                    </p>
                  </div>
                )}

                {!isAdminLogin && effectiveMode === 'register' && (
                  <div className="space-y-1.5">
                    <div className="relative">
                      <UserPlus
                        className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-sky-600"
                        aria-hidden="true"
                      />
                      <input
                        type="text"
                        name="referralCode"
                        autoComplete="off"
                        required
                        value={referralCode}
                        onChange={(e) => setReferralCode(e.target.value.toUpperCase().replace(/\s+/g, ''))}
                        placeholder="Sponsor Referral Code (Required)"
                        aria-label="Sponsor referral code"
                        className="min-h-[48px] w-full rounded-xl border border-slate-200 bg-white pr-4 pl-10 font-mono text-sm text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:border-sky-600 focus:outline-none"
                      />
                    </div>
                    <p className="px-1 text-[11px] text-slate-500">
                      {urlRef
                        ? `Invite code ${urlRef} filled automatically. Your own personal referral code will be generated automatically.`
                        : 'Required — enter the invite code shared by your sponsor or Admin. Your own personal referral code will be generated automatically.'}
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
                      onClick={() => {
                        setError('');
                        setResetNotice('');
                        setIsResetMode(true);
                      }}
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
                  <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800">
                    {resetNotice}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={isSubmitting || (isAdminLogin && adminExists === null)}
                  className={`mt-2 inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl px-5 text-sm font-bold text-white shadow-md transition-colors disabled:opacity-60 cursor-pointer ${
                    isAdminLogin
                      ? 'bg-slate-900 shadow-slate-900/20 hover:bg-slate-800'
                      : 'bg-sky-600 shadow-sky-600/20 hover:bg-sky-700'
                  }`}
                >
                  {isSubmitting
                    ? isAdminFirstRun
                      ? 'Registering Admin...'
                      : 'Signing in...'
                    : isAdminLogin
                    ? isAdminFirstRun
                      ? 'Register Admin Account'
                      : 'Sign In to Admin Console'
                    : effectiveMode === 'login'
                    ? 'Login'
                    : `Register & Claim ${formatUGX(FUNDING_CONSTANTS.registrationBonus)}`}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </form>

              {isAdminLogin ? (
                <div className="mt-4 flex flex-col items-center gap-2 text-center text-xs text-slate-600">
                  {onExitAdminLogin && (
                    <button
                      type="button"
                      onClick={() => {
                        setError('');
                        setResetNotice('');
                        setPassword('');
                        setConfirmPassword('');
                        onExitAdminLogin();
                      }}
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
                </div>
              )}
            </>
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
