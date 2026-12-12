import React, { useState } from 'react';
import {
  ArrowLeft,
  ChevronRight,
  ExternalLink,
  FileSpreadsheet,
  History,
  Link2,
  LogOut,
  MessageCircle,
  Send,
  ShieldCheck,
  UserCog,
  UserRound,
  Wallet,
  X,
} from 'lucide-react';
import {
  OFFICIAL_TELEGRAM_GROUP_URL,
  OFFICIAL_WHATSAPP_CHANNEL_URL,
  OFFICIAL_WHATSAPP_GROUP_URL,
  formatUGX,
} from '../data/crestPlans';
import { BoundWithdrawAccount, WalletTransaction } from './InvestorAccountModal';
import { TransactionHistoryTable } from './TransactionHistoryTable';

interface ProfileDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  investorName: string;
  investorPhone: string;
  investorEmail: string;
  balance: number;
  boundWithdrawAccount: BoundWithdrawAccount | null;
  transactions: WalletTransaction[];
  onUpdateProfile: (
    name: string,
    phone: string,
    email: string
  ) => Promise<{ ok: boolean; message?: string }>;
  onBindWithdrawAccount: (payload: {
    provider: 'MTN MoMo' | 'Airtel Money';
    accountName: string;
    phone: string;
  }) => Promise<{ ok: boolean; message: string }>;
  onOpenWalletAction: (mode: 'deposit' | 'withdraw') => void;
  onOpenRateSheet: () => void;
  onChangePassword: (
    currentPassword: string,
    newPassword: string
  ) => Promise<{ ok: boolean; message: string }>;
  onLogout: () => void;
}

export function ProfileDrawer({
  isOpen,
  onClose,
  investorName,
  investorPhone,
  investorEmail,
  balance,
  boundWithdrawAccount,
  transactions,
  onUpdateProfile,
  onBindWithdrawAccount,
  onOpenWalletAction,
  onOpenRateSheet,
  onChangePassword,
  onLogout,
}: ProfileDrawerProps) {
  const [subView, setSubView] = useState<
    'menu' | 'personal' | 'withdraw_account' | 'history' | 'security'
  >('menu');
  const [editName, setEditName] = useState(investorName);
  const [editPhone, setEditPhone] = useState(investorPhone);
  const [editEmail, setEditEmail] = useState(investorEmail);
  const [bindProvider, setBindProvider] = useState<'MTN MoMo' | 'Airtel Money'>(
    boundWithdrawAccount?.provider ?? 'MTN MoMo'
  );
  const [bindAccountName, setBindAccountName] = useState(
    boundWithdrawAccount?.accountName ?? investorName
  );
  const [bindPhone, setBindPhone] = useState(boundWithdrawAccount?.phone ?? investorPhone);
  const [isBinding, setIsBinding] = useState(false);
  const [bindError, setBindError] = useState('');
  const [currentPass, setCurrentPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [confirmPass, setConfirmPass] = useState('');
  const [isUpdatingPass, setIsUpdatingPass] = useState(false);
  const [passError, setPassError] = useState('');
  const [profileError, setProfileError] = useState('');
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');

  if (!isOpen) return null;

  const handleClose = () => {
    setSubView('menu');
    setSavedMsg('');
    setBindError('');
    setPassError('');
    setProfileError('');
    onClose();
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavedMsg('');
    setProfileError('');
    if (editName.trim().length < 2) {
      setProfileError('Username must be at least 2 characters.');
      return;
    }
    const cleanEmail = editEmail.trim().toLowerCase();
    if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) {
      setProfileError('Enter a valid email address.');
      return;
    }
    setIsSavingProfile(true);
    const res = await onUpdateProfile(editName.trim(), editPhone.trim(), cleanEmail);
    setIsSavingProfile(false);
    if (!res.ok) {
      setProfileError(res.message || 'Could not update personal information.');
      return;
    }
    setSavedMsg(res.message || 'Personal information updated.');
  };

  const handleSaveBoundWithdraw = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavedMsg('');
    setBindError('');
    setIsBinding(true);
    const res = await onBindWithdrawAccount({
      provider: bindProvider,
      accountName: bindAccountName.trim(),
      phone: bindPhone.trim(),
    });
    setIsBinding(false);
    if (res.ok) {
      setSavedMsg(res.message);
    } else {
      setBindError(res.message);
    }
  };

  const handleSavePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavedMsg('');
    setPassError('');
    if (!currentPass) {
      setPassError('Enter your current password.');
      return;
    }
    if (newPass.trim().length < 6) {
      setPassError('New password must be at least 6 characters.');
      return;
    }
    if (newPass !== confirmPass) {
      setPassError('New password and confirmation do not match.');
      return;
    }
    setIsUpdatingPass(true);
    const res = await onChangePassword(currentPass, newPass);
    setIsUpdatingPass(false);
    if (res.ok) {
      setCurrentPass('');
      setNewPass('');
      setConfirmPass('');
      setSavedMsg(res.message);
    } else {
      setPassError(res.message);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/50 p-4 pt-16 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="My Crest Profile"
    >
      <div
        className={`w-full overflow-hidden rounded-3xl border border-sky-100 bg-white shadow-2xl transition-all ${
          subView === 'history' ? 'max-w-3xl' : 'max-w-md'
        }`}
      >
        {/* Header Row */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-6 py-5">
          <div className="flex items-center gap-3.5">
            {subView === 'menu' ? (
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-sky-600 text-white shadow-sm">
                <UserRound className="h-6 w-6" aria-hidden="true" />
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setSubView('menu');
                  setSavedMsg('');
                }}
                aria-label="Back to profile menu"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <ArrowLeft className="h-5 w-5" aria-hidden="true" />
              </button>
            )}
            <div>
              <p className="text-[11px] font-bold tracking-widest text-slate-500 uppercase">
                Account
              </p>
              <h2 className="font-display text-xl font-bold italic text-slate-900">
                {subView === 'menu'
                  ? 'My Crest Profile'
                  : subView === 'personal'
                  ? 'Personal Information'
                  : subView === 'withdraw_account'
                  ? 'Bound Withdraw Account'
                  : subView === 'history'
                  ? 'Payment History'
                  : 'Security & Password'}
              </h2>
              <p className="text-xs text-slate-500">
                {investorName} · {investorPhone}
                {investorEmail ? ` · ${investorEmail}` : ''}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            aria-label="Close profile menu"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {subView === 'menu' && (
          <div className="px-4 py-3">
            <button
              type="button"
              onClick={() => {
                setEditName(investorName);
                setEditPhone(investorPhone);
                setEditEmail(investorEmail);
                setProfileError('');
                setSavedMsg('');
                setSubView('personal');
              }}
              className="flex min-h-[58px] w-full items-center justify-between gap-3 rounded-2xl px-3 py-2.5 text-left transition-colors hover:bg-sky-50/70 cursor-pointer"
            >
              <div className="flex items-center gap-3.5">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-700">
                  <UserCog className="h-5 w-5" aria-hidden="true" />
                </span>
                <span className="text-sm font-semibold text-slate-900">
                  Personal information
                </span>
              </div>
              <ChevronRight className="h-4 w-4 text-sky-600" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => {
                handleClose();
                onOpenWalletAction('deposit');
              }}
              className="flex min-h-[58px] w-full items-center justify-between gap-3 rounded-2xl px-3 py-2.5 text-left transition-colors hover:bg-sky-50/70 cursor-pointer"
            >
              <div className="flex items-center gap-3.5">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-700">
                  <Wallet className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-slate-900">Wallet</p>
                  <p className="font-mono text-xs text-sky-700 tabular-nums">
                    {formatUGX(balance)}
                  </p>
                </div>
              </div>
              <ChevronRight className="h-4 w-4 text-sky-600" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => {
                setBindProvider(boundWithdrawAccount?.provider ?? 'MTN MoMo');
                setBindAccountName(boundWithdrawAccount?.accountName ?? investorName);
                setBindPhone(boundWithdrawAccount?.phone ?? investorPhone);
                setSavedMsg('');
                setBindError('');
                setSubView('withdraw_account');
              }}
              className="flex min-h-[58px] w-full items-center justify-between gap-3 rounded-2xl px-3 py-2.5 text-left transition-colors hover:bg-sky-50/70 cursor-pointer"
            >
              <div className="flex items-center gap-3.5">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                  <Link2 className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-slate-900">Bind Withdraw Account</p>
                  <p className="font-mono text-xs text-slate-600">
                    {boundWithdrawAccount
                      ? `${boundWithdrawAccount.provider} · ${boundWithdrawAccount.phone}`
                      : 'Not bound yet (Required to withdraw)'}
                  </p>
                </div>
              </div>
              <ChevronRight className="h-4 w-4 text-sky-600" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => setSubView('history')}
              className="flex min-h-[58px] w-full items-center justify-between gap-3 rounded-2xl px-3 py-2.5 text-left transition-colors hover:bg-sky-50/70 cursor-pointer"
            >
              <div className="flex items-center gap-3.5">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-700">
                  <History className="h-5 w-5" aria-hidden="true" />
                </span>
                <span className="text-sm font-semibold text-slate-900">
                  Payment history
                </span>
              </div>
              <ChevronRight className="h-4 w-4 text-sky-600" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => {
                setSavedMsg('');
                setPassError('');
                setSubView('security');
              }}
              className="flex min-h-[58px] w-full items-center justify-between gap-3 rounded-2xl px-3 py-2.5 text-left transition-colors hover:bg-sky-50/70 cursor-pointer"
            >
              <div className="flex items-center gap-3.5">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-700">
                  <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                </span>
                <span className="text-sm font-semibold text-slate-900">
                  Security and password
                </span>
              </div>
              <ChevronRight className="h-4 w-4 text-sky-600" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => {
                handleClose();
                onOpenRateSheet();
              }}
              className="flex min-h-[58px] w-full items-center justify-between gap-3 rounded-2xl px-3 py-2.5 text-left transition-colors hover:bg-sky-50/70 cursor-pointer"
            >
              <div className="flex items-center gap-3.5">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-700">
                  <FileSpreadsheet className="h-5 w-5" aria-hidden="true" />
                </span>
                <span className="text-sm font-semibold text-slate-900">
                  Official Mattress Rate Sheet
                </span>
              </div>
              <ChevronRight className="h-4 w-4 text-sky-600" aria-hidden="true" />
            </button>

            <a
              href={OFFICIAL_WHATSAPP_GROUP_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="flex min-h-[58px] w-full items-center justify-between gap-3 rounded-2xl px-3 py-2.5 text-left transition-colors hover:bg-emerald-50/70"
            >
              <div className="flex items-center gap-3.5">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                  <MessageCircle className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-slate-900">Official WhatsApp Group</p>
                  <p className="text-xs font-semibold text-emerald-700">Join member updates &amp; support</p>
                </div>
              </div>
              <ExternalLink className="h-4 w-4 text-emerald-600" aria-hidden="true" />
            </a>

            <a
              href={OFFICIAL_WHATSAPP_CHANNEL_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="flex min-h-[58px] w-full items-center justify-between gap-3 rounded-2xl px-3 py-2.5 text-left transition-colors hover:bg-emerald-50/70"
            >
              <div className="flex items-center gap-3.5">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                  <MessageCircle className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-slate-900">Official WhatsApp Channel</p>
                  <p className="text-xs font-semibold text-emerald-700">Follow official announcements</p>
                </div>
              </div>
              <ExternalLink className="h-4 w-4 text-emerald-600" aria-hidden="true" />
            </a>

            <a
              href={OFFICIAL_TELEGRAM_GROUP_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="flex min-h-[58px] w-full items-center justify-between gap-3 rounded-2xl px-3 py-2.5 text-left transition-colors hover:bg-sky-50/70"
            >
              <div className="flex items-center gap-3.5">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-700">
                  <Send className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-slate-900">Official Telegram Group</p>
                  <p className="text-xs font-semibold text-sky-700">Join Telegram updates &amp; chat</p>
                </div>
              </div>
              <ExternalLink className="h-4 w-4 text-sky-600" aria-hidden="true" />
            </a>

            <div className="my-2 border-t border-slate-100" />

            <button
              type="button"
              onClick={() => {
                handleClose();
                onLogout();
              }}
              className="flex min-h-[56px] w-full items-center justify-between gap-3 rounded-2xl px-3 py-2.5 text-left transition-colors hover:bg-rose-50 cursor-pointer"
            >
              <div className="flex items-center gap-3.5">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
                  <LogOut className="h-5 w-5" aria-hidden="true" />
                </span>
                <span className="text-sm font-semibold text-rose-600">Logout</span>
              </div>
              <ChevronRight className="h-4 w-4 text-rose-500" aria-hidden="true" />
            </button>
          </div>
        )}

        {subView === 'personal' && (
          <form onSubmit={handleSaveProfile} className="space-y-4 p-6">
            <div>
              <label htmlFor="profile-name" className="block text-xs font-medium text-slate-600">
                Username
              </label>
              <input
                id="profile-name"
                type="text"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-200 px-3.5 text-sm text-slate-900 focus:border-sky-600 focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="profile-phone" className="block text-xs font-medium text-slate-600">
                Mobile Money Number
              </label>
              <input
                id="profile-phone"
                type="tel"
                value={editPhone}
                onChange={(e) => setEditPhone(e.target.value)}
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-200 px-3.5 font-mono text-sm text-slate-900 focus:border-sky-600 focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="profile-email" className="block text-xs font-medium text-slate-600">
                Recovery Email Address
              </label>
              <input
                id="profile-email"
                type="email"
                value={editEmail}
                onChange={(e) => setEditEmail(e.target.value)}
                placeholder="name@gmail.com"
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-200 px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-600 focus:outline-none"
              />
            </div>
            {profileError && (
              <p className="rounded-xl bg-rose-50 px-3.5 py-2 text-xs font-medium text-rose-700">
                {profileError}
              </p>
            )}
            {savedMsg && (
              <p className="rounded-xl bg-emerald-50 px-3.5 py-2 text-xs font-medium text-emerald-700">
                {savedMsg}
              </p>
            )}
            <button
              type="submit"
              disabled={isSavingProfile}
              className="min-h-[44px] w-full rounded-xl bg-sky-600 text-sm font-semibold text-white hover:bg-sky-700 disabled:opacity-60 cursor-pointer"
            >
              {isSavingProfile ? 'Saving Changes...' : 'Save Changes'}
            </button>
          </form>
        )}

        {subView === 'withdraw_account' && (
          <form onSubmit={handleSaveBoundWithdraw} className="space-y-4 p-6">
            {boundWithdrawAccount && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs">
                <p className="font-extrabold text-emerald-950">
                  Currently Bound: {boundWithdrawAccount.provider}
                </p>
                <p className="mt-0.5 font-mono font-bold text-emerald-800">
                  {boundWithdrawAccount.accountName} · {boundWithdrawAccount.phone}
                </p>
              </div>
            )}
            <div className="grid grid-cols-2 gap-2.5">
              {(['MTN MoMo', 'Airtel Money'] as const).map((net) => (
                <button
                  key={net}
                  type="button"
                  onClick={() => setBindProvider(net)}
                  className={`min-h-[44px] rounded-xl border text-xs font-extrabold transition-colors cursor-pointer ${
                    bindProvider === net
                      ? 'border-sky-600 bg-sky-50 text-sky-900'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                  }`}
                >
                  {net}
                </button>
              ))}
            </div>
            <div>
              <label htmlFor="drawer-bind-name" className="block text-xs font-bold text-slate-700">
                Registered MoMo Account Name
              </label>
              <input
                id="drawer-bind-name"
                type="text"
                value={bindAccountName}
                onChange={(e) => setBindAccountName(e.target.value)}
                required
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-200 px-3.5 text-sm font-bold text-slate-900 focus:border-sky-600 focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="drawer-bind-phone" className="block text-xs font-bold text-slate-700">
                {bindProvider} Payout Phone Number
              </label>
              <input
                id="drawer-bind-phone"
                type="tel"
                value={bindPhone}
                onChange={(e) => setBindPhone(e.target.value)}
                required
                placeholder="07XXXXXXXX or +2567XXXXXXXX"
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-200 px-3.5 font-mono text-sm font-bold text-slate-900 focus:border-sky-600 focus:outline-none"
              />
            </div>
            {bindError && (
              <p className="rounded-xl bg-rose-50 px-3.5 py-2 text-xs font-bold text-rose-700">
                {bindError}
              </p>
            )}
            {savedMsg && (
              <p className="rounded-xl bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-700">
                {savedMsg}
              </p>
            )}
            <button
              type="submit"
              disabled={isBinding}
              className="min-h-[44px] w-full rounded-xl bg-sky-600 text-sm font-extrabold text-white hover:bg-sky-700 disabled:opacity-60 cursor-pointer"
            >
              {isBinding
                ? 'Binding Account...'
                : boundWithdrawAccount
                ? 'Update Bound Withdraw Account'
                : 'Bind Withdraw Account'}
            </button>
          </form>
        )}

        {subView === 'history' && (
          <div className="max-h-[70vh] overflow-y-auto p-5">
            <TransactionHistoryTable transactions={transactions} compact />
          </div>
        )}

        {subView === 'security' && (
          <form onSubmit={handleSavePassword} className="space-y-4 p-6">
            <div>
              <label htmlFor="sec-cur" className="block text-xs font-medium text-slate-600">
                Current Password
              </label>
              <input
                id="sec-cur"
                type="password"
                value={currentPass}
                onChange={(e) => setCurrentPass(e.target.value)}
                required
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-200 px-3.5 text-sm text-slate-900 focus:border-sky-600 focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="sec-new" className="block text-xs font-medium text-slate-600">
                New Password (min 6 characters)
              </label>
              <input
                id="sec-new"
                type="password"
                value={newPass}
                onChange={(e) => setNewPass(e.target.value)}
                required
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-200 px-3.5 text-sm text-slate-900 focus:border-sky-600 focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="sec-confirm" className="block text-xs font-medium text-slate-600">
                Confirm New Password
              </label>
              <input
                id="sec-confirm"
                type="password"
                value={confirmPass}
                onChange={(e) => setConfirmPass(e.target.value)}
                required
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-200 px-3.5 text-sm text-slate-900 focus:border-sky-600 focus:outline-none"
              />
            </div>
            {passError && (
              <p className="rounded-xl bg-rose-50 px-3.5 py-2 text-xs font-medium text-rose-700">
                {passError}
              </p>
            )}
            {savedMsg && (
              <p className="rounded-xl bg-emerald-50 px-3.5 py-2 text-xs font-medium text-emerald-700">
                {savedMsg}
              </p>
            )}
            <button
              type="submit"
              disabled={isUpdatingPass}
              className="min-h-[44px] w-full rounded-xl bg-sky-600 text-sm font-semibold text-white hover:bg-sky-700 disabled:opacity-60 cursor-pointer"
            >
              {isUpdatingPass ? 'Updating Password...' : 'Update Password'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
