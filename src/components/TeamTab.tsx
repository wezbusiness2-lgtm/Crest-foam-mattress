import React, { useState } from 'react';
import {
  Calculator,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  FileSpreadsheet,
  MessageCircle,
  Users,
  Wallet,
} from 'lucide-react';
import {
  COMMISSION_LEVELS,
  OFFICIAL_WHATSAPP_CHANNEL_URL,
  OFFICIAL_WHATSAPP_GROUP_URL,
  formatUGX,
} from '../data/crestPlans';

export interface ReferralMember {
  id: string;
  name: string;
  level: 1 | 2 | 3;
  planLevel: string;
  commissionEarned: number;
  date: string;
  isActive?: boolean;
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
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const inviteUrl = `${origin}/?ref=${encodeURIComponent(inviteCode)}`;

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
        <p className="truncate font-mono text-sm font-bold text-sky-100">{inviteUrl}</p>
        <p className="mt-1.5 font-mono text-3xl font-extrabold tracking-wider tabular-nums">
          {inviteCode}
        </p>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex min-h-[46px] items-center gap-2 rounded-2xl bg-slate-900/85 px-5 text-sm font-extrabold text-white transition-colors hover:bg-slate-900 cursor-pointer"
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
            className="inline-flex min-h-[46px] items-center gap-2 rounded-2xl border border-white/25 bg-white/10 px-4 text-sm font-bold text-white transition-colors hover:bg-white/20 cursor-pointer"
          >
            Simulate L1 Partner (+25%)
          </button>
        </div>
      </div>

      {/* 3 Team KPI Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-sky-100 bg-white p-4 shadow-xs">
          <Users className="h-5 w-5 text-amber-600" aria-hidden="true" />
          <p className="mt-2 text-xs font-extrabold text-slate-600">Total referrals</p>
          <p className="mt-1 font-mono text-xl font-extrabold text-slate-900 tabular-nums">
            {referrals.length}
          </p>
        </div>

        <div className="rounded-2xl border border-sky-100 bg-white p-4 shadow-xs">
          <CheckCircle2 className="h-5 w-5 text-sky-600" aria-hidden="true" />
          <p className="mt-2 text-xs font-extrabold text-slate-600">Qualified</p>
          <p className="mt-1 font-mono text-xl font-extrabold text-slate-900 tabular-nums">
            {referrals.filter((r) => r.commissionEarned > 0 || r.isActive).length}
          </p>
        </div>

        <div className="rounded-2xl border border-sky-100 bg-white p-4 shadow-xs">
          <Wallet className="h-5 w-5 text-amber-700" aria-hidden="true" />
          <p className="mt-2 text-xs font-extrabold text-slate-600">Commissions earned</p>
          <p className="mt-1 font-mono text-xl font-extrabold text-slate-900 tabular-nums">
            {formatUGX(referralEarnings)}
          </p>
        </div>
      </div>

      {/* Commission Structure 25-2-1 */}
      <div>
        <div className="flex items-baseline justify-between">
          <h2 className="text-xl font-extrabold text-slate-900">Commission structure</h2>
          <span className="font-mono text-sm font-extrabold text-sky-700 tabular-nums">
            System: 25-2-1
          </span>
        </div>

        <div className="mt-3 grid grid-cols-3 gap-3">
          {COMMISSION_LEVELS.map((lvl) => (
            <div
              key={lvl.level}
              className="flex flex-col items-center rounded-2xl border border-sky-100 bg-white px-3 py-5 text-center shadow-xs"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-sky-600 font-mono text-sm font-extrabold text-white">
                L{lvl.level}
              </span>
              <p className="mt-3 font-mono text-3xl font-extrabold text-slate-900 tabular-nums">
                {lvl.ratePercent}%
              </p>
              <p className="mt-1 text-xs font-bold text-slate-600">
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
        <h2 className="text-xl font-extrabold text-slate-900">Your referrals</h2>
        {referrals.length === 0 ? (
          <div className="mt-3 rounded-2xl border border-sky-100 bg-white p-5 text-base font-bold text-slate-600 shadow-xs">
            No referrals yet. Share your link to invite your first member.
          </div>
        ) : (
          <div className="mt-3 divide-y divide-slate-100 rounded-2xl border border-sky-100 bg-white shadow-xs">
            {referrals.map((ref) => (
              <div
                key={ref.id}
                className="flex items-center justify-between px-4 py-4 text-sm"
              >
                <div>
                  <p className="font-extrabold text-slate-900">
                    {ref.name} · L{ref.level}
                  </p>
                  <p className="mt-0.5 text-xs font-bold text-slate-600">
                    Activated {ref.planLevel} · {ref.date}
                  </p>
                </div>
                <span className="font-mono text-base font-extrabold text-emerald-700 tabular-nums">
                  +{formatUGX(ref.commissionEarned)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Commission History */}
      <div>
        <h2 className="text-xl font-extrabold text-slate-900">Commission history</h2>
        <div className="mt-3 rounded-2xl border border-sky-100 bg-white p-5 text-sm font-bold text-slate-700 shadow-xs">
          {referrals.filter((r) => r.commissionEarned > 0).length === 0
            ? 'Commissions are credited only after a referred member deposits money and buys a mattress plan (welcome bonuses do not generate referral commissions).'
            : `Last credited: +${formatUGX(
                referrals.find((r) => r.commissionEarned > 0)!.commissionEarned
              )} (${referrals.find((r) => r.commissionEarned > 0)!.planLevel} · ${
              referrals.find((r) => r.commissionEarned > 0)!.level === 1
                ? '25%'
                : referrals.find((r) => r.commissionEarned > 0)!.level === 2
                ? '2%'
                : '1%'
              } partner rebate).`}
        </div>
      </div>

      {/* Official WhatsApp Group & Channel */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-emerald-200 bg-emerald-50/75 p-5 shadow-xs sm:flex-row sm:items-center">
        <div className="flex items-center gap-3.5">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white">
            <MessageCircle className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <p className="text-base font-extrabold text-slate-900">Official WhatsApp Group &amp; Channel</p>
            <p className="text-xs font-bold text-slate-600">
              Connect with Crest Foam investors and follow official channel announcements.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <a
            href={OFFICIAL_WHATSAPP_GROUP_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 text-xs font-extrabold text-white shadow-sm transition-colors hover:bg-emerald-700 whitespace-nowrap"
          >
            Join Group
            <ExternalLink className="h-4 w-4" aria-hidden="true" />
          </a>
          <a
            href={OFFICIAL_WHATSAPP_CHANNEL_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-emerald-600 bg-white px-4 text-xs font-extrabold text-emerald-800 shadow-xs transition-colors hover:bg-emerald-50 whitespace-nowrap"
          >
            Follow Channel
            <ExternalLink className="h-4 w-4" aria-hidden="true" />
          </a>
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
