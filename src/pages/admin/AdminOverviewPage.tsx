import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, DollarSign, Plus } from 'lucide-react';
import { collection, getDocs, limit, orderBy, query } from 'firebase/firestore';
import { AdminShell } from '../../components/AdminShell';
import { AddTransactionModal } from '../../components/admin/AdminAccountModals';
import { formatCurrency, formatTimestamp } from '../../lib/crypto';
import { db } from '../../lib/firebase';
import type {
  DepositRecord,
  TransactionRecord,
  TransferRecord,
  UserProfile,
} from '../../types/banking';

export default function AdminOverviewPage() {
  const [loading, setLoading] = useState(true);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [deposits, setDeposits] = useState<DepositRecord[]>([]);
  const [transfers, setTransfers] = useState<TransferRecord[]>([]);
  const [recentTx, setRecentTx] = useState<TransactionRecord[]>([]);
  const [txModalOpen, setTxModalOpen] = useState(false);
  const [toast, setToast] = useState('');

  const loadOverview = async () => {
    try {
      const [usersSnap, depositsSnap, transfersSnap, txSnap] = await Promise.all([
        getDocs(query(collection(db, 'users'), orderBy('createdAt', 'desc'), limit(200))),
        getDocs(query(collection(db, 'deposits'), orderBy('createdAt', 'desc'), limit(200))),
        getDocs(query(collection(db, 'transfers'), orderBy('createdAt', 'desc'), limit(200))),
        getDocs(query(collection(db, 'transactions'), orderBy('createdAt', 'desc'), limit(10))),
      ]);

      setUsers(usersSnap.docs.map((d) => d.data() as UserProfile));
      setDeposits(depositsSnap.docs.map((d) => d.data() as DepositRecord));
      setTransfers(transfersSnap.docs.map((d) => d.data() as TransferRecord));
      setRecentTx(txSnap.docs.map((d) => d.data() as TransactionRecord));
    } catch (err) {
      console.error('Admin overview load error:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadOverview();
  }, []);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 4000);
    void loadOverview();
  };

  const totalUsers = users.length;
  const activeUsers = users.filter((u) => u.accountStatus === 'active').length;
  const totalBalance = users.reduce((sum, u) => sum + (u.balance || 0), 0);
  const pendingDeposits = deposits.filter((d) => d.status === 'Pending').length;
  const pendingTransfers = transfers.filter(
    (t) => t.status === 'Pending' || t.status === 'Processing',
  ).length;

  const stats = [
    { label: 'Total Platform Balance', value: loading ? '—' : formatCurrency(totalBalance), to: '/admin/users' },
    { label: 'Total Customers', value: loading ? '—' : totalUsers, to: '/admin/users' },
    { label: 'Active Accounts', value: loading ? '—' : activeUsers, to: '/admin/users' },
    { label: 'Total Deposits', value: loading ? '—' : deposits.length, to: '/admin/deposits' },
    { label: 'Pending Deposits', value: loading ? '—' : pendingDeposits, to: '/admin/deposits' },
    { label: 'Total Transfers', value: loading ? '—' : transfers.length, to: '/admin/transfers' },
    { label: 'Pending Transfers', value: loading ? '—' : pendingTransfers, to: '/admin/transfers' },
    { label: 'Blocked Accounts', value: loading ? '—' : users.filter((u) => u.accountStatus === 'blocked').length, to: '/admin/users' },
  ];

  return (
    <AdminShell title="Overview">
      <div className="space-y-6">
        {toast && (
          <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-900 px-4 py-3 flex items-center gap-2.5 text-xs sm:text-sm font-medium text-emerald-800 dark:text-emerald-300">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{toast}</span>
          </div>
        )}

        {/* Quick Admin Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Manage customer balances, deposits, transfers, cards, and platform settings.
          </p>
          <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
            <Link
              to="/admin/users"
              className="flex-1 sm:flex-initial min-h-[42px] px-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-blue-500 text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
            >
              <DollarSign className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>Add / Adjust Balance</span>
            </Link>
            <button
              type="button"
              disabled={users.length === 0}
              onClick={() => setTxModalOpen(true)}
              className="flex-1 sm:flex-initial min-h-[42px] px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
            >
              <Plus className="w-4 h-4 shrink-0" />
              <span>Add Transaction</span>
            </button>
          </div>
        </div>

        {/* KPI Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
          {stats.map((s) => (
            <Link
              key={s.label}
              to={s.to}
              className="min-w-0 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-blue-500 p-4 sm:p-5 transition-colors"
            >
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{s.label}</p>
              <p className="mt-2 font-display text-lg sm:text-2xl font-bold font-mono-num text-slate-900 dark:text-white truncate">
                {s.value}
              </p>
            </Link>
          ))}
        </div>

        {/* Recent Users & Recent Transactions */}
        <div className="grid lg:grid-cols-2 gap-5 sm:gap-6">
          <section className="min-w-0 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h2 className="font-display text-base font-semibold">Recent Users</h2>
              <Link to="/admin/users" className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline">
                Manage All
              </Link>
            </div>
            {users.length === 0 ? (
              <p className="p-6 text-xs text-slate-500 text-center">No users registered yet.</p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {users.slice(0, 6).map((u) => (
                  <div key={u.uid} className="px-5 py-3.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold truncate">{u.fullName}</p>
                      <p className="text-xs text-slate-500 truncate">
                        {u.email} · {u.accountNumber}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-sm font-semibold font-mono-num">
                        {formatCurrency(u.balance)}
                      </p>
                      <p className="text-[11px] capitalize text-slate-500">{u.accountStatus}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="min-w-0 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-semibold">Recent Transactions</h2>
              <Link to="/admin/transfers" className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline shrink-0">
                View All
              </Link>
            </div>
            {recentTx.length === 0 ? (
              <p className="p-6 text-xs text-slate-500 text-center">No transactions recorded yet.</p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {recentTx.map((tx) => (
                  <div key={tx.id} className="px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold truncate">{tx.title}</p>
                      <p className="text-xs text-slate-500 truncate">
                        {formatTimestamp(tx.createdAt)}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p
                        className={`text-sm font-semibold font-mono-num ${
                          tx.direction === 'credit'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-slate-900 dark:text-white'
                        }`}
                      >
                        {tx.direction === 'credit' ? '+' : '-'}
                        {formatCurrency(tx.amount)}
                      </p>
                      <p className="text-[11px] text-slate-500">{tx.status}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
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
