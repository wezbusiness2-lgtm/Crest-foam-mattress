import React, { useEffect, useState } from 'react';
import {
  Award,
  Calculator,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  Copy,
  Crown,
  ExternalLink,
  FileSpreadsheet,
  Gem,
  MessageCircle,
  Rocket,
  Send,
  Trophy,
  Users,
  Wallet,
  Zap,
} from 'lucide-react';
import {
  COMMISSION_LEVELS,
  DAILY_L1_SPRINT_CONFIG,
  OFFICIAL_TELEGRAM_GROUP_URL,
  OFFICIAL_WHATSAPP_CHANNEL_URL,
  OFFICIAL_WHATSAPP_GROUP_URL,
  TEAM_REWARD_MILESTONES,
  TeamRewardMilestone,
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

export interface DailyL1SprintSummary {
  activeCount: number;
  targetCount: number;
  rewardAmount: number;
  rewardedThisCycle: boolean;
  resetsAtMs: number;
}

interface TeamTabProps {
  inviteCode: string;
  referrals: ReferralMember[];
  referralEarnings: number;
  teamInvestmentTotal: number;
  claimedMilestoneIds: string[];
  dailyL1Sprint: DailyL1SprintSummary;
  onSimulateReferral: () => void;
  onOpenRateSheet: () => void;
  onOpenCalculator: () => void;
}

function renderMilestoneBadge(milestone: TeamRewardMilestone) {
  if (milestone.badgeType === 'bronze') {
    return (
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-amber-500/60 bg-gradient-to-br from-amber-600 to-amber-800 font-mono text-sm font-extrabold text-amber-50 shadow-sm">
        1
      </span>
    );
  }
  if (milestone.badgeType === 'silver') {
    return (
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-slate-300/80 bg-gradient-to-br from-slate-200 to-slate-400 font-mono text-sm font-extrabold text-slate-900 shadow-sm">
        2
      </span>
    );
  }
  if (milestone.badgeType === 'gold') {
    return (
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-yellow-300/80 bg-gradient-to-br from-yellow-300 to-amber-500 font-mono text-sm font-extrabold text-slate-950 shadow-sm">
        <Award className="h-5 w-5" aria-hidden="true" />
      </span>
    );
  }
  if (milestone.badgeType === 'diamond') {
    return (
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-sky-300/70 bg-gradient-to-br from-sky-400 to-cyan-600 text-white shadow-sm">
        <Gem className="h-5 w-5" aria-hidden="true" />
      </span>
    );
  }
  if (milestone.badgeType === 'crown') {
    return (
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-amber-300/80 bg-gradient-to-br from-amber-400 to-orange-500 text-slate-950 shadow-sm">
        <Crown className="h-5 w-5" aria-hidden="true" />
      </span>
    );
  }
  return (
    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-rose-300/70 bg-gradient-to-br from-rose-500 to-amber-500 text-white shadow-sm">
      <Rocket className="h-5 w-5" aria-hidden="true" />
    </span>
  );
}

export function TeamTab({
  inviteCode,
  referrals,
  referralEarnings,
  teamInvestmentTotal,
  claimedMilestoneIds,
  dailyL1Sprint,
  onSimulateReferral,
  onOpenRateSheet,
  onOpenCalculator,
}: TeamTabProps) {
  const [copied, setCopied] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const inviteUrl = `${origin}/?ref=${encodeURIComponent(inviteCode)}`;

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const remainingMs = Math.max(0, dailyL1Sprint.resetsAtMs - nowMs);
  const hrs = Math.floor(remainingMs / (1000 * 60 * 60));
  const mins = Math.floor((remainingMs % (1000 * 60 * 60)) / (1000 * 60));
  const secs = Math.floor((remainingMs % (1000 * 60)) / 1000);
  const resetCountdown = `${String(hrs).padStart(2, '0')}h ${String(mins).padStart(2, '0')}m ${String(secs).padStart(2, '0')}s`;

  const nextMilestone =
    TEAM_REWARD_MILESTONES.find((m) => teamInvestmentTotal < m.targetTeamInvestment) ??
    TEAM_REWARD_MILESTONES[TEAM_REWARD_MILESTONES.length - 1];
  const progressPct = Math.min(
    100,
    Math.round((teamInvestmentTotal / nextMilestone.targetTeamInvestment) * 100)
  );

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

      {/* Team Rewards Promotional Offer (Automatic Milestone Claims) */}
      <section
        aria-label="Team Rewards Promotional Milestones"
        className="overflow-hidden rounded-3xl border border-sky-400/35 bg-gradient-to-b from-slate-900 via-sky-950 to-slate-950 p-5 text-white shadow-xl sm:p-6"
      >
        <div className="text-center">
          <p className="text-[11px] font-extrabold tracking-[0.2em] text-sky-300 uppercase">
            Crest Foam Promotional Offer · Auto-Credited
          </p>
          <h2 className="mt-1 font-display text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
            TEAM REWARDS
          </h2>
          <p className="mt-1 text-xs font-bold tracking-[0.14em] text-amber-300 uppercase">
            Build Your Downline &amp; Earn Milestone Prizes
          </p>
        </div>

        {/* Highlight Banner + Live Progress */}
        <div className="mt-4 rounded-2xl border border-sky-400/30 bg-sky-900/40 p-4">
          <div className="flex items-start gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-400/15 text-amber-300 ring-1 ring-amber-400/40">
              <Trophy className="h-6 w-6" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-extrabold text-white">
                Earn massive cash bonuses when your team&apos;s total investment hits specific milestones!
              </p>
              <p className="mt-1 text-xs font-bold text-sky-200">
                Commission Structure: Level 1 (25%), Level 2 (2%), Level 3 (1%) · Rewards claim automatically to your wallet.
              </p>
            </div>
          </div>

          <div className="mt-4 rounded-xl bg-slate-950/60 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-bold text-sky-200">Your Team Total Investment</span>
              <span className="font-mono text-sm font-extrabold text-amber-300 tabular-nums">
                {formatUGX(teamInvestmentTotal)}
              </span>
            </div>
            <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full rounded-full bg-gradient-to-r from-sky-400 to-amber-400 transition-all"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <p className="mt-1.5 text-[11px] font-bold text-slate-300">
              {teamInvestmentTotal >= nextMilestone.targetTeamInvestment
                ? 'All 6 Team Reward Milestones unlocked and credited!'
                : `Next target: ${nextMilestone.label} (${formatUGX(nextMilestone.targetTeamInvestment)}) · ${formatUGX(
                    Math.max(0, nextMilestone.targetTeamInvestment - teamInvestmentTotal)
                  )} remaining`}
            </p>
          </div>
        </div>

        {/* 24-Hour Active Level 1 Challenge: 5 Active L1 -> 5,000 UGX (Resets Every 24h) */}
        <div className="mt-4 rounded-2xl border border-amber-400/40 bg-gradient-to-r from-amber-500/15 via-slate-900/90 to-sky-900/50 p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-400 text-slate-950 shadow-sm">
                <Zap className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-sm font-extrabold text-white sm:text-base">
                    24-Hour Active Level 1 Bonus
                  </h3>
                  <span className="rounded-md bg-amber-400 px-2 py-0.5 font-mono text-[11px] font-extrabold text-slate-950">
                    +{formatUGX(DAILY_L1_SPRINT_CONFIG.rewardAmount)}
                  </span>
                </div>
                <p className="mt-0.5 text-xs font-bold text-sky-100">
                  Get {dailyL1Sprint.targetCount} active Level 1 partners within 24 hours to automatically earn{' '}
                  {formatUGX(dailyL1Sprint.rewardAmount)}. Counter resets every 24 hours.
                </p>
              </div>
            </div>

            <span className="inline-flex items-center gap-1.5 rounded-xl border border-sky-400/30 bg-slate-950/75 px-3 py-1.5 font-mono text-[11px] font-extrabold text-sky-200">
              <Clock className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
              Resets in {resetCountdown}
            </span>
          </div>

          <div className="mt-3.5 grid grid-cols-5 gap-2">
            {Array.from({ length: dailyL1Sprint.targetCount }).map((_, idx) => {
              const filled = idx < dailyL1Sprint.activeCount;
              return (
                <div
                  key={idx}
                  className={`flex min-h-[38px] items-center justify-center rounded-xl border font-mono text-xs font-extrabold transition-colors ${
                    filled
                      ? 'border-emerald-400 bg-emerald-500/25 text-emerald-200'
                      : 'border-sky-400/25 bg-slate-950/60 text-slate-400'
                  }`}
                >
                  {filled ? <CheckCircle2 className="h-4 w-4 text-emerald-300" aria-hidden="true" /> : `L1 #${idx + 1}`}
                </div>
              );
            })}
          </div>

          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-mono font-extrabold text-amber-300">
              Progress: {dailyL1Sprint.activeCount} / {dailyL1Sprint.targetCount} Active Level 1
            </span>
            <span
              className={`font-extrabold ${
                dailyL1Sprint.rewardedThisCycle ? 'text-emerald-300' : 'text-sky-200'
              }`}
            >
              {dailyL1Sprint.rewardedThisCycle
                ? `Auto-Credited +${formatUGX(dailyL1Sprint.rewardAmount)} this 24h cycle!`
                : `${Math.max(0, dailyL1Sprint.targetCount - dailyL1Sprint.activeCount)} more active L1 to unlock +${formatUGX(
                    dailyL1Sprint.rewardAmount
                  )}`}
            </span>
          </div>
        </div>

        {/* 6 Milestone Rows */}
        <div className="mt-4 space-y-2.5">
          {TEAM_REWARD_MILESTONES.map((milestone) => {
            const unlocked =
              claimedMilestoneIds.includes(milestone.id) ||
              teamInvestmentTotal >= milestone.targetTeamInvestment;
            return (
              <div
                key={milestone.id}
                className={`flex flex-col justify-between gap-3 rounded-2xl border p-3 sm:flex-row sm:items-center ${
                  unlocked
                    ? 'border-emerald-400/50 bg-emerald-950/35'
                    : 'border-sky-400/25 bg-slate-900/80'
                }`}
              >
                <div className="flex items-center gap-3">
                  {renderMilestoneBadge(milestone)}
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-extrabold text-white">{milestone.label}:</p>
                      {unlocked && (
                        <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/20 px-2 py-0.5 text-[10px] font-extrabold text-emerald-300">
                          <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                          Credited
                        </span>
                      )}
                    </div>
                    <p className="font-mono text-xs font-bold text-sky-200 tabular-nums">
                      Team Investment: {formatUGX(milestone.targetTeamInvestment)}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 sm:justify-end">
                  <ChevronRight
                    className="hidden h-5 w-5 text-amber-300/80 sm:block"
                    aria-hidden="true"
                  />
                  <div className="w-full rounded-xl bg-gradient-to-r from-amber-300 via-yellow-400 to-amber-500 px-4 py-2 text-center text-slate-950 shadow-sm sm:w-44">
                    <p className="text-[10px] font-extrabold tracking-wide uppercase">Reward:</p>
                    <p className="font-mono text-sm font-extrabold tabular-nums">
                      {formatUGX(milestone.rewardAmount)}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer CTA */}
        <div className="mt-4 flex flex-col items-center justify-between gap-3 rounded-2xl border border-sky-400/30 bg-sky-900/30 px-4 py-3 text-center sm:flex-row sm:text-left">
          <p className="text-xs font-bold text-sky-100">
            Invite your friends, grow your team, and unlock your automatic bonuses today!
          </p>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl bg-amber-400 px-4 text-xs font-extrabold text-slate-950 hover:bg-amber-300 cursor-pointer"
          >
            {copied ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
            {copied ? 'Link Copied' : 'Copy Team Invite Link'}
          </button>
        </div>
      </section>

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
            <p className="text-base font-extrabold text-slate-900">
              Official WhatsApp &amp; Telegram Community
            </p>
            <p className="text-xs font-bold text-slate-600">
              Connect with Crest Foam investors on WhatsApp and Telegram for official announcements.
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
            WhatsApp Group
            <ExternalLink className="h-4 w-4" aria-hidden="true" />
          </a>
          <a
            href={OFFICIAL_WHATSAPP_CHANNEL_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-emerald-600 bg-white px-4 text-xs font-extrabold text-emerald-800 shadow-xs transition-colors hover:bg-emerald-50 whitespace-nowrap"
          >
            WhatsApp Channel
            <ExternalLink className="h-4 w-4" aria-hidden="true" />
          </a>
          <a
            href={OFFICIAL_TELEGRAM_GROUP_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-sky-600 px-4 text-xs font-extrabold text-white shadow-sm transition-colors hover:bg-sky-700 whitespace-nowrap"
          >
            <Send className="h-3.5 w-3.5" aria-hidden="true" />
            Telegram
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
