import React, { useEffect, useState } from 'react';
import { Check, PauseCircle, PlayCircle, X } from 'lucide-react';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { AdminShell } from '../../components/AdminShell';
import { formatCurrency, formatTimestamp, generateId, maskCardNumber } from '../../lib/crypto';
import { db, handleFirestoreError } from '../../lib/firebase';
import { OperationType, type CardApplication, type VirtualCard } from '../../types/banking';

export default function AdminCardsPage() {
  const [applications, setApplications] = useState<CardApplication[]>([]);
  const [cards, setCards] = useState<VirtualCard[]>([]);
  const [tab, setTab] = useState<'apps' | 'cards'>('apps');
  const [busyId, setBusyId] = useState('');

  useEffect(() => {
    const appsQ = query(collection(db, 'cardApplications'), orderBy('createdAt', 'desc'), limit(100));
    const unsubApps = onSnapshot(
      appsQ,
      (snap) => setApplications(snap.docs.map((d) => d.data() as CardApplication)),
      (err) => handleFirestoreError(err, OperationType.LIST, 'cardApplications'),
    );

    const cardsQ = query(collection(db, 'cards'), orderBy('createdAt', 'desc'), limit(100));
    const unsubCards = onSnapshot(
      cardsQ,
      (snap) => setCards(snap.docs.map((d) => d.data() as VirtualCard)),
      (err) => handleFirestoreError(err, OperationType.LIST, 'cards'),
    );

    return () => {
      unsubApps();
      unsubCards();
    };
  }, []);

  const handleApproveApp = async (app: CardApplication) => {
    if (app.status !== 'Pending') return;
    setBusyId(app.id);
    try {
      const batch = writeBatch(db);
      const cardId = generateId('crd');
      const last4 = String(Math.floor(1000 + Math.random() * 9000));
      const now = new Date();
      const expMonth = String(now.getMonth() + 1).padStart(2, '0');
      const expYear = String((now.getFullYear() + 4) % 100).padStart(2, '0');

      batch.update(doc(db, 'cardApplications', app.id), {
        status: 'Approved',
        updatedAt: serverTimestamp(),
      });

      batch.set(doc(db, 'cards', cardId), {
        id: cardId,
        userId: app.userId,
        cardholderName: app.cardholderName,
        network: app.network,
        level: app.level,
        currency: 'USD',
        last4,
        maskedNumber: maskCardNumber(app.network, last4),
        expiry: `${expMonth}/${expYear}`,
        dailyLimit: app.dailyLimit,
        balance: 0,
        status: 'active',
        billingAddress: app.billingAddress,
        billingCity: app.billingCity,
        billingZip: app.billingZip,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      const notifId = generateId('ntf');
      batch.set(doc(db, 'notifications', notifId), {
        id: notifId,
        userId: app.userId,
        title: 'Virtual Card Approved',
        message: `Your ${app.network} ${app.level} virtual card ending in ${last4} is now active.`,
        type: 'success',
        read: false,
        createdAt: serverTimestamp(),
      });

      await batch.commit();
    } finally {
      setBusyId('');
    }
  };

  const handleRejectApp = async (app: CardApplication) => {
    if (app.status !== 'Pending') return;
    setBusyId(app.id);
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'cardApplications', app.id), {
        status: 'Rejected',
        updatedAt: serverTimestamp(),
      });
      const notifId = generateId('ntf');
      batch.set(doc(db, 'notifications', notifId), {
        id: notifId,
        userId: app.userId,
        title: 'Card Application Declined',
        message: `Your ${app.network} ${app.level} virtual card application was not approved.`,
        type: 'warning',
        read: false,
        createdAt: serverTimestamp(),
      });
      await batch.commit();
    } finally {
      setBusyId('');
    }
  };

  const toggleCardStatus = async (card: VirtualCard) => {
    setBusyId(card.id);
    try {
      await updateDoc(doc(db, 'cards', card.id), {
        status: card.status === 'active' ? 'suspended' : 'active',
        updatedAt: serverTimestamp(),
      });
    } finally {
      setBusyId('');
    }
  };

  return (
    <AdminShell title="Cards">
      <div className="space-y-5">
        <div className="flex items-center gap-1 p-1 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 w-full sm:w-fit">
          <button
            type="button"
            onClick={() => setTab('apps')}
            className={`flex-1 sm:flex-initial px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
              tab === 'apps' ? 'bg-blue-600 text-white' : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Applications ({applications.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('cards')}
            className={`flex-1 sm:flex-initial px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
              tab === 'cards' ? 'bg-blue-600 text-white' : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Issued Cards ({cards.length})
          </button>
        </div>

        {tab === 'apps' ? (
          <>
            {/* Mobile Card Applications */}
            <div className="md:hidden space-y-3">
              {applications.length === 0 ? (
                <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-8 text-center text-sm text-slate-500">
                  No card applications submitted yet.
                </div>
              ) : (
                applications.map((app) => (
                  <div
                    key={app.id}
                    className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold text-sm text-slate-900 dark:text-white truncate">
                          {app.cardholderName}
                        </p>
                        <p className="text-xs text-slate-500 truncate">{app.userEmail}</p>
                        <p className="text-xs font-medium text-blue-600 dark:text-blue-400 mt-1">
                          {app.network} · {app.level} ({app.currency})
                        </p>
                        <p className="text-xs text-slate-500 break-words mt-0.5">
                          {app.billingAddress}, {app.billingCity} {app.billingZip}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="font-mono-num font-bold text-sm">
                          {formatCurrency(app.dailyLimit)}
                        </p>
                        <p className="text-[11px] font-semibold text-slate-500 mt-0.5">
                          {app.status}
                        </p>
                      </div>
                    </div>

                    <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2">
                      {app.status === 'Pending' ? (
                        <>
                          <button
                            type="button"
                            disabled={busyId === app.id}
                            onClick={() => void handleApproveApp(app)}
                            className="flex-1 min-h-[38px] inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold disabled:opacity-50"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>Approve</span>
                          </button>
                          <button
                            type="button"
                            disabled={busyId === app.id}
                            onClick={() => void handleRejectApp(app)}
                            className="flex-1 min-h-[38px] inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold disabled:opacity-50"
                          >
                            <X className="w-3.5 h-3.5" />
                            <span>Reject</span>
                          </button>
                        </>
                      ) : (
                        <span className="text-xs text-slate-400">
                          {formatTimestamp(app.updatedAt)}
                        </span>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Desktop Applications Table */}
            <div className="hidden md:block rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[760px]">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500">
                    <th className="py-3.5 px-5 font-medium">Applicant</th>
                    <th className="py-3.5 px-4 font-medium">Card</th>
                    <th className="py-3.5 px-4 font-medium">Daily Limit</th>
                    <th className="py-3.5 px-4 font-medium">Billing</th>
                    <th className="py-3.5 px-4 font-medium">Status</th>
                    <th className="py-3.5 px-5 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                  {applications.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-slate-500">
                        No card applications submitted yet.
                      </td>
                    </tr>
                  ) : (
                    applications.map((app) => (
                      <tr key={app.id}>
                        <td className="py-3.5 px-5">
                          <p className="font-semibold">{app.cardholderName}</p>
                          <p className="text-xs text-slate-500">{app.userEmail}</p>
                        </td>
                        <td className="py-3.5 px-4">
                          <p className="font-semibold">{app.network}</p>
                          <p className="text-xs text-slate-500">{app.level} · {app.currency}</p>
                        </td>
                        <td className="py-3.5 px-4 font-mono-num font-semibold">
                          {formatCurrency(app.dailyLimit)}
                        </td>
                        <td className="py-3.5 px-4 text-xs text-slate-500">
                          {app.billingAddress}, {app.billingCity} {app.billingZip}
                        </td>
                        <td className="py-3.5 px-4 text-xs font-semibold">{app.status}</td>
                        <td className="py-3.5 px-5 text-right">
                          {app.status === 'Pending' ? (
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                disabled={busyId === app.id}
                                onClick={() => void handleApproveApp(app)}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold disabled:opacity-50"
                              >
                                <Check className="w-3.5 h-3.5" />
                                <span>Approve</span>
                              </button>
                              <button
                                type="button"
                                disabled={busyId === app.id}
                                onClick={() => void handleRejectApp(app)}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold disabled:opacity-50"
                              >
                                <X className="w-3.5 h-3.5" />
                                <span>Reject</span>
                              </button>
                            </div>
                          ) : (
                            <span className="text-xs text-slate-400">
                              {formatTimestamp(app.updatedAt)}
                            </span>
                          )}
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
            {/* Mobile Issued Cards */}
            <div className="md:hidden space-y-3">
              {cards.length === 0 ? (
                <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-8 text-center text-sm text-slate-500">
                  No virtual cards issued yet.
                </div>
              ) : (
                cards.map((c) => (
                  <div
                    key={c.id}
                    className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold text-sm text-slate-900 dark:text-white truncate">
                          {c.cardholderName}
                        </p>
                        <p className="font-mono-num text-xs text-slate-500 truncate mt-0.5">
                          {c.maskedNumber}
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {c.network} · {c.level}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="font-mono-num font-bold text-sm">
                          {formatCurrency(c.dailyLimit)}
                        </p>
                        <p className="text-xs font-semibold capitalize text-slate-500 mt-0.5">
                          {c.status}
                        </p>
                      </div>
                    </div>
                    <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                      <button
                        type="button"
                        disabled={busyId === c.id}
                        onClick={() => void toggleCardStatus(c)}
                        className={`w-full min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-white disabled:opacity-50 ${
                          c.status === 'active'
                            ? 'bg-amber-600 hover:bg-amber-700'
                            : 'bg-emerald-600 hover:bg-emerald-700'
                        }`}
                      >
                        {c.status === 'active' ? (
                          <>
                            <PauseCircle className="w-3.5 h-3.5" />
                            <span>Suspend Card</span>
                          </>
                        ) : (
                          <>
                            <PlayCircle className="w-3.5 h-3.5" />
                            <span>Activate Card</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Desktop Issued Cards Table */}
            <div className="hidden md:block rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[700px]">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500">
                    <th className="py-3.5 px-5 font-medium">Cardholder</th>
                    <th className="py-3.5 px-4 font-medium">Card Number</th>
                    <th className="py-3.5 px-4 font-medium">Type & Level</th>
                    <th className="py-3.5 px-4 font-medium">Daily Limit</th>
                    <th className="py-3.5 px-4 font-medium">Status</th>
                    <th className="py-3.5 px-5 font-medium text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                  {cards.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-slate-500">
                        No virtual cards issued yet.
                      </td>
                    </tr>
                  ) : (
                    cards.map((c) => (
                      <tr key={c.id}>
                        <td className="py-3.5 px-5 font-semibold">{c.cardholderName}</td>
                        <td className="py-3.5 px-4 font-mono-num text-xs">{c.maskedNumber}</td>
                        <td className="py-3.5 px-4 text-xs">
                          {c.network} · {c.level}
                        </td>
                        <td className="py-3.5 px-4 font-mono-num">{formatCurrency(c.dailyLimit)}</td>
                        <td className="py-3.5 px-4 text-xs font-semibold capitalize">{c.status}</td>
                        <td className="py-3.5 px-5 text-right">
                          <button
                            type="button"
                            disabled={busyId === c.id}
                            onClick={() => void toggleCardStatus(c)}
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-white disabled:opacity-50 ${
                              c.status === 'active'
                                ? 'bg-amber-600 hover:bg-amber-700'
                                : 'bg-emerald-600 hover:bg-emerald-700'
                            }`}
                          >
                            {c.status === 'active' ? (
                              <>
                                <PauseCircle className="w-3.5 h-3.5" />
                                <span>Suspend</span>
                              </>
                            ) : (
                              <>
                                <PlayCircle className="w-3.5 h-3.5" />
                                <span>Activate</span>
                              </>
                            )}
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </AdminShell>
  );
}
