import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowRight,
  ArrowUpRight,
  Check,
  Copy,
  CreditCard,
  Eye,
  EyeOff,
  Headphones,
  PlusCircle,
  ReceiptText,
  ShieldAlert,
  ShieldCheck,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import {
  collection,
  limit,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import { AppShell } from '../components/AppShell';
import { TransactionReceiptModal } from '../components/TransactionReceiptModal';
import { TransactionStatusBadge } from '../components/TransactionStatusBadge';
import { useAuth } from '../context/AuthContext';
import { useChatWidget } from '../context/ChatContext';
import { formatCurrency, formatTimestamp, sortByCreatedDesc } from '../lib/crypto';
import { db } from '../lib/firebase';
import { type TransactionRecord, type VirtualCard } from '../types/banking';

export default function DashboardPage() {
  const { user, profile, authReady } = useAuth();
  const { openChat } = useChatWidget();
  const [hideBalance, setHideBalance] = useState(false);
  const [copied, setCopied] = useState(false);
  const [transactions, setTransactions] = useState<TransactionRecord[]>([]);
  const [cards, setCards] = useState<VirtualCard[]>([]);
  const [loadingTx, setLoadingTx] = useState(true);
  const [activityFilter, setActivityFilter] = useState<'all' | 'credit' | 'debit'>('all');
  const [selectedTx, setSelectedTx] = useState<TransactionRecord | null>(null);

  useEffect(() => {
    if (!authReady || !user) return;

    const txQuery = query(
      collection(db, 'transactions'),
      where('userId', '==', user.uid),
      limit(100),
    );
    const unsubTx = onSnapshot(
      txQuery,
      (snap) => {
        const list: TransactionRecord[] = [];
        snap.forEach((d) => list.push(d.data() as TransactionRecord));
        setTransactions(sortByCreatedDesc(list));
        setLoadingTx(false);
      },
      (err) => {
        console.error('Transactions listener error:', err);
        setLoadingTx(false);
      },
    );

    const cardsQuery = query(
      collection(db, 'cards'),
      where('userId', '==', user.uid),
      limit(20),
    );
    const unsubCards = onSnapshot(
      cardsQuery,
      (snap) => {
        const list: VirtualCard[] = [];
        snap.forEach((d) => list.push(d.data() as VirtualCard));
        setCards(sortByCreatedDesc(list));
      },
      (err) => {
        console.error('Cards listener error:', err);
      },
    );

    return () => {
      unsubTx();
      unsubCards();
    };
  }, [authReady, user]);

  const copyAccountNumber = async () => {
    if (!profile?.accountNumber) return;
    try {
      await navigator.clipboard.writeText(profile.accountNumber);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard restrictions
    }
  };

  const { totalInflow, totalOutflow, pendingCount } = useMemo(() => {
    let inflow = 0;
    let outflow = 0;
    let pending = 0;
    for (const tx of transactions) {
      if (tx.status === 'Successful') {
        if (tx.direction === 'credit') inflow += tx.amount;
        else outflow += tx.amount;
      } else if (tx.status === 'Pending' || tx.status === 'Processing') {
        pending += 1;
      }
    }
    return { totalInflow: inflow, totalOutflow: outflow, pendingCount: pending };
  }, [transactions]);

  const activeCards = useMemo(() => cards.filter((c) => c.status === 'active'), [cards]);
  const totalCardBalance = useMemo(
    () => cards.reduce((sum, c) => sum + (c.balance || 0), 0),
    [cards],
  );

  const visibleTransactions = useMemo(() => {
    const filtered =
      activityFilter === 'all'
        ? transactions
        : transactions.filter((t) => t.direction === activityFilter);
    return filtered.slice(0, 8);
  }, [transactions, activityFilter]);

  const statusLabel =
    profile?.accountStatus === 'blocked'
      ? 'Blocked'
      : profile?.accountStatus === 'restricted'
        ? 'Restricted'
        : 'Active';

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Executive Banking Overview Grid */}
        <section className="grid lg:grid-cols-12 gap-5 items-stretch">
          {/* Primary Checking Account Card */}
          <div className="lg:col-span-7 min-w-0 rounded-3xl bg-gradient-to-br from-[#0b1324] via-[#111c33] to-[#172554] text-white p-5 sm:p-7 border border-slate-800 shadow-lg flex flex-col justify-between relative overflow-hidden">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-24 -right-24 w-64 h-64 rounded-full bg-blue-500/10 blur-2xl"
            />

            <div className="relative min-w-0">
              <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-blue-300">
                    Swift Everyday Checking · USD
                  </p>
                  <p className="text-xs text-slate-400 mt-0.5">Available Balance</p>
                </div>

                <div className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl bg-white/10 border border-white/10 text-xs font-semibold shrink-0">
                  {statusLabel === 'Active' ? (
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <ShieldAlert className="w-3.5 h-3.5 text-amber-400" />
                  )}
                  <span>Status: {statusLabel}</span>
                </div>
              </div>

              <div className="mt-3 flex items-center gap-2.5 sm:gap-3 min-w-0">
                <h1 className="font-display text-2xl sm:text-4xl font-bold font-mono-num tracking-tight truncate min-w-0">
                  {hideBalance ? '••••••••' : formatCurrency(profile?.balance ?? 0)}
                </h1>
                <button
                  type="button"
                  onClick={() => setHideBalance((v) => !v)}
                  aria-label={hideBalance ? 'Show balance' : 'Hide balance'}
                  className="min-w-[44px] min-h-[44px] rounded-xl bg-white/10 hover:bg-white/15 flex items-center justify-center transition-colors"
                >
                  {hideBalance ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                </button>
              </div>

              <div className="mt-6 pt-5 border-t border-white/10 grid grid-cols-2 sm:grid-cols-3 gap-4">
                <div className="col-span-2 sm:col-span-1">
                  <p className="text-[11px] text-slate-400">Account Number</p>
                  <div className="mt-1 flex items-center gap-2">
                    <span className="font-mono-num text-sm sm:text-base font-semibold tracking-wider">
                      {profile?.accountNumber || '----------'}
                    </span>
                    <button
                      type="button"
                      onClick={copyAccountNumber}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-medium transition-colors"
                    >
                      {copied ? (
                        <Check className="w-3 h-3 text-emerald-400" />
                      ) : (
                        <Copy className="w-3 h-3" />
                      )}
                      <span>{copied ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>
                </div>

                <div>
                  <p className="text-[11px] text-slate-400">Account Holder</p>
                  <p className="mt-1 text-sm font-medium text-slate-100 truncate">
                    {profile?.fullName || 'Customer'}
                  </p>
                </div>

                <div>
                  <p className="text-[11px] text-slate-400">Region</p>
                  <p className="mt-1 text-sm font-medium text-slate-100 truncate">
                    {profile?.country || 'Global'}
                  </p>
                </div>
              </div>
            </div>

            {/* Integrated Quick Actions */}
            <div className="relative mt-6 pt-5 border-t border-white/10 grid grid-cols-3 gap-2 sm:gap-3">
              <Link
                to="/topup"
                className="min-h-[48px] rounded-xl bg-blue-600 hover:bg-blue-500 text-white px-2 sm:px-3 py-2.5 flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 text-[11px] sm:text-sm font-semibold transition-colors text-center"
              >
                <PlusCircle className="w-4 h-4 shrink-0" />
                <span className="truncate max-w-full">Top Up</span>
              </Link>
              <Link
                to="/transfer"
                className="min-h-[48px] rounded-xl bg-white/10 hover:bg-white/20 border border-white/10 text-white px-2 sm:px-3 py-2.5 flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 text-[11px] sm:text-sm font-semibold transition-colors text-center"
              >
                <ArrowLeftRight className="w-4 h-4 shrink-0" />
                <span className="truncate max-w-full">Transfer</span>
              </Link>
              <Link
                to="/cards"
                className="min-h-[48px] rounded-xl bg-white/10 hover:bg-white/20 border border-white/10 text-white px-2 sm:px-3 py-2.5 flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 text-[11px] sm:text-sm font-semibold transition-colors text-center"
              >
                <CreditCard className="w-4 h-4 shrink-0" />
                <span className="truncate max-w-full">Cards</span>
              </Link>
            </div>
          </div>

          {/* Right Summary Stack */}
          <div className="lg:col-span-5 min-w-0 flex flex-col gap-4">
            {/* Cash Flow Card */}
            <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 flex-1 flex flex-col justify-between">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                  Account Summary
                </h2>
                {pendingCount > 0 && (
                  <span className="text-xs font-medium text-amber-600 dark:text-amber-400">
                    {pendingCount} in review
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3 mt-4">
                <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/70 p-3.5">
                  <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                    <TrendingUp className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    <span>Money In</span>
                  </div>
                  <p className="mt-1.5 font-display text-lg font-bold font-mono-num text-emerald-600 dark:text-emerald-400">
                    {hideBalance ? '••••' : formatCurrency(totalInflow)}
                  </p>
                </div>

                <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/70 p-3.5">
                  <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                    <TrendingDown className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                    <span>Money Out</span>
                  </div>
                  <p className="mt-1.5 font-display text-lg font-bold font-mono-num text-slate-900 dark:text-white">
                    {hideBalance ? '••••' : formatCurrency(totalOutflow)}
                  </p>
                </div>
              </div>
            </div>

            {/* Virtual Cards & Support Snapshot */}
            <div className="grid sm:grid-cols-2 lg:grid-cols-1 gap-4">
              <Link
                to="/cards"
                className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-blue-500 dark:hover:border-blue-500 p-4.5 flex items-center justify-between gap-3 transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/70 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                    <CreditCard className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">
                      Virtual Cards ({activeCards.length} active)
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate font-mono-num">
                      {cards.length > 0
                        ? `Card balance: ${hideBalance ? '••••' : formatCurrency(totalCardBalance)}`
                        : 'Request a Visa, Mastercard, or Amex'}
                    </p>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
              </Link>

              <button
                type="button"
                onClick={openChat}
                className="w-full text-left rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-blue-500 dark:hover:border-blue-500 p-4.5 flex items-center justify-between gap-3 transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center justify-center shrink-0">
                    <Headphones className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">
                      24/7 Support Desk
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      Chat live with our banking team anytime
                    </p>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
              </button>
            </div>
          </div>
        </section>

        {/* Recent Activity Ledger */}
        <section className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="px-4 sm:px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0">
              <h2 className="font-display text-base sm:text-lg font-semibold text-slate-900 dark:text-white">
                Recent Activity
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Latest account deposits, transfers, and updates
              </p>
            </div>

            <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
              <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
                {[
                  { id: 'all', label: 'All' },
                  { id: 'credit', label: 'In' },
                  { id: 'debit', label: 'Out' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActivityFilter(tab.id as typeof activityFilter)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                      activityFilter === tab.id
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <Link
                to="/transactions"
                className="text-xs sm:text-sm font-semibold text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap"
              >
                View All
              </Link>
            </div>
          </div>

          {loadingTx ? (
            <div className="p-6 space-y-3">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-14 rounded-xl bg-slate-100 dark:bg-slate-800 animate-pulse"
                />
              ))}
            </div>
          ) : visibleTransactions.length === 0 ? (
            <div className="p-8 text-center">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                No recent activity yet
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Fund your account using Top Up to see your deposits and transfers here.
              </p>
              <Link
                to="/topup"
                className="mt-4 inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors"
              >
                <PlusCircle className="w-4 h-4" />
                <span>Top Up Account</span>
              </Link>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {visibleTransactions.map((tx) => {
                const isCredit = tx.direction === 'credit';
                return (
                  <button
                    key={tx.id}
                    type="button"
                    onClick={() => setSelectedTx(tx)}
                    className="w-full text-left px-4 sm:px-6 py-4 flex items-center justify-between gap-3 sm:gap-4 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600"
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

                    <div className="flex items-center gap-2.5 shrink-0">
                      <div className="text-right">
                        <p
                          className={`text-sm font-semibold font-mono-num ${
                            isCredit
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-slate-900 dark:text-white'
                          }`}
                        >
                          {isCredit ? '+' : '-'}
                          {hideBalance ? '••••' : formatCurrency(tx.amount)}
                        </p>
                        <div className="mt-0.5 flex justify-end">
                          <TransactionStatusBadge status={tx.status} compact />
                        </div>
                      </div>
                      <ReceiptText className="w-4 h-4 text-slate-400 shrink-0 hidden sm:block" />
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      </div>

      <TransactionReceiptModal
        transaction={selectedTx}
        onClose={() => setSelectedTx(null)}
      />
    </AppShell>
  );
}
