import React, { useEffect, useState } from 'react';
import { CheckCircle2, Plus, Trash2 } from 'lucide-react';
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { AdminShell } from '../../components/AdminShell';
import { ADMIN_EMAIL } from '../../constants/defaults';
import { db, handleFirestoreError } from '../../lib/firebase';
import { OperationType } from '../../types/banking';

interface AdminEntry {
  uid: string;
  email: string;
}

export default function AdminSettingsPage() {
  const [admins, setAdmins] = useState<AdminEntry[]>([]);
  const [newUid, setNewUid] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [cloudinaryReady, setCloudinaryReady] = useState<boolean | null>(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    fetch('/api/health')
      .then((r) => r.json())
      .then((d) => setCloudinaryReady(Boolean(d.cloudinaryConfigured)))
      .catch(() => setCloudinaryReady(false));

    const unsub = onSnapshot(
      collection(db, 'admins'),
      (snap) => {
        setAdmins(snap.docs.map((d) => d.data() as AdminEntry));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'admins'),
    );
    return unsub;
  }, []);

  const handleAddAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage('');
    setError('');
    const uid = newUid.trim();
    const email = newEmail.trim();
    if (!uid || !email) return;

    try {
      await setDoc(doc(db, 'admins', uid), {
        uid,
        email,
        createdAt: serverTimestamp(),
      });
      setNewUid('');
      setNewEmail('');
      setMessage('Administrator added.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to add administrator.');
    }
  };

  const handleRemoveAdmin = async (uid: string) => {
    try {
      await deleteDoc(doc(db, 'admins', uid));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to remove administrator.');
    }
  };

  return (
    <AdminShell title="Settings">
      <div className="max-w-3xl space-y-6">
        {message && (
          <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900 p-4 flex items-center gap-2 text-sm text-emerald-800 dark:text-emerald-200">
            <CheckCircle2 className="w-5 h-5 shrink-0" />
            <span>{message}</span>
          </div>
        )}
        {error && (
          <div className="rounded-2xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 p-4 text-xs text-red-700 dark:text-red-300">
            {error}
          </div>
        )}

        {/* Service Readiness */}
        <section className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-6 space-y-3">
          <h2 className="font-display text-base font-semibold">Platform Configuration</h2>
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm py-2 border-b border-slate-100 dark:border-slate-800">
            <span className="text-slate-600 dark:text-slate-400">Primary Administrator</span>
            <span className="font-mono-num font-medium break-all">{ADMIN_EMAIL}</span>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm py-2">
            <span className="text-slate-600 dark:text-slate-400">Cloudinary Image Uploads</span>
            <span
              className={`font-semibold ${
                cloudinaryReady ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'
              }`}
            >
              {cloudinaryReady === null
                ? 'Checking...'
                : cloudinaryReady
                  ? 'Configured'
                  : 'Needs Secrets (CLOUDINARY_*)'}
            </span>
          </div>
        </section>

        {/* Additional Admins */}
        <section className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-6 space-y-4">
          <h2 className="font-display text-base font-semibold">Additional Administrators</h2>
          <p className="text-xs text-slate-500">
            Add Firebase User UIDs to grant administrator console access.
          </p>

          <form onSubmit={handleAddAdmin} className="grid sm:grid-cols-12 gap-3">
            <input
              type="text"
              required
              value={newUid}
              onChange={(e) => setNewUid(e.target.value)}
              placeholder="Firebase UID"
              className="w-full min-w-0 sm:col-span-5 min-h-[42px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-mono-num"
            />
            <input
              type="email"
              required
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              placeholder="Admin email"
              className="w-full min-w-0 sm:col-span-5 min-h-[42px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
            />
            <button
              type="submit"
              className="w-full sm:col-span-2 min-h-[42px] rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center justify-center gap-1"
            >
              <Plus className="w-4 h-4" />
              <span>Add</span>
            </button>
          </form>

          {admins.length > 0 && (
            <div className="divide-y divide-slate-100 dark:divide-slate-800 pt-2">
              {admins.map((a) => (
                <div key={a.uid} className="py-3 flex items-center justify-between gap-3 text-sm">
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold truncate">{a.email}</p>
                    <p className="text-xs font-mono-num text-slate-500 break-all">{a.uid}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleRemoveAdmin(a.uid)}
                    className="shrink-0 p-2 rounded-lg text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </AdminShell>
  );
}
