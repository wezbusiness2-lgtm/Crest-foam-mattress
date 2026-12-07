import React, { useState } from 'react';
import { ArrowLeft, CheckCircle2, Lock, Smartphone, ShieldCheck } from 'lucide-react';
import { formatUGX } from '../data/crestPlans';
import { PaymentChannel } from './TransactionModal';

export interface HostedPaymentSummary {
  txRef: string;
  amount: number;
  provider: PaymentChannel;
  status: 'pending' | 'settled' | 'failed';
  planLabel?: string;
}

interface PaymentLinkPageProps {
  payment: HostedPaymentSummary;
  defaultPhone: string;
  onConfirmPayment: (
    txRef: string,
    payerPhone: string
  ) => Promise<{ ok: boolean; message: string }>;
  onBack: () => void;
}

export function PaymentLinkPage({
  payment,
  defaultPhone,
  onConfirmPayment,
  onBack,
}: PaymentLinkPageProps) {
  const [channel, setChannel] = useState<PaymentChannel>(payment.provider);
  const [payerPhone, setPayerPhone] = useState(defaultPhone);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [completed, setCompleted] = useState(payment.status === 'settled');

  const handlePayNow = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const cleaned = payerPhone.replace(/\s+/g, '');
    if (channel !== 'Card / Bank' && !/^(\+?256|0)?7\d{8}$|^\+?\d{9,13}$/.test(cleaned)) {
      setError('Enter a valid MTN or Airtel Mobile Money number.');
      return;
    }

    setIsSubmitting(true);
    const res = await onConfirmPayment(payment.txRef, cleaned || channel);
    setIsSubmitting(false);

    if (!res.ok) {
      setError(res.message);
      return;
    }
    setCompleted(true);
  };

  return (
    <div className="crest-app-backdrop flex min-h-screen flex-col items-center justify-center px-4 py-8">
      <div className="w-full max-w-md">
        <button
          type="button"
          onClick={onBack}
          className="mb-4 inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-sky-200 bg-white px-3.5 text-xs font-semibold text-slate-700 hover:bg-sky-50 cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Crest Foam Dashboard
        </button>

        <div className="overflow-hidden rounded-3xl border border-sky-100 bg-white shadow-xl shadow-sky-900/10">
          {/* Header Banner */}
          <div className="bg-gradient-to-br from-sky-600 to-sky-800 px-6 py-5 text-white">
            <div className="flex items-center justify-between text-xs text-sky-100">
              <span className="font-bold tracking-wider uppercase">OBPay Checkout</span>
              <span className="inline-flex items-center gap-1 font-mono">
                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                OBPay UGX
              </span>
            </div>
            <p className="mt-2 font-mono text-3xl font-extrabold tracking-tight tabular-nums">
              {formatUGX(payment.amount)}
            </p>
            <p className="mt-1 text-xs text-sky-100">
              {payment.planLabel || 'Wallet Deposit'} · Ref: {payment.txRef}
            </p>
          </div>

          {completed ? (
            <div className="space-y-4 p-6 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                <CheckCircle2 className="h-8 w-8" aria-hidden="true" />
              </div>
              <h2 className="text-xl font-bold text-slate-900">Payment Verified</h2>
              <p className="text-sm text-slate-600">
                {formatUGX(payment.amount)} has been credited to your Crest Foam wallet.
              </p>
              <button
                type="button"
                onClick={onBack}
                className="min-h-[48px] w-full rounded-xl bg-sky-600 text-sm font-bold text-white hover:bg-sky-700 cursor-pointer"
              >
                Return to Wallet
              </button>
            </div>
          ) : (
            <form onSubmit={handlePayNow} className="space-y-4 p-6">
              <div>
                <span className="block text-xs font-semibold text-slate-700">
                  Payment Method
                </span>
                <div className="mt-2 grid grid-cols-3 gap-2">
                  {(['MTN MoMo', 'Airtel Money', 'Card / Bank'] as const).map((net) => (
                    <button
                      key={net}
                      type="button"
                      onClick={() => setChannel(net)}
                      className={`min-h-[44px] rounded-xl border px-2 text-xs font-semibold transition-colors cursor-pointer ${
                        channel === net
                          ? 'border-sky-600 bg-sky-50 text-sky-900'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                      }`}
                    >
                      {net}
                    </button>
                  ))}
                </div>
              </div>

              {channel !== 'Card / Bank' ? (
                <>
                  <div>
                    <label
                      htmlFor="checkout-momo-phone"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      {channel} Number
                    </label>
                    <div className="relative mt-1.5">
                      <Smartphone
                        className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-sky-600"
                        aria-hidden="true"
                      />
                      <input
                        id="checkout-momo-phone"
                        type="tel"
                        value={payerPhone}
                        onChange={(e) => setPayerPhone(e.target.value)}
                        placeholder="07XXXXXXXX or +2567XXXXXXXX"
                        className="min-h-[48px] w-full rounded-xl border border-slate-300 pr-4 pl-10 font-mono text-sm text-slate-900 focus:border-sky-600 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-600">
                    <p className="font-semibold text-slate-800">
                      {channel === 'MTN MoMo' ? 'MTN MoMo (*165#)' : 'Airtel Money (*185#)'} Prompt
                    </p>
                    <p className="mt-1 leading-relaxed">
                      Approve the {formatUGX(payment.amount)} Mobile Money prompt on your phone
                      with reference <span className="font-mono font-semibold">{payment.txRef}</span>,
                      then tap Confirm Payment below.
                    </p>
                  </div>
                </>
              ) : (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-600">
                  <p className="font-semibold text-slate-800">Bank / Visa / Mastercard Transfer</p>
                  <p className="mt-1 leading-relaxed">
                    Reference <span className="font-mono font-semibold">{payment.txRef}</span> is
                    ready for {formatUGX(payment.amount)} UGX settlement.
                  </p>
                </div>
              )}

              {error && (
                <p className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={isSubmitting}
                className="min-h-[48px] w-full rounded-xl bg-emerald-600 text-sm font-bold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-60 cursor-pointer"
              >
                {isSubmitting ? 'Confirming Payment...' : `Pay ${formatUGX(payment.amount)} Now`}
              </button>

              <div className="flex items-center justify-center gap-1.5 pt-1 text-[11px] text-slate-500">
                <ShieldCheck className="h-4 w-4 text-sky-600" aria-hidden="true" />
                <span>Instant wallet credit upon verification</span>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
