import React, { useState } from 'react';
import { FileSpreadsheet, Search, ArrowUpRight } from 'lucide-react';
import {
  CORE_FUNDING_RULES,
  TierCategory,
  VIP_PLANS,
  VipPlan,
  formatUGX,
} from '../data/crestPlans';
import {
  MattressTierIcon,
  getMattressCardClasses,
  getMattressTheme,
} from './MattressArtwork';

interface ExplorePlansTabProps {
  balance: number;
  onInvestPlan: (plan: VipPlan) => void;
  onOpenCalculator: (plan: VipPlan) => void;
  onOpenRateSheet: () => void;
}

export function ExplorePlansTab({
  balance,
  onInvestPlan,
  onOpenCalculator,
  onOpenRateSheet,
}: ExplorePlansTabProps) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<'all' | TierCategory>('all');

  const filtered = VIP_PLANS.filter((plan) => {
    const matchesCat = category === 'all' || plan.category === category;
    const q = query.trim().toLowerCase();
    const matchesQuery =
      !q ||
      plan.level.toLowerCase().includes(q) ||
      plan.mattressLine.toLowerCase().includes(q) ||
      String(plan.investAmount).includes(q);
    return matchesCat && matchesQuery;
  });

  return (
    <div className="space-y-6">
      {/* Search & Filter Header */}
      <div className="rounded-3xl border border-sky-100 bg-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-extrabold tracking-wider text-sky-700 uppercase">
              Crest Foam Mattress Plans · Daily Income at Midnight
            </p>
            <h2 className="mt-1 text-2xl font-extrabold text-slate-900 sm:text-3xl">
              Mattress Production Tiers
            </h2>
          </div>
          <button
            type="button"
            onClick={onOpenRateSheet}
            className="inline-flex min-h-[44px] items-center gap-2 self-start rounded-xl border border-sky-200 bg-sky-50 px-4 text-sm font-extrabold text-sky-800 hover:bg-sky-100 cursor-pointer"
          >
            <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
            Official Rate Sheet
          </button>
        </div>

        <div className="relative mt-4">
          <Search
            className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-500"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search Starter, VIP 1–10, mattress name, or UGX amount..."
            aria-label="Search mattress plans"
            className="min-h-[48px] w-full rounded-xl border border-slate-200 bg-slate-50 pr-4 pl-10 text-base font-bold text-slate-900 placeholder:font-semibold placeholder:text-slate-400 focus:border-sky-600 focus:bg-white focus:outline-none"
          />
        </div>

        <div className="mt-3.5 flex flex-wrap gap-2">
          {(
            [
              { key: 'all', label: `All (${VIP_PLANS.length})` },
              { key: 'starter', label: '10K – 150K' },
              { key: 'growth', label: 'VIP 5–7' },
              { key: 'syndicate', label: 'VIP 8–10' },
            ] as const
          ).map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setCategory(item.key)}
              className={`min-h-[42px] rounded-xl px-4 text-sm font-extrabold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                category === item.key
                  ? 'bg-sky-600 text-white'
                  : 'bg-slate-100 text-slate-800 hover:bg-slate-200'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Plans Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-8 text-center text-base font-extrabold text-slate-600">
          No VIP mattress plans match &ldquo;{query}&rdquo;.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {filtered.map((plan) => {
            const canAfford = balance >= plan.investAmount;
            const theme = getMattressTheme(plan.id, plan.tierNumber);
            const classes = getMattressCardClasses(plan.id, plan.tierNumber);
            return (
              <article
                key={plan.id}
                className={`flex flex-col justify-between overflow-hidden rounded-3xl border-2 bg-white p-5 shadow-xs transition-colors ${classes.cardBorder}`}
              >
                <div>
                  <div className={`flex items-center justify-between gap-3 rounded-2xl p-4 ${classes.stripBg}`}>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`font-mono text-base font-extrabold ${classes.levelText}`}>
                          {plan.level}
                        </span>
                        <span className={`rounded-md px-2.5 py-0.5 text-xs font-extrabold ${classes.badgeClasses}`}>
                          {theme.colorName} · {theme.heightLabel}
                        </span>
                      </div>
                      <h3 className="mt-1.5 text-xl font-extrabold leading-snug text-slate-900">
                        {plan.mattressLine}
                      </h3>
                      <p className="mt-1 text-sm font-bold text-slate-700">{plan.densitySpec}</p>
                    </div>
                    <MattressTierIcon
                      planId={plan.id}
                      tierNumber={plan.tierNumber}
                      size="lg"
                    />
                  </div>

                  {/* Clean Spacious Price & Yield Rows */}
                  <div className="mt-4 divide-y divide-slate-200/80 rounded-2xl bg-slate-50 px-4 py-1.5">
                    <div className="flex items-center justify-between gap-3 py-2.5">
                      <span className="text-sm font-extrabold text-slate-600">Invest Price</span>
                      <span className="font-mono text-lg font-extrabold text-slate-900 tabular-nums sm:text-xl">
                        {formatUGX(plan.investAmount)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-3 py-2.5">
                      <span className="text-sm font-extrabold text-slate-600">Daily Income</span>
                      <span className={`font-mono text-lg font-extrabold tabular-nums sm:text-xl ${classes.levelText}`}>
                        {formatUGX(plan.dailyIncome)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-3 py-2.5">
                      <span className="text-sm font-extrabold text-slate-600">Total (100 Days)</span>
                      <span className="font-mono text-lg font-extrabold text-slate-900 tabular-nums sm:text-xl">
                        {formatUGX(plan.totalIncome)}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => onOpenCalculator(plan)}
                    className="min-h-[50px] flex-1 rounded-xl border-2 border-slate-200 bg-white px-4 text-base font-extrabold text-slate-800 hover:bg-slate-50 cursor-pointer"
                  >
                    Simulate
                  </button>
                  <button
                    type="button"
                    onClick={() => onInvestPlan(plan)}
                    className={`inline-flex min-h-[50px] flex-1 items-center justify-center gap-1.5 rounded-xl px-4 text-base font-extrabold text-white transition-colors cursor-pointer ${
                      canAfford
                        ? classes.buttonBg
                        : 'bg-slate-900 hover:bg-slate-800'
                    }`}
                  >
                    {canAfford ? 'Invest Now' : 'Fund & Invest'}
                    <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Core Funding Rules Summary Card */}
      <div className="rounded-3xl border border-sky-100 bg-white p-5 shadow-xs sm:p-6">
        <h3 className="text-xl font-extrabold text-slate-900">Core Funding Rules</h3>
        <div className="mt-3 divide-y divide-slate-100">
          {CORE_FUNDING_RULES.map((rule) => (
            <div key={rule.id} className="flex items-center justify-between gap-3 py-3 text-sm sm:text-base">
              <span className="font-bold text-slate-700">{rule.label}</span>
              <span className="font-mono font-extrabold text-sky-700 tabular-nums">{rule.value}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
