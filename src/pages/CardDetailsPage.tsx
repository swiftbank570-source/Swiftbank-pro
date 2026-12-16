import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Check, Copy, ReceiptText, RotateCw } from 'lucide-react';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import { AppShell } from '../components/AppShell';
import { TransactionReceiptModal } from '../components/TransactionReceiptModal';
import { TransactionStatusBadge } from '../components/TransactionStatusBadge';
import { VirtualCardVisual } from '../components/VirtualCardVisual';
import { useAuth } from '../context/AuthContext';
import { formatCurrency, formatTimestamp, sortByCreatedDesc } from '../lib/crypto';
import { db, handleFirestoreError } from '../lib/firebase';
import { OperationType, type TransactionRecord, type VirtualCard } from '../types/banking';

export default function CardDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const { user, authReady } = useAuth();
  const [card, setCard] = useState<VirtualCard | null>(null);
  const [loading, setLoading] = useState(true);
  const [flipped, setFlipped] = useState(false);
  const [copied, setCopied] = useState(false);
  const [activity, setActivity] = useState<TransactionRecord[]>([]);
  const [selectedTx, setSelectedTx] = useState<TransactionRecord | null>(null);

  useEffect(() => {
    if (!authReady || !user || !id) return;

    const unsubCard = onSnapshot(
      doc(db, 'cards', id),
      (snap) => {
        setCard(snap.exists() ? (snap.data() as VirtualCard) : null);
        setLoading(false);
      },
      (err) => {
        setLoading(false);
        handleFirestoreError(err, OperationType.GET, `cards/${id}`);
      },
    );

    const txQuery = query(
      collection(db, 'transactions'),
      where('userId', '==', user.uid),
      limit(100),
    );
    const unsubTx = onSnapshot(
      txQuery,
      (snap) => {
        const list: TransactionRecord[] = [];
        snap.forEach((d) => {
          const item = d.data() as TransactionRecord;
          if (item.cardId === id) list.push(item);
        });
        setActivity(sortByCreatedDesc(list).slice(0, 25));
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'transactions');
      },
    );

    return () => {
      unsubCard();
      unsubTx();
    };
  }, [authReady, user, id]);

  const handleCopyNumber = async () => {
    if (!card) return;
    try {
      await navigator.clipboard.writeText(card.maskedNumber);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <AppShell title="Card Details">
      <div className="max-w-3xl mx-auto space-y-6">
        <Link
          to="/cards"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Cards</span>
        </Link>

        {loading ? (
          <div className="h-64 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 animate-pulse" />
        ) : !card ? (
          <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-8 text-center">
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
              Card not found or you do not have access to it.
            </p>
          </div>
        ) : (
          <>
            {/* Centered 3D Flippable Card */}
            <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-8 flex flex-col items-center space-y-5">
              <VirtualCardVisual card={card} flipped={flipped} />

              <div className="flex flex-wrap items-center justify-center gap-3 w-full max-w-sm">
                <button
                  type="button"
                  onClick={handleCopyNumber}
                  className="flex-1 min-h-[46px] px-4 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-900 dark:text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
                >
                  {copied ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
                  <span>{copied ? 'Copied' : 'Copy Number'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setFlipped((v) => !v)}
                  className="flex-1 min-h-[46px] px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
                >
                  <RotateCw className="w-4 h-4" />
                  <span>Flip Card</span>
                </button>
              </div>
            </div>

            {/* Card Information & Billing Information */}
            <div className="grid sm:grid-cols-2 gap-5">
              <section className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-3.5">
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white border-b border-slate-100 dark:border-slate-800 pb-3">
                  Card Information
                </h2>
                {[
                  { label: 'Card Type', value: card.network },
                  { label: 'Card Level', value: card.level },
                  { label: 'Currency', value: card.currency },
                  { label: 'Daily Limit', value: formatCurrency(card.dailyLimit) },
                  { label: 'Available Balance', value: formatCurrency(card.balance) },
                  { label: 'Created Date', value: formatTimestamp(card.createdAt) },
                ].map((item) => (
                  <div key={item.label} className="flex items-center justify-between text-xs sm:text-sm gap-4">
                    <span className="text-slate-500 dark:text-slate-400">{item.label}</span>
                    <span className="font-semibold text-slate-900 dark:text-white font-mono-num text-right">
                      {item.value}
                    </span>
                  </div>
                ))}
              </section>

              <section className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-3.5">
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white border-b border-slate-100 dark:border-slate-800 pb-3">
                  Billing Information
                </h2>
                {[
                  { label: 'Cardholder Name', value: card.cardholderName },
                  { label: 'Address', value: card.billingAddress },
                  { label: 'City', value: card.billingCity },
                  { label: 'ZIP Code', value: card.billingZip },
                ].map((item) => (
                  <div key={item.label} className="flex items-start justify-between text-xs sm:text-sm gap-4">
                    <span className="text-slate-500 dark:text-slate-400 shrink-0">{item.label}</span>
                    <span className="font-semibold text-slate-900 dark:text-white text-right min-w-0 break-words">
                      {item.value}
                    </span>
                  </div>
                ))}
              </section>
            </div>

            {/* Card Activity */}
            <section
              id="activity"
              className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden"
            >
              <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  Card Activity
                </h2>
              </div>
              {activity.length === 0 ? (
                <p className="p-6 text-xs sm:text-sm text-slate-500 dark:text-slate-400 text-center">
                  No card transactions recorded yet.
                </p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {activity.map((tx) => (
                    <button
                      key={tx.id}
                      type="button"
                      onClick={() => setSelectedTx(tx)}
                      className="w-full text-left px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                          {tx.title}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          {formatTimestamp(tx.createdAt)}
                        </p>
                      </div>
                      <div className="flex items-center gap-2.5 shrink-0">
                        <div className="text-right">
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
                          <div className="mt-0.5 flex justify-end">
                            <TransactionStatusBadge status={tx.status} compact />
                          </div>
                        </div>
                        <ReceiptText className="w-4 h-4 text-slate-400 shrink-0" />
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </div>

      <TransactionReceiptModal
        transaction={selectedTx}
        onClose={() => setSelectedTx(null)}
      />
    </AppShell>
  );
}
