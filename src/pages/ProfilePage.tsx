import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Camera, CheckCircle2, KeyRound, LogOut, MessageCircle, Shield, UserCheck } from 'lucide-react';
import { updatePassword, updateProfile as updateFirebaseProfile } from 'firebase/auth';
import { doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { AppShell } from '../components/AppShell';
import { COUNTRIES, DEFAULT_AVATAR_URL } from '../constants/defaults';
import { useAuth } from '../context/AuthContext';
import { useChatWidget } from '../context/ChatContext';
import { uploadToCloudinary } from '../lib/cloudinary';
import { hashPin } from '../lib/crypto';
import { auth, db } from '../lib/firebase';

export default function ProfilePage() {
  const { user, profile, logout } = useAuth();
  const { openChat } = useChatWidget();
  const navigate = useNavigate();

  const [activeModal, setActiveModal] = useState<'edit' | 'password' | 'pin' | null>(null);

  // Edit Profile State
  const [fullName, setFullName] = useState(profile?.fullName || '');
  const [age, setAge] = useState(String(profile?.age || 25));
  const [country, setCountry] = useState(profile?.country || 'USA');

  // Change Password State
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Change PIN State
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmNewPin, setConfirmNewPin] = useState('');

  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const avatarSrc = profile?.avatarUrl || DEFAULT_AVATAR_URL;

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !user) return;
    setError('');
    setMessage('');
    setUploadingAvatar(true);

    try {
      const secureUrl = await uploadToCloudinary(file, 'avatars');
      await updateDoc(doc(db, 'users', user.uid), {
        avatarUrl: secureUrl.slice(0, 500),
        updatedAt: serverTimestamp(),
      });
      setMessage('Profile picture updated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to upload profile picture.');
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !profile) return;
    setError('');
    setMessage('');

    const cleanName = fullName.trim().slice(0, 100);
    const numericAge = Number(age);
    if (!cleanName) {
      setError('Please enter your full name.');
      return;
    }
    if (!Number.isFinite(numericAge) || numericAge < 18 || numericAge > 120) {
      setError('Age must be between 18 and 120.');
      return;
    }

    setSaving(true);
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        fullName: cleanName,
        age: numericAge,
        country,
        updatedAt: serverTimestamp(),
      });
      await setDoc(doc(db, 'accountLookup', profile.accountNumber), {
        uid: user.uid,
        fullName: cleanName,
        accountNumber: profile.accountNumber,
      });
      if (auth.currentUser) {
        await updateFirebaseProfile(auth.currentUser, { displayName: cleanName });
      }
      setActiveModal(null);
      setMessage('Profile details saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update profile.');
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auth.currentUser) return;
    setError('');
    setMessage('');
    if (newPassword.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setSaving(true);
    try {
      await updatePassword(auth.currentUser, newPassword);
      setNewPassword('');
      setConfirmPassword('');
      setActiveModal(null);
      setMessage('Password updated successfully.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to update password.';
      if (msg.includes('requires-recent-login')) {
        setError('For your security, please sign out and sign back in before changing your password.');
      } else {
        setError(msg);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleChangePin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !profile) return;
    setError('');
    setMessage('');

    if (!/^\d{4}$/.test(currentPin) || !/^\d{4}$/.test(newPin)) {
      setError('Both current and new PINs must be 4 digits.');
      return;
    }
    if (newPin !== confirmNewPin) {
      setError('New PIN confirmation does not match.');
      return;
    }

    setSaving(true);
    try {
      const currentHash = await hashPin(currentPin, user.uid);
      if (currentHash !== profile.pinHash) {
        setError('Current PIN is incorrect.');
        setSaving(false);
        return;
      }
      const nextHash = await hashPin(newPin, user.uid);
      await updateDoc(doc(db, 'users', user.uid), {
        pinHash: nextHash,
        pinSet: true,
        updatedAt: serverTimestamp(),
      });
      setCurrentPin('');
      setNewPin('');
      setConfirmNewPin('');
      setActiveModal(null);
      setMessage('Transaction PIN updated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to change Transaction PIN.');
    } finally {
      setSaving(false);
    }
  };

  const handleSignOut = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <AppShell title="Profile">
      <div className="max-w-3xl mx-auto space-y-6">
        {message && (
          <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900 p-4 flex items-center gap-2.5 text-sm text-emerald-800 dark:text-emerald-200">
            <CheckCircle2 className="w-5 h-5 shrink-0" />
            <span>{message}</span>
          </div>
        )}

        {error && (
          <div className="rounded-2xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 p-4 text-xs sm:text-sm text-red-700 dark:text-red-300">
            {error}
          </div>
        )}

        {/* Profile Identity Card */}
        <section className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 sm:p-8 flex flex-col sm:flex-row items-center gap-6">
          <div className="relative shrink-0">
            <img
              src={avatarSrc}
              alt={profile?.fullName || 'User profile'}
              referrerPolicy="no-referrer"
              className="w-24 h-24 rounded-full object-cover border-2 border-blue-600/30 bg-blue-50 dark:bg-slate-800"
            />
            <label className="absolute bottom-0 right-0 w-9 h-9 rounded-full bg-blue-600 hover:bg-blue-700 text-white flex items-center justify-center cursor-pointer shadow-md transition-colors">
              <Camera className="w-4 h-4" />
              <input
                type="file"
                accept="image/*"
                onChange={handleAvatarUpload}
                disabled={uploadingAvatar}
                className="sr-only"
              />
            </label>
          </div>

          <div className="w-full sm:flex-1 text-center sm:text-left space-y-1.5 min-w-0">
            <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white truncate">
              {profile?.fullName}
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 truncate">
              {profile?.email}
            </p>
            <div className="pt-2 flex flex-wrap justify-center sm:justify-start gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
              <span>
                Account: <strong className="font-mono-num text-slate-900 dark:text-white">{profile?.accountNumber}</strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Country: <strong className="text-slate-900 dark:text-white">{profile?.country}</strong>
              </span>
            </div>
            {uploadingAvatar && (
              <p className="text-xs text-blue-600 dark:text-blue-400 pt-1">
                Uploading profile picture...
              </p>
            )}
          </div>
        </section>

        {/* Profile Settings */}
        <section className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Profile Settings
            </h2>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            <button
              type="button"
              onClick={() => {
                setFullName(profile?.fullName || '');
                setAge(String(profile?.age || 25));
                setCountry(profile?.country || 'USA');
                setError('');
                setActiveModal('edit');
              }}
              className="w-full px-4 sm:px-5 py-4 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                  <UserCheck className="w-5 h-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    Edit Profile
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    Update your name, age, and country
                  </p>
                </div>
              </div>
              <span className="text-xs font-semibold text-blue-600 dark:text-blue-400 shrink-0">Edit</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setError('');
                setActiveModal('password');
              }}
              className="w-full px-4 sm:px-5 py-4 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                  <KeyRound className="w-5 h-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    Change Password
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    Update your login password
                  </p>
                </div>
              </div>
              <span className="text-xs font-semibold text-blue-600 dark:text-blue-400 shrink-0">Update</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setError('');
                setActiveModal('pin');
              }}
              className="w-full px-4 sm:px-5 py-4 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                  <Shield className="w-5 h-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    Change Transaction PIN
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    Update your 4-digit transfer authorization PIN
                  </p>
                </div>
              </div>
              <span className="text-xs font-semibold text-blue-600 dark:text-blue-400 shrink-0">Change</span>
            </button>
          </div>
        </section>

        {/* Support Card */}
        <section className="rounded-3xl bg-blue-50/80 dark:bg-slate-900 border border-blue-200/80 dark:border-slate-800 p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Customer Support
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
              Our support team is available 24/7.
            </p>
          </div>
          <button
            type="button"
            onClick={openChat}
            className="inline-flex items-center gap-2 min-h-[46px] px-5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition-colors whitespace-nowrap"
          >
            <MessageCircle className="w-4 h-4" />
            <span>Start Live Chat</span>
          </button>
        </section>

        {/* Sign Out */}
        <button
          type="button"
          onClick={handleSignOut}
          className="w-full min-h-[48px] rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:bg-red-50 dark:hover:bg-red-950/40 text-red-600 dark:text-red-400 text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
        >
          <LogOut className="w-4 h-4" />
          <span>Sign Out</span>
        </button>
      </div>

      {/* Settings Modals */}
      {activeModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6">
            {activeModal === 'edit' && (
              <form onSubmit={handleSaveProfile} className="space-y-4">
                <h3 className="font-display text-lg font-bold">Edit Profile</h3>
                <div>
                  <label className="block text-xs font-medium mb-1">Full Name</label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium mb-1">Age</label>
                    <input
                      type="number"
                      min={18}
                      max={120}
                      required
                      value={age}
                      onChange={(e) => setAge(e.target.value)}
                      className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Country</label>
                    <select
                      value={country}
                      onChange={(e) => setCountry(e.target.value)}
                      className="w-full min-h-[44px] px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
                    >
                      {COUNTRIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="flex gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setActiveModal(null)}
                    className="flex-1 min-h-[44px] rounded-xl bg-slate-100 dark:bg-slate-800 text-sm font-semibold"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="flex-1 min-h-[44px] rounded-xl bg-blue-600 text-white text-sm font-semibold disabled:opacity-60"
                  >
                    {saving ? 'Saving...' : 'Save'}
                  </button>
                </div>
              </form>
            )}

            {activeModal === 'password' && (
              <form onSubmit={handleChangePassword} className="space-y-4">
                <h3 className="font-display text-lg font-bold">Change Password</h3>
                <div>
                  <label className="block text-xs font-medium mb-1">New Password</label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Confirm New Password</label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
                  />
                </div>
                <div className="flex gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setActiveModal(null)}
                    className="flex-1 min-h-[44px] rounded-xl bg-slate-100 dark:bg-slate-800 text-sm font-semibold"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="flex-1 min-h-[44px] rounded-xl bg-blue-600 text-white text-sm font-semibold disabled:opacity-60"
                  >
                    {saving ? 'Updating...' : 'Update Password'}
                  </button>
                </div>
              </form>
            )}

            {activeModal === 'pin' && (
              <form onSubmit={handleChangePin} className="space-y-4">
                <h3 className="font-display text-lg font-bold">Change Transaction PIN</h3>
                <div>
                  <label className="block text-xs font-medium mb-1">Current 4-Digit PIN</label>
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={4}
                    required
                    value={currentPin}
                    onChange={(e) => setCurrentPin(e.target.value.replace(/\D/g, ''))}
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-mono-num tracking-[0.4em]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">New 4-Digit PIN</label>
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={4}
                    required
                    value={newPin}
                    onChange={(e) => setNewPin(e.target.value.replace(/\D/g, ''))}
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-mono-num tracking-[0.4em]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Confirm New PIN</label>
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={4}
                    required
                    value={confirmNewPin}
                    onChange={(e) => setConfirmNewPin(e.target.value.replace(/\D/g, ''))}
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-mono-num tracking-[0.4em]"
                  />
                </div>
                <div className="flex gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setActiveModal(null)}
                    className="flex-1 min-h-[44px] rounded-xl bg-slate-100 dark:bg-slate-800 text-sm font-semibold"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="flex-1 min-h-[44px] rounded-xl bg-blue-600 text-white text-sm font-semibold disabled:opacity-60"
                  >
                    {saving ? 'Updating...' : 'Update PIN'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </AppShell>
  );
}
