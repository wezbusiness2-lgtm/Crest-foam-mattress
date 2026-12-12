import React, { useEffect, useState } from 'react';
import {
  ArrowDownToLine,
  ArrowLeft,
  ArrowUpFromLine,
  CheckCircle2,
  Clock,
  ExternalLink,
  Hash,
  ImagePlus,
  KeyRound,
  Link2,
  Lock,
  ShieldCheck,
  Smartphone,
  Upload,
  UserRound,
  X,
} from 'lucide-react';
import { FUNDING_CONSTANTS, formatUGX, isWithinWithdrawalWindow } from '../data/crestPlans';
import { BoundWithdrawAccount } from './InvestorAccountModal';

export type PaymentChannel = 'MTN MoMo' | 'Airtel Money' | 'Card / Bank';

export interface GeneratedPaymentLink {
  txRef: string;
  amount: number;
  provider: PaymentChannel;
  phone?: string;
  mode: 'live' | 'crest_pay';
  promptSent?: boolean;
  pinConfirmed?: boolean;
  message?: string;
  checkoutUrl: string;
}

interface DepositSessionInfo {
  txRef: string;
  amount: number;
  provider: PaymentChannel;
  phone: string;
  checkoutUrl: string;
  mode: 'live' | 'crest_pay';
  promptSent?: boolean;
  message?: string;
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
  dailyWithdrawalsUsed?: number;
  dailyWithdrawalsLimit?: number;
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
  onConfirmDepositPin: (
    txRef: string,
    pinConfirmed?: boolean,
    silent?: boolean
  ) => Promise<{ ok: boolean; confirmed?: boolean; message?: string }>;
  onVerifyPayment: (
    txRef: string,
    transactionId?: string,
    payerPhone?: string,
    screenshotDataUrl?: string
  ) => Promise<{ ok: boolean; message: string }>;
  onBindWithdrawAccount: (payload: {
    provider: 'MTN MoMo' | 'Airtel Money';
    accountName: string;
    phone: string;
  }) => Promise<{ ok: boolean; message: string }>;
  onWithdraw: (amount: number) => Promise<{ ok: boolean; message: string }>;
}

const ALLOWED_IMAGE_TYPES = new Set(['image/png', 'image/jpeg', 'image/jpg', 'image/webp']);
const SAFE_DATA_URL_REGEX = /^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/;

async function compressScreenshotToDataUrl(file: File): Promise<string> {
  if (!ALLOWED_IMAGE_TYPES.has(file.type.toLowerCase())) {
    throw new Error('Please upload a PNG, JPG, or WebP screenshot image.');
  }
  if (file.size > 12 * 1024 * 1024) {
    throw new Error('Screenshot file is too large (max 12 MB).');
  }

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Could not read the selected image.'));
      }
    };
    reader.onerror = () => reject(new Error('Could not read the selected image.'));
    reader.readAsDataURL(file);
  });

  if (typeof document === 'undefined') {
    if (!SAFE_DATA_URL_REGEX.test(rawDataUrl)) {
      throw new Error('Unsupported image format.');
    }
    return rawDataUrl;
  }

  return new Promise<string>((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const maxDim = 1000;
      const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
      const targetW = Math.max(1, Math.round(img.width * scale));
      const targetH = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        if (SAFE_DATA_URL_REGEX.test(rawDataUrl) && rawDataUrl.length <= 2_400_000) {
          resolve(rawDataUrl);
        } else {
          reject(new Error('Unable to process screenshot image.'));
        }
        return;
      }
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, targetW, targetH);
      ctx.drawImage(img, 0, 0, targetW, targetH);
      const compressed = canvas.toDataURL('image/jpeg', 0.82);
      if (!SAFE_DATA_URL_REGEX.test(compressed) || compressed.length > 2_400_000) {
        reject(new Error('Screenshot could not be compressed safely. Try a smaller image.'));
        return;
      }
      resolve(compressed);
    };
    img.onerror = () => reject(new Error('Invalid or unreadable screenshot image.'));
    img.src = rawDataUrl;
  });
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
  dailyWithdrawalsUsed = 0,
  dailyWithdrawalsLimit = FUNDING_CONSTANTS.maxDailyWithdrawals,
  gatewayConfigured,
  onExplorePlans,
  onClose,
  onCreatePaymentLink,
  onConfirmDepositPin,
  onVerifyPayment,
  onBindWithdrawAccount,
  onWithdraw,
}: TransactionModalProps) {
  const [activeMode, setActiveMode] = useState<'deposit' | 'withdraw'>(mode);
  const [provider, setProvider] = useState<PaymentChannel>('MTN MoMo');
  const [amountInput, setAmountInput] = useState(mode === 'deposit' ? '20000' : '3000');
  const [payerPhone, setPayerPhone] = useState(defaultPhone);

  // Step 1B: Waiting for Mobile Money PIN confirmation before unlocking Step 2
  const [pinWaitSession, setPinWaitSession] = useState<DepositSessionInfo | null>(null);
  const [manualPinChecked, setManualPinChecked] = useState(false);
  const [isCheckingPin, setIsCheckingPin] = useState(false);

  // Step 2 deposit proof state (unlocked ONLY after PIN confirmed)
  const [step2Session, setStep2Session] = useState<DepositSessionInfo | null>(null);
  const [step2TxId, setStep2TxId] = useState('');
  const [step2Phone, setStep2Phone] = useState(defaultPhone);
  const [step2Screenshot, setStep2Screenshot] = useState('');
  const [step2ScreenshotName, setStep2ScreenshotName] = useState('');
  const [isProcessingImage, setIsProcessingImage] = useState(false);

  // Inline Bind Withdraw Account state (when investor has not bound yet)
  const [bindProvider, setBindProvider] = useState<'MTN MoMo' | 'Airtel Money'>('MTN MoMo');
  const [bindAccountName, setBindAccountName] = useState(defaultName);
  const [bindPhone, setBindPhone] = useState(defaultPhone);
  const [isBinding, setIsBinding] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedRequest, setSubmittedRequest] = useState<{
    kind: 'deposit' | 'withdraw';
    amount: number;
    channel: string;
    accountName?: string;
    phone: string;
    txRef?: string;
    transactionId?: string;
    screenshotDataUrl?: string;
    checkoutUrl?: string;
    mode?: 'live' | 'crest_pay';
  } | null>(null);
  const [status, setStatus] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    if (isOpen) {
      setActiveMode(mode);
      setAmountInput(mode === 'deposit' ? '20000' : '3000');
      setPayerPhone(defaultPhone);
      setPinWaitSession(null);
      setManualPinChecked(false);
      setIsCheckingPin(false);
      setStep2Session(null);
      setStep2TxId('');
      setStep2Phone(defaultPhone);
      setStep2Screenshot('');
      setStep2ScreenshotName('');
      setBindProvider(boundWithdrawAccount?.provider ?? 'MTN MoMo');
      setBindAccountName(boundWithdrawAccount?.accountName ?? defaultName);
      setBindPhone(boundWithdrawAccount?.phone ?? defaultPhone);
      setSubmittedRequest(null);
      setStatus(null);
    }
  }, [isOpen, mode, defaultName, defaultPhone, boundWithdrawAccount]);

  // Auto-poll live OBPay gateway while waiting for Mobile Money PIN confirmation
  useEffect(() => {
    if (!isOpen || activeMode !== 'deposit' || !pinWaitSession || pinWaitSession.mode !== 'live') {
      return;
    }
    let cancelled = false;
    const intervalId = window.setInterval(async () => {
      if (cancelled) return;
      const res = await onConfirmDepositPin(pinWaitSession.txRef, undefined, true);
      if (!cancelled && res.ok && res.confirmed) {
        setStep2Session(pinWaitSession);
        setStep2Phone(pinWaitSession.phone);
        setStep2TxId('');
        setStep2Screenshot('');
        setStep2ScreenshotName('');
        setPinWaitSession(null);
        setStatus({
          kind: 'success',
          text:
            res.message ||
            'Mobile Money PIN confirmed! Enter your Transaction ID, number, and screenshot below.',
        });
      }
    }, 4000);

    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
    };
  }, [isOpen, activeMode, pinWaitSession, onConfirmDepositPin]);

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

  const handleConfirmPinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pinWaitSession) return;
    setStatus(null);

    if (pinWaitSession.mode === 'crest_pay' && !manualPinChecked) {
      setStatus({
        kind: 'error',
        text: 'Check the box confirming you entered your Mobile Money PIN before continuing to Step 2.',
      });
      return;
    }

    setIsCheckingPin(true);
    const res = await onConfirmDepositPin(
      pinWaitSession.txRef,
      pinWaitSession.mode === 'crest_pay' ? manualPinChecked : undefined,
      false
    );
    setIsCheckingPin(false);

    if (!res.ok || !res.confirmed) {
      setStatus({
        kind: 'error',
        text:
          res.message ||
          'Mobile Money PIN has not been confirmed yet. Enter your MoMo PIN on your phone, then try again.',
      });
      return;
    }

    setStep2Session(pinWaitSession);
    setStep2Phone(pinWaitSession.phone);
    setStep2TxId('');
    setStep2Screenshot('');
    setStep2ScreenshotName('');
    setPinWaitSession(null);
    setStatus({
      kind: 'success',
      text:
        res.message ||
        'Mobile Money PIN confirmed! Now submit your Transaction ID, number, and screenshot.',
    });
  };

  const handleScreenshotChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setStatus(null);
    setIsProcessingImage(true);
    try {
      const dataUrl = await compressScreenshotToDataUrl(file);
      setStep2Screenshot(dataUrl);
      setStep2ScreenshotName(file.name);
    } catch (err) {
      setStep2Screenshot('');
      setStep2ScreenshotName('');
      setStatus({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Unable to load payment screenshot.',
      });
    } finally {
      setIsProcessingImage(false);
    }
  };

  const handleStep2Submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!step2Session) return;
    setStatus(null);

    const cleanTxId = step2TxId.trim();
    const cleanedPhone = step2Phone.replace(/[\s()-]+/g, '');

    if (cleanTxId.length < 4 || cleanTxId.length > 80 || !/^[a-zA-Z0-9._:/-]+$/.test(cleanTxId)) {
      setStatus({
        kind: 'error',
        text: 'Enter a valid Transaction ID from your payment SMS/receipt (4–80 letters/numbers).',
      });
      return;
    }
    if (
      step2Session.provider !== 'Card / Bank' &&
      !/^(\+?256|0)?7\d{8}$|^\+?\d{10,13}$/.test(cleanedPhone)
    ) {
      setStatus({
        kind: 'error',
        text: `Enter a valid ${step2Session.provider} phone number (e.g., 0772000111).`,
      });
      return;
    }
    if (step2Session.provider === 'Card / Bank' && cleanedPhone.length < 6) {
      setStatus({
        kind: 'error',
        text: 'Enter the phone or account number used for payment.',
      });
      return;
    }
    if (!step2Screenshot || !SAFE_DATA_URL_REGEX.test(step2Screenshot)) {
      setStatus({
        kind: 'error',
        text: 'Upload your payment confirmation screenshot before submitting for Admin approval.',
      });
      return;
    }

    setIsSubmitting(true);
    const res = await onVerifyPayment(
      step2Session.txRef,
      cleanTxId,
      cleanedPhone,
      step2Screenshot
    );
    setIsSubmitting(false);

    if (!res.ok) {
      setStatus({ kind: 'error', text: res.message });
      return;
    }

    setSubmittedRequest({
      kind: 'deposit',
      amount: step2Session.amount,
      channel: step2Session.provider,
      phone: cleanedPhone,
      txRef: step2Session.txRef,
      transactionId: cleanTxId,
      screenshotDataUrl: step2Screenshot,
      checkoutUrl: step2Session.checkoutUrl,
      mode: step2Session.mode,
    });
    setStep2Session(null);
    setStatus({ kind: 'success', text: res.message });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus(null);

    if (activeMode === 'deposit') {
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
      if (provider === 'Card / Bank' && cleanedPhone.length < 6) {
        setStatus({
          kind: 'error',
          text: 'Enter your contact phone or account number.',
        });
        return;
      }
      if (parsedAmount < FUNDING_CONSTANTS.minDeposit || parsedAmount > 100_000_000) {
        setStatus({
          kind: 'error',
          text: `Deposit amount must be between ${formatUGX(FUNDING_CONSTANTS.minDeposit)} and ${formatUGX(100_000_000)}.`,
        });
        return;
      }

      setIsSubmitting(true);
      const res = await onCreatePaymentLink(parsedAmount, provider, cleanedPhone);
      setIsSubmitting(false);

      if (!res.ok || !res.data) {
        setStatus({
          kind: 'error',
          text: res.error || 'Could not initiate Mobile Money PIN prompt.',
        });
        return;
      }

      const sessionInfo: DepositSessionInfo = {
        txRef: res.data.txRef,
        amount: res.data.amount,
        provider: res.data.provider,
        phone: cleanedPhone,
        checkoutUrl: res.data.checkoutUrl,
        mode: res.data.mode,
        promptSent: res.data.promptSent,
        message: res.data.message,
      };

      // Hold in Mobile Money PIN confirmation gate before unlocking Step 2
      setPinWaitSession(sessionInfo);
      setManualPinChecked(false);
      setStep2Session(null);
      setStatus({
        kind: 'success',
        text:
          res.data.message ||
          `Mobile Money PIN prompt sent to ${cleanedPhone}. Confirm your PIN on your phone to unlock Step 2.`,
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
      if (!isWithinWithdrawalWindow()) {
        setStatus({
          kind: 'error',
          text: 'Automatic withdrawals are only available during designated hours (9:00 AM – 9:00 PM EAT).',
        });
        return;
      }
      if (dailyWithdrawalsUsed >= dailyWithdrawalsLimit) {
        setStatus({
          kind: 'error',
          text: `Daily withdrawal limit reached (${dailyWithdrawalsLimit} withdrawals per day). Resets at 12:00 AM midnight.`,
        });
        return;
      }
      if (parsedAmount < FUNDING_CONSTANTS.minWithdrawal) {
        setStatus({
          kind: 'error',
          text: `Minimum withdrawal is ${formatUGX(FUNDING_CONSTANTS.minWithdrawal)}.`,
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
              {activeMode === 'deposit' ? 'Deposit UGX (2 Steps)' : 'Withdraw UGX'}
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
              setPinWaitSession(null);
              setManualPinChecked(false);
              setStep2Session(null);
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
              setAmountInput('3000');
              setPinWaitSession(null);
              setManualPinChecked(false);
              setStep2Session(null);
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
              ? 'OBPay Uganda · Verified by Admin'
              : 'Deposits & Withdrawals Verified by Admin'}
          </span>
          <span className="font-mono text-xs font-extrabold text-sky-700">UGX</span>
        </div>

        {/* 2-Step Indicator for Deposit */}
        {activeMode === 'deposit' && !submittedRequest && (
          <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
            <div
              className={`flex items-center gap-2 rounded-xl border px-3 py-2 font-extrabold ${
                !step2Session
                  ? 'border-sky-600 bg-sky-50 text-sky-950'
                  : 'border-emerald-200 bg-emerald-50 text-emerald-900'
              }`}
            >
              <span
                className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-extrabold ${
                  !step2Session
                    ? 'bg-sky-600 text-white'
                    : 'bg-emerald-600 text-white'
                }`}
              >
                {step2Session ? '✓' : '1'}
              </span>
              <span className="truncate">
                {pinWaitSession ? 'Confirm MoMo PIN' : 'Number & Amount'}
              </span>
            </div>
            <div
              className={`flex items-center gap-2 rounded-xl border px-3 py-2 font-extrabold ${
                step2Session
                  ? 'border-sky-600 bg-sky-50 text-sky-950'
                  : 'border-slate-200 bg-slate-50 text-slate-500'
              }`}
            >
              <span
                className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-extrabold ${
                  step2Session
                    ? 'bg-sky-600 text-white'
                    : 'bg-slate-300 text-slate-700'
                }`}
              >
                {step2Session ? '2' : <Lock className="h-3 w-3" aria-hidden="true" />}
              </span>
              <span className="truncate">Tx ID, No. &amp; Shot</span>
            </div>
          </div>
        )}

        {activeMode === 'deposit' && pinWaitSession ? (
          <form onSubmit={handleConfirmPinSubmit} className="mt-4 space-y-4">
            <div className="space-y-2.5 rounded-2xl border border-amber-300 bg-amber-50/85 p-4">
              <div className="flex items-center justify-between gap-2 text-sm">
                <span className="inline-flex items-center gap-1.5 font-extrabold text-amber-950">
                  <KeyRound className="h-4 w-4 text-amber-700" aria-hidden="true" />
                  Confirm Mobile Money PIN
                </span>
                <span className="font-mono text-base font-extrabold text-slate-900 tabular-nums">
                  {formatUGX(pinWaitSession.amount)}
                </span>
              </div>
              <p className="font-mono text-xs font-bold text-slate-800">
                {pinWaitSession.provider} · {pinWaitSession.phone} · Ref: {pinWaitSession.txRef}
              </p>
              <p className="text-xs font-bold text-amber-950">
                {pinWaitSession.mode === 'live'
                  ? 'A Mobile Money PIN prompt has been sent to your phone. Enter your Mobile Money PIN to approve the payment—Step 2 unlocks only after your PIN is confirmed.'
                  : 'Complete your Mobile Money payment and enter your Mobile Money PIN on your phone. Step 2 unlocks only after you confirm your PIN.'}
              </p>
            </div>

            {pinWaitSession.mode === 'live' &&
              pinWaitSession.checkoutUrl.startsWith('https://') &&
              !pinWaitSession.checkoutUrl.startsWith(window.location.origin) && (
                <a
                  href={pinWaitSession.checkoutUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border border-sky-200 bg-white px-4 text-sm font-extrabold text-sky-700 hover:bg-sky-50"
                >
                  Open OBPay Checkout
                  <ExternalLink className="h-4 w-4" aria-hidden="true" />
                </a>
              )}

            {pinWaitSession.mode === 'crest_pay' && (
              <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs font-bold text-slate-800">
                <input
                  type="checkbox"
                  checked={manualPinChecked}
                  onChange={(e) => setManualPinChecked(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-sky-600 focus:ring-sky-600"
                />
                <span>
                  I have entered my Mobile Money PIN and confirmed the payment of{' '}
                  <strong className="font-mono">{formatUGX(pinWaitSession.amount)}</strong> on{' '}
                  <strong className="font-mono">{pinWaitSession.phone}</strong>.
                </span>
              </label>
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

            <div className="flex flex-col gap-2">
              <button
                type="submit"
                disabled={isCheckingPin || (pinWaitSession.mode === 'crest_pay' && !manualPinChecked)}
                className="inline-flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl bg-sky-600 text-sm font-extrabold text-white shadow-sm hover:bg-sky-700 disabled:opacity-60 cursor-pointer"
              >
                <KeyRound className="h-4 w-4" aria-hidden="true" />
                {isCheckingPin
                  ? 'Checking MoMo PIN Confirmation...'
                  : 'I Have Confirmed My MoMo PIN — Continue to Step 2'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setPinWaitSession(null);
                  setManualPinChecked(false);
                  setStatus(null);
                }}
                className="inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white text-xs font-extrabold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                Change Number or Amount
              </button>
            </div>
          </form>
        ) : activeMode === 'deposit' && step2Session ? (
          <form onSubmit={handleStep2Submit} className="mt-4 space-y-4">
            <div className="space-y-2 rounded-2xl border border-emerald-200 bg-emerald-50/75 p-4">
              <div className="flex items-center justify-between gap-2 text-sm">
                <span className="inline-flex items-center gap-1.5 font-extrabold text-emerald-950">
                  <CheckCircle2 className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                  MoMo PIN Confirmed · Step 2: Proof
                </span>
                <span className="font-mono text-base font-extrabold text-slate-900 tabular-nums">
                  {formatUGX(step2Session.amount)}
                </span>
              </div>
              <p className="font-mono text-xs font-bold text-slate-700">
                {step2Session.provider} · Ref: {step2Session.txRef}
              </p>
              <p className="text-xs font-bold text-slate-700">
                Enter your Transaction ID, payment phone number, and upload your confirmation screenshot for Admin approval.
              </p>
            </div>

            {/* 1. Transaction ID */}
            <div>
              <label htmlFor="step2-txid" className="block text-sm font-extrabold text-slate-800">
                1. Transaction ID
              </label>
              <div className="relative mt-1.5">
                <Hash
                  className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-sky-600"
                  aria-hidden="true"
                />
                <input
                  id="step2-txid"
                  type="text"
                  required
                  value={step2TxId}
                  onChange={(e) => setStep2TxId(e.target.value)}
                  placeholder="Enter MoMo / OBPay Transaction ID"
                  className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white pr-3.5 pl-10 font-mono text-sm font-bold text-slate-900 focus:border-sky-600 focus:outline-none"
                />
              </div>
            </div>

            {/* 2. Phone Number */}
            <div>
              <label htmlFor="step2-phone" className="block text-sm font-extrabold text-slate-800">
                2. Phone Number Used
              </label>
              <div className="relative mt-1.5">
                <Smartphone
                  className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-sky-600"
                  aria-hidden="true"
                />
                <input
                  id="step2-phone"
                  type="tel"
                  required
                  value={step2Phone}
                  onChange={(e) => setStep2Phone(e.target.value)}
                  placeholder="07XXXXXXXX or +2567XXXXXXXX"
                  className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white pr-3.5 pl-10 font-mono text-sm font-bold text-slate-900 focus:border-sky-600 focus:outline-none"
                />
              </div>
            </div>

            {/* 3. Payment Screenshot */}
            <div>
              <label
                htmlFor="step2-screenshot"
                className="block text-sm font-extrabold text-slate-800"
              >
                3. Payment Screenshot
              </label>
              <label
                htmlFor="step2-screenshot"
                className="mt-1.5 flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-sky-300 bg-sky-50/50 p-4 text-center transition-colors hover:border-sky-500 hover:bg-sky-50"
              >
                {step2Screenshot ? (
                  <div className="w-full space-y-2">
                    <img
                      src={step2Screenshot}
                      alt="Uploaded payment confirmation screenshot"
                      className="mx-auto max-h-40 rounded-xl border border-slate-200 object-contain bg-white"
                    />
                    <p className="inline-flex items-center gap-1.5 text-xs font-extrabold text-emerald-800">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                      {step2ScreenshotName || 'Screenshot attached'} · Tap to change
                    </p>
                  </div>
                ) : (
                  <>
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-100 text-sky-700">
                      {isProcessingImage ? (
                        <Upload className="h-5 w-5 animate-pulse" aria-hidden="true" />
                      ) : (
                        <ImagePlus className="h-5 w-5" aria-hidden="true" />
                      )}
                    </span>
                    <span className="text-xs font-extrabold text-slate-800">
                      {isProcessingImage
                        ? 'Preparing screenshot...'
                        : 'Tap to upload Mobile Money / receipt screenshot'}
                    </span>
                    <span className="text-[11px] font-bold text-slate-500">
                      PNG, JPG, or WebP
                    </span>
                  </>
                )}
                <input
                  id="step2-screenshot"
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleScreenshotChange}
                  className="sr-only"
                />
              </label>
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
              disabled={isSubmitting || isProcessingImage}
              className="inline-flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl bg-sky-600 text-base font-extrabold text-white shadow-sm hover:bg-sky-700 disabled:opacity-60 cursor-pointer"
            >
              {isSubmitting ? 'Submitting Proof...' : 'Submit for Admin Approval'}
            </button>
          </form>
        ) : submittedRequest ? (
          <div
            className={`mt-4 space-y-3.5 rounded-2xl border p-4 ${
              submittedRequest.kind === 'withdraw'
                ? 'border-emerald-300 bg-emerald-50/80'
                : 'border-amber-300 bg-amber-50/80'
            }`}
          >
            <div className="flex items-center justify-between gap-2 text-sm">
              <span
                className={`inline-flex items-center gap-1.5 font-extrabold ${
                  submittedRequest.kind === 'withdraw' ? 'text-emerald-950' : 'text-amber-950'
                }`}
              >
                {submittedRequest.kind === 'withdraw' ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
                ) : (
                  <Clock className="h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
                )}
                {submittedRequest.kind === 'withdraw'
                  ? 'Automatic Withdrawal Complete'
                  : 'Pending Admin Approval'}
              </span>
              <span className="font-mono text-base font-extrabold text-slate-900 tabular-nums">
                {formatUGX(submittedRequest.amount)}
              </span>
            </div>

            <div
              className={`space-y-1.5 rounded-xl border bg-white p-3.5 text-sm ${
                submittedRequest.kind === 'withdraw' ? 'border-emerald-200' : 'border-amber-200'
              }`}
            >
              <p className="font-extrabold text-slate-900">
                {submittedRequest.kind === 'deposit'
                  ? 'Deposit Proof Submitted'
                  : 'Automatic Payout Sent'}{' '}
                · {submittedRequest.channel}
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
              {submittedRequest.kind === 'deposit' && submittedRequest.transactionId && (
                <p className="font-mono text-xs font-bold text-sky-800">
                  Transaction ID: {submittedRequest.transactionId}
                </p>
              )}
              {submittedRequest.kind === 'deposit' && submittedRequest.txRef && (
                <p className="font-mono text-[11px] font-bold text-slate-500">
                  Reference: {submittedRequest.txRef}
                </p>
              )}
              {submittedRequest.kind === 'deposit' &&
                submittedRequest.screenshotDataUrl &&
                SAFE_DATA_URL_REGEX.test(submittedRequest.screenshotDataUrl) && (
                  <div className="pt-2">
                    <img
                      src={submittedRequest.screenshotDataUrl}
                      alt="Submitted deposit screenshot"
                      className="max-h-36 rounded-lg border border-slate-200 object-contain"
                    />
                  </div>
                )}
              <p className="pt-1 text-xs font-bold text-slate-600">
                {submittedRequest.kind === 'deposit'
                  ? 'Admin is reviewing your Transaction ID, phone number, and screenshot. Your wallet balance updates once approved.'
                  : 'Your account met all withdrawal rules within designated hours (9:00 AM – 9:00 PM EAT). Payout processed automatically to your bound Mobile Money account.'}
              </p>
            </div>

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
              <div className="grid grid-cols-2 gap-2.5">
                {(['MTN MoMo', 'Airtel Money'] as const).map((net) => (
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

            {activeMode === 'deposit' && (
              <div>
                <label
                  htmlFor="deposit-momo-phone"
                  className="block text-sm font-extrabold text-slate-800"
                >
                  1. {provider} Phone Number
                </label>
                <div className="relative mt-1.5">
                  <Smartphone
                    className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-sky-600"
                    aria-hidden="true"
                  />
                  <input
                    id="deposit-momo-phone"
                    type="tel"
                    required
                    value={payerPhone}
                    onChange={(e) => setPayerPhone(e.target.value)}
                    placeholder="07XXXXXXXX or +2567XXXXXXXX"
                    className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white pr-3.5 pl-10 font-mono text-sm font-bold text-slate-900 focus:border-sky-600 focus:outline-none"
                  />
                </div>
              </div>
            )}

            <div>
              <label htmlFor="tx-amount" className="block text-sm font-extrabold text-slate-800">
                {activeMode === 'deposit'
                  ? '2. Amount (Minimum 10,000 UGX)'
                  : 'Amount (Min 3,000 UGX · 16% Fee · Max 2/day · 9:00 AM – 9:00 PM)'}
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
                  : [3000, 10000, 20000, 50000, 100000]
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
                <div className="flex items-center justify-between text-slate-700">
                  <span className="font-bold">Daily Withdrawals Used</span>
                  <span
                    className={`font-mono font-extrabold tabular-nums ${
                      dailyWithdrawalsUsed >= dailyWithdrawalsLimit
                        ? 'text-rose-700'
                        : 'text-sky-800'
                    }`}
                  >
                    {dailyWithdrawalsUsed} / {dailyWithdrawalsLimit} today
                  </span>
                </div>
                <div className="flex items-center justify-between text-slate-700">
                  <span className="font-bold">Designated Hours (EAT)</span>
                  <span
                    className={`font-extrabold ${
                      isWithinWithdrawalWindow() ? 'text-emerald-700' : 'text-rose-700'
                    }`}
                  >
                    {isWithinWithdrawalWindow()
                      ? 'Open (9:00 AM – 9:00 PM)'
                      : 'Closed (9:00 AM – 9:00 PM)'}
                  </span>
                </div>
                <div className="flex justify-between text-slate-700">
                  <span className="font-bold">Payout Mode</span>
                  <span className="font-extrabold text-emerald-700">Automatic (Instant)</span>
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
                {!isWithinWithdrawalWindow() && !withdrawFrozen && (
                  <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-900">
                    Outside designated hours. Automatic withdrawals run daily from 9:00 AM – 9:00 PM EAT.
                  </p>
                )}
                {dailyWithdrawalsUsed >= dailyWithdrawalsLimit && !withdrawFrozen && (
                  <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-900">
                    Daily limit reached ({dailyWithdrawalsLimit} withdrawals per day). Resets at 12:00 AM midnight.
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
                isSubmitting ||
                (activeMode === 'withdraw' &&
                  (withdrawFrozen ||
                    !hasPurchasedPlan ||
                    !isWithinWithdrawalWindow() ||
                    dailyWithdrawalsUsed >= dailyWithdrawalsLimit))
              }
              className="inline-flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl bg-sky-600 text-base font-extrabold text-white shadow-sm hover:bg-sky-700 disabled:opacity-60 cursor-pointer"
            >
              {isSubmitting
                ? activeMode === 'deposit'
                  ? 'Sending MoMo PIN Prompt...'
                  : 'Processing Automatic Payout...'
                : activeMode === 'deposit'
                ? 'Send MoMo PIN Prompt'
                : withdrawFrozen
                ? 'Withdrawals Frozen'
                : !hasPurchasedPlan
                ? 'Buy a Mattress Plan to Withdraw'
                : !isWithinWithdrawalWindow()
                ? 'Withdrawals Open 9:00 AM – 9:00 PM EAT'
                : dailyWithdrawalsUsed >= dailyWithdrawalsLimit
                ? `Daily Limit Reached (${dailyWithdrawalsLimit}/${dailyWithdrawalsLimit})`
                : `Withdraw Automatically to ${boundWithdrawAccount?.provider ?? 'MoMo'}`}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
