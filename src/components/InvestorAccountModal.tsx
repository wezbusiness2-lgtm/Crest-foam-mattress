import React, { useEffect, useState } from 'react';
import { CheckCircle2, CalendarCheck, ArrowDownToLine, ArrowUpFromLine, X, ShieldCheck } from 'lucide-react';
import {
  VIP_PLANS,
  FUNDING_CONSTANTS,
  VipPlan,
  formatUGX,
} from '../data/crestPlans';
import { UgandaPhonePrefix } from './UgandaPhonePrefix';

export interface BoundWithdrawAccount {
  provider: 'MTN MoMo' | 'Airtel Money';
  accountName: string;
  phone: string;
  boundAt: string;
}

export interface ActiveInvestment {
  id: string;
  plan: VipPlan;
  daysCompleted: number;
  lastCollectedDay: number;
  isFreeGrant?: boolean;
}

export interface WalletTransaction {
  id: string;
  type: 'bonus' | 'referral' | 'checkin' | 'deposit' | 'invest' | 'yield' | 'withdraw';
  label: string;
  amount: number;
  timestamp: string;
  channel?: string;
  status?: string;
  verificationState?: 'pending' | 'verified' | 'rejected';
  txRef?: string;
  submittedTxId?: string;
  submittedPhone?: string;
  submittedScreenshot?: string;
  verifiedAt?: string;
}

interface InvestorAccountModalProps {
  isOpen: boolean;
  onClose: () => void;
  isRegistered: boolean;
  investorName: string;
  investorPhone: string;
  balance: number;
  checkedInToday: boolean;
  activeInvestments: ActiveInvestment[];
  transactions: WalletTransaction[];
  pendingPlan: VipPlan | null;
  onRegister: (name: string, phone: string, referralCode: string) => void;
  onDailyCheckIn: () => void;
  onDeposit: (amount: number, provider: 'MTN MoMo' | 'Airtel Money') => void;
  onActivatePlan: (plan: VipPlan) => { ok: boolean; message: string };
  onCollectDailyYield: (investmentId: string) => void;
  onWithdraw: (amount: number, provider: 'MTN MoMo' | 'Airtel Money') => { ok: boolean; message: string };
}

export function InvestorAccountModal({
  isOpen,
  onClose,
  isRegistered,
  investorName,
  investorPhone,
  balance,
  checkedInToday,
  activeInvestments,
  transactions,
  pendingPlan,
  onRegister,
  onDailyCheckIn,
  onDeposit,
  onActivatePlan,
  onCollectDailyYield,
  onWithdraw,
}: InvestorAccountModalProps) {
  const [nameInput, setNameInput] = useState('');
  const [phoneInput, setPhoneInput] = useState('');
  const [referralInput, setReferralInput] = useState('');
  const [registerError, setRegisterError] = useState('');

  const [walletTab, setWalletTab] = useState<'overview' | 'deposit' | 'withdraw'>('overview');
  const [depositAmount, setDepositAmount] = useState<string>(
    pendingPlan ? String(pendingPlan.investAmount) : '20000'
  );
  const [withdrawAmount, setWithdrawAmount] = useState<string>('3000');
  const [provider, setProvider] = useState<'MTN MoMo' | 'Airtel Money'>('MTN MoMo');
  const [selectedPlanId, setSelectedPlanId] = useState<string>(
    pendingPlan ? pendingPlan.id : VIP_PLANS[0].id
  );
  const [feedback, setFeedback] = useState<{ kind: 'success' | 'error'; text: string } | null>(
    null
  );

  useEffect(() => {
    if (isOpen && pendingPlan) {
      setSelectedPlanId(pendingPlan.id);
      setDepositAmount(String(pendingPlan.investAmount));
      setWalletTab('overview');
    }
  }, [isOpen, pendingPlan]);

  if (!isOpen) return null;

  const handleRegisterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = nameInput.trim();
    const cleanedPhone = phoneInput.replace(/\s+/g, '');
    if (trimmedName.length < 2) {
      setRegisterError('Enter a username to register your Crest Foam account.');
      return;
    }
    if (!/^\+?\d{9,13}$/.test(cleanedPhone)) {
      setRegisterError('Enter a valid mobile money number (9 to 13 digits).');
      return;
    }
    const cleanedRef = referralInput.trim().toUpperCase().replace(/\s+/g, '');
    if (!cleanedRef) {
      setRegisterError('Enter a Sponsor Referral Code to register.');
      return;
    }
    setRegisterError('');
    onRegister(trimmedName, cleanedPhone, cleanedRef);
    setFeedback({
      kind: 'success',
      text: 'Account created. 3,000 UGX Welcome Bonus has been credited.',
    });
  };

  const targetPlan = VIP_PLANS.find((p) => p.id === selectedPlanId) ?? VIP_PLANS[0];

  const handleDepositSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(depositAmount.replace(/[^0-9]/g, '')) || 0;
    if (amt < FUNDING_CONSTANTS.minDeposit) {
      setFeedback({
        kind: 'error',
        text: `Minimum deposit is ${formatUGX(FUNDING_CONSTANTS.minDeposit)}.`,
      });
      return;
    }
    onDeposit(amt, provider);
    setFeedback({
      kind: 'success',
      text: `${formatUGX(amt)} deposited via ${provider}.`,
    });
    setWalletTab('overview');
  };

  const handleWithdrawSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(withdrawAmount.replace(/[^0-9]/g, '')) || 0;
    const res = onWithdraw(amt, provider);
    setFeedback({
      kind: res.ok ? 'success' : 'error',
      text: res.message,
    });
    if (res.ok) {
      setWalletTab('overview');
    }
  };

  const handleActivateClick = (plan: VipPlan) => {
    const res = onActivatePlan(plan);
    setFeedback({
      kind: res.ok ? 'success' : 'error',
      text: res.message,
    });
  };

  const parsedWithdraw = Number(withdrawAmount.replace(/[^0-9]/g, '')) || 0;
  const withdrawFee = parsedWithdraw * FUNDING_CONSTANTS.withdrawalFeeRate;
  const netWithdraw = Math.max(0, parsedWithdraw - withdrawFee);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="investor-portal-title"
    >
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4">
          <div>
            <h2 id="investor-portal-title" className="text-lg font-bold text-slate-900">
              {isRegistered ? 'Crest Foam Investor Wallet' : 'Open Crest Foam Investor Account'}
            </h2>
            <p className="text-xs text-slate-500">
              {isRegistered
                ? `${investorName} · ${investorPhone}`
                : 'New accounts receive an instant 3,000 UGX welcome bonus'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close investor portal"
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-6">
          {!isRegistered ? (
            <form onSubmit={handleRegisterSubmit} className="space-y-5">
              <div className="rounded-xl border border-sky-200 bg-sky-50 p-4 text-sm text-sky-950">
                <div className="flex items-center justify-between">
                  <span className="font-semibold">Welcome Bonus</span>
                  <span className="font-mono font-bold text-sky-700 tabular-nums">
                    +3,000 UGX
                  </span>
                </div>
                <p className="mt-1 text-xs text-sky-800">
                  Minimum Deposit: 10,000 UGX · Check-in: 300 UGX · Referral Tier: 25-2-1
                </p>
              </div>

              <div>
                <label htmlFor="reg-name" className="block text-xs font-medium text-slate-700">
                  Username
                </label>
                <input
                  id="reg-name"
                  type="text"
                  required
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  placeholder="e.g., SarahN"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-sky-600 focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="reg-phone" className="block text-xs font-medium text-slate-700">
                  Mobile Money Number (MTN / Airtel)
                </label>
                <div className="mt-1.5 flex w-full overflow-hidden rounded-lg border border-slate-300 bg-white focus-within:border-sky-600">
                  <UgandaPhonePrefix compact />
                  <input
                    id="reg-phone"
                    type="tel"
                    required
                    value={phoneInput}
                    onChange={(e) => setPhoneInput(e.target.value)}
                    placeholder="7XXXXXXXX or 07XXXXXXXX"
                    className="w-full min-w-0 bg-transparent px-3 py-2.5 font-mono text-sm text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="reg-referral" className="block text-xs font-medium text-slate-700">
                  Partner Referral Code (Required · 25-2-1 Network)
                </label>
                <input
                  id="reg-referral"
                  type="text"
                  required
                  value={referralInput}
                  onChange={(e) => setReferralInput(e.target.value.toUpperCase().replace(/\s+/g, ''))}
                  placeholder="e.g., 7K9QFR2M"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 font-mono text-sm text-slate-900 focus:border-sky-600 focus:outline-none"
                />
              </div>

              {registerError && (
                <p className="text-xs font-medium text-rose-600">{registerError}</p>
              )}

              <div className="flex items-center justify-between gap-4 border-t border-slate-200 pt-5">
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <ShieldCheck className="h-4 w-4 text-sky-700" aria-hidden="true" />
                  <span>Safe & Reliable · Official Authorization</span>
                </div>
                <button
                  type="submit"
                  className="rounded-lg bg-sky-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-sky-700 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Claim 3,000 UGX & Register
                </button>
              </div>
            </form>
          ) : (
            <div className="space-y-6">
              {feedback && (
                <div
                  className={`flex items-center justify-between gap-3 rounded-lg border px-4 py-3 text-xs font-medium ${
                    feedback.kind === 'success'
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                      : 'border-rose-200 bg-rose-50 text-rose-900'
                  }`}
                >
                  <span>{feedback.text}</span>
                  <button
                    type="button"
                    onClick={() => setFeedback(null)}
                    className="text-current opacity-70 hover:opacity-100 cursor-pointer"
                  >
                    Dismiss
                  </button>
                </div>
              )}

              {/* Wallet Balance Strip */}
              <div className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-slate-900 p-5 text-white sm:flex-row sm:items-center">
                <div>
                  <p className="text-xs text-slate-400">Available UGX Balance</p>
                  <p className="mt-1 font-mono text-2xl font-bold tracking-tight text-white tabular-nums">
                    {formatUGX(balance)}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={checkedInToday}
                    onClick={() => {
                      onDailyCheckIn();
                      setFeedback({
                        kind: 'success',
                        text: 'Daily Check-in Bonus (+300 UGX) added to your wallet.',
                      });
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      checkedInToday
                        ? 'border border-slate-700 bg-slate-800 text-slate-400 cursor-not-allowed'
                        : 'bg-sky-600 text-white hover:bg-sky-500 cursor-pointer'
                    }`}
                  >
                    <CalendarCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    {checkedInToday ? 'Checked In Today' : 'Check-in +300 UGX'}
                  </button>
                </div>
              </div>

              {/* Action Tabs */}
              <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() => setWalletTab('overview')}
                  className={`flex-1 rounded-md px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    walletTab === 'overview'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Portfolio & Plans
                </button>
                <button
                  type="button"
                  onClick={() => setWalletTab('deposit')}
                  className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-md px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    walletTab === 'deposit'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <ArrowDownToLine className="h-3.5 w-3.5" aria-hidden="true" />
                  Deposit
                </button>
                <button
                  type="button"
                  onClick={() => setWalletTab('withdraw')}
                  className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-md px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    walletTab === 'withdraw'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <ArrowUpFromLine className="h-3.5 w-3.5" aria-hidden="true" />
                  Withdraw
                </button>
              </div>

              {walletTab === 'overview' && (
                <div className="space-y-6">
                  {/* Subscribe to VIP Plan */}
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                    <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                      <div className="flex-1">
                        <label
                          htmlFor="wallet-plan-select"
                          className="block text-xs font-medium text-slate-700"
                        >
                          Allocate Capital to Crest Foam Plan
                        </label>
                        <select
                          id="wallet-plan-select"
                          value={targetPlan.id}
                          onChange={(e) => setSelectedPlanId(e.target.value)}
                          className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-900"
                        >
                          {VIP_PLANS.map((plan) => (
                            <option key={plan.id} value={plan.id}>
                              {plan.level} · {plan.mattressLine} — Invest {formatUGX(plan.investAmount)} ({formatUGX(plan.dailyIncome)}/day)
                            </option>
                          ))}
                        </select>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleActivateClick(targetPlan)}
                        className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0 sm:self-end cursor-pointer"
                      >
                        Activate {targetPlan.level}
                      </button>
                    </div>
                  </div>

                  {/* Active Plans */}
                  <div>
                    <h3 className="text-xs font-semibold text-slate-900">
                      Active Mattress Production Allocations ({activeInvestments.length})
                    </h3>
                    {activeInvestments.length === 0 ? (
                      <p className="mt-2 rounded-lg border border-dashed border-slate-300 p-4 text-xs text-slate-500">
                        No active VIP allocations yet. Deposit at least 20,000 UGX and activate VIP 1 or higher to begin accruing 100-day daily income.
                      </p>
                    ) : (
                      <div className="mt-2 space-y-2.5">
                        {activeInvestments.map((inv) => (
                          <div
                            key={inv.id}
                            className="flex flex-col justify-between gap-3 rounded-lg border border-slate-200 p-3.5 sm:flex-row sm:items-center"
                          >
                            <div>
                              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                                <span>{inv.plan.level}</span>
                                <span aria-hidden="true" className="text-slate-300">·</span>
                                <span>{inv.plan.mattressLine}</span>
                              </div>
                              <p className="mt-0.5 font-mono text-xs text-slate-500 tabular-nums">
                                Day {inv.daysCompleted}/{inv.plan.cycleDays} · Daily {formatUGX(inv.plan.dailyIncome)}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                onCollectDailyYield(inv.id);
                                setFeedback({
                                  kind: 'success',
                                  text: `Collected ${formatUGX(inv.plan.dailyIncome)} from ${inv.plan.level}.`,
                                });
                              }}
                              className="inline-flex items-center gap-1.5 rounded-md bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-700 whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                              Collect Daily Income
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Recent Transactions */}
                  <div>
                    <h3 className="text-xs font-semibold text-slate-900">Recent Wallet Ledger</h3>
                    <div className="mt-2 divide-y divide-slate-100 rounded-lg border border-slate-200">
                      {transactions.slice(0, 5).map((tx) => (
                        <div
                          key={tx.id}
                          className="flex items-center justify-between px-3.5 py-2.5 text-xs"
                        >
                          <div>
                            <p className="font-medium text-slate-900">{tx.label}</p>
                            <p className="text-slate-500">{tx.timestamp}</p>
                          </div>
                          <span
                            className={`font-mono font-semibold tabular-nums ${
                              tx.amount >= 0 ? 'text-emerald-700' : 'text-slate-900'
                            }`}
                          >
                            {tx.amount >= 0 ? '+' : ''}
                            {formatUGX(tx.amount)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {walletTab === 'deposit' && (
                <form onSubmit={handleDepositSubmit} className="space-y-4">
                  <div>
                    <span className="block text-xs font-medium text-slate-700">
                      Mobile Money Channel
                    </span>
                    <div className="mt-1.5 grid grid-cols-2 gap-3">
                      {(['MTN MoMo', 'Airtel Money'] as const).map((net) => (
                        <button
                          key={net}
                          type="button"
                          onClick={() => setProvider(net)}
                          className={`rounded-lg border px-4 py-2.5 text-xs font-semibold transition-colors cursor-pointer ${
                            provider === net
                              ? 'border-sky-600 bg-sky-50 text-sky-900'
                              : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                          }`}
                        >
                          {net}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="wallet-deposit-amount"
                      className="block text-xs font-medium text-slate-700"
                    >
                      Deposit Amount (Minimum 20,000 UGX)
                    </label>
                    <input
                      id="wallet-deposit-amount"
                      type="text"
                      inputMode="numeric"
                      value={depositAmount}
                      onChange={(e) => setDepositAmount(e.target.value)}
                      className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 font-mono text-sm font-semibold text-slate-900 tabular-nums focus:border-sky-600 focus:outline-none"
                    />
                    <div className="mt-2.5 flex flex-wrap gap-2">
                      {[20000, 40000, 100000, 200000, 500000, 1000000].map((amt) => (
                        <button
                          key={amt}
                          type="button"
                          onClick={() => setDepositAmount(String(amt))}
                          className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-xs text-slate-700 hover:border-sky-600 hover:text-sky-700 tabular-nums cursor-pointer"
                        >
                          {amt.toLocaleString('en-US')}
                        </button>
                      ))}
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="w-full rounded-lg bg-sky-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-sky-700 cursor-pointer"
                  >
                    Confirm {provider} Deposit
                  </button>
                </form>
              )}

              {walletTab === 'withdraw' && (
                <form onSubmit={handleWithdrawSubmit} className="space-y-4">
                  <div>
                    <label
                      htmlFor="wallet-withdraw-amount"
                      className="block text-xs font-medium text-slate-700"
                    >
                      Withdrawal Amount (Minimum 3,000 UGX · 16% Fee · Max 2/day · Auto 9:00 AM – 9:00 PM)
                    </label>
                    <input
                      id="wallet-withdraw-amount"
                      type="text"
                      inputMode="numeric"
                      value={withdrawAmount}
                      onChange={(e) => setWithdrawAmount(e.target.value)}
                      className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 font-mono text-sm font-semibold text-slate-900 tabular-nums focus:border-sky-600 focus:outline-none"
                    />
                  </div>

                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs">
                    <div className="flex justify-between text-slate-600">
                      <span>Withdrawal Fee (16%)</span>
                      <span className="font-mono tabular-nums">− {formatUGX(withdrawFee)}</span>
                    </div>
                    <div className="mt-2 flex justify-between border-t border-slate-200 pt-2 font-semibold text-slate-900">
                      <span>Net Payout to {provider}</span>
                      <span className="font-mono text-emerald-700 tabular-nums">
                        {formatUGX(netWithdraw)}
                      </span>
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="w-full rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800 cursor-pointer"
                  >
                    Withdraw Automatically
                  </button>
                </form>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
