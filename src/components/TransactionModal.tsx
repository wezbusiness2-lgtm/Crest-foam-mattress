import React, { useEffect, useState } from 'react';
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  ExternalLink,
  ShieldCheck,
  Smartphone,
  X,
} from 'lucide-react';
import {
  FUNDING_CONSTANTS,
  formatUGX,
} from '../data/crestPlans';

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
  defaultPhone: string;
  hasPurchasedPlan: boolean;
  withdrawFrozen?: boolean;
  gatewayConfigured: boolean;
  onExplorePlans: () => void;
  onOpenHostedPayment: (link: GeneratedPaymentLink) => void;
  onClose: () => void;
  onCreatePaymentLink: (
    amount: number,
    provider: PaymentChannel,
    phone?: string
  ) => Promise<{ ok: boolean; data?: GeneratedPaymentLink; error?: string }>;
  onVerifyPayment: (
    txRef: string,
    transactionId?: string,
    payerPhone?: string
  ) => Promise<{ ok: boolean; message: string }>;
  onWithdraw: (
    amount: number,
    provider: 'MTN MoMo' | 'Airtel Money',
    phone?: string
  ) => Promise<{ ok: boolean; message: string }>;
}

export function TransactionModal({
  isOpen,
  mode,
  balance,
  defaultPhone,
  hasPurchasedPlan,
  withdrawFrozen = false,
  gatewayConfigured,
  onExplorePlans,
  onOpenHostedPayment,
  onClose,
  onCreatePaymentLink,
  onVerifyPayment,
  onWithdraw,
}: TransactionModalProps) {
  const [activeMode, setActiveMode] = useState<'deposit' | 'withdraw'>(mode);
  const [provider, setProvider] = useState<PaymentChannel>('MTN MoMo');
  const [withdrawProvider, setWithdrawProvider] = useState<'MTN MoMo' | 'Airtel Money'>('MTN MoMo');
  const [amountInput, setAmountInput] = useState(mode === 'deposit' ? '20000' : '5000');
  const [payerPhone, setPayerPhone] = useState(defaultPhone);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [paymentLink, setPaymentLink] = useState<GeneratedPaymentLink | null>(null);
  const [isAutoChecking, setIsAutoChecking] = useState(false);
  const [status, setStatus] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    if (isOpen) {
      setActiveMode(mode);
      setAmountInput(mode === 'deposit' ? '20000' : '5000');
      setPayerPhone(defaultPhone);
      setPaymentLink(null);
      setIsAutoChecking(false);
      setStatus(null);
    }
  }, [isOpen, mode, defaultPhone]);

  // Automatically poll live OBPay deposits so approved Mobile Money prompts reflect immediately
  useEffect(() => {
    if (!isOpen || activeMode !== 'deposit' || !paymentLink || paymentLink.mode !== 'live') {
      return;
    }

    let cancelled = false;
    let attempts = 0;
    const maxAttempts = 30;
    setIsAutoChecking(true);

    const intervalId = window.setInterval(async () => {
      if (cancelled) return;
      attempts += 1;
      const res = await onVerifyPayment(
        paymentLink.txRef,
        undefined,
        payerPhone.trim()
      );
      if (cancelled) return;

      if (res.ok) {
        window.clearInterval(intervalId);
        setIsAutoChecking(false);
        setPaymentLink(null);
        setStatus({
          kind: 'success',
          text: `${formatUGX(paymentLink.amount)} credited to your investor account!`,
        });
      } else if (attempts >= maxAttempts) {
        window.clearInterval(intervalId);
        setIsAutoChecking(false);
      }
    }, 4000);

    return () => {
      cancelled = true;
      setIsAutoChecking(false);
      window.clearInterval(intervalId);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, activeMode, paymentLink?.txRef]);

  if (!isOpen) return null;

  const parsedAmount = Number(amountInput.replace(/[^0-9]/g, '')) || 0;
  const withdrawFee = parsedAmount * FUNDING_CONSTANTS.withdrawalFeeRate;
  const netWithdraw = Math.max(0, parsedAmount - withdrawFee);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus(null);

    if (activeMode === 'deposit') {
      if (parsedAmount < FUNDING_CONSTANTS.minDeposit) {
        setStatus({
          kind: 'error',
          text: `Minimum deposit is ${formatUGX(FUNDING_CONSTANTS.minDeposit)}.`,
        });
        return;
      }
      const cleanedPhone = payerPhone.replace(/[\s()-]+/g, '');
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
          text: res.error || 'Could not initiate OBPay deposit.',
        });
        return;
      }
      setPaymentLink(res.data);
      setStatus({
        kind: 'success',
        text:
          res.data.message ||
          (res.data.mode === 'live'
            ? `Deposit request sent to ${cleanedPhone || provider}. Approve the Mobile Money PIN prompt on your phone, then confirm below.`
            : `Deposit request ready for ${cleanedPhone || provider}. Tap Confirm & Credit below to complete.`),
      });
    } else {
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
          text: 'Activate at least one mattress plan to unlock automatic 24/7 withdrawals.',
        });
        return;
      }
      const cleanedPhone = payerPhone.replace(/[\s()-]+/g, '');
      if (!/^(\+?256|0)?7\d{8}$|^\+?\d{10,13}$/.test(cleanedPhone)) {
        setStatus({
          kind: 'error',
          text: `Enter a valid ${withdrawProvider} phone number (e.g., 0772000111 or +256772000111).`,
        });
        return;
      }
      setIsSubmitting(true);
      const res = await onWithdraw(parsedAmount, withdrawProvider, cleanedPhone);
      setIsSubmitting(false);
      setStatus({
        kind: res.ok ? 'success' : 'error',
        text: res.message,
      });
    }
  };

  const handleVerifyClick = async () => {
    if (!paymentLink) return;
    setIsSubmitting(true);
    const res = await onVerifyPayment(
      paymentLink.txRef,
      undefined,
      payerPhone.trim()
    );
    setIsSubmitting(false);
    setStatus({
      kind: res.ok ? 'success' : 'error',
      text: res.message,
    });
    if (res.ok) {
      setPaymentLink(null);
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
              {activeMode === 'deposit' ? 'Instant Deposit' : 'Withdraw Funds'}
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
              setPaymentLink(null);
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
              setPaymentLink(null);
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

        {/* Active Gateway Banner */}
        {activeMode === 'deposit' && (
          <div className="mt-4 flex items-center justify-between gap-2 rounded-xl border border-sky-100 bg-sky-50 px-3.5 py-2.5 text-sm">
            <span className="inline-flex items-center gap-1.5 font-extrabold text-sky-900">
              <ShieldCheck className="h-4 w-4 text-sky-600" aria-hidden="true" />
              {gatewayConfigured ? 'OBPay Uganda Live (UGX)' : 'OBPay Uganda (UGX)'}
            </span>
            <span className="font-mono text-xs font-extrabold text-sky-700">
              MTN · Airtel · Card
            </span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {activeMode === 'deposit' ? (
            <div className="grid grid-cols-3 gap-2">
              {(['MTN MoMo', 'Airtel Money', 'Card / Bank'] as const).map((net) => (
                <button
                  key={net}
                  type="button"
                  onClick={() => setProvider(net)}
                  className={`min-h-[44px] rounded-xl border px-2 text-xs font-semibold transition-colors cursor-pointer ${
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
            <div className="grid grid-cols-2 gap-3">
              {(['MTN MoMo', 'Airtel Money'] as const).map((net) => (
                <button
                  key={net}
                  type="button"
                  onClick={() => setWithdrawProvider(net)}
                  className={`min-h-[44px] rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                    withdrawProvider === net
                      ? 'border-sky-600 bg-sky-50 text-sky-900'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                  }`}
                >
                  {net}
                </button>
              ))}
            </div>
          )}

          <div>
            <label htmlFor="tx-amount" className="block text-sm font-extrabold text-slate-800">
              {activeMode === 'deposit'
                ? 'Amount (Minimum 10,000 UGX)'
                : 'Amount (Minimum 5,000 UGX · 16% Fee · 24hr Automatic)'}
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

          {(activeMode === 'withdraw' || provider !== 'Card / Bank') && (
            <div>
              <label
                htmlFor="deposit-momo-phone"
                className="block text-xs font-medium text-slate-700"
              >
                {activeMode === 'deposit'
                  ? `${provider} Phone Number`
                  : `${withdrawProvider} Automatic Payout Number`}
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
                  disabled={activeMode === 'deposit' && Boolean(paymentLink)}
                  placeholder="07XXXXXXXX or +2567XXXXXXXX"
                  className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white pr-3.5 pl-10 font-mono text-sm font-semibold text-slate-900 focus:border-sky-600 focus:outline-none disabled:bg-slate-50 disabled:text-slate-500"
                />
              </div>
            </div>
          )}

          {activeMode === 'withdraw' && (
            <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs">
              <div className="flex items-center justify-between text-slate-600">
                <span>Account Withdraw Status</span>
                <span
                  className={`font-semibold ${
                    withdrawFrozen ? 'text-rose-700' : 'text-emerald-700'
                  }`}
                >
                  {withdrawFrozen ? 'Frozen by Admin' : 'Active'}
                </span>
              </div>
              <div className="flex items-center justify-between text-slate-600">
                <span>Mattress Plan Eligibility</span>
                <span
                  className={`font-semibold ${
                    hasPurchasedPlan ? 'text-emerald-700' : 'text-rose-700'
                  }`}
                >
                  {hasPurchasedPlan ? 'Active Mattress Verified' : 'Mattress Plan Required'}
                </span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Withdrawal Schedule</span>
                <span className="font-semibold text-emerald-700">
                  24 Hours · Automatic Payout
                </span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Withdrawal Fee (16%)</span>
                <span className="font-mono tabular-nums">− {formatUGX(withdrawFee)}</span>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-1.5 font-bold text-slate-900">
                <span>Net Automatic Payout</span>
                <span className="font-mono text-emerald-700 tabular-nums">
                  {formatUGX(netWithdraw)}
                </span>
              </div>
              {withdrawFrozen && (
                <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-800">
                  Withdrawals are frozen on this account. Contact Crest Foam administration to restore payouts.
                </p>
              )}
              {!hasPurchasedPlan && (
                <div className="flex items-center justify-between gap-3 border-t border-slate-200 pt-2.5 text-rose-800">
                  <span>Purchase at least one mattress plan to unlock 24hr automatic withdrawals.</span>
                  <button
                    type="button"
                    onClick={onExplorePlans}
                    className="rounded-lg bg-sky-600 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-sky-700 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Buy Plan
                  </button>
                </div>
              )}
            </div>
          )}

          {status && (
            <p
              className={`rounded-xl px-3.5 py-2.5 text-xs font-medium ${
                status.kind === 'success'
                  ? 'bg-emerald-50 text-emerald-800'
                  : 'bg-rose-50 text-rose-700'
              }`}
            >
              {status.text}
            </p>
          )}

          {!paymentLink && (
            <button
              type="submit"
              disabled={isSubmitting || (activeMode === 'withdraw' && (withdrawFrozen || !hasPurchasedPlan))}
              className="inline-flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl bg-sky-600 text-base font-extrabold text-white shadow-sm hover:bg-sky-700 disabled:opacity-60 cursor-pointer"
            >
              {isSubmitting
                ? 'Processing...'
                : activeMode === 'deposit'
                ? `Submit ${provider} Deposit`
                : withdrawFrozen
                ? 'Withdrawals Frozen'
                : !hasPurchasedPlan
                ? 'Buy a Mattress Plan to Withdraw'
                : `Withdraw Automatically to ${withdrawProvider}`}
            </button>
          )}
        </form>

        {/* Direct Deposit Confirmation Panel (No link copy or transaction ID input needed) */}
        {activeMode === 'deposit' && paymentLink && (
          <div className="mt-4 space-y-3.5 rounded-2xl border border-sky-200 bg-sky-50/70 p-4">
            <div className="flex items-center justify-between text-sm">
              <span className="font-extrabold text-slate-900">
                {paymentLink.promptSent ? 'Mobile Money PIN Prompt Sent' : 'Deposit Request Ready'}
              </span>
              <span className="font-mono text-base font-extrabold text-sky-800 tabular-nums">
                {formatUGX(paymentLink.amount)}
              </span>
            </div>

            <div className="rounded-xl border border-sky-200 bg-white p-3.5 text-sm text-slate-700">
              <p className="font-extrabold text-slate-900">{paymentLink.provider}</p>
              {paymentLink.provider !== 'Card / Bank' && (
                <p className="mt-1 font-mono font-bold text-slate-700">Phone: {payerPhone}</p>
              )}
              <p className="mt-1 text-xs font-bold text-slate-600">
                {paymentLink.mode === 'live'
                  ? 'Approve the Mobile Money PIN prompt on your phone — your wallet updates automatically without entering any transaction ID.'
                  : 'Tap Confirm & Credit below to reflect this deposit in your account immediately.'}
              </p>
            </div>

            <div className="space-y-2.5">
              {paymentLink.mode === 'live' &&
                paymentLink.checkoutUrl.startsWith('https://') &&
                !paymentLink.checkoutUrl.startsWith(window.location.origin) && (
                  <a
                    href={paymentLink.checkoutUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[46px] w-full items-center justify-center gap-1.5 rounded-xl bg-sky-600 px-4 text-sm font-extrabold text-white hover:bg-sky-700"
                  >
                    Open OBPay Checkout
                    <ExternalLink className="h-4 w-4" aria-hidden="true" />
                  </a>
                )}

              <button
                type="button"
                disabled={isSubmitting}
                onClick={handleVerifyClick}
                className="inline-flex min-h-[48px] w-full items-center justify-center rounded-xl bg-emerald-600 px-4 text-sm font-extrabold text-white hover:bg-emerald-700 disabled:opacity-60 cursor-pointer"
              >
                {isSubmitting
                  ? 'Checking Payment...'
                  : isAutoChecking
                  ? `Waiting for PIN Approval · Refresh ${formatUGX(paymentLink.amount)}`
                  : `Confirm & Credit ${formatUGX(paymentLink.amount)}`}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
