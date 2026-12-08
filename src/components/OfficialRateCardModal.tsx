import React from 'react';
import { Printer, ShieldCheck, CheckSquare, BadgeCheck, X } from 'lucide-react';
import { VIP_PLANS, CORE_FUNDING_RULES, formatNumber } from '../data/crestPlans';
import {
  MattressTierIcon,
  getMattressCardClasses,
  getMattressTheme,
} from './MattressArtwork';

interface OfficialRateCardModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function OfficialRateCardModal({ isOpen, onClose }: OfficialRateCardModalProps) {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="rate-card-title"
    >
      <div className="max-h-[92vh] w-full max-w-5xl overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4 print:hidden">
          <div>
            <h2 id="rate-card-title" className="text-base font-bold text-slate-900">
              Crest Foam Mattress — Official Investment Rate Sheet
            </h2>
            <p className="text-xs text-slate-500">
              Edited edition for Crest Foam Mattress Production Plans (10,000 – 5,000,000 UGX)
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-sky-700 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Printer className="h-3.5 w-3.5" aria-hidden="true" />
              Print Rate Sheet
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close rate sheet"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Printable Poster-Aligned Layout for Crest Foam Mattress */}
        <div className="bg-gradient-to-br from-sky-700 via-sky-600 to-sky-800 p-6 text-slate-900 sm:p-8">
          <div className="mb-6 flex flex-col justify-between gap-2 border-b border-white/20 pb-4 text-white sm:flex-row sm:items-end">
            <div>
              <p className="text-xs font-medium text-sky-100">Official Production & Yield Schedule</p>
              <h3 className="text-2xl font-extrabold tracking-tight">
                CREST FOAM MATTRESS INVESTMENT
              </h3>
            </div>
            <p className="font-mono text-xs text-sky-100 tabular-nums">
              UGX Currency · 100-Day Cycles
            </p>
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* Left Column: Core Funding Rules */}
            <div className="flex flex-col gap-3 lg:col-span-4">
              <div className="rounded-xl bg-white/95 p-5 shadow-sm">
                <h4 className="border-b border-slate-200 pb-2 text-center text-xl font-extrabold text-slate-900">
                  Core Funding Rules
                </h4>
                <ul className="mt-3 space-y-2.5 text-sm">
                  {CORE_FUNDING_RULES.slice(0, 5).map((rule) => (
                    <li key={rule.id} className="flex items-baseline justify-between gap-2">
                      <span className="font-bold text-slate-700">{rule.label}</span>
                      <span className="font-mono font-extrabold text-sky-700 tabular-nums">
                        {rule.value}
                      </span>
                    </li>
                  ))}
                  <li className="flex items-baseline justify-between gap-2">
                    <span className="font-bold text-slate-700">Daily Income Time</span>
                    <span className="font-mono font-extrabold text-sky-700 tabular-nums">
                      12:00 AM (Midnight)
                    </span>
                  </li>
                  <li className="flex items-baseline justify-between gap-2">
                    <span className="font-bold text-slate-700">Withdraw Eligibility</span>
                    <span className="font-mono font-extrabold text-sky-700 tabular-nums">
                      Active VIP Plan Required
                    </span>
                  </li>
                </ul>
              </div>

              <div className="rounded-xl bg-white/95 px-5 py-3.5 shadow-sm">
                <div className="flex items-center justify-between text-base">
                  <span className="font-extrabold text-slate-800">Daily Check-in Bonus</span>
                  <span className="font-mono font-extrabold text-rose-600 tabular-nums">300 UGX</span>
                </div>
              </div>

              <div className="rounded-xl bg-white/95 px-5 py-3.5 shadow-sm">
                <div className="flex items-center justify-between text-base">
                  <span className="font-extrabold text-slate-900">Referral Commission</span>
                  <span className="font-mono text-lg font-extrabold text-slate-900 tabular-nums">
                    25-2-1
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-600">
                  25% Level 1 · 2% Level 2 · 1% Level 3
                </p>
              </div>

              {/* Crest Foam Mattress Visual Replacement for Appliances */}
              <div className="rounded-xl bg-white/95 p-4 shadow-sm">
                <p className="text-xs font-semibold text-slate-700">
                  Crest Foam Mattress Product Backing
                </p>
                <div className="mt-3 flex items-center justify-between gap-2">
                  <MattressTierIcon planId="vip-starter-10k" tierNumber={0} size="sm" />
                  <MattressTierIcon planId="vip-4" tierNumber={4} size="sm" />
                  <MattressTierIcon planId="vip-7" tierNumber={7} size="sm" />
                  <MattressTierIcon planId="vip-10" tierNumber={10} size="sm" />
                </div>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3 text-[11px] font-semibold text-slate-700">
                  <span className="inline-flex items-center gap-1">
                    <CheckSquare className="h-3.5 w-3.5 text-sky-700" aria-hidden="true" />
                    Register Now
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <ShieldCheck className="h-3.5 w-3.5 text-sky-700" aria-hidden="true" />
                    Safe & Reliable
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <BadgeCheck className="h-3.5 w-3.5 text-sky-700" aria-hidden="true" />
                    Official Authorization
                  </span>
                </div>
              </div>
            </div>

            {/* Right Column: Complete VIP 1-10 Table */}
            <div className="overflow-hidden rounded-xl bg-white/95 shadow-sm lg:col-span-8">
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm sm:text-base">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-100 text-slate-900">
                      <th className="px-3.5 py-3 font-extrabold">VIP Level</th>
                      <th className="px-3.5 py-3 font-extrabold">Mattress Design &amp; Line</th>
                      <th className="px-3.5 py-3 text-right font-extrabold">Invest Amount</th>
                      <th className="px-3.5 py-3 text-center font-extrabold">Cycle</th>
                      <th className="px-3.5 py-3 text-right font-extrabold">Daily Income</th>
                      <th className="px-3.5 py-3 text-right font-extrabold">Total Income</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {VIP_PLANS.map((plan) => {
                      const theme = getMattressTheme(plan.id, plan.tierNumber);
                      const classes = getMattressCardClasses(plan.id, plan.tierNumber);
                      return (
                        <tr key={plan.id} className="hover:bg-sky-50/60">
                          <td className={`px-3.5 py-3 font-extrabold whitespace-nowrap ${classes.levelText}`}>
                            {plan.level}
                          </td>
                          <td className="px-3.5 py-3 text-slate-800 whitespace-nowrap">
                            <div className="flex items-center gap-2.5">
                              <MattressTierIcon planId={plan.id} tierNumber={plan.tierNumber} size="sm" />
                              <div>
                                <p className="font-extrabold text-slate-900">{plan.mattressLine}</p>
                                <span className={`inline-block rounded px-2 py-0.5 text-xs font-extrabold ${classes.badgeClasses}`}>
                                  {theme.colorName} · {theme.heightLabel}
                                </span>
                              </div>
                            </div>
                          </td>
                          <td className="px-3.5 py-3 text-right font-mono font-extrabold text-slate-900 tabular-nums whitespace-nowrap">
                            {formatNumber(plan.investAmount)}
                          </td>
                          <td className="px-3.5 py-3 text-center font-bold text-slate-700 whitespace-nowrap">
                            {plan.cycleDays} Days
                          </td>
                          <td className="px-3.5 py-3 text-right font-mono font-extrabold text-sky-700 tabular-nums whitespace-nowrap">
                            {formatNumber(plan.dailyIncome)}
                          </td>
                          <td className="px-3.5 py-3 text-right font-mono font-extrabold text-slate-900 tabular-nums whitespace-nowrap">
                            {formatNumber(plan.totalIncome)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
