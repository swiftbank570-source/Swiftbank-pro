import React, { useEffect, useState } from 'react';
import { CheckCircle2, Plus } from 'lucide-react';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore';
import { AdminShell } from '../../components/AdminShell';
import { AddTransactionModal } from '../../components/admin/AdminAccountModals';
import { formatCurrency, formatTimestamp } from '../../lib/crypto';
import { db } from '../../lib/firebase';
import type {
  TransactionRecord,
  TransferRecord,
  TxStatus,
  UserProfile,
} from '../../types/banking';

export default function AdminTransfersPage() {
  const [transfers, setTransfers] = useState<TransferRecord[]>([]);
  const [ledgerTx, setLedgerTx] = useState<TransactionRecord[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [viewMode, setViewMode] = useState<'transfers' | 'ledger'>('transfers');
  const [filterType, setFilterType] = useState<'all' | 'local' | 'international'>('all');
  const [updatingId, setUpdatingId] = useState('');
  const [txModalOpen, setTxModalOpen] = useState(false);
  const [toast, setToast] = useState('');

  useEffect(() => {
    const q = query(collection(db, 'transfers'), orderBy('createdAt', 'desc'), limit(150));
    const unsubTransfers = onSnapshot(
      q,
      (snap) => setTransfers(snap.docs.map((d) => d.data() as TransferRecord)),
      (err) => console.error('Admin transfers listener error:', err),
    );

    const txQ = query(collection(db, 'transactions'), orderBy('createdAt', 'desc'), limit(150));
    const unsubTx = onSnapshot(
      txQ,
      (snap) => setLedgerTx(snap.docs.map((d) => d.data() as TransactionRecord)),
      (err) => console.error('Admin ledger listener error:', err),
    );

    const usersQ = query(collection(db, 'users'), orderBy('createdAt', 'desc'), limit(200));
    const unsubUsers = onSnapshot(
      usersQ,
      (snap) => setUsers(snap.docs.map((d) => d.data() as UserProfile)),
      (err) => console.error('Admin users listener error:', err),
    );

    return () => {
      unsubTransfers();
      unsubTx();
      unsubUsers();
    };
  }, []);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 4000);
  };

  const handleStatusChange = async (trf: TransferRecord, nextStatus: TxStatus) => {
    setUpdatingId(trf.id);
    try {
      await updateDoc(doc(db, 'transfers', trf.id), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
      await updateDoc(doc(db, 'transactions', `${trf.id}_out`), {
        status: nextStatus,
      }).catch(() => undefined);
      showToast(`Transfer status set to ${nextStatus}.`);
    } finally {
      setUpdatingId('');
    }
  };

  const handleLedgerStatusChange = async (tx: TransactionRecord, nextStatus: TxStatus) => {
    setUpdatingId(tx.id);
    try {
      await updateDoc(doc(db, 'transactions', tx.id), {
        status: nextStatus,
      });
      showToast(`Transaction status updated to ${nextStatus}.`);
    } finally {
      setUpdatingId('');
    }
  };

  const userMap = new Map(users.map((u) => [u.uid, u]));
  const filteredTransfers = transfers.filter((t) =>
    filterType === 'all' ? true : t.transferType === filterType,
  );

  return (
    <AdminShell title="Transfers & Transactions">
      <div className="space-y-5">
        {toast && (
          <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-900 px-4 py-3 flex items-center gap-2.5 text-xs sm:text-sm font-medium text-emerald-800 dark:text-emerald-300">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{toast}</span>
          </div>
        )}

        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <div className="flex items-center gap-1 p-1 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 max-w-full overflow-x-auto no-scrollbar">
              <button
                type="button"
                onClick={() => setViewMode('transfers')}
                className={`px-3 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                  viewMode === 'transfers'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                User Transfers ({transfers.length})
              </button>
              <button
                type="button"
                onClick={() => setViewMode('ledger')}
                className={`px-3 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                  viewMode === 'ledger'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                All Transactions ({ledgerTx.length})
              </button>
            </div>

            {viewMode === 'transfers' && (
              <div className="flex items-center gap-1 p-1 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 max-w-full overflow-x-auto no-scrollbar">
                {[
                  { id: 'all', label: 'All' },
                  { id: 'local', label: 'Local' },
                  { id: 'international', label: 'International' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setFilterType(tab.id as typeof filterType)}
                    className={`px-3 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                      filterType === tab.id
                        ? 'bg-slate-900 dark:bg-slate-700 text-white'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            disabled={users.length === 0}
            onClick={() => setTxModalOpen(true)}
            className="min-h-[42px] px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-50 shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Add Transaction for Account</span>
          </button>
        </div>

        {viewMode === 'transfers' ? (
          <>
            {/* Mobile Transfers List */}
            <div className="md:hidden space-y-3">
              {filteredTransfers.length === 0 ? (
                <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-8 text-center text-sm text-slate-500">
                  No transfers recorded yet.
                </div>
              ) : (
                filteredTransfers.map((t) => (
                  <div
                    key={t.id}
                    className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <p className="text-[11px] font-semibold uppercase text-blue-600 dark:text-blue-400">
                          {t.transferType} · {t.channel}
                        </p>
                        <p className="font-semibold text-sm text-slate-900 dark:text-white truncate mt-0.5">
                          {t.senderName} → {t.recipientName}
                        </p>
                        <p className="text-xs text-slate-500 truncate">{t.recipientAccount}</p>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          {formatTimestamp(t.createdAt)}
                        </p>
                      </div>
                      <p className="font-mono-num font-bold text-sm text-slate-900 dark:text-white shrink-0">
                        {formatCurrency(t.amount)}
                      </p>
                    </div>
                    <div className="flex items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                      <span className="text-xs text-slate-500">Status</span>
                      <select
                        disabled={updatingId === t.id}
                        value={t.status}
                        onChange={(e) => void handleStatusChange(t, e.target.value as TxStatus)}
                        className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                      >
                        <option value="Successful">Successful</option>
                        <option value="Processing">Processing</option>
                        <option value="Pending">Pending</option>
                        <option value="Failed">Failed</option>
                      </select>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Desktop Transfers Table */}
            <div className="hidden md:block rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[760px]">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500">
                    <th className="py-3.5 px-5 font-medium">Type</th>
                    <th className="py-3.5 px-4 font-medium">Sender</th>
                    <th className="py-3.5 px-4 font-medium">Recipient</th>
                    <th className="py-3.5 px-4 font-medium">Amount</th>
                    <th className="py-3.5 px-4 font-medium">Date</th>
                    <th className="py-3.5 px-5 font-medium text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                  {filteredTransfers.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-slate-500">
                        No transfers recorded yet.
                      </td>
                    </tr>
                  ) : (
                    filteredTransfers.map((t) => (
                      <tr key={t.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="py-3.5 px-5">
                          <p className="text-xs font-semibold capitalize">{t.transferType}</p>
                          <p className="text-[11px] text-slate-500 uppercase">{t.channel}</p>
                        </td>
                        <td className="py-3.5 px-4">
                          <p className="font-semibold">{t.senderName}</p>
                          <p className="text-xs font-mono-num text-slate-500">{t.senderAccount}</p>
                        </td>
                        <td className="py-3.5 px-4">
                          <p className="font-semibold">{t.recipientName}</p>
                          <p className="text-xs text-slate-500 truncate max-w-[200px]">
                            {t.recipientAccount}
                          </p>
                        </td>
                        <td className="py-3.5 px-4 font-mono-num font-semibold">
                          {formatCurrency(t.amount)}
                        </td>
                        <td className="py-3.5 px-4 text-xs text-slate-500">
                          {formatTimestamp(t.createdAt)}
                        </td>
                        <td className="py-3.5 px-5 text-right">
                          <select
                            disabled={updatingId === t.id}
                            value={t.status}
                            onChange={(e) => void handleStatusChange(t, e.target.value as TxStatus)}
                            className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                          >
                            <option value="Successful">Successful</option>
                            <option value="Processing">Processing</option>
                            <option value="Pending">Pending</option>
                            <option value="Failed">Failed</option>
                          </select>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </>
        ) : (
          <>
            {/* Mobile Ledger Cards */}
            <div className="md:hidden space-y-3">
              {ledgerTx.length === 0 ? (
                <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-8 text-center text-sm text-slate-500">
                  No account transactions recorded yet.
                </div>
              ) : (
                ledgerTx.map((tx) => {
                  const owner = userMap.get(tx.userId);
                  return (
                    <div
                      key={tx.id}
                      className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <p className="font-semibold text-sm text-slate-900 dark:text-white truncate">
                            {tx.title}
                          </p>
                          <p className="text-xs text-slate-500 truncate">
                            {owner?.fullName || 'Customer'} · {owner?.accountNumber || tx.userId.slice(0, 10)}
                          </p>
                          {tx.subtitle && (
                            <p className="text-xs text-slate-500 truncate mt-0.5">{tx.subtitle}</p>
                          )}
                          <p className="text-[11px] text-slate-400 mt-0.5">
                            {formatTimestamp(tx.createdAt)}
                          </p>
                        </div>
                        <p
                          className={`font-mono-num font-bold text-sm shrink-0 ${
                            tx.direction === 'credit'
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-slate-900 dark:text-white'
                          }`}
                        >
                          {tx.direction === 'credit' ? '+' : '-'}
                          {formatCurrency(tx.amount)}
                        </p>
                      </div>
                      <div className="flex items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                        <span className="text-xs capitalize text-slate-500">
                          {tx.type.replace('_', ' ')}
                        </span>
                        <select
                          disabled={updatingId === tx.id}
                          value={tx.status}
                          onChange={(e) =>
                            void handleLedgerStatusChange(tx, e.target.value as TxStatus)
                          }
                          className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                        >
                          <option value="Successful">Successful</option>
                          <option value="Processing">Processing</option>
                          <option value="Pending">Pending</option>
                          <option value="Failed">Failed</option>
                        </select>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Desktop Ledger Table */}
            <div className="hidden md:block rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[780px]">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500">
                    <th className="py-3.5 px-5 font-medium">Account</th>
                    <th className="py-3.5 px-4 font-medium">Transaction</th>
                    <th className="py-3.5 px-4 font-medium">Type</th>
                    <th className="py-3.5 px-4 font-medium">Amount</th>
                    <th className="py-3.5 px-4 font-medium">Date</th>
                    <th className="py-3.5 px-5 font-medium text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                  {ledgerTx.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-slate-500">
                        No account transactions recorded yet.
                      </td>
                    </tr>
                  ) : (
                    ledgerTx.map((tx) => {
                      const owner = userMap.get(tx.userId);
                      return (
                        <tr key={tx.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                          <td className="py-3.5 px-5">
                            <p className="font-semibold">{owner?.fullName || 'Customer'}</p>
                            <p className="text-xs font-mono-num text-slate-500">
                              {owner?.accountNumber || tx.userId.slice(0, 10)}
                            </p>
                          </td>
                          <td className="py-3.5 px-4">
                            <p className="font-semibold">{tx.title}</p>
                            {tx.subtitle && (
                              <p className="text-xs text-slate-500 truncate max-w-[220px]">
                                {tx.subtitle}
                              </p>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-xs capitalize text-slate-600 dark:text-slate-400">
                            {tx.type.replace('_', ' ')}
                          </td>
                          <td
                            className={`py-3.5 px-4 font-mono-num font-semibold ${
                              tx.direction === 'credit'
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-slate-900 dark:text-white'
                            }`}
                          >
                            {tx.direction === 'credit' ? '+' : '-'}
                            {formatCurrency(tx.amount)}
                          </td>
                          <td className="py-3.5 px-4 text-xs text-slate-500">
                            {formatTimestamp(tx.createdAt)}
                          </td>
                          <td className="py-3.5 px-5 text-right">
                            <select
                              disabled={updatingId === tx.id}
                              value={tx.status}
                              onChange={(e) =>
                                void handleLedgerStatusChange(tx, e.target.value as TxStatus)
                              }
                              className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                            >
                              <option value="Successful">Successful</option>
                              <option value="Processing">Processing</option>
                              <option value="Pending">Pending</option>
                              <option value="Failed">Failed</option>
                            </select>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      <AddTransactionModal
        open={txModalOpen}
        users={users}
        onClose={() => setTxModalOpen(false)}
        onSuccess={showToast}
      />
    </AdminShell>
  );
}
