export type TierCategory = 'starter' | 'growth' | 'syndicate';

export interface VipPlan {
  id: string;
  level: string;
  tierNumber: number;
  mattressLine: string;
  densitySpec: string;
  backingModel: string;
  category: TierCategory;
  investAmount: number;
  cycleDays: number;
  dailyIncome: number;
  totalIncome: number;
}

export interface CoreFundingRule {
  id: string;
  label: string;
  value: string;
  detail: string;
}

export interface CommissionLevel {
  level: number;
  title: string;
  ratePercent: number;
  description: string;
}

export interface TeamRewardMilestone {
  id: string;
  step: number;
  label: string;
  targetTeamInvestment: number;
  rewardAmount: number;
  badgeType: 'bronze' | 'silver' | 'gold' | 'diamond' | 'crown' | 'rocket';
}

export const TEAM_REWARD_MILESTONES: TeamRewardMilestone[] = [
  {
    id: 'milestone-1',
    step: 1,
    label: 'Milestone 1',
    targetTeamInvestment: 300000,
    rewardAmount: 10000,
    badgeType: 'bronze',
  },
  {
    id: 'milestone-2',
    step: 2,
    label: 'Milestone 2',
    targetTeamInvestment: 1000000,
    rewardAmount: 35000,
    badgeType: 'silver',
  },
  {
    id: 'milestone-3',
    step: 3,
    label: 'Milestone 3',
    targetTeamInvestment: 3000000,
    rewardAmount: 120000,
    badgeType: 'gold',
  },
  {
    id: 'milestone-4',
    step: 4,
    label: 'Milestone 4',
    targetTeamInvestment: 5000000,
    rewardAmount: 250000,
    badgeType: 'diamond',
  },
  {
    id: 'milestone-5',
    step: 5,
    label: 'Milestone 5',
    targetTeamInvestment: 10000000,
    rewardAmount: 600000,
    badgeType: 'crown',
  },
  {
    id: 'milestone-6',
    step: 6,
    label: 'Milestone 6',
    targetTeamInvestment: 20000000,
    rewardAmount: 1500000,
    badgeType: 'rocket',
  },
];

export const CORE_FUNDING_RULES: CoreFundingRule[] = [
  {
    id: 'registration-bonus',
    label: 'Welcome Bonus',
    value: '3,000 UGX',
    detail: 'Credited on registration. Cannot generate referral bonuses or buy mattress plans (plans require deposited money).',
  },
  {
    id: 'minimum-deposit',
    label: 'Minimum Deposit',
    value: '10,000 UGX',
    detail: 'Entry threshold aligned with Starter 10K Crest Foam production allocation.',
  },
  {
    id: 'minimum-withdrawal',
    label: 'Minimum Withdrawal',
    value: '3,000 UGX',
    detail: 'Manual payout reviewed and approved by Admin for accounts with an active mattress plan (up to 2 withdrawals per day) during 9:00 AM – 9:00 PM EAT.',
  },
  {
    id: 'daily-withdrawal-limit',
    label: 'Daily Withdrawal Limit',
    value: '2 per day',
    detail: 'Up to 2 withdrawal requests per day (resets at 12:00 AM midnight).',
  },
  {
    id: 'withdrawal-window',
    label: 'Withdrawal Hours',
    value: '9:00 AM – 9:00 PM',
    detail: 'Withdrawal requests are submitted during 9:00 AM – 9:00 PM EAT and paid manually to your bound Mobile Money account after Admin review.',
  },
  {
    id: 'withdrawal-fee',
    label: 'Withdrawal Fee',
    value: '16%',
    detail: 'Standard treasury processing and mobile money settlement levy per payout.',
  },
  {
    id: 'daily-checkin',
    label: 'Daily Check-in Bonus',
    value: '300 UGX',
    detail: 'Claimable once per day (resets at 12:00 AM midnight) from your active investor account dashboard.',
  },
  {
    id: 'daily-income-time',
    label: 'Daily Income Settlement',
    value: '12:00 AM (Midnight)',
    detail: 'VIP 1–10 daily mattress production income credits automatically at midnight.',
  },
  {
    id: 'commission-system',
    label: 'Referral Commission Tier',
    value: '25-2-1',
    detail: 'Three-tier rebates (25% L1, 2% L2, 1% L3) earned only when invitees buy mattress plans using deposited money.',
  },
];

export const COMMISSION_LEVELS: CommissionLevel[] = [
  {
    level: 1,
    title: 'Level 1 Direct Partner',
    ratePercent: 25,
    description: 'Earned when a direct invitee deposits funds and buys a Crest Foam mattress plan.',
  },
  {
    level: 2,
    title: 'Level 2 Network Rebate',
    ratePercent: 2,
    description: 'Earned on production allocations activated by your Level 1 partners.',
  },
  {
    level: 3,
    title: 'Level 3 Extended Rebate',
    ratePercent: 1,
    description: 'Earned across third-degree distribution partners in your regional network.',
  },
];

export const VIP_PLANS: VipPlan[] = [
  {
    id: 'vip-starter-10k',
    level: 'Starter 10K',
    tierNumber: 0,
    mattressLine: 'Crest Foam Bolster & Topper',
    densitySpec: '20 kg/m³ Entry Comfort Foam',
    backingModel: 'Retail Cushion & Pillow Batch',
    category: 'starter',
    investAmount: 10000,
    cycleDays: 100,
    dailyIncome: 2631,
    totalIncome: 263100,
  },
  {
    id: 'vip-1',
    level: 'VIP 1',
    tierNumber: 1,
    mattressLine: 'Crest Classic 4" Core',
    densitySpec: '22 kg/m³ High-Resilience Polyurethane',
    backingModel: 'Single Dorm & Retail Batch',
    category: 'starter',
    investAmount: 20000,
    cycleDays: 100,
    dailyIncome: 5263,
    totalIncome: 526300,
  },
  {
    id: 'vip-2',
    level: 'VIP 2',
    tierNumber: 2,
    mattressLine: 'Crest Ortho 6" Support',
    densitySpec: '26 kg/m³ Orthopedic Foam Block',
    backingModel: 'Household Double Production Run',
    category: 'starter',
    investAmount: 40000,
    cycleDays: 100,
    dailyIncome: 10526,
    totalIncome: 1052600,
  },
  {
    id: 'vip-3',
    level: 'VIP 3',
    tierNumber: 3,
    mattressLine: 'Crest EuroTop 8" Quilted',
    densitySpec: '30 kg/m³ Breathable Quilted Knit',
    backingModel: 'Regional Showroom Stocking',
    category: 'starter',
    investAmount: 80000,
    cycleDays: 100,
    dailyIncome: 21052,
    totalIncome: 2105200,
  },
  {
    id: 'vip-4',
    level: 'VIP 4',
    tierNumber: 4,
    mattressLine: 'Crest Royal 10" Memory',
    densitySpec: '35 kg/m³ Dual-Zone Viscoelastic',
    backingModel: 'Queen Suite Wholesale Allocation',
    category: 'starter',
    investAmount: 100000,
    cycleDays: 100,
    dailyIncome: 28571,
    totalIncome: 2857100,
  },
  {
    id: 'vip-4-plus',
    level: 'VIP 4+',
    tierNumber: 4,
    mattressLine: 'Crest Orthopedic 11" Luxe',
    densitySpec: '36 kg/m³ Dual-Firmness Foam',
    backingModel: 'King Suite Showroom Stocking',
    category: 'starter',
    investAmount: 150000,
    cycleDays: 100,
    dailyIncome: 43500,
    totalIncome: 4350000,
  },
  {
    id: 'vip-5',
    level: 'VIP 5',
    tierNumber: 5,
    mattressLine: 'Crest Hybrid Pocket Coil',
    densitySpec: '38 kg/m³ Gel Foam + Spring Core',
    backingModel: 'King Hospitality Delivery Lot',
    category: 'growth',
    investAmount: 200000,
    cycleDays: 100,
    dailyIncome: 58823,
    totalIncome: 5882300,
  },
  {
    id: 'vip-6',
    level: 'VIP 6',
    tierNumber: 6,
    mattressLine: 'Crest Executive Suite',
    densitySpec: '42 kg/m³ Tencel Cooling Topper',
    backingModel: 'Boutique Hotel Wing Contract',
    category: 'growth',
    investAmount: 500000,
    cycleDays: 100,
    dailyIncome: 151515,
    totalIncome: 15151500,
  },
  {
    id: 'vip-7',
    level: 'VIP 7',
    tierNumber: 7,
    mattressLine: 'Crest Resort Contract Fleet',
    densitySpec: '45 kg/m³ Fire-Retardant Contract',
    backingModel: 'Multi-Property Lodge Supply',
    category: 'growth',
    investAmount: 1000000,
    cycleDays: 100,
    dailyIncome: 322580,
    totalIncome: 32258000,
  },
  {
    id: 'vip-8',
    level: 'VIP 8',
    tierNumber: 8,
    mattressLine: 'Crest Regional Depot Lot',
    densitySpec: '48 kg/m³ Bulk Slab Pouring Line',
    backingModel: 'Regional Warehouse Distribution',
    category: 'syndicate',
    investAmount: 2000000,
    cycleDays: 100,
    dailyIncome: 666666,
    totalIncome: 66666600,
  },
  {
    id: 'vip-9',
    level: 'VIP 9',
    tierNumber: 9,
    mattressLine: 'Crest National Foam Line',
    densitySpec: '50 kg/m³ Automated Cutting Shift',
    backingModel: 'National Retail Chain Fulfillment',
    category: 'syndicate',
    investAmount: 4000000,
    cycleDays: 100,
    dailyIncome: 1379310,
    totalIncome: 137931000,
  },
  {
    id: 'vip-10',
    level: 'VIP 10',
    tierNumber: 10,
    mattressLine: 'Crest Master Factory Syndicate',
    densitySpec: 'Full Continuous Foaming Tunnel',
    backingModel: 'East Africa Export & OEM Line',
    category: 'syndicate',
    investAmount: 5000000,
    cycleDays: 100,
    dailyIncome: 2500000,
    totalIncome: 250000000,
  },
];

export const FUNDING_CONSTANTS = {
  registrationBonus: 3000,
  minDeposit: 10000,
  minWithdrawal: 3000,
  maxDailyWithdrawals: 2,
  withdrawalFeeRate: 0.16,
  dailyCheckinBonus: 300,
  level1CommissionRate: 0.25,
  level2CommissionRate: 0.02,
  level3CommissionRate: 0.01,
  withdrawStartHour: 9,
  withdrawEndHour: 21,
} as const;

export const DAILY_L1_SPRINT_CONFIG = {
  targetActiveL1: 5,
  rewardAmount: 5000,
  resetHours: 24,
  windowMs: 24 * 60 * 60 * 1000,
} as const;

export const OFFICIAL_WHATSAPP_GROUP_URL =
  'https://chat.whatsapp.com/G4swoNZFaX9JLBvgMmWPiV?s=cl&p=a&iam=2';

export const OFFICIAL_WHATSAPP_CHANNEL_URL =
  'https://whatsapp.com/channel/0029VbELJNy3gvWYENc5Sy2j';

export const OFFICIAL_TELEGRAM_GROUP_URL =
  'https://t.me/+p57sYlzVhpRlMGQ0';

export function getKampalaHour(nowMs = Date.now()): number {
  const formatted = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Africa/Kampala',
    hour: 'numeric',
    hourCycle: 'h23',
  }).format(new Date(nowMs));
  const parsed = Number.parseInt(formatted, 10);
  return Number.isFinite(parsed) ? parsed % 24 : new Date(nowMs).getUTCHours();
}

export function isWithinWithdrawalWindow(nowMs = Date.now()): boolean {
  const hour = getKampalaHour(nowMs);
  return (
    hour >= FUNDING_CONSTANTS.withdrawStartHour &&
    hour < FUNDING_CONSTANTS.withdrawEndHour
  );
}

export function formatUGX(amount: number): string {
  return `${Math.round(amount).toLocaleString('en-US')} UGX`;
}

export function formatNumber(amount: number): string {
  return Math.round(amount).toLocaleString('en-US');
}
