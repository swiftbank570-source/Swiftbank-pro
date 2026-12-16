import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, CreditCard, History, Plus, X } from 'lucide-react';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { AppShell } from '../components/AppShell';
import { VirtualCardVisual } from '../components/VirtualCardVisual';
import { useAuth } from '../context/AuthContext';
import { formatCurrency, formatTimestamp, generateId, sortByCreatedDesc } from '../lib/crypto';
import { db, handleFirestoreError } from '../lib/firebase';
import {
  OperationType,
  type CardApplication,
  type CardLevel,
  type CardNetwork,
  type VirtualCard,
} from '../types/banking';

export default function CardsPage() {
  const { user, profile, authReady } = useAuth();
  const [cards, setCards] = useState<VirtualCard[]>([]);
  const [applications, setApplications] = useState<CardApplication[]>([]);
  const [loading, setLoading] = useState(true);

  // Application modal state
  const [showApply, setShowApply] = useState(false);
  const [network, setNetwork] = useState<CardNetwork>('Visa');
  const [level, setLevel] = useState<CardLevel>('Standard');
  const [dailyLimit, setDailyLimit] = useState('2500');
  const [cardholderName, setCardholderName] = useState('');
  const [billingAddress, setBillingAddress] = useState('');
  const [billingCity, setBillingCity] = useState('');
  const [billingZip, setBillingZip] = useState('');
  const [agreedToTerms, setAgreedToTerms] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    if (profile?.fullName && !cardholderName) {
      setCardholderName(profile.fullName);
    }
  }, [profile?.fullName, cardholderName]);

  useEffect(() => {
    if (!authReady || !user) return;

    const cardsQuery = query(
      collection(db, 'cards'),
      where('userId', '==', user.uid),
      limit(30),
    );
    const unsubCards = onSnapshot(
      cardsQuery,
      (snap) => {
        const list: VirtualCard[] = [];
        snap.forEach((d) => list.push(d.data() as VirtualCard));
        setCards(sortByCreatedDesc(list));
        setLoading(false);
      },
      (err) => {
        setLoading(false);
        handleFirestoreError(err, OperationType.LIST, 'cards');
      },
    );

    const appsQuery = query(
      collection(db, 'cardApplications'),
      where('userId', '==', user.uid),
      limit(30),
    );
    const unsubApps = onSnapshot(
      appsQuery,
      (snap) => {
        const list: CardApplication[] = [];
        snap.forEach((d) => list.push(d.data() as CardApplication));
        setApplications(sortByCreatedDesc(list));
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'cardApplications');
      },
    );

    return () => {
      unsubCards();
      unsubApps();
    };
  }, [authReady, user]);

  const activeCardsCount = cards.filter((c) => c.status === 'active').length;
  const pendingAppsCount = applications.filter((a) => a.status === 'Pending').length;
  const totalCardBalance = cards.reduce((sum, c) => sum + (c.balance || 0), 0);

  const handleApplySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !profile) return;
    setError('');
    setSuccessMsg('');

    const limitVal = Number(dailyLimit);
    if (!Number.isFinite(limitVal) || limitVal < 100 || limitVal > 100000) {
      setError('Daily spending limit must be between $100 and $100,000.');
      return;
    }
    if (!agreedToTerms) {
      setError('Please agree to the Virtual Card Terms and Conditions.');
      return;
    }

    const cleanName = (cardholderName || profile.fullName || user.displayName || '').trim().slice(0, 100);
    const cleanAddress = billingAddress.trim().slice(0, 200);
    const cleanCity = billingCity.trim().slice(0, 100);
    const cleanZip = billingZip.trim().slice(0, 20);
    const rawEmail = (profile.email || user.email || '').trim().slice(0, 150);
    const safeEmail = rawEmail.length >= 3 ? rawEmail : 'user@swiftbank.demo';

    if (!cleanName || !cleanAddress || !cleanCity || !cleanZip) {
      setError('Please complete all cardholder and billing address fields.');
      return;
    }

    setSubmitting(true);
    try {
      const appId = generateId('capp');
      await setDoc(doc(db, 'cardApplications', appId), {
        id: appId,
        userId: user.uid,
        userEmail: safeEmail,
        network,
        level,
        currency: 'USD',
        dailyLimit: limitVal,
        cardholderName: cleanName,
        billingAddress: cleanAddress,
        billingCity: cleanCity,
        billingZip: cleanZip,
        agreedToTerms: true,
        status: 'Pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      setShowApply(false);
      setBillingAddress('');
      setBillingCity('');
      setBillingZip('');
      setAgreedToTerms(false);
      setSuccessMsg('Card application submitted. It is now waiting for administrator approval.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit application.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppShell title="Cards">
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
              Virtual Cards
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
              Manage your active cards and submit new virtual card applications.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setShowApply(true);
              setError('');
              setSuccessMsg('');
            }}
            className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Add a New Card</span>
          </button>
        </div>

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4">
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5">
            <p className="text-xs text-slate-500 dark:text-slate-400">Active Cards</p>
            <p className="mt-1.5 font-display text-2xl font-bold font-mono-num text-slate-900 dark:text-white">
              {activeCardsCount}
            </p>
          </div>
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5">
            <p className="text-xs text-slate-500 dark:text-slate-400">Pending Applications</p>
            <p className="mt-1.5 font-display text-2xl font-bold font-mono-num text-slate-900 dark:text-white">
              {pendingAppsCount}
            </p>
          </div>
          <div className="col-span-2 sm:col-span-1 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5">
            <p className="text-xs text-slate-500 dark:text-slate-400">Total Card Balance</p>
            <p className="mt-1.5 font-display text-xl sm:text-2xl font-bold font-mono-num text-slate-900 dark:text-white truncate">
              {formatCurrency(totalCardBalance)}
            </p>
          </div>
        </div>

        {successMsg && (
          <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900 p-4 flex items-center gap-3 text-sm text-emerald-800 dark:text-emerald-200">
            <CheckCircle2 className="w-5 h-5 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        {/* User Cards Grid */}
        {loading ? (
          <div className="grid md:grid-cols-2 gap-6">
            {[1, 2].map((i) => (
              <div key={i} className="h-60 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 animate-pulse" />
            ))}
          </div>
        ) : cards.length === 0 ? (
          <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-8 text-center">
            <div className="w-12 h-12 rounded-2xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center mx-auto mb-3">
              <CreditCard className="w-6 h-6" />
            </div>
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              No active virtual cards yet
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-md mx-auto">
              Apply for a Visa, Mastercard, or American Express virtual card and an administrator will review your request.
            </p>
            <button
              type="button"
              onClick={() => setShowApply(true)}
              className="mt-4 min-h-[44px] px-5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition-colors"
            >
              Add a New Card
            </button>
          </div>
        ) : (
          <div className="grid md:grid-cols-2 gap-6">
            {cards.map((card) => (
              <div
                key={card.id}
                className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4"
              >
                <VirtualCardVisual card={card} />
                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 px-1">
                  <span>
                    Status:{' '}
                    <strong className={card.status === 'active' ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600'}>
                      {card.status === 'active' ? 'Active' : 'Suspended'}
                    </strong>
                  </span>
                  <span className="font-mono-num">Balance: {formatCurrency(card.balance)}</span>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <Link
                    to={`/cards/${card.id}`}
                    className="min-h-[44px] rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-semibold flex items-center justify-center transition-colors"
                  >
                    View Details
                  </Link>
                  <Link
                    to={`/cards/${card.id}#activity`}
                    className="min-h-[44px] rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-900 dark:text-white text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <History className="w-4 h-4" />
                    <span>Transactions</span>
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Applications History */}
        {applications.length > 0 && (
          <section className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Card Applications
              </h2>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {applications.map((app) => (
                <div key={app.id} className="px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                      {app.network} · {app.level}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      Daily limit {formatCurrency(app.dailyLimit)} · {formatTimestamp(app.createdAt)}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 text-xs font-semibold px-2.5 py-1 rounded-lg border ${
                      app.status === 'Approved'
                        ? 'text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-900'
                        : app.status === 'Rejected'
                          ? 'text-red-700 dark:text-red-400 bg-red-50 dark:bg-red-950/50 border-red-200 dark:border-red-900'
                          : 'text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-900'
                    }`}
                  >
                    {app.status}
                  </span>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Card Application Modal */}
      {showApply && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 max-h-[90vh] overflow-y-auto p-5 sm:p-7">
            <div className="flex items-center justify-between mb-5">
              <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                Apply for a Virtual Card
              </h2>
              <button
                type="button"
                onClick={() => setShowApply(false)}
                aria-label="Close application form"
                className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {error && (
              <div className="mb-4 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 p-3 text-xs text-red-700 dark:text-red-300">
                {error}
              </div>
            )}

            <form onSubmit={handleApplySubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium mb-1.5">Card Type</label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {(['Visa', 'Mastercard', 'American Express'] as CardNetwork[]).map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setNetwork(n)}
                      className={`min-h-[42px] px-2.5 rounded-xl text-xs font-semibold border transition-colors ${
                        n === 'American Express' ? 'col-span-2 sm:col-span-1' : ''
                      } ${
                        network === n
                          ? 'bg-blue-600 text-white border-blue-600'
                          : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium mb-1.5">Card Level</label>
                <div className="grid grid-cols-3 gap-2">
                  {(['Standard', 'Gold', 'Platinum'] as CardLevel[]).map((lv) => (
                    <button
                      key={lv}
                      type="button"
                      onClick={() => setLevel(lv)}
                      className={`min-h-[42px] px-2 rounded-xl text-xs font-semibold border transition-colors ${
                        level === lv
                          ? 'bg-blue-600 text-white border-blue-600'
                          : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      {lv}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">Currency</label>
                  <input
                    type="text"
                    readOnly
                    value="USD"
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Daily Spending Limit ($)</label>
                  <input
                    type="number"
                    min={100}
                    max={100000}
                    required
                    value={dailyLimit}
                    onChange={(e) => setDailyLimit(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-mono-num"
                  />
                </div>
              </div>

              <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-3">
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Billing Information
                </p>
                <div>
                  <label className="block text-xs font-medium mb-1">Cardholder Name</label>
                  <input
                    type="text"
                    required
                    value={cardholderName}
                    onChange={(e) => setCardholderName(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Billing Address</label>
                  <input
                    type="text"
                    required
                    value={billingAddress}
                    onChange={(e) => setBillingAddress(e.target.value)}
                    placeholder="123 Market Street"
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium mb-1">City</label>
                    <input
                      type="text"
                      required
                      value={billingCity}
                      onChange={(e) => setBillingCity(e.target.value)}
                      placeholder="New York"
                      className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">ZIP Code</label>
                    <input
                      type="text"
                      required
                      value={billingZip}
                      onChange={(e) => setBillingZip(e.target.value)}
                      placeholder="10001"
                      className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-mono-num"
                    />
                  </div>
                </div>
              </div>

              <label className="flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-300 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={agreedToTerms}
                  onChange={(e) => setAgreedToTerms(e.target.checked)}
                  className="mt-0.5 w-4 h-4 rounded accent-blue-600"
                />
                <span>
                  I agree to the Swift Bank Virtual Card Terms and Conditions and understand that cards require administrator approval.
                </span>
              </label>

              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[48px] rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition-colors disabled:opacity-60"
              >
                {submitting ? 'Submitting Application...' : 'Submit Application'}
              </button>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}
