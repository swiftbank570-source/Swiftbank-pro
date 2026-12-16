import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CheckCircle2, Search, ShieldAlert } from 'lucide-react';
import {
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { AdminShell } from '../../components/AdminShell';
import { db, handleFirestoreError } from '../../lib/firebase';
import {
  OperationType,
  type AccountStatus,
  type SecurityReview,
  type UserProfile,
} from '../../types/banking';

export default function AdminSecurityPage() {
  const [searchParams] = useSearchParams();
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [search, setSearch] = useState('');
  const [selectedUser, setSelectedUser] = useState<UserProfile | null>(null);

  const [isRestricted, setIsRestricted] = useState(false);
  const [restrictionTitle, setRestrictionTitle] = useState('Transfer Security Review');
  const [restrictionMessage, setRestrictionMessage] = useState(
    'This transfer has been paused for an account security check. Please contact support to verify your identity.',
  );
  const [triggerTransferNumber, setTriggerTransferNumber] = useState('1');
  const [accountStatus, setAccountStatus] = useState<AccountStatus>('active');

  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    const q = query(collection(db, 'users'), orderBy('createdAt', 'desc'), limit(200));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => d.data() as UserProfile);
        setUsers(list);
        const paramUid = searchParams.get('user');
        if (paramUid && !selectedUser) {
          const found = list.find((u) => u.uid === paramUid);
          if (found) void selectUser(found);
        }
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'users'),
    );
    return unsub;
  }, [searchParams]);

  const selectUser = async (userItem: UserProfile) => {
    setSelectedUser(userItem);
    setAccountStatus(userItem.accountStatus);
    setSavedMsg('');
    setError('');

    try {
      const snap = await getDoc(doc(db, 'securityReviews', userItem.uid));
      if (snap.exists()) {
        const data = snap.data() as SecurityReview;
        setIsRestricted(data.isRestricted);
        setRestrictionTitle(data.restrictionTitle);
        setRestrictionMessage(data.restrictionMessage);
        setTriggerTransferNumber(String(data.triggerTransferNumber));
      } else {
        setIsRestricted(false);
        setRestrictionTitle('Transfer Security Review');
        setRestrictionMessage(
          'This transfer has been paused for an account security check. Please contact support to verify your identity.',
        );
        setTriggerTransferNumber(String((userItem.transferCount || 0) + 1));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load security settings.');
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUser) return;
    setSaving(true);
    setSavedMsg('');
    setError('');

    const triggerNum = Math.max(1, Math.min(1000, Number(triggerTransferNumber) || 1));

    try {
      await setDoc(doc(db, 'securityReviews', selectedUser.uid), {
        userId: selectedUser.uid,
        isRestricted,
        restrictionTitle: restrictionTitle.trim().slice(0, 120) || 'Transfer Security Review',
        restrictionMessage:
          restrictionMessage.trim().slice(0, 600) ||
          'This transfer requires a security review. Please contact support.',
        triggerTransferNumber: triggerNum,
        updatedAt: serverTimestamp(),
      });

      await updateDoc(doc(db, 'users', selectedUser.uid), {
        accountStatus,
        updatedAt: serverTimestamp(),
      });

      setSavedMsg(`Security settings updated for ${selectedUser.fullName}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save security configuration.');
    } finally {
      setSaving(false);
    }
  };

  const filtered = users.filter((u) => {
    if (!search.trim()) return true;
    const q = search.trim().toLowerCase();
    return (
      u.fullName.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      u.accountNumber.includes(q)
    );
  });

  return (
    <AdminShell title="Security Management">
      <div className="grid lg:grid-cols-12 gap-5 sm:gap-6">
        {/* Left: User List */}
        <div className="min-w-0 lg:col-span-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col max-h-[50vh] lg:max-h-[75vh]">
          <div className="p-4 border-b border-slate-200 dark:border-slate-800">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search users..."
                className="w-full min-h-[42px] pl-10 pr-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
            {filtered.map((u) => {
              const active = selectedUser?.uid === u.uid;
              return (
                <button
                  key={u.uid}
                  type="button"
                  onClick={() => void selectUser(u)}
                  className={`w-full text-left px-4 py-3.5 flex items-center justify-between gap-3 transition-colors ${
                    active ? 'bg-blue-50 dark:bg-blue-950/50' : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold truncate">{u.fullName}</p>
                    <p className="text-xs text-slate-500 truncate">
                      {u.accountNumber} · Transfers: {u.transferCount || 0}
                    </p>
                  </div>
                  <span className="shrink-0 text-[11px] font-semibold capitalize text-slate-500">
                    {u.accountStatus}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Security Configuration Form */}
        <div className="min-w-0 lg:col-span-7">
          {!selectedUser ? (
            <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 sm:p-8 text-center">
              <ShieldAlert className="w-8 h-8 text-blue-600 dark:text-blue-400 mx-auto mb-3" />
              <h2 className="font-display text-lg font-semibold">Select a User</h2>
              <p className="text-sm text-slate-500 mt-1">
                Choose a customer from the list to view or update their transfer security settings.
              </p>
            </div>
          ) : (
            <form
              onSubmit={handleSave}
              className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-6 space-y-5"
            >
              <div className="border-b border-slate-200 dark:border-slate-800 pb-4">
                <h2 className="font-display text-lg font-bold truncate">{selectedUser.fullName}</h2>
                <p className="text-xs text-slate-500 mt-0.5 break-words">
                  {selectedUser.email} · Account {selectedUser.accountNumber} · Completed Transfers:{' '}
                  <strong className="font-mono-num">{selectedUser.transferCount || 0}</strong>
                </p>
              </div>

              {savedMsg && (
                <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900 p-3 flex items-center gap-2 text-xs text-emerald-700 dark:text-emerald-300">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{savedMsg}</span>
                </div>
              )}

              {error && (
                <div className="rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 p-3 text-xs text-red-700 dark:text-red-300">
                  {error}
                </div>
              )}

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium mb-1.5">Account Status</label>
                  <select
                    value={accountStatus}
                    onChange={(e) => setAccountStatus(e.target.value as AccountStatus)}
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
                  >
                    <option value="active">Active</option>
                    <option value="restricted">Restricted</option>
                    <option value="blocked">Blocked</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium mb-1.5">
                    Restriction Status (Transfer Review)
                  </label>
                  <select
                    value={isRestricted ? 'restricted' : 'clear'}
                    onChange={(e) => setIsRestricted(e.target.value === 'restricted')}
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
                  >
                    <option value="clear">No Trigger Restriction</option>
                    <option value="restricted">Enable Transfer Security Review</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium mb-1.5">
                  Trigger Transfer Number (e.g., 1 = 1st transfer, 2 = 2nd transfer)
                </label>
                <input
                  type="number"
                  min={1}
                  max={1000}
                  value={triggerTransferNumber}
                  onChange={(e) => setTriggerTransferNumber(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-mono-num"
                />
              </div>

              <div>
                <label className="block text-xs font-medium mb-1.5">Restriction Title</label>
                <input
                  type="text"
                  required
                  maxLength={120}
                  value={restrictionTitle}
                  onChange={(e) => setRestrictionTitle(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium mb-1.5">Restriction Message</label>
                <textarea
                  rows={3}
                  required
                  maxLength={600}
                  value={restrictionMessage}
                  onChange={(e) => setRestrictionMessage(e.target.value)}
                  className="w-full p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
                />
              </div>

              <div className="flex flex-wrap gap-3">
                <button
                  type="submit"
                  disabled={saving}
                  className="min-h-[46px] px-6 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold disabled:opacity-60"
                >
                  {saving ? 'Saving...' : 'Save Security Settings'}
                </button>

                {isRestricted && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => {
                      setIsRestricted(false);
                      setAccountStatus('active');
                    }}
                    className="min-h-[46px] px-5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-sm font-semibold"
                  >
                    Clear Restriction Fields
                  </button>
                )}
              </div>
            </form>
          )}
        </div>
      </div>
    </AdminShell>
  );
}
