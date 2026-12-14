import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  KeyRound,
  Lock,
  MailCheck,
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

export default function AdminLoginPage() {
  const { user, isAdmin, authReady, logout, refreshAdminStatus } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const passwordInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (authReady && user && isAdmin) {
      navigate('/admin', { replace: true });
    }
  }, [authReady, user, isAdmin, navigate]);

  const isAllowlistedAdminEmail = Boolean(
    user?.email && ADMIN_EMAILS.some((e) => e.toLowerCase() === user.email?.toLowerCase()),
  );
  const needsEmailVerification = Boolean(user && !isAdmin && isAllowlistedAdminEmail && !user.emailVerified);

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setLoading(true);
    try {
      if (mode === 'login') {
        await signInWithEmailAndPassword(auth, email.trim(), password);
      } else {
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        await sendEmailVerification(cred.user);
        setNotice(
          'Admin account created. Check your inbox and verify your email, then click "Verify & Continue" below.',
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to complete sign-in.');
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
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google sign-in failed.';
      if (!msg.includes('popup-closed-by-user')) {
        setError(msg);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleResendVerification = async () => {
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

  const handleCheckVerification = async () => {
    setError('');
    setNotice('');
    setLoading(true);
    try {
      const granted = await refreshAdminStatus();
      if (granted) {
        navigate('/admin', { replace: true });
      } else {
        setNotice('Email is not verified yet. Please click the verification link sent to your inbox.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to refresh verification status.');
    } finally {
      setLoading(false);
    }
  };

  const handleAutoFillAdminEmail = () => {
    setEmail(PRIMARY_ADMIN_EMAIL);
    setError('');
    setNotice('Admin email filled. Enter your administrator password or use Google Sign-In.');
    setTimeout(() => {
      passwordInputRef.current?.focus();
    }, 40);
  };

  return (
    <div className="min-h-screen bg-slate-100 dark:bg-[#070b14] text-slate-900 dark:text-slate-100 flex flex-col">
      <header className="px-4 sm:px-8 h-16 flex items-center justify-between border-b border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md">
        <div className="flex items-center gap-3">
          <Link
            to="/"
            aria-label="Back to home"
            className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <SwiftLogo size="sm" />
        </div>
        <button
          type="button"
          onClick={toggleTheme}
          aria-label="Toggle theme"
          className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center"
        >
          {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>
      </header>

      <main className="flex-1 flex items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 sm:p-8 shadow-sm">
          <div className="w-11 h-11 rounded-2xl bg-blue-50 dark:bg-blue-950/70 text-blue-600 dark:text-blue-400 flex items-center justify-center mb-4">
            <Lock className="w-5 h-5" />
          </div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            Administrator Access
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
            Sign in with a verified Swift Bank administrator account.
          </p>

          {authReady && needsEmailVerification && user && (
            <div className="mt-5 rounded-2xl bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-900 p-4 space-y-2.5">
              <div className="flex items-center gap-2 text-blue-800 dark:text-blue-300 text-xs font-semibold">
                <MailCheck className="w-4 h-4 shrink-0" />
                <span>Verify your admin email to continue</span>
              </div>
              <p className="text-xs text-blue-700 dark:text-blue-300">
                Signed in as {user.email}. Email verification is required before opening the Admin Panel (or sign in with Google directly).
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => void handleCheckVerification()}
                  className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Verify & Continue</span>
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => void handleResendVerification()}
                  className="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-blue-200 dark:border-blue-800 text-xs font-semibold"
                >
                  Resend Email
                </button>
                <button
                  type="button"
                  onClick={() => void logout()}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-400"
                >
                  Sign Out
                </button>
              </div>
            </div>
          )}

          {authReady && user && !isAdmin && !needsEmailVerification && (
            <div className="mt-5 rounded-2xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-900 p-4 space-y-2">
              <div className="flex items-center gap-2 text-amber-800 dark:text-amber-300 text-xs font-semibold">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span>Account does not have administrator access</span>
              </div>
              <p className="text-xs text-amber-700 dark:text-amber-400">
                Signed in as {user.email}. Please sign out and log in with an authorized administrator account.
              </p>
              <button
                type="button"
                onClick={() => void logout()}
                className="mt-1 px-3 py-1.5 rounded-lg bg-amber-700 text-white text-xs font-semibold"
              >
                Sign Out
              </button>
            </div>
          )}

          {notice && (
            <div className="mt-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900 p-3 flex items-start gap-2 text-xs text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{notice}</span>
            </div>
          )}

          {error && (
            <div className="mt-4 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 p-3 text-xs text-red-700 dark:text-red-300">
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
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="swiftbank570@gmail.com"
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Password</label>
              <input
                ref={passwordInputRef}
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter administrator password"
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
              />
            </div>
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
              onClick={handleAutoFillAdminEmail}
              className="w-full min-h-[42px] px-3.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center justify-center gap-2 transition-colors"
            >
              <KeyRound className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
              <span>Auto-Fill Admin Email ({PRIMARY_ADMIN_EMAIL})</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setMode((m) => (m === 'login' ? 'register' : 'login'));
                setError('');
                setNotice('');
              }}
              className="text-xs text-slate-500 hover:text-blue-600 dark:hover:text-blue-400 py-1 text-center"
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
