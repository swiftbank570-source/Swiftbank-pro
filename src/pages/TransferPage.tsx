import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Bitcoin,
  Building2,
  CheckCircle2,
  CreditCard,
  Globe,
  ReceiptText,
  Send,
  Smartphone,
  Wallet,
} from 'lucide-react';
import {
  doc,
  getDoc,
  runTransaction,
  serverTimestamp,
} from 'firebase/firestore';
import { AppShell } from '../components/AppShell';
import { TransactionReceiptModal } from '../components/TransactionReceiptModal';
import { useAuth } from '../context/AuthContext';
import { formatCurrency, generateId, hashPin } from '../lib/crypto';
import { db } from '../lib/firebase';
import type {
  AccountLookup,
  SecurityReview,
  TransactionRecord,
  UserProfile,
} from '../types/banking';

type IntlOption = 'wire' | 'crypto' | 'paypal' | 'wise' | 'cashapp' | 'other';

export default function TransferPage() {
  const { user, profile } = useAuth();
  const [tab, setTab] = useState<'local' | 'international'>('local');

  // Local transfer state
  const [accountNumber, setAccountNumber] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [recipientLookup, setRecipientLookup] = useState<AccountLookup | null>(null);
  const [lookupError, setLookupError] = useState('');

  // International transfer state
  const [intlChannel, setIntlChannel] = useState<IntlOption>('wire');
  const [intlRecipientName, setIntlRecipientName] = useState('');
  const [intlTarget, setIntlTarget] = useState('');
  const [intlBankName, setIntlBankName] = useState('');
  const [intlSwift, setIntlSwift] = useState('');
  const [intlCountry, setIntlCountry] = useState('');
  const [intlNetwork, setIntlNetwork] = useState('USDT (TRC20)');
  const [intlProviderName, setIntlProviderName] = useState('');

  // Shared fields
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [pin, setPin] = useState('');

  // Submission & security states
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [securityWarning, setSecurityWarning] = useState<{
    title: string;
    message: string;
  } | null>(null);
  const [successInfo, setSuccessInfo] = useState<{
    amount: number;
    recipient: string;
    reference: string;
    isLocal: boolean;
    receiptTx: TransactionRecord;
  } | null>(null);
  const [receiptModalTx, setReceiptModalTx] = useState<TransactionRecord | null>(null);

  // Resolve local recipient automatically when 10 digits entered
  useEffect(() => {
    const clean = accountNumber.replace(/\D/g, '');
    setLookupError('');
    setRecipientLookup(null);

    if (clean.length !== 10) return;

    if (profile && clean === profile.accountNumber) {
      setLookupError('You cannot transfer to your own account number.');
      return;
    }

    let cancelled = false;
    setLookupLoading(true);
    getDoc(doc(db, 'accountLookup', clean))
      .then((snap) => {
        if (cancelled) return;
        if (snap.exists()) {
          setRecipientLookup(snap.data() as AccountLookup);
        } else {
          setLookupError('No Swift Bank account found with this account number.');
        }
      })
      .catch(() => {
        if (!cancelled) setLookupError('Unable to verify account number right now.');
      })
      .finally(() => {
        if (!cancelled) setLookupLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [accountNumber, profile]);

  const numericAmount = Number(amount);

  const resetMessages = () => {
    setError('');
    setSecurityWarning(null);
    setSuccessInfo(null);
  };

  const getIntlRecipientAccountLabel = (): string => {
    switch (intlChannel) {
      case 'wire':
        return intlTarget.trim();
      case 'crypto':
        return `${intlNetwork}: ${intlTarget.trim()}`;
      case 'paypal':
        return `PayPal: ${intlTarget.trim()}`;
      case 'wise':
        return `Wise: ${intlTarget.trim()}`;
      case 'cashapp':
        return `Cash App: ${intlTarget.trim()}`;
      case 'other':
        return `${intlProviderName.trim()}: ${intlTarget.trim()}`;
    }
  };

  const getIntlSummary = (): string => {
    if (intlChannel === 'wire') {
      return `${intlBankName.trim()} · SWIFT ${intlSwift.trim()} · ${intlCountry.trim()}`;
    }
    return getIntlRecipientAccountLabel();
  };

  const handleTransferSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !profile) return;
    resetMessages();

    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError('Please enter a valid transfer amount greater than $0.');
      return;
    }

    if (numericAmount > 1000000) {
      setError('Amount exceeds single-transfer maximum limit.');
      return;
    }

    if (numericAmount > profile.balance) {
      setError('Insufficient available balance for this transfer.');
      return;
    }

    if (pin.length !== 4 || !/^\d{4}$/.test(pin)) {
      setError('Please enter your 4-digit transaction PIN.');
      return;
    }

    if (tab === 'local') {
      if (!recipientLookup) {
        setError('Please enter a valid 10-digit Swift Bank recipient account number.');
        return;
      }
    } else {
      if (!intlRecipientName.trim() || !intlTarget.trim()) {
        setError('Please complete all required recipient details.');
        return;
      }
      if (intlChannel === 'wire' && (!intlBankName.trim() || !intlSwift.trim() || !intlCountry.trim())) {
        setError('Please enter Bank Name, SWIFT/BIC code, and Destination Country.');
        return;
      }
      if (intlChannel === 'other' && !intlProviderName.trim()) {
        setError('Please specify the payment service or provider name.');
        return;
      }
    }

    setSubmitting(true);
    try {
      // 1. Verify PIN
      const enteredPinHash = await hashPin(pin, user.uid);
      if (enteredPinHash !== profile.pinHash) {
        setError('Incorrect Transaction PIN. Please try again.');
        setSubmitting(false);
        return;
      }

      // 2. Check Account Restrictions & Security Review before submitting
      if (profile.accountStatus !== 'active') {
        setSecurityWarning({
          title: 'Account Transfer Restriction',
          message:
            profile.accountStatus === 'blocked'
              ? 'Your account is currently blocked from outgoing transfers. Please contact Swift Bank support.'
              : 'Outgoing transfers are temporarily restricted on your account. Please contact support for assistance.',
        });
        setSubmitting(false);
        return;
      }

      const secSnap = await getDoc(doc(db, 'securityReviews', user.uid));
      const nextTransferNum = (profile.transferCount || 0) + 1;

      if (secSnap.exists()) {
        const sec = secSnap.data() as SecurityReview;
        if (sec.isRestricted && nextTransferNum === sec.triggerTransferNumber) {
          // Keep user on transfer page, do not deduct money, show inline red warning from admin settings
          setSecurityWarning({
            title: sec.restrictionTitle || 'Transfer Security Review',
            message:
              sec.restrictionMessage ||
              'This transfer requires a security review before it can be completed. No funds were deducted.',
          });
          setSubmitting(false);
          return;
        }
      }

      // 3. Execute atomic Firestore transaction (anti-double-deduction)
      const transferId = generateId('trf');
      const senderTxId = `${transferId}_out`;
      const recipientTxId = `${transferId}_in`;
      const notifId = generateId('ntf');

      await runTransaction(db, async (tx) => {
        const senderRef = doc(db, 'users', user.uid);
        const senderSnap = await tx.get(senderRef);
        if (!senderSnap.exists()) {
          throw new Error('Your account record could not be loaded.');
        }
        const liveSender = senderSnap.data() as UserProfile;

        if (liveSender.accountStatus !== 'active') {
          throw new Error('ACCOUNT_RESTRICTED');
        }
        if (liveSender.balance < numericAmount) {
          throw new Error('Insufficient available balance.');
        }

        const liveNextNum = (liveSender.transferCount || 0) + 1;
        const secTxSnap = await tx.get(doc(db, 'securityReviews', user.uid));
        if (secTxSnap.exists()) {
          const secData = secTxSnap.data() as SecurityReview;
          if (secData.isRestricted && liveNextNum === secData.triggerTransferNumber) {
            throw new Error(`SECURITY_HOLD:${secData.restrictionTitle}::${secData.restrictionMessage}`);
          }
        }

        const transferRef = doc(db, 'transfers', transferId);
        const isLocal = tab === 'local';
        const recipientId = isLocal && recipientLookup ? recipientLookup.uid : '';
        const recipientDisplayName =
          isLocal && recipientLookup ? recipientLookup.fullName : intlRecipientName.trim();
        const recipientAcct =
          isLocal && recipientLookup
            ? recipientLookup.accountNumber
            : getIntlRecipientAccountLabel();

        let liveRecipient: UserProfile | null = null;
        if (isLocal && recipientId) {
          const recipientRef = doc(db, 'users', recipientId);
          const recipientSnap = await tx.get(recipientRef);
          if (!recipientSnap.exists()) {
            throw new Error('Recipient account no longer exists.');
          }
          liveRecipient = recipientSnap.data() as UserProfile;
        }

        // Write Transfer Doc
        tx.set(transferRef, {
          id: transferId,
          senderId: user.uid,
          senderName: liveSender.fullName,
          senderAccount: liveSender.accountNumber,
          ...(recipientId ? { recipientId } : {}),
          recipientName: recipientDisplayName.slice(0, 120),
          recipientAccount: recipientAcct.slice(0, 120),
          transferType: isLocal ? 'local' : 'international',
          channel: isLocal ? 'local' : intlChannel,
          amount: numericAmount,
          note: note.trim().slice(0, 300),
          detailsSummary: isLocal ? 'Swift Bank Local Transfer' : getIntlSummary().slice(0, 400),
          status: isLocal ? 'Successful' : 'Processing',
          transferNumber: liveNextNum,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        // Debit Sender
        tx.update(senderRef, {
          balance: Number((liveSender.balance - numericAmount).toFixed(2)),
          transferCount: liveNextNum,
          lastTransferId: transferId,
          updatedAt: serverTimestamp(),
        });

        // Credit Recipient if local
        if (isLocal && recipientId && liveRecipient) {
          tx.update(doc(db, 'users', recipientId), {
            balance: Number((liveRecipient.balance + numericAmount).toFixed(2)),
            lastTransferId: transferId,
            updatedAt: serverTimestamp(),
          });

          tx.set(doc(db, 'transactions', recipientTxId), {
            id: recipientTxId,
            userId: recipientId,
            type: 'transfer_in',
            title: `Received from ${liveSender.fullName}`,
            subtitle: note.trim() || `Account ${liveSender.accountNumber}`,
            amount: numericAmount,
            direction: 'credit',
            status: 'Successful',
            referenceId: transferId,
            createdAt: serverTimestamp(),
          });
        }

        // Sender Activity Entry
        tx.set(doc(db, 'transactions', senderTxId), {
          id: senderTxId,
          userId: user.uid,
          type: 'transfer_out',
          title: `Transfer to ${recipientDisplayName}`,
          subtitle: isLocal ? `Account ${recipientAcct}` : getIntlSummary().slice(0, 120),
          amount: numericAmount,
          direction: 'debit',
          status: isLocal ? 'Successful' : 'Processing',
          referenceId: transferId,
          createdAt: serverTimestamp(),
        });

        // Notification
        tx.set(doc(db, 'notifications', notifId), {
          id: notifId,
          userId: user.uid,
          title: isLocal ? 'Transfer Sent' : 'International Transfer Submitted',
          message: `${formatCurrency(numericAmount)} to ${recipientDisplayName} is ${isLocal ? 'completed' : 'processing'}.`,
          type: 'success',
          read: false,
          createdAt: serverTimestamp(),
        });
      });

      const resolvedRecipient =
        tab === 'local' && recipientLookup ? recipientLookup.fullName : intlRecipientName.trim();
      const resolvedSubtitle =
        tab === 'local' && recipientLookup
          ? `Account ${recipientLookup.accountNumber}`
          : getIntlSummary().slice(0, 120);

      setSuccessInfo({
        amount: numericAmount,
        recipient: resolvedRecipient,
        reference: transferId,
        isLocal: tab === 'local',
        receiptTx: {
          id: senderTxId,
          userId: user.uid,
          type: 'transfer_out',
          title: `Transfer to ${resolvedRecipient}`,
          subtitle: resolvedSubtitle,
          amount: numericAmount,
          direction: 'debit',
          status: tab === 'local' ? 'Successful' : 'Processing',
          referenceId: transferId,
        },
      });
      setAmount('');
      setNote('');
      setPin('');
      setAccountNumber('');
      setRecipientLookup(null);
      setIntlRecipientName('');
      setIntlTarget('');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to complete transfer.';
      if (msg.startsWith('SECURITY_HOLD:')) {
        const [, rest] = msg.split('SECURITY_HOLD:');
        const [title, body] = rest.split('::');
        setSecurityWarning({ title, message: body });
      } else if (msg === 'ACCOUNT_RESTRICTED') {
        setSecurityWarning({
          title: 'Account Transfer Restriction',
          message: 'Transfers are currently restricted on your account. No funds were deducted.',
        });
      } else {
        setError(msg);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const summaryRecipient =
    tab === 'local'
      ? recipientLookup?.fullName || 'Enter recipient account'
      : intlRecipientName.trim() || 'Enter recipient name';

  return (
    <AppShell title="Transfer">
      <div className="max-w-3xl mx-auto space-y-6">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            Send Money
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Available balance:{' '}
            <span className="font-semibold font-mono-num text-slate-900 dark:text-white">
              {formatCurrency(profile?.balance ?? 0)}
            </span>
          </p>
        </div>

        {/* Two Main Tabs */}
        <div className="grid grid-cols-2 gap-1.5 p-1.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={() => {
              setTab('local');
              resetMessages();
            }}
            className={`min-h-[44px] px-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors truncate ${
              tab === 'local'
                ? 'bg-blue-600 text-white'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Local Transfer
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('international');
              resetMessages();
            }}
            className={`min-h-[44px] px-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors truncate ${
              tab === 'international'
                ? 'bg-blue-600 text-white'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            International Transfer
          </button>
        </div>

        {successInfo && (
          <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              <div className="text-sm min-w-0 flex-1">
                <p className="font-semibold text-emerald-900 dark:text-emerald-200">
                  {successInfo.isLocal ? 'Transfer Completed' : 'International Transfer Submitted'}
                </p>
                <p className="text-emerald-800 dark:text-emerald-300 mt-0.5 break-words">
                  {formatCurrency(successInfo.amount)} to {successInfo.recipient} (Ref:{' '}
                  <span className="font-mono-num break-all">{successInfo.reference}</span>)
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setReceiptModalTx(successInfo.receiptTx)}
              className="min-h-[42px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 self-start sm:self-center"
            >
              <ReceiptText className="w-4 h-4 shrink-0" />
              <span>View Receipt</span>
            </button>
          </div>
        )}

        <form
          onSubmit={handleTransferSubmit}
          className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-7 space-y-5"
        >
          {tab === 'local' ? (
            <>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Recipient Account Number (10 digits)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={10}
                  value={accountNumber}
                  onChange={(e) => {
                    setAccountNumber(e.target.value.replace(/\D/g, ''));
                    resetMessages();
                  }}
                  placeholder="3012345678"
                  className="w-full min-h-[46px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-mono-num focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
                {lookupLoading && (
                  <p className="mt-1.5 text-xs text-slate-500">Checking account number...</p>
                )}
                {lookupError && (
                  <p className="mt-1.5 text-xs text-red-600 dark:text-red-400">{lookupError}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Recipient Name
                </label>
                <input
                  type="text"
                  readOnly
                  value={recipientLookup ? recipientLookup.fullName : ''}
                  placeholder="Automatically appears when a valid account number is entered"
                  className="w-full min-h-[46px] px-3.5 rounded-xl bg-slate-100 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-900 dark:text-white"
                />
              </div>
            </>
          ) : (
            <>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
                  Choose International Method
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {[
                    { id: 'wire', label: 'Wire Transfer', icon: Building2 },
                    { id: 'crypto', label: 'Cryptocurrency', icon: Bitcoin },
                    { id: 'paypal', label: 'PayPal', icon: Wallet },
                    { id: 'wise', label: 'Wise', icon: Globe },
                    { id: 'cashapp', label: 'Cash App', icon: Smartphone },
                    { id: 'other', label: 'More Options', icon: CreditCard },
                  ].map((opt) => {
                    const Icon = opt.icon;
                    const active = intlChannel === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setIntlChannel(opt.id as IntlOption);
                          resetMessages();
                        }}
                        className={`p-3 rounded-xl border text-left flex items-center gap-2.5 text-xs font-semibold transition-colors ${
                          active
                            ? 'bg-blue-50 dark:bg-blue-950/60 border-blue-600 text-blue-700 dark:text-blue-400'
                            : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        <Icon className="w-4 h-4 shrink-0" />
                        <span className="truncate">{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium mb-1">Recipient Full Name</label>
                <input
                  type="text"
                  required
                  value={intlRecipientName}
                  onChange={(e) => setIntlRecipientName(e.target.value)}
                  placeholder="Enter recipient's full name"
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              {intlChannel === 'wire' && (
                <div className="grid sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-medium mb-1">Bank Name</label>
                    <input
                      type="text"
                      required
                      value={intlBankName}
                      onChange={(e) => setIntlBankName(e.target.value)}
                      placeholder="e.g. Barclays Bank"
                      className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">IBAN / Account Number</label>
                    <input
                      type="text"
                      required
                      value={intlTarget}
                      onChange={(e) => setIntlTarget(e.target.value)}
                      placeholder="GB29 NWBK 6016 1331 9268 19"
                      className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-mono-num"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">SWIFT / BIC Code</label>
                    <input
                      type="text"
                      required
                      value={intlSwift}
                      onChange={(e) => setIntlSwift(e.target.value)}
                      placeholder="BARCGB22"
                      className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-mono-num"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Destination Country</label>
                    <input
                      type="text"
                      required
                      value={intlCountry}
                      onChange={(e) => setIntlCountry(e.target.value)}
                      placeholder="United Kingdom"
                      className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
                    />
                  </div>
                </div>
              )}

              {intlChannel === 'crypto' && (
                <div className="grid sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-medium mb-1">Network / Asset</label>
                    <select
                      value={intlNetwork}
                      onChange={(e) => setIntlNetwork(e.target.value)}
                      className="w-full min-h-[44px] px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
                    >
                      <option value="USDT (TRC20)">USDT (TRC20)</option>
                      <option value="USDT (ERC20)">USDT (ERC20)</option>
                      <option value="USDT (BEP20)">USDT (BEP20)</option>
                      <option value="Bitcoin (BTC)">Bitcoin (BTC)</option>
                      <option value="Ethereum (ETH)">Ethereum (ETH)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Wallet Address</label>
                    <input
                      type="text"
                      required
                      value={intlTarget}
                      onChange={(e) => setIntlTarget(e.target.value)}
                      placeholder="Paste destination wallet address"
                      className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-mono-num"
                    />
                  </div>
                </div>
              )}

              {(intlChannel === 'paypal' || intlChannel === 'wise') && (
                <div>
                  <label className="block text-xs font-medium mb-1">
                    {intlChannel === 'paypal' ? 'PayPal Email Address' : 'Wise Email or Account Tag'}
                  </label>
                  <input
                    type="text"
                    required
                    value={intlTarget}
                    onChange={(e) => setIntlTarget(e.target.value)}
                    placeholder="recipient@email.com"
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
                  />
                </div>
              )}

              {intlChannel === 'cashapp' && (
                <div>
                  <label className="block text-xs font-medium mb-1">Cash App $Cashtag</label>
                  <input
                    type="text"
                    required
                    value={intlTarget}
                    onChange={(e) => setIntlTarget(e.target.value)}
                    placeholder="$cashtag"
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
                  />
                </div>
              )}

              {intlChannel === 'other' && (
                <div className="grid sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-medium mb-1">Payment Provider / Service</label>
                    <input
                      type="text"
                      required
                      value={intlProviderName}
                      onChange={(e) => setIntlProviderName(e.target.value)}
                      placeholder="e.g. Revolut, Venmo, Zelle"
                      className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Account Handle / ID</label>
                    <input
                      type="text"
                      required
                      value={intlTarget}
                      onChange={(e) => setIntlTarget(e.target.value)}
                      placeholder="@username or email"
                      className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
                    />
                  </div>
                </div>
              )}
            </>
          )}

          {/* Amount, Note & PIN */}
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1.5">Amount (USD)</label>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-slate-400">
                  $
                </span>
                <input
                  type="number"
                  min="1"
                  step="0.01"
                  required
                  value={amount}
                  onChange={(e) => {
                    setAmount(e.target.value);
                    resetMessages();
                  }}
                  placeholder="0.00"
                  className="w-full min-h-[46px] pl-8 pr-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-mono-num font-semibold focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium mb-1.5">Transaction PIN (4 digits)</label>
              <input
                type="password"
                inputMode="numeric"
                maxLength={4}
                required
                value={pin}
                onChange={(e) => {
                  setPin(e.target.value.replace(/\D/g, ''));
                  resetMessages();
                }}
                placeholder="••••"
                className="w-full min-h-[46px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-mono-num tracking-[0.4em] focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium mb-1.5">Optional Note</label>
            <input
              type="text"
              maxLength={200}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="What is this transfer for?"
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          {/* Transfer Summary */}
          <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 p-4 space-y-2 text-xs sm:text-sm">
            <p className="font-semibold text-slate-900 dark:text-white">Transfer Summary</p>
            <div className="flex justify-between gap-3 text-slate-600 dark:text-slate-300">
              <span className="shrink-0">Recipient</span>
              <span className="font-medium text-slate-900 dark:text-white min-w-0 text-right truncate">
                {summaryRecipient}
              </span>
            </div>
            <div className="flex justify-between gap-3 text-slate-600 dark:text-slate-300">
              <span className="shrink-0">Transfer Type</span>
              <span className="font-medium text-slate-900 dark:text-white min-w-0 text-right truncate">
                {tab === 'local' ? 'Local Transfer' : `International (${intlChannel.toUpperCase()})`}
              </span>
            </div>
            <div className="flex justify-between gap-3 text-slate-600 dark:text-slate-300">
              <span className="shrink-0">Transfer Fee</span>
              <span className="font-mono-num font-medium text-emerald-600 dark:text-emerald-400 shrink-0">
                $0.00
              </span>
            </div>
            <div className="pt-2 border-t border-slate-200 dark:border-slate-700 flex justify-between gap-3 font-semibold text-slate-900 dark:text-white">
              <span className="shrink-0">Total Amount</span>
              <span className="font-mono-num shrink-0">
                {Number.isFinite(numericAmount) && numericAmount > 0 ? formatCurrency(numericAmount) : '$0.00'}
              </span>
            </div>
          </div>

          {/* Inline Red Security Warning Directly Below Transfer Summary */}
          {securityWarning && (
            <div
              role="alert"
              className="rounded-2xl bg-red-50 dark:bg-red-950/60 border border-red-300 dark:border-red-800 p-4 flex items-start gap-3"
            >
              <AlertCircle className="w-5 h-5 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold text-red-800 dark:text-red-200">
                  {securityWarning.title}
                </p>
                <p className="text-xs sm:text-sm text-red-700 dark:text-red-300 mt-1 leading-relaxed">
                  {securityWarning.message}
                </p>
              </div>
            </div>
          )}

          {error && (
            <div className="rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 p-3 text-xs text-red-700 dark:text-red-300">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-[50px] rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
          >
            <Send className="w-4 h-4" />
            <span>{submitting ? 'Verifying & Sending...' : 'Confirm Transfer'}</span>
          </button>
        </form>
      </div>

      <TransactionReceiptModal
        transaction={receiptModalTx}
        onClose={() => setReceiptModalTx(null)}
      />
    </AppShell>
  );
}
