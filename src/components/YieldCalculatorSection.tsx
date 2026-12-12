import React, { useState } from 'react';
import { ArrowUpRight, Calculator, Users, Wallet } from 'lucide-react';
import {
  VIP_PLANS,
  FUNDING_CONSTANTS,
  VipPlan,
  formatUGX,
} from '../data/crestPlans';
import { MattressTierIcon, getMattressTheme } from './MattressArtwork';

interface YieldCalculatorSectionProps {
  selectedPlan: VipPlan;
  onSelectPlan: (plan: VipPlan) => void;
  onInvestPlan: (plan: VipPlan) => void;
}

export function YieldCalculatorSection({
  selectedPlan,
  onSelectPlan,
  onInvestPlan,
}: YieldCalculatorSectionProps) {
  const [activeTab, setActiveTab] = useState<'yield' | 'commission' | 'withdrawal'>('yield');
  const [units, setUnits] = useState<number>(1);

  // Commission simulator state
  const [l1Count, setL1Count] = useState<number>(3);
  const [l2Count, setL2Count] = useState<number>(5);
  const [l3Count, setL3Count] = useState<number>(8);
  const [referralPlanId, setReferralPlanId] = useState<string>('vip-4');

  // Withdrawal calculator state
  const [withdrawInput, setWithdrawInput] = useState<string>('50000');

  const referralPlan = VIP_PLANS.find((p) => p.id === referralPlanId) ?? VIP_PLANS[3];
  const l1Earned = l1Count * referralPlan.investAmount * FUNDING_CONSTANTS.level1CommissionRate;
  const l2Earned = l2Count * referralPlan.investAmount * FUNDING_CONSTANTS.level2CommissionRate;
  const l3Earned = l3Count * referralPlan.investAmount * FUNDING_CONSTANTS.level3CommissionRate;
  const totalReferralEarned = l1Earned + l2Earned + l3Earned;

  const parsedWithdraw = Number(withdrawInput.replace(/[^0-9]/g, '')) || 0;
  const isWithdrawValid = parsedWithdraw >= FUNDING_CONSTANTS.minWithdrawal;
  const withdrawFee = parsedWithdraw * FUNDING_CONSTANTS.withdrawalFeeRate;
  const netWithdraw = Math.max(0, parsedWithdraw - withdrawFee);

  const totalInvest = selectedPlan.investAmount * units;
  const dailyYield = selectedPlan.dailyIncome * units;
  const totalYield = selectedPlan.totalIncome * units;
  const netAfterFee = totalYield * (1 - FUNDING_CONSTANTS.withdrawalFeeRate);
  const breakEvenDays = Math.ceil(totalInvest / dailyYield);

  return (
    <section id="calculator" className="bg-white py-8 sm:py-12">
      <div className="mx-auto max-w-[1160px] px-5 sm:px-8">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <p className="text-xs font-medium text-sky-700">Interactive Financial Modeling</p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl [text-wrap:balance]">
              Calculate mattress yield, team rebates, and net payout
            </h2>
            <p className="mt-3 text-base text-slate-600">
              Inspect exact UGX returns across 100-day Crest Foam production cycles credited at
              midnight, model 25-2-1 referral earnings, or verify net payouts (9:00 AM – 9:00 PM).
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Calculator modes"
            className="inline-flex items-center gap-1 self-start rounded-lg border border-slate-200 bg-slate-100 p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'yield'}
              onClick={() => setActiveTab('yield')}
              className={`inline-flex items-center gap-2 rounded-md px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'yield'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Calculator className="h-3.5 w-3.5" aria-hidden="true" />
              VIP Yield
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'commission'}
              onClick={() => setActiveTab('commission')}
              className={`inline-flex items-center gap-2 rounded-md px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'commission'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Users className="h-3.5 w-3.5" aria-hidden="true" />
              25-2-1 Rebates
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'withdrawal'}
              onClick={() => setActiveTab('withdrawal')}
              className={`inline-flex items-center gap-2 rounded-md px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'withdrawal'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Wallet className="h-3.5 w-3.5" aria-hidden="true" />
              Net Payout
            </button>
          </div>
        </div>

        {activeTab === 'yield' && (
          <div className="mt-10 grid grid-cols-1 gap-8 lg:grid-cols-12">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-6 sm:p-8 lg:col-span-6">
              <div className="flex items-center justify-between border-b border-slate-200 pb-4">
                <span className="text-sm font-semibold text-slate-900">
                  Configure Production Allocation
                </span>
                <span className="font-mono text-xs text-slate-500 tabular-nums">
                  Cycle: 100 Days
                </span>
              </div>

              <div className="mt-6 space-y-6">
                <div>
                  <label
                    htmlFor="vip-tier-select"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Select Crest Foam VIP Level
                  </label>
                  <select
                    id="vip-tier-select"
                    value={selectedPlan.id}
                    onChange={(e) => {
                      const next = VIP_PLANS.find((p) => p.id === e.target.value);
                      if (next) onSelectPlan(next);
                    }}
                    className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-900 focus:border-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-600/20"
                  >
                    {VIP_PLANS.map((plan) => (
                      <option key={plan.id} value={plan.id}>
                        {plan.level} — {plan.mattressLine} ({formatUGX(plan.investAmount)})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="units-range"
                      className="text-xs font-medium text-slate-700"
                    >
                      Allocation Units
                    </label>
                    <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                      {units} {units === 1 ? 'Unit' : 'Units'}
                    </span>
                  </div>
                  <input
                    id="units-range"
                    type="range"
                    min={1}
                    max={10}
                    value={units}
                    onChange={(e) => setUnits(Number(e.target.value))}
                    className="crest-range mt-3 w-full cursor-pointer"
                  />
                  <div className="mt-2 flex justify-between font-mono text-xs text-slate-500 tabular-nums">
                    <span>1 unit</span>
                    <span>5 units</span>
                    <span>10 units</span>
                  </div>
                </div>

                <div className="border-t border-slate-200 pt-5 text-sm text-slate-600">
                  <div className="flex items-center justify-between">
                    <span>Backed Product Line</span>
                    <span className="font-medium text-slate-900">{selectedPlan.mattressLine}</span>
                  </div>
                  <div className="mt-2 flex items-center justify-between">
                    <span>Foam Density Specification</span>
                    <span className="font-mono text-xs text-slate-700 tabular-nums">
                      {selectedPlan.densitySpec}
                    </span>
                  </div>
                  <div className="mt-2 flex items-center justify-between">
                    <span>Capital Recovery Horizon</span>
                    <span className="font-mono text-xs font-semibold text-sky-700 tabular-nums">
                      Day {breakEvenDays} of 100
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-900 p-6 text-white sm:p-8 lg:col-span-6">
              <div>
                <div className="flex items-center justify-between gap-4 border-b border-slate-800 pb-4">
                  <div>
                    <span className="text-sm font-medium text-slate-300">
                      {selectedPlan.level} Projected Return Summary
                    </span>
                    <p className="mt-1 font-mono text-xs text-sky-400 tabular-nums">
                      {getMattressTheme(selectedPlan.id, selectedPlan.tierNumber).colorName} ·{' '}
                      {getMattressTheme(selectedPlan.id, selectedPlan.tierNumber).heightLabel} ·{' '}
                      {selectedPlan.cycleDays}-Day Contract
                    </p>
                  </div>
                  <div className="rounded-xl bg-white/95 px-2.5 py-1.5">
                    <MattressTierIcon
                      planId={selectedPlan.id}
                      tierNumber={selectedPlan.tierNumber}
                      size="md"
                    />
                  </div>
                </div>

                <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2">
                  <div>
                    <p className="text-sm font-bold text-slate-300">Invest Amount</p>
                    <p className="mt-1 font-mono text-2xl font-extrabold tracking-tight text-white tabular-nums sm:text-3xl">
                      {formatUGX(totalInvest)}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm font-bold text-slate-300">Daily Income</p>
                    <p className="mt-1 font-mono text-2xl font-extrabold tracking-tight text-sky-400 tabular-nums sm:text-3xl">
                      {formatUGX(dailyYield)}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm font-bold text-slate-300">Gross 100-Day Income</p>
                    <p className="mt-1 font-mono text-xl font-extrabold text-white tabular-nums sm:text-2xl">
                      {formatUGX(totalYield)}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm font-bold text-slate-300">Net After 16% Withdrawal Fee</p>
                    <p className="mt-1 font-mono text-xl font-extrabold text-emerald-400 tabular-nums sm:text-2xl">
                      {formatUGX(netAfterFee)}
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-8 flex flex-col items-start justify-between gap-4 border-t border-slate-800 pt-6 sm:flex-row sm:items-center">
                <p className="text-xs text-slate-400">
                  Daily income credits at 12:00 AM midnight · 300 UGX daily check-in available.
                </p>
                <button
                  type="button"
                  onClick={() => onInvestPlan(selectedPlan)}
                  className="inline-flex items-center gap-2 rounded-lg bg-sky-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-sky-500 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Invest in {selectedPlan.level}
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'commission' && (
          <div className="mt-10 grid grid-cols-1 gap-8 lg:grid-cols-12">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-6 sm:p-8 lg:col-span-6">
              <div className="flex items-center justify-between border-b border-slate-200 pb-4">
                <span className="text-sm font-semibold text-slate-900">
                  25-2-1 Network Parameters
                </span>
                <span className="font-mono text-xs text-sky-700 tabular-nums">
                  25% · 2% · 1%
                </span>
              </div>

              <div className="mt-6 space-y-5">
                <div>
                  <label
                    htmlFor="referral-tier-select"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Average Partner Mattress Plan
                  </label>
                  <select
                    id="referral-tier-select"
                    value={referralPlanId}
                    onChange={(e) => setReferralPlanId(e.target.value)}
                    className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-900 focus:border-sky-600 focus:outline-none"
                  >
                    {VIP_PLANS.map((plan) => (
                      <option key={plan.id} value={plan.id}>
                        {plan.level} ({formatUGX(plan.investAmount)})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <label
                      htmlFor="l1-partners"
                      className="block text-xs font-medium text-slate-700"
                    >
                      Level 1 (25%)
                    </label>
                    <input
                      id="l1-partners"
                      type="number"
                      min={0}
                      max={500}
                      value={l1Count}
                      onChange={(e) => setL1Count(Math.max(0, Number(e.target.value) || 0))}
                      className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 tabular-nums focus:border-sky-600 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="l2-partners"
                      className="block text-xs font-medium text-slate-700"
                    >
                      Level 2 (2%)
                    </label>
                    <input
                      id="l2-partners"
                      type="number"
                      min={0}
                      max={500}
                      value={l2Count}
                      onChange={(e) => setL2Count(Math.max(0, Number(e.target.value) || 0))}
                      className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 tabular-nums focus:border-sky-600 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="l3-partners"
                      className="block text-xs font-medium text-slate-700"
                    >
                      Level 3 (1%)
                    </label>
                    <input
                      id="l3-partners"
                      type="number"
                      min={0}
                      max={500}
                      value={l3Count}
                      onChange={(e) => setL3Count(Math.max(0, Number(e.target.value) || 0))}
                      className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 tabular-nums focus:border-sky-600 focus:outline-none"
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-900 p-6 text-white sm:p-8 lg:col-span-6">
              <div>
                <p className="text-xs text-slate-400">Total Instant Distribution Commission</p>
                <p className="mt-2 font-mono text-3xl font-bold tracking-tight text-sky-400 tabular-nums">
                  {formatUGX(totalReferralEarned)}
                </p>

                <div className="mt-6 space-y-3 border-t border-slate-800 pt-5 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-300">
                      Level 1 Direct ({l1Count} × 25%)
                    </span>
                    <span className="font-mono font-semibold text-white tabular-nums">
                      {formatUGX(l1Earned)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-300">
                      Level 2 Network ({l2Count} × 2%)
                    </span>
                    <span className="font-mono font-semibold text-white tabular-nums">
                      {formatUGX(l2Earned)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-300">
                      Level 3 Extended ({l3Count} × 1%)
                    </span>
                    <span className="font-mono font-semibold text-white tabular-nums">
                      {formatUGX(l3Earned)}
                    </span>
                  </div>
                </div>
              </div>

              <p className="mt-6 border-t border-slate-800 pt-4 text-xs text-slate-400">
                Commissions credit immediately to your withdrawable UGX balance upon partner plan activation.
              </p>
            </div>
          </div>
        )}

        {activeTab === 'withdrawal' && (
          <div className="mt-10 grid grid-cols-1 gap-8 lg:grid-cols-12">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-6 sm:p-8 lg:col-span-6">
              <div className="flex items-center justify-between border-b border-slate-200 pb-4">
                <span className="text-sm font-semibold text-slate-900">
                  Mobile Money Withdrawal Estimator
                </span>
                <span className="font-mono text-xs text-slate-500 tabular-nums">
                  Min: 3,000 UGX
                </span>
              </div>

              <div className="mt-6">
                <label
                  htmlFor="withdraw-amount-input"
                  className="block text-xs font-medium text-slate-700"
                >
                  Requested Withdrawal Amount (UGX)
                </label>
                <input
                  id="withdraw-amount-input"
                  type="text"
                  inputMode="numeric"
                  value={withdrawInput}
                  onChange={(e) => setWithdrawInput(e.target.value)}
                  placeholder="Enter amount (min 3,000)"
                  className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-4 py-3 font-mono text-base font-semibold text-slate-900 tabular-nums focus:border-sky-600 focus:outline-none"
                />
                {!isWithdrawValid && (
                  <p className="mt-2 text-xs font-medium text-rose-600">
                    Minimum withdrawal is 3,000 UGX per transaction.
                  </p>
                )}

                <div className="mt-4 flex flex-wrap gap-2">
                  {[3000, 20000, 50000, 150000, 500000].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setWithdrawInput(String(preset))}
                      className="rounded-md border border-slate-300 bg-white px-3 py-1.5 font-mono text-xs font-medium text-slate-700 transition-colors hover:border-sky-600 hover:text-sky-700 tabular-nums whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {preset.toLocaleString('en-US')}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-900 p-6 text-white sm:p-8 lg:col-span-6">
              <div>
                <p className="text-xs text-slate-400">Net Mobile Money Payout</p>
                <p className="mt-2 font-mono text-3xl font-bold tracking-tight text-emerald-400 tabular-nums">
                  {isWithdrawValid ? formatUGX(netWithdraw) : '0 UGX'}
                </p>

                <div className="mt-6 space-y-3 border-t border-slate-800 pt-5 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-300">Gross Withdrawal Request</span>
                    <span className="font-mono text-white tabular-nums">
                      {formatUGX(parsedWithdraw)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-300">Withdrawal Fee (16%)</span>
                    <span className="font-mono text-amber-300 tabular-nums">
                      − {formatUGX(withdrawFee)}
                    </span>
                  </div>
                </div>
              </div>

              <p className="mt-6 border-t border-slate-800 pt-4 text-xs text-slate-400">
                Available for accounts with a purchased VIP plan · Manual payouts approved after Admin review within 9:00 AM – 9:00 PM EAT · Max 2 withdrawals/day (min 3,000 UGX).
              </p>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
