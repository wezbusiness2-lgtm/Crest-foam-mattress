import React, { useMemo, useState } from 'react';
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  ReceiptText,
  Users,
} from 'lucide-react';
import { formatUGX } from '../data/crestPlans';
import { WalletTransaction } from './InvestorAccountModal';

type TransactionFilter = 'all' | 'referral' | 'deposit' | 'withdraw';

interface TransactionHistoryTableProps {
  transactions: WalletTransaction[];
  compact?: boolean;
}

export function isReferralTransaction(tx: WalletTransaction): boolean {
  if (tx.type === 'referral') return true;
  if (tx.type === 'bonus' && tx.label.toLowerCase().includes('referral')) return true;
  return false;
}

function getVerificationState(tx: WalletTransaction): 'pending' | 'verified' | 'rejected' {
  if (tx.verificationState) return tx.verificationState;
  const s = (tx.status || '').toLowerCase();
  if (s.includes('pending')) return 'pending';
  if (s.includes('reject')) return 'rejected';
  return 'verified';
}

function getTransactionMeta(tx: WalletTransaction): {
  categoryLabel: string;
  statusLabel: string;
  rowClass: string;
  typeTextClass: string;
  amountTextClass: string;
  statusBadgeClass: string;
  isSuccessfulWithdraw: boolean;
  verificationState: 'pending' | 'verified' | 'rejected';
} {
  const verificationState = getVerificationState(tx);

  const categoryLabel =
    tx.type === 'withdraw'
      ? 'Withdraw'
      : tx.type === 'deposit'
      ? 'Deposit'
      : isReferralTransaction(tx)
      ? 'Referral Bonus'
      : tx.type === 'yield'
      ? 'Daily Yield'
      : tx.type === 'checkin'
      ? 'Check-in'
      : tx.type === 'invest'
      ? 'Mattress Plan'
      : 'Account Bonus';

  if (verificationState === 'pending') {
    return {
      categoryLabel,
      statusLabel: tx.status || 'Pending Admin Verification',
      rowClass: 'bg-amber-50/75 hover:bg-amber-100/60',
      typeTextClass: 'text-amber-950',
      amountTextClass: 'text-amber-900',
      statusBadgeClass: 'border border-amber-300 bg-amber-100 text-amber-950',
      isSuccessfulWithdraw: false,
      verificationState,
    };
  }

  if (verificationState === 'rejected') {
    return {
      categoryLabel,
      statusLabel: tx.status || 'Rejected by Admin',
      rowClass: 'bg-rose-50/75 hover:bg-rose-100/60',
      typeTextClass: 'text-rose-950',
      amountTextClass: 'text-rose-800',
      statusBadgeClass: 'border border-rose-300 bg-rose-100 text-rose-900',
      isSuccessfulWithdraw: false,
      verificationState,
    };
  }

  if (tx.type === 'withdraw') {
    return {
      categoryLabel,
      statusLabel: tx.status || 'Successful Withdraw',
      rowClass: 'bg-emerald-50/90 hover:bg-emerald-100/75',
      typeTextClass: 'text-emerald-950',
      amountTextClass: 'text-emerald-800',
      statusBadgeClass: 'bg-emerald-600 text-white shadow-xs',
      isSuccessfulWithdraw: true,
      verificationState,
    };
  }

  if (tx.type === 'deposit') {
    return {
      categoryLabel,
      statusLabel: tx.status || 'Deposit Verified',
      rowClass: 'bg-sky-50/55 hover:bg-sky-50',
      typeTextClass: 'text-sky-950',
      amountTextClass: 'text-sky-700',
      statusBadgeClass: 'border border-sky-200 bg-sky-100 text-sky-900',
      isSuccessfulWithdraw: false,
      verificationState,
    };
  }

  if (isReferralTransaction(tx)) {
    return {
      categoryLabel,
      statusLabel: tx.status || 'Credited After Purchase',
      rowClass: 'bg-violet-50/55 hover:bg-violet-50',
      typeTextClass: 'text-violet-950',
      amountTextClass: 'text-violet-700',
      statusBadgeClass: 'border border-violet-200 bg-violet-100 text-violet-900',
      isSuccessfulWithdraw: false,
      verificationState,
    };
  }

  if (tx.type === 'yield' || tx.type === 'checkin') {
    return {
      categoryLabel,
      statusLabel: tx.status || 'Credited Automatically',
      rowClass: 'bg-white hover:bg-slate-50',
      typeTextClass: 'text-slate-900',
      amountTextClass: 'text-slate-900',
      statusBadgeClass: 'border border-amber-200 bg-amber-50 text-amber-900',
      isSuccessfulWithdraw: false,
      verificationState,
    };
  }

  return {
    categoryLabel,
    statusLabel: tx.status || 'Verified by Admin',
    rowClass: 'bg-white hover:bg-slate-50',
    typeTextClass: 'text-slate-900',
    amountTextClass: 'text-slate-900',
    statusBadgeClass: 'border border-slate-200 bg-slate-100 text-slate-800',
    isSuccessfulWithdraw: false,
    verificationState,
  };
}

export function TransactionHistoryTable({
  transactions,
  compact = false,
}: TransactionHistoryTableProps) {
  const [filter, setFilter] = useState<TransactionFilter>('all');

  const summary = useMemo(() => {
    let referralTotal = 0;
    let referralCount = 0;
    let depositTotal = 0;
    let depositCount = 0;
    let withdrawTotal = 0;
    let withdrawCount = 0;
    let pendingCount = 0;

    for (const tx of transactions) {
      const state = getVerificationState(tx);
      if (state === 'pending') pendingCount += 1;

      if (isReferralTransaction(tx)) {
        if (state === 'verified') referralTotal += Math.max(0, tx.amount);
        referralCount += 1;
      } else if (tx.type === 'deposit') {
        if (state === 'verified') depositTotal += Math.max(0, tx.amount);
        depositCount += 1;
      } else if (tx.type === 'withdraw') {
        if (state === 'verified') withdrawTotal += Math.abs(tx.amount);
        withdrawCount += 1;
      }
    }

    return {
      referralTotal,
      referralCount,
      depositTotal,
      depositCount,
      withdrawTotal,
      withdrawCount,
      pendingCount,
    };
  }, [transactions]);

  const filteredTransactions = useMemo(() => {
    if (filter === 'all') return transactions;
    if (filter === 'referral') return transactions.filter(isReferralTransaction);
    if (filter === 'deposit') return transactions.filter((tx) => tx.type === 'deposit');
    return transactions.filter((tx) => tx.type === 'withdraw');
  }, [transactions, filter]);

  const filterTabs: Array<{ id: TransactionFilter; label: string; count: number }> = [
    { id: 'all', label: 'All Transactions', count: transactions.length },
    { id: 'referral', label: 'Referral Bonuses', count: summary.referralCount },
    { id: 'deposit', label: 'Deposits', count: summary.depositCount },
    { id: 'withdraw', label: 'Withdrawals', count: summary.withdrawCount },
  ];

  return (
    <section
      aria-label="Transaction History"
      className={
        compact
          ? 'space-y-4'
          : 'rounded-3xl border border-sky-100 bg-white p-5 shadow-xs sm:p-6'
      }
    >
      {/* Header & Filter Controls */}
      <div className="flex flex-col justify-between gap-4 border-b border-slate-100 pb-4 lg:flex-row lg:items-center">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-700">
            <ReceiptText className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-lg font-extrabold text-slate-900">Transactions History</h2>
            <p className="text-xs font-bold text-slate-600">
              Daily check-ins, daily returns, and referral bonuses after purchase process automatically. Deposits and withdrawals (9:00 AM – 9:00 PM EAT) require Admin review and approval.
            </p>
          </div>
        </div>

        <div
          role="tablist"
          aria-label="Filter transactions by category"
          className="flex flex-wrap items-center gap-1.5 rounded-xl bg-slate-100 p-1"
        >
          {filterTabs.map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilter(tab.id)}
                className={`min-h-[40px] rounded-lg px-3.5 text-xs font-extrabold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? tab.id === 'withdraw'
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-700 hover:text-slate-900'
                }`}
              >
                {tab.label} ({tab.count})
              </button>
            );
          })}
        </div>
      </div>

      {/* Category Totals Strip */}
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="flex items-center justify-between rounded-2xl border border-violet-200 bg-violet-50/70 px-4 py-3">
          <div>
            <p className="text-xs font-extrabold text-violet-900">Referral Bonuses</p>
            <p className="mt-0.5 font-mono text-base font-extrabold text-violet-700 tabular-nums">
              {formatUGX(summary.referralTotal)}
            </p>
          </div>
          <Users className="h-5 w-5 text-violet-700" aria-hidden="true" />
        </div>

        <div className="flex items-center justify-between rounded-2xl border border-sky-200 bg-sky-50/70 px-4 py-3">
          <div>
            <p className="text-xs font-extrabold text-sky-900">Total Deposits</p>
            <p className="mt-0.5 font-mono text-base font-extrabold text-sky-700 tabular-nums">
              {formatUGX(summary.depositTotal)}
            </p>
          </div>
          <ArrowDownToLine className="h-5 w-5 text-sky-700" aria-hidden="true" />
        </div>

        <div className="flex items-center justify-between rounded-2xl border border-emerald-300 bg-emerald-50 px-4 py-3">
          <div>
            <p className="text-xs font-extrabold text-emerald-950">Successful Withdraws</p>
            <p className="mt-0.5 font-mono text-base font-extrabold text-emerald-800 tabular-nums">
              {formatUGX(summary.withdrawTotal)}
            </p>
          </div>
          <ArrowUpFromLine className="h-5 w-5 text-emerald-700" aria-hidden="true" />
        </div>
      </div>

      {/* Columnar Ledger Table */}
      <div className="mt-4 overflow-x-auto rounded-2xl border border-slate-200">
        {filteredTransactions.length === 0 ? (
          <div className="p-8 text-center">
            <p className="text-sm font-extrabold text-slate-800">
              No{' '}
              {filter === 'all'
                ? 'transactions'
                : filter === 'referral'
                ? 'referral bonuses'
                : filter === 'deposit'
                ? 'deposits'
                : 'withdrawals'}{' '}
              recorded yet.
            </p>
            <p className="mt-1 text-xs font-bold text-slate-600">
              Your deposits, withdrawals, daily returns, and referral bonuses will appear here.
            </p>
          </div>
        ) : (
          <table className="w-full min-w-[600px] border-collapse text-left">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-extrabold tracking-wide text-slate-700 uppercase">
                <th scope="col" className="px-4 py-3.5">
                  Category
                </th>
                <th scope="col" className="px-4 py-3.5">
                  Details &amp; Number
                </th>
                <th scope="col" className="px-4 py-3.5">
                  Date &amp; Time
                </th>
                <th scope="col" className="px-4 py-3.5 text-right">
                  Amount (UGX)
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/80 text-sm">
              {filteredTransactions.map((tx) => {
                const meta = getTransactionMeta(tx);
                return (
                  <tr key={tx.id} className={`transition-colors ${meta.rowClass}`}>
                    <td className="px-4 py-3.5 align-middle whitespace-nowrap">
                      <span className={`text-sm font-extrabold ${meta.typeTextClass}`}>
                        {meta.categoryLabel}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 align-middle">
                      <p className="font-extrabold text-slate-900">{tx.label}</p>
                      {(tx.channel || tx.submittedPhone) && (
                        <p className="mt-0.5 font-mono text-xs font-bold text-slate-600">
                          {tx.type === 'withdraw'
                            ? [
                                tx.channel,
                                tx.submittedPhone ? `Bound Account: ${tx.submittedPhone}` : null,
                              ]
                                .filter(Boolean)
                                .join(' · ')
                            : [
                                tx.channel,
                                tx.submittedPhone ? `Phone: ${tx.submittedPhone}` : null,
                              ]
                                .filter(Boolean)
                                .join(' · ')}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3.5 align-middle font-mono text-xs font-bold text-slate-700 tabular-nums whitespace-nowrap">
                      {tx.timestamp}
                    </td>
                    <td
                      className={`px-4 py-3.5 text-right align-middle font-mono text-base font-extrabold tabular-nums whitespace-nowrap ${meta.amountTextClass}`}
                    >
                      {tx.amount > 0 ? `+${formatUGX(tx.amount)}` : formatUGX(tx.amount)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
}
