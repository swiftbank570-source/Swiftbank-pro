import React, { useEffect, useState } from 'react';
import { Check, Eye, X } from 'lucide-react';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
} from 'firebase/firestore';
import { AdminShell } from '../../components/AdminShell';
import { formatCurrency, formatTimestamp, generateId } from '../../lib/crypto';
import { db, handleFirestoreError } from '../../lib/firebase';
import { OperationType, type DepositRecord, type UserProfile } from '../../types/banking';

export default function AdminDepositsPage() {
  const [deposits, setDeposits] = useState<DepositRecord[]>([]);
  const [receiptModal, setReceiptModal] = useState<DepositRecord | null>(null);
  const [processingId, setProcessingId] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    const q = query(collection(db, 'deposits'), orderBy('createdAt', 'desc'), limit(150));
    const unsub = onSnapshot(
      q,
      (snap) => {
        setDeposits(snap.docs.map((d) => d.data() as DepositRecord));
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'deposits');
      },
    );
    return unsub;
  }, []);

  const handleDecision = async (dep: DepositRecord, approve: boolean) => {
    if (dep.status === 'Successful' || dep.status === 'Failed') return;
    setProcessingId(dep.id);
    setError('');
    try {
      await runTransaction(db, async (tx) => {
        const depRef = doc(db, 'deposits', dep.id);
        const userRef = doc(db, 'users', dep.userId);
        const txId = `dep_${dep.id}`;
        const txRef = doc(db, 'transactions', txId);

        // Execute all Firestore transaction reads before any writes
        const depSnap = await tx.get(depRef);
        if (!depSnap.exists()) throw new Error('Deposit record missing.');
        const liveDep = depSnap.data() as DepositRecord;
        if (liveDep.status === 'Successful' || liveDep.status === 'Failed') {
          throw new Error('This deposit has already been finalized.');
        }

        const userSnap = await tx.get(userRef);
        if (!userSnap.exists()) throw new Error('User record missing.');
        const liveUser = userSnap.data() as UserProfile;

        const txSnap = await tx.get(txRef);

        // Execute all Firestore transaction writes after all reads
        const nextStatus = approve ? 'Successful' : 'Failed';
        tx.update(depRef, {
          status: nextStatus,
          updatedAt: serverTimestamp(),
        });

        if (approve) {
          tx.update(userRef, {
            balance: Number((liveUser.balance + liveDep.amount).toFixed(2)),
            updatedAt: serverTimestamp(),
          });
        }

        if (txSnap.exists()) {
          tx.update(txRef, { status: nextStatus });
        } else {
          tx.set(txRef, {
            id: txId,
            userId: dep.userId,
            type: 'deposit',
            title: `Deposit (${dep.method})`,
            subtitle: approve ? 'Verified by admin' : 'Rejected by admin',
            amount: liveDep.amount,
            direction: 'credit',
            status: nextStatus,
            referenceId: dep.id,
            createdAt: serverTimestamp(),
          });
        }

        const notifId = generateId('ntf');
        tx.set(doc(db, 'notifications', notifId), {
          id: notifId,
          userId: dep.userId,
          title: approve ? 'Deposit Approved' : 'Deposit Rejected',
          message: (approve
            ? `Your deposit of ${formatCurrency(liveDep.amount)} has been verified and credited to your balance.`
            : `Your deposit request of ${formatCurrency(liveDep.amount)} could not be verified.`
          ).slice(0, 400),
          type: approve ? 'success' : 'warning',
          read: false,
          createdAt: serverTimestamp(),
        });
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action failed.');
    } finally {
      setProcessingId('');
    }
  };

  return (
    <AdminShell title="Deposits">
      <div className="space-y-5">
        {error && (
          <div className="rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 p-3 text-xs text-red-700 dark:text-red-300">
            {error}
          </div>
        )}

        {/* Mobile Deposit Cards */}
        <div className="md:hidden space-y-3">
          {deposits.length === 0 ? (
            <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-8 text-center text-sm text-slate-500">
              No deposit requests submitted yet.
            </div>
          ) : (
            deposits.map((dep) => (
              <div
                key={dep.id}
                className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-sm text-slate-900 dark:text-white truncate">
                      {dep.userName}
                    </p>
                    <p className="text-xs text-slate-500 truncate">{dep.userEmail}</p>
                    <p className="text-[11px] font-semibold uppercase text-blue-600 dark:text-blue-400 mt-1">
                      {dep.method}
                    </p>
                    <p className="text-xs font-mono-num text-slate-500 truncate">
                      {dep.txHash || 'No hash provided'}
                    </p>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      {formatTimestamp(dep.createdAt)}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-mono-num font-bold text-sm text-slate-900 dark:text-white">
                      {formatCurrency(dep.amount)}
                    </p>
                    <p className="text-xs font-semibold text-slate-500 mt-0.5">{dep.status}</p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  {dep.receiptUrl ? (
                    <button
                      type="button"
                      onClick={() => setReceiptModal(dep)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline py-1.5"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>View Receipt</span>
                    </button>
                  ) : (
                    <span className="text-xs text-slate-400">No receipt</span>
                  )}

                  {dep.status === 'Pending' || dep.status === 'Processing' ? (
                    <div className="flex items-center gap-2 ml-auto">
                      <button
                        type="button"
                        disabled={processingId === dep.id}
                        onClick={() => void handleDecision(dep, true)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold disabled:opacity-50"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Approve</span>
                      </button>
                      <button
                        type="button"
                        disabled={processingId === dep.id}
                        onClick={() => void handleDecision(dep, false)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold disabled:opacity-50"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>Reject</span>
                      </button>
                    </div>
                  ) : (
                    <span className="text-xs text-slate-400">Reviewed</span>
                  )}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Desktop Deposits Table */}
        <div className="hidden md:block rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[760px]">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500">
                <th className="py-3.5 px-5 font-medium">User</th>
                <th className="py-3.5 px-4 font-medium">Method & Hash</th>
                <th className="py-3.5 px-4 font-medium">Amount</th>
                <th className="py-3.5 px-4 font-medium">Receipt</th>
                <th className="py-3.5 px-4 font-medium">Status</th>
                <th className="py-3.5 px-5 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
              {deposits.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-500">
                    No deposit requests submitted yet.
                  </td>
                </tr>
              ) : (
                deposits.map((dep) => (
                  <tr key={dep.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="py-3.5 px-5">
                      <p className="font-semibold">{dep.userName}</p>
                      <p className="text-xs text-slate-500">{dep.userEmail}</p>
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="text-xs font-semibold uppercase">{dep.method}</p>
                      <p className="text-xs font-mono-num text-slate-500 truncate max-w-[180px]">
                        {dep.txHash || 'No hash provided'}
                      </p>
                      <p className="text-[11px] text-slate-400">{formatTimestamp(dep.createdAt)}</p>
                    </td>
                    <td className="py-3.5 px-4 font-mono-num font-semibold">
                      {formatCurrency(dep.amount)}
                    </td>
                    <td className="py-3.5 px-4">
                      {dep.receiptUrl ? (
                        <button
                          type="button"
                          onClick={() => setReceiptModal(dep)}
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>View Receipt</span>
                        </button>
                      ) : (
                        <span className="text-xs text-slate-400">None</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="text-xs font-semibold">{dep.status}</span>
                    </td>
                    <td className="py-3.5 px-5 text-right">
                      {dep.status === 'Pending' || dep.status === 'Processing' ? (
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            disabled={processingId === dep.id}
                            onClick={() => void handleDecision(dep, true)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold disabled:opacity-50"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>Approve</span>
                          </button>
                          <button
                            type="button"
                            disabled={processingId === dep.id}
                            onClick={() => void handleDecision(dep, false)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold disabled:opacity-50"
                          >
                            <X className="w-3.5 h-3.5" />
                            <span>Reject</span>
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">Reviewed</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {receiptModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="max-w-lg w-full rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-semibold">Payment Receipt · {receiptModal.userName}</h3>
              <button
                type="button"
                onClick={() => setReceiptModal(null)}
                className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {receiptModal.receiptUrl && (
              <img
                src={receiptModal.receiptUrl}
                alt="Deposit receipt"
                referrerPolicy="no-referrer"
                className="w-full max-h-[60vh] object-contain rounded-2xl bg-slate-100 dark:bg-slate-800"
              />
            )}
          </div>
        </div>
      )}
    </AdminShell>
  );
}
