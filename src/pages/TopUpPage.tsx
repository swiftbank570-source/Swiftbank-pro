import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Bitcoin,
  Building2,
  Check,
  CheckCircle2,
  Coins,
  Copy,
  CreditCard,
  ReceiptText,
  Upload,
} from 'lucide-react';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import { AppShell } from '../components/AppShell';
import { TransactionReceiptModal } from '../components/TransactionReceiptModal';
import { TransactionStatusBadge } from '../components/TransactionStatusBadge';
import { useAuth } from '../context/AuthContext';
import { useSettings } from '../context/SettingsContext';
import { uploadToCloudinary } from '../lib/cloudinary';
import { formatCurrency, formatTimestamp, generateId, sortByCreatedDesc } from '../lib/crypto';
import { db, handleFirestoreError } from '../lib/firebase';
import {
  OperationType,
  type DepositMethodKey,
  type DepositRecord,
  type TransactionRecord,
} from '../types/banking';

const PRESET_AMOUNTS = [100, 500, 1000, 5000, 10000];

export default function TopUpPage() {
  const { user, profile, authReady } = useAuth();
  const { depositMethods } = useSettings();

  const [primaryMethod, setPrimaryMethod] = useState<'bank_transfer' | 'card' | 'btc' | 'usdt'>(
    'bank_transfer',
  );
  const [usdtNetwork, setUsdtNetwork] = useState<'usdt_trc20' | 'usdt_erc20' | 'usdt_bep20'>(
    'usdt_trc20',
  );
  const [amountInput, setAmountInput] = useState('500');
  const [step, setStep] = useState<'select' | 'complete' | 'submitted'>('select');

  // Payment Submission Fields
  const [txHash, setTxHash] = useState('');
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [receiptPreview, setReceiptPreview] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [copiedField, setCopiedField] = useState('');

  const [myDeposits, setMyDeposits] = useState<DepositRecord[]>([]);
  const [submittedReceiptTx, setSubmittedReceiptTx] = useState<TransactionRecord | null>(null);
  const [selectedReceiptTx, setSelectedReceiptTx] = useState<TransactionRecord | null>(null);

  useEffect(() => {
    if (!authReady || !user) return;
    const q = query(
      collection(db, 'deposits'),
      where('userId', '==', user.uid),
      limit(30),
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: DepositRecord[] = [];
        snap.forEach((d) => list.push(d.data() as DepositRecord));
        setMyDeposits(sortByCreatedDesc(list).slice(0, 10));
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'deposits');
      },
    );
    return unsub;
  }, [authReady, user]);

  const effectiveMethod: DepositMethodKey =
    primaryMethod === 'usdt' ? usdtNetwork : primaryMethod;

  const numericAmount = Number(amountInput);

  const methodLabels: Record<DepositMethodKey, string> = {
    bank_transfer: 'Bank Transfer',
    card: 'Credit / Debit Card',
    btc: 'Bitcoin (BTC)',
    usdt_trc20: 'USDT (TRC20)',
    usdt_erc20: 'USDT (ERC20)',
    usdt_bep20: 'USDT (BEP20)',
  };

  const isSelectedMethodEnabled = () => {
    if (effectiveMethod === 'bank_transfer') return depositMethods.bankTransfer.enabled;
    if (effectiveMethod === 'card') return depositMethods.card.enabled;
    if (effectiveMethod === 'btc') return depositMethods.btc.enabled;
    if (effectiveMethod === 'usdt_trc20') return depositMethods.usdtTrc20.enabled;
    if (effectiveMethod === 'usdt_erc20') return depositMethods.usdtErc20.enabled;
    return depositMethods.usdtBep20.enabled;
  };

  const copyValue = async (label: string, val: string) => {
    try {
      await navigator.clipboard.writeText(val);
      setCopiedField(label);
      setTimeout(() => setCopiedField(''), 1600);
    } catch {
      // ignore
    }
  };

  const handleContinue = () => {
    setError('');
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError('Please enter a valid deposit amount greater than $0.');
      return;
    }
    if (numericAmount > 10000000) {
      setError('Maximum single deposit amount is $10,000,000.');
      return;
    }
    if (!isSelectedMethodEnabled()) {
      setError('This deposit method is currently disabled by the administrator.');
      return;
    }
    setStep('complete');
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setReceiptFile(file);
    const reader = new FileReader();
    reader.onload = () => setReceiptPreview(String(reader.result || ''));
    reader.readAsDataURL(file);
  };

  const handleSubmitPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!user) {
      setError('Please sign in to submit a deposit request.');
      return;
    }
    if (!profile) {
      setError('Your account profile is still loading or incomplete. Please refresh and try again.');
      return;
    }

    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError('Invalid deposit amount.');
      return;
    }
    if (numericAmount > 10000000) {
      setError('Maximum single deposit amount is $10,000,000.');
      return;
    }
    if (!receiptFile && !txHash.trim()) {
      setError('Please upload a payment receipt or enter your transaction hash / reference.');
      return;
    }

    setSubmitting(true);
    try {
      let receiptUrl = '';
      if (receiptFile) {
        receiptUrl = await uploadToCloudinary(receiptFile, 'receipts');
      }

      const depositId = generateId('dep');
      const txId = `dep_${depositId}`;
      const notifId = generateId('ntf');

      const safeUserName =
        (profile.fullName || user.displayName || 'Swift Bank Customer').trim().slice(0, 100) ||
        'Swift Bank Customer';
      const rawEmail = (profile.email || user.email || '').trim().slice(0, 150);
      const safeUserEmail = rawEmail.length >= 3 ? rawEmail : 'user@swiftbank.demo';
      const safeTxHash = txHash.trim().slice(0, 200);
      const safeReceiptUrl = (receiptUrl || '').trim().slice(0, 1000);
      const safeTxTitle = `Deposit via ${methodLabels[effectiveMethod]}`.slice(0, 120);
      const safeTxSubtitle = (
        safeTxHash ? `Ref: ${safeTxHash.slice(0, 24)}` : 'Pending verification'
      ).slice(0, 200);
      const safeNotifMessage =
        `Your ${formatCurrency(numericAmount)} ${methodLabels[effectiveMethod]} deposit is pending admin verification.`.slice(
          0,
          400,
        );

      const batch = writeBatch(db);
      batch.set(doc(db, 'deposits', depositId), {
        id: depositId,
        userId: user.uid,
        userName: safeUserName,
        userEmail: safeUserEmail,
        amount: numericAmount,
        method: effectiveMethod,
        txHash: safeTxHash,
        receiptUrl: safeReceiptUrl,
        status: 'Pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      batch.set(doc(db, 'transactions', txId), {
        id: txId,
        userId: user.uid,
        type: 'deposit',
        title: safeTxTitle,
        subtitle: safeTxSubtitle,
        amount: numericAmount,
        direction: 'credit',
        status: 'Pending',
        referenceId: depositId,
        createdAt: serverTimestamp(),
      });

      batch.set(doc(db, 'notifications', notifId), {
        id: notifId,
        userId: user.uid,
        title: 'Deposit Request Submitted',
        message: safeNotifMessage,
        type: 'info',
        read: false,
        createdAt: serverTimestamp(),
      });

      await batch.commit();
      setSubmittedReceiptTx({
        id: txId,
        userId: user.uid,
        type: 'deposit',
        title: safeTxTitle,
        subtitle: safeTxSubtitle,
        amount: numericAmount,
        direction: 'credit',
        status: 'Pending',
        referenceId: depositId,
      });
      setTxHash('');
      setReceiptFile(null);
      setReceiptPreview('');
      setStep('submitted');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit payment.');
    } finally {
      setSubmitting(false);
    }
  };

  const activeUsdtSetting =
    usdtNetwork === 'usdt_trc20'
      ? depositMethods.usdtTrc20
      : usdtNetwork === 'usdt_erc20'
        ? depositMethods.usdtErc20
        : depositMethods.usdtBep20;

  return (
    <AppShell title="Top Up">
      <div className="max-w-3xl mx-auto space-y-6">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            Fund Your Account
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Choose your preferred deposit method and amount.
          </p>
        </div>

        {error && (
          <div className="rounded-2xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 p-4 text-xs sm:text-sm text-red-700 dark:text-red-300">
            {error}
          </div>
        )}

        {/* Step 1: Select Method & Amount */}
        {step === 'select' && (
          <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-7 space-y-6">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white mb-3">
                1. Deposit Method
              </h2>
              <div className="grid sm:grid-cols-2 gap-3">
                {[
                  {
                    id: 'bank_transfer',
                    label: 'Bank Transfer',
                    sub: 'USA Wire / ACH details',
                    icon: Building2,
                    enabled: depositMethods.bankTransfer.enabled,
                  },
                  {
                    id: 'card',
                    label: 'Credit / Debit Card',
                    sub: 'Card payment reference',
                    icon: CreditCard,
                    enabled: depositMethods.card.enabled,
                  },
                  {
                    id: 'btc',
                    label: 'Bitcoin (BTC)',
                    sub: 'Direct BTC wallet',
                    icon: Bitcoin,
                    enabled: depositMethods.btc.enabled,
                  },
                  {
                    id: 'usdt',
                    label: 'Stablecoin (USDT)',
                    sub: 'TRC20 · ERC20 · BEP20',
                    icon: Coins,
                    enabled:
                      depositMethods.usdtTrc20.enabled ||
                      depositMethods.usdtErc20.enabled ||
                      depositMethods.usdtBep20.enabled,
                  },
                ].map((m) => {
                  const Icon = m.icon;
                  const active = primaryMethod === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setPrimaryMethod(m.id as typeof primaryMethod)}
                      className={`p-4 rounded-2xl border text-left flex items-center gap-3.5 transition-colors ${
                        active
                          ? 'bg-blue-50 dark:bg-blue-950/50 border-blue-600'
                          : 'bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                      }`}
                    >
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                          active
                            ? 'bg-blue-600 text-white'
                            : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        <Icon className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 dark:text-white">
                          {m.label}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {m.enabled ? m.sub : 'Currently unavailable'}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>

              {primaryMethod === 'usdt' && (
                <div className="mt-4 p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                  <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2.5">
                    Select USDT Network
                  </p>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { id: 'usdt_trc20', label: 'TRC20', enabled: depositMethods.usdtTrc20.enabled },
                      { id: 'usdt_erc20', label: 'ERC20', enabled: depositMethods.usdtErc20.enabled },
                      { id: 'usdt_bep20', label: 'BEP20', enabled: depositMethods.usdtBep20.enabled },
                    ].map((net) => (
                      <button
                        key={net.id}
                        type="button"
                        disabled={!net.enabled}
                        onClick={() => setUsdtNetwork(net.id as typeof usdtNetwork)}
                        className={`min-h-[42px] rounded-xl text-xs font-semibold border transition-colors disabled:opacity-40 ${
                          usdtNetwork === net.id
                            ? 'bg-blue-600 text-white border-blue-600'
                            : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        {net.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white mb-3">
                2. Select Amount (USD)
              </h2>
              <div className="grid grid-cols-3 sm:grid-cols-5 gap-2.5 mb-3">
                {PRESET_AMOUNTS.map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setAmountInput(String(amt))}
                    className={`min-h-[44px] rounded-xl text-sm font-semibold font-mono-num border transition-colors ${
                      Number(amountInput) === amt
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white hover:bg-blue-50 dark:hover:bg-slate-700'
                    }`}
                  >
                    ${amt.toLocaleString()}
                  </button>
                ))}
              </div>

              <div>
                <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1.5">
                  Or enter a custom amount
                </label>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-slate-400">
                    $
                  </span>
                  <input
                    type="number"
                    min="1"
                    step="0.01"
                    value={amountInput}
                    onChange={(e) => setAmountInput(e.target.value)}
                    className="w-full min-h-[48px] pl-8 pr-4 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-base font-semibold font-mono-num focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={handleContinue}
              className="w-full min-h-[50px] rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition-colors"
            >
              Continue to Deposit
            </button>
          </div>
        )}

        {/* Step 2: Complete Payment */}
        {step === 'complete' && (
          <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-7 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
              <button
                type="button"
                onClick={() => setStep('select')}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white shrink-0"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back</span>
              </button>
              <div className="text-right min-w-0">
                <p className="text-xs text-slate-500 dark:text-slate-400">Complete Payment</p>
                <p className="text-sm sm:text-base font-bold font-mono-num text-slate-900 dark:text-white break-words">
                  {formatCurrency(numericAmount)} · {methodLabels[effectiveMethod]}
                </p>
              </div>
            </div>

            {/* Method-Specific Details */}
            {effectiveMethod === 'bank_transfer' && (
              <div className="rounded-2xl bg-blue-50/70 dark:bg-slate-800/70 border border-blue-200/70 dark:border-slate-700 p-4 sm:p-5 space-y-3">
                <p className="text-xs font-semibold text-blue-700 dark:text-blue-400">
                  USA Bank Transfer Details
                </p>
                {[
                  { label: 'Bank Name', value: depositMethods.bankTransfer.bankName },
                  { label: 'Account Name', value: depositMethods.bankTransfer.accountName },
                  { label: 'Account Number', value: depositMethods.bankTransfer.accountNumber },
                  { label: 'Routing Number', value: depositMethods.bankTransfer.routingNumber },
                  { label: 'SWIFT Code', value: depositMethods.bankTransfer.swiftCode },
                  { label: 'Bank Address', value: depositMethods.bankTransfer.bankAddress },
                ].map((row) => (
                  <div key={row.label} className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 sm:gap-3 text-xs sm:text-sm">
                    <span className="text-slate-500 dark:text-slate-400 shrink-0">{row.label}</span>
                    <div className="flex items-center justify-between sm:justify-end gap-2 font-medium text-slate-900 dark:text-white min-w-0">
                      <span className="font-mono-num break-words sm:text-right min-w-0">{row.value}</span>
                      <button
                        type="button"
                        onClick={() => void copyValue(row.label, row.value)}
                        aria-label={`Copy ${row.label}`}
                        className="p-1.5 rounded-lg hover:bg-blue-100 dark:hover:bg-slate-700 shrink-0"
                      >
                        {copiedField === row.label ? (
                          <Check className="w-3.5 h-3.5 text-emerald-500" />
                        ) : (
                          <Copy className="w-3.5 h-3.5 text-slate-400" />
                        )}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {effectiveMethod === 'card' && (
              <div className="rounded-2xl bg-blue-50/70 dark:bg-slate-800/70 border border-blue-200/70 dark:border-slate-700 p-4 sm:p-5 space-y-2 text-sm">
                <p className="font-semibold text-slate-900 dark:text-white">
                  Credit / Debit Card Instructions
                </p>
                <p className="text-slate-600 dark:text-slate-300">
                  {depositMethods.card.instructions}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {depositMethods.card.checkoutNote}
                </p>
              </div>
            )}

            {effectiveMethod === 'btc' && (
              <div className="rounded-2xl bg-blue-50/70 dark:bg-slate-800/70 border border-blue-200/70 dark:border-slate-700 p-4 sm:p-5 flex flex-col sm:flex-row items-center gap-5">
                {depositMethods.btc.qrUrl ? (
                  <img
                    src={depositMethods.btc.qrUrl}
                    alt="Bitcoin QR Code"
                    referrerPolicy="no-referrer"
                    className="w-36 h-36 rounded-xl object-contain bg-white p-2 border border-slate-200 shrink-0"
                  />
                ) : (
                  <div className="w-36 h-36 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-xs text-slate-400 text-center p-3 shrink-0">
                    BTC QR not uploaded yet
                  </div>
                )}
                <div className="flex-1 min-w-0 w-full">
                  <p className="text-xs font-semibold text-blue-700 dark:text-blue-400">
                    Bitcoin (BTC) Wallet Address
                  </p>
                  <div className="mt-2 flex items-center gap-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-3">
                    <span className="text-xs font-mono-num break-all flex-1">
                      {depositMethods.btc.walletAddress}
                    </span>
                    <button
                      type="button"
                      onClick={() => void copyValue('btc', depositMethods.btc.walletAddress)}
                      className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
                    >
                      {copiedField === 'btc' ? (
                        <Check className="w-4 h-4 text-emerald-500" />
                      ) : (
                        <Copy className="w-4 h-4 text-slate-400" />
                      )}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {(effectiveMethod === 'usdt_trc20' ||
              effectiveMethod === 'usdt_erc20' ||
              effectiveMethod === 'usdt_bep20') && (
              <div className="rounded-2xl bg-blue-50/70 dark:bg-slate-800/70 border border-blue-200/70 dark:border-slate-700 p-4 sm:p-5 flex flex-col sm:flex-row items-center gap-5">
                {activeUsdtSetting.qrUrl ? (
                  <img
                    src={activeUsdtSetting.qrUrl}
                    alt={`${methodLabels[effectiveMethod]} QR Code`}
                    referrerPolicy="no-referrer"
                    className="w-36 h-36 rounded-xl object-contain bg-white p-2 border border-slate-200 shrink-0"
                  />
                ) : (
                  <div className="w-36 h-36 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-xs text-slate-400 text-center p-3 shrink-0">
                    QR code not uploaded yet
                  </div>
                )}
                <div className="flex-1 min-w-0 w-full space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-blue-700 dark:text-blue-400">
                      USDT Wallet Address
                    </span>
                    <span className="font-semibold text-slate-700 dark:text-slate-300">
                      Network: {activeUsdtSetting.networkLabel || methodLabels[effectiveMethod]}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-3">
                    <span className="text-xs font-mono-num break-all flex-1">
                      {activeUsdtSetting.walletAddress}
                    </span>
                    <button
                      type="button"
                      onClick={() => void copyValue('usdt', activeUsdtSetting.walletAddress)}
                      className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
                    >
                      {copiedField === 'usdt' ? (
                        <Check className="w-4 h-4 text-emerald-500" />
                      ) : (
                        <Copy className="w-4 h-4 text-slate-400" />
                      )}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Payment Submission Form */}
            <form onSubmit={handleSubmitPayment} className="space-y-4">
              <div className="grid sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Amount
                  </label>
                  <input
                    type="text"
                    readOnly
                    value={formatCurrency(numericAmount)}
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-mono-num font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Payment Method
                  </label>
                  <input
                    type="text"
                    readOnly
                    value={methodLabels[effectiveMethod]}
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-medium"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium mb-1">
                  Transaction Hash / Payment Reference
                </label>
                <input
                  type="text"
                  value={txHash}
                  onChange={(e) => setTxHash(e.target.value)}
                  placeholder="Enter transaction hash or bank reference ID"
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div>
                <label className="block text-xs font-medium mb-1.5">
                  Upload Payment Receipt
                </label>
                <label className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/40 p-5 cursor-pointer hover:border-blue-500 transition-colors overflow-hidden">
                  <Upload className="w-6 h-6 text-slate-400 mb-2 shrink-0" />
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-300 max-w-full truncate text-center">
                    {receiptFile ? receiptFile.name : 'Tap to choose receipt image (JPG, PNG, WEBP)'}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleFileChange}
                    className="sr-only"
                  />
                </label>
                {receiptPreview && (
                  <img
                    src={receiptPreview}
                    alt="Selected payment receipt"
                    className="mt-3 h-36 rounded-xl object-contain border border-slate-200 dark:border-slate-700"
                  />
                )}
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[50px] rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition-colors disabled:opacity-60"
              >
                {submitting ? 'Submitting payment...' : 'Submit Payment'}
              </button>
              <p className="text-xs text-center text-slate-500 dark:text-slate-400">
                Your balance will be credited once an administrator verifies your payment.
              </p>
            </form>
          </div>
        )}

        {/* Step 3: Submitted Confirmation */}
        {step === 'submitted' && (
          <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 sm:p-8 text-center space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-7 h-7" />
            </div>
            <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
              Payment Submitted for Verification
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 max-w-md mx-auto">
              Your deposit request has been received with status <strong>Pending</strong>. Only verified payments are added to your available balance.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              {submittedReceiptTx && (
                <button
                  type="button"
                  onClick={() => setSelectedReceiptTx(submittedReceiptTx)}
                  className="min-h-[44px] px-5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-900 dark:text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors"
                >
                  <ReceiptText className="w-4 h-4" />
                  <span>View Receipt</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setStep('select')}
                className="min-h-[44px] px-6 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition-colors"
              >
                Make Another Deposit
              </button>
            </div>
          </div>
        )}

        {/* Recent Deposit Submissions */}
        <section className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Your Deposit Requests
            </h2>
          </div>
          {myDeposits.length === 0 ? (
            <p className="p-6 text-xs text-slate-500 dark:text-slate-400 text-center">
              No deposit submissions yet.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {myDeposits.map((dep) => {
                const receiptTx: TransactionRecord = {
                  id: `dep_${dep.id}`,
                  userId: dep.userId,
                  type: 'deposit',
                  title: `Deposit via ${methodLabels[dep.method]}`,
                  subtitle: dep.txHash ? `Ref: ${dep.txHash.slice(0, 24)}` : 'Deposit request',
                  amount: dep.amount,
                  direction: 'credit',
                  status: dep.status,
                  referenceId: dep.id,
                  createdAt: dep.createdAt,
                };
                return (
                  <button
                    key={dep.id}
                    type="button"
                    onClick={() => setSelectedReceiptTx(receiptTx)}
                    className="w-full text-left px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                        {methodLabels[dep.method]}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {formatTimestamp(dep.createdAt)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2.5 shrink-0">
                      <div className="text-right">
                        <p className="text-sm font-semibold font-mono-num text-emerald-600 dark:text-emerald-400">
                          +{formatCurrency(dep.amount)}
                        </p>
                        <div className="mt-0.5 flex justify-end">
                          <TransactionStatusBadge status={dep.status} compact />
                        </div>
                      </div>
                      <ReceiptText className="w-4 h-4 text-slate-400 shrink-0" />
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      </div>

      <TransactionReceiptModal
        transaction={selectedReceiptTx}
        onClose={() => setSelectedReceiptTx(null)}
      />
    </AppShell>
  );
}
