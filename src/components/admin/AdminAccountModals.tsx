import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Calendar,
  DollarSign,
  Plus,
  Search,
  X,
} from 'lucide-react';
import {
  doc,
  runTransaction,
  serverTimestamp,
  Timestamp,
} from 'firebase/firestore';
import { formatCurrency, generateId } from '../../lib/crypto';
import { db } from '../../lib/firebase';
import type { TransactionRecord, TxStatus, UserProfile } from '../../types/banking';

interface AdjustBalanceModalProps {
  user: UserProfile | null;
  onClose: () => void;
  onSuccess?: (message: string) => void;
}

export function AdjustBalanceModal({ user, onClose, onSuccess }: AdjustBalanceModalProps) {
  const [mode, setMode] = useState<'credit' | 'debit'>('credit');
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const [recordLedger, setRecordLedger] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (user) {
      setMode('credit');
      setAmount('');
      setReason('');
      setRecordLedger(true);
      setError('');
    }
  }, [user?.uid]);

  if (!user) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const num = Number(amount);
    if (!Number.isFinite(num) || num <= 0) {
      setError('Enter a valid amount greater than 0.');
      return;
    }

    setSaving(true);
    try {
      const cleanNote = reason.trim().slice(0, 120);
      await runTransaction(db, async (tx) => {
        const userRef = doc(db, 'users', user.uid);
        const snap = await tx.get(userRef);
        if (!snap.exists()) {
          throw new Error('Customer account not found.');
        }
        const current = snap.data() as UserProfile;
        const delta = mode === 'credit' ? num : -num;
        const nextBalance = Number((current.balance + delta).toFixed(2));
        if (nextBalance < 0) {
          throw new Error('Insufficient customer balance for this deduction.');
        }

        tx.update(userRef, {
          balance: nextBalance,
          updatedAt: serverTimestamp(),
        });

        if (recordLedger) {
          const txId = generateId('tx');
          tx.set(doc(db, 'transactions', txId), {
            id: txId,
            userId: user.uid,
            type: mode === 'credit' ? 'deposit' : 'transfer_out',
            title:
              cleanNote ||
              (mode === 'credit' ? 'Account Credit' : 'Account Balance Adjustment'),
            subtitle:
              mode === 'credit'
                ? 'Added to your account balance'
                : 'Deducted from your account balance',
            amount: num,
            direction: mode,
            status: 'Successful',
            createdAt: serverTimestamp(),
          });

          const notifId = generateId('ntf');
          tx.set(doc(db, 'notifications', notifId), {
            id: notifId,
            userId: user.uid,
            title: mode === 'credit' ? 'Balance Credited' : 'Balance Updated',
            message: `${formatCurrency(num)} was ${
              mode === 'credit' ? 'added to' : 'deducted from'
            } your account (${cleanNote || 'Account update'}).`.slice(0, 400),
            type: mode === 'credit' ? 'success' : 'info',
            read: false,
            createdAt: serverTimestamp(),
          });
        }
      });

      onSuccess?.(
        `${mode === 'credit' ? 'Added' : 'Deducted'} ${formatCurrency(num)} ${
          mode === 'credit' ? 'to' : 'from'
        } ${user.fullName}'s account.`,
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update balance.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3.5 sm:p-4 bg-slate-950/60 backdrop-blur-xs">
      <div className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl">
        <div className="px-4 sm:px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="min-w-0 flex-1">
            <h2 className="font-display text-base sm:text-lg font-bold text-slate-900 dark:text-white truncate">
              Add or Adjust Balance
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
              {user.fullName} · {user.accountNumber}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="shrink-0 w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-4">
          <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 p-3.5 flex items-center justify-between">
            <span className="text-xs text-slate-500 dark:text-slate-400">Current Balance</span>
            <span className="font-display text-lg font-bold font-mono-num text-slate-900 dark:text-white">
              {formatCurrency(user.balance)}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setMode('credit')}
              className={`min-h-[40px] rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                mode === 'credit'
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <ArrowDownLeft className="w-4 h-4" />
              <span>Add Funds (+)</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('debit')}
              className={`min-h-[40px] rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                mode === 'debit'
                  ? 'bg-slate-900 dark:bg-slate-950 text-white'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <ArrowUpRight className="w-4 h-4" />
              <span>Deduct Funds (-)</span>
            </button>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Amount (USD)
            </label>
            <div className="relative">
              <DollarSign className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                className="w-full min-h-[44px] pl-9 pr-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-mono-num"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Description / Title (shown in activity)
            </label>
            <input
              type="text"
              maxLength={120}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={mode === 'credit' ? 'e.g. Direct Deposit Credit' : 'e.g. Fee Adjustment'}
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
            />
          </div>

          <label className="flex items-center gap-2.5 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={recordLedger}
              onChange={(e) => setRecordLedger(e.target.checked)}
              className="rounded border-slate-300"
            />
            <span>Add matching entry to transaction history & notify customer</span>
          </label>

          {error && (
            <div className="rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-900 p-3 text-xs text-red-700 dark:text-red-300">
              {error}
            </div>
          )}

          <div className="flex items-center gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 min-h-[44px] rounded-xl bg-slate-100 dark:bg-slate-800 text-sm font-semibold text-slate-700 dark:text-slate-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex-1 min-h-[44px] rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold disabled:opacity-60"
            >
              {saving ? 'Updating...' : mode === 'credit' ? 'Add Balance' : 'Deduct Balance'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface AddTransactionModalProps {
  open: boolean;
  users: UserProfile[];
  initialUser?: UserProfile | null;
  onClose: () => void;
  onSuccess?: (message: string) => void;
}

export function AddTransactionModal({
  open,
  users,
  initialUser,
  onClose,
  onSuccess,
}: AddTransactionModalProps) {
  const [userSearch, setUserSearch] = useState('');
  const [selectedUid, setSelectedUid] = useState('');
  const [txType, setTxType] = useState<TransactionRecord['type']>('deposit');
  const [direction, setDirection] = useState<'credit' | 'debit'>('credit');
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [amount, setAmount] = useState('');
  const [status, setStatus] = useState<TxStatus>('Successful');
  const [customDate, setCustomDate] = useState('');
  const [applyBalance, setApplyBalance] = useState(true);
  const [sendNotification, setSendNotification] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setUserSearch('');
    setSelectedUid(initialUser?.uid || users[0]?.uid || '');
    setTxType('deposit');
    setDirection('credit');
    setTitle('');
    setSubtitle('');
    setAmount('');
    setStatus('Successful');
    setCustomDate('');
    setApplyBalance(true);
    setSendNotification(true);
    setError('');
  }, [open, initialUser?.uid]);

  const filteredUsers = useMemo(() => {
    if (!userSearch.trim()) return users;
    const q = userSearch.trim().toLowerCase();
    return users.filter(
      (u) =>
        u.fullName.toLowerCase().includes(q) ||
        u.accountNumber.includes(q) ||
        u.email.toLowerCase().includes(q),
    );
  }, [users, userSearch]);

  const selectedUser = useMemo(
    () => users.find((u) => u.uid === selectedUid) || null,
    [users, selectedUid],
  );

  if (!open) return null;

  const handleTypeChange = (nextType: TransactionRecord['type']) => {
    setTxType(nextType);
    if (nextType === 'deposit' || nextType === 'transfer_in') {
      setDirection('credit');
    } else {
      setDirection('debit');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!selectedUser) {
      setError('Please select a customer account.');
      return;
    }
    const cleanTitle = title.trim().slice(0, 120);
    if (!cleanTitle) {
      setError('Please enter a transaction title.');
      return;
    }
    const num = Number(amount);
    if (!Number.isFinite(num) || num <= 0) {
      setError('Please enter a valid amount greater than 0.');
      return;
    }

    let createdAtValue: ReturnType<typeof serverTimestamp> | Timestamp = serverTimestamp();
    if (customDate) {
      const parsed = new Date(customDate);
      if (Number.isNaN(parsed.getTime())) {
        setError('Please enter a valid date and time.');
        return;
      }
      createdAtValue = Timestamp.fromDate(parsed);
    }

    setSaving(true);
    try {
      const cleanSubtitle = subtitle.trim().slice(0, 200);
      await runTransaction(db, async (tx) => {
        const userRef = doc(db, 'users', selectedUser.uid);
        const snap = await tx.get(userRef);
        if (!snap.exists()) {
          throw new Error('Selected account was not found.');
        }
        const current = snap.data() as UserProfile;

        if (applyBalance && status === 'Successful') {
          const delta = direction === 'credit' ? num : -num;
          const nextBalance = Number((current.balance + delta).toFixed(2));
          if (nextBalance < 0) {
            throw new Error(
              `Insufficient balance (${formatCurrency(current.balance)}) for a debit of ${formatCurrency(num)}.`,
            );
          }
          tx.update(userRef, {
            balance: nextBalance,
            updatedAt: serverTimestamp(),
          });
        }

        const txId = generateId('tx');
        const payload: Record<string, unknown> = {
          id: txId,
          userId: selectedUser.uid,
          type: txType,
          title: cleanTitle,
          amount: num,
          direction,
          status,
          createdAt: createdAtValue,
        };
        if (cleanSubtitle) {
          payload.subtitle = cleanSubtitle;
        }
        tx.set(doc(db, 'transactions', txId), payload);

        if (sendNotification) {
          const notifId = generateId('ntf');
          tx.set(doc(db, 'notifications', notifId), {
            id: notifId,
            userId: selectedUser.uid,
            title: cleanTitle,
            message: `${direction === 'credit' ? '+' : '-'}${formatCurrency(num)} · ${status}${
              cleanSubtitle ? ` (${cleanSubtitle})` : ''
            }`.slice(0, 400),
            type: status === 'Successful' ? 'success' : status === 'Failed' ? 'warning' : 'info',
            read: false,
            createdAt: serverTimestamp(),
          });
        }
      });

      onSuccess?.(
        `Transaction "${cleanTitle}" (${formatCurrency(num)}) added for ${selectedUser.fullName}.`,
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to add transaction.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3.5 sm:p-4 bg-slate-950/60 backdrop-blur-xs">
      <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl">
        <div className="px-4 sm:px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="min-w-0 flex-1">
            <h2 className="font-display text-base sm:text-lg font-bold text-slate-900 dark:text-white truncate">
              Add Transaction for Account
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Create a custom deposit, transfer, or card entry for any customer account.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="shrink-0 w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-4">
          {/* Customer Selection */}
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Select Account
            </label>
            {!initialUser && users.length > 5 && (
              <div className="relative mb-2">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="Filter by name or account number..."
                  className="w-full min-h-[38px] pl-8 pr-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                />
              </div>
            )}
            <select
              required
              value={selectedUid}
              onChange={(e) => setSelectedUid(e.target.value)}
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
            >
              {filteredUsers.map((u) => (
                <option key={u.uid} value={u.uid}>
                  {u.fullName} · {u.accountNumber} ({formatCurrency(u.balance)})
                </option>
              ))}
            </select>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Transaction Type
              </label>
              <select
                value={txType}
                onChange={(e) => handleTypeChange(e.target.value as TransactionRecord['type'])}
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
              >
                <option value="deposit">Deposit</option>
                <option value="transfer_in">Incoming Transfer</option>
                <option value="transfer_out">Outgoing Transfer</option>
                <option value="card_payment">Card Payment</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Direction
              </label>
              <select
                value={direction}
                onChange={(e) => setDirection(e.target.value as 'credit' | 'debit')}
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
              >
                <option value="credit">Credit (+ Money In)</option>
                <option value="debit">Debit (- Money Out)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Transaction Title
            </label>
            <input
              type="text"
              required
              maxLength={120}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Wire Deposit from JPMorgan Chase"
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Details / Subtitle (optional)
            </label>
            <input
              type="text"
              maxLength={200}
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
              placeholder="e.g. Ref #SW-20941 · Verified Settlement"
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
            />
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Amount (USD)
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-mono-num"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as TxStatus)}
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
              >
                <option value="Successful">Successful</option>
                <option value="Pending">Pending</option>
                <option value="Processing">Processing</option>
                <option value="Failed">Failed</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Transaction Date & Time (optional — leave blank for now)
            </label>
            <div className="relative">
              <Calendar className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="datetime-local"
                value={customDate}
                onChange={(e) => setCustomDate(e.target.value)}
                className="w-full min-h-[44px] pl-10 pr-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
              />
            </div>
          </div>

          <div className="space-y-2 pt-1">
            {status === 'Successful' && (
              <label className="flex items-center gap-2.5 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={applyBalance}
                  onChange={(e) => setApplyBalance(e.target.checked)}
                  className="rounded border-slate-300"
                />
                <span>
                  Also {direction === 'credit' ? 'add to' : 'deduct from'} customer balance automatically
                </span>
              </label>
            )}

            <label className="flex items-center gap-2.5 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={sendNotification}
                onChange={(e) => setSendNotification(e.target.checked)}
                className="rounded border-slate-300"
              />
              <span>Send notification alert to customer</span>
            </label>
          </div>

          {error && (
            <div className="rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-900 p-3 text-xs text-red-700 dark:text-red-300">
              {error}
            </div>
          )}

          <div className="flex items-center gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 min-h-[44px] rounded-xl bg-slate-100 dark:bg-slate-800 text-sm font-semibold text-slate-700 dark:text-slate-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex-1 min-h-[44px] rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold flex items-center justify-center gap-1.5 disabled:opacity-60"
            >
              <Plus className="w-4 h-4" />
              <span>{saving ? 'Adding...' : 'Add Transaction'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
