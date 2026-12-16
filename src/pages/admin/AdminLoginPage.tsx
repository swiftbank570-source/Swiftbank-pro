import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Moon,
  RefreshCw,
  ShieldAlert,
  Sun,
} from 'lucide-react';
import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
} from 'firebase/auth';
import { SwiftLogo } from '../../components/SwiftLogo';
import { ADMIN_EMAILS, PRIMARY_ADMIN_EMAIL } from '../../constants/defaults';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { auth, googleProvider } from '../../lib/firebase';

const SAVED_EMAIL_KEY = 'swiftbank_admin_saved_email';
const SAVED_PW_KEY = 'swiftbank_admin_saved_pw';

export default function AdminLoginPage() {
  const { user, isAdmin, authReady, logout, refreshAdminStatus } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState(() => {
    try {
      return localStorage.getItem(SAVED_EMAIL_KEY) || '';
    } catch {
      return '';
    }
  });
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberOnDevice, setRememberOnDevice] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [copiedUid, setCopiedUid] = useState(false);
  const passwordInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (authReady && user && isAdmin) {
      navigate('/admin', { replace: true });
    }
  }, [authReady, user, isAdmin, navigate]);

  const isAllowlistedAdminEmail = Boolean(
    user?.email && ADMIN_EMAILS.some((e) => e.toLowerCase() === user.email?.toLowerCase()),
  );

  const persistDeviceCredentials = (enteredEmail: string, enteredPassword: string) => {
    try {
      if (rememberOnDevice) {
        localStorage.setItem(SAVED_EMAIL_KEY, enteredEmail.trim());
        if (enteredPassword) {
          localStorage.setItem(SAVED_PW_KEY, enteredPassword);
        }
      } else {
        localStorage.removeItem(SAVED_EMAIL_KEY);
        localStorage.removeItem(SAVED_PW_KEY);
      }
    } catch {
      // ignore storage quota / privacy mode restrictions
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setLoading(true);
    try {
      const cleanEmail = email.trim();
      if (mode === 'login') {
        await signInWithEmailAndPassword(auth, cleanEmail, password);
        persistDeviceCredentials(cleanEmail, password);
        const granted = await refreshAdminStatus();
        if (granted) {
          navigate('/admin', { replace: true });
        }
      } else {
        await createUserWithEmailAndPassword(auth, cleanEmail, password);
        persistDeviceCredentials(cleanEmail, password);
        const granted = await refreshAdminStatus();
        if (granted) {
          navigate('/admin', { replace: true });
        } else {
          setNotice(
            'Account created. Copy your User UID below to assign the admin role in Firestore, or verify your email.',
          );
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to complete sign-in.';
      if (
        msg.includes('invalid-credential') ||
        msg.includes('wrong-password') ||
        msg.includes('user-not-found')
      ) {
        setError('Invalid admin email or password. Please check your credentials and try again.');
      } else {
        setError(msg);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setError('');
    setNotice('');
    setLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
      const granted = await refreshAdminStatus();
      if (granted) {
        navigate('/admin', { replace: true });
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google sign-in failed.';
      if (!msg.includes('popup-closed-by-user')) {
        setError(msg);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleRefreshAccess = async () => {
    setError('');
    setNotice('');
    setLoading(true);
    try {
      const granted = await refreshAdminStatus();
      if (granted) {
        navigate('/admin', { replace: true });
      } else {
        setNotice(
          'Admin role was not detected yet for this UID. Confirm your admins/{uid} document or users/{uid} role = "admin" in Firestore.',
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to check admin status.');
    } finally {
      setLoading(false);
    }
  };

  const handleOptionalEmailVerify = async () => {
    if (!auth.currentUser) return;
    setError('');
    setNotice('');
    setLoading(true);
    try {
      await sendEmailVerification(auth.currentUser);
      setNotice(`Verification link sent to ${auth.currentUser.email}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send verification email.');
    } finally {
      setLoading(false);
    }
  };

  const handleCopyUid = async () => {
    if (!user?.uid) return;
    try {
      await navigator.clipboard.writeText(user.uid);
      setCopiedUid(true);
      setTimeout(() => setCopiedUid(false), 1800);
    } catch {
      // ignore clipboard restrictions
    }
  };

  const handleAutoFillAdmin = () => {
    let savedPw = '';
    try {
      savedPw = localStorage.getItem(SAVED_PW_KEY) || '';
    } catch {
      savedPw = '';
    }
    setEmail(PRIMARY_ADMIN_EMAIL);
    setError('');
    if (savedPw) {
      setPassword(savedPw);
      setNotice('Saved admin email and password auto-filled for this device.');
    } else {
      setNotice('Admin email filled. Enter your password once with "Remember on this device" checked to save it for instant auto-fill.');
      setTimeout(() => {
        passwordInputRef.current?.focus();
      }, 40);
    }
  };

  return (
    <div className="min-h-screen overflow-x-hidden bg-slate-100 dark:bg-[#070b14] text-slate-900 dark:text-slate-100 flex flex-col">
      <header className="px-4 sm:px-8 h-16 flex items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md">
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          <Link
            to="/"
            aria-label="Back to home"
            className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <SwiftLogo size="sm" />
        </div>
        <button
          type="button"
          onClick={toggleTheme}
          aria-label="Toggle theme"
          className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center shrink-0"
        >
          {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>
      </header>

      <main className="flex-1 flex items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-8 shadow-sm min-w-0">
          <div className="w-11 h-11 rounded-2xl bg-blue-50 dark:bg-blue-950/70 text-blue-600 dark:text-blue-400 flex items-center justify-center mb-4">
            <Lock className="w-5 h-5" />
          </div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            Administrator Access
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
            Sign in with your Swift Bank administrator account.
          </p>

          {authReady && user && !isAdmin && (
            <div className="mt-5 rounded-2xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-900 p-4 space-y-3">
              <div className="flex items-center gap-2 text-amber-800 dark:text-amber-300 text-xs font-semibold">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span>
                  {isAllowlistedAdminEmail
                    ? 'Admin role not linked to this UID yet'
                    : 'Account does not have administrator access'}
                </span>
              </div>

              <p className="text-xs text-amber-800 dark:text-amber-300 leading-relaxed break-words">
                Signed in as <strong>{user.email}</strong>.{' '}
                {isAllowlistedAdminEmail
                  ? 'Add this User UID in Firestore (admins/{uid} or set users/{uid} role to "admin"), or sign in with Google for instant access.'
                  : 'Sign out and log in with an authorized administrator account.'}
              </p>

              <div className="flex items-center justify-between gap-2 rounded-xl bg-white/80 dark:bg-slate-900/70 border border-amber-200 dark:border-amber-800/80 px-3 py-2">
                <div className="min-w-0">
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                    User UID
                  </p>
                  <p className="text-xs font-mono-num text-slate-800 dark:text-slate-200 truncate">
                    {user.uid}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleCopyUid()}
                  className="px-2.5 py-1.5 rounded-lg bg-amber-100 dark:bg-amber-900/50 text-amber-900 dark:text-amber-200 text-xs font-semibold inline-flex items-center gap-1 shrink-0"
                >
                  {copiedUid ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedUid ? 'Copied' : 'Copy UID'}</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => void handleRefreshAccess()}
                  className="px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Check Access</span>
                </button>

                <button
                  type="button"
                  onClick={() => void logout()}
                  className="px-3.5 py-2 rounded-lg bg-amber-700 text-white text-xs font-semibold"
                >
                  Sign Out
                </button>

                {isAllowlistedAdminEmail && !user.emailVerified && (
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => void handleOptionalEmailVerify()}
                    className="px-2.5 py-2 rounded-lg text-xs font-medium text-amber-900 dark:text-amber-300 hover:underline"
                  >
                    Verify email instead
                  </button>
                )}
              </div>
            </div>
          )}

          {notice && (
            <div className="mt-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900 p-3 flex items-start gap-2 text-xs text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span className="min-w-0 break-words">{notice}</span>
            </div>
          )}

          {error && (
            <div className="mt-4 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 p-3 text-xs text-red-700 dark:text-red-300 break-words">
              {error}
            </div>
          )}

          <button
            type="button"
            disabled={loading}
            onClick={handleGoogleLogin}
            className="mt-6 w-full min-h-[48px] px-4 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 flex items-center justify-center gap-3 text-sm font-semibold transition-colors disabled:opacity-60"
          >
            <span>Continue with Google</span>
          </button>

          <div className="my-5 flex items-center gap-3">
            <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
            <span className="text-xs text-slate-400">or admin email</span>
            <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
          </div>

          <form onSubmit={handleEmailSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium mb-1">Admin Email</label>
              <input
                name="email"
                type="email"
                autoComplete="username"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="swiftbank570@gmail.com"
                className="w-full min-h-[46px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">Password</label>
              <div className="relative">
                <input
                  ref={passwordInputRef}
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter administrator password"
                  className="w-full min-h-[46px] pl-3.5 pr-11 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label="Toggle password visibility"
                  className="absolute right-2 top-1/2 -translate-y-1/2 w-9 h-9 flex items-center justify-center text-slate-400 hover:text-slate-600"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <label className="flex items-center gap-2.5 text-xs text-slate-600 dark:text-slate-400 cursor-pointer">
              <input
                type="checkbox"
                checked={rememberOnDevice}
                onChange={(e) => setRememberOnDevice(e.target.checked)}
                className="w-4 h-4 rounded accent-blue-600"
              />
              <span>Remember login on this device for Auto-Fill</span>
            </label>

            <button
              type="submit"
              disabled={loading}
              className="w-full min-h-[48px] rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition-colors disabled:opacity-60"
            >
              {loading
                ? 'Please wait...'
                : mode === 'login'
                  ? 'Sign In to Admin Panel'
                  : 'Create Admin Account'}
            </button>
          </form>

          <div className="mt-5 pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-col gap-2">
            <button
              type="button"
              onClick={handleAutoFillAdmin}
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center justify-center gap-2 transition-colors text-center"
            >
              <KeyRound className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
              <span className="truncate">Auto-Fill Admin ({PRIMARY_ADMIN_EMAIL})</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setMode((m) => (m === 'login' ? 'register' : 'login'));
                setError('');
                setNotice('');
              }}
              className="text-xs text-slate-500 hover:text-blue-600 dark:hover:text-blue-400 py-1.5 text-center"
            >
              {mode === 'login'
                ? 'First time setting up email login? Register admin account'
                : 'Already registered? Sign in instead'}
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
