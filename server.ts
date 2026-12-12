import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import {
  DAILY_L1_SPRINT_CONFIG,
  FUNDING_CONSTANTS,
  TEAM_REWARD_MILESTONES,
  VIP_PLANS,
  formatUGX,
  isWithinWithdrawalWindow,
} from './src/data/crestPlans.ts';
import type { TeamRewardMilestone, VipPlan } from './src/data/crestPlans.ts';

interface ServerInvestment {
  id: string;
  plan: VipPlan;
  daysCompleted: number;
  lastCollectedDay: number;
  isFreeGrant?: boolean;
}

interface ServerTransaction {
  id: string;
  type: 'bonus' | 'referral' | 'checkin' | 'deposit' | 'invest' | 'yield' | 'withdraw';
  label: string;
  amount: number;
  timestamp: string;
  channel?: string;
  status?: string;
  verificationState?: 'pending' | 'verified' | 'rejected';
  txRef?: string;
  netAmount?: number;
  payoutPhone?: string;
  investmentId?: string;
  referralId?: string;
  gatewayConfirmed?: boolean;
  verifiedAt?: string;
  submittedTxId?: string;
  submittedPhone?: string;
  submittedScreenshot?: string;
  withdrawDateKey?: string;
}

interface ServerReferral {
  id: string;
  name: string;
  level: 1 | 2 | 3;
  planLevel: string;
  commissionEarned: number;
  date: string;
  referredAccountId?: string;
  isActive?: boolean;
}

export interface BoundWithdrawAccount {
  provider: 'MTN MoMo' | 'Airtel Money';
  accountName: string;
  phone: string;
  boundAt: string;
}

interface InvestorAccount {
  id: string;
  role: 'investor' | 'admin';
  name: string;
  phone: string;
  email?: string;
  passwordHash: string;
  inviteCode: string;
  balance: number;
  depositBalance: number;
  totalInvested: number;
  totalEarnings: number;
  referralEarnings: number;
  checkedInToday: boolean;
  lastCheckinDateKey?: string;
  withdrawDateKey?: string;
  withdrawCountToday?: number;
  withdrawFrozen: boolean;
  boundWithdrawAccount?: BoundWithdrawAccount | null;
  referredByAccountId?: string;
  createdAt: string;
  registeredAtMs?: number;
  activeInvestments: ServerInvestment[];
  referrals: ServerReferral[];
  transactions: ServerTransaction[];
  claimedMilestoneIds?: string[];
  l1SprintWindowStartMs?: number;
  l1SprintActiveKeys?: string[];
  l1SprintAwardedForWindowStartMs?: number;
  tokenVersion?: number;
}

interface PasswordResetRequest {
  id: string;
  accountId: string;
  memberName: string;
  memberPhone: string;
  memberEmail?: string;
  codeHash: string;
  verificationCode: string;
  createdAt: string;
  createdAtMs: number;
  expiresAtMs: number;
  attempts: number;
  status: 'pending' | 'used' | 'expired';
}

interface PendingPayment {
  txRef: string;
  accountId: string;
  amount: number;
  provider: 'MTN MoMo' | 'Airtel Money' | 'Card / Bank';
  planId: string | null;
  mode: 'live' | 'crest_pay';
  checkoutUrl: string | null;
  status: 'pending' | 'settled' | 'failed';
  pinConfirmed?: boolean;
  createdAt: string;
}

interface AuthenticatedRequest extends Request {
  accountId?: string;
}

const PORT = Number(process.env.PORT) || 3000;
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
function resolveObPayBaseUrl(raw?: string): string {
  const cleaned = (raw || '').trim().replace(/\/+$/, '');
  if (!cleaned) return 'https://obpay.online/api/public/v1';
  try {
    const parsed = new URL(cleaned);
    if (parsed.hostname === 'obpay.online' || parsed.hostname.endsWith('.obpay.online')) {
      return `${parsed.origin}/api/public/v1`;
    }
  } catch {
    return 'https://obpay.online/api/public/v1';
  }
  return 'https://obpay.online/api/public/v1';
}
const OBPAY_BASE_URL = resolveObPayBaseUrl(process.env.OBPAY_BASE_URL);

const accountsById = new Map<string, InvestorAccount>();
const accountIdByPhone = new Map<string, string>();
const accountIdByEmail = new Map<string, string>();
const pendingPayments = new Map<string, PendingPayment>();
const passwordResetRequests = new Map<string, PasswordResetRequest>();
let obPaySubMerchantId = '';

const PASSWORD_RESET_TTL_MS = 30 * 60 * 1000;
const PASSWORD_RESET_MAX_ATTEMPTS = 5;

function getEffectiveSubMerchantId(): string | undefined {
  const envVal = process.env.OBPAY_SUB_MERCHANT_ID?.trim();
  if (envVal) return envVal;
  const saved = obPaySubMerchantId.trim();
  return saved || undefined;
}

const STORE_KEY = 'crest_foam_store_v1';
const STORE_FILE_PATH =
  process.env.CREST_STORE_PATH?.trim() ||
  (process.env.VERCEL === '1'
    ? '/tmp/crest-foam-store.json'
    : path.resolve(import.meta.dirname, '.crest-data', 'store.json'));

interface StorePayload {
  accounts?: InvestorAccount[];
  pendingPayments?: PendingPayment[];
  passwordResetRequests?: PasswordResetRequest[];
  obPaySubMerchantId?: string;
}

function getRemoteKvConfig(): { url: string; token: string } | null {
  const rawUrl =
    process.env.KV_REST_API_URL?.trim() ||
    process.env.UPSTASH_REDIS_REST_URL?.trim() ||
    '';
  const rawToken =
    process.env.KV_REST_API_TOKEN?.trim() ||
    process.env.UPSTASH_REDIS_REST_TOKEN?.trim() ||
    '';
  if (!rawUrl || !rawToken) return null;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return null;
    return { url: parsed.origin + parsed.pathname.replace(/\/+$/, ''), token: rawToken };
  } catch {
    return null;
  }
}

function buildStorePayload(): StorePayload {
  const now = Date.now();
  const activeResets = [...passwordResetRequests.values()].filter(
    (req) => req.status === 'pending' && req.expiresAtMs > now
  );
  return {
    accounts: [...accountsById.values()],
    pendingPayments: [...pendingPayments.values()],
    passwordResetRequests: activeResets,
    obPaySubMerchantId,
  };
}

function applyStorePayload(parsed: StorePayload, replaceExisting = false): void {
  if (replaceExisting) {
    accountsById.clear();
    accountIdByPhone.clear();
    accountIdByEmail.clear();
    pendingPayments.clear();
    passwordResetRequests.clear();
  }
  if (typeof parsed.obPaySubMerchantId === 'string') {
    obPaySubMerchantId = parsed.obPaySubMerchantId.trim();
  }
  if (Array.isArray(parsed.accounts)) {
    for (const acct of parsed.accounts) {
      if (!acct || typeof acct.id !== 'string' || typeof acct.phone !== 'string') continue;
      accountsById.set(acct.id, acct);
      accountIdByPhone.set(normalizePhoneKey(acct.phone), acct.id);
      if (typeof acct.email === 'string' && acct.email.trim()) {
        accountIdByEmail.set(acct.email.trim().toLowerCase(), acct.id);
      }
    }
  }
  if (Array.isArray(parsed.pendingPayments)) {
    for (const payment of parsed.pendingPayments) {
      if (!payment || typeof payment.txRef !== 'string') continue;
      pendingPayments.set(payment.txRef, payment);
    }
  }
  if (Array.isArray(parsed.passwordResetRequests)) {
    const now = Date.now();
    for (const resetReq of parsed.passwordResetRequests) {
      if (
        !resetReq ||
        typeof resetReq.accountId !== 'string' ||
        resetReq.status !== 'pending' ||
        resetReq.expiresAtMs <= now
      ) {
        continue;
      }
      passwordResetRequests.set(resetReq.accountId, resetReq);
    }
  }
}

function saveStore(): void {
  try {
    const dir = path.dirname(STORE_FILE_PATH);
    fs.mkdirSync(dir, { recursive: true });
    const payload = buildStorePayload();
    const tmpPath = `${STORE_FILE_PATH}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(payload), 'utf8');
    fs.renameSync(tmpPath, STORE_FILE_PATH);
  } catch {
    // Ignore persistence failure on read-only filesystems
  }
}

function loadStore(): void {
  try {
    if (!fs.existsSync(STORE_FILE_PATH)) return;
    const raw = fs.readFileSync(STORE_FILE_PATH, 'utf8');
    if (!raw.trim()) return;
    const parsed = JSON.parse(raw) as StorePayload;
    applyStorePayload(parsed, false);
  } catch {
    // Ignore corrupted store and allow clean seed
  }
}

let inFlightRemoteLoad: Promise<void> | null = null;

async function ensureStoreSynced(): Promise<void> {
  const kv = getRemoteKvConfig();
  if (!kv) return;
  if (inFlightRemoteLoad) {
    await inFlightRemoteLoad;
    return;
  }
  inFlightRemoteLoad = (async () => {
    try {
      const resp = await fetch(kv.url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${kv.token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(['GET', STORE_KEY]),
        signal: AbortSignal.timeout(5000),
      });
      if (!resp.ok) return;
      const data = (await resp.json()) as { result?: unknown };
      if (typeof data.result === 'string' && data.result.trim()) {
        const parsed = JSON.parse(data.result) as StorePayload;
        applyStorePayload(parsed, true);
        saveStore();
      } else if (data.result === null) {
        await saveRemoteStore();
      }
    } catch {
      // Keep local/in-memory store if remote KV is temporarily unreachable
    } finally {
      inFlightRemoteLoad = null;
    }
  })();
  await inFlightRemoteLoad;
}

async function saveRemoteStore(): Promise<void> {
  const kv = getRemoteKvConfig();
  if (!kv) return;
  try {
    await fetch(kv.url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${kv.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(['SET', STORE_KEY, JSON.stringify(buildStorePayload())]),
      signal: AbortSignal.timeout(5000),
    });
  } catch {
    // Local file fallback remains intact
  }
}

function nowLabel(): string {
  return new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
}

function normalizeUgandaMsisdn(raw: string): string | null {
  const digits = raw.replace(/[\s()-]+/g, '').replace(/^\+/, '');
  if (/^07\d{8}$/.test(digits)) {
    return `256${digits.slice(1)}`;
  }
  if (/^7\d{8}$/.test(digits)) {
    return `256${digits}`;
  }
  if (/^2567\d{8}$/.test(digits)) {
    return digits;
  }
  if (/^\d{10,13}$/.test(digits)) {
    return digits;
  }
  return null;
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split(':');
  if (parts.length !== 2) return false;
  const [salt, hash] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const hashBuf = Buffer.from(hash, 'hex');
  if (derived.length !== hashBuf.length) return false;
  return crypto.timingSafeEqual(derived, hashBuf);
}

function hashResetCode(code: string): string {
  return crypto.createHash('sha256').update(code).digest('hex');
}

function verifyResetCodeHash(code: string, expectedHash: string): boolean {
  const actualBuf = Buffer.from(hashResetCode(code), 'hex');
  const expectedBuf = Buffer.from(expectedHash, 'hex');
  if (actualBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

function normalizeEmail(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.trim().toLowerCase();
  if (cleaned.length < 5 || cleaned.length > 120) return null;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleaned)) return null;
  return cleaned;
}

async function sendPasswordResetEmail(params: {
  to: string;
  memberName: string;
  code: string;
}): Promise<boolean> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) return false;
  const fromAddress =
    process.env.EMAIL_FROM?.trim() || 'Crest Foam Support <onboarding@resend.dev>';
  try {
    const resp = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromAddress,
        to: [params.to],
        subject: 'Crest Foam Password Reset Verification Code',
        text: `Hello ${params.memberName},\n\nYour Crest Foam password reset verification code is: ${params.code}\n\nThis code expires in 30 minutes. Enter this code along with your email and phone number on the Reset Password screen.`,
      }),
      signal: AbortSignal.timeout(8000),
    });
    return resp.ok;
  } catch {
    return false;
  }
}

function createPasswordResetRequest(account: InvestorAccount): PasswordResetRequest {
  const code = String(crypto.randomInt(100000, 1000000));
  const now = Date.now();
  const entry: PasswordResetRequest = {
    id: `pwr-${now}-${crypto.randomBytes(2).toString('hex')}`,
    accountId: account.id,
    memberName: account.name,
    memberPhone: account.phone,
    memberEmail: account.email,
    codeHash: hashResetCode(code),
    verificationCode: code,
    createdAt: `Today · ${nowLabel()}`,
    createdAtMs: now,
    expiresAtMs: now + PASSWORD_RESET_TTL_MS,
    attempts: 0,
    status: 'pending',
  };
  passwordResetRequests.set(account.id, entry);
  return entry;
}

function signSessionToken(accountId: string): string {
  const ver = accountsById.get(accountId)?.tokenVersion ?? 0;
  const payload = Buffer.from(
    JSON.stringify({ sub: accountId, ver, iat: Date.now() }),
    'utf8'
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifySessionToken(token: string): string | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }
  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      sub?: string;
      ver?: number;
    };
    if (typeof decoded.sub !== 'string') return null;
    const account = accountsById.get(decoded.sub);
    if (!account) return null;
    const tokenVer = typeof decoded.ver === 'number' ? decoded.ver : 0;
    if ((account.tokenVersion ?? 0) !== tokenVer) return null;
    return decoded.sub;
  } catch {
    return null;
  }
}

function normalizePhoneKey(raw: string): string {
  const msisdn = normalizeUgandaMsisdn(raw);
  return msisdn ?? raw.replace(/[\s()-]+/g, '').replace(/^\+/, '');
}

function computeTeamInvestmentTotal(account: InvestorAccount): number {
  let total = 0;
  const countedAccountIds = new Set<string>();
  for (const ref of account.referrals) {
    if (ref.referredAccountId) {
      if (countedAccountIds.has(ref.referredAccountId)) continue;
      countedAccountIds.add(ref.referredAccountId);
      const downline = accountsById.get(ref.referredAccountId);
      if (downline) {
        total += Math.max(0, downline.totalInvested);
        continue;
      }
    }
    if (ref.commissionEarned > 0) {
      const rate =
        ref.level === 1
          ? FUNDING_CONSTANTS.level1CommissionRate
          : ref.level === 2
          ? FUNDING_CONSTANTS.level2CommissionRate
          : FUNDING_CONSTANTS.level3CommissionRate;
      if (rate > 0) {
        total += Math.round(ref.commissionEarned / rate);
      }
    }
  }
  return total;
}

function awardTeamMilestonesIfEligible(account: InvestorAccount): TeamRewardMilestone[] {
  if (account.role === 'admin') return [];
  const teamInvestmentTotal = computeTeamInvestmentTotal(account);
  if (!Array.isArray(account.claimedMilestoneIds)) {
    account.claimedMilestoneIds = [];
  }
  const unlocked: TeamRewardMilestone[] = [];
  for (const milestone of TEAM_REWARD_MILESTONES) {
    if (
      teamInvestmentTotal >= milestone.targetTeamInvestment &&
      !account.claimedMilestoneIds.includes(milestone.id)
    ) {
      account.claimedMilestoneIds.push(milestone.id);
      account.balance += milestone.rewardAmount;
      account.transactions.unshift({
        id: `tx-ms-${milestone.step}-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
        type: 'bonus',
        label: `Team Rewards ${milestone.label} (${formatUGX(milestone.targetTeamInvestment)} Team Investment)`,
        amount: milestone.rewardAmount,
        timestamp: `Today · ${nowLabel()}`,
        channel: 'Team Rewards Auto-Claim',
        status: 'Auto-Credited',
        verificationState: 'verified',
      });
      unlocked.push(milestone);
    }
  }
  return unlocked;
}

function syncL1SprintWindow(account: InvestorAccount, now = Date.now()): boolean {
  if (account.role === 'admin') return false;
  let changed = false;
  if (
    typeof account.l1SprintWindowStartMs !== 'number' ||
    !Number.isFinite(account.l1SprintWindowStartMs) ||
    now - account.l1SprintWindowStartMs >= DAILY_L1_SPRINT_CONFIG.windowMs
  ) {
    account.l1SprintWindowStartMs = now;
    account.l1SprintActiveKeys = [];
    account.l1SprintAwardedForWindowStartMs = undefined;
    changed = true;
  } else if (!Array.isArray(account.l1SprintActiveKeys)) {
    account.l1SprintActiveKeys = [];
    changed = true;
  }
  return changed;
}

function recordActiveL1SprintForSponsor(
  sponsor: InvestorAccount,
  activeMemberKey: string,
  now = Date.now()
): boolean {
  if (sponsor.role === 'admin') return false;
  syncL1SprintWindow(sponsor, now);
  if (!Array.isArray(sponsor.l1SprintActiveKeys)) {
    sponsor.l1SprintActiveKeys = [];
  }
  if (!sponsor.l1SprintActiveKeys.includes(activeMemberKey)) {
    sponsor.l1SprintActiveKeys.push(activeMemberKey);
  }
  if (
    sponsor.l1SprintActiveKeys.length >= DAILY_L1_SPRINT_CONFIG.targetActiveL1 &&
    sponsor.l1SprintAwardedForWindowStartMs !== sponsor.l1SprintWindowStartMs
  ) {
    sponsor.l1SprintAwardedForWindowStartMs = sponsor.l1SprintWindowStartMs;
    sponsor.balance += DAILY_L1_SPRINT_CONFIG.rewardAmount;
    sponsor.transactions.unshift({
      id: `tx-l1sprint-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      type: 'bonus',
      label: `24h Active L1 Challenge Bonus (${DAILY_L1_SPRINT_CONFIG.targetActiveL1} Active Level 1)`,
      amount: DAILY_L1_SPRINT_CONFIG.rewardAmount,
      timestamp: `Today · ${nowLabel()}`,
      channel: '24h L1 Auto-Claim',
      status: 'Auto-Credited',
      verificationState: 'verified',
    });
    return true;
  }
  return false;
}

function getKampalaDateKey(nowMs = Date.now()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Kampala',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(nowMs));
}

function syncDailyAccountResets(account: InvestorAccount, nowMs = Date.now()): boolean {
  const todayKey = getKampalaDateKey(nowMs);
  let changed = false;

  if (account.lastCheckinDateKey) {
    const isCheckedInForToday = account.lastCheckinDateKey === todayKey;
    if (account.checkedInToday !== isCheckedInForToday) {
      account.checkedInToday = isCheckedInForToday;
      changed = true;
    }
  } else if (account.checkedInToday) {
    account.lastCheckinDateKey = todayKey;
    changed = true;
  }

  if (account.withdrawDateKey !== todayKey) {
    account.withdrawDateKey = todayKey;
    account.withdrawCountToday = 0;
    changed = true;
  } else if (typeof account.withdrawCountToday !== 'number' || !Number.isFinite(account.withdrawCountToday)) {
    account.withdrawCountToday = 0;
    changed = true;
  }

  return changed;
}

function serializeAccount(account: InvestorAccount) {
  syncDailyAccountResets(account);
  syncL1SprintWindow(account);
  const activeL1Count = Math.min(
    DAILY_L1_SPRINT_CONFIG.targetActiveL1,
    (account.l1SprintActiveKeys ?? []).length
  );
  const windowStart = account.l1SprintWindowStartMs ?? Date.now();
  return {
    id: account.id,
    role: account.role,
    name: account.name,
    phone: account.phone,
    email: account.email ?? '',
    inviteCode: account.inviteCode,
    balance: account.balance,
    depositBalance: account.depositBalance,
    totalInvested: account.totalInvested,
    totalEarnings: account.totalEarnings,
    referralEarnings: account.referralEarnings,
    checkedInToday: account.checkedInToday,
    dailyWithdrawalsUsed: account.withdrawCountToday ?? 0,
    dailyWithdrawalsLimit: FUNDING_CONSTANTS.maxDailyWithdrawals,
    withdrawFrozen: account.withdrawFrozen,
    boundWithdrawAccount: account.boundWithdrawAccount ?? null,
    activeInvestments: account.activeInvestments,
    referrals: account.referrals,
    transactions: account.transactions,
    teamInvestmentTotal: computeTeamInvestmentTotal(account),
    claimedMilestoneIds: account.claimedMilestoneIds ?? [],
    dailyL1Sprint: {
      activeCount: activeL1Count,
      targetCount: DAILY_L1_SPRINT_CONFIG.targetActiveL1,
      rewardAmount: DAILY_L1_SPRINT_CONFIG.rewardAmount,
      rewardedThisCycle: Boolean(
        account.l1SprintWindowStartMs &&
          account.l1SprintAwardedForWindowStartMs === account.l1SprintWindowStartMs
      ),
      resetsAtMs: windowStart + DAILY_L1_SPRINT_CONFIG.windowMs,
    },
  };
}

function generateSystemInviteCode(): string {
  const existingCodes = new Set(
    [...accountsById.values()].map((acct) => (acct.inviteCode || '').trim().toUpperCase())
  );
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let attempt = 0; attempt < 40; attempt += 1) {
    const bytes = crypto.randomBytes(8);
    let candidate = '';
    for (let i = 0; i < 8; i += 1) {
      candidate += alphabet[bytes[i] % alphabet.length];
    }
    if (!candidate.includes('CREST') && !existingCodes.has(candidate)) {
      return candidate;
    }
  }
  let fallback = Date.now().toString(36).toUpperCase().replace(/CREST/g, '7K').slice(-8);
  while (fallback.length < 8) {
    fallback = `7${fallback}`;
  }
  return fallback;
}

function hasAdminAccount(): boolean {
  return [...accountsById.values()].some((acct) => acct.role === 'admin');
}

loadStore();
saveStore();

function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  const token = authHeader.slice(7).trim();
  const accountId = verifySessionToken(token);
  if (!accountId || !accountsById.has(accountId)) {
    res.status(401).json({ error: 'Invalid or expired session.' });
    return;
  }
  req.accountId = accountId;
  next();
}

function requireAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const account = req.accountId ? accountsById.get(req.accountId) : undefined;
  if (!account || account.role !== 'admin') {
    res.status(403).json({ error: 'Administrator access required.' });
    return;
  }
  next();
}

function requireInvestor(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const account = req.accountId ? accountsById.get(req.accountId) : undefined;
  if (!account || account.role === 'admin') {
    res.status(403).json({
      error: 'Admin accounts are restricted to the Admin Console only.',
    });
    return;
  }
  next();
}

function getSafeRedirectBase(req: Request): string {
  const configured = process.env.APP_URL;
  if (configured && configured.startsWith('https://') && !configured.includes('MY_APP_URL')) {
    return configured.replace(/\/+$/, '');
  }
  const proto = req.headers['x-forwarded-proto'] === 'https' ? 'https' : 'http';
  const forwardedHostRaw = req.headers['x-forwarded-host'];
  const forwardedHost = Array.isArray(forwardedHostRaw)
    ? forwardedHostRaw[0]
    : typeof forwardedHostRaw === 'string'
    ? forwardedHostRaw.split(',')[0].trim()
    : '';
  const rawHost = forwardedHost || (typeof req.headers.host === 'string' ? req.headers.host.trim() : '');
  const safeHost = /^[a-zA-Z0-9.-]+(:\d+)?$/.test(rawHost) ? rawHost : `localhost:${PORT}`;
  return `${proto}://${safeHost}`;
}

function sanitizeScreenshotDataUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (trimmed.length < 40 || trimmed.length > 2_500_000) return null;
  if (!/^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/.test(trimmed)) {
    return null;
  }
  return trimmed;
}

function markPendingDepositGatewayReceived(
  pending: PendingPayment,
  _referenceNote: string,
  submittedTxId?: string,
  submittedPhone?: string,
  submittedScreenshot?: string,
  gatewayConfirmed = true
): InvestorAccount | null {
  const account = accountsById.get(pending.accountId);
  if (!account) return null;

  const existingTx = account.transactions.find((t) => t.txRef === pending.txRef);
  if (existingTx) {
    existingTx.gatewayConfirmed = gatewayConfirmed;
    if (submittedTxId) existingTx.submittedTxId = submittedTxId;
    if (submittedPhone) existingTx.submittedPhone = submittedPhone;
    if (submittedScreenshot) existingTx.submittedScreenshot = submittedScreenshot;
    const phonePart = existingTx.submittedPhone || account.phone;
    const refPart = existingTx.submittedTxId || pending.txRef;
    existingTx.label = `Deposit via ${pending.provider} · No: ${phonePart} · TxID: ${refPart}`;
    if (existingTx.verificationState === 'pending') {
      existingTx.status = 'Pending Admin Verification';
    }
  } else {
    account.transactions.unshift({
      id: `tx-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      type: 'deposit',
      label: `Deposit via ${pending.provider} · No: ${submittedPhone || account.phone} · TxID: ${submittedTxId || pending.txRef}`,
      amount: pending.amount,
      timestamp: `Today · ${nowLabel()}`,
      channel: pending.provider,
      status: 'Pending Admin Verification',
      verificationState: 'pending',
      txRef: pending.txRef,
      gatewayConfirmed,
      submittedTxId: submittedTxId || undefined,
      submittedPhone: submittedPhone || account.phone,
      submittedScreenshot: submittedScreenshot || undefined,
    });
  }
  return account;
}

async function verifyObPayTransaction(
  reference: string,
  expectedAmount: number
): Promise<{ verified: boolean; reason?: string }> {
  const apiKey = process.env.OBPAY_API_KEY?.trim();
  if (!apiKey) {
    return { verified: false, reason: 'OBPay API key is not configured.' };
  }
  if (!/^[a-zA-Z0-9._:/-]{4,80}$/.test(reference)) {
    return { verified: false, reason: 'Invalid OBPay transaction reference.' };
  }

  try {
    const response = await fetch(
      `${OBPAY_BASE_URL}/transactions/${encodeURIComponent(reference)}`,
      {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        signal: AbortSignal.timeout(15000),
      }
    );

    const rawText = await response.text();
    let body: {
      success?: boolean;
      status?: string;
      error?: string;
      data?: {
        status?: string;
        currency?: string;
        reference?: string;
        amount?: number;
      };
    } = {};
    try {
      body = JSON.parse(rawText);
    } catch {
      return { verified: false, reason: 'Invalid response from OBPay status check.' };
    }

    if (!response.ok) {
      return { verified: false, reason: body.error || 'Unable to verify transaction with OBPay.' };
    }

    const txStatus = (body.data?.status || body.status || '').toLowerCase();
    const txCurrency = (body.data?.currency || 'UGX').toUpperCase();
    const txAmount = Number(body.data?.amount ?? 0);

    if (txStatus === 'pending') {
      return {
        verified: false,
        reason: 'Payment is still pending. Approve the Mobile Money PIN prompt on your phone, then check again.',
      };
    }

    if (
      (txStatus !== 'successful' &&
        txStatus !== 'success' &&
        txStatus !== 'completed' &&
        txStatus !== 'paid' &&
        txStatus !== 'settled' &&
        txStatus !== 'approved') ||
      txCurrency !== 'UGX' ||
      txAmount < expectedAmount
    ) {
      return { verified: false, reason: 'OBPay payment has not completed or amount does not match.' };
    }

    return { verified: true };
  } catch {
    return { verified: false, reason: 'Network error verifying OBPay transaction.' };
  }
}

interface RawBodyRequest extends Request {
  rawBody?: string;
}

export async function createApiApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(
    express.json({
      limit: '4mb',
      verify: (req, _res, buf) => {
        (req as RawBodyRequest).rawBody = buf.toString('utf8');
      },
    })
  );

  app.use('/api', async (req: Request, res: Response, next: NextFunction) => {
    await ensureStoreSynced();
    if (req.method === 'POST' || req.method === 'PATCH' || req.method === 'PUT' || req.method === 'DELETE') {
      let savedViaJson = false;
      const originalJson = res.json.bind(res);
      res.json = ((body?: unknown) => {
        if (res.statusCode >= 200 && res.statusCode < 400) {
          savedViaJson = true;
          saveStore();
          if (getRemoteKvConfig()) {
            void saveRemoteStore().finally(() => {
              originalJson(body);
            });
            return res;
          }
        }
        return originalJson(body);
      }) as Response['json'];

      res.on('finish', () => {
        if (!savedViaJson && res.statusCode >= 200 && res.statusCode < 400) {
          saveStore();
          void saveRemoteStore();
        }
      });
    }
    next();
  });

  // Check whether an administrator account has already been registered
  app.get('/api/auth/admin-status', (_req: Request, res: Response) => {
    res.json({ adminExists: hasAdminAccount() });
  });

  // One-time administrator registration (locks permanently once an admin exists)
  app.post('/api/auth/admin-register', (req: Request, res: Response) => {
    if (hasAdminAccount()) {
      res.status(409).json({
        error: 'An Administrator account is already registered. Sign in with your Admin credentials.',
      });
      return;
    }

    const body = (req.body ?? {}) as {
      name?: string;
      phone?: string;
      password?: string;
    };

    const cleanName = typeof body.name === 'string' ? body.name.trim() : '';
    const rawPhone = typeof body.phone === 'string' ? body.phone.replace(/\s+/g, '') : '';
    const password = typeof body.password === 'string' ? body.password : '';

    if (cleanName.length < 2 || cleanName.length > 80) {
      res.status(400).json({ error: 'Enter a valid Administrator name (2–80 characters).' });
      return;
    }
    if (!/^(\+?256|0)?7\d{8}$|^\+?\d{9,13}$/.test(rawPhone)) {
      res.status(400).json({ error: 'Enter a valid Ugandan phone number (07XXXXXXXX or +2567XXXXXXXX).' });
      return;
    }
    if (password.trim().length < 6 || password.length > 128) {
      res.status(400).json({ error: 'Administrator password must be between 6 and 128 characters.' });
      return;
    }

    const phoneKey = normalizePhoneKey(rawPhone);
    if (accountIdByPhone.has(phoneKey)) {
      res.status(409).json({ error: 'An account with this phone number already exists.' });
      return;
    }

    const id = 'acct-crest-admin';
    const account: InvestorAccount = {
      id,
      role: 'admin',
      name: cleanName,
      phone: rawPhone,
      passwordHash: hashPassword(password),
      inviteCode: generateSystemInviteCode(),
      balance: 0,
      depositBalance: 0,
      totalInvested: 0,
      totalEarnings: 0,
      referralEarnings: 0,
      checkedInToday: false,
      withdrawFrozen: false,
      createdAt: 'System Admin',
      registeredAtMs: Date.now(),
      activeInvestments: [],
      referrals: [],
      transactions: [],
    };

    accountsById.set(id, account);
    accountIdByPhone.set(phoneKey, id);

    const token = signSessionToken(account.id);
    res.status(201).json({ token, account: serializeAccount(account) });
  });

  // Bootstrap or sign into investor session
  app.post('/api/auth/session', (req: Request, res: Response) => {
    const body = (req.body ?? {}) as {
      mode?: 'login' | 'register';
      name?: string;
      phone?: string;
      email?: string;
      password?: string;
      referralCode?: string;
    };

    const mode = body.mode === 'register' ? 'register' : 'login';

    const rawPhone = typeof body.phone === 'string' ? body.phone.replace(/\s+/g, '') : '';
    const password = typeof body.password === 'string' ? body.password : '';
    if (!/^(\+?256|0)?7\d{8}$|^\+?\d{9,13}$/.test(rawPhone)) {
      res.status(400).json({ error: 'Enter a valid Ugandan phone number.' });
      return;
    }
    if (password.trim().length < 4) {
      res.status(400).json({ error: 'Password must be at least 4 characters.' });
      return;
    }

    const phoneKey = normalizePhoneKey(rawPhone);

    if (mode === 'login') {
      const existingId = accountIdByPhone.get(phoneKey) ?? accountIdByPhone.get(rawPhone);
      const existing = existingId ? accountsById.get(existingId) : undefined;
      if (!existing || !verifyPassword(password, existing.passwordHash)) {
        res.status(401).json({ error: 'Invalid phone number or password.' });
        return;
      }
      const token = signSessionToken(existing.id);
      res.json({ token, account: serializeAccount(existing) });
      return;
    }

    if (accountIdByPhone.has(phoneKey)) {
      res.status(409).json({ error: 'An account with this phone number already exists.' });
      return;
    }

    const cleanName = typeof body.name === 'string' ? body.name.trim() : '';
    if (cleanName.length < 2) {
      res.status(400).json({ error: 'Username is required to register.' });
      return;
    }

    const cleanEmail = normalizeEmail(body.email);
    if (!cleanEmail) {
      res.status(400).json({ error: 'Enter a valid email address for password recovery.' });
      return;
    }
    if (accountIdByEmail.has(cleanEmail)) {
      res.status(409).json({ error: 'An account with this email address already exists.' });
      return;
    }

    const refCode =
      typeof body.referralCode === 'string'
        ? body.referralCode.trim().toUpperCase().replace(/\s+/g, '')
        : '';
    if (!refCode) {
      res.status(400).json({
        error: 'Sponsor Referral Code is required to register.',
      });
      return;
    }

    const referrer = [...accountsById.values()].find(
      (a) => (a.inviteCode || '').trim().toUpperCase().replace(/\s+/g, '') === refCode
    );
    if (!referrer) {
      if (accountsById.size === 0) {
        res.status(400).json({
          error:
            'No active sponsor accounts found on this server yet. Ask the Admin to register first at /admin and share a new referral code.',
        });
        return;
      }
      res.status(400).json({
        error: 'Invalid Sponsor Referral Code. Please check the code with your sponsor and try again.',
      });
      return;
    }

    const id = `acct-${crypto.randomUUID().slice(0, 8)}`;

    const account: InvestorAccount = {
      id,
      role: 'investor',
      name: cleanName,
      phone: rawPhone,
      email: cleanEmail,
      passwordHash: hashPassword(password),
      inviteCode: generateSystemInviteCode(),
      balance: FUNDING_CONSTANTS.registrationBonus,
      depositBalance: 0,
      totalInvested: 0,
      totalEarnings: 0,
      referralEarnings: 0,
      checkedInToday: false,
      withdrawFrozen: false,
      referredByAccountId: referrer.id,
      createdAt: `Today · ${nowLabel()}`,
      registeredAtMs: Date.now(),
      activeInvestments: [],
      referrals: [],
      transactions: [
        {
          id: `tx-${Date.now()}`,
          type: 'bonus',
          label: `Welcome Bonus (Ref: ${refCode})`,
          amount: FUNDING_CONSTANTS.registrationBonus,
          timestamp: `Today · ${nowLabel()}`,
        },
      ],
    };
    accountsById.set(id, account);
    accountIdByPhone.set(phoneKey, id);
    accountIdByEmail.set(cleanEmail, id);

    if (referrer) {
      referrer.referrals.unshift({
        id: `ref-${Date.now()}`,
        name: cleanName,
        level: 1,
        planLevel: 'Registered',
        commissionEarned: 0,
        date: `Today · ${nowLabel()}`,
        referredAccountId: id,
        isActive: false,
      });
    }

    const token = signSessionToken(account.id);
    res.status(201).json({ token, account: serializeAccount(account) });
  });

  app.post('/api/auth/password-reset/request', async (req: Request, res: Response) => {
    const body = (req.body ?? {}) as { email?: string; phone?: string };
    const cleanEmail = normalizeEmail(body.email);
    const rawPhone = typeof body.phone === 'string' ? body.phone.replace(/\s+/g, '') : '';
    if (!cleanEmail) {
      res.status(400).json({ error: 'Enter your registered email address.' });
      return;
    }
    if (!/^(\+?256|0)?7\d{8}$|^\+?\d{9,13}$/.test(rawPhone)) {
      res.status(400).json({ error: 'Enter a valid Ugandan phone number (7XXXXXXXX or 07XXXXXXXX).' });
      return;
    }

    const phoneKey = normalizePhoneKey(rawPhone);
    const existingId = accountIdByPhone.get(phoneKey) ?? accountIdByPhone.get(rawPhone);
    const account = existingId ? accountsById.get(existingId) : undefined;
    const emailMatches = Boolean(
      account &&
        account.role !== 'admin' &&
        account.email &&
        account.email.trim().toLowerCase() === cleanEmail
    );

    let emailed = false;
    if (account && emailMatches) {
      const existingReq = passwordResetRequests.get(account.id);
      const now = Date.now();
      const resetEntry =
        !existingReq ||
        existingReq.status !== 'pending' ||
        existingReq.expiresAtMs <= now ||
        now - existingReq.createdAtMs >= 15_000
          ? createPasswordResetRequest(account)
          : existingReq;
      emailed = await sendPasswordResetEmail({
        to: cleanEmail,
        memberName: account.name,
        code: resetEntry.verificationCode,
      });
    }

    res.json({
      ok: true,
      emailed,
      message: emailed
        ? 'A 6-digit verification code has been sent to your registered email address. Enter it below with your email and phone number.'
        : 'If an investor account matches both that email and phone number, a 6-digit verification code has been issued (sent via email if configured, or available from Crest Foam Support).',
    });
  });

  app.post('/api/auth/password-reset/confirm', (req: Request, res: Response) => {
    const body = (req.body ?? {}) as {
      email?: string;
      phone?: string;
      code?: string;
      newPassword?: string;
    };
    const cleanEmail = normalizeEmail(body.email);
    const rawPhone = typeof body.phone === 'string' ? body.phone.replace(/\s+/g, '') : '';
    const code = typeof body.code === 'string' ? body.code.replace(/\s+/g, '') : '';
    const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';

    if (!cleanEmail) {
      res.status(400).json({ error: 'Enter your registered email address.' });
      return;
    }
    if (!/^(\+?256|0)?7\d{8}$|^\+?\d{9,13}$/.test(rawPhone)) {
      res.status(400).json({ error: 'Enter a valid Ugandan phone number.' });
      return;
    }
    if (!/^\d{6}$/.test(code)) {
      res.status(400).json({ error: 'Enter the 6-digit verification code.' });
      return;
    }
    if (newPassword.trim().length < 6 || newPassword.length > 128) {
      res.status(400).json({ error: 'New password must be between 6 and 128 characters.' });
      return;
    }

    const phoneKey = normalizePhoneKey(rawPhone);
    const existingId = accountIdByPhone.get(phoneKey) ?? accountIdByPhone.get(rawPhone);
    const account = existingId ? accountsById.get(existingId) : undefined;

    if (
      !account ||
      account.role === 'admin' ||
      !account.email ||
      account.email.trim().toLowerCase() !== cleanEmail
    ) {
      res.status(400).json({ error: 'Email address and phone number do not match an investor account.' });
      return;
    }

    const resetReq = passwordResetRequests.get(account.id);
    const now = Date.now();
    if (!resetReq || resetReq.status !== 'pending' || resetReq.expiresAtMs <= now) {
      if (resetReq && resetReq.expiresAtMs <= now) {
        resetReq.status = 'expired';
      }
      res.status(400).json({
        error: 'Reset verification code has expired or does not exist. Request a new reset code.',
      });
      return;
    }

    if (resetReq.attempts >= PASSWORD_RESET_MAX_ATTEMPTS) {
      resetReq.status = 'expired';
      res.status(429).json({
        error: 'Too many failed code attempts. Request a new password reset code.',
      });
      return;
    }

    if (!verifyResetCodeHash(code, resetReq.codeHash)) {
      resetReq.attempts += 1;
      if (resetReq.attempts >= PASSWORD_RESET_MAX_ATTEMPTS) {
        resetReq.status = 'expired';
      }
      const remaining = Math.max(0, PASSWORD_RESET_MAX_ATTEMPTS - resetReq.attempts);
      res.status(400).json({
        error:
          remaining > 0
            ? `Incorrect verification code. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`
            : 'Too many failed code attempts. Request a new password reset code.',
      });
      return;
    }

    account.passwordHash = hashPassword(newPassword);
    account.tokenVersion = (account.tokenVersion ?? 0) + 1;
    resetReq.status = 'used';
    passwordResetRequests.delete(account.id);

    res.json({
      ok: true,
      message: 'Your password has been reset. You can now sign in with your new password.',
    });
  });

  app.get('/api/account', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const account = accountsById.get(req.accountId!);
    if (!account) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    const sprintReset = syncL1SprintWindow(account);
    const unlocked = awardTeamMilestonesIfEligible(account);
    if (sprintReset || unlocked.length > 0) {
      saveStore();
    }
    res.json({ account: serializeAccount(account) });
  });

  app.patch('/api/account/profile', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const account = accountsById.get(req.accountId!);
    if (!account) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    const body = (req.body ?? {}) as { name?: string; phone?: string; email?: string };
    const nextName = typeof body.name === 'string' ? body.name.trim() : '';
    const nextPhone = typeof body.phone === 'string' ? body.phone.trim() : '';
    const nextEmail = typeof body.email === 'string' && body.email.trim() ? normalizeEmail(body.email) : undefined;
    if (nextName.length < 2 || nextPhone.length < 9) {
      res.status(400).json({ error: 'Provide a valid username and phone number.' });
      return;
    }
    if (typeof body.email === 'string' && body.email.trim() && !nextEmail) {
      res.status(400).json({ error: 'Enter a valid email address.' });
      return;
    }
    if (nextEmail) {
      const existingEmailOwner = accountIdByEmail.get(nextEmail);
      if (existingEmailOwner && existingEmailOwner !== account.id) {
        res.status(409).json({ error: 'This email address is already linked to another account.' });
        return;
      }
      if (account.email) {
        accountIdByEmail.delete(account.email.trim().toLowerCase());
      }
      account.email = nextEmail;
      accountIdByEmail.set(nextEmail, account.id);
    }
    account.name = nextName;
    account.phone = nextPhone;
    res.json({ account: serializeAccount(account) });
  });

  app.post('/api/account/change-password', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const account = accountsById.get(req.accountId!);
    if (!account) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }

    const body = (req.body ?? {}) as {
      currentPassword?: string;
      newPassword?: string;
    };
    const currentPassword = typeof body.currentPassword === 'string' ? body.currentPassword : '';
    const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';

    if (!currentPassword || !verifyPassword(currentPassword, account.passwordHash)) {
      res.status(401).json({ error: 'Current password is incorrect.' });
      return;
    }
    if (newPassword.trim().length < 6 || newPassword.length > 128) {
      res.status(400).json({ error: 'New password must be between 6 and 128 characters.' });
      return;
    }
    if (newPassword === currentPassword) {
      res.status(400).json({ error: 'New password must be different from your current password.' });
      return;
    }

    account.passwordHash = hashPassword(newPassword);
    account.tokenVersion = (account.tokenVersion ?? 0) + 1;
    const token = signSessionToken(account.id);

    res.json({
      ok: true,
      token,
      message: 'Account password updated securely.',
    });
  });

  app.post('/api/account/bind-withdraw', requireAuth, requireInvestor, (req: AuthenticatedRequest, res: Response) => {
    const account = accountsById.get(req.accountId!);
    if (!account) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }

    const hasPendingWithdraw = account.transactions.some(
      (tx) => tx.type === 'withdraw' && tx.verificationState === 'pending'
    );
    if (hasPendingWithdraw) {
      res.status(409).json({
        error:
          'You have a pending withdrawal awaiting Admin verification. Wait until it is processed before changing your bound account.',
      });
      return;
    }

    const body = (req.body ?? {}) as {
      provider?: string;
      accountName?: string;
      phone?: string;
    };
    if (body.provider !== 'MTN MoMo' && body.provider !== 'Airtel Money') {
      res.status(400).json({ error: 'Select a valid withdrawal network (MTN MoMo or Airtel Money).' });
      return;
    }
    const accountName = typeof body.accountName === 'string' ? body.accountName.trim() : '';
    if (accountName.length < 2 || accountName.length > 80) {
      res.status(400).json({
        error: 'Enter the registered Mobile Money account name (2–80 characters).',
      });
      return;
    }
    const rawPhone = typeof body.phone === 'string' ? body.phone.trim() : '';
    const normalizedPhone = normalizeUgandaMsisdn(rawPhone);
    if (!normalizedPhone) {
      res.status(400).json({
        error: 'Enter a valid Ugandan Mobile Money phone number to bind (e.g., 0772000111).',
      });
      return;
    }

    account.boundWithdrawAccount = {
      provider: body.provider,
      accountName,
      phone: normalizedPhone,
      boundAt: `Today · ${nowLabel()}`,
    };

    res.json({
      account: serializeAccount(account),
      message: `Bound withdrawal account: ${body.provider} (${accountName} · ${normalizedPhone}).`,
    });
  });

  app.post('/api/account/checkin', requireAuth, requireInvestor, (req: AuthenticatedRequest, res: Response) => {
    const account = accountsById.get(req.accountId!);
    if (!account) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    syncDailyAccountResets(account);
    if (account.checkedInToday) {
      res.status(400).json({ error: 'Daily check-in already claimed today. Resets at 12:00 AM midnight.' });
      return;
    }
    account.checkedInToday = true;
    account.lastCheckinDateKey = getKampalaDateKey();
    account.balance += FUNDING_CONSTANTS.dailyCheckinBonus;
    account.totalEarnings += FUNDING_CONSTANTS.dailyCheckinBonus;
    account.transactions.unshift({
      id: `tx-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      type: 'checkin',
      label: 'Daily Check-in Bonus',
      amount: FUNDING_CONSTANTS.dailyCheckinBonus,
      timestamp: `Today · ${nowLabel()}`,
      channel: 'Daily Reward',
      status: 'Credited Automatically',
      verificationState: 'verified',
    });
    res.json({
      account: serializeAccount(account),
      message: 'Daily check-in (+300 UGX) credited automatically.',
    });
  });

  app.post('/api/plans/activate', requireAuth, requireInvestor, (req: AuthenticatedRequest, res: Response) => {
    const account = accountsById.get(req.accountId!);
    if (!account) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    const body = (req.body ?? {}) as { planId?: string };
    const plan = VIP_PLANS.find((p) => p.id === body.planId);
    if (!plan) {
      res.status(400).json({ error: 'Invalid VIP mattress plan selected.' });
      return;
    }
    if (account.depositBalance < plan.investAmount) {
      const needed = Math.max(0, plan.investAmount - account.depositBalance);
      res.status(400).json({
        error: `Mattress plans require deposited money only (welcome bonus cannot be used to buy a mattress). Deposit ${formatUGX(needed)} more to activate ${plan.level}.`,
      });
      return;
    }
    if (account.balance < plan.investAmount) {
      res.status(400).json({
        error: `Need ${formatUGX(plan.investAmount - account.balance)} more to activate ${plan.level}.`,
      });
      return;
    }
    account.depositBalance -= plan.investAmount;
    account.balance -= plan.investAmount;
    account.totalInvested += plan.investAmount;
    account.activeInvestments.unshift({
      id: `inv-${Date.now()}`,
      plan,
      daysCompleted: 0,
      lastCollectedDay: 0,
    });
    account.transactions.unshift({
      id: `tx-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      type: 'invest',
      label: `Activated ${plan.level} · ${plan.mattressLine}`,
      amount: -plan.investAmount,
      timestamp: `Today · ${nowLabel()}`,
      channel: 'Mattress Plan',
      status: 'Plan Activated',
      verificationState: 'verified',
    });

    // Credit 25-2-1 referral commission automatically up the sponsor chain after successful plan purchase
    const tiers: Array<{ level: 1 | 2 | 3; rate: number }> = [
      { level: 1, rate: FUNDING_CONSTANTS.level1CommissionRate },
      { level: 2, rate: FUNDING_CONSTANTS.level2CommissionRate },
      { level: 3, rate: FUNDING_CONSTANTS.level3CommissionRate },
    ];
    let sponsorId = account.referredByAccountId;
    for (const tier of tiers) {
      if (!sponsorId) break;
      const sponsor = accountsById.get(sponsorId);
      if (!sponsor) break;
      const comm = Math.round(plan.investAmount * tier.rate);
      let refEntry = sponsor.referrals.find((r) => r.referredAccountId === account.id);
      if (refEntry) {
        refEntry.isActive = true;
        refEntry.planLevel = plan.level;
        refEntry.commissionEarned += comm;
      } else {
        refEntry = {
          id: `ref-${Date.now()}-${tier.level}-${crypto.randomBytes(2).toString('hex')}`,
          name: account.name,
          level: tier.level,
          planLevel: plan.level,
          commissionEarned: comm,
          date: `Today · ${nowLabel()}`,
          referredAccountId: account.id,
          isActive: true,
        };
        sponsor.referrals.unshift(refEntry);
      }
      sponsor.balance += comm;
      sponsor.referralEarnings += comm;
      sponsor.transactions.unshift({
        id: `tx-${Date.now()}-${tier.level}-${crypto.randomBytes(2).toString('hex')}`,
        type: 'referral',
        label: `L${tier.level} Referral Commission (${tier.rate * 100}% · ${account.name})`,
        amount: comm,
        timestamp: `Today · ${nowLabel()}`,
        channel: `Level ${tier.level} Team`,
        status: 'Credited After Purchase',
        verificationState: 'verified',
        referralId: refEntry.id,
      });
      if (tier.level === 1) {
        recordActiveL1SprintForSponsor(sponsor, account.id);
      }
      awardTeamMilestonesIfEligible(sponsor);
      sponsorId = sponsor.referredByAccountId;
    }

    res.json({ account: serializeAccount(account), plan });
  });

  app.post('/api/plans/:id/collect', requireAuth, requireInvestor, (req: AuthenticatedRequest, res: Response) => {
    const account = accountsById.get(req.accountId!);
    if (!account) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    const target = account.activeInvestments.find((inv) => inv.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'Active plan not found.' });
      return;
    }
    if (target.daysCompleted >= target.plan.cycleDays) {
      res.status(400).json({ error: 'This 100-day cycle is already complete.' });
      return;
    }
    target.daysCompleted += 1;
    target.lastCollectedDay = target.daysCompleted;
    account.balance += target.plan.dailyIncome;
    account.totalEarnings += target.plan.dailyIncome;
    account.transactions.unshift({
      id: `tx-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      type: 'yield',
      label: `${target.plan.level} Daily Income (Day ${target.daysCompleted})`,
      amount: target.plan.dailyIncome,
      timestamp: `Today · ${nowLabel()}`,
      channel: target.plan.mattressLine,
      status: 'Credited Automatically',
      verificationState: 'verified',
      investmentId: target.id,
    });
    res.json({
      account: serializeAccount(account),
      collected: target.plan.dailyIncome,
      pendingVerification: false,
    });
  });

  // Payment Gateway Status (never exposes secret keys)
  app.get('/api/payments/status', requireAuth, (_req: AuthenticatedRequest, res: Response) => {
    const gatewayConfigured = Boolean(process.env.OBPAY_API_KEY?.trim());
    res.json({
      gatewayConfigured,
      provider: 'OBPay Uganda (UGX)',
      channels: ['MTN MoMo', 'Airtel Money', 'Card / Bank'],
      currency: 'UGX',
    });
  });

  // Public non-sensitive checkout summary for hosted ?pay=txRef link
  app.get('/api/payments/link/:txRef', async (req: Request, res: Response) => {
    const txRef = typeof req.params.txRef === 'string' ? req.params.txRef.trim() : '';
    const pending = pendingPayments.get(txRef);
    if (!pending) {
      res.status(404).json({ error: 'Payment link not found or expired.' });
      return;
    }
    if (pending.mode === 'live' && pending.status === 'pending') {
      const check = await verifyObPayTransaction(pending.txRef, pending.amount);
      if (check.verified) {
        pending.pinConfirmed = true;
        markPendingDepositGatewayReceived(pending, `OBPay #${pending.txRef}`);
      }
    }
    const plan = pending.planId ? VIP_PLANS.find((p) => p.id === pending.planId) : undefined;
    res.json({
      txRef: pending.txRef,
      amount: pending.amount,
      provider: pending.provider,
      status: pending.status,
      mode: pending.mode,
      planLabel: plan ? `${plan.level} · ${plan.mattressLine}` : 'Wallet Deposit',
    });
  });

  function isDuplicateSubmittedTxId(txId: string, excludeTxRef?: string): boolean {
    const target = txId.trim().toLowerCase();
    if (!target) return false;
    for (const acct of accountsById.values()) {
      for (const tx of acct.transactions) {
        if (
          tx.type === 'deposit' &&
          tx.verificationState !== 'rejected' &&
          tx.txRef !== excludeTxRef &&
          typeof tx.submittedTxId === 'string' &&
          tx.submittedTxId.trim().toLowerCase() === target
        ) {
          return true;
        }
      }
    }
    return false;
  }

  // Create OBPay Collection / Deposit Request
  app.post('/api/payments/create-link', requireAuth, requireInvestor, async (req: AuthenticatedRequest, res: Response) => {
    const account = accountsById.get(req.accountId!);
    if (!account) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }

    const body = (req.body ?? {}) as {
      amount?: number;
      provider?: string;
      planId?: string;
      phone?: string;
      transactionId?: string;
    };

    const amount = Math.floor(Number(body.amount) || 0);
    if (!Number.isFinite(amount) || amount < FUNDING_CONSTANTS.minDeposit || amount > 100_000_000) {
      res.status(400).json({
        error: `Deposit amount must be between ${formatUGX(FUNDING_CONSTANTS.minDeposit)} and ${formatUGX(100_000_000)}.`,
      });
      return;
    }

    const provider =
      body.provider === 'Airtel Money' || body.provider === 'Card / Bank'
        ? body.provider
        : 'MTN MoMo';

    const plan = body.planId ? VIP_PLANS.find((p) => p.id === body.planId) : undefined;
    const txRef = `OBP-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const apiKey = process.env.OBPAY_API_KEY?.trim();
    const rawPhone =
      typeof body.phone === 'string' && body.phone.trim().length > 0
        ? body.phone.trim()
        : account.phone;
    const normalizedPhone = normalizeUgandaMsisdn(rawPhone);
    if (provider !== 'Card / Bank' && !normalizedPhone) {
      res.status(400).json({
        error: 'Enter a valid Ugandan Mobile Money number (e.g., 0772000111 or +256772000111).',
      });
      return;
    }
    const customerPhone = normalizedPhone ?? rawPhone.replace(/\s+/g, '');
    const rawSubmittedTxId = typeof body.transactionId === 'string' ? body.transactionId.trim() : '';

    if (rawSubmittedTxId.length > 0) {
      if (rawSubmittedTxId.length < 4 || rawSubmittedTxId.length > 80 || !/^[a-zA-Z0-9._:/-]+$/.test(rawSubmittedTxId)) {
        res.status(400).json({
          error: 'Enter a valid payment reference (4–80 characters).',
        });
        return;
      }
      if (isDuplicateSubmittedTxId(rawSubmittedTxId)) {
        res.status(409).json({
          error: 'This payment reference has already been submitted.',
        });
        return;
      }
    }

    const submittedTxId = rawSubmittedTxId || undefined;

    if (apiKey) {
      try {
        const redirectBase = getSafeRedirectBase(req);
        const discoverSubMerchantCandidates = async (): Promise<string[]> => {
          const candidates: string[] = [];
          const collectCandidate = (val: unknown) => {
            if (typeof val === 'string' && val.trim() && !candidates.includes(val.trim())) {
              candidates.push(val.trim());
            }
          };
          for (const endpoint of ['/sub-merchants', '/account']) {
            try {
              const lookupRes = await fetch(`${OBPAY_BASE_URL}${endpoint}`, {
                method: 'GET',
                headers: {
                  Authorization: `Bearer ${apiKey}`,
                  'Content-Type': 'application/json',
                },
                signal: AbortSignal.timeout(10000),
              });
              if (lookupRes.ok) {
                const lookupJson = (await lookupRes.json()) as {
                  sub_merchant_id?: string;
                  merchant_id?: string;
                  data?: {
                    sub_merchant_id?: string;
                    merchant_id?: string;
                    id?: string;
                    sub_merchants?: Array<{ merchant_id?: string; sub_merchant_id?: string; id?: string }>;
                    items?: Array<{ merchant_id?: string; sub_merchant_id?: string; id?: string }>;
                  };
                  sub_merchants?: Array<{ merchant_id?: string; sub_merchant_id?: string; id?: string }>;
                };
                collectCandidate(lookupJson.sub_merchant_id);
                collectCandidate(lookupJson.data?.sub_merchant_id);
                const list = [
                  ...(lookupJson.sub_merchants ?? []),
                  ...(lookupJson.data?.sub_merchants ?? []),
                  ...(lookupJson.data?.items ?? []),
                ];
                for (const item of list) {
                  collectCandidate(item?.merchant_id);
                  collectCandidate(item?.sub_merchant_id);
                  collectCandidate(item?.id);
                }
                collectCandidate(lookupJson.data?.merchant_id);
                collectCandidate(lookupJson.merchant_id);
                collectCandidate(lookupJson.data?.id);
              }
            } catch {
              // Ignore optional sub-merchant discovery errors
            }
          }
          return candidates;
        };

        let effectiveSubMerchantId = getEffectiveSubMerchantId();
        if (!effectiveSubMerchantId) {
          const preDiscovered = await discoverSubMerchantCandidates();
          if (preDiscovered.length > 0) {
            effectiveSubMerchantId = preDiscovered[0];
          }
        }
        const collectPayload: Record<string, unknown> = {
          reference: txRef,
          amount,
          currency: 'UGX',
          customer_name: account.name || 'Crest Investor',
          callback_url: `${redirectBase}/api/payments/webhook`,
          redirect_url: `${redirectBase}/?payment_ref=${encodeURIComponent(txRef)}`,
          description: plan
            ? `Crest Foam ${plan.level} (${plan.mattressLine})`
            : 'Crest Foam Wallet Deposit',
        };
        if (effectiveSubMerchantId) {
          collectPayload.sub_merchant_id = effectiveSubMerchantId;
        }
        if (provider === 'Card / Bank') {
          collectPayload.payment_method = 'card';
          if (normalizedPhone) collectPayload.phone_number = customerPhone;
        } else {
          collectPayload.phone_number = customerPhone;
        }

        type ObPayCollectResponse = {
          success?: boolean;
          status?: string;
          message?: string;
          error?: string;
          data?: {
            reference?: string;
            status?: string;
            prompt_sent?: boolean;
            message?: string;
            checkout_url?: string | null;
          };
        };

        const postCollect = async (payloadToSend: Record<string, unknown>) => {
          const resp = await fetch(`${OBPAY_BASE_URL}/collect`, {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${apiKey}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify(payloadToSend),
            signal: AbortSignal.timeout(15000),
          });
          const text = await resp.text();
          let parsed: ObPayCollectResponse = {};
          let validJson = true;
          try {
            parsed = JSON.parse(text);
          } catch {
            validJson = false;
            console.error(
              'OBPay non-JSON collect response:',
              resp.status,
              resp.headers.get('content-type')
            );
          }
          return { resp, parsed, validJson };
        };

        let { resp: obPayResponse, parsed: obPayData, validJson } = await postCollect(collectPayload);
        if (!validJson) {
          res.status(502).json({
            error: 'Unexpected response from OBPay Mobile Money gateway.',
          });
          return;
        }

        const initialMsg = `${obPayData.error || ''} ${obPayData.message || ''}`.toLowerCase();
        const needsSubMerchant =
          initialMsg.includes('sub_merchant_id') ||
          initialMsg.includes('sub-merchant') ||
          initialMsg.includes('sub merchant');
        if ((!obPayResponse.ok || obPayData.success === false) && needsSubMerchant) {
          const candidates = await discoverSubMerchantCandidates();
          for (const candidateId of candidates) {
            if (candidateId === effectiveSubMerchantId) continue;
            const retry = await postCollect({
              ...collectPayload,
              sub_merchant_id: candidateId,
            });
            if (retry.validJson && retry.resp.ok && retry.parsed.success !== false) {
              obPayResponse = retry.resp;
              obPayData = retry.parsed;
              obPaySubMerchantId = candidateId;
              saveStore();
              break;
            }
          }
        }
        if (obPayResponse.ok && obPayData.success !== false && effectiveSubMerchantId && !obPaySubMerchantId) {
          obPaySubMerchantId = effectiveSubMerchantId;
          saveStore();
        }

        if (!obPayResponse.ok || obPayData.success === false) {
          const rawErr = obPayData.error || obPayData.message || '';
          const friendlyError = rawErr.toLowerCase().includes('sub_merchant_id')
            ? 'OBPay requires your Sub-Merchant ID (sub_merchant_id). Copy the merchant_id OBPay gave your sub-merchant in your OBPay Dashboard, then save it in Admin Dashboard -> OBPay Settings (or set OBPAY_SUB_MERCHANT_ID in Secrets).'
            : rawErr ||
              'OBPay could not send the Mobile Money PIN prompt. Check your number and try again.';
          res.status(obPayResponse.status >= 400 && obPayResponse.status < 500 ? 400 : 502).json({
            error: friendlyError,
          });
          return;
        }

        const remoteLink = obPayData.data?.checkout_url;
        const promptSent = Boolean(obPayData.data?.prompt_sent);
        const safeUrl =
          typeof remoteLink === 'string' && remoteLink.startsWith('https://')
            ? remoteLink
            : `${redirectBase}/?pay=${encodeURIComponent(txRef)}`;

        const pending: PendingPayment = {
          txRef,
          accountId: account.id,
          amount,
          provider,
          planId: plan?.id ?? null,
          mode: 'live',
          checkoutUrl: safeUrl,
          status: 'pending',
          pinConfirmed: false,
          createdAt: nowLabel(),
        };
        pendingPayments.set(txRef, pending);

        const refLabel = submittedTxId || txRef;
        account.transactions.unshift({
          id: `tx-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
          type: 'deposit',
          label: `Deposit via ${provider} · No: ${customerPhone} · Ref: ${refLabel}`,
          amount,
          timestamp: `Today · ${nowLabel()}`,
          channel: provider,
          status: 'Step 1 · Confirm Mobile Money PIN',
          verificationState: 'pending',
          txRef,
          submittedTxId,
          submittedPhone: customerPhone,
        });

        res.json({
          txRef,
          amount,
          provider,
          phone: customerPhone,
          mode: 'live',
          promptSent,
          pinConfirmed: false,
          message:
            obPayData.data?.message ||
            `Mobile Money PIN prompt sent to ${customerPhone}. Confirm your PIN on your phone to unlock Step 2.`,
          checkoutUrl: safeUrl,
          account: serializeAccount(account),
        });
        return;
      } catch {
        res.status(502).json({
          error: 'Network error reaching OBPay to send Mobile Money PIN prompt. Try again shortly.',
        });
        return;
      }
    }

    // Step 1 Deposit Initiated (offline/sandbox mode without OBPay key) -> PIN confirmation required before Step 2
    const redirectBase = getSafeRedirectBase(req);
    const obPayLink = `${redirectBase}/?pay=${encodeURIComponent(txRef)}`;
    const pending: PendingPayment = {
      txRef,
      accountId: account.id,
      amount,
      provider,
      planId: plan?.id ?? null,
      mode: 'crest_pay',
      checkoutUrl: obPayLink,
      status: 'pending',
      pinConfirmed: false,
      createdAt: nowLabel(),
    };
    pendingPayments.set(txRef, pending);

    account.transactions.unshift({
      id: `tx-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      type: 'deposit',
      label: `Deposit via ${provider} · No: ${customerPhone} · Ref: ${txRef}`,
      amount,
      timestamp: `Today · ${nowLabel()}`,
      channel: provider,
      status: 'Step 1 · Confirm Mobile Money PIN',
      verificationState: 'pending',
      txRef,
      submittedTxId,
      submittedPhone: customerPhone,
    });

    res.json({
      txRef,
      amount,
      provider,
      phone: customerPhone,
      mode: 'crest_pay',
      pinConfirmed: false,
      checkoutUrl: obPayLink,
      message: `Confirm your Mobile Money PIN for ${formatUGX(amount)} (${customerPhone}) to continue to Step 2.`,
      account: serializeAccount(account),
    });
  });

  // Step 1B Gate: Verify Mobile Money PIN confirmation before unlocking Step 2
  app.post('/api/payments/confirm-pin', requireAuth, requireInvestor, async (req: AuthenticatedRequest, res: Response) => {
    const body = (req.body ?? {}) as {
      txRef?: string;
      pinConfirmed?: boolean;
    };
    const txRef = typeof body.txRef === 'string' ? body.txRef.trim() : '';
    const pending = pendingPayments.get(txRef);

    if (!pending || pending.accountId !== req.accountId) {
      res.status(404).json({ error: 'Deposit session not found for this account. Start at Step 1 again.' });
      return;
    }

    const account = accountsById.get(pending.accountId);
    if (!account) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }

    if (pending.status === 'settled' || pending.pinConfirmed) {
      res.json({
        confirmed: true,
        txRef: pending.txRef,
        gatewayConfirmed: pending.mode === 'live',
        account: serializeAccount(account),
        message: 'Mobile Money PIN confirmed. Continue to Step 2.',
      });
      return;
    }

    if (pending.mode === 'live') {
      const gatewayResult = await verifyObPayTransaction(pending.txRef, pending.amount);
      if (!gatewayResult.verified) {
        res.status(400).json({
          confirmed: false,
          error:
            gatewayResult.reason ||
            'Mobile Money PIN has not been confirmed yet. Enter your MoMo PIN on your phone, then check again.',
        });
        return;
      }
      pending.pinConfirmed = true;
      const txRecord = account.transactions.find((t) => t.txRef === pending.txRef);
      if (txRecord) {
        txRecord.gatewayConfirmed = true;
        txRecord.status = 'PIN Confirmed · Submit Step 2 Proof';
      }
      res.json({
        confirmed: true,
        txRef: pending.txRef,
        gatewayConfirmed: true,
        account: serializeAccount(account),
        message: 'Mobile Money PIN confirmed! Now enter your Transaction ID, number, and screenshot in Step 2.',
      });
      return;
    }

    if (body.pinConfirmed !== true) {
      res.status(400).json({
        confirmed: false,
        error: 'Confirm that you entered your Mobile Money PIN before continuing to Step 2.',
      });
      return;
    }

    pending.pinConfirmed = true;
    const txRecord = account.transactions.find((t) => t.txRef === pending.txRef);
    if (txRecord) {
      txRecord.status = 'PIN Confirmed · Submit Step 2 Proof';
    }
    res.json({
      confirmed: true,
      txRef: pending.txRef,
      gatewayConfirmed: false,
      account: serializeAccount(account),
      message: 'Mobile Money PIN confirmed! Now enter your Transaction ID, number, and screenshot in Step 2.',
    });
  });

  // Step 2: Submit Transaction ID, Phone Number, and Screenshot for Admin approval
  app.post('/api/payments/verify', requireAuth, requireInvestor, async (req: AuthenticatedRequest, res: Response) => {
    const body = (req.body ?? {}) as {
      txRef?: string;
      transactionId?: string;
      payerPhone?: string;
      screenshotDataUrl?: string;
    };
    const txRef = typeof body.txRef === 'string' ? body.txRef.trim() : '';
    const pending = pendingPayments.get(txRef);

    if (!pending || pending.accountId !== req.accountId) {
      res.status(404).json({ error: 'Deposit session not found for this account. Start at Step 1 again.' });
      return;
    }

    if (pending.status === 'settled') {
      const account = accountsById.get(pending.accountId)!;
      res.json({
        alreadySettled: true,
        account: serializeAccount(account),
        message: 'This deposit has already been verified by Admin.',
      });
      return;
    }

    if (!pending.pinConfirmed && pending.mode === 'live') {
      const quickCheck = await verifyObPayTransaction(pending.txRef, pending.amount);
      if (quickCheck.verified) {
        pending.pinConfirmed = true;
      }
    }

    if (!pending.pinConfirmed) {
      res.status(403).json({
        error: 'Confirm your Mobile Money PIN prompt first before continuing to Step 2.',
      });
      return;
    }

    const rawTxId = typeof body.transactionId === 'string' ? body.transactionId.trim() : '';
    if (rawTxId.length < 4 || rawTxId.length > 80 || !/^[a-zA-Z0-9._:/-]+$/.test(rawTxId)) {
      res.status(400).json({ error: 'Enter a valid Transaction ID (4–80 letters/numbers).' });
      return;
    }
    if (isDuplicateSubmittedTxId(rawTxId, pending.txRef)) {
      res.status(409).json({
        error: 'This Transaction ID has already been submitted on another deposit.',
      });
      return;
    }

    const rawPhone = typeof body.payerPhone === 'string' ? body.payerPhone.trim() : '';
    const normalizedPhone = rawPhone ? normalizeUgandaMsisdn(rawPhone) : null;
    if (!rawPhone || (pending.provider !== 'Card / Bank' && !normalizedPhone) || (pending.provider === 'Card / Bank' && rawPhone.length < 6)) {
      res.status(400).json({
        error: 'Enter a valid Mobile Money phone number (e.g., 0772000111).',
      });
      return;
    }
    const cleanPhone = normalizedPhone || rawPhone.replace(/\s+/g, '');

    const cleanScreenshot = sanitizeScreenshotDataUrl(body.screenshotDataUrl);
    if (!cleanScreenshot) {
      res.status(400).json({
        error: 'Upload a valid payment screenshot image (PNG, JPG, or WebP, max 2 MB).',
      });
      return;
    }

    let gatewayConfirmed = Boolean(pending.pinConfirmed && pending.mode === 'live');
    if (pending.mode === 'live' && !gatewayConfirmed) {
      let gatewayResult = await verifyObPayTransaction(pending.txRef, pending.amount);
      if (!gatewayResult.verified) {
        gatewayResult = await verifyObPayTransaction(rawTxId, pending.amount);
      }
      gatewayConfirmed = gatewayResult.verified;
    }

    const updated = markPendingDepositGatewayReceived(
      pending,
      rawTxId,
      rawTxId,
      cleanPhone,
      cleanScreenshot,
      gatewayConfirmed
    );

    res.json({
      pendingAdminVerification: true,
      gatewayConfirmed,
      account: serializeAccount(updated!),
      txRef: pending.txRef,
      message: gatewayConfirmed
        ? 'OBPay & payment screenshot submitted. Awaiting Admin approval to credit your wallet.'
        : 'Transaction ID, number, and screenshot submitted for Admin approval.',
    });
  });

  // OBPay Server Webhook
  app.post('/api/payments/webhook', async (req: Request, res: Response) => {
    const event = (req.body ?? {}) as {
      event?: string;
      status?: string;
      reference?: string;
      data?: { reference?: string; tx_ref?: string; status?: string };
    };

    // Read-only reachability ping from OBPay dashboard "Test" button (no state mutation)
    if (event.event === 'test.ping') {
      res.status(200).json({ received: true, test: true });
      return;
    }

    const webhookSecret = process.env.OBPAY_WEBHOOK_SECRET;
    const rawHeaderValue =
      req.headers['x-obpay-signature'] ||
      req.headers['x-webhook-secret'] ||
      req.headers['x-signature'];
    const rawHeader = Array.isArray(rawHeaderValue) ? rawHeaderValue[0] : rawHeaderValue;
    const signatureHeader =
      typeof rawHeader === 'string'
        ? rawHeader.replace(/^sha256=/i, '').trim()
        : '';

    if (!webhookSecret || !signatureHeader) {
      res.status(401).json({ error: 'OBPay webhook signature missing or unconfigured.' });
      return;
    }

    const payloadToSign = (req as RawBodyRequest).rawBody ?? JSON.stringify(req.body ?? {});
    const expectedHmac = crypto
      .createHmac('sha256', webhookSecret)
      .update(payloadToSign)
      .digest('hex');

    const sigBuf = Buffer.from(signatureHeader, 'utf8');
    const directBuf = Buffer.from(webhookSecret, 'utf8');
    const hmacBuf = Buffer.from(expectedHmac, 'utf8');

    const matchesHmac =
      sigBuf.length === hmacBuf.length && crypto.timingSafeEqual(sigBuf, hmacBuf);
    const matchesDirect =
      sigBuf.length === directBuf.length && crypto.timingSafeEqual(sigBuf, directBuf);

    if (!matchesHmac && !matchesDirect) {
      res.status(401).json({ error: 'Invalid OBPay webhook signature.' });
      return;
    }

    const txRef =
      (typeof event.data?.reference === 'string' && event.data.reference) ||
      (typeof event.data?.tx_ref === 'string' && event.data.tx_ref) ||
      (typeof event.reference === 'string' && event.reference) ||
      '';
    const eventStatus = (event.data?.status || event.status || '').toLowerCase();
    const pending = pendingPayments.get(txRef);

    if (
      (eventStatus === 'successful' || eventStatus === 'success' || eventStatus === 'completed') &&
      pending &&
      pending.status === 'pending'
    ) {
      const verification = await verifyObPayTransaction(pending.txRef, pending.amount);
      if (verification.verified) {
        pending.pinConfirmed = true;
        markPendingDepositGatewayReceived(pending, `OBPay Webhook #${pending.txRef}`);
      }
    }

    res.status(200).json({ received: true });
  });

  // Withdrawal Request — Queued for Admin Verification (OBPay payout executes on Admin approval)
  async function dispatchObPayPayout(params: {
    req: Request;
    apiKey: string;
    payoutPhone: string;
    fallbackName: string;
    netAmount: number;
  }): Promise<
    | { ok: true; txRef: string }
    | { ok: false; error: string }
  > {
    const { req, apiKey, payoutPhone, fallbackName, netAmount } = params;
    try {
      const redirectBase = getSafeRedirectBase(req);
      let registeredName = fallbackName || 'Crest Investor';
      try {
        const verifyNameRes = await fetch(`${OBPAY_BASE_URL}/verify-name`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ phone_number: payoutPhone }),
          signal: AbortSignal.timeout(15000),
        });
        if (verifyNameRes.ok) {
          const nameJson = (await verifyNameRes.json()) as {
            data?: { name_found?: boolean; customer_name?: string };
          };
          if (nameJson.data?.name_found && nameJson.data.customer_name) {
            registeredName = nameJson.data.customer_name;
          }
        }
      } catch {
        // Fallback to bound account name or investor name
      }

      const payoutRef = `OBP-PAY-${Date.now().toString(36).toUpperCase()}`;
      const activeSubMerchantId = getEffectiveSubMerchantId();
      const payoutBody: Record<string, unknown> = {
        amount: netAmount,
        currency: 'UGX',
        phone_number: payoutPhone,
        customer_name: registeredName,
        reference: payoutRef,
        callback_url: `${redirectBase}/api/payments/webhook`,
        description: 'Crest Foam Automatic Yield Payout',
      };
      if (activeSubMerchantId) {
        payoutBody.sub_merchant_id = activeSubMerchantId;
      }
      const payoutRes = await fetch(`${OBPAY_BASE_URL}/payouts`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payoutBody),
        signal: AbortSignal.timeout(15000),
      });
      const payoutText = await payoutRes.text();
      let payoutData: {
        success?: boolean;
        status?: string;
        message?: string;
        error?: string;
        data?: { reference?: string };
      } = {};
      try {
        payoutData = JSON.parse(payoutText);
      } catch {
        return { ok: false, error: 'Unexpected response from OBPay payout gateway.' };
      }
      const okStatus = (payoutData.status || '').toLowerCase();
      if (
        !payoutRes.ok ||
        payoutData.success === false ||
        (okStatus && okStatus !== 'success' && okStatus !== 'pending' && okStatus !== 'successful')
      ) {
        return {
          ok: false,
          error: payoutData.error || payoutData.message || 'OBPay payout transfer failed.',
        };
      }
      return { ok: true, txRef: payoutData.data?.reference || payoutRef };
    } catch {
      return { ok: false, error: 'Unable to reach OBPay payout gateway.' };
    }
  }

  app.post('/api/payments/payout', requireAuth, requireInvestor, async (req: AuthenticatedRequest, res: Response) => {
    const account = accountsById.get(req.accountId!);
    if (!account) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }

    if (account.withdrawFrozen) {
      res.status(403).json({
        error: 'Withdrawals are currently frozen on this account. Contact Crest Foam support.',
      });
      return;
    }

    if (account.activeInvestments.length === 0) {
      res.status(403).json({
        error: 'Withdrawals are only available for accounts with an active mattress plan.',
      });
      return;
    }

    if (!isWithinWithdrawalWindow()) {
      res.status(400).json({
        error: 'Automatic withdrawals are only available during designated hours (9:00 AM – 9:00 PM EAT).',
      });
      return;
    }

    syncDailyAccountResets(account);
    const todayKey = getKampalaDateKey();
    const usedToday = account.withdrawCountToday ?? 0;
    if (usedToday >= FUNDING_CONSTANTS.maxDailyWithdrawals) {
      res.status(400).json({
        error: `Daily withdrawal limit reached (maximum ${FUNDING_CONSTANTS.maxDailyWithdrawals} withdrawals per day). Resets at 12:00 AM midnight.`,
      });
      return;
    }

    const bound = account.boundWithdrawAccount;
    if (!bound) {
      res.status(400).json({
        error: 'Bind your Mobile Money withdrawal account before requesting a withdrawal.',
      });
      return;
    }

    const body = (req.body ?? {}) as {
      amount?: number;
    };
    const amount = Math.floor(Number(body.amount) || 0);
    if (!Number.isFinite(amount) || amount < FUNDING_CONSTANTS.minWithdrawal) {
      res.status(400).json({
        error: `Minimum withdrawal is ${formatUGX(FUNDING_CONSTANTS.minWithdrawal)}.`,
      });
      return;
    }
    if (amount > account.balance) {
      res.status(400).json({ error: 'Withdrawal exceeds your current available balance.' });
      return;
    }

    const provider = bound.provider;
    const rawPayoutPhone = bound.phone;
    const payoutPhone = normalizeUgandaMsisdn(rawPayoutPhone) || rawPayoutPhone;
    const netAmount = Math.floor(amount * (1 - FUNDING_CONSTANTS.withdrawalFeeRate));
    const apiKey = process.env.OBPAY_API_KEY?.trim();

    let payoutTxRef = `AUTO-PAY-${Date.now().toString(36).toUpperCase()}`;
    let gatewayConfirmed = false;
    if (apiKey) {
      const dispatchResult = await dispatchObPayPayout({
        req,
        apiKey,
        payoutPhone,
        fallbackName: bound.accountName || account.name || 'Crest Investor',
        netAmount,
      });
      if (!dispatchResult.ok) {
        res.status(502).json({ error: dispatchResult.error });
        return;
      }
      payoutTxRef = dispatchResult.txRef;
      gatewayConfirmed = true;
    }

    const settledTime = `Today · ${nowLabel()}`;
    account.balance -= amount;
    account.depositBalance = Math.min(account.depositBalance, account.balance);
    account.withdrawDateKey = todayKey;
    account.withdrawCountToday = usedToday + 1;
    account.transactions.unshift({
      id: `tx-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      type: 'withdraw',
      label: `Withdraw to ${provider} (${bound.accountName} · ${payoutPhone} · Net ${formatUGX(netAmount)})`,
      amount: -amount,
      timestamp: settledTime,
      channel: provider,
      status: 'Successful Withdraw',
      verificationState: 'verified',
      verifiedAt: settledTime,
      txRef: payoutTxRef,
      gatewayConfirmed,
      netAmount,
      payoutPhone,
      submittedPhone: payoutPhone,
      withdrawDateKey: todayKey,
    });

    res.json({
      account: serializeAccount(account),
      netAmount,
      automatic: true,
      pendingVerification: false,
      message: `Automatic withdrawal (${account.withdrawCountToday}/${FUNDING_CONSTANTS.maxDailyWithdrawals} today) of ${formatUGX(amount)} (Net ${formatUGX(netAmount)}) processed to your bound ${provider} (${payoutPhone}).`,
    });
  });

  // =========================================================================
  // Admin Dashboard & Account Management API (Strictly protected by requireAdmin)
  // =========================================================================

  function computeAdminSummary() {
    const investors = [...accountsById.values()].filter((acct) => acct.role !== 'admin');
    let totalDeposit = 0;
    let totalWithdraw = 0;
    let totalActiveInvestors = 0;
    let totalReferrals = 0;
    let activeReferrals = 0;

    const allTransactions: Array<{
      id: string;
      accountId: string;
      memberName: string;
      memberPhone: string;
      type: ServerTransaction['type'];
      label: string;
      amount: number;
      netAmount?: number;
      channel?: string;
      submittedTxId?: string;
      submittedPhone?: string;
      submittedScreenshot?: string;
      timestamp: string;
      status: string;
      verificationState: 'pending' | 'verified' | 'rejected';
      gatewayConfirmed?: boolean;
      verifiedAt?: string;
    }> = [];

    const mappedInvestors = investors.map((inv) => {
      const invDeposit = inv.transactions
        .filter(
          (tx) =>
            tx.type === 'deposit' &&
            tx.amount > 0 &&
            tx.verificationState !== 'pending' &&
            tx.verificationState !== 'rejected'
        )
        .reduce((sum, tx) => sum + tx.amount, 0);
      const invWithdraw = inv.transactions
        .filter(
          (tx) =>
            tx.type === 'withdraw' &&
            tx.verificationState !== 'pending' &&
            tx.verificationState !== 'rejected'
        )
        .reduce((sum, tx) => sum + Math.abs(tx.amount), 0);

      for (const tx of inv.transactions) {
        allTransactions.push({
          id: tx.id,
          accountId: inv.id,
          memberName: inv.name,
          memberPhone: inv.phone,
          type: tx.type,
          label: tx.label,
          amount: tx.amount,
          netAmount: tx.netAmount,
          channel: tx.channel,
          submittedTxId: tx.type === 'withdraw' ? undefined : tx.submittedTxId || tx.txRef,
          submittedPhone: tx.submittedPhone || tx.payoutPhone || inv.phone,
          submittedScreenshot: tx.submittedScreenshot,
          timestamp: tx.timestamp,
          status: tx.status || 'Verified by Admin',
          verificationState: tx.verificationState ?? 'verified',
          gatewayConfirmed: tx.gatewayConfirmed,
          verifiedAt: tx.verifiedAt,
        });
      }

      if (inv.activeInvestments.length > 0) {
        totalActiveInvestors += 1;
      }
      totalDeposit += invDeposit;
      totalWithdraw += invWithdraw;

      const invTotalReferrals = inv.referrals.length;
      const invActiveReferrals = inv.referrals.filter((r) => {
        if (r.isActive) return true;
        if (r.referredAccountId) {
          const refAcct = accountsById.get(r.referredAccountId);
          return Boolean(refAcct && refAcct.activeInvestments.length > 0);
        }
        return r.commissionEarned > 0;
      }).length;

      totalReferrals += invTotalReferrals;
      activeReferrals += invActiveReferrals;

      const sponsor = inv.referredByAccountId
        ? accountsById.get(inv.referredByAccountId)
        : undefined;

      return {
        id: inv.id,
        name: inv.name,
        phone: inv.phone,
        email: inv.email ?? '',
        inviteCode: inv.inviteCode,
        referredByName: sponsor ? sponsor.name : null,
        balance: inv.balance,
        depositBalance: inv.depositBalance,
        totalInvested: inv.totalInvested,
        totalEarnings: inv.totalEarnings,
        totalDeposit: invDeposit,
        totalWithdraw: invWithdraw,
        referralEarnings: inv.referralEarnings,
        totalReferrals: invTotalReferrals,
        activeReferrals: invActiveReferrals,
        withdrawFrozen: inv.withdrawFrozen,
        boundWithdrawAccount: inv.boundWithdrawAccount ?? null,
        createdAt: inv.createdAt,
        registeredAtMs: inv.registeredAtMs ?? 0,
        activeInvestments: inv.activeInvestments,
      };
    });

    mappedInvestors.sort((a, b) => (b.registeredAtMs ?? 0) - (a.registeredAtMs ?? 0));

    const adminAccount =
      accountsById.get('acct-crest-admin') ??
      [...accountsById.values()].find((acct) => acct.role === 'admin');

    if (adminAccount) {
      for (const tx of adminAccount.transactions) {
        allTransactions.push({
          id: tx.id,
          accountId: adminAccount.id,
          memberName: adminAccount.name,
          memberPhone: adminAccount.phone,
          type: tx.type,
          label: tx.label,
          amount: tx.amount,
          netAmount: tx.netAmount,
          channel: tx.channel,
          submittedTxId: tx.type === 'withdraw' ? undefined : tx.submittedTxId || tx.txRef,
          submittedPhone: tx.submittedPhone || tx.payoutPhone || adminAccount.phone,
          submittedScreenshot: tx.submittedScreenshot,
          timestamp: tx.timestamp,
          status: tx.status || 'Verified by Admin',
          verificationState: tx.verificationState ?? 'verified',
          gatewayConfirmed: tx.gatewayConfirmed,
          verifiedAt: tx.verifiedAt,
        });
      }
    }

    const orderWeight = (state: 'pending' | 'verified' | 'rejected') =>
      state === 'pending' ? 0 : state === 'verified' ? 1 : 2;
    allTransactions.sort((a, b) => orderWeight(a.verificationState) - orderWeight(b.verificationState));

    const pendingVerificationsCount = allTransactions.filter(
      (t) => t.verificationState === 'pending'
    ).length;

    const now = Date.now();
    const activeResetRequests = [...passwordResetRequests.values()]
      .filter((r) => r.status === 'pending' && r.expiresAtMs > now)
      .sort((a, b) => b.createdAtMs - a.createdAtMs)
      .map((r) => ({
        id: r.id,
        accountId: r.accountId,
        memberName: r.memberName,
        memberPhone: r.memberPhone,
        memberEmail: r.memberEmail ?? '',
        verificationCode: r.verificationCode,
        createdAt: r.createdAt,
        expiresAtMs: r.expiresAtMs,
        attempts: r.attempts,
      }));

    return {
      metrics: {
        totalMembers: investors.length,
        totalActiveInvestors,
        totalDeposit,
        totalWithdraw,
        totalReferrals,
        activeReferrals,
        pendingVerificationsCount,
      },
      investors: mappedInvestors,
      transactions: allTransactions,
      passwordResetRequests: activeResetRequests,
      adminInvite: {
        inviteCode: adminAccount?.inviteCode ?? '',
        referrals: adminAccount?.referrals ?? [],
        referralEarnings: adminAccount?.referralEarnings ?? 0,
      },
      obpayConfig: {
        gatewayConfigured: Boolean(process.env.OBPAY_API_KEY?.trim()),
        webhookConfigured: Boolean(process.env.OBPAY_WEBHOOK_SECRET?.trim()),
        subMerchantId: getEffectiveSubMerchantId() ?? '',
        source: process.env.OBPAY_SUB_MERCHANT_ID?.trim()
          ? 'env'
          : obPaySubMerchantId
          ? 'admin'
          : 'none',
      },
    };
  }

  app.get('/api/admin/overview', requireAuth, requireAdmin, (_req: AuthenticatedRequest, res: Response) => {
    res.json(computeAdminSummary());
  });

  app.post('/api/admin/obpay-config', requireAuth, requireAdmin, (req: AuthenticatedRequest, res: Response) => {
    const body = (req.body ?? {}) as { subMerchantId?: string };
    const cleanId = typeof body.subMerchantId === 'string' ? body.subMerchantId.trim() : '';
    if (cleanId && !/^[a-zA-Z0-9._-]{2,80}$/.test(cleanId)) {
      res.status(400).json({
        error: 'Enter a valid OBPay Sub-Merchant ID (2–80 letters, numbers, dots, underscores, or hyphens).',
      });
      return;
    }
    obPaySubMerchantId = cleanId;
    saveStore();
    res.json({
      ...computeAdminSummary(),
      message: cleanId
        ? `OBPay Sub-Merchant ID (${cleanId}) saved for MoMo collections and payouts.`
        : 'Saved Admin Sub-Merchant ID cleared.',
    });
  });

  app.post('/api/admin/obpay-detect', requireAuth, requireAdmin, async (_req: AuthenticatedRequest, res: Response) => {
    const apiKey = process.env.OBPAY_API_KEY?.trim();
    if (!apiKey) {
      res.status(400).json({
        error: 'OBPAY_API_KEY is not set on the server. Add OBPAY_API_KEY in Secrets / Vercel Environment Variables first.',
      });
      return;
    }

    const candidates: string[] = [];
    const collectId = (val: unknown) => {
      if (typeof val === 'string' && val.trim() && !candidates.includes(val.trim())) {
        candidates.push(val.trim());
      }
    };

    let accountSummary: Record<string, unknown> | null = null;
    let authErrorStatus: number | null = null;
    let anyOk = false;

    for (const endpoint of ['/sub-merchants', '/account']) {
      try {
        const resp = await fetch(`${OBPAY_BASE_URL}${endpoint}`, {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
          },
          signal: AbortSignal.timeout(10000),
        });
        if (resp.status === 401 || resp.status === 403) {
          authErrorStatus = resp.status;
          continue;
        }
        if (!resp.ok) continue;
        anyOk = true;
        const json = (await resp.json()) as Record<string, unknown>;
        if (endpoint === '/account') {
          const dataObj = (json.data && typeof json.data === 'object' ? json.data : json) as Record<string, unknown>;
          accountSummary = {
            merchant_id: dataObj.merchant_id ?? dataObj.id ?? null,
            business_name: dataObj.business_name ?? dataObj.name ?? null,
            account_type: dataObj.account_type ?? dataObj.type ?? null,
          };
        }
        const dataObj = (json.data && typeof json.data === 'object' ? json.data : json) as Record<string, unknown>;
        collectId(dataObj.sub_merchant_id);
        const rawList = [
          ...(Array.isArray(json.sub_merchants) ? json.sub_merchants : []),
          ...(Array.isArray(dataObj.sub_merchants) ? dataObj.sub_merchants : []),
          ...(Array.isArray(dataObj.items) ? dataObj.items : []),
        ];
        for (const item of rawList) {
          if (item && typeof item === 'object') {
            const rec = item as Record<string, unknown>;
            collectId(rec.merchant_id);
            collectId(rec.sub_merchant_id);
            collectId(rec.id);
          }
        }
        collectId(dataObj.merchant_id);
        collectId(dataObj.id);
      } catch {
        // Ignore single endpoint error
      }
    }

    if (!anyOk && authErrorStatus) {
      res.status(400).json({
        error: `OBPay rejected OBPAY_API_KEY (HTTP ${authErrorStatus}). Generate a fresh active API key in your OBPay Dashboard and update OBPAY_API_KEY.`,
      });
      return;
    }

    if (!anyOk) {
      res.status(502).json({
        error: 'Could not reach OBPay API to verify your connection. Check OBPay service status and try again.',
      });
      return;
    }

    if (candidates.length > 0 && !getEffectiveSubMerchantId()) {
      obPaySubMerchantId = candidates[0];
      saveStore();
    }

    const businessLabel =
      typeof accountSummary?.business_name === 'string' && accountSummary.business_name.trim()
        ? ` (${accountSummary.business_name.trim()})`
        : '';

    res.json({
      ...computeAdminSummary(),
      connected: true,
      candidates,
      accountSummary,
      message:
        candidates.length > 0
          ? `OBPay Gateway connected${businessLabel}. Detected ID: ${candidates[0]}${candidates.length > 1 ? ` (+${candidates.length - 1} more)` : ''}.`
          : `OBPay Gateway connected${businessLabel}. No separate sub_merchant_id required (or paste one manually if using an aggregator key).`,
    });
  });

  app.post(
    '/api/admin/transactions/:txId/verify',
    requireAuth,
    requireAdmin,
    async (req: AuthenticatedRequest, res: Response) => {
      const txId = String(req.params.txId || '').trim();
      const body = (req.body ?? {}) as { action?: 'approve' | 'reject'; reason?: string };
      const action = body.action === 'reject' ? 'reject' : body.action === 'approve' ? 'approve' : null;
      if (!action) {
        res.status(400).json({ error: 'Specify action: approve or reject.' });
        return;
      }

      let targetAccount: InvestorAccount | null = null;
      let targetTx: ServerTransaction | null = null;
      for (const acct of accountsById.values()) {
        const found = acct.transactions.find((t) => t.id === txId);
        if (found) {
          targetAccount = acct;
          targetTx = found;
          break;
        }
      }

      if (!targetAccount || !targetTx) {
        res.status(404).json({ error: 'Transaction record not found.' });
        return;
      }

      if (targetTx.type !== 'deposit' && targetTx.type !== 'withdraw') {
        res.status(400).json({
          error: 'Only deposits and withdrawals require Admin approval. Other activities settle automatically.',
        });
        return;
      }

      if (targetTx.verificationState !== 'pending') {
        res.status(400).json({ error: 'This transaction has already been verified or rejected.' });
        return;
      }

      const reason = typeof body.reason === 'string' ? body.reason.trim().slice(0, 80) : '';
      const verifiedTime = `Today · ${nowLabel()}`;

      if (action === 'approve') {
        if (targetTx.type === 'deposit') {
          targetAccount.balance += targetTx.amount;
          targetAccount.depositBalance += targetTx.amount;
          if (targetTx.txRef) {
            const pendingPay = pendingPayments.get(targetTx.txRef);
            if (pendingPay) pendingPay.status = 'settled';
          }
          targetTx.verificationState = 'verified';
          targetTx.status = 'Deposit Verified';
          targetTx.verifiedAt = verifiedTime;
        } else if (targetTx.type === 'withdraw') {
          const apiKey = process.env.OBPAY_API_KEY?.trim();
          const rawPayoutPhone =
            targetTx.payoutPhone ||
            targetAccount.boundWithdrawAccount?.phone ||
            targetAccount.phone;
          const payoutPhone = normalizeUgandaMsisdn(rawPayoutPhone) || rawPayoutPhone;
          const netAmount =
            typeof targetTx.netAmount === 'number' && targetTx.netAmount > 0
              ? targetTx.netAmount
              : Math.floor(Math.abs(targetTx.amount) * (1 - FUNDING_CONSTANTS.withdrawalFeeRate));

          if (apiKey) {
            const dispatchResult = await dispatchObPayPayout({
              req,
              apiKey,
              payoutPhone,
              fallbackName:
                targetAccount.boundWithdrawAccount?.accountName ||
                targetAccount.name ||
                'Crest Investor',
              netAmount,
            });
            if (!dispatchResult.ok) {
              res.status(502).json({ error: dispatchResult.error });
              return;
            }
            targetTx.txRef = dispatchResult.txRef;
            targetTx.gatewayConfirmed = true;
          }

          targetTx.verificationState = 'verified';
          targetTx.status = 'Successful Withdraw';
          targetTx.verifiedAt = verifiedTime;
        } else if (targetTx.type === 'referral') {
          targetAccount.balance += targetTx.amount;
          targetAccount.referralEarnings += targetTx.amount;
          if (targetTx.referralId) {
            const refEntry = targetAccount.referrals.find((r) => r.id === targetTx.referralId);
            if (refEntry) {
              refEntry.commissionEarned += targetTx.amount;
              refEntry.isActive = true;
            }
          }
          targetTx.verificationState = 'verified';
          targetTx.status = 'Referral Verified';
          targetTx.verifiedAt = verifiedTime;
        } else if (targetTx.type === 'yield' || targetTx.type === 'checkin') {
          targetAccount.balance += targetTx.amount;
          targetAccount.totalEarnings += targetTx.amount;
          targetTx.verificationState = 'verified';
          targetTx.status = 'Verified by Admin';
          targetTx.verifiedAt = verifiedTime;
        } else {
          targetTx.verificationState = 'verified';
          targetTx.status = 'Verified by Admin';
          targetTx.verifiedAt = verifiedTime;
        }

        res.json({
          ...computeAdminSummary(),
          message: `Verified ${targetTx.type} (${formatUGX(Math.abs(targetTx.amount))}) for ${targetAccount.name}.`,
        });
        return;
      }

      // Handle Rejection safely
      if (targetTx.type === 'withdraw') {
        targetAccount.balance += Math.abs(targetTx.amount);
        syncDailyAccountResets(targetAccount);
        if (
          targetTx.withdrawDateKey === getKampalaDateKey() &&
          (targetAccount.withdrawCountToday ?? 0) > 0
        ) {
          targetAccount.withdrawCountToday = (targetAccount.withdrawCountToday ?? 1) - 1;
        }
        targetTx.status = reason ? `Rejected & Refunded: ${reason}` : 'Rejected by Admin (Refunded)';
      } else if (targetTx.type === 'deposit') {
        if (targetTx.txRef) {
          const pendingPay = pendingPayments.get(targetTx.txRef);
          if (pendingPay) pendingPay.status = 'failed';
        }
        targetTx.status = reason ? `Rejected: ${reason}` : 'Rejected by Admin';
      } else if (targetTx.type === 'checkin') {
        targetAccount.checkedInToday = false;
        targetAccount.lastCheckinDateKey = undefined;
        targetTx.status = reason ? `Rejected: ${reason}` : 'Rejected by Admin';
      } else if (targetTx.type === 'yield' && targetTx.investmentId) {
        const inv = targetAccount.activeInvestments.find((i) => i.id === targetTx.investmentId);
        if (inv && inv.daysCompleted > 0) {
          inv.daysCompleted -= 1;
          inv.lastCollectedDay = inv.daysCompleted;
        }
        targetTx.status = reason ? `Rejected: ${reason}` : 'Rejected by Admin';
      } else {
        targetTx.status = reason ? `Rejected: ${reason}` : 'Rejected by Admin';
      }
      targetTx.verificationState = 'rejected';
      targetTx.verifiedAt = verifiedTime;

      res.json({
        ...computeAdminSummary(),
        message: `Rejected ${targetTx.type} for ${targetAccount.name}.`,
      });
    }
  );

  app.post(
    '/api/admin/investors/invite',
    requireAuth,
    requireAdmin,
    (req: AuthenticatedRequest, res: Response) => {
      const admin = accountsById.get(req.accountId!);
      if (!admin || admin.role !== 'admin') {
        res.status(403).json({ error: 'Administrator access required.' });
        return;
      }

      const body = (req.body ?? {}) as {
        name?: string;
        phone?: string;
        email?: string;
        password?: string;
      };
      const cleanName = typeof body.name === 'string' ? body.name.trim() : '';
      const rawPhone = typeof body.phone === 'string' ? body.phone.trim() : '';
      const rawEmail = typeof body.email === 'string' ? body.email.trim() : '';
      const password = typeof body.password === 'string' ? body.password : '';

      if (cleanName.length < 2 || cleanName.length > 80) {
        res.status(400).json({ error: 'Enter a valid member username (2–80 characters).' });
        return;
      }
      const cleanedPhone = rawPhone.replace(/\s+/g, '');
      if (!/^(\+?256|0)?7\d{8}$|^\+?\d{9,13}$/.test(cleanedPhone)) {
        res.status(400).json({ error: 'Enter a valid Ugandan phone number (07XXXXXXXX or +2567XXXXXXXX).' });
        return;
      }
      const cleanEmail = rawEmail ? normalizeEmail(rawEmail) : undefined;
      if (rawEmail && !cleanEmail) {
        res.status(400).json({ error: 'Enter a valid email address.' });
        return;
      }
      if (cleanEmail && accountIdByEmail.has(cleanEmail)) {
        res.status(409).json({ error: 'An account with this email address already exists.' });
        return;
      }
      if (password.trim().length < 4 || password.length > 128) {
        res.status(400).json({ error: 'Initial password must be between 4 and 128 characters.' });
        return;
      }

      const phoneKey = normalizePhoneKey(rawPhone);
      if (accountIdByPhone.has(phoneKey)) {
        res.status(409).json({ error: 'An account with this phone number already exists.' });
        return;
      }

      const id = `acct-${crypto.randomUUID().slice(0, 8)}`;
      const account: InvestorAccount = {
        id,
        role: 'investor',
        name: cleanName,
        phone: cleanedPhone,
        email: cleanEmail ?? undefined,
        passwordHash: hashPassword(password),
        inviteCode: generateSystemInviteCode(),
        balance: FUNDING_CONSTANTS.registrationBonus,
        depositBalance: 0,
        totalInvested: 0,
        totalEarnings: 0,
        referralEarnings: 0,
        checkedInToday: false,
        withdrawFrozen: false,
        referredByAccountId: admin.id,
        createdAt: `Today · ${nowLabel()}`,
        registeredAtMs: Date.now(),
        activeInvestments: [],
        referrals: [],
        transactions: [
          {
            id: `tx-${Date.now()}`,
            type: 'bonus',
            label: `Welcome Bonus (Invited by Admin · ${admin.inviteCode})`,
            amount: FUNDING_CONSTANTS.registrationBonus,
            timestamp: `Today · ${nowLabel()}`,
          },
        ],
      };

      accountsById.set(id, account);
      accountIdByPhone.set(phoneKey, id);
      if (cleanEmail) {
        accountIdByEmail.set(cleanEmail, id);
      }

      admin.referrals.unshift({
        id: `ref-${Date.now()}`,
        name: cleanName,
        level: 1,
        planLevel: 'Invited · Registered',
        commissionEarned: 0,
        date: `Today · ${nowLabel()}`,
        referredAccountId: id,
        isActive: false,
      });

      res.status(201).json({
        ...computeAdminSummary(),
        invitedMember: {
          id: account.id,
          name: account.name,
          phone: account.phone,
          inviteCode: account.inviteCode,
        },
        message: `Invited and registered ${cleanName}. System referral code ${account.inviteCode} assigned.`,
      });
    }
  );

  app.post(
    '/api/admin/invite-code/regenerate',
    requireAuth,
    requireAdmin,
    (_req: AuthenticatedRequest, res: Response) => {
      res.status(403).json({
        error: 'Referral codes are system-assigned once at registration and cannot be generated manually.',
      });
    }
  );

  app.post(
    '/api/admin/investors/:id/bonus',
    requireAuth,
    requireAdmin,
    (req: AuthenticatedRequest, res: Response) => {
      const target = accountsById.get(String(req.params.id));
      if (!target || target.role === 'admin') {
        res.status(404).json({ error: 'Investor account not found.' });
        return;
      }
      const body = (req.body ?? {}) as { amount?: number; reason?: string };
      const amount = Math.floor(Number(body.amount) || 0);
      if (!Number.isFinite(amount) || amount < 100 || amount > 100_000_000) {
        res.status(400).json({ error: 'Enter a valid bonus amount between 100 and 100,000,000 UGX.' });
        return;
      }
      const reason = typeof body.reason === 'string' ? body.reason.trim() : '';
      target.balance += amount;
      target.transactions.unshift({
        id: `tx-${Date.now()}`,
        type: 'bonus',
        label: reason ? `Admin Bonus: ${reason}` : 'Admin Bonus Granted',
        amount,
        timestamp: `Today · ${nowLabel()}`,
      });
      res.json({ ...computeAdminSummary(), message: `Granted ${formatUGX(amount)} bonus to ${target.name}.` });
    }
  );

  app.post(
    '/api/admin/investors/:id/grant-plan',
    requireAuth,
    requireAdmin,
    (req: AuthenticatedRequest, res: Response) => {
      const target = accountsById.get(String(req.params.id));
      if (!target || target.role === 'admin') {
        res.status(404).json({ error: 'Investor account not found.' });
        return;
      }
      const body = (req.body ?? {}) as { planId?: string };
      const plan = VIP_PLANS.find((p) => p.id === body.planId);
      if (!plan) {
        res.status(400).json({ error: 'Select a valid Crest Foam mattress plan.' });
        return;
      }
      target.activeInvestments.unshift({
        id: `inv-free-${Date.now()}`,
        plan,
        daysCompleted: 0,
        lastCollectedDay: 0,
        isFreeGrant: true,
      });
      target.transactions.unshift({
        id: `tx-${Date.now()}`,
        type: 'bonus',
        label: `Free Mattress Granted: ${plan.level} · ${plan.mattressLine}`,
        amount: 0,
        timestamp: `Today · ${nowLabel()}`,
      });

      if (target.referredByAccountId) {
        const sponsor = accountsById.get(target.referredByAccountId);
        const refEntry = sponsor?.referrals.find((r) => r.referredAccountId === target.id);
        if (refEntry) {
          refEntry.isActive = true;
          refEntry.planLevel = `${plan.level} (Free)`;
        }
      }

      res.json({
        ...computeAdminSummary(),
        message: `Granted free ${plan.level} (${formatUGX(plan.investAmount)}) to ${target.name}.`,
      });
    }
  );

  app.delete(
    '/api/admin/investors/:id/plans/:investmentId',
    requireAuth,
    requireAdmin,
    (req: AuthenticatedRequest, res: Response) => {
      const target = accountsById.get(String(req.params.id));
      if (!target || target.role === 'admin') {
        res.status(404).json({ error: 'Investor account not found.' });
        return;
      }
      const invId = String(req.params.investmentId);
      const removed = target.activeInvestments.find((inv) => inv.id === invId);
      if (!removed) {
        res.status(404).json({ error: 'Mattress plan not found on this account.' });
        return;
      }
      target.activeInvestments = target.activeInvestments.filter((inv) => inv.id !== invId);
      target.transactions.unshift({
        id: `tx-${Date.now()}`,
        type: 'bonus',
        label: `Admin Removed Plan: ${removed.plan.level}`,
        amount: 0,
        timestamp: `Today · ${nowLabel()}`,
      });
      res.json({
        ...computeAdminSummary(),
        message: `Removed ${removed.plan.level} from ${target.name}.`,
      });
    }
  );

  app.patch(
    '/api/admin/investors/:id/withdraw-freeze',
    requireAuth,
    requireAdmin,
    (req: AuthenticatedRequest, res: Response) => {
      const target = accountsById.get(String(req.params.id));
      if (!target || target.role === 'admin') {
        res.status(404).json({ error: 'Investor account not found.' });
        return;
      }
      const body = (req.body ?? {}) as { frozen?: boolean };
      target.withdrawFrozen = Boolean(body.frozen);
      res.json({
        ...computeAdminSummary(),
        message: target.withdrawFrozen
          ? `Withdrawals frozen for ${target.name}.`
          : `Withdrawals unfrozen for ${target.name}.`,
      });
    }
  );

  app.post(
    '/api/admin/investors/:id/reset-password',
    requireAuth,
    requireAdmin,
    (req: AuthenticatedRequest, res: Response) => {
      const target = accountsById.get(String(req.params.id));
      if (!target || target.role === 'admin') {
        res.status(404).json({ error: 'Investor account not found.' });
        return;
      }

      const body = (req.body ?? {}) as {
        mode?: 'code' | 'direct';
        newPassword?: string;
      };

      if (body.mode === 'direct') {
        const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';
        if (newPassword.trim().length < 6 || newPassword.length > 128) {
          res.status(400).json({
            error: 'Temporary password must be between 6 and 128 characters.',
          });
          return;
        }
        target.passwordHash = hashPassword(newPassword);
        target.tokenVersion = (target.tokenVersion ?? 0) + 1;
        passwordResetRequests.delete(target.id);
        res.json({
          ...computeAdminSummary(),
          message: `Updated password for ${target.name} (${target.phone}).`,
        });
        return;
      }

      const resetEntry = createPasswordResetRequest(target);
      res.json({
        ...computeAdminSummary(),
        issuedCode: resetEntry.verificationCode,
        message: `Generated 6-digit password reset code ${resetEntry.verificationCode} for ${target.name}. Valid for 30 minutes.`,
      });
    }
  );

  app.delete(
    '/api/admin/investors/:id',
    requireAuth,
    requireAdmin,
    (req: AuthenticatedRequest, res: Response) => {
      const target = accountsById.get(String(req.params.id));
      if (!target) {
        res.status(404).json({ error: 'Investor account not found.' });
        return;
      }
      if (target.role === 'admin') {
        res.status(400).json({ error: 'Administrator account cannot be deleted.' });
        return;
      }
      accountsById.delete(target.id);
      passwordResetRequests.delete(target.id);
      for (const [key, acctId] of accountIdByPhone.entries()) {
        if (acctId === target.id) {
          accountIdByPhone.delete(key);
        }
      }
      for (const [emailKey, acctId] of accountIdByEmail.entries()) {
        if (acctId === target.id) {
          accountIdByEmail.delete(emailKey);
        }
      }
      res.json({
        ...computeAdminSummary(),
        message: `Deleted investor account ${target.name}.`,
      });
    }
  );

  return app;
}

async function startStandaloneServer() {
  const app = await createApiApp();

  // Dev Vite middleware or Production static build
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(import.meta.dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Crest Foam server running on http://0.0.0.0:${PORT}`);
  });
}

if (process.env.VERCEL !== '1') {
  startStandaloneServer();
}

