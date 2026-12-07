import React, { useState } from 'react';
import { FileSpreadsheet, Search, ArrowUpRight } from 'lucide-react';
import {
  CORE_FUNDING_RULES,
  TierCategory,
  VIP_PLANS,
  VipPlan,
  formatUGX,
} from '../data/crestPlans';
import { MattressTierIcon } from './MattressArtwork';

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
      <div className="rounded-3xl border border-sky-100 bg-white p-4 shadow-xs sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-[11px] font-bold tracking-widest text-sky-700 uppercase">
              Crest Foam Mattress Plans · Daily Income at Midnight
            </p>
            <h2 className="mt-0.5 text-xl font-bold text-slate-900">
              VIP 1–10 Production Tiers
            </h2>
          </div>
          <button
            type="button"
            onClick={onOpenRateSheet}
            className="inline-flex min-h-[40px] items-center gap-1.5 self-start rounded-xl border border-sky-200 bg-sky-50 px-3.5 text-xs font-semibold text-sky-800 hover:bg-sky-100 cursor-pointer"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden="true" />
            Official Rate Sheet
          </button>
        </div>

        <div className="relative mt-4">
          <Search
            className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search VIP 1–10, mattress name, or UGX amount..."
            aria-label="Search mattress plans"
            className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 pr-4 pl-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-600 focus:bg-white focus:outline-none"
          />
        </div>

        <div className="mt-3 flex flex-wrap gap-1.5">
          {(
            [
              { key: 'all', label: 'All (10)' },
              { key: 'starter', label: 'VIP 1–4' },
              { key: 'growth', label: 'VIP 5–7' },
              { key: 'syndicate', label: 'VIP 8–10' },
            ] as const
          ).map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setCategory(item.key)}
              className={`min-h-[38px] rounded-xl px-3.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                category === item.key
                  ? 'bg-sky-600 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Plans Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
          No VIP mattress plans match &ldquo;{query}&rdquo;.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {filtered.map((plan) => {
            const canAfford = balance >= plan.investAmount;
            return (
              <article
                key={plan.id}
                className="flex flex-col justify-between rounded-3xl border border-sky-100 bg-white p-5 shadow-xs transition-colors hover:border-sky-300"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-mono text-xs font-bold text-sky-700">
                        {plan.level} · {plan.cycleDays} Days
                      </p>
                      <h3 className="mt-1 text-base font-bold text-slate-900">
                        {plan.mattressLine}
                      </h3>
                      <p className="mt-0.5 text-xs text-slate-500">{plan.densitySpec}</p>
                    </div>
                    <MattressTierIcon tierNumber={plan.tierNumber} />
                  </div>

                  <div className="mt-4 grid grid-cols-3 gap-2 rounded-2xl bg-slate-50 p-3 text-xs">
                    <div>
                      <p className="text-slate-500">Invest</p>
                      <p className="mt-0.5 font-mono font-bold text-slate-900 tabular-nums">
                        {formatUGX(plan.investAmount)}
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-500">Daily</p>
                      <p className="mt-0.5 font-mono font-bold text-sky-700 tabular-nums">
                        {formatUGX(plan.dailyIncome)}
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-500">Total (100d)</p>
                      <p className="mt-0.5 font-mono font-bold text-slate-900 tabular-nums">
                        {formatUGX(plan.totalIncome)}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => onOpenCalculator(plan)}
                    className="min-h-[44px] flex-1 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    Simulate
                  </button>
                  <button
                    type="button"
                    onClick={() => onInvestPlan(plan)}
                    className={`inline-flex min-h-[44px] flex-1 items-center justify-center gap-1 rounded-xl px-3 text-xs font-bold text-white transition-colors cursor-pointer ${
                      canAfford
                        ? 'bg-sky-600 hover:bg-sky-700'
                        : 'bg-slate-900 hover:bg-slate-800'
                    }`}
                  >
                    {canAfford ? 'Invest Now' : 'Fund & Invest'}
                    <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Core Funding Rules Summary Card */}
      <div className="rounded-3xl border border-sky-100 bg-white p-5 shadow-xs">
        <h3 className="text-base font-bold text-slate-900">Core Funding Rules</h3>
        <div className="mt-3 divide-y divide-slate-100">
          {CORE_FUNDING_RULES.map((rule) => (
            <div key={rule.id} className="flex items-center justify-between py-2.5 text-xs">
              <span className="font-medium text-slate-600">{rule.label}</span>
              <span className="font-mono font-bold text-sky-700 tabular-nums">{rule.value}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
