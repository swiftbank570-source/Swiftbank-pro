import React, { useEffect, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, Search } from 'lucide-react';
import { collection, limit, onSnapshot, orderBy, query, where } from 'firebase/firestore';
import { AppShell } from '../components/AppShell';
import { useAuth } from '../context/AuthContext';
import { formatCurrency, formatTimestamp, sortByCreatedDesc } from '../lib/crypto';
import { db, handleFirestoreError } from '../lib/firebase';
import { OperationType, type TransactionRecord } from '../types/banking';

export default function TransactionsPage() {
  const { user, authReady } = useAuth();
  const [transactions, setTransactions] = useState<TransactionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'deposit' | 'transfer' | 'card'>('all');
  const [search, setSearch] = useState('');

  useEffect(() => {
    if (!authReady || !user) return;
    const q = query(
      collection(db, 'transactions'),
      where('userId', '==', user.uid),
      limit(100),
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: TransactionRecord[] = [];
        snap.forEach((d) => list.push(d.data() as TransactionRecord));
        setTransactions(sortByCreatedDesc(list));
        setLoading(false);
      },
      (err) => {
        setLoading(false);
        handleFirestoreError(err, OperationType.LIST, 'transactions');
      },
    );
    return unsub;
  }, [authReady, user]);

  const filtered = transactions.filter((tx) => {
    if (filter === 'deposit' && tx.type !== 'deposit') return false;
    if (filter === 'transfer' && tx.type !== 'transfer_in' && tx.type !== 'transfer_out') return false;
    if (filter === 'card' && tx.type !== 'card_payment') return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      return (
        tx.title.toLowerCase().includes(q) ||
        (tx.subtitle || '').toLowerCase().includes(q) ||
        tx.status.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <AppShell title="Activity">
      <div className="space-y-5">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            Transaction History
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Review all deposits, transfers, and card activity on your account.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 sm:items-center justify-between">
          <div className="flex items-center gap-1 p-1 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-x-auto no-scrollbar">
            {[
              { id: 'all', label: 'All' },
              { id: 'deposit', label: 'Deposits' },
              { id: 'transfer', label: 'Transfers' },
              { id: 'card', label: 'Cards' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id as typeof filter)}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                  filter === tab.id
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search activity..."
              className="w-full min-h-[42px] pl-10 pr-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
        </div>

        <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
          {loading ? (
            <div className="p-6 space-y-3">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-14 rounded-xl bg-slate-100 dark:bg-slate-800 animate-pulse" />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
              No matching transactions found.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.map((tx) => {
                const isCredit = tx.direction === 'credit';
                return (
                  <div key={tx.id} className="px-4 sm:px-5 py-3.5 sm:py-4 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                          isCredit
                            ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {isCredit ? (
                          <ArrowDownLeft className="w-4 h-4" />
                        ) : (
                          <ArrowUpRight className="w-4 h-4" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                          {tx.title}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          {tx.subtitle ? `${tx.subtitle} · ` : ''}
                          {formatTimestamp(tx.createdAt)}
                        </p>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <p
                        className={`text-sm font-semibold font-mono-num ${
                          isCredit ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-900 dark:text-white'
                        }`}
                      >
                        {isCredit ? '+' : '-'}
                        {formatCurrency(tx.amount)}
                      </p>
                      <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mt-0.5">
                        {tx.status}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
