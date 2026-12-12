import React, { useMemo, useState } from 'react';
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Gift,
  ImageIcon,
  KeyRound,
  Layers,
  Link2,
  Lock,
  LogOut,
  ReceiptText,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  Unlock,
  UserCheck,
  UserPlus,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { VIP_PLANS, formatUGX } from '../data/crestPlans';
import {
  ActiveInvestment,
  BoundWithdrawAccount,
  WalletTransaction,
} from './InvestorAccountModal';
import { ReferralMember } from './TeamTab';

export interface AdminMetrics {
  totalMembers: number;
  totalActiveInvestors: number;
  totalDeposit: number;
  totalWithdraw: number;
  totalReferrals: number;
  activeReferrals: number;
  pendingVerificationsCount?: number;
}

export interface AdminTransactionRecord {
  id: string;
  accountId: string;
  memberName: string;
  memberPhone: string;
  type: WalletTransaction['type'];
  label: string;
  amount: number;
  netAmount?: number;
  channel?: string;
  submittedTxId?: string;
  submittedPhone?: string;
  submittedScreenshot?: string;
  timestamp: string;
  status: string;
  verificationState: 'pending' | 'verified' | 'rejected';
  gatewayConfirmed?: boolean;
  verifiedAt?: string;
}

export interface AdminInvestorRecord {
  id: string;
  name: string;
  phone: string;
  email?: string;
  inviteCode: string;
  referredByName?: string | null;
  balance: number;
  depositBalance?: number;
  totalInvested: number;
  totalEarnings: number;
  totalDeposit: number;
  totalWithdraw: number;
  referralEarnings: number;
  totalReferrals: number;
  activeReferrals: number;
  withdrawFrozen: boolean;
  boundWithdrawAccount?: BoundWithdrawAccount | null;
  createdAt: string;
  activeInvestments: ActiveInvestment[];
}

export interface InvitedMemberResult {
  id: string;
  name: string;
  phone: string;
  email?: string;
  inviteCode: string;
}

export interface ObPayAdminConfig {
  gatewayConfigured: boolean;
  webhookConfigured?: boolean;
  subMerchantId: string;
  source: 'env' | 'admin' | 'none';
}

export interface PasswordResetRequestRecord {
  id: string;
  accountId: string;
  memberName: string;
  memberPhone: string;
  memberEmail?: string;
  verificationCode: string;
  createdAt: string;
  expiresAtMs: number;
  attempts: number;
}

interface AdminDashboardProps {
  metrics: AdminMetrics;
  investors: AdminInvestorRecord[];
  transactions: AdminTransactionRecord[];
  passwordResetRequests: PasswordResetRequestRecord[];
  adminInviteCode: string;
  adminReferrals: ReferralMember[];
  adminReferralEarnings: number;
  obpayConfig?: ObPayAdminConfig;
  loading: boolean;
  onRefresh: () => Promise<void>;
  onSaveObPayConfig: (subMerchantId: string) => Promise<void>;
  onDetectObPayConfig: () => Promise<void>;
  onVerifyTransaction: (
    txId: string,
    action: 'approve' | 'reject',
    reason?: string
  ) => Promise<void>;
  onInviteMember: (payload: {
    name: string;
    phone: string;
    email?: string;
    password: string;
  }) => Promise<{ ok: boolean; invitedMember?: InvitedMemberResult; error?: string }>;
  onGrantBonus: (investorId: string, amount: number, reason: string) => Promise<void>;
  onGrantFreePlan: (investorId: string, planId: string) => Promise<void>;
  onRemovePlan: (investorId: string, investmentId: string) => Promise<void>;
  onToggleFreeze: (investorId: string, frozen: boolean) => Promise<void>;
  onResetInvestorPassword: (
    investorId: string,
    mode: 'code' | 'direct',
    newPassword?: string
  ) => Promise<void>;
  onDeleteAccount: (investorId: string) => Promise<void>;
  onLogout?: () => void;
}

type InvestorFilter = 'all' | 'active' | 'frozen';
type TxQueueFilter = 'pending' | 'all' | 'deposit' | 'withdraw' | 'referral' | 'verified';

export function AdminDashboard({
  metrics,
  investors,
  transactions,
  passwordResetRequests,
  adminInviteCode,
  adminReferrals,
  adminReferralEarnings,
  obpayConfig,
  loading,
  onRefresh,
  onSaveObPayConfig,
  onDetectObPayConfig,
  onVerifyTransaction,
  onInviteMember,
  onGrantBonus,
  onGrantFreePlan,
  onRemovePlan,
  onToggleFreeze,
  onResetInvestorPassword,
  onDeleteAccount,
  onLogout,
}: AdminDashboardProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState<InvestorFilter>('all');
  const [txFilter, setTxFilter] = useState<TxQueueFilter>('pending');
  const [bonusAmounts, setBonusAmounts] = useState<Record<string, string>>({});
  const [bonusReasons, setBonusReasons] = useState<Record<string, string>>({});
  const [selectedPlanIds, setSelectedPlanIds] = useState<Record<string, string>>({});
  const [resetTempPasswords, setResetTempPasswords] = useState<Record<string, string>>({});
  const [copiedResetId, setCopiedResetId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [copiedWebhook, setCopiedWebhook] = useState(false);
  const [inviteName, setInviteName] = useState('');
  const [invitePhone, setInvitePhone] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [invitePassword, setInvitePassword] = useState('');
  const [inviteError, setInviteError] = useState('');
  const [lastInvitedMember, setLastInvitedMember] = useState<InvitedMemberResult | null>(null);
  const [previewTx, setPreviewTx] = useState<AdminTransactionRecord | null>(null);
  const [subMerchantInput, setSubMerchantInput] = useState(obpayConfig?.subMerchantId ?? '');

  React.useEffect(() => {
    setSubMerchantInput(obpayConfig?.subMerchantId ?? '');
  }, [obpayConfig?.subMerchantId]);

  const isSafeScreenshotUrl = (src?: string) =>
    Boolean(src && /^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/.test(src.trim()));

  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const adminInviteUrl = `${origin}/?ref=${encodeURIComponent(adminInviteCode)}`;
  const obpayWebhookUrl = `${origin}/api/payments/webhook`;

  const handleCopyWebhookUrl = async () => {
    try {
      await navigator.clipboard.writeText(obpayWebhookUrl);
    } catch {
      // Fallback visual confirmation if clipboard permissions are restricted
    }
    setCopiedWebhook(true);
    window.setTimeout(() => setCopiedWebhook(false), 2500);
  };

  const handleCopyInviteLink = async () => {
    try {
      await navigator.clipboard.writeText(adminInviteUrl);
    } catch {
      // Fallback visual confirmation if clipboard permissions are restricted
    }
    setCopiedInvite(true);
    window.setTimeout(() => setCopiedInvite(false), 2000);
  };

  const handleInviteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setInviteError('');
    setLastInvitedMember(null);

    const cleanName = inviteName.trim();
    const cleanedPhone = invitePhone.replace(/\s+/g, '');
    const cleanEmail = inviteEmail.trim().toLowerCase();
    if (cleanName.length < 2) {
      setInviteError('Enter the member username (at least 2 characters).');
      return;
    }
    if (!/^(\+?256|0)?7\d{8}$|^\+?\d{9,13}$/.test(cleanedPhone)) {
      setInviteError('Enter a valid Ugandan phone number (07XXXXXXXX or +2567XXXXXXXX).');
      return;
    }
    if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) {
      setInviteError('Enter a valid email address or leave email blank.');
      return;
    }
    if (invitePassword.trim().length < 4) {
      setInviteError('Initial password must be at least 4 characters.');
      return;
    }

    await runAction('admin-invite-member', async () => {
      const result = await onInviteMember({
        name: cleanName,
        phone: cleanedPhone,
        email: cleanEmail || undefined,
        password: invitePassword,
      });
      if (!result.ok) {
        setInviteError(result.error || 'Could not invite member.');
        return;
      }
      setInviteName('');
      setInvitePhone('');
      setInviteEmail('');
      setInvitePassword('');
      if (result.invitedMember) {
        setLastInvitedMember(result.invitedMember);
      }
    });
  };

  const pendingTransactions = useMemo(
    () => transactions.filter((t) => t.verificationState === 'pending'),
    [transactions]
  );

  const filteredTransactions = useMemo(() => {
    if (txFilter === 'pending') return transactions.filter((t) => t.verificationState === 'pending');
    if (txFilter === 'deposit') return transactions.filter((t) => t.type === 'deposit');
    if (txFilter === 'withdraw') return transactions.filter((t) => t.type === 'withdraw');
    if (txFilter === 'referral') return transactions.filter((t) => t.type === 'referral');
    if (txFilter === 'verified') return transactions.filter((t) => t.verificationState === 'verified');
    return transactions;
  }, [transactions, txFilter]);

  const filteredInvestors = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return investors.filter((inv) => {
      if (filter === 'active' && inv.activeInvestments.length === 0) return false;
      if (filter === 'frozen' && !inv.withdrawFrozen) return false;
      if (!q) return true;
      return (
        inv.name.toLowerCase().includes(q) ||
        inv.phone.toLowerCase().includes(q) ||
        (inv.email ? inv.email.toLowerCase().includes(q) : false) ||
        inv.inviteCode.toLowerCase().includes(q)
      );
    });
  }, [investors, searchQuery, filter]);

  const runAction = async (key: string, fn: () => Promise<void>) => {
    setBusyKey(key);
    try {
      await fn();
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 rounded-3xl border border-sky-100 bg-white p-5 shadow-xs sm:flex-row sm:items-center sm:p-6">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold tracking-wider text-sky-700 uppercase">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            Crest Foam Admin Console
          </div>
          <h1 className="mt-1 font-display text-2xl font-bold text-slate-900">
            Admin Dashboard &amp; Investor Management
          </h1>
          <p className="mt-0.5 text-xs text-slate-500">
            Monitor member registrations, active investments, deposits, withdrawals, referrals, and
            account controls.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            disabled={loading}
            onClick={() => void onRefresh()}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-sky-200 bg-sky-50 px-4 text-xs font-bold text-sky-800 transition-colors hover:bg-sky-100 disabled:opacity-60 whitespace-nowrap cursor-pointer"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            {loading ? 'Refreshing...' : 'Refresh Data'}
          </button>

          {onLogout && (
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 text-xs font-bold text-rose-700 transition-colors hover:bg-rose-100 whitespace-nowrap cursor-pointer"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              Logout
            </button>
          )}
        </div>
      </div>

      {/* 4 Headline KPI Cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl border border-sky-100 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Total Members Registered</span>
            <Users className="h-4 w-4 text-sky-600" aria-hidden="true" />
          </div>
          <p className="mt-2 font-mono text-2xl font-extrabold text-slate-900 tabular-nums">
            {metrics.totalMembers.toLocaleString('en-US')}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            Total Referrals: <span className="font-mono font-semibold text-slate-700">{metrics.totalReferrals}</span>
          </p>
        </div>

        <div className="rounded-2xl border border-sky-100 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Total Active Investors</span>
            <UserCheck className="h-4 w-4 text-emerald-600" aria-hidden="true" />
          </div>
          <p className="mt-2 font-mono text-2xl font-extrabold text-emerald-700 tabular-nums">
            {metrics.totalActiveInvestors.toLocaleString('en-US')}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            Active Referrals: <span className="font-mono font-semibold text-emerald-700">{metrics.activeReferrals}</span>
          </p>
        </div>

        <div className="rounded-2xl border border-sky-100 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Total Deposit</span>
            <ArrowDownToLine className="h-4 w-4 text-sky-600" aria-hidden="true" />
          </div>
          <p className="mt-2 font-mono text-xl font-extrabold text-slate-900 tabular-nums sm:text-2xl">
            {formatUGX(metrics.totalDeposit)}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">Verified member deposits</p>
        </div>

        <div className="rounded-2xl border border-sky-100 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Total Withdraw</span>
            <ArrowUpFromLine className="h-4 w-4 text-indigo-600" aria-hidden="true" />
          </div>
          <p className="mt-2 font-mono text-xl font-extrabold text-slate-900 tabular-nums sm:text-2xl">
            {formatUGX(metrics.totalWithdraw)}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">Verified payouts</p>
        </div>
      </div>

      {/* All Registered Members Live Directory */}
      <section
        aria-label="All Registered Members"
        className="rounded-3xl border border-sky-200 bg-white p-5 shadow-xs sm:p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3.5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-700">
              <Users className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-base font-extrabold text-slate-900">
                All Registered Members ({investors.length})
              </h2>
              <p className="text-xs font-bold text-slate-600">
                Every member who registers on Crest Foam appears here automatically (newest first).
              </p>
            </div>
          </div>
          <span className="rounded-lg bg-emerald-50 px-3 py-1 text-xs font-extrabold text-emerald-800">
            Live Sync Active
          </span>
        </div>

        <div className="mt-4 overflow-x-auto rounded-2xl border border-slate-200">
          {investors.length === 0 ? (
            <div className="p-6 text-center text-xs font-bold text-slate-600">
              No registered members yet.
            </div>
          ) : (
            <table className="w-full min-w-[740px] border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-extrabold tracking-wide text-slate-700 uppercase">
                  <th scope="col" className="px-4 py-3">
                    Member Name &amp; Phone
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Invite Code / Sponsor
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Bound Withdraw Account
                  </th>
                  <th scope="col" className="px-4 py-3 text-right">
                    Balance (UGX)
                  </th>
                  <th scope="col" className="px-4 py-3 text-right">
                    Registered
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/80 text-xs">
                {investors.map((inv) => (
                  <tr key={inv.id} className="bg-white hover:bg-sky-50/40">
                    <td className="px-4 py-3 align-middle whitespace-nowrap">
                      <p className="font-extrabold text-slate-900">{inv.name}</p>
                      <p className="mt-0.5 font-mono text-[11px] font-bold text-slate-600">
                        {inv.phone}
                      </p>
                      {inv.email && (
                        <p className="mt-0.5 text-[11px] font-semibold text-sky-800">{inv.email}</p>
                      )}
                    </td>
                    <td className="px-4 py-3 align-middle">
                      <p className="font-mono font-extrabold text-sky-800">{inv.inviteCode}</p>
                      <p className="mt-0.5 text-[11px] font-bold text-slate-600">
                        {inv.referredByName
                          ? `Sponsor: ${inv.referredByName}`
                          : 'Direct Registration'}
                      </p>
                    </td>
                    <td className="px-4 py-3 align-middle font-mono">
                      {inv.boundWithdrawAccount ? (
                        <>
                          <p className="font-extrabold text-emerald-800">
                            {inv.boundWithdrawAccount.provider} · {inv.boundWithdrawAccount.phone}
                          </p>
                          <p className="mt-0.5 font-sans text-[11px] font-bold text-slate-600">
                            {inv.boundWithdrawAccount.accountName}
                          </p>
                        </>
                      ) : (
                        <span className="font-sans font-bold text-slate-500">Not bound yet</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right align-middle font-mono text-sm font-extrabold text-slate-900 tabular-nums whitespace-nowrap">
                      {formatUGX(inv.balance)}
                    </td>
                    <td className="px-4 py-3 text-right align-middle font-mono text-[11px] font-bold text-slate-600 whitespace-nowrap">
                      {inv.createdAt}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>

      {/* Admin Transaction Verification Center */}
      <section
        aria-label="Admin Transaction Verification"
        className="rounded-3xl border border-sky-200 bg-white p-5 shadow-xs sm:p-6"
      >
        <div className="flex flex-col justify-between gap-4 border-b border-slate-100 pb-4 lg:flex-row lg:items-center">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-800">
              <ReceiptText className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-extrabold text-slate-900">
                  Transaction Verification Center
                </h2>
                <span
                  className={`rounded-md px-2.5 py-0.5 text-xs font-extrabold ${
                    pendingTransactions.length > 0
                      ? 'bg-amber-100 text-amber-950 border border-amber-300'
                      : 'bg-emerald-100 text-emerald-900'
                  }`}
                >
                  {pendingTransactions.length} Pending Verification
                </span>
              </div>
              <p className="text-xs font-bold text-slate-600">
                Approve or reject investor Deposits (Mobile Money number &amp; Ref). Eligible withdrawals within 9:00 AM – 9:00 PM EAT, check-ins, daily returns, and referral commissions after purchase settle automatically.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 rounded-xl bg-slate-100 p-1">
            {(
              [
                { id: 'pending', label: `Pending (${pendingTransactions.length})` },
                { id: 'all', label: `All (${transactions.length})` },
                {
                  id: 'deposit',
                  label: `Deposits (${transactions.filter((t) => t.type === 'deposit').length})`,
                },
                {
                  id: 'withdraw',
                  label: `Withdrawals (${transactions.filter((t) => t.type === 'withdraw').length})`,
                },
                {
                  id: 'verified',
                  label: `Verified (${transactions.filter((t) => t.verificationState === 'verified').length})`,
                },
              ] as Array<{ id: TxQueueFilter; label: string }>
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setTxFilter(tab.id)}
                className={`min-h-[38px] rounded-lg px-3 text-xs font-extrabold transition-colors whitespace-nowrap cursor-pointer ${
                  txFilter === tab.id
                    ? tab.id === 'pending' && pendingTransactions.length > 0
                      ? 'bg-amber-600 text-white shadow-xs'
                      : 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-700 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 overflow-x-auto rounded-2xl border border-slate-200">
          {filteredTransactions.length === 0 ? (
            <div className="p-8 text-center">
              <p className="text-sm font-extrabold text-slate-800">
                {txFilter === 'pending'
                  ? 'No transactions awaiting verification right now.'
                  : 'No transactions in this filter.'}
              </p>
              <p className="mt-1 text-xs font-bold text-slate-600">
                Submitted investor deposits and any pending transactions appear here for Admin verification.
              </p>
            </div>
          ) : (
            <table className="w-full min-w-[820px] border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-extrabold tracking-wide text-slate-700 uppercase">
                  <th scope="col" className="px-4 py-3">
                    Member
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Type &amp; Details
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Phone &amp; Reference
                  </th>
                  <th scope="col" className="px-4 py-3 text-right">
                    Amount (UGX)
                  </th>
                  <th scope="col" className="px-4 py-3 text-right">
                    Status
                  </th>
                  <th scope="col" className="px-4 py-3 text-right">
                    Admin Action
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/80 text-xs">
                {filteredTransactions.map((tx) => {
                  const isPending = tx.verificationState === 'pending';
                  const isRejected = tx.verificationState === 'rejected';
                  const isSuccessfulWithdraw =
                    !isPending && !isRejected && tx.type === 'withdraw';
                  const rowBg = isPending
                    ? 'bg-amber-50/75'
                    : isRejected
                    ? 'bg-rose-50/70'
                    : isSuccessfulWithdraw
                    ? 'bg-emerald-50/90'
                    : 'bg-white';
                  const catLabel =
                    tx.type === 'deposit'
                      ? 'Deposit'
                      : tx.type === 'withdraw'
                      ? 'Withdraw'
                      : tx.type === 'referral'
                      ? 'Referral Bonus'
                      : tx.type === 'yield'
                      ? 'Daily Yield'
                      : tx.type === 'checkin'
                      ? 'Check-in'
                      : tx.type === 'invest'
                      ? 'Mattress Plan'
                      : 'Bonus';

                  return (
                    <tr key={tx.id} className={rowBg}>
                      <td className="px-4 py-3 align-middle whitespace-nowrap">
                        <p className="font-extrabold text-slate-900">{tx.memberName}</p>
                        <p className="mt-0.5 font-mono text-[11px] font-bold text-slate-600">
                          {tx.memberPhone}
                        </p>
                      </td>
                      <td className="px-4 py-3 align-middle">
                        <p className="font-extrabold text-slate-900">
                          {catLabel}
                          {tx.channel ? ` · ${tx.channel}` : ''}
                        </p>
                        <p className="mt-0.5 text-[11px] font-bold text-slate-600">{tx.label}</p>
                        <p className="mt-0.5 font-mono text-[11px] font-bold text-slate-500">
                          {tx.timestamp}
                        </p>
                      </td>
                      <td className="px-4 py-3 align-middle font-mono">
                        {tx.type === 'withdraw' ? (
                          <>
                            <p className="font-extrabold text-emerald-900">
                              Bound No: {tx.submittedPhone || tx.memberPhone}
                            </p>
                            <p className="mt-0.5 font-sans text-[11px] font-bold text-slate-600">
                              {tx.channel || 'MoMo'} Bound Account
                            </p>
                            {tx.gatewayConfirmed && (
                              <span className="mt-1 inline-flex items-center gap-1 rounded bg-emerald-100 px-1.5 py-0.5 font-sans text-[10px] font-extrabold text-emerald-800">
                                OBPay Payout Sent
                              </span>
                            )}
                          </>
                        ) : (
                          <>
                            <p className="font-extrabold text-slate-900">
                              No: {tx.submittedPhone || tx.memberPhone}
                            </p>
                            <p className="mt-0.5 font-bold text-sky-800">
                              {tx.submittedTxId ? `TxID: ${tx.submittedTxId}` : 'System Verified'}
                            </p>
                            {tx.gatewayConfirmed && (
                              <span className="mt-1 inline-flex items-center gap-1 rounded bg-emerald-100 px-1.5 py-0.5 font-sans text-[10px] font-extrabold text-emerald-800">
                                OBPay Confirmed
                              </span>
                            )}
                            {isSafeScreenshotUrl(tx.submittedScreenshot) && (
                              <div className="mt-1.5 flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => setPreviewTx(tx)}
                                  className="inline-flex items-center gap-1.5 rounded-lg border border-sky-200 bg-sky-50 px-2 py-1 font-sans text-[11px] font-extrabold text-sky-800 hover:bg-sky-100 cursor-pointer"
                                >
                                  <ImageIcon className="h-3.5 w-3.5" aria-hidden="true" />
                                  View Screenshot
                                </button>
                              </div>
                            )}
                          </>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right align-middle font-mono text-sm font-extrabold tabular-nums whitespace-nowrap">
                        <span
                          className={
                            isSuccessfulWithdraw
                              ? 'text-emerald-800'
                              : tx.amount >= 0
                              ? 'text-slate-900'
                              : 'text-slate-800'
                          }
                        >
                          {tx.amount > 0 ? `+${formatUGX(tx.amount)}` : formatUGX(tx.amount)}
                        </span>
                        {tx.type === 'withdraw' && typeof tx.netAmount === 'number' && (
                          <p className="mt-0.5 text-[11px] font-bold text-emerald-700">
                            Net Payout: {formatUGX(tx.netAmount)}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right align-middle whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-extrabold whitespace-nowrap ${
                            isPending
                              ? 'border border-amber-300 bg-amber-100 text-amber-950'
                              : isRejected
                              ? 'border border-rose-300 bg-rose-100 text-rose-900'
                              : isSuccessfulWithdraw
                              ? 'bg-emerald-600 text-white shadow-xs'
                              : tx.type === 'deposit'
                              ? 'border border-sky-200 bg-sky-100 text-sky-900'
                              : tx.type === 'referral'
                              ? 'border border-violet-200 bg-violet-100 text-violet-900'
                              : 'border border-slate-200 bg-slate-100 text-slate-800'
                          }`}
                        >
                          {isPending && <Clock className="h-3 w-3" aria-hidden="true" />}
                          {isSuccessfulWithdraw && (
                            <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                          )}
                          {isRejected && <XCircle className="h-3 w-3" aria-hidden="true" />}
                          {tx.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right align-middle whitespace-nowrap">
                        {isPending ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={busyKey === `verify-${tx.id}`}
                              onClick={() =>
                                void runAction(`verify-${tx.id}`, () =>
                                  onVerifyTransaction(tx.id, 'approve')
                                )
                              }
                              className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-emerald-600 px-3 text-xs font-extrabold text-white hover:bg-emerald-700 disabled:opacity-60 cursor-pointer"
                            >
                              <Check className="h-3.5 w-3.5" aria-hidden="true" />
                              Verify
                            </button>
                            <button
                              type="button"
                              disabled={busyKey === `verify-${tx.id}`}
                              onClick={() =>
                                void runAction(`verify-${tx.id}`, () =>
                                  onVerifyTransaction(tx.id, 'reject')
                                )
                              }
                              className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-3 text-xs font-extrabold text-rose-700 hover:bg-rose-100 disabled:opacity-60 cursor-pointer"
                            >
                              Reject
                            </button>
                          </div>
                        ) : (
                          <span className="font-mono text-[11px] font-bold text-slate-500">
                            {tx.verifiedAt || 'Processed'}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </section>

      {/* Active Password Reset Requests Queue */}
      {passwordResetRequests.length > 0 && (
        <section
          aria-label="Password Reset Verification Requests"
          className="rounded-3xl border border-amber-200 bg-amber-50/70 p-5 shadow-xs sm:p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="inline-flex items-center gap-2 text-base font-extrabold text-slate-900">
                <KeyRound className="h-4 w-4 text-amber-700" aria-hidden="true" />
                Password Reset Verification Codes ({passwordResetRequests.length})
              </h2>
              <p className="mt-0.5 text-xs text-slate-600">
                Share the 6-digit code only after confirming the member&apos;s identity via WhatsApp or Telegram.
              </p>
            </div>
          </div>

          <div className="mt-3 grid grid-cols-1 gap-2.5 md:grid-cols-2">
            {passwordResetRequests.map((reqItem) => (
              <div
                key={reqItem.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-white px-4 py-3"
              >
                <div>
                  <p className="text-sm font-bold text-slate-900">{reqItem.memberName}</p>
                  <p className="font-mono text-xs text-slate-600">
                    {reqItem.memberPhone}
                    {reqItem.memberEmail ? ` · ${reqItem.memberEmail}` : ''} · Requested{' '}
                    {reqItem.createdAt}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="rounded-xl border border-sky-200 bg-sky-50 px-3 py-1.5 font-mono text-sm font-extrabold tracking-widest text-sky-900">
                    {reqItem.verificationCode}
                  </span>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(reqItem.verificationCode);
                      } catch {
                        // Ignore clipboard fallback
                      }
                      setCopiedResetId(reqItem.id);
                      window.setTimeout(() => setCopiedResetId(null), 2000);
                    }}
                    className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
                  >
                    {copiedResetId === reqItem.id ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        Copy Code
                      </>
                    )}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Admin Member Invitation & System Referral Link */}
      <section
        aria-label="Admin Member Invitation"
        className="grid grid-cols-1 gap-4 rounded-3xl border border-sky-200 bg-white p-5 shadow-xs lg:grid-cols-12 sm:p-6"
      >
        {/* Shareable System Referral Code & Link */}
        <div className="flex flex-col justify-between rounded-2xl bg-gradient-to-br from-sky-600 via-sky-600 to-sky-800 p-5 text-white lg:col-span-5">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-sky-100 uppercase">
              <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
              System-Generated Admin Referral Code
            </div>
            <p className="mt-2 font-mono text-2xl font-extrabold tracking-wider tabular-nums">
              {adminInviteCode}
            </p>
            <p className="mt-1.5 truncate rounded-xl bg-white/10 px-3 py-2 font-mono text-[11px] text-sky-100">
              {adminInviteUrl}
            </p>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handleCopyInviteLink()}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-slate-900/90 px-4 text-xs font-bold text-white transition-colors hover:bg-slate-900 cursor-pointer"
              >
                {copiedInvite ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                    Copied Link
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    Copy Invite Link
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-3 gap-2 border-t border-white/15 pt-3.5 text-center">
            <div className="rounded-xl bg-white/10 p-2">
              <p className="text-[10px] font-medium text-sky-100">Admin Invited</p>
              <p className="mt-0.5 font-mono text-sm font-extrabold tabular-nums">
                {adminReferrals.length}
              </p>
            </div>
            <div className="rounded-xl bg-white/10 p-2">
              <p className="text-[10px] font-medium text-sky-100">Active</p>
              <p className="mt-0.5 font-mono text-sm font-extrabold tabular-nums">
                {adminReferrals.filter((r) => r.isActive || r.commissionEarned > 0).length}
              </p>
            </div>
            <div className="rounded-xl bg-white/10 p-2">
              <p className="text-[10px] font-medium text-sky-100">Commission</p>
              <p className="mt-0.5 font-mono text-xs font-extrabold tabular-nums">
                {formatUGX(adminReferralEarnings)}
              </p>
            </div>
          </div>
        </div>

        {/* Direct Invite & Register New Member Form */}
        <div className="flex flex-col justify-between lg:col-span-7">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="inline-flex items-center gap-2 text-base font-bold text-slate-900">
                <UserPlus className="h-4 w-4 text-sky-600" aria-hidden="true" />
                Invite &amp; Register New Member
              </h2>
              <span className="rounded-md bg-sky-50 px-2.5 py-1 text-[11px] font-semibold text-sky-800">
                System generates member referral code automatically
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Onboard a new investor directly under Admin ({adminInviteCode}) with a 3,000 UGX
              welcome bonus, or share the invite link so they can self-register.
            </p>

            <form onSubmit={handleInviteSubmit} className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <input
                type="text"
                value={inviteName}
                onChange={(e) => setInviteName(e.target.value)}
                placeholder="Member Username"
                aria-label="Invited member username"
                className="min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-xs font-medium text-slate-900 placeholder:text-slate-400 focus:border-sky-600 focus:bg-white focus:outline-none"
              />
              <input
                type="tel"
                value={invitePhone}
                onChange={(e) => setInvitePhone(e.target.value)}
                placeholder="07XXXXXXXX"
                aria-label="Invited member phone number"
                className="min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-3.5 font-mono text-xs font-medium text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:border-sky-600 focus:bg-white focus:outline-none"
              />
              <input
                type="email"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="Member Email (for password reset)"
                aria-label="Invited member email"
                className="min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-xs font-medium text-slate-900 placeholder:text-slate-400 focus:border-sky-600 focus:bg-white focus:outline-none"
              />
              <input
                type="password"
                value={invitePassword}
                onChange={(e) => setInvitePassword(e.target.value)}
                placeholder="Initial Password"
                aria-label="Invited member initial password"
                className="min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-xs font-medium text-slate-900 placeholder:text-slate-400 focus:border-sky-600 focus:bg-white focus:outline-none"
              />
              <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-2 pt-1">
                <span className="text-[11px] text-slate-500">
                  Member can sign in immediately with phone &amp; password.
                </span>
                <button
                  type="submit"
                  disabled={busyKey === 'admin-invite-member'}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-sky-600 px-5 text-xs font-bold text-white shadow-sm hover:bg-sky-700 disabled:opacity-60 whitespace-nowrap cursor-pointer"
                >
                  <UserPlus className="h-4 w-4" aria-hidden="true" />
                  {busyKey === 'admin-invite-member' ? 'Inviting...' : 'Invite Member'}
                </button>
              </div>
            </form>

            {inviteError && (
              <p className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-medium text-rose-700">
                {inviteError}
              </p>
            )}

            {lastInvitedMember && (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-900">
                <span>
                  Registered <strong>{lastInvitedMember.name}</strong> ({lastInvitedMember.phone})
                </span>
                <span className="font-mono font-bold text-emerald-800">
                  System Referral Code: {lastInvitedMember.inviteCode}
                </span>
              </div>
            )}
          </div>

          {adminReferrals.length > 0 && (
            <div className="mt-4 border-t border-slate-100 pt-3">
              <p className="text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                Recent Members Invited by Admin ({adminReferrals.length})
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {adminReferrals.slice(0, 5).map((member) => (
                  <div
                    key={member.id}
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-[11px]"
                  >
                    <span className="font-semibold text-slate-800">{member.name}</span>
                    <span className="text-slate-400">·</span>
                    <span className="text-slate-600">{member.planLevel}</span>
                    {member.commissionEarned > 0 && (
                      <span className="font-mono font-bold text-emerald-700">
                        +{formatUGX(member.commissionEarned)}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* OBPay Gateway Connection & Sub-Merchant Settings */}
      <section
        aria-label="OBPay Gateway Sub-Merchant Settings"
        className="rounded-3xl border border-sky-200 bg-white p-5 shadow-xs sm:p-6"
      >
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-extrabold text-slate-900">
                OBPay Payment Gateway Settings
              </h2>
              <span
                className={`rounded-md px-2 py-0.5 text-[11px] font-extrabold ${
                  obpayConfig?.gatewayConfigured
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-amber-100 text-amber-800'
                }`}
              >
                {obpayConfig?.gatewayConfigured ? 'OBPay Key Connected' : 'OBPay Key Not Set'}
              </span>
              <span
                className={`rounded-md px-2 py-0.5 text-[11px] font-extrabold ${
                  obpayConfig?.webhookConfigured
                    ? 'bg-sky-100 text-sky-800'
                    : 'bg-slate-100 text-slate-600'
                }`}
              >
                {obpayConfig?.webhookConfigured ? 'Webhook Secret Set' : 'Webhook Secret Not Set'}
              </span>
            </div>
            <p className="mt-1 text-xs font-medium text-slate-600">
              If your OBPay key is an aggregator/platform key asking for{' '}
              <span className="font-mono font-bold text-slate-800">sub_merchant_id</span>, paste the{' '}
              <span className="font-mono font-bold text-slate-800">merchant_id</span> OBPay assigned to
              your sub-merchant below.
            </p>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void runAction('save-obpay-submerchant', () =>
                onSaveObPayConfig(subMerchantInput.trim())
              );
            }}
            className="flex flex-col gap-2 sm:flex-row sm:items-center"
          >
            <input
              type="text"
              value={subMerchantInput}
              onChange={(e) => setSubMerchantInput(e.target.value)}
              disabled={obpayConfig?.source === 'env'}
              placeholder="Paste OBPay sub_merchant_id"
              aria-label="OBPay Sub-Merchant ID"
              className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 font-mono text-xs font-bold text-slate-900 placeholder:text-slate-400 focus:border-sky-600 focus:outline-none disabled:bg-slate-100 sm:w-64"
            />
            {obpayConfig?.source === 'env' ? (
              <span className="rounded-xl border border-sky-200 bg-sky-50 px-3 py-2 text-xs font-bold text-sky-900 whitespace-nowrap">
                Set via OBPAY_SUB_MERCHANT_ID Secret
              </span>
            ) : (
              <button
                type="submit"
                disabled={busyKey === 'save-obpay-submerchant'}
                className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-sky-600 px-4 text-xs font-extrabold text-white hover:bg-sky-700 disabled:opacity-60 whitespace-nowrap cursor-pointer"
              >
                {busyKey === 'save-obpay-submerchant' ? 'Saving...' : 'Save Sub-Merchant ID'}
              </button>
            )}
            {obpayConfig?.gatewayConfigured && (
              <button
                type="button"
                disabled={busyKey === 'detect-obpay-submerchant'}
                onClick={() =>
                  void runAction('detect-obpay-submerchant', () => onDetectObPayConfig())
                }
                className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-sky-200 bg-sky-50 px-3.5 text-xs font-extrabold text-sky-800 hover:bg-sky-100 disabled:opacity-60 whitespace-nowrap cursor-pointer"
              >
                {busyKey === 'detect-obpay-submerchant' ? 'Testing...' : 'Test & Auto-Detect'}
              </button>
            )}
          </form>
        </div>

        <div className="mt-4 grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2.5">
            <p className="text-[11px] font-extrabold tracking-wide text-slate-500 uppercase">
              OBPay Webhook Callback URL
            </p>
            <div className="mt-1 flex items-center justify-between gap-2">
              <p className="truncate font-mono text-xs font-bold text-slate-900">{obpayWebhookUrl}</p>
              <button
                type="button"
                onClick={() => void handleCopyWebhookUrl()}
                className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-[11px] font-extrabold text-sky-700 ring-1 ring-slate-200 hover:bg-sky-50 cursor-pointer"
              >
                {copiedWebhook ? (
                  <>
                    <Check className="h-3 w-3 text-emerald-600" aria-hidden="true" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" aria-hidden="true" />
                    Copy URL
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2.5">
            <p className="text-[11px] font-extrabold tracking-wide text-slate-500 uppercase">
              Server Environment Secrets
            </p>
            <p className="mt-1 text-xs font-medium text-slate-700">
              {obpayConfig?.gatewayConfigured
                ? 'Live OBPay Mobile Money PIN prompts and automated payouts are active. Click Test & Auto-Detect above to verify live API status.'
                : 'Add OBPAY_API_KEY (and optionally OBPAY_SUB_MERCHANT_ID & OBPAY_WEBHOOK_SECRET) in Server Secrets / Vercel Environment Variables to enable live MoMo prompts.'}
            </p>
          </div>
        </div>
      </section>

      {/* Search & Filter Toolbar */}
      <div className="flex flex-col justify-between gap-3 rounded-2xl border border-sky-100 bg-white p-4 shadow-xs sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search investor by name, email, phone, or invite code..."
            aria-label="Search investors"
            className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 pr-4 pl-10 text-xs font-medium text-slate-900 placeholder:text-slate-400 focus:border-sky-600 focus:bg-white focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: 'all', label: `All (${investors.length})` },
              {
                id: 'active',
                label: `Active (${investors.filter((i) => i.activeInvestments.length > 0).length})`,
              },
              {
                id: 'frozen',
                label: `Frozen (${investors.filter((i) => i.withdrawFrozen).length})`,
              },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setFilter(item.id)}
              className={`min-h-[40px] rounded-xl px-3.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                filter === item.id
                  ? 'bg-sky-600 text-white'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-sky-50'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Investors Account Management List */}
      {filteredInvestors.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-8 text-center">
          <p className="text-sm font-semibold text-slate-700">No matching investor accounts</p>
          <p className="mt-1 text-xs text-slate-500">
            Adjust your search query or filter to view registered Crest Foam members.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredInvestors.map((investor) => {
            const bonusValue = bonusAmounts[investor.id] ?? '5000';
            const reasonValue = bonusReasons[investor.id] ?? '';
            const selectedPlanId = selectedPlanIds[investor.id] ?? VIP_PLANS[0].id;

            return (
              <section
                key={investor.id}
                aria-label={`Manage ${investor.name}`}
                className="rounded-3xl border border-sky-100 bg-white p-5 shadow-xs sm:p-6"
              >
                {/* Investor Header & Top Actions */}
                <div className="flex flex-col justify-between gap-4 border-b border-slate-100 pb-4 lg:flex-row lg:items-center">
                  <div>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h2 className="text-base font-bold text-slate-900">{investor.name}</h2>
                      <span
                        className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${
                          investor.withdrawFrozen
                            ? 'bg-rose-100 text-rose-800'
                            : 'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        {investor.withdrawFrozen ? 'Withdraw Frozen' : 'Withdraw Active'}
                      </span>
                      {investor.activeInvestments.length > 0 && (
                        <span className="rounded-md bg-sky-100 px-2 py-0.5 text-[11px] font-bold text-sky-800">
                          Active Investor
                        </span>
                      )}
                    </div>
                    <p className="mt-1 font-mono text-xs text-slate-500">
                      {investor.phone}
                      {investor.email ? ` · ${investor.email}` : ''} · Invite: {investor.inviteCode}
                      {investor.referredByName ? ` · Invited by: ${investor.referredByName}` : ''} · Joined:{' '}
                      {investor.createdAt}
                    </p>
                    <p className="mt-1 font-mono text-xs font-bold text-slate-700">
                      {investor.boundWithdrawAccount
                        ? `Bound Withdraw: ${investor.boundWithdrawAccount.provider} · ${investor.boundWithdrawAccount.accountName} (${investor.boundWithdrawAccount.phone})`
                        : 'Bound Withdraw: Not bound yet'}
                    </p>
                  </div>

                  {/* Freeze / Delete Account Controls */}
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={busyKey === `freeze-${investor.id}`}
                      onClick={() =>
                        void runAction(`freeze-${investor.id}`, () =>
                          onToggleFreeze(investor.id, !investor.withdrawFrozen)
                        )
                      }
                      className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                        investor.withdrawFrozen
                          ? 'border border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                          : 'border border-amber-200 bg-amber-50 text-amber-900 hover:bg-amber-100'
                      }`}
                    >
                      {investor.withdrawFrozen ? (
                        <>
                          <Unlock className="h-3.5 w-3.5" aria-hidden="true" />
                          Unfreeze Withdraw
                        </>
                      ) : (
                        <>
                          <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                          Freeze Withdraw
                        </>
                      )}
                    </button>

                    {confirmDeleteId === investor.id ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={busyKey === `delete-${investor.id}`}
                          onClick={() =>
                            void runAction(`delete-${investor.id}`, async () => {
                              await onDeleteAccount(investor.id);
                              setConfirmDeleteId(null);
                            })
                          }
                          className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 text-xs font-bold text-white hover:bg-rose-700 cursor-pointer"
                        >
                          Confirm Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="min-h-[42px] rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(investor.id)}
                        className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 text-xs font-bold text-rose-700 hover:bg-rose-100 whitespace-nowrap cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Delete Account
                      </button>
                    )}
                  </div>
                </div>

                {/* Investor Metrics Grid */}
                <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
                  <div className="rounded-xl bg-slate-50 p-3">
                    <p className="text-[11px] font-medium text-slate-500">Balance</p>
                    <p className="mt-1 font-mono text-xs font-bold text-slate-900 tabular-nums">
                      {formatUGX(investor.balance)}
                    </p>
                    <p className="mt-0.5 font-mono text-[10px] text-slate-500 tabular-nums">
                      Deposit Avail: {formatUGX(investor.depositBalance ?? 0)}
                    </p>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-3">
                    <p className="text-[11px] font-medium text-slate-500">Total Deposit</p>
                    <p className="mt-1 font-mono text-xs font-bold text-sky-800 tabular-nums">
                      {formatUGX(investor.totalDeposit)}
                    </p>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-3">
                    <p className="text-[11px] font-medium text-slate-500">Total Withdraw</p>
                    <p className="mt-1 font-mono text-xs font-bold text-indigo-800 tabular-nums">
                      {formatUGX(investor.totalWithdraw)}
                    </p>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-3">
                    <p className="text-[11px] font-medium text-slate-500">Total Invested</p>
                    <p className="mt-1 font-mono text-xs font-bold text-slate-900 tabular-nums">
                      {formatUGX(investor.totalInvested)}
                    </p>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-3">
                    <p className="text-[11px] font-medium text-slate-500">Total Referrals</p>
                    <p className="mt-1 font-mono text-xs font-bold text-slate-900 tabular-nums">
                      {investor.totalReferrals}
                    </p>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-3">
                    <p className="text-[11px] font-medium text-slate-500">Active Referrals</p>
                    <p className="mt-1 font-mono text-xs font-bold text-emerald-700 tabular-nums">
                      {investor.activeReferrals}
                    </p>
                  </div>
                </div>

                {/* Active Mattress Plans (Matrics) */}
                <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800">
                      <Layers className="h-3.5 w-3.5 text-sky-600" aria-hidden="true" />
                      Active Mattress Plans ({investor.activeInvestments.length})
                    </p>
                  </div>

                  {investor.activeInvestments.length === 0 ? (
                    <p className="mt-2 text-xs text-slate-500">
                      No active mattress plans on this account.
                    </p>
                  ) : (
                    <div className="mt-2.5 grid grid-cols-1 gap-2 md:grid-cols-2">
                      {investor.activeInvestments.map((inv) => (
                        <div
                          key={inv.id}
                          className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-3 py-2.5"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <p className="truncate text-xs font-bold text-slate-900">
                                {inv.plan.level} · {inv.plan.mattressLine}
                              </p>
                              {inv.isFreeGrant && (
                                <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800">
                                  FREE
                                </span>
                              )}
                            </div>
                            <p className="mt-0.5 font-mono text-[11px] text-slate-500 tabular-nums">
                              {formatUGX(inv.plan.investAmount)} · Day {inv.daysCompleted}/
                              {inv.plan.cycleDays} · {formatUGX(inv.plan.dailyIncome)}/day
                            </p>
                          </div>

                          <button
                            type="button"
                            disabled={busyKey === `remove-${investor.id}-${inv.id}`}
                            onClick={() =>
                              void runAction(`remove-${investor.id}-${inv.id}`, () =>
                                onRemovePlan(investor.id, inv.id)
                              )
                            }
                            className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 text-[11px] font-bold text-rose-700 hover:bg-rose-100 whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <Trash2 className="h-3 w-3" aria-hidden="true" />
                            Remove
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Admin Grant Bonus & Free Mattress Controls */}
                <div className="mt-4 grid grid-cols-1 gap-3 lg:grid-cols-2">
                  {/* Grant Bonus */}
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const amt = Math.floor(Number(bonusValue.replace(/[^0-9]/g, '')) || 0);
                      if (amt < 100) return;
                      void runAction(`bonus-${investor.id}`, async () => {
                        await onGrantBonus(investor.id, amt, reasonValue);
                        setBonusReasons((prev) => ({ ...prev, [investor.id]: '' }));
                      });
                    }}
                    className="flex flex-col gap-2 rounded-2xl border border-sky-100 bg-sky-50/50 p-3.5"
                  >
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800">
                      <Gift className="h-3.5 w-3.5 text-sky-600" aria-hidden="true" />
                      Grant Bonus (UGX)
                    </span>
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <input
                        type="text"
                        inputMode="numeric"
                        value={bonusValue}
                        onChange={(e) =>
                          setBonusAmounts((prev) => ({ ...prev, [investor.id]: e.target.value }))
                        }
                        placeholder="Amount UGX"
                        aria-label={`Bonus amount for ${investor.name}`}
                        className="min-h-[42px] w-full rounded-xl border border-slate-300 bg-white px-3 font-mono text-xs font-bold text-slate-900 focus:border-sky-600 focus:outline-none sm:w-32"
                      />
                      <input
                        type="text"
                        value={reasonValue}
                        onChange={(e) =>
                          setBonusReasons((prev) => ({ ...prev, [investor.id]: e.target.value }))
                        }
                        placeholder="Note (optional)"
                        aria-label={`Bonus reason for ${investor.name}`}
                        className="min-h-[42px] flex-1 rounded-xl border border-slate-300 bg-white px-3 text-xs text-slate-900 focus:border-sky-600 focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={busyKey === `bonus-${investor.id}`}
                        className="min-h-[42px] rounded-xl bg-sky-600 px-3.5 text-xs font-bold text-white hover:bg-sky-700 disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Grant Bonus
                      </button>
                    </div>
                  </form>

                  {/* Grant Free Mattress Plan */}
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void runAction(`grant-plan-${investor.id}`, () =>
                        onGrantFreePlan(investor.id, selectedPlanId)
                      );
                    }}
                    className="flex flex-col gap-2 rounded-2xl border border-emerald-100 bg-emerald-50/50 p-3.5"
                  >
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800">
                      <Layers className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                      Grant Free Mattress Plan
                    </span>
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <select
                        value={selectedPlanId}
                        onChange={(e) =>
                          setSelectedPlanIds((prev) => ({
                            ...prev,
                            [investor.id]: e.target.value,
                          }))
                        }
                        aria-label={`Select free mattress plan for ${investor.name}`}
                        className="min-h-[42px] flex-1 rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-900 focus:border-sky-600 focus:outline-none"
                      >
                        {VIP_PLANS.map((plan) => (
                          <option key={plan.id} value={plan.id}>
                            {plan.level} · {formatUGX(plan.investAmount)} ({formatUGX(plan.dailyIncome)}/day)
                          </option>
                        ))}
                      </select>
                      <button
                        type="submit"
                        disabled={busyKey === `grant-plan-${investor.id}`}
                        className="min-h-[42px] rounded-xl bg-emerald-600 px-3.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Grant Free
                      </button>
                    </div>
                  </form>
                </div>

                {/* Admin Password Reset Controls */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const tempPass = (resetTempPasswords[investor.id] ?? '').trim();
                    if (tempPass.length < 6) return;
                    void runAction(`reset-pass-${investor.id}`, async () => {
                      await onResetInvestorPassword(investor.id, 'direct', tempPass);
                      setResetTempPasswords((prev) => ({ ...prev, [investor.id]: '' }));
                    });
                  }}
                  className="mt-3 flex flex-col gap-2 rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-center gap-2">
                    <KeyRound className="h-4 w-4 shrink-0 text-sky-600" aria-hidden="true" />
                    <span className="text-xs font-bold text-slate-800">
                      Password Reset &amp; Recovery
                    </span>
                  </div>
                  <div className="flex flex-1 flex-col gap-2 sm:max-w-xl sm:flex-row sm:items-center sm:justify-end">
                    <button
                      type="button"
                      disabled={busyKey === `reset-code-${investor.id}`}
                      onClick={() =>
                        void runAction(`reset-code-${investor.id}`, () =>
                          onResetInvestorPassword(investor.id, 'code')
                        )
                      }
                      className="min-h-[40px] rounded-xl border border-sky-200 bg-white px-3.5 text-xs font-bold text-sky-800 hover:bg-sky-50 disabled:opacity-60 whitespace-nowrap cursor-pointer"
                    >
                      {busyKey === `reset-code-${investor.id}`
                        ? 'Generating...'
                        : 'Issue 6-Digit Reset Code'}
                    </button>
                    <input
                      type="password"
                      value={resetTempPasswords[investor.id] ?? ''}
                      onChange={(e) =>
                        setResetTempPasswords((prev) => ({
                          ...prev,
                          [investor.id]: e.target.value,
                        }))
                      }
                      placeholder="Set Temp Password (min 6 chars)"
                      aria-label={`Temporary password for ${investor.name}`}
                      className="min-h-[40px] flex-1 rounded-xl border border-slate-300 bg-white px-3 text-xs text-slate-900 focus:border-sky-600 focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={
                        busyKey === `reset-pass-${investor.id}` ||
                        (resetTempPasswords[investor.id] ?? '').trim().length < 6
                      }
                      className="min-h-[40px] rounded-xl bg-slate-900 px-3.5 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap cursor-pointer"
                    >
                      Set Password
                    </button>
                  </div>
                </form>
              </section>
            );
          })}
        </div>
      )}

      {previewTx && isSafeScreenshotUrl(previewTx.submittedScreenshot) && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Deposit Payment Screenshot Preview"
        >
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-slate-200 bg-white p-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  Deposit Screenshot · {previewTx.memberName}
                </h3>
                <p className="font-mono text-xs font-bold text-slate-600">
                  +{formatUGX(previewTx.amount)} · No: {previewTx.submittedPhone || previewTx.memberPhone}
                </p>
                {previewTx.submittedTxId && (
                  <p className="font-mono text-xs font-extrabold text-sky-800">
                    TxID: {previewTx.submittedTxId}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setPreviewTx(null)}
                aria-label="Close screenshot preview"
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-4 overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 p-2">
              <img
                src={previewTx.submittedScreenshot}
                alt={`Payment screenshot for ${previewTx.memberName}`}
                className="mx-auto max-h-[55vh] w-full rounded-xl object-contain"
              />
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
              {previewTx.verificationState === 'pending' && (
                <>
                  <button
                    type="button"
                    disabled={busyKey === `verify-${previewTx.id}`}
                    onClick={() => {
                      const targetId = previewTx.id;
                      void runAction(`verify-${targetId}`, async () => {
                        await onVerifyTransaction(targetId, 'approve');
                        setPreviewTx(null);
                      });
                    }}
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-emerald-600 px-4 text-xs font-extrabold text-white hover:bg-emerald-700 disabled:opacity-60 cursor-pointer"
                  >
                    <Check className="h-4 w-4" aria-hidden="true" />
                    Approve &amp; Credit
                  </button>
                  <button
                    type="button"
                    disabled={busyKey === `verify-${previewTx.id}`}
                    onClick={() => {
                      const targetId = previewTx.id;
                      void runAction(`verify-${targetId}`, async () => {
                        await onVerifyTransaction(targetId, 'reject');
                        setPreviewTx(null);
                      });
                    }}
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-4 text-xs font-extrabold text-rose-700 hover:bg-rose-100 disabled:opacity-60 cursor-pointer"
                  >
                    Reject
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => setPreviewTx(null)}
                className="inline-flex min-h-[42px] items-center rounded-xl border border-slate-200 bg-white px-4 text-xs font-extrabold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
