import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Download,
  FileSpreadsheet,
  ReceiptText,
  Search,
} from 'lucide-react';
import { collection, limit, onSnapshot, query, where } from 'firebase/firestore';
import { AppShell } from '../components/AppShell';
import { TransactionReceiptModal } from '../components/TransactionReceiptModal';
import { TransactionStatusBadge } from '../components/TransactionStatusBadge';
import { useAuth } from '../context/AuthContext';
import { useSettings } from '../context/SettingsContext';
import { formatCurrency, formatTimestamp, sortByCreatedDesc } from '../lib/crypto';
import { db, handleFirestoreError } from '../lib/firebase';
import {
  downloadReceiptPng,
  exportTransactionsCsv,
  fetchReceiptEnrichment,
  getDateGroupLabel,
  getReceiptReference,
} from '../lib/receipt';
import { OperationType, type TransactionRecord, type TxStatus } from '../types/banking';

export default function TransactionsPage() {
  const { user, profile, authReady } = useAuth();
  const { landing } = useSettings();
  const [transactions, setTransactions] = useState<TransactionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'deposit' | 'transfer' | 'card'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | TxStatus>('all');
  const [search, setSearch] = useState('');
  const [selectedTx, setSelectedTx] = useState<TransactionRecord | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  useEffect(() => {
    if (!authReady || !user) return;
    const q = query(
      collection(db, 'transactions'),
      where('userId', '==', user.uid),
      limit(150),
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

  const filtered = useMemo(() => {
    return transactions.filter((tx) => {
      if (filter === 'deposit' && tx.type !== 'deposit') return false;
      if (filter === 'transfer' && tx.type !== 'transfer_in' && tx.type !== 'transfer_out') return false;
      if (filter === 'card' && tx.type !== 'card_payment') return false;
      if (statusFilter !== 'all' && tx.status !== statusFilter) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        return (
          tx.title.toLowerCase().includes(q) ||
          (tx.subtitle || '').toLowerCase().includes(q) ||
          tx.status.toLowerCase().includes(q) ||
          (tx.referenceId || tx.id).toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [transactions, filter, statusFilter, search]);

  const summary = useMemo(() => {
    let totalIn = 0;
    let totalOut = 0;
    for (const tx of filtered) {
      if (tx.status === 'Failed') continue;
      if (tx.direction === 'credit') totalIn += tx.amount;
      else totalOut += tx.amount;
    }
    return { totalIn, totalOut, count: filtered.length };
  }, [filtered]);

  const grouped = useMemo(() => {
    const groups: { label: string; items: TransactionRecord[] }[] = [];
    for (const tx of filtered) {
      const label = getDateGroupLabel(tx.createdAt);
      const last = groups[groups.length - 1];
      if (last && last.label === label) {
        last.items.push(tx);
      } else {
        groups.push({ label, items: [tx] });
      }
    }
    return groups;
  }, [filtered]);

  const handleQuickDownload = async (e: React.MouseEvent, tx: TransactionRecord) => {
    e.stopPropagation();
    setDownloadingId(tx.id);
    try {
      const enrichment = await fetchReceiptEnrichment(tx);
      await downloadReceiptPng(tx, profile, enrichment, landing);
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <AppShell title="Activity">
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div className="min-w-0">
            <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
              Transaction History
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
              Tap any transaction to view or download its banking receipt.
            </p>
          </div>

          <button
            type="button"
            disabled={filtered.length === 0}
            onClick={() => exportTransactionsCsv(filtered, profile?.accountNumber)}
            className="min-h-[42px] px-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-blue-500 text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-50 whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            <FileSpreadsheet className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
            <span>Download Statement (CSV)</span>
          </button>
        </div>

        {/* Clean Statement Summary Bar */}
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 grid grid-cols-3 divide-x divide-slate-200 dark:divide-slate-800">
          <div className="p-3.5 sm:px-5 sm:py-4 min-w-0">
            <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 truncate">
              Money In
            </p>
            <p className="mt-1 font-display text-sm sm:text-lg font-bold font-mono-num text-emerald-600 dark:text-emerald-400 truncate">
              +{formatCurrency(summary.totalIn)}
            </p>
          </div>
          <div className="p-3.5 sm:px-5 sm:py-4 min-w-0">
            <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 truncate">
              Money Out
            </p>
            <p className="mt-1 font-display text-sm sm:text-lg font-bold font-mono-num text-slate-900 dark:text-white truncate">
              -{formatCurrency(summary.totalOut)}
            </p>
          </div>
          <div className="p-3.5 sm:px-5 sm:py-4 min-w-0">
            <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 truncate">
              Transactions
            </p>
            <p className="mt-1 font-display text-sm sm:text-lg font-bold font-mono-num text-slate-900 dark:text-white truncate">
              {summary.count}
            </p>
          </div>
        </div>

        {/* Filter Controls */}
        <div className="flex flex-col lg:flex-row gap-3 lg:items-center justify-between">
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
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  filter === tab.id
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5 sm:items-center">
            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | TxStatus)}
              className="min-h-[42px] px-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              <option value="all">All Statuses</option>
              <option value="Successful">Successful</option>
              <option value="Pending">Pending</option>
              <option value="Processing">Processing</option>
              <option value="Failed">Failed</option>
            </select>

            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search title or reference..."
                className="w-full min-h-[42px] pl-10 pr-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
          </div>
        </div>

        {/* Grouped Banking Ledger */}
        <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
          {loading ? (
            <div className="p-6 space-y-3">
              {[1, 2, 3, 4].map((i) => (
                <div
                  key={i}
                  className="h-16 rounded-xl bg-slate-100 dark:bg-slate-800 animate-pulse"
                />
              ))}
            </div>
          ) : grouped.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                No matching transactions found
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Try clearing your search or selecting a different filter.
              </p>
            </div>
          ) : (
            <div>
              {grouped.map((group) => (
                <div key={group.label}>
                  <div className="px-4 sm:px-6 py-2.5 bg-slate-50/90 dark:bg-slate-800/50 border-y first:border-t-0 border-slate-100 dark:border-slate-800 text-xs font-semibold text-slate-500 dark:text-slate-400">
                    {group.label}
                  </div>
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {group.items.map((tx) => {
                      const isCredit = tx.direction === 'credit';
                      const refShort = getReceiptReference(tx).slice(0, 14);
                      return (
                        <div
                          key={tx.id}
                          role="button"
                          tabIndex={0}
                          onClick={() => setSelectedTx(tx)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              setSelectedTx(tx);
                            }
                          }}
                          className="px-4 sm:px-6 py-3.5 sm:py-4 flex items-center justify-between gap-3 hover:bg-slate-50/90 dark:hover:bg-slate-800/40 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600"
                        >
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

                            <div className="min-w-0 flex-1">
                              <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                                {tx.title}
                              </p>
                              <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                                {tx.subtitle && (
                                  <>
                                    <span className="truncate max-w-[200px] sm:max-w-xs">
                                      {tx.subtitle}
                                    </span>
                                    <span aria-hidden="true">·</span>
                                  </>
                                )}
                                <span className="font-mono-num text-[11px]">{refShort}</span>
                                <span aria-hidden="true">·</span>
                                <span className="whitespace-nowrap">
                                  {formatTimestamp(tx.createdAt)}
                                </span>
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
                            <div className="text-right">
                              <p
                                className={`text-sm font-semibold font-mono-num ${
                                  isCredit
                                    ? 'text-emerald-600 dark:text-emerald-400'
                                    : 'text-slate-900 dark:text-white'
                                }`}
                              >
                                {isCredit ? '+' : '-'}
                                {formatCurrency(tx.amount)}
                              </p>
                              <div className="mt-0.5 flex justify-end">
                                <TransactionStatusBadge status={tx.status} compact />
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={(e) => void handleQuickDownload(e, tx)}
                              disabled={downloadingId === tx.id}
                              aria-label={`Download receipt for ${tx.title}`}
                              title="Download PNG receipt"
                              className="hidden sm:inline-flex min-w-[38px] min-h-[38px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-blue-500 hover:text-blue-600 dark:hover:text-blue-400 text-slate-500 dark:text-slate-300 items-center justify-center transition-colors disabled:opacity-50"
                            >
                              <Download className="w-4 h-4" />
                            </button>

                            <span
                              className="sm:hidden text-slate-400"
                              aria-hidden="true"
                            >
                              <ReceiptText className="w-4 h-4" />
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <TransactionReceiptModal
        transaction={selectedTx}
        onClose={() => setSelectedTx(null)}
      />
    </AppShell>
  );
}
