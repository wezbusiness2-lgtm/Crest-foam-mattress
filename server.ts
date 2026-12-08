import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import {
  FUNDING_CONSTANTS,
  VIP_PLANS,
  formatUGX,
} from './src/data/crestPlans.ts';
import type { VipPlan } from './src/data/crestPlans.ts';

interface ServerInvestment {
  id: string;
  plan: VipPlan;
  daysCompleted: number;
  lastCollectedDay: number;
  isFreeGrant?: boolean;
}

interface ServerTransaction {
  id: string;
  type: 'bonus' | 'checkin' | 'deposit' | 'invest' | 'yield' | 'withdraw';
  label: string;
  amount: number;
  timestamp: string;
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

interface InvestorAccount {
  id: string;
  role: 'investor' | 'admin';
  name: string;
  phone: string;
  passwordHash: string;
  inviteCode: string;
  balance: number;
  depositBalance: number;
  totalInvested: number;
  totalEarnings: number;
  referralEarnings: number;
  checkedInToday: boolean;
  withdrawFrozen: boolean;
  referredByAccountId?: string;
  createdAt: string;
  activeInvestments: ServerInvestment[];
  referrals: ServerReferral[];
  transactions: ServerTransaction[];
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
const pendingPayments = new Map<string, PendingPayment>();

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

function signSessionToken(accountId: string): string {
  const payload = Buffer.from(
    JSON.stringify({ sub: accountId, iat: Date.now() }),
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
    };
    return typeof decoded.sub === 'string' ? decoded.sub : null;
  } catch {
    return null;
  }
}

function normalizePhoneKey(raw: string): string {
  const msisdn = normalizeUgandaMsisdn(raw);
  return msisdn ?? raw.replace(/[\s()-]+/g, '').replace(/^\+/, '');
}

function serializeAccount(account: InvestorAccount) {
  return {
    id: account.id,
    role: account.role,
    name: account.name,
    phone: account.phone,
    inviteCode: account.inviteCode,
    balance: account.balance,
    depositBalance: account.depositBalance,
    totalInvested: account.totalInvested,
    totalEarnings: account.totalEarnings,
    referralEarnings: account.referralEarnings,
    checkedInToday: account.checkedInToday,
    withdrawFrozen: account.withdrawFrozen,
    activeInvestments: account.activeInvestments,
    referrals: account.referrals,
    transactions: account.transactions,
  };
}

function generateSystemInviteCode(): string {
  const existingCodes = new Set(
    [...accountsById.values()].map((acct) => acct.inviteCode.toUpperCase())
  );
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let attempt = 0; attempt < 25; attempt += 1) {
    const bytes = crypto.randomBytes(6);
    let suffix = '';
    for (let i = 0; i < 6; i += 1) {
      suffix += alphabet[bytes[i] % alphabet.length];
    }
    const candidate = `CREST${suffix}`;
    if (!existingCodes.has(candidate)) {
      return candidate;
    }
  }
  return `CREST${Date.now().toString(36).toUpperCase().slice(-6)}`;
}

function seedDefaultAccount(): InvestorAccount {
  const defaultPhone = '+256772000111';
  const phoneKey = normalizePhoneKey(defaultPhone);
  const existingId = accountIdByPhone.get(phoneKey);
  if (existingId && accountsById.has(existingId)) {
    return accountsById.get(existingId)!;
  }
  const id = 'acct-crest-demo';
  const account: InvestorAccount = {
    id,
    role: 'investor',
    name: 'Crest Investor',
    phone: '+256 772 000 111',
    passwordHash: hashPassword('crest-demo'),
    inviteCode: generateSystemInviteCode(),
    balance: FUNDING_CONSTANTS.registrationBonus,
    depositBalance: 0,
    totalInvested: 0,
    totalEarnings: 0,
    referralEarnings: 0,
    checkedInToday: false,
    withdrawFrozen: false,
    createdAt: 'Today · Seeded',
    activeInvestments: [],
    referrals: [],
    transactions: [
      {
        id: 'tx-welcome',
        type: 'bonus',
        label: 'Welcome Bonus',
        amount: FUNDING_CONSTANTS.registrationBonus,
        timestamp: 'Today · Active Account',
      },
    ],
  };
  accountsById.set(id, account);
  accountIdByPhone.set(phoneKey, id);
  return account;
}

function seedAdminAccount(): InvestorAccount {
  const adminPhone = process.env.ADMIN_PHONE?.trim() || '+256700000001';
  const adminPassword = process.env.ADMIN_PASSWORD?.trim() || 'crest-admin-2026';
  const phoneKey = normalizePhoneKey(adminPhone);
  const existingId = accountIdByPhone.get(phoneKey);
  if (existingId && accountsById.has(existingId)) {
    return accountsById.get(existingId)!;
  }
  const id = 'acct-crest-admin';
  const account: InvestorAccount = {
    id,
    role: 'admin',
    name: 'Crest Foam Admin',
    phone: adminPhone,
    passwordHash: hashPassword(adminPassword),
    inviteCode: generateSystemInviteCode(),
    balance: 0,
    depositBalance: 0,
    totalInvested: 0,
    totalEarnings: 0,
    referralEarnings: 0,
    checkedInToday: false,
    withdrawFrozen: false,
    createdAt: 'System Admin',
    activeInvestments: [],
    referrals: [],
    transactions: [],
  };
  accountsById.set(id, account);
  accountIdByPhone.set(phoneKey, id);
  return account;
}

seedDefaultAccount();
seedAdminAccount();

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

function getSafeRedirectBase(req: Request): string {
  const configured = process.env.APP_URL;
  if (configured && configured.startsWith('https://') && !configured.includes('MY_APP_URL')) {
    return configured.replace(/\/+$/, '');
  }
  const proto = req.headers['x-forwarded-proto'] === 'https' ? 'https' : 'http';
  const rawHost = typeof req.headers.host === 'string' ? req.headers.host.trim() : '';
  const safeHost = /^[a-zA-Z0-9.-]+(:\d+)?$/.test(rawHost) ? rawHost : `localhost:${PORT}`;
  return `${proto}://${safeHost}`;
}

function settlePendingPayment(pending: PendingPayment, referenceNote: string): InvestorAccount | null {
  if (pending.status !== 'pending') {
    return accountsById.get(pending.accountId) ?? null;
  }
  const account = accountsById.get(pending.accountId);
  if (!account) return null;

  pending.status = 'settled';
  account.balance += pending.amount;
  account.depositBalance += pending.amount;
  account.transactions.unshift({
    id: `tx-${Date.now()}`,
    type: 'deposit',
    label: `Gateway Deposit via ${pending.provider} (${referenceNote})`,
    amount: pending.amount,
    timestamp: `Today · ${nowLabel()}`,
  });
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
  if (!/^[a-zA-Z0-9_-]{4,64}$/.test(reference)) {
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
      (txStatus !== 'successful' && txStatus !== 'success' && txStatus !== 'completed') ||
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
      limit: '1mb',
      verify: (req, _res, buf) => {
        (req as RawBodyRequest).rawBody = buf.toString('utf8');
      },
    })
  );

  // Bootstrap or sign into investor session
  app.post('/api/auth/session', (req: Request, res: Response) => {
    const body = (req.body ?? {}) as {
      mode?: 'demo' | 'login' | 'register';
      name?: string;
      phone?: string;
      password?: string;
      referralCode?: string;
    };

    const mode = body.mode ?? 'demo';

    if (mode === 'demo') {
      const account = seedDefaultAccount();
      const token = signSessionToken(account.id);
      res.json({ token, account: serializeAccount(account) });
      return;
    }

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
      res.status(400).json({ error: 'Full name is required to register.' });
      return;
    }

    const id = `acct-${crypto.randomUUID().slice(0, 8)}`;
    const refCode = typeof body.referralCode === 'string' ? body.referralCode.trim().toUpperCase() : '';
    const referrer = refCode
      ? [...accountsById.values()].find((a) => a.inviteCode.toUpperCase() === refCode)
      : undefined;

    const account: InvestorAccount = {
      id,
      role: 'investor',
      name: cleanName,
      phone: rawPhone,
      passwordHash: hashPassword(password),
      inviteCode: generateSystemInviteCode(),
      balance: FUNDING_CONSTANTS.registrationBonus,
      depositBalance: 0,
      totalInvested: 0,
      totalEarnings: 0,
      referralEarnings: 0,
      checkedInToday: false,
      withdrawFrozen: false,
      referredByAccountId: referrer?.id,
      createdAt: `Today · ${nowLabel()}`,
      activeInvestments: [],
      referrals: [],
      transactions: [
        {
          id: `tx-${Date.now()}`,
          type: 'bonus',
          label: refCode ? `Welcome Bonus (Ref: ${refCode})` : 'Welcome Bonus',
          amount: FUNDING_CONSTANTS.registrationBonus,
          timestamp: `Today · ${nowLabel()}`,
        },
      ],
    };
    accountsById.set(id, account);
    accountIdByPhone.set(phoneKey, id);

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

  app.get('/api/account', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const account = accountsById.get(req.accountId!);
    if (!account) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    res.json({ account: serializeAccount(account) });
  });

  app.patch('/api/account/profile', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const account = accountsById.get(req.accountId!);
    if (!account) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    const body = (req.body ?? {}) as { name?: string; phone?: string };
    const nextName = typeof body.name === 'string' ? body.name.trim() : '';
    const nextPhone = typeof body.phone === 'string' ? body.phone.trim() : '';
    if (nextName.length < 2 || nextPhone.length < 9) {
      res.status(400).json({ error: 'Provide a valid name and phone number.' });
      return;
    }
    account.name = nextName;
    account.phone = nextPhone;
    res.json({ account: serializeAccount(account) });
  });

  app.post('/api/account/checkin', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const account = accountsById.get(req.accountId!);
    if (!account) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    if (account.checkedInToday) {
      res.status(400).json({ error: 'Daily check-in already claimed today.' });
      return;
    }
    account.checkedInToday = true;
    account.balance += FUNDING_CONSTANTS.dailyCheckinBonus;
    account.totalEarnings += FUNDING_CONSTANTS.dailyCheckinBonus;
    account.transactions.unshift({
      id: `tx-${Date.now()}`,
      type: 'checkin',
      label: 'Daily Check-in Bonus',
      amount: FUNDING_CONSTANTS.dailyCheckinBonus,
      timestamp: `Today · ${nowLabel()}`,
    });
    res.json({ account: serializeAccount(account) });
  });

  app.post('/api/plans/activate', requireAuth, (req: AuthenticatedRequest, res: Response) => {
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
      id: `tx-${Date.now()}`,
      type: 'invest',
      label: `Activated ${plan.level} · ${plan.mattressLine}`,
      amount: -plan.investAmount,
      timestamp: `Today · ${nowLabel()}`,
    });

    // Credit 25-2-1 referral commission up the sponsor chain and mark active referral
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
      sponsor.balance += comm;
      sponsor.referralEarnings += comm;
      sponsor.transactions.unshift({
        id: `tx-${Date.now()}-${tier.level}`,
        type: 'bonus',
        label: `L${tier.level} Referral Commission (${tier.rate * 100}% · ${account.name})`,
        amount: comm,
        timestamp: `Today · ${nowLabel()}`,
      });
      const refEntry = sponsor.referrals.find((r) => r.referredAccountId === account.id);
      if (refEntry) {
        refEntry.isActive = true;
        refEntry.planLevel = plan.level;
        refEntry.commissionEarned += comm;
      } else {
        sponsor.referrals.unshift({
          id: `ref-${Date.now()}-${tier.level}`,
          name: account.name,
          level: tier.level,
          planLevel: plan.level,
          commissionEarned: comm,
          date: `Today · ${nowLabel()}`,
          referredAccountId: account.id,
          isActive: true,
        });
      }
      sponsorId = sponsor.referredByAccountId;
    }

    res.json({ account: serializeAccount(account), plan });
  });

  app.post('/api/plans/:id/collect', requireAuth, (req: AuthenticatedRequest, res: Response) => {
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
      id: `tx-${Date.now()}`,
      type: 'yield',
      label: `${target.plan.level} Daily Income`,
      amount: target.plan.dailyIncome,
      timestamp: `Today · ${nowLabel()}`,
    });
    res.json({ account: serializeAccount(account), collected: target.plan.dailyIncome });
  });

  app.post('/api/referrals/simulate', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const account = accountsById.get(req.accountId!);
    if (!account) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    const samplePlan = VIP_PLANS[3];
    const earned = samplePlan.investAmount * FUNDING_CONSTANTS.level1CommissionRate;
    account.referrals.unshift({
      id: `ref-${Date.now()}`,
      name: `Partner #${account.referrals.length + 1}`,
      level: 1,
      planLevel: samplePlan.level,
      commissionEarned: earned,
      date: `Today · ${nowLabel()}`,
    });
    account.referralEarnings += earned;
    account.balance += earned;
    account.transactions.unshift({
      id: `tx-${Date.now()}`,
      type: 'bonus',
      label: `L1 Referral Commission (25% · ${samplePlan.level})`,
      amount: earned,
      timestamp: `Today · ${nowLabel()}`,
    });
    res.json({ account: serializeAccount(account), earned });
  });

  // Payment Gateway Status (never exposes secret keys)
  app.get('/api/payments/status', requireAuth, (_req: AuthenticatedRequest, res: Response) => {
    const gatewayConfigured = Boolean(process.env.OBPAY_API_KEY);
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
        settlePendingPayment(pending, `OBPay #${pending.txRef}`);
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

  // Create OBPay Collection / Hosted Payment Link
  app.post('/api/payments/create-link', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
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
    };

    const amount = Math.floor(Number(body.amount) || 0);
    if (!Number.isFinite(amount) || amount < FUNDING_CONSTANTS.minDeposit) {
      res.status(400).json({
        error: `Minimum deposit is ${formatUGX(FUNDING_CONSTANTS.minDeposit)}.`,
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

    if (apiKey) {
      try {
        const redirectBase = getSafeRedirectBase(req);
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
        if (provider === 'Card / Bank') {
          collectPayload.payment_method = 'card';
          if (normalizedPhone) collectPayload.phone_number = customerPhone;
        } else {
          collectPayload.phone_number = customerPhone;
        }

        const obPayResponse = await fetch(`${OBPAY_BASE_URL}/collect`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(collectPayload),
        });

        const rawText = await obPayResponse.text();
        let obPayData: {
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
        } = {};
        try {
          obPayData = JSON.parse(rawText);
        } catch {
          console.error(
            'OBPay non-JSON collect response:',
            obPayResponse.status,
            obPayResponse.headers.get('content-type')
          );
          res.status(502).json({
            error: 'Unexpected response from OBPay collection gateway.',
          });
          return;
        }

        if (!obPayResponse.ok || obPayData.success === false) {
          res.status(obPayResponse.status >= 400 && obPayResponse.status < 500 ? 400 : 502).json({
            error:
              obPayData.error ||
              obPayData.message ||
              'OBPay could not initiate the collection request.',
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
          createdAt: nowLabel(),
        };
        pendingPayments.set(txRef, pending);

        res.json({
          txRef,
          amount,
          provider,
          mode: 'live',
          promptSent,
          message:
            obPayData.data?.message ||
            (promptSent
              ? 'A Mobile Money PIN prompt was sent to your phone. Approve it to complete the deposit.'
              : 'Deposit request initiated.'),
          checkoutUrl: safeUrl,
        });
        return;
      } catch {
        res.status(502).json({
          error: 'Network error reaching OBPay gateway. Try again shortly.',
        });
        return;
      }
    }

    // Built-in OBPay UGX Payment Link Checkout (active when OBPAY_API_KEY is not set)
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
      createdAt: nowLabel(),
    };
    pendingPayments.set(txRef, pending);

    res.json({
      txRef,
      amount,
      provider,
      mode: 'crest_pay',
      checkoutUrl: obPayLink,
    });
  });

  // Verify OBPay Payment & Credit Wallet
  app.post('/api/payments/verify', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const body = (req.body ?? {}) as {
      txRef?: string;
      transactionId?: string;
      payerPhone?: string;
    };
    const txRef = typeof body.txRef === 'string' ? body.txRef.trim() : '';
    const pending = pendingPayments.get(txRef);

    if (!pending || pending.accountId !== req.accountId) {
      res.status(404).json({ error: 'OBPay payment reference not found for this account.' });
      return;
    }

    if (pending.status === 'settled') {
      const account = accountsById.get(pending.accountId)!;
      res.json({ alreadySettled: true, account: serializeAccount(account) });
      return;
    }

    if (pending.mode === 'live') {
      const refToVerify =
        typeof body.transactionId === 'string' && body.transactionId.trim().length > 0
          ? body.transactionId.trim()
          : pending.txRef;
      const verification = await verifyObPayTransaction(refToVerify, pending.amount);
      if (!verification.verified) {
        res.status(400).json({ error: verification.reason || 'OBPay verification failed.' });
        return;
      }
      const updated = settlePendingPayment(pending, `OBPay #${refToVerify}`);
      res.json({ account: serializeAccount(updated!), txRef: pending.txRef });
      return;
    }

    const cleanPhone =
      typeof body.payerPhone === 'string' && body.payerPhone.trim().length >= 9
        ? body.payerPhone.trim()
        : pending.txRef;
    const updated = settlePendingPayment(pending, cleanPhone);
    res.json({ account: serializeAccount(updated!), txRef: pending.txRef });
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
    const rawHeader =
      req.headers['x-obpay-signature'] ||
      req.headers['x-webhook-secret'] ||
      req.headers['x-signature'];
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
        settlePendingPayment(pending, `OBPay Webhook #${pending.txRef}`);
      }
    }

    res.status(200).json({ received: true });
  });

  // Withdrawal Payout via OBPay /v1/payouts
  app.post('/api/payments/payout', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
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

    const body = (req.body ?? {}) as {
      amount?: number;
      provider?: string;
      phone?: string;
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

    const provider = body.provider === 'Airtel Money' ? 'Airtel Money' : 'MTN MoMo';
    const netAmount = Math.floor(amount * (1 - FUNDING_CONSTANTS.withdrawalFeeRate));
    const rawPayoutPhone =
      typeof body.phone === 'string' && body.phone.trim().length > 0
        ? body.phone.trim()
        : account.phone;
    const normalizedPayoutPhone = normalizeUgandaMsisdn(rawPayoutPhone);
    if (!normalizedPayoutPhone) {
      res.status(400).json({
        error: 'Enter a valid Ugandan Mobile Money phone number for automatic payout.',
      });
      return;
    }
    const payoutPhone = normalizedPayoutPhone;
    const apiKey = process.env.OBPAY_API_KEY?.trim();

    if (apiKey) {
      try {
        const redirectBase = getSafeRedirectBase(req);
        let registeredName = account.name || 'Crest Investor';
        try {
          const verifyNameRes = await fetch(`${OBPAY_BASE_URL}/verify-name`, {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${apiKey}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({ phone_number: payoutPhone }),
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
          // Fallback to account name if name lookup times out
        }

        const payoutRes = await fetch(`${OBPAY_BASE_URL}/payouts`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            amount: netAmount,
            currency: 'UGX',
            phone_number: payoutPhone,
            customer_name: registeredName,
            reference: `OBP-PAY-${Date.now().toString(36).toUpperCase()}`,
            callback_url: `${redirectBase}/api/payments/webhook`,
            description: 'Crest Foam Mattress Yield Payout',
          }),
        });
        const payoutText = await payoutRes.text();
        let payoutData: { success?: boolean; status?: string; message?: string; error?: string } = {};
        try {
          payoutData = JSON.parse(payoutText);
        } catch {
          res.status(502).json({ error: 'Unexpected response from OBPay payout gateway.' });
          return;
        }
        const okStatus = (payoutData.status || '').toLowerCase();
        if (
          !payoutRes.ok ||
          payoutData.success === false ||
          (okStatus && okStatus !== 'success' && okStatus !== 'pending' && okStatus !== 'successful')
        ) {
          res.status(502).json({
            error: payoutData.error || payoutData.message || 'OBPay payout transfer failed.',
          });
          return;
        }
      } catch {
        res.status(502).json({ error: 'Unable to reach OBPay payout gateway.' });
        return;
      }
    }

    account.balance -= amount;
    account.depositBalance = Math.min(account.depositBalance, account.balance);
    account.transactions.unshift({
      id: `tx-${Date.now()}`,
      type: 'withdraw',
      label: `Auto Payout to ${provider} (${payoutPhone} · Net ${formatUGX(netAmount)})`,
      amount: -amount,
      timestamp: `Today · ${nowLabel()}`,
    });

    res.json({
      account: serializeAccount(account),
      netAmount,
      message: `Automatic ${provider} payout sent to ${payoutPhone}. Net payout: ${formatUGX(netAmount)} after 16% fee.`,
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

    const mappedInvestors = investors.map((inv) => {
      const invDeposit = inv.transactions
        .filter((tx) => tx.type === 'deposit' && tx.amount > 0)
        .reduce((sum, tx) => sum + tx.amount, 0);
      const invWithdraw = inv.transactions
        .filter((tx) => tx.type === 'withdraw')
        .reduce((sum, tx) => sum + Math.abs(tx.amount), 0);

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
        createdAt: inv.createdAt,
        activeInvestments: inv.activeInvestments,
      };
    });

    const adminAccount =
      accountsById.get('acct-crest-admin') ??
      [...accountsById.values()].find((acct) => acct.role === 'admin');

    return {
      metrics: {
        totalMembers: investors.length,
        totalActiveInvestors,
        totalDeposit,
        totalWithdraw,
        totalReferrals,
        activeReferrals,
      },
      investors: mappedInvestors,
      adminInvite: {
        inviteCode: adminAccount?.inviteCode ?? 'CRESTADMIN',
        referrals: adminAccount?.referrals ?? [],
        referralEarnings: adminAccount?.referralEarnings ?? 0,
      },
    };
  }

  app.get('/api/admin/overview', requireAuth, requireAdmin, (_req: AuthenticatedRequest, res: Response) => {
    res.json(computeAdminSummary());
  });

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
        password?: string;
      };
      const cleanName = typeof body.name === 'string' ? body.name.trim() : '';
      const rawPhone = typeof body.phone === 'string' ? body.phone.trim() : '';
      const password = typeof body.password === 'string' ? body.password : '';

      if (cleanName.length < 2 || cleanName.length > 80) {
        res.status(400).json({ error: 'Enter a valid member full name (2–80 characters).' });
        return;
      }
      const cleanedPhone = rawPhone.replace(/\s+/g, '');
      if (!/^(\+?256|0)?7\d{8}$|^\+?\d{9,13}$/.test(cleanedPhone)) {
        res.status(400).json({ error: 'Enter a valid Ugandan phone number (07XXXXXXXX or +2567XXXXXXXX).' });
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
    (req: AuthenticatedRequest, res: Response) => {
      const admin = accountsById.get(req.accountId!);
      if (!admin || admin.role !== 'admin') {
        res.status(403).json({ error: 'Administrator access required.' });
        return;
      }
      admin.inviteCode = generateSystemInviteCode();
      res.json({
        ...computeAdminSummary(),
        account: serializeAccount(admin),
        message: `System generated new Admin referral code: ${admin.inviteCode}`,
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
      for (const [key, acctId] of accountIdByPhone.entries()) {
        if (acctId === target.id) {
          accountIdByPhone.delete(key);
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

