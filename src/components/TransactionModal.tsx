import React, { useEffect, useState } from 'react';
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  CheckCircle2,
  Clock,
  ExternalLink,
  Link2,
  Lock,
  ShieldCheck,
  Smartphone,
  UserRound,
  X,
} from 'lucide-react';
import { FUNDING_CONSTANTS, formatUGX } from '../data/crestPlans';
import { BoundWithdrawAccount } from './InvestorAccountModal';

export type PaymentChannel = 'MTN MoMo' | 'Airtel Money' | 'Card / Bank';

export interface GeneratedPaymentLink {
  txRef: string;
  amount: number;
  provider: PaymentChannel;
  mode: 'live' | 'crest_pay';
  promptSent?: boolean;
  message?: string;
  checkoutUrl: string;
}

interface TransactionModalProps {
  isOpen: boolean;
  mode: 'deposit' | 'withdraw';
  balance: number;
  defaultName: string;
  defaultPhone: string;
  boundWithdrawAccount: BoundWithdrawAccount | null;
  hasPurchasedPlan: boolean;
  withdrawFrozen?: boolean;
  gatewayConfigured: boolean;
  onExplorePlans: () => void;
  onOpenHostedPayment: (link: GeneratedPaymentLink) => void;
  onClose: () => void;
  onCreatePaymentLink: (
    amount: number,
    provider: PaymentChannel,
    phone?: string,
    transactionId?: string
  ) => Promise<{ ok: boolean; data?: GeneratedPaymentLink; error?: string }>;
  onVerifyPayment: (
    txRef: string,
    transactionId?: string,
    payerPhone?: string
  ) => Promise<{ ok: boolean; message: string }>;
  onBindWithdrawAccount: (payload: {
    provider: 'MTN MoMo' | 'Airtel Money';
    accountName: string;
    phone: string;
  }) => Promise<{ ok: boolean; message: string }>;
  onWithdraw: (amount: number) => Promise<{ ok: boolean; message: string }>;
}

export function TransactionModal({
  isOpen,
  mode,
  balance,
  defaultName,
  defaultPhone,
  boundWithdrawAccount,
  hasPurchasedPlan,
  withdrawFrozen = false,
  gatewayConfigured,
  onExplorePlans,
  onClose,
  onCreatePaymentLink,
  onVerifyPayment,
  onBindWithdrawAccount,
  onWithdraw,
}: TransactionModalProps) {
  const [activeMode, setActiveMode] = useState<'deposit' | 'withdraw'>(mode);
  const [provider, setProvider] = useState<PaymentChannel>('MTN MoMo');
  const [amountInput, setAmountInput] = useState(mode === 'deposit' ? '20000' : '5000');
  const [payerPhone, setPayerPhone] = useState(defaultPhone);

  // Inline Bind Withdraw Account state (when investor has not bound yet)
  const [bindProvider, setBindProvider] = useState<'MTN MoMo' | 'Airtel Money'>('MTN MoMo');
  const [bindAccountName, setBindAccountName] = useState(defaultName);
  const [bindPhone, setBindPhone] = useState(defaultPhone);
  const [isBinding, setIsBinding] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [liveGatewaySession, setLiveGatewaySession] = useState<{
    txRef: string;
    amount: number;
    provider: PaymentChannel;
    phone: string;
    checkoutUrl: string;
    promptSent?: boolean;
    message?: string;
  } | null>(null);
  const [submittedRequest, setSubmittedRequest] = useState<{
    kind: 'deposit' | 'withdraw';
    amount: number;
    channel: string;
    accountName?: string;
    phone: string;
    txRef?: string;
    checkoutUrl?: string;
    mode?: 'live' | 'crest_pay';
  } | null>(null);
  const [status, setStatus] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    if (isOpen) {
      setActiveMode(mode);
      setAmountInput(mode === 'deposit' ? '20000' : '5000');
      setPayerPhone(defaultPhone);
      setBindProvider(boundWithdrawAccount?.provider ?? 'MTN MoMo');
      setBindAccountName(boundWithdrawAccount?.accountName ?? defaultName);
      setBindPhone(boundWithdrawAccount?.phone ?? defaultPhone);
      setLiveGatewaySession(null);
      setSubmittedRequest(null);
      setStatus(null);
    }
  }, [isOpen, mode, defaultName, defaultPhone, boundWithdrawAccount]);

  if (!isOpen) return null;

  const parsedAmount = Number(amountInput.replace(/[^0-9]/g, '')) || 0;
  const withdrawFee = parsedAmount * FUNDING_CONSTANTS.withdrawalFeeRate;
  const netWithdraw = Math.max(0, parsedAmount - withdrawFee);

  const handleBindAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus(null);
    const cleanedPhone = bindPhone.replace(/[\s()-]+/g, '');
    const cleanedName = bindAccountName.trim();

    if (cleanedName.length < 2) {
      setStatus({
        kind: 'error',
        text: 'Enter the registered Mobile Money account name (at least 2 characters).',
      });
      return;
    }
    if (!/^(\+?256|0)?7\d{8}$|^\+?\d{10,13}$/.test(cleanedPhone)) {
      setStatus({
        kind: 'error',
        text: `Enter a valid ${bindProvider} phone number to bind (e.g., 0772000111).`,
      });
      return;
    }

    setIsBinding(true);
    const res = await onBindWithdrawAccount({
      provider: bindProvider,
      accountName: cleanedName,
      phone: cleanedPhone,
    });
    setIsBinding(false);

    setStatus({
      kind: res.ok ? 'success' : 'error',
      text: res.message,
    });
  };

  const handleConfirmLiveGateway = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!liveGatewaySession) return;
    setStatus(null);

    setIsSubmitting(true);
    const res = await onVerifyPayment(
      liveGatewaySession.txRef,
      undefined,
      liveGatewaySession.phone
    );
    setIsSubmitting(false);

    if (!res.ok) {
      setStatus({ kind: 'error', text: res.message });
      return;
    }

    setSubmittedRequest({
      kind: 'deposit',
      amount: liveGatewaySession.amount,
      channel: liveGatewaySession.provider,
      phone: liveGatewaySession.phone,
      txRef: liveGatewaySession.txRef,
      checkoutUrl: liveGatewaySession.checkoutUrl,
      mode: 'live',
    });
    setLiveGatewaySession(null);
    setStatus({ kind: 'success', text: res.message });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus(null);

    if (activeMode === 'deposit') {
      const cleanedPhone = payerPhone.replace(/[\s()-]+/g, '');

      if (parsedAmount < FUNDING_CONSTANTS.minDeposit || parsedAmount > 100_000_000) {
        setStatus({
          kind: 'error',
          text: `Deposit amount must be between ${formatUGX(FUNDING_CONSTANTS.minDeposit)} and ${formatUGX(100_000_000)}.`,
        });
        return;
      }
      if (
        provider !== 'Card / Bank' &&
        !/^(\+?256|0)?7\d{8}$|^\+?\d{10,13}$/.test(cleanedPhone)
      ) {
        setStatus({
          kind: 'error',
          text: `Enter a valid ${provider} phone number (e.g., 0772000111 or +256772000111).`,
        });
        return;
      }

      setIsSubmitting(true);
      const res = await onCreatePaymentLink(parsedAmount, provider, cleanedPhone);
      setIsSubmitting(false);

      if (!res.ok || !res.data) {
        setStatus({
          kind: 'error',
          text: res.error || 'Could not initiate deposit payment.',
        });
        return;
      }

      if (res.data.mode === 'live') {
        setLiveGatewaySession({
          txRef: res.data.txRef,
          amount: res.data.amount,
          provider: res.data.provider,
          phone: cleanedPhone,
          checkoutUrl: res.data.checkoutUrl,
          promptSent: res.data.promptSent,
          message: res.data.message,
        });
        setStatus({
          kind: 'success',
          text:
            res.data.message ||
            `OBPay request created (${res.data.txRef}). Approve the prompt on your phone, then confirm below.`,
        });
        return;
      }

      setSubmittedRequest({
        kind: 'deposit',
        amount: parsedAmount,
        channel: provider,
        phone: cleanedPhone,
        txRef: res.data.txRef,
        checkoutUrl: res.data.checkoutUrl,
        mode: res.data.mode,
      });
      setStatus({
        kind: 'success',
        text:
          res.data.message ||
          `Deposit submitted with number ${cleanedPhone}. Waiting for Admin verification.`,
      });
    } else {
      if (!boundWithdrawAccount) {
        setStatus({
          kind: 'error',
          text: 'Bind your Mobile Money withdrawal account before requesting a withdrawal.',
        });
        return;
      }
      if (withdrawFrozen) {
        setStatus({
          kind: 'error',
          text: 'Withdrawals are currently frozen on this account. Contact Crest Foam support.',
        });
        return;
      }
      if (!hasPurchasedPlan) {
        setStatus({
          kind: 'error',
          text: 'Activate at least one mattress plan to unlock withdrawals.',
        });
        return;
      }

      setIsSubmitting(true);
      const res = await onWithdraw(parsedAmount);
      setIsSubmitting(false);
      if (res.ok) {
        setSubmittedRequest({
          kind: 'withdraw',
          amount: parsedAmount,
          channel: boundWithdrawAccount.provider,
          accountName: boundWithdrawAccount.accountName,
          phone: boundWithdrawAccount.phone,
        });
      }
      setStatus({
        kind: res.ok ? 'success' : 'error',
        text: res.message,
      });
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Deposit or Withdraw UGX"
    >
      <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-t-3xl border border-slate-200 bg-white p-6 shadow-2xl sm:rounded-3xl">
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-slate-200 sm:hidden" />

        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-xl font-extrabold text-slate-900">
              {activeMode === 'deposit' ? 'Submit Deposit for Verification' : 'Request Withdrawal'}
            </h2>
            <p className="font-mono text-sm font-bold text-slate-600 tabular-nums">
              Available Balance: {formatUGX(balance)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close transaction sheet"
            className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Mode Switch */}
        <div className="mt-4 grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => {
              setActiveMode('deposit');
              setAmountInput('20000');
              setLiveGatewaySession(null);
              setSubmittedRequest(null);
              setStatus(null);
            }}
            className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg text-sm font-extrabold transition-colors cursor-pointer ${
              activeMode === 'deposit'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <ArrowDownToLine className="h-4 w-4" aria-hidden="true" />
            Deposit
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveMode('withdraw');
              setAmountInput('5000');
              setLiveGatewaySession(null);
              setSubmittedRequest(null);
              setStatus(null);
            }}
            className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg text-sm font-extrabold transition-colors cursor-pointer ${
              activeMode === 'withdraw'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <ArrowUpFromLine className="h-4 w-4" aria-hidden="true" />
            Withdraw
          </button>
        </div>

        {/* Admin Verification Notice */}
        <div className="mt-4 flex items-center justify-between gap-2 rounded-xl border border-sky-100 bg-sky-50 px-3.5 py-2.5 text-xs">
          <span className="inline-flex items-center gap-1.5 font-extrabold text-sky-900">
            <ShieldCheck className="h-4 w-4 shrink-0 text-sky-600" aria-hidden="true" />
            {gatewayConfigured
              ? 'OBPay Uganda · Deposits & Withdrawals Verified by Admin'
              : 'Deposits & Withdrawals Verified by Admin'}
          </span>
          <span className="font-mono text-xs font-extrabold text-sky-700">UGX</span>
        </div>

        {liveGatewaySession ? (
          <form onSubmit={handleConfirmLiveGateway} className="mt-4 space-y-4">
            <div className="space-y-2 rounded-2xl border border-sky-200 bg-sky-50/80 p-4">
              <div className="flex items-center justify-between gap-2 text-sm">
                <span className="inline-flex items-center gap-1.5 font-extrabold text-sky-950">
                  <Smartphone className="h-4 w-4 text-sky-700" aria-hidden="true" />
                  {liveGatewaySession.promptSent
                    ? 'MoMo PIN Prompt Sent'
                    : 'OBPay Payment Initiated'}
                </span>
                <span className="font-mono text-base font-extrabold text-slate-900 tabular-nums">
                  {formatUGX(liveGatewaySession.amount)}
                </span>
              </div>
              <p className="font-mono text-xs font-bold text-slate-700">
                Ref: {liveGatewaySession.txRef} · {liveGatewaySession.provider} ({liveGatewaySession.phone})
              </p>
              <p className="text-xs font-bold text-slate-600">
                Approve the payment on your phone or OBPay checkout, then confirm below to route your deposit to Admin for final verification.
              </p>
            </div>

            {liveGatewaySession.checkoutUrl.startsWith('https://') &&
              !liveGatewaySession.checkoutUrl.startsWith(window.location.origin) && (
                <a
                  href={liveGatewaySession.checkoutUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[46px] w-full items-center justify-center gap-1.5 rounded-xl border border-sky-200 bg-white px-4 text-sm font-extrabold text-sky-700 hover:bg-sky-50"
                >
                  Open OBPay Checkout
                  <ExternalLink className="h-4 w-4" aria-hidden="true" />
                </a>
              )}

            {status && (
              <p
                className={`rounded-xl px-3.5 py-2.5 text-xs font-bold ${
                  status.kind === 'success'
                    ? 'bg-emerald-50 text-emerald-800'
                    : 'bg-rose-50 text-rose-700'
                }`}
              >
                {status.text}
              </p>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl bg-sky-600 text-base font-extrabold text-white shadow-sm hover:bg-sky-700 disabled:opacity-60 cursor-pointer"
            >
              {isSubmitting ? 'Checking OBPay...' : 'Verify Payment & Submit to Admin'}
            </button>
          </form>
        ) : submittedRequest ? (
          <div className="mt-4 space-y-3.5 rounded-2xl border border-amber-300 bg-amber-50/80 p-4">
            <div className="flex items-center justify-between gap-2 text-sm">
              <span className="inline-flex items-center gap-1.5 font-extrabold text-amber-950">
                <Clock className="h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
                Pending Admin Verification
              </span>
              <span className="font-mono text-base font-extrabold text-slate-900 tabular-nums">
                {formatUGX(submittedRequest.amount)}
              </span>
            </div>

            <div className="space-y-1.5 rounded-xl border border-amber-200 bg-white p-3.5 text-sm">
              <p className="font-extrabold text-slate-900">
                {submittedRequest.kind === 'deposit' ? 'Deposit Submitted' : 'Withdrawal Submitted'} ·{' '}
                {submittedRequest.channel}
              </p>
              {submittedRequest.accountName && (
                <p className="text-xs font-extrabold text-slate-800">
                  Bound Account Name: {submittedRequest.accountName}
                </p>
              )}
              <p className="font-mono text-xs font-bold text-slate-700">
                {submittedRequest.kind === 'deposit'
                  ? `Phone Number: ${submittedRequest.phone}`
                  : `Bound Payout Number: ${submittedRequest.phone}`}
              </p>
              {submittedRequest.kind === 'deposit' && submittedRequest.txRef && (
                <p className="font-mono text-xs font-bold text-slate-700">
                  Reference: {submittedRequest.txRef}
                </p>
              )}
              <p className="pt-1 text-xs font-bold text-slate-600">
                {submittedRequest.kind === 'deposit'
                  ? 'Admin is reviewing your deposit number and amount. Your wallet balance will update once verified.'
                  : 'Admin is verifying your bound Mobile Money payout. Withdrawals take 5 mins – 2 hrs and turn green (Successful Withdraw) once approved.'}
              </p>
            </div>

            {submittedRequest.mode === 'live' &&
              submittedRequest.checkoutUrl &&
              submittedRequest.checkoutUrl.startsWith('https://') &&
              !submittedRequest.checkoutUrl.startsWith(window.location.origin) && (
                <a
                  href={submittedRequest.checkoutUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl bg-sky-600 px-4 text-sm font-extrabold text-white hover:bg-sky-700"
                >
                  Open OBPay Checkout
                  <ExternalLink className="h-4 w-4" aria-hidden="true" />
                </a>
              )}

            <button
              type="button"
              onClick={onClose}
              className="inline-flex min-h-[46px] w-full items-center justify-center rounded-xl bg-slate-900 px-4 text-sm font-extrabold text-white hover:bg-slate-800 cursor-pointer"
            >
              Done
            </button>
          </div>
        ) : activeMode === 'withdraw' && !boundWithdrawAccount ? (
          <form onSubmit={handleBindAccount} className="mt-4 space-y-4">
            <div className="rounded-2xl border border-amber-200 bg-amber-50/80 p-3.5">
              <p className="inline-flex items-center gap-1.5 text-sm font-extrabold text-amber-950">
                <Link2 className="h-4 w-4 text-amber-700" aria-hidden="true" />
                Bind Your Withdraw Account Required
              </p>
              <p className="mt-1 text-xs font-bold text-amber-900">
                Link your Mobile Money account once before withdrawing. All payouts are sent strictly to your bound account.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              {(['MTN MoMo', 'Airtel Money'] as const).map((net) => (
                <button
                  key={net}
                  type="button"
                  onClick={() => setBindProvider(net)}
                  className={`min-h-[44px] rounded-xl border text-xs font-extrabold transition-colors cursor-pointer ${
                    bindProvider === net
                      ? 'border-sky-600 bg-sky-50 text-sky-900'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                  }`}
                >
                  {net}
                </button>
              ))}
            </div>

            <div>
              <label htmlFor="bind-account-name" className="block text-sm font-extrabold text-slate-800">
                Registered MoMo Account Name
              </label>
              <div className="relative mt-1.5">
                <UserRound
                  className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-sky-600"
                  aria-hidden="true"
                />
                <input
                  id="bind-account-name"
                  type="text"
                  value={bindAccountName}
                  onChange={(e) => setBindAccountName(e.target.value)}
                  required
                  placeholder="Full name on Mobile Money"
                  className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white pr-3.5 pl-10 text-sm font-bold text-slate-900 focus:border-sky-600 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label htmlFor="bind-momo-phone" className="block text-sm font-extrabold text-slate-800">
                {bindProvider} Withdrawal Number
              </label>
              <div className="relative mt-1.5">
                <Smartphone
                  className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-sky-600"
                  aria-hidden="true"
                />
                <input
                  id="bind-momo-phone"
                  type="tel"
                  value={bindPhone}
                  onChange={(e) => setBindPhone(e.target.value)}
                  required
                  placeholder="07XXXXXXXX or +2567XXXXXXXX"
                  className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white pr-3.5 pl-10 font-mono text-sm font-bold text-slate-900 focus:border-sky-600 focus:outline-none"
                />
              </div>
            </div>

            {status && (
              <p
                className={`rounded-xl px-3.5 py-2.5 text-xs font-bold ${
                  status.kind === 'success'
                    ? 'bg-emerald-50 text-emerald-800'
                    : 'bg-rose-50 text-rose-700'
                }`}
              >
                {status.text}
              </p>
            )}

            <button
              type="submit"
              disabled={isBinding}
              className="inline-flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl bg-sky-600 text-base font-extrabold text-white shadow-sm hover:bg-sky-700 disabled:opacity-60 cursor-pointer"
            >
              <Lock className="h-4 w-4" aria-hidden="true" />
              {isBinding ? 'Binding Account...' : 'Bind Withdraw Account'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            {activeMode === 'deposit' ? (
              <div className="grid grid-cols-3 gap-2">
                {(['MTN MoMo', 'Airtel Money', 'Card / Bank'] as const).map((net) => (
                  <button
                    key={net}
                    type="button"
                    onClick={() => setProvider(net)}
                    className={`min-h-[44px] rounded-xl border px-2 text-xs font-extrabold transition-colors cursor-pointer ${
                      provider === net
                        ? 'border-sky-600 bg-sky-50 text-sky-900'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                    }`}
                  >
                    {net}
                  </button>
                ))}
              </div>
            ) : (
              boundWithdrawAccount && (
                <div className="rounded-2xl border border-emerald-200 bg-emerald-50/80 p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-emerald-950">
                      <CheckCircle2 className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                      Bound Withdraw Account
                    </span>
                    <span className="rounded-md bg-emerald-600 px-2 py-0.5 text-[11px] font-extrabold text-white">
                      {boundWithdrawAccount.provider}
                    </span>
                  </div>
                  <p className="mt-1.5 text-sm font-extrabold text-slate-900">
                    {boundWithdrawAccount.accountName}
                  </p>
                  <p className="mt-0.5 font-mono text-xs font-bold text-slate-700">
                    Payout Number: {boundWithdrawAccount.phone}
                  </p>
                </div>
              )
            )}

            <div>
              <label htmlFor="tx-amount" className="block text-sm font-extrabold text-slate-800">
                {activeMode === 'deposit'
                  ? 'Amount (Minimum 10,000 UGX)'
                  : 'Amount (Min 5,000 UGX · 16% Fee · 5 mins – 2 hrs)'}
              </label>
              <input
                id="tx-amount"
                type="text"
                inputMode="numeric"
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
                className="mt-1.5 min-h-[50px] w-full rounded-xl border border-slate-300 px-3.5 font-mono text-lg font-extrabold text-slate-900 tabular-nums focus:border-sky-600 focus:outline-none"
              />
              <div className="mt-2.5 flex flex-wrap gap-2">
                {(activeMode === 'deposit'
                  ? [10000, 20000, 40000, 100000, 150000, 200000, 500000]
                  : [5000, 20000, 50000, 100000]
                ).map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setAmountInput(String(preset))}
                    className="min-h-[38px] rounded-lg border border-slate-200 bg-slate-50 px-3 font-mono text-sm font-extrabold text-slate-800 hover:border-sky-600 hover:text-sky-700 tabular-nums cursor-pointer"
                  >
                    {preset.toLocaleString('en-US')}
                  </button>
                ))}
              </div>
            </div>

            {activeMode === 'deposit' && (
              <div>
                <label
                  htmlFor="deposit-momo-phone"
                  className="block text-sm font-extrabold text-slate-800"
                >
                  {provider} Phone / Account Number
                </label>
                <div className="relative mt-1.5">
                  <Smartphone
                    className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-sky-600"
                    aria-hidden="true"
                  />
                  <input
                    id="deposit-momo-phone"
                    type="tel"
                    value={payerPhone}
                    onChange={(e) => setPayerPhone(e.target.value)}
                    placeholder="07XXXXXXXX or +2567XXXXXXXX"
                    className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white pr-3.5 pl-10 font-mono text-sm font-bold text-slate-900 focus:border-sky-600 focus:outline-none"
                  />
                </div>
                <p className="mt-1 text-xs font-bold text-slate-600">
                  {gatewayConfigured
                    ? 'Enter your Mobile Money number to receive the OBPay prompt and route your deposit to Admin.'
                    : 'Enter your Mobile Money number to submit this deposit for Admin verification.'}
                </p>
              </div>
            )}

            {activeMode === 'withdraw' && (
              <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs">
                <div className="flex items-center justify-between text-slate-700">
                  <span className="font-bold">Account Withdraw Status</span>
                  <span
                    className={`font-extrabold ${
                      withdrawFrozen ? 'text-rose-700' : 'text-emerald-700'
                    }`}
                  >
                    {withdrawFrozen ? 'Frozen by Admin' : 'Active'}
                  </span>
                </div>
                <div className="flex items-center justify-between text-slate-700">
                  <span className="font-bold">Mattress Plan Eligibility</span>
                  <span
                    className={`font-extrabold ${
                      hasPurchasedPlan ? 'text-emerald-700' : 'text-rose-700'
                    }`}
                  >
                    {hasPurchasedPlan ? 'Active Mattress Verified' : 'Mattress Plan Required'}
                  </span>
                </div>
                <div className="flex justify-between text-slate-700">
                  <span className="font-bold">Processing Time</span>
                  <span className="font-extrabold text-sky-800">5 mins – 2 hrs</span>
                </div>
                <div className="flex justify-between text-slate-700">
                  <span className="font-bold">Withdrawal Fee (16%)</span>
                  <span className="font-mono font-bold tabular-nums">− {formatUGX(withdrawFee)}</span>
                </div>
                <div className="flex justify-between border-t border-slate-200 pt-1.5 font-extrabold text-slate-900">
                  <span>Net Payout</span>
                  <span className="font-mono text-emerald-700 tabular-nums">
                    {formatUGX(netWithdraw)}
                  </span>
                </div>
                {withdrawFrozen && (
                  <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-800">
                    Withdrawals are frozen on this account. Contact Crest Foam administration.
                  </p>
                )}
                {!hasPurchasedPlan && (
                  <div className="flex items-center justify-between gap-3 border-t border-slate-200 pt-2.5 text-rose-800">
                    <span className="font-bold">
                      Purchase at least one mattress plan to unlock withdrawals.
                    </span>
                    <button
                      type="button"
                      onClick={onExplorePlans}
                      className="rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-extrabold text-white hover:bg-sky-700 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Buy Plan
                    </button>
                  </div>
                )}
              </div>
            )}

            {status && (
              <p
                className={`rounded-xl px-3.5 py-2.5 text-xs font-bold ${
                  status.kind === 'success'
                    ? 'bg-emerald-50 text-emerald-800'
                    : 'bg-rose-50 text-rose-700'
                }`}
              >
                {status.text}
              </p>
            )}

            <button
              type="submit"
              disabled={
                isSubmitting || (activeMode === 'withdraw' && (withdrawFrozen || !hasPurchasedPlan))
              }
              className="inline-flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl bg-sky-600 text-base font-extrabold text-white shadow-sm hover:bg-sky-700 disabled:opacity-60 cursor-pointer"
            >
              {isSubmitting
                ? 'Submitting...'
                : activeMode === 'deposit'
                ? gatewayConfigured
                  ? `Pay via OBPay (${provider})`
                  : 'Submit Deposit for Verification'
                : withdrawFrozen
                ? 'Withdrawals Frozen'
                : !hasPurchasedPlan
                ? 'Buy a Mattress Plan to Withdraw'
                : `Submit ${boundWithdrawAccount?.provider ?? 'Withdraw'} for Verification`}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
