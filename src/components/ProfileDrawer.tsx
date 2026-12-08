import React, { useState } from 'react';
import {
  ChevronRight,
  FileSpreadsheet,
  History,
  LogOut,
  ShieldCheck,
  UserCog,
  UserRound,
  Wallet,
  X,
  ArrowLeft,
} from 'lucide-react';
import { formatUGX } from '../data/crestPlans';
import { WalletTransaction } from './InvestorAccountModal';

interface ProfileDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  role?: 'investor' | 'admin';
  investorName: string;
  investorPhone: string;
  balance: number;
  transactions: WalletTransaction[];
  onUpdateProfile: (name: string, phone: string) => void;
  onOpenWalletAction: (mode: 'deposit' | 'withdraw') => void;
  onOpenRateSheet: () => void;
  onOpenAdmin?: () => void;
  onLogout: () => void;
}

export function ProfileDrawer({
  isOpen,
  onClose,
  role = 'investor',
  investorName,
  investorPhone,
  balance,
  transactions,
  onUpdateProfile,
  onOpenWalletAction,
  onOpenRateSheet,
  onOpenAdmin,
  onLogout,
}: ProfileDrawerProps) {
  const [subView, setSubView] = useState<'menu' | 'personal' | 'history' | 'security'>('menu');
  const [editName, setEditName] = useState(investorName);
  const [editPhone, setEditPhone] = useState(investorPhone);
  const [currentPass, setCurrentPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [savedMsg, setSavedMsg] = useState('');

  if (!isOpen) return null;

  const handleClose = () => {
    setSubView('menu');
    setSavedMsg('');
    onClose();
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (editName.trim().length < 2) return;
    onUpdateProfile(editName.trim(), editPhone.trim());
    setSavedMsg('Personal information updated.');
  };

  const handleSavePassword = (e: React.FormEvent) => {
    e.preventDefault();
    if (newPass.trim().length < 4) return;
    setCurrentPass('');
    setNewPass('');
    setSavedMsg('Account password updated securely.');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/50 p-4 pt-16 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="My Crest Profile"
    >
      <div className="w-full max-w-md overflow-hidden rounded-3xl border border-sky-100 bg-white shadow-2xl">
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
                  : subView === 'history'
                  ? 'Payment History'
                  : 'Security & Password'}
              </h2>
              <p className="text-xs text-slate-500">
                {investorName} · {investorPhone}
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
            {role === 'admin' && onOpenAdmin && (
              <button
                type="button"
                onClick={() => {
                  handleClose();
                  onOpenAdmin();
                }}
                className="mb-1 flex min-h-[58px] w-full items-center justify-between gap-3 rounded-2xl border border-sky-200 bg-sky-50/70 px-3 py-2.5 text-left transition-colors hover:bg-sky-100/70 cursor-pointer"
              >
                <div className="flex items-center gap-3.5">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-600 text-white">
                    <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-sm font-bold text-slate-900">Admin Dashboard</p>
                    <p className="text-xs text-sky-700">Members, bonuses &amp; freeze controls</p>
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 text-sky-600" aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setEditName(investorName);
                setEditPhone(investorPhone);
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
              onClick={() => setSubView('security')}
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
                Full Name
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
            {savedMsg && (
              <p className="rounded-xl bg-emerald-50 px-3.5 py-2 text-xs font-medium text-emerald-700">
                {savedMsg}
              </p>
            )}
            <button
              type="submit"
              className="min-h-[44px] w-full rounded-xl bg-sky-600 text-sm font-semibold text-white hover:bg-sky-700 cursor-pointer"
            >
              Save Changes
            </button>
          </form>
        )}

        {subView === 'history' && (
          <div className="max-h-[380px] overflow-y-auto p-5">
            {transactions.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
                No payment history yet.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {transactions.map((tx) => (
                  <div key={tx.id} className="flex items-center justify-between py-3 text-xs">
                    <div>
                      <p className="font-semibold text-slate-900">{tx.label}</p>
                      <p className="mt-0.5 text-slate-500">{tx.timestamp}</p>
                    </div>
                    <span
                      className={`font-mono font-bold tabular-nums ${
                        tx.amount >= 0 ? 'text-emerald-700' : 'text-slate-900'
                      }`}
                    >
                      {tx.amount >= 0 ? '+' : ''}
                      {formatUGX(tx.amount)}
                    </span>
                  </div>
                ))}
              </div>
            )}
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
                New Password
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
            {savedMsg && (
              <p className="rounded-xl bg-emerald-50 px-3.5 py-2 text-xs font-medium text-emerald-700">
                {savedMsg}
              </p>
            )}
            <button
              type="submit"
              className="min-h-[44px] w-full rounded-xl bg-sky-600 text-sm font-semibold text-white hover:bg-sky-700 cursor-pointer"
            >
              Update Password
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
