import React, { useEffect, useState } from 'react';
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  CalendarCheck,
  CheckCircle2,
  ChevronRight,
  ExternalLink,
  FileSpreadsheet,
  Home,
  Layers,
  Lock,
  Menu,
  MessageCircle,
  Search,
  Send,
  ShieldCheck,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';
import {
  CORE_FUNDING_RULES,
  FUNDING_CONSTANTS,
  OFFICIAL_TELEGRAM_GROUP_URL,
  OFFICIAL_WHATSAPP_CHANNEL_URL,
  OFFICIAL_WHATSAPP_GROUP_URL,
  VIP_PLANS,
  VipPlan,
  formatUGX,
} from './data/crestPlans';
import {
  CrestFoamCrossSectionVisual,
  MattressTierIcon,
  getMattressCardClasses,
  getMattressTheme,
} from './components/MattressArtwork';
import { AuthScreen } from './components/AuthScreen';
import { CrestBrandMark } from './components/CrestBrandMark';
import { LaunchSplashScreen } from './components/LaunchSplashScreen';
import { ProfileDrawer } from './components/ProfileDrawer';
import {
  TransactionModal,
  PaymentChannel,
  GeneratedPaymentLink,
} from './components/TransactionModal';
import { PaymentLinkPage, HostedPaymentSummary } from './components/PaymentLinkPage';
import { ExplorePlansTab } from './components/ExplorePlansTab';
import { TeamTab, ReferralMember } from './components/TeamTab';
import { YieldCalculatorSection } from './components/YieldCalculatorSection';
import { OfficialRateCardModal } from './components/OfficialRateCardModal';
import { TransactionHistoryTable } from './components/TransactionHistoryTable';
import {
  ActiveInvestment,
  BoundWithdrawAccount,
  WalletTransaction,
} from './components/InvestorAccountModal';
import {
  AdminDashboard,
  AdminInvestorRecord,
  AdminMetrics,
  AdminTransactionRecord,
  InvitedMemberResult,
  ObPayAdminConfig,
  PasswordResetRequestRecord,
} from './components/AdminDashboard';

type AppTab = 'home' | 'search' | 'team' | 'calculator';

interface ServerAccountPayload {
  id: string;
  role?: 'investor' | 'admin';
  name: string;
  phone: string;
  inviteCode: string;
  balance: number;
  totalInvested: number;
  totalEarnings: number;
  referralEarnings: number;
  checkedInToday: boolean;
  dailyWithdrawalsUsed?: number;
  dailyWithdrawalsLimit?: number;
  withdrawFrozen?: boolean;
  boundWithdrawAccount?: BoundWithdrawAccount | null;
  activeInvestments: ActiveInvestment[];
  referrals: ReferralMember[];
  transactions: WalletTransaction[];
  teamInvestmentTotal?: number;
  claimedMilestoneIds?: string[];
  dailyL1Sprint?: {
    activeCount: number;
    targetCount: number;
    rewardAmount: number;
    rewardedThisCycle: boolean;
    resetsAtMs: number;
  };
}

function detectAdminRoute(): boolean {
  if (typeof window === 'undefined') return false;
  const params = new URLSearchParams(window.location.search);
  const path = window.location.pathname.replace(/\/+$/, '').toLowerCase();
  return params.get('admin') === '1' || path === '/admin';
}

export default function App() {
  const [isAdminRoute, setIsAdminRoute] = useState<boolean>(() => detectAdminRoute());
  const [adminExists, setAdminExists] = useState<boolean | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [showLaunchSplash, setShowLaunchSplash] = useState<boolean>(true);
  const [splashFading, setSplashFading] = useState<boolean>(false);
  const [bootstrapDone, setBootstrapDone] = useState<boolean>(false);
  const [minSplashDone, setMinSplashDone] = useState<boolean>(false);
  const [sessionToken, setSessionToken] = useState<string | null>(null);
  const [gatewayConfigured, setGatewayConfigured] = useState(false);
  const [activeTab, setActiveTab] = useState<AppTab>('home');

  // Investor & Admin Account State (synced with server.ts)
  const [accountRole, setAccountRole] = useState<'investor' | 'admin'>('investor');
  const [withdrawFrozen, setWithdrawFrozen] = useState<boolean>(false);
  const [boundWithdrawAccount, setBoundWithdrawAccount] = useState<BoundWithdrawAccount | null>(null);
  const [investorName, setInvestorName] = useState('Crest Investor');
  const [investorPhone, setInvestorPhone] = useState('+256 772 000 111');
  const [inviteCode, setInviteCode] = useState('');
  const [balance, setBalance] = useState<number>(FUNDING_CONSTANTS.registrationBonus);
  const [totalInvested, setTotalInvested] = useState<number>(0);
  const [totalEarnings, setTotalEarnings] = useState<number>(0);
  const [referralEarnings, setReferralEarnings] = useState<number>(0);
  const [checkedInToday, setCheckedInToday] = useState<boolean>(false);
  const [dailyWithdrawalsUsed, setDailyWithdrawalsUsed] = useState<number>(0);
  const [dailyWithdrawalsLimit, setDailyWithdrawalsLimit] = useState<number>(
    FUNDING_CONSTANTS.maxDailyWithdrawals
  );
  const [activeInvestments, setActiveInvestments] = useState<ActiveInvestment[]>([]);
  const [referrals, setReferrals] = useState<ReferralMember[]>([]);
  const [teamInvestmentTotal, setTeamInvestmentTotal] = useState<number>(0);
  const [claimedMilestoneIds, setClaimedMilestoneIds] = useState<string[]>([]);
  const [dailyL1Sprint, setDailyL1Sprint] = useState<{
    activeCount: number;
    targetCount: number;
    rewardAmount: number;
    rewardedThisCycle: boolean;
    resetsAtMs: number;
  }>({
    activeCount: 0,
    targetCount: 5,
    rewardAmount: 5000,
    rewardedThisCycle: false,
    resetsAtMs: Date.now() + 24 * 60 * 60 * 1000,
  });
  const [transactions, setTransactions] = useState<WalletTransaction[]>([
    {
      id: 'tx-welcome',
      type: 'bonus',
      label: 'Welcome Bonus',
      amount: FUNDING_CONSTANTS.registrationBonus,
      timestamp: 'Today · Active Account',
    },
  ]);

  // Admin Console State
  const [adminMetrics, setAdminMetrics] = useState<AdminMetrics>({
    totalMembers: 0,
    totalActiveInvestors: 0,
    totalDeposit: 0,
    totalWithdraw: 0,
    totalReferrals: 0,
    activeReferrals: 0,
    pendingVerificationsCount: 0,
  });
  const [adminInvestors, setAdminInvestors] = useState<AdminInvestorRecord[]>([]);
  const [adminTransactions, setAdminTransactions] = useState<AdminTransactionRecord[]>([]);
  const [adminResetRequests, setAdminResetRequests] = useState<PasswordResetRequestRecord[]>([]);
  const [adminInviteSummary, setAdminInviteSummary] = useState<{
    inviteCode: string;
    referrals: ReferralMember[];
    referralEarnings: number;
  }>({
    inviteCode: '',
    referrals: [],
    referralEarnings: 0,
  });
  const [adminObpayConfig, setAdminObpayConfig] = useState<ObPayAdminConfig>({
    gatewayConfigured: false,
    subMerchantId: '',
    source: 'none',
  });
  const [adminLoading, setAdminLoading] = useState(false);

  // UI Overlays & Feedback
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isRateCardOpen, setIsRateCardOpen] = useState(false);
  const [txModal, setTxModal] = useState<{ open: boolean; mode: 'deposit' | 'withdraw' }>({
    open: false,
    mode: 'deposit',
  });
  const [portfolioExpanded, setPortfolioExpanded] = useState(false);
  const [selectedCalcPlan, setSelectedCalcPlan] = useState<VipPlan>(VIP_PLANS[0]);
  const [hostedPayment, setHostedPayment] = useState<HostedPaymentSummary | null>(null);
  const [toast, setToast] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);

  const showToast = (kind: 'success' | 'error', text: string) => {
    setToast({ kind, text });
    window.setTimeout(() => {
      setToast((current) => (current?.text === text ? null : current));
    }, 4000);
  };

  const applyServerAccount = (account: ServerAccountPayload) => {
    setAccountRole(account.role === 'admin' ? 'admin' : 'investor');
    setWithdrawFrozen(Boolean(account.withdrawFrozen));
    setBoundWithdrawAccount(account.boundWithdrawAccount ?? null);
    setInvestorName(account.name);
    setInvestorPhone(account.phone);
    setInviteCode(account.inviteCode);
    setBalance(account.balance);
    setTotalInvested(account.totalInvested);
    setTotalEarnings(account.totalEarnings);
    setReferralEarnings(account.referralEarnings);
    setCheckedInToday(account.checkedInToday);
    setDailyWithdrawalsUsed(account.dailyWithdrawalsUsed ?? 0);
    setDailyWithdrawalsLimit(
      account.dailyWithdrawalsLimit ?? FUNDING_CONSTANTS.maxDailyWithdrawals
    );
    setActiveInvestments(account.activeInvestments);
    setReferrals(account.referrals);
    setTransactions(account.transactions);
    setTeamInvestmentTotal(account.teamInvestmentTotal ?? 0);
    setClaimedMilestoneIds(account.claimedMilestoneIds ?? []);
    if (account.dailyL1Sprint) {
      setDailyL1Sprint(account.dailyL1Sprint);
    }
    if (account.role === 'admin') {
      setAdminInviteSummary({
        inviteCode: account.inviteCode,
        referrals: account.referrals,
        referralEarnings: account.referralEarnings,
      });
    }
  };

  const apiFetch = async <T,>(
    path: string,
    options: RequestInit = {},
    tokenOverride?: string | null
  ): Promise<{ ok: boolean; data?: T; error?: string }> => {
    const token = tokenOverride ?? sessionToken;
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(options.headers as Record<string, string> | undefined),
    };
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    try {
      const response = await fetch(path, { ...options, headers });
      const payload = (await response.json()) as T & { error?: string };
      if (!response.ok) {
        return { ok: false, error: payload.error || 'Request failed.' };
      }
      return { ok: true, data: payload };
    } catch {
      return { ok: false, error: 'Network error connecting to payment server.' };
    }
  };

  useEffect(() => {
    let cancelled = false;
    async function bootstrapSession() {
      let token: string | null = null;
      const savedToken = window.sessionStorage.getItem('crest_session_token');
      const params = new URLSearchParams(window.location.search);
      const refParam = params.get('ref');
      if (refParam && refParam.trim()) {
        window.sessionStorage.setItem('crest_pending_ref', refParam.trim().toUpperCase().replace(/\s+/g, ''));
      } else {
        window.sessionStorage.removeItem('crest_pending_ref');
      }
      const adminRoute = detectAdminRoute();
      if (!cancelled) {
        setIsAdminRoute(adminRoute);
      }

      const adminStatusRes = await apiFetch<{ adminExists: boolean }>('/api/auth/admin-status', {
        method: 'GET',
      });
      if (!cancelled && adminStatusRes.ok && adminStatusRes.data) {
        setAdminExists(Boolean(adminStatusRes.data.adminExists));
      }

      if (savedToken) {
        const meRes = await apiFetch<{ account: ServerAccountPayload }>(
          '/api/account',
          { method: 'GET' },
          savedToken
        );
        if (!cancelled && meRes.ok && meRes.data) {
          if (adminRoute && meRes.data.account.role !== 'admin') {
            setIsAuthenticated(false);
          } else {
            token = savedToken;
            setSessionToken(token);
            applyServerAccount(meRes.data.account);
            setIsAuthenticated(true);
            if (meRes.data.account.role === 'admin') {
              void fetchAdminOverview(token);
            }
          }
        } else if (!cancelled && !meRes.ok) {
          window.sessionStorage.removeItem('crest_session_token');
        }
      }

      if (!token) {
        if (!cancelled) {
          setIsAuthenticated(false);
        }
        return;
      }

      const statusRes = await apiFetch<{ gatewayConfigured: boolean }>(
        '/api/payments/status',
        { method: 'GET' },
        token
      );
      if (!cancelled && statusRes.ok && statusRes.data) {
        setGatewayConfigured(statusRes.data.gatewayConfigured);
      }

      // Handle ?pay=<txRef> hosted payment link OR OBPay redirect callback
      const payRef = params.get('pay');
      const paymentRef = params.get('payment_ref') || params.get('tx_ref');
      const txId = params.get('transaction_id');

      if (payRef) {
        const linkRes = await apiFetch<HostedPaymentSummary>(
          `/api/payments/link/${encodeURIComponent(payRef)}`,
          { method: 'GET' },
          token
        );
        if (!cancelled && linkRes.ok && linkRes.data) {
          setHostedPayment(linkRes.data);
        } else if (!cancelled) {
          showToast('error', linkRes.error || 'Payment link not found or expired.');
        }
        window.history.replaceState({}, document.title, window.location.pathname);
      } else if (paymentRef) {
        const verifyRes = await apiFetch<{
          account: ServerAccountPayload;
          message?: string;
        }>(
          '/api/payments/verify',
          {
            method: 'POST',
            body: JSON.stringify({ txRef: paymentRef, transactionId: txId ?? undefined }),
          },
          token
        );
        if (!cancelled && verifyRes.ok && verifyRes.data) {
          applyServerAccount(verifyRes.data.account);
          showToast(
            'success',
            verifyRes.data.message ||
              'Deposit confirmed with OBPay and queued for Admin approval.'
          );
        } else if (!cancelled && verifyRes.error) {
          showToast('error', verifyRes.error);
        }
        window.history.replaceState({}, document.title, window.location.pathname);
      }
    }

    const wrappedBootstrap = async () => {
      try {
        await bootstrapSession();
      } finally {
        if (!cancelled) {
          setBootstrapDone(true);
        }
      }
    };

    const timerId = window.setTimeout(() => {
      if (!cancelled) {
        setMinSplashDone(true);
      }
    }, 1800);

    void wrappedBootstrap();
    return () => {
      cancelled = true;
      window.clearTimeout(timerId);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!showLaunchSplash || !bootstrapDone || !minSplashDone) return;
    setSplashFading(true);
    const fadeTimer = window.setTimeout(() => {
      setShowLaunchSplash(false);
    }, 300);
    return () => window.clearTimeout(fadeTimer);
  }, [showLaunchSplash, bootstrapDone, minSplashDone]);

  // Refresh active session (and Admin console member/transaction data) automatically
  useEffect(() => {
    if (!sessionToken) return;
    const syncAccount = async () => {
      const res = await apiFetch<{ account: ServerAccountPayload }>('/api/account', {
        method: 'GET',
      });
      if (res.ok && res.data) {
        applyServerAccount(res.data.account);
        if (res.data.account.role === 'admin') {
          void fetchAdminOverview(sessionToken, true);
        }
      }
    };
    const onFocus = () => {
      void syncAccount();
    };
    window.addEventListener('focus', onFocus);
    const intervalId = window.setInterval(
      () => {
        void syncAccount();
      },
      accountRole === 'admin' ? 5000 : 10000
    );
    return () => {
      window.removeEventListener('focus', onFocus);
      window.clearInterval(intervalId);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionToken, accountRole]);

  const fetchAdminOverview = async (tokenOverride?: string | null, silent = false) => {
    if (!silent) {
      setAdminLoading(true);
    }
    const res = await apiFetch<{
      metrics: AdminMetrics;
      investors: AdminInvestorRecord[];
      transactions?: AdminTransactionRecord[];
      passwordResetRequests?: PasswordResetRequestRecord[];
      adminInvite?: {
        inviteCode: string;
        referrals: ReferralMember[];
        referralEarnings: number;
      };
      obpayConfig?: ObPayAdminConfig;
    }>('/api/admin/overview', { method: 'GET' }, tokenOverride);
    if (!silent) {
      setAdminLoading(false);
    }
    if (res.ok && res.data) {
      setAdminMetrics(res.data.metrics);
      setAdminInvestors(res.data.investors);
      if (Array.isArray(res.data.transactions)) {
        setAdminTransactions(res.data.transactions);
      }
      if (Array.isArray(res.data.passwordResetRequests)) {
        setAdminResetRequests(res.data.passwordResetRequests);
      }
      if (res.data.adminInvite) {
        setAdminInviteSummary(res.data.adminInvite);
        setInviteCode(res.data.adminInvite.inviteCode);
        setReferrals(res.data.adminInvite.referrals);
        setReferralEarnings(res.data.adminInvite.referralEarnings);
      }
      if (res.data.obpayConfig) {
        setAdminObpayConfig(res.data.obpayConfig);
      }
    } else if (!silent && res.error) {
      showToast('error', res.error);
    }
  };

  useEffect(() => {
    if (accountRole === 'admin' && sessionToken) {
      void fetchAdminOverview(sessionToken);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accountRole, sessionToken]);

  const handleAuthenticate = async ({
    mode,
    name,
    phone,
    password,
    referralCode,
  }: {
    mode: 'demo' | 'login' | 'register';
    name: string;
    phone: string;
    password?: string;
    referralCode: string;
  }): Promise<{ ok: boolean; error?: string }> => {
    const res = await apiFetch<{ token: string; account: ServerAccountPayload }>(
      '/api/auth/session',
      {
        method: 'POST',
        body: JSON.stringify({
          mode,
          name,
          phone,
          password: password || '',
          referralCode,
        }),
      }
    );

    if (!res.ok || !res.data) {
      return { ok: false, error: res.error || 'Authentication failed.' };
    }

    if (mode === 'register') {
      window.sessionStorage.removeItem('crest_pending_ref');
    }
    window.sessionStorage.setItem('crest_session_token', res.data.token);
    setSessionToken(res.data.token);
    applyServerAccount(res.data.account);
    setIsAuthenticated(true);
    void apiFetch<{ gatewayConfigured: boolean }>(
      '/api/payments/status',
      { method: 'GET' },
      res.data.token
    ).then((statusRes) => {
      if (statusRes.ok && statusRes.data) {
        setGatewayConfigured(statusRes.data.gatewayConfigured);
      }
    });
    if (res.data.account.role === 'admin') {
      void fetchAdminOverview(res.data.token);
      showToast('success', 'Signed in to Crest Foam Admin Console.');
    } else {
      if (isAdminRoute) {
        window.history.replaceState({}, document.title, '/');
        setIsAdminRoute(false);
      }
      setActiveTab('home');
      showToast(
        'success',
        mode === 'register'
          ? `Welcome! ${formatUGX(FUNDING_CONSTANTS.registrationBonus)} welcome bonus credited.`
          : 'Signed in to your Crest Foam account.'
      );
    }
    return { ok: true };
  };

  const handleRegisterAdmin = async ({
    name,
    phone,
    password,
  }: {
    name: string;
    phone: string;
    password: string;
  }): Promise<{ ok: boolean; error?: string }> => {
    const res = await apiFetch<{ token: string; account: ServerAccountPayload }>(
      '/api/auth/admin-register',
      {
        method: 'POST',
        body: JSON.stringify({ name, phone, password }),
      }
    );

    if (!res.ok || !res.data) {
      if (res.error?.toLowerCase().includes('already registered')) {
        setAdminExists(true);
      }
      return { ok: false, error: res.error || 'Could not register Admin account.' };
    }

    window.sessionStorage.setItem('crest_session_token', res.data.token);
    setSessionToken(res.data.token);
    setAdminExists(true);
    applyServerAccount(res.data.account);
    setIsAuthenticated(true);
    void apiFetch<{ gatewayConfigured: boolean }>(
      '/api/payments/status',
      { method: 'GET' },
      res.data.token
    ).then((statusRes) => {
      if (statusRes.ok && statusRes.data) {
        setGatewayConfigured(statusRes.data.gatewayConfigured);
      }
    });
    void fetchAdminOverview(res.data.token);
    showToast('success', 'Admin account registered and signed in.');
    return { ok: true };
  };

  const handleDailyCheckIn = async () => {
    if (checkedInToday) return;
    const res = await apiFetch<{ account: ServerAccountPayload; message?: string }>(
      '/api/account/checkin',
      { method: 'POST' }
    );
    if (!res.ok || !res.data) {
      showToast('error', res.error || 'Could not claim check-in bonus.');
      return;
    }
    applyServerAccount(res.data.account);
    showToast(
      'success',
      res.data.message || 'Daily check-in (+300 UGX) credited automatically.'
    );
  };

  const handleCreatePaymentLink = async (
    amount: number,
    provider: PaymentChannel,
    phone?: string,
    transactionId?: string
  ) => {
    const res = await apiFetch<GeneratedPaymentLink & { account?: ServerAccountPayload }>(
      '/api/payments/create-link',
      {
        method: 'POST',
        body: JSON.stringify({
          amount,
          provider,
          phone: phone || investorPhone,
          transactionId,
        }),
      }
    );
    if (!res.ok || !res.data) {
      return { ok: false, error: res.error || 'Unable to start deposit step.' };
    }
    if (res.data.account) {
      applyServerAccount(res.data.account);
    }
    showToast(
      'success',
      res.data.message || 'Mobile Money PIN prompt sent. Confirm your PIN to continue to Step 2.'
    );
    return { ok: true, data: res.data };
  };

  const handleConfirmDepositPin = async (
    txRef: string,
    pinConfirmed?: boolean,
    silent = false
  ) => {
    const res = await apiFetch<{
      confirmed?: boolean;
      account?: ServerAccountPayload;
      message?: string;
    }>('/api/payments/confirm-pin', {
      method: 'POST',
      body: JSON.stringify({ txRef, pinConfirmed }),
    });
    if (!res.ok || !res.data || !res.data.confirmed) {
      return {
        ok: false,
        confirmed: false,
        message:
          res.error ||
          'Mobile Money PIN not confirmed yet. Enter your MoMo PIN on your phone, then try again.',
      };
    }
    if (res.data.account) {
      applyServerAccount(res.data.account);
    }
    const msg =
      res.data.message || 'Mobile Money PIN confirmed! Complete Step 2 to submit for Admin approval.';
    showToast('success', msg);
    return { ok: true, confirmed: true, message: msg };
  };

  const handleVerifyPayment = async (
    txRef: string,
    transactionId?: string,
    payerPhone?: string,
    screenshotDataUrl?: string
  ) => {
    const res = await apiFetch<{ account: ServerAccountPayload; message?: string }>(
      '/api/payments/verify',
      {
        method: 'POST',
        body: JSON.stringify({ txRef, transactionId, payerPhone, screenshotDataUrl }),
      }
    );
    if (!res.ok || !res.data) {
      return { ok: false, message: res.error || 'Payment proof submission failed.' };
    }
    applyServerAccount(res.data.account);
    const msg =
      res.data.message || 'Transaction ID, number, and screenshot submitted for Admin approval.';
    showToast('success', msg);
    return { ok: true, message: msg };
  };

  const handleBindWithdrawAccount = async (payload: {
    provider: 'MTN MoMo' | 'Airtel Money';
    accountName: string;
    phone: string;
  }) => {
    const res = await apiFetch<{ account: ServerAccountPayload; message: string }>(
      '/api/account/bind-withdraw',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
    if (!res.ok || !res.data) {
      return { ok: false, message: res.error || 'Could not bind withdrawal account.' };
    }
    applyServerAccount(res.data.account);
    showToast('success', res.data.message);
    return { ok: true, message: res.data.message };
  };

  const handleWithdraw = async (amount: number) => {
    const res = await apiFetch<{ account: ServerAccountPayload; message: string }>(
      '/api/payments/payout',
      {
        method: 'POST',
        body: JSON.stringify({ amount }),
      }
    );
    if (!res.ok || !res.data) {
      return { ok: false, message: res.error || 'Withdrawal request declined.' };
    }
    applyServerAccount(res.data.account);
    showToast('success', res.data.message);
    return { ok: true, message: res.data.message };
  };

  const handleInvestPlan = async (plan: VipPlan) => {
    if (balance < plan.investAmount) {
      showToast(
        'error',
        `Need ${formatUGX(plan.investAmount - balance)} more to activate ${plan.level}. Submit a deposit first.`
      );
      setTxModal({ open: true, mode: 'deposit' });
      return;
    }
    const res = await apiFetch<{ account: ServerAccountPayload }>('/api/plans/activate', {
      method: 'POST',
      body: JSON.stringify({ planId: plan.id }),
    });
    if (!res.ok || !res.data) {
      showToast('error', res.error || 'Could not activate plan.');
      return;
    }
    applyServerAccount(res.data.account);
    setPortfolioExpanded(true);
    setActiveTab('home');
    showToast('success', `${plan.level} (${plan.mattressLine}) activated for 100 days.`);
  };

  const handleCollectDailyYield = async (investmentId: string) => {
    const res = await apiFetch<{
      account: ServerAccountPayload;
      collected: number;
      pendingVerification?: boolean;
    }>(`/api/plans/${encodeURIComponent(investmentId)}/collect`, { method: 'POST' });
    if (!res.ok || !res.data) {
      showToast('error', res.error || 'Could not collect daily income.');
      return;
    }
    applyServerAccount(res.data.account);
    showToast(
      'success',
      res.data.pendingVerification
        ? `Daily income (${formatUGX(res.data.collected)}) submitted for Admin verification.`
        : `Collected ${formatUGX(res.data.collected)} daily return automatically.`
    );
  };

  const handleSimulateReferral = async () => {
    const res = await apiFetch<{
      account: ServerAccountPayload;
      earned: number;
      sprintBonusAwarded?: boolean;
      unlockedMilestones?: Array<{ label: string; rewardAmount: number }>;
      pendingVerification?: boolean;
    }>('/api/referrals/simulate', { method: 'POST' });
    if (!res.ok || !res.data) {
      showToast('error', res.error || 'Could not simulate referral.');
      return;
    }
    applyServerAccount(res.data.account);
    const unlocked = res.data.unlockedMilestones ?? [];
    const bonusNotes: string[] = [];
    if (res.data.sprintBonusAwarded) {
      bonusNotes.push('5/5 Active L1 24h Bonus (+5,000 UGX)');
    }
    if (unlocked.length > 0) {
      bonusNotes.push(unlocked.map((m) => `${m.label} (${formatUGX(m.rewardAmount)})`).join(', '));
    }
    const extraNote = bonusNotes.length > 0 ? ` + Auto-claimed ${bonusNotes.join(' & ')}!` : '';
    showToast(
      'success',
      res.data.pendingVerification
        ? `L1 referral commission (+${formatUGX(res.data.earned)}) queued for Admin verification.`
        : `Credited +${formatUGX(res.data.earned)} L1 referral commission (25%).${extraNote}`
    );
  };

  const handleUpdateProfile = async (name: string, phone: string) => {
    const res = await apiFetch<{ account: ServerAccountPayload }>('/api/account/profile', {
      method: 'PATCH',
      body: JSON.stringify({ name, phone }),
    });
    if (!res.ok || !res.data) {
      showToast('error', res.error || 'Failed to update profile.');
      return;
    }
    applyServerAccount(res.data.account);
    showToast('success', 'Profile details updated.');
  };

  const applyAdminResponse = (
    res: {
      ok: boolean;
      data?: {
        metrics: AdminMetrics;
        investors: AdminInvestorRecord[];
        transactions?: AdminTransactionRecord[];
        passwordResetRequests?: PasswordResetRequestRecord[];
        adminInvite?: {
          inviteCode: string;
          referrals: ReferralMember[];
          referralEarnings: number;
        };
        obpayConfig?: ObPayAdminConfig;
        message?: string;
      };
      error?: string;
    },
    fallbackError: string
  ) => {
    if (!res.ok || !res.data) {
      showToast('error', res.error || fallbackError);
      return;
    }
    setAdminMetrics(res.data.metrics);
    setAdminInvestors(res.data.investors);
    if (Array.isArray(res.data.transactions)) {
      setAdminTransactions(res.data.transactions);
    }
    if (Array.isArray(res.data.passwordResetRequests)) {
      setAdminResetRequests(res.data.passwordResetRequests);
    }
    if (res.data.adminInvite) {
      setAdminInviteSummary(res.data.adminInvite);
      setInviteCode(res.data.adminInvite.inviteCode);
      setReferrals(res.data.adminInvite.referrals);
      setReferralEarnings(res.data.adminInvite.referralEarnings);
    }
    if (res.data.obpayConfig) {
      setAdminObpayConfig(res.data.obpayConfig);
    }
    if (res.data.message) {
      showToast('success', res.data.message);
    }
  };

  const handleAdminInviteMember = async (payload: {
    name: string;
    phone: string;
    password: string;
  }): Promise<{ ok: boolean; invitedMember?: InvitedMemberResult; error?: string }> => {
    const res = await apiFetch<{
      metrics: AdminMetrics;
      investors: AdminInvestorRecord[];
      adminInvite?: {
        inviteCode: string;
        referrals: ReferralMember[];
        referralEarnings: number;
      };
      invitedMember?: InvitedMemberResult;
      message?: string;
    }>('/api/admin/investors/invite', {
      method: 'POST',
      body: JSON.stringify(payload),
    });

    if (!res.ok || !res.data) {
      return { ok: false, error: res.error || 'Could not invite member.' };
    }
    applyAdminResponse(res, 'Could not invite member.');
    return { ok: true, invitedMember: res.data.invitedMember };
  };

  const handleAdminGrantBonus = async (investorId: string, amount: number, reason: string) => {
    const res = await apiFetch<{
      metrics: AdminMetrics;
      investors: AdminInvestorRecord[];
      message?: string;
    }>(`/api/admin/investors/${encodeURIComponent(investorId)}/bonus`, {
      method: 'POST',
      body: JSON.stringify({ amount, reason }),
    });
    applyAdminResponse(res, 'Could not grant bonus.');
  };

  const handleAdminGrantFreePlan = async (investorId: string, planId: string) => {
    const res = await apiFetch<{
      metrics: AdminMetrics;
      investors: AdminInvestorRecord[];
      message?: string;
    }>(`/api/admin/investors/${encodeURIComponent(investorId)}/grant-plan`, {
      method: 'POST',
      body: JSON.stringify({ planId }),
    });
    applyAdminResponse(res, 'Could not grant free mattress plan.');
  };

  const handleAdminRemovePlan = async (investorId: string, investmentId: string) => {
    const res = await apiFetch<{
      metrics: AdminMetrics;
      investors: AdminInvestorRecord[];
      message?: string;
    }>(
      `/api/admin/investors/${encodeURIComponent(investorId)}/plans/${encodeURIComponent(investmentId)}`,
      { method: 'DELETE' }
    );
    applyAdminResponse(res, 'Could not remove mattress plan.');
  };

  const handleAdminToggleFreeze = async (investorId: string, frozen: boolean) => {
    const res = await apiFetch<{
      metrics: AdminMetrics;
      investors: AdminInvestorRecord[];
      message?: string;
    }>(`/api/admin/investors/${encodeURIComponent(investorId)}/withdraw-freeze`, {
      method: 'PATCH',
      body: JSON.stringify({ frozen }),
    });
    applyAdminResponse(res, 'Could not update withdrawal freeze status.');
  };

  const handleAdminDeleteAccount = async (investorId: string) => {
    const res = await apiFetch<{
      metrics: AdminMetrics;
      investors: AdminInvestorRecord[];
      transactions?: AdminTransactionRecord[];
      message?: string;
    }>(`/api/admin/investors/${encodeURIComponent(investorId)}`, {
      method: 'DELETE',
    });
    applyAdminResponse(res, 'Could not delete investor account.');
  };

  const handleAdminVerifyTransaction = async (
    txId: string,
    action: 'approve' | 'reject',
    reason?: string
  ) => {
    const res = await apiFetch<{
      metrics: AdminMetrics;
      investors: AdminInvestorRecord[];
      transactions?: AdminTransactionRecord[];
      message?: string;
    }>(`/api/admin/transactions/${encodeURIComponent(txId)}/verify`, {
      method: 'POST',
      body: JSON.stringify({ action, reason }),
    });
    applyAdminResponse(res, 'Could not process transaction verification.');
  };

  const handleSaveObPayConfig = async (subMerchantId: string) => {
    const res = await apiFetch<{
      metrics: AdminMetrics;
      investors: AdminInvestorRecord[];
      transactions?: AdminTransactionRecord[];
      obpayConfig?: ObPayAdminConfig;
      message?: string;
    }>('/api/admin/obpay-config', {
      method: 'POST',
      body: JSON.stringify({ subMerchantId }),
    });
    applyAdminResponse(res, 'Could not update OBPay Sub-Merchant ID.');
  };

  const handleDetectObPayConfig = async () => {
    const res = await apiFetch<{
      metrics: AdminMetrics;
      investors: AdminInvestorRecord[];
      transactions?: AdminTransactionRecord[];
      obpayConfig?: ObPayAdminConfig;
      message?: string;
    }>('/api/admin/obpay-detect', {
      method: 'POST',
    });
    applyAdminResponse(res, 'Could not query OBPay account details.');
  };

  const handleRequestPasswordReset = async (
    phone: string
  ): Promise<{ ok: boolean; message?: string; error?: string }> => {
    const res = await apiFetch<{ ok: boolean; message?: string }>(
      '/api/auth/password-reset/request',
      {
        method: 'POST',
        body: JSON.stringify({ phone }),
      }
    );
    if (!res.ok || !res.data) {
      return { ok: false, error: res.error || 'Could not initiate password reset.' };
    }
    return { ok: true, message: res.data.message };
  };

  const handleConfirmPasswordReset = async (payload: {
    phone: string;
    code: string;
    newPassword: string;
  }): Promise<{ ok: boolean; message?: string; error?: string }> => {
    const res = await apiFetch<{ ok: boolean; message?: string }>(
      '/api/auth/password-reset/confirm',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
    if (!res.ok || !res.data) {
      return { ok: false, error: res.error || 'Could not reset password.' };
    }
    return { ok: true, message: res.data.message };
  };

  const handleChangePassword = async (
    currentPassword: string,
    newPassword: string
  ): Promise<{ ok: boolean; message: string }> => {
    const res = await apiFetch<{ ok: boolean; token?: string; message?: string }>(
      '/api/account/change-password',
      {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
      }
    );
    if (!res.ok || !res.data) {
      return { ok: false, message: res.error || 'Could not update password.' };
    }
    if (res.data.token) {
      window.sessionStorage.setItem('crest_session_token', res.data.token);
      setSessionToken(res.data.token);
    }
    showToast('success', res.data.message || 'Password updated securely.');
    return { ok: true, message: res.data.message || 'Account password updated securely.' };
  };

  const handleAdminResetInvestorPassword = async (
    investorId: string,
    mode: 'code' | 'direct',
    newPassword?: string
  ) => {
    const res = await apiFetch<{
      metrics: AdminMetrics;
      investors: AdminInvestorRecord[];
      transactions?: AdminTransactionRecord[];
      passwordResetRequests?: PasswordResetRequestRecord[];
      message?: string;
    }>(`/api/admin/investors/${encodeURIComponent(investorId)}/reset-password`, {
      method: 'POST',
      body: JSON.stringify({ mode, newPassword }),
    });
    applyAdminResponse(res, 'Could not reset member password.');
  };

  const fetchAdminStatus = async () => {
    const adminStatusRes = await apiFetch<{ adminExists: boolean }>('/api/auth/admin-status', {
      method: 'GET',
    });
    if (adminStatusRes.ok && adminStatusRes.data) {
      setAdminExists(Boolean(adminStatusRes.data.adminExists));
    }
  };

  const handleExitAdminLogin = () => {
    window.history.replaceState({}, document.title, '/');
    setIsAdminRoute(false);
  };

  const handleSkipSplash = () => {
    if (!bootstrapDone) return;
    setSplashFading(true);
    window.setTimeout(() => {
      setShowLaunchSplash(false);
    }, 220);
  };

  if (showLaunchSplash) {
    return <LaunchSplashScreen fading={splashFading} onSkip={handleSkipSplash} />;
  }

  if (!isAuthenticated) {
    return (
      <AuthScreen
        isAdminLogin={isAdminRoute}
        adminExists={adminExists}
        onExitAdminLogin={handleExitAdminLogin}
        onAuthenticate={handleAuthenticate}
        onRegisterAdmin={handleRegisterAdmin}
        onRequestPasswordReset={handleRequestPasswordReset}
        onConfirmPasswordReset={handleConfirmPasswordReset}
      />
    );
  }

  if (hostedPayment) {
    return (
      <PaymentLinkPage
        payment={hostedPayment}
        defaultPhone={investorPhone}
        onConfirmPayment={(txRef, payerPhone, transactionId) =>
          handleVerifyPayment(txRef, transactionId, payerPhone)
        }
        onBack={() => setHostedPayment(null)}
      />
    );
  }

  const handleLogout = () => {
    window.sessionStorage.removeItem('crest_session_token');
    setSessionToken(null);
    setAccountRole('investor');
    setActiveTab('home');
    setWithdrawFrozen(false);
    setBoundWithdrawAccount(null);
    setAdminMetrics({
      totalMembers: 0,
      totalActiveInvestors: 0,
      totalDeposit: 0,
      totalWithdraw: 0,
      totalReferrals: 0,
      activeReferrals: 0,
      pendingVerificationsCount: 0,
    });
    setAdminInvestors([]);
    setAdminTransactions([]);
    setAdminResetRequests([]);
    setAdminInviteSummary({ inviteCode: '', referrals: [], referralEarnings: 0 });
    setIsProfileOpen(false);
    setTxModal({ open: false, mode: 'deposit' });
    setIsRateCardOpen(false);
    setIsAuthenticated(false);
    void fetchAdminStatus();
  };

  if (accountRole === 'admin') {
    return (
      <div className="crest-app-backdrop min-h-screen pb-12 text-slate-900">
        <header className="sticky top-0 z-40 border-b border-sky-100 bg-white/90 backdrop-blur-md">
          <div className="mx-auto flex h-14 max-w-[1160px] items-center justify-between gap-4 px-4 sm:px-6">
            <div className="flex items-center gap-2 whitespace-nowrap">
              <CrestBrandMark size="sm" />
              <span className="font-display text-lg font-extrabold tracking-tight text-slate-900">
                CREST FOAM ADMIN
              </span>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-sky-200 bg-sky-50 px-3 py-1 text-xs font-extrabold text-sky-900">
              <ShieldCheck className="h-3.5 w-3.5 text-sky-600" aria-hidden="true" />
              Administrator Only
            </span>
          </div>
        </header>

        <main className="mx-auto max-w-[1160px] px-4 pt-5 sm:px-6 sm:pt-7">
          {toast && (
            <div
              role="status"
              className={`mb-4 flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs font-semibold shadow-sm ${
                toast.kind === 'success'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                  : 'border-rose-200 bg-rose-50 text-rose-900'
              }`}
            >
              <span>{toast.text}</span>
              <button
                type="button"
                onClick={() => setToast(null)}
                className="text-current opacity-70 hover:opacity-100 cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          )}

          <AdminDashboard
            metrics={adminMetrics}
            investors={adminInvestors}
            transactions={adminTransactions}
            passwordResetRequests={adminResetRequests}
            adminInviteCode={adminInviteSummary.inviteCode || inviteCode}
            adminReferrals={adminInviteSummary.referrals}
            adminReferralEarnings={adminInviteSummary.referralEarnings}
            obpayConfig={adminObpayConfig}
            loading={adminLoading}
            onRefresh={() => fetchAdminOverview(sessionToken)}
            onSaveObPayConfig={handleSaveObPayConfig}
            onDetectObPayConfig={handleDetectObPayConfig}
            onVerifyTransaction={handleAdminVerifyTransaction}
            onInviteMember={handleAdminInviteMember}
            onGrantBonus={handleAdminGrantBonus}
            onGrantFreePlan={handleAdminGrantFreePlan}
            onRemovePlan={handleAdminRemovePlan}
            onToggleFreeze={handleAdminToggleFreeze}
            onResetInvestorPassword={handleAdminResetInvestorPassword}
            onDeleteAccount={handleAdminDeleteAccount}
            onLogout={handleLogout}
          />
        </main>
      </div>
    );
  }

  return (
    <div className="crest-app-backdrop min-h-screen pb-24 text-slate-900 lg:pb-12">
      {/* Compact Sticky Top App Bar */}
      <header className="sticky top-0 z-40 border-b border-sky-100 bg-white/90 backdrop-blur-md print:hidden">
        <div className="mx-auto flex h-14 max-w-[1160px] items-center justify-between gap-6 px-4 sm:px-6">
          <button
            type="button"
            onClick={() => setActiveTab('home')}
            className="flex items-center gap-2 text-left whitespace-nowrap shrink-0 cursor-pointer"
          >
            <CrestBrandMark size="sm" />
            <span className="font-display text-lg font-extrabold tracking-tight text-slate-900">
              CREST FOAM
            </span>
          </button>

          {/* Desktop Navigation Tabs */}
          <nav
            aria-label="Desktop navigation"
            className="hidden items-center gap-2 lg:flex"
          >
            {(
              [
                { id: 'home', label: 'Home' },
                { id: 'search', label: 'VIP Plans' },
                { id: 'team', label: 'My Team' },
                { id: 'calculator', label: 'Yield Calculator' },
              ] as { id: AppTab; label: string }[]
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`rounded-xl px-4 py-2 text-sm font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === item.id
                    ? 'bg-sky-600 text-white'
                    : 'text-slate-700 hover:bg-sky-50 hover:text-slate-900'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Hamburger Profile Menu Trigger */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setIsRateCardOpen(true)}
              className="hidden rounded-xl border border-sky-200 bg-sky-50 px-3.5 py-2 text-xs font-semibold text-sky-800 hover:bg-sky-100 sm:inline-flex sm:items-center sm:gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden="true" />
              Rate Sheet
            </button>

            <button
              type="button"
              onClick={() => setIsProfileOpen(true)}
              aria-label="Open My Crest Profile menu"
              className="flex h-11 w-11 items-center justify-center rounded-xl border border-sky-200 bg-sky-50 text-sky-700 transition-colors hover:bg-sky-100 cursor-pointer"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="mx-auto max-w-[1160px] px-4 pt-5 sm:px-6 sm:pt-7 print:hidden">
        {toast && (
          <div
            role="status"
            className={`mb-4 flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs font-semibold shadow-sm ${
              toast.kind === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                : 'border-rose-200 bg-rose-50 text-rose-900'
            }`}
          >
            <span>{toast.text}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="text-current opacity-70 hover:opacity-100 cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {activeTab === 'home' && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Left / Mobile Primary Column */}
            <div className="space-y-5 lg:col-span-7">
              <p className="text-center font-display text-sm font-semibold italic text-sky-900 lg:text-left">
                Crest Foam Individual Investor Account
              </p>

              {withdrawFrozen && (
                <div className="flex items-center gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-800">
                  <Lock className="h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
                  <span>
                    Withdrawals are currently frozen on this account. Contact Crest Foam support.
                  </span>
                </div>
              )}

              {/* Account Balance Gradient Card */}
              <div className="rounded-3xl bg-gradient-to-br from-sky-500 via-sky-600 to-sky-700 p-6 text-white shadow-lg shadow-sky-900/15">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2 text-sm font-extrabold tracking-wider text-sky-100 uppercase">
                      <Wallet className="h-4 w-4" aria-hidden="true" />
                      Account Balance
                    </div>
                    <p className="mt-2 font-mono text-3xl font-extrabold tracking-tight tabular-nums sm:text-4xl">
                      {formatUGX(balance)}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={checkedInToday}
                    onClick={handleDailyCheckIn}
                    className={`inline-flex min-h-[46px] items-center gap-1.5 rounded-2xl px-4 text-sm font-extrabold transition-colors whitespace-nowrap shrink-0 ${
                      checkedInToday
                        ? 'bg-white/15 text-sky-100 cursor-not-allowed'
                        : 'bg-white text-sky-800 shadow-sm hover:bg-sky-50 cursor-pointer'
                    }`}
                  >
                    <CalendarCheck className="h-4 w-4" aria-hidden="true" />
                    {checkedInToday ? 'Checked In Today' : 'Check-in +300 UGX'}
                  </button>
                </div>
              </div>

              {/* 3 Quick Action Tiles: Deposit / Withdraw / Invest */}
              <div className="grid grid-cols-3 gap-3">
                <button
                  type="button"
                  onClick={() => setTxModal({ open: true, mode: 'deposit' })}
                  className="flex min-h-[108px] flex-col items-center justify-center rounded-2xl border border-sky-100 bg-white p-3 text-center shadow-xs transition-transform active:scale-[0.98] hover:border-sky-300 cursor-pointer"
                >
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-sky-50 text-sky-700">
                    <ArrowDownToLine className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span className="mt-2.5 text-base font-extrabold text-slate-900">Deposit</span>
                  <span className="mt-0.5 text-xs font-bold text-slate-600">Mobile Money</span>
                </button>

                <button
                  type="button"
                  onClick={() => setTxModal({ open: true, mode: 'withdraw' })}
                  className="flex min-h-[108px] flex-col items-center justify-center rounded-2xl border border-sky-100 bg-white p-3 text-center shadow-xs transition-transform active:scale-[0.98] hover:border-sky-300 cursor-pointer"
                >
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700">
                    <ArrowUpFromLine className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span className="mt-2.5 text-base font-extrabold text-slate-900">Withdraw</span>
                  <span className="mt-0.5 text-xs font-bold text-slate-600">Request payout</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('search')}
                  className="flex min-h-[108px] flex-col items-center justify-center rounded-2xl border border-sky-100 bg-white p-3 text-center shadow-xs transition-transform active:scale-[0.98] hover:border-sky-300 cursor-pointer"
                >
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
                    <TrendingUp className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span className="mt-2.5 text-base font-extrabold text-slate-900">Invest</span>
                  <span className="mt-0.5 text-xs font-bold text-slate-600">Explore VIP plans</span>
                </button>
              </div>

              {/* My Portfolio Expandable Row */}
              <div className="rounded-3xl border border-sky-100 bg-white shadow-xs">
                <button
                  type="button"
                  onClick={() => setPortfolioExpanded((prev) => !prev)}
                  className="flex min-h-[76px] w-full items-center justify-between gap-4 p-4 text-left cursor-pointer sm:p-5"
                >
                  <div className="flex items-center gap-3.5">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-700">
                      <Layers className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <div>
                      <p className="text-xs font-extrabold tracking-wider text-slate-600 uppercase">
                        My Portfolio
                      </p>
                      <p className="text-base font-extrabold text-slate-900">
                        My Active Mattress Plans
                      </p>
                      <p className="text-sm font-bold text-sky-700">
                        {activeInvestments.length} active
                        <span className="font-semibold text-slate-600">
                          {activeInvestments.length === 0
                            ? ' · No active plans yet'
                            : ' · Tap to collect daily yield'}
                        </span>
                      </p>
                    </div>
                  </div>
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-sky-100 bg-sky-50 text-sky-700">
                    <ChevronRight
                      className={`h-4 w-4 transition-transform ${
                        portfolioExpanded ? 'rotate-90' : ''
                      }`}
                      aria-hidden="true"
                    />
                  </span>
                </button>

                {portfolioExpanded && (
                  <div className="border-t border-slate-100 px-4 py-4 sm:px-5">
                    {activeInvestments.length === 0 ? (
                      <div className="flex flex-col items-center justify-between gap-3 rounded-2xl bg-slate-50 p-4 text-center sm:flex-row sm:text-left">
                        <p className="text-sm font-bold text-slate-700">
                          Start with Starter 10K (10,000 UGX) or VIP 1 (20,000 UGX) to earn daily income for 100 days.
                        </p>
                        <button
                          type="button"
                          onClick={() => setActiveTab('search')}
                          className="min-h-[44px] rounded-xl bg-sky-600 px-4 text-sm font-extrabold text-white hover:bg-sky-700 whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          Browse Plans
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {activeInvestments.map((inv) => {
                          const theme = getMattressTheme(inv.plan.id, inv.plan.tierNumber);
                          const classes = getMattressCardClasses(inv.plan.id, inv.plan.tierNumber);
                          return (
                            <div
                              key={inv.id}
                              className={`flex flex-col justify-between gap-3 rounded-2xl border bg-slate-50 p-4 sm:flex-row sm:items-center ${classes.cardBorder}`}
                            >
                              <div className="flex items-center gap-3">
                                <MattressTierIcon
                                  planId={inv.plan.id}
                                  tierNumber={inv.plan.tierNumber}
                                  size="sm"
                                />
                                <div>
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <p className="text-base font-extrabold text-slate-900">
                                      {inv.plan.level} · {inv.plan.mattressLine}
                                    </p>
                                    <span className={`rounded px-2 py-0.5 text-xs font-extrabold ${classes.badgeClasses}`}>
                                      {theme.colorName}
                                    </span>
                                  </div>
                                  <p className="mt-1 font-mono text-sm font-bold text-slate-700 tabular-nums">
                                    Day {inv.daysCompleted}/{inv.plan.cycleDays} · Daily{' '}
                                    {formatUGX(inv.plan.dailyIncome)} (Credits at Midnight)
                                  </p>
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => handleCollectDailyYield(inv.id)}
                                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 text-sm font-extrabold text-white hover:bg-emerald-700 whitespace-nowrap shrink-0 cursor-pointer"
                              >
                                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                                Collect Daily Income
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* 3 KPI Summary Cards */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="rounded-2xl border border-sky-100 bg-white p-4 shadow-xs">
                  <Layers className="h-5 w-5 text-sky-600" aria-hidden="true" />
                  <p className="mt-2 text-xs font-extrabold text-slate-600">Total Invested</p>
                  <p className="mt-1 font-mono text-lg font-extrabold text-slate-900 tabular-nums">
                    {formatUGX(totalInvested)}
                  </p>
                </div>

                <div className="rounded-2xl border border-sky-100 bg-white p-4 shadow-xs">
                  <TrendingUp className="h-5 w-5 text-sky-600" aria-hidden="true" />
                  <p className="mt-2 text-xs font-extrabold text-slate-600">Total Earnings</p>
                  <p className="mt-1 font-mono text-lg font-extrabold text-slate-900 tabular-nums">
                    {formatUGX(totalEarnings)}
                  </p>
                </div>

                <div className="rounded-2xl border border-sky-100 bg-white p-4 shadow-xs">
                  <Users className="h-5 w-5 text-sky-600" aria-hidden="true" />
                  <p className="mt-2 text-xs font-extrabold text-slate-600">Referral Earnings</p>
                  <p className="mt-1 font-mono text-lg font-extrabold text-slate-900 tabular-nums">
                    {formatUGX(referralEarnings)}
                  </p>
                </div>
              </div>

                {/* Official WhatsApp Group & Channel Card */}
                <div className="flex flex-col justify-between gap-4 rounded-3xl border border-emerald-200 bg-gradient-to-r from-emerald-50 via-white to-sky-50 p-5 shadow-xs sm:flex-row sm:items-center">
                  <div className="flex items-start gap-3.5 sm:items-center">
                    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-600 text-white shadow-sm">
                      <MessageCircle className="h-6 w-6" aria-hidden="true" />
                    </span>
                    <div>
                      <p className="text-xs font-extrabold tracking-wider text-emerald-800 uppercase">
                        Official Community
                      </p>
                      <h2 className="text-base font-extrabold text-slate-900">
                        Crest Foam WhatsApp &amp; Telegram Community
                      </h2>
                      <p className="mt-0.5 text-xs font-bold text-slate-600">
                        Join our official WhatsApp &amp; Telegram groups and follow our channel for updates, payout alerts &amp; support.
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <a
                      href={OFFICIAL_WHATSAPP_GROUP_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl bg-emerald-600 px-4 text-xs font-extrabold text-white shadow-sm transition-colors hover:bg-emerald-700 whitespace-nowrap"
                    >
                      WhatsApp Group
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                    <a
                      href={OFFICIAL_WHATSAPP_CHANNEL_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl border border-emerald-600 bg-white px-4 text-xs font-extrabold text-emerald-800 shadow-xs transition-colors hover:bg-emerald-50 whitespace-nowrap"
                    >
                      WhatsApp Channel
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                    <a
                      href={OFFICIAL_TELEGRAM_GROUP_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl bg-sky-600 px-4 text-xs font-extrabold text-white shadow-sm transition-colors hover:bg-sky-700 whitespace-nowrap"
                    >
                      <Send className="h-3.5 w-3.5" aria-hidden="true" />
                      Telegram
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  </div>
                </div>

              {/* Featured Crest Foam Mattress Promotional Banner (Mobile/Tablet & Below KPIs) */}
              <div className="overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-sky-950 to-sky-900 p-6 text-white shadow-lg lg:hidden">
                <p className="text-[11px] font-bold tracking-[0.14em] text-sky-300 uppercase">
                  Crest Foam Orthopedic Series
                </p>
                <h2 className="mt-1.5 font-display text-2xl font-bold italic">
                  Crafted for Deep Sleep & Daily Yield
                </h2>
                <p className="mt-2 text-xs leading-relaxed text-slate-300">
                  Starter 10K to VIP 10 tranches from 10,000 UGX · Midnight Daily Income · Auto
                  Withdraw 9AM–9PM · 25-2-1 Referrals.
                </p>
                <div className="mt-4 flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    onClick={() => setActiveTab('search')}
                    className="min-h-[42px] rounded-xl bg-sky-500 px-4 text-xs font-bold text-white hover:bg-sky-400 cursor-pointer"
                  >
                    Explore Mattress Plans
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsRateCardOpen(true)}
                    className="min-h-[42px] rounded-xl border border-white/25 bg-white/10 px-4 text-xs font-semibold text-white hover:bg-white/20 cursor-pointer"
                  >
                    Rate Sheet
                  </button>
                </div>
              </div>
            </div>

            {/* Right Desktop Column: Crest Foam Mattress Cross-Section & Core Funding Rules */}
            <div className="hidden space-y-5 lg:col-span-5 lg:block">
              <CrestFoamCrossSectionVisual />

              <div className="rounded-3xl border border-sky-100 bg-white p-6 shadow-xs">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <h2 className="text-lg font-extrabold text-slate-900">Core Funding Rules</h2>
                  <button
                    type="button"
                    onClick={() => setIsRateCardOpen(true)}
                    className="text-xs font-bold text-sky-700 hover:underline cursor-pointer"
                  >
                    Print Rate Sheet
                  </button>
                </div>
                <div className="mt-3 divide-y divide-slate-100">
                  {CORE_FUNDING_RULES.map((rule) => (
                    <div
                      key={rule.id}
                      className="flex items-center justify-between py-2.5 text-sm"
                    >
                      <span className="font-bold text-slate-700">{rule.label}</span>
                      <span className="font-mono font-extrabold text-sky-700 tabular-nums">
                        {rule.value}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="lg:col-span-12">
              <TransactionHistoryTable transactions={transactions} />
            </div>
          </div>
        )}

        {activeTab === 'search' && (
          <ExplorePlansTab
            balance={balance}
            onInvestPlan={handleInvestPlan}
            onOpenCalculator={(plan) => {
              setSelectedCalcPlan(plan);
              setActiveTab('calculator');
            }}
            onOpenRateSheet={() => setIsRateCardOpen(true)}
          />
        )}

        {activeTab === 'team' && (
          <TeamTab
            inviteCode={inviteCode}
            referrals={referrals}
            referralEarnings={referralEarnings}
            teamInvestmentTotal={teamInvestmentTotal}
            claimedMilestoneIds={claimedMilestoneIds}
            dailyL1Sprint={dailyL1Sprint}
            onSimulateReferral={handleSimulateReferral}
            onOpenRateSheet={() => setIsRateCardOpen(true)}
            onOpenCalculator={() => setActiveTab('calculator')}
          />
        )}

        {activeTab === 'calculator' && (
          <div className="overflow-hidden rounded-3xl border border-sky-100 bg-white shadow-xs">
            <YieldCalculatorSection
              selectedPlan={selectedCalcPlan}
              onSelectPlan={setSelectedCalcPlan}
              onInvestPlan={handleInvestPlan}
            />
          </div>
        )}
      </main>

      {/* Mobile Bottom Thumb Navigation Bar */}
      <nav
        aria-label="Mobile bottom navigation"
        className="fixed right-0 bottom-0 left-0 z-40 border-t border-sky-100 bg-white/95 px-4 py-1.5 backdrop-blur-md lg:hidden print:hidden"
      >
        <div className="mx-auto grid max-w-md grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('home')}
            className={`flex min-h-[50px] flex-col items-center justify-center rounded-2xl transition-colors cursor-pointer ${
              activeTab === 'home'
                ? 'bg-sky-700 text-white shadow-sm'
                : 'bg-sky-50 text-sky-900 hover:bg-sky-100'
            }`}
          >
            <Home className="h-4 w-4" aria-hidden="true" />
            <span className="mt-0.5 text-xs font-bold">Home</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('search')}
            className={`flex min-h-[50px] flex-col items-center justify-center rounded-2xl transition-colors cursor-pointer ${
              activeTab === 'search' || activeTab === 'calculator'
                ? 'bg-sky-700 text-white shadow-sm'
                : 'bg-sky-50 text-sky-900 hover:bg-sky-100'
            }`}
          >
            <Search className="h-4 w-4" aria-hidden="true" />
            <span className="mt-0.5 text-xs font-bold">Search</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('team')}
            className={`flex min-h-[50px] flex-col items-center justify-center rounded-2xl transition-colors cursor-pointer ${
              activeTab === 'team'
                ? 'bg-sky-700 text-white shadow-sm'
                : 'bg-sky-50 text-sky-900 hover:bg-sky-100'
            }`}
          >
            <Users className="h-4 w-4" aria-hidden="true" />
            <span className="mt-0.5 text-xs font-bold">My Team</span>
          </button>
        </div>
      </nav>

      {/* Modals & Drawers */}
      <ProfileDrawer
        isOpen={isProfileOpen}
        onClose={() => setIsProfileOpen(false)}
        investorName={investorName}
        investorPhone={investorPhone}
        balance={balance}
        boundWithdrawAccount={boundWithdrawAccount}
        transactions={transactions}
        onUpdateProfile={handleUpdateProfile}
        onBindWithdrawAccount={handleBindWithdrawAccount}
        onOpenWalletAction={(mode) => setTxModal({ open: true, mode })}
        onOpenRateSheet={() => setIsRateCardOpen(true)}
        onChangePassword={handleChangePassword}
        onLogout={handleLogout}
      />

      <TransactionModal
        isOpen={txModal.open}
        mode={txModal.mode}
        balance={balance}
        defaultName={investorName}
        defaultPhone={investorPhone}
        boundWithdrawAccount={boundWithdrawAccount}
        hasPurchasedPlan={activeInvestments.length > 0}
        withdrawFrozen={withdrawFrozen}
        dailyWithdrawalsUsed={dailyWithdrawalsUsed}
        dailyWithdrawalsLimit={dailyWithdrawalsLimit}
        gatewayConfigured={gatewayConfigured}
        onExplorePlans={() => {
          setTxModal((prev) => ({ ...prev, open: false }));
          setActiveTab('search');
        }}
        onOpenHostedPayment={(link) => {
          setTxModal((prev) => ({ ...prev, open: false }));
          setHostedPayment({
            txRef: link.txRef,
            amount: link.amount,
            provider: link.provider,
            status: 'pending',
            planLabel: 'Crest Foam Wallet Deposit',
          });
        }}
        onClose={() => setTxModal((prev) => ({ ...prev, open: false }))}
        onCreatePaymentLink={handleCreatePaymentLink}
        onConfirmDepositPin={handleConfirmDepositPin}
        onVerifyPayment={handleVerifyPayment}
        onBindWithdrawAccount={handleBindWithdrawAccount}
        onWithdraw={handleWithdraw}
      />

      <OfficialRateCardModal
        isOpen={isRateCardOpen}
        onClose={() => setIsRateCardOpen(false)}
      />
    </div>
  );
}
