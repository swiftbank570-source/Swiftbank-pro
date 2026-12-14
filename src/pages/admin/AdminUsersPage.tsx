import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  DollarSign,
  Plus,
  Search,
  ShieldAlert,
} from 'lucide-react';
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
import {
  AddTransactionModal,
  AdjustBalanceModal,
} from '../../components/admin/AdminAccountModals';
import { formatCurrency } from '../../lib/crypto';
import { db } from '../../lib/firebase';
import type { AccountStatus, UserProfile } from '../../types/banking';

export default function AdminUsersPage() {
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [search, setSearch] = useState('');
  const [updatingId, setUpdatingId] = useState('');
  const [balanceUser, setBalanceUser] = useState<UserProfile | null>(null);
  const [txModalOpen, setTxModalOpen] = useState(false);
  const [txInitialUser, setTxInitialUser] = useState<UserProfile | null>(null);
  const [toast, setToast] = useState('');

  useEffect(() => {
    const q = query(collection(db, 'users'), orderBy('createdAt', 'desc'), limit(200));
    const unsub = onSnapshot(
      q,
      (snap) => {
        setUsers(snap.docs.map((d) => d.data() as UserProfile));
      },
      (err) => {
        console.error('Admin users listener error:', err);
      },
    );
    return unsub;
  }, []);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 4000);
  };

  const updateStatus = async (uid: string, accountStatus: AccountStatus) => {
    setUpdatingId(uid);
    try {
      await updateDoc(doc(db, 'users', uid), {
        accountStatus,
        updatedAt: serverTimestamp(),
      });
      showToast(`Updated account status to ${accountStatus}.`);
    } finally {
      setUpdatingId('');
    }
  };

  const filtered = useMemo(() => {
    if (!search.trim()) return users;
    const q = search.trim().toLowerCase();
    return users.filter(
      (u) =>
        u.fullName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.accountNumber.includes(q),
    );
  }, [users, search]);

  const totalFunds = useMemo(
    () => users.reduce((sum, u) => sum + (u.balance || 0), 0),
    [users],
  );
  const activeCount = useMemo(
    () => users.filter((u) => u.accountStatus === 'active').length,
    [users],
  );

  return (
    <AdminShell title="Users & Accounts">
      <div className="space-y-5">
        {toast && (
          <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-900 px-4 py-3 flex items-center gap-2.5 text-xs sm:text-sm font-medium text-emerald-800 dark:text-emerald-300">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{toast}</span>
          </div>
        )}

        {/* Top Summary Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
            <p className="text-xs text-slate-500 dark:text-slate-400">Registered Accounts</p>
            <p className="mt-1 font-display text-2xl font-bold font-mono-num text-slate-900 dark:text-white">
              {users.length}
            </p>
          </div>
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
            <p className="text-xs text-slate-500 dark:text-slate-400">Active Accounts</p>
            <p className="mt-1 font-display text-2xl font-bold font-mono-num text-emerald-600 dark:text-emerald-400">
              {activeCount}
            </p>
          </div>
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
            <p className="text-xs text-slate-500 dark:text-slate-400">Total Customer Balances</p>
            <p className="mt-1 font-display text-2xl font-bold font-mono-num text-slate-900 dark:text-white">
              {formatCurrency(totalFunds)}
            </p>
          </div>
        </div>

        {/* Search & Primary Action Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, email, or account number..."
              className="w-full min-h-[44px] pl-10 pr-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-sm"
            />
          </div>

          <button
            type="button"
            disabled={users.length === 0}
            onClick={() => {
              setTxInitialUser(null);
              setTxModalOpen(true);
            }}
            className="min-h-[44px] px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
          >
            <Plus className="w-4 h-4" />
            <span>Add Transaction</span>
          </button>
        </div>

        {/* Users Table */}
        <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[820px]">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500">
                <th className="py-3.5 px-5 font-medium">Customer</th>
                <th className="py-3.5 px-4 font-medium">Account No.</th>
                <th className="py-3.5 px-4 font-medium">Country</th>
                <th className="py-3.5 px-4 font-medium">Balance</th>
                <th className="py-3.5 px-4 font-medium">Status</th>
                <th className="py-3.5 px-5 font-medium text-right">Account Controls</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-500">
                    No matching users found.
                  </td>
                </tr>
              ) : (
                filtered.map((u) => (
                  <tr key={u.uid} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="py-3.5 px-5">
                      <p className="font-semibold text-slate-900 dark:text-white">{u.fullName}</p>
                      <p className="text-xs text-slate-500">{u.email}</p>
                    </td>
                    <td className="py-3.5 px-4 font-mono-num text-xs text-slate-700 dark:text-slate-300">
                      {u.accountNumber}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-600 dark:text-slate-400">
                      {u.country}
                    </td>
                    <td className="py-3.5 px-4 font-mono-num font-semibold text-slate-900 dark:text-white">
                      {formatCurrency(u.balance)}
                    </td>
                    <td className="py-3.5 px-4">
                      <select
                        disabled={updatingId === u.uid}
                        value={u.accountStatus}
                        onChange={(e) => void updateStatus(u.uid, e.target.value as AccountStatus)}
                        className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold capitalize"
                      >
                        <option value="active">Active</option>
                        <option value="restricted">Restricted</option>
                        <option value="blocked">Blocked</option>
                      </select>
                    </td>
                    <td className="py-3.5 px-5 text-right">
                      <div className="inline-flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setBalanceUser(u)}
                          className="px-2.5 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 text-emerald-700 dark:text-emerald-400 text-xs font-semibold inline-flex items-center gap-1 transition-colors whitespace-nowrap"
                        >
                          <DollarSign className="w-3.5 h-3.5" />
                          <span>Balance</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setTxInitialUser(u);
                            setTxModalOpen(true);
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-blue-50 dark:bg-blue-950/50 hover:bg-blue-100 dark:hover:bg-blue-900/60 text-blue-700 dark:text-blue-400 text-xs font-semibold inline-flex items-center gap-1 transition-colors whitespace-nowrap"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Add Tx</span>
                        </button>

                        <Link
                          to={`/admin/security?user=${u.uid}`}
                          className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold inline-flex items-center gap-1 transition-colors whitespace-nowrap"
                        >
                          <ShieldAlert className="w-3.5 h-3.5" />
                          <span>Security</span>
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <AdjustBalanceModal
        user={balanceUser}
        onClose={() => setBalanceUser(null)}
        onSuccess={showToast}
      />

      <AddTransactionModal
        open={txModalOpen}
        users={users}
        initialUser={txInitialUser}
        onClose={() => setTxModalOpen(false)}
        onSuccess={showToast}
      />
    </AdminShell>
  );
}
