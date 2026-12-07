import React, { useState } from 'react';
import { Check, Copy, Users, Wallet, CheckCircle2, FileSpreadsheet, Calculator } from 'lucide-react';
import { COMMISSION_LEVELS, formatUGX } from '../data/crestPlans';

export interface ReferralMember {
  id: string;
  name: string;
  level: 1 | 2 | 3;
  planLevel: string;
  commissionEarned: number;
  date: string;
}

interface TeamTabProps {
  inviteCode: string;
  referrals: ReferralMember[];
  referralEarnings: number;
  onSimulateReferral: () => void;
  onOpenRateSheet: () => void;
  onOpenCalculator: () => void;
}

export function TeamTab({
  inviteCode,
  referrals,
  referralEarnings,
  onSimulateReferral,
  onOpenRateSheet,
  onOpenCalculator,
}: TeamTabProps) {
  const [copied, setCopied] = useState(false);
  const inviteUrl = `https://crestfoam.ug/?ref=${inviteCode}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="space-y-6">
      {/* Referral Link & Invite Code Gradient Banner */}
      <div className="rounded-3xl bg-gradient-to-br from-sky-600 via-sky-600 to-sky-800 p-5 text-white shadow-lg shadow-sky-900/10 sm:p-6">
        <p className="truncate font-mono text-xs text-sky-100">{inviteUrl}</p>
        <p className="mt-1.5 font-mono text-2xl font-extrabold tracking-wider tabular-nums">
          {inviteCode}
        </p>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-2xl bg-slate-900/85 px-5 text-xs font-semibold text-white transition-colors hover:bg-slate-900 cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                Copied Link
              </>
            ) : (
              <>
                <Copy className="h-4 w-4" aria-hidden="true" />
                Copy link
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onSimulateReferral}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-2xl border border-white/25 bg-white/10 px-4 text-xs font-semibold text-white transition-colors hover:bg-white/20 cursor-pointer"
          >
            Simulate L1 Partner (+25%)
          </button>
        </div>
      </div>

      {/* 3 Team KPI Cards */}
      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-2xl border border-sky-100 bg-white p-3.5 shadow-xs sm:p-4">
          <Users className="h-4 w-4 text-amber-600" aria-hidden="true" />
          <p className="mt-2 text-[11px] font-medium text-slate-500">Total referrals</p>
          <p className="mt-1 font-mono text-lg font-extrabold text-slate-900 tabular-nums">
            {referrals.length}
          </p>
        </div>

        <div className="rounded-2xl border border-sky-100 bg-white p-3.5 shadow-xs sm:p-4">
          <CheckCircle2 className="h-4 w-4 text-sky-600" aria-hidden="true" />
          <p className="mt-2 text-[11px] font-medium text-slate-500">Qualified</p>
          <p className="mt-1 font-mono text-lg font-extrabold text-slate-900 tabular-nums">
            {referrals.length}
          </p>
        </div>

        <div className="rounded-2xl border border-sky-100 bg-white p-3.5 shadow-xs sm:p-4">
          <Wallet className="h-4 w-4 text-amber-700" aria-hidden="true" />
          <p className="mt-2 text-[11px] font-medium text-slate-500">Commissions earned</p>
          <p className="mt-1 font-mono text-base font-extrabold text-slate-900 tabular-nums sm:text-lg">
            {formatUGX(referralEarnings)}
          </p>
        </div>
      </div>

      {/* Commission Structure 25-2-1 */}
      <div>
        <div className="flex items-baseline justify-between">
          <h2 className="text-lg font-bold text-slate-900">Commission structure</h2>
          <span className="font-mono text-xs font-semibold text-sky-700 tabular-nums">
            System: 25-2-1
          </span>
        </div>

        <div className="mt-3 grid grid-cols-3 gap-3">
          {COMMISSION_LEVELS.map((lvl) => (
            <div
              key={lvl.level}
              className="flex flex-col items-center rounded-2xl border border-sky-100 bg-white px-3 py-5 text-center shadow-xs"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-sky-600 font-mono text-xs font-bold text-white">
                L{lvl.level}
              </span>
              <p className="mt-3 font-mono text-2xl font-extrabold text-slate-900 tabular-nums">
                {lvl.ratePercent}%
              </p>
              <p className="mt-1 text-[11px] font-medium text-slate-500">
                {lvl.level === 1
                  ? 'Direct referral'
                  : lvl.level === 2
                  ? 'Second level'
                  : 'Third level'}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Your Referrals */}
      <div>
        <h2 className="text-lg font-bold text-slate-900">Your referrals</h2>
        {referrals.length === 0 ? (
          <div className="mt-3 rounded-2xl border border-sky-100 bg-white p-5 text-sm text-slate-600 shadow-xs">
            No referrals yet. Share your link to invite your first member.
          </div>
        ) : (
          <div className="mt-3 divide-y divide-slate-100 rounded-2xl border border-sky-100 bg-white shadow-xs">
            {referrals.map((ref) => (
              <div
                key={ref.id}
                className="flex items-center justify-between px-4 py-3.5 text-xs"
              >
                <div>
                  <p className="font-semibold text-slate-900">
                    {ref.name} · L{ref.level}
                  </p>
                  <p className="mt-0.5 text-slate-500">
                    Activated {ref.planLevel} · {ref.date}
                  </p>
                </div>
                <span className="font-mono font-bold text-emerald-700 tabular-nums">
                  +{formatUGX(ref.commissionEarned)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Commission History */}
      <div>
        <h2 className="text-lg font-bold text-slate-900">Commission history</h2>
        <div className="mt-3 rounded-2xl border border-sky-100 bg-white p-5 text-sm text-slate-600 shadow-xs">
          {referrals.length === 0
            ? 'Commissions are credited after a referred member’s first successful deposit.'
            : `Last credited: +${formatUGX(
                referrals[0].commissionEarned
              )} (${referrals[0].planLevel} · ${
              referrals[0].level === 1
                ? '25%'
                : referrals[0].level === 2
                ? '2%'
                : '1%'
              } partner rebate).`}
        </div>
      </div>

      {/* Floating Quick Tools Row matching Screenshot 4 */}
      <div className="flex items-center justify-center gap-4 pt-2">
        <button
          type="button"
          onClick={onOpenCalculator}
          aria-label="Open Yield & 25-2-1 Calculator"
          title="Yield & Commission Calculator"
          className="flex h-12 w-12 items-center justify-center rounded-full border border-sky-200 bg-white text-sky-600 shadow-md transition-transform hover:scale-105 cursor-pointer"
        >
          <Calculator className="h-5 w-5" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={onOpenRateSheet}
          aria-label="Open Official VIP 1-10 Rate Sheet"
          title="Official VIP 1–10 Rate Sheet"
          className="flex h-12 w-12 items-center justify-center rounded-full border border-sky-200 bg-sky-600 text-white shadow-md transition-transform hover:scale-105 cursor-pointer"
        >
          <FileSpreadsheet className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
