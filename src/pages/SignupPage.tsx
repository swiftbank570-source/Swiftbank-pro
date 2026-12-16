import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Moon, Sun } from 'lucide-react';
import {
  createUserWithEmailAndPassword,
  signInWithPopup,
  updateProfile,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { COUNTRIES } from '../constants/defaults';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { generateAccountNumber, generateId, hashPin } from '../lib/crypto';
import { auth, db, googleProvider } from '../lib/firebase';
import { PinPad } from '../components/PinPad';
import { SwiftLogo } from '../components/SwiftLogo';

export default function SignupPage() {
  const { user, profile, authReady, profileLoading } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [emailMode, setEmailMode] = useState(false);

  // Step 1 & 2 Fields
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [age, setAge] = useState('25');
  const [country, setCountry] = useState('USA');

  // Step 3 PIN Fields
  const [pin, setPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [pinStage, setPinStage] = useState<'create' | 'confirm'>('create');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // If authenticated user already has profile, go straight to dashboard
  useEffect(() => {
    if (authReady && !profileLoading && user && profile) {
      navigate('/dashboard', { replace: true });
    }
  }, [authReady, profileLoading, user, profile, navigate]);

  // If authenticated user has no profile yet (e.g., Google registration), move to Step 2 and auto-fill
  useEffect(() => {
    if (authReady && !profileLoading && user && !profile) {
      setFullName((prev) => prev || user.displayName || 'Swift User');
      setEmail(user.email || '');
      if (step === 1) {
        setStep(2);
      }
    }
  }, [authReady, profileLoading, user, profile, step]);

  const handleGoogleSignup = async () => {
    setError('');
    setLoading(true);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const snap = await getDoc(doc(db, 'users', cred.user.uid));
      if (snap.exists()) {
        navigate('/dashboard');
        return;
      }
      setFullName(cred.user.displayName || 'Swift Customer');
      setEmail(cred.user.email || '');
      setStep(2);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google registration failed.';
      if (!msg.includes('popup-closed-by-user')) {
        setError(msg);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleEmailRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (fullName.trim().length < 2) {
      setError('Please enter your full name.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    setLoading(true);
    try {
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      await updateProfile(cred.user, { displayName: fullName.trim() });
      setStep(2);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Registration failed.';
      if (msg.includes('email-already-in-use')) {
        setError('An account with this email already exists. Please sign in instead.');
      } else if (msg.includes('operation-not-allowed')) {
        setError('Email/Password sign-in is not enabled in Firebase Console yet. Please use Continue with Google or enable Email/Password.');
      } else {
        setError(msg);
      }
    } finally {
      setLoading(false);
    }
  };

  const handlePersonalInfoNext = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const numericAge = Number(age);
    if (!Number.isFinite(numericAge) || numericAge < 18 || numericAge > 120) {
      setError('Please enter a valid age (18 or older).');
      return;
    }
    if (!country) {
      setError('Please select your country.');
      return;
    }
    setStep(3);
  };

  const handlePinChange = (val: string) => {
    setError('');
    if (pinStage === 'create') {
      setPin(val);
      if (val.length === 4) {
        setTimeout(() => {
          setPinStage('confirm');
        }, 160);
      }
    } else {
      setConfirmPin(val);
    }
  };

  const handleCompleteRegistration = async () => {
    if (!auth.currentUser) {
      setError('Session expired. Please start again.');
      return;
    }
    if (pin.length !== 4 || confirmPin.length !== 4) {
      setError('Please enter and confirm your 4-digit PIN.');
      return;
    }
    if (pin !== confirmPin) {
      setError('PINs do not match. Please try again.');
      setConfirmPin('');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const uid = auth.currentUser.uid;
      const accountNumber = generateAccountNumber();
      const hashedPin = await hashPin(pin, uid);
      const displayName = fullName.trim() || auth.currentUser.displayName || 'Swift User';
      const userEmail = email.trim() || auth.currentUser.email || '';

      const batch = writeBatch(db);
      batch.set(doc(db, 'users', uid), {
        uid,
        fullName: displayName.slice(0, 100),
        email: userEmail.slice(0, 150),
        age: Number(age),
        country,
        accountNumber,
        accountStatus: 'active',
        balance: 0,
        avatarUrl: '',
        pinHash: hashedPin,
        pinSet: true,
        role: 'user',
        transferCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      batch.set(doc(db, 'accountLookup', accountNumber), {
        uid,
        fullName: displayName.slice(0, 100),
        accountNumber,
      });

      const notifId = generateId('ntf');
      batch.set(doc(db, 'notifications', notifId), {
        id: notifId,
        userId: uid,
        title: 'Welcome to Swift Bank',
        message: `Your account ${accountNumber} is ready. Fund your account to start making transfers.`,
        type: 'success',
        read: false,
        createdAt: serverTimestamp(),
      });

      await batch.commit();
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to finish account setup.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen overflow-x-clip bg-slate-100 dark:bg-[#070b14] text-slate-900 dark:text-slate-100 flex flex-col">
      <header className="px-4 sm:px-8 h-16 flex items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md">
        <Link to="/" className="shrink-0">
          <SwiftLogo size="sm" />
        </Link>
        <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle theme"
            className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
          <Link to="/login" className="text-xs sm:text-sm font-semibold text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap">
            Login
          </Link>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-8 shadow-sm min-w-0">
          {/* Step Progress Bar */}
          <div className="flex items-center justify-between mb-6">
            {[1, 2, 3].map((num) => (
              <div key={num} className="flex items-center flex-1 last:flex-none">
                <div
                  className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-semibold transition-colors ${
                    step >= num
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-400'
                  }`}
                >
                  {step > num ? <CheckCircle2 className="w-4 h-4" /> : num}
                </div>
                {num < 3 && (
                  <div
                    className={`h-0.5 flex-1 mx-2 ${
                      step > num ? 'bg-blue-600' : 'bg-slate-200 dark:bg-slate-800'
                    }`}
                  />
                )}
              </div>
            ))}
          </div>

          {error && (
            <div className="mb-4 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 p-3 text-xs text-red-700 dark:text-red-300">
              {error}
            </div>
          )}

          {/* Step 1: Create Account */}
          {step === 1 && (
            <div>
              <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                Create Account
              </h1>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                Choose how you would like to open your Swift Bank account.
              </p>

              <button
                type="button"
                disabled={loading}
                onClick={handleGoogleSignup}
                className="mt-6 w-full min-h-[48px] px-4 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 flex items-center justify-center gap-3 text-sm font-semibold transition-colors disabled:opacity-60"
              >
                <svg className="w-5 h-5" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                  />
                </svg>
                <span>Continue with Google</span>
              </button>

              {!emailMode ? (
                <button
                  type="button"
                  onClick={() => setEmailMode(true)}
                  className="mt-3 w-full min-h-[48px] px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition-colors"
                >
                  Sign up with Email
                </button>
              ) : (
                <form onSubmit={handleEmailRegister} className="mt-5 space-y-3.5 border-t border-slate-200 dark:border-slate-800 pt-5">
                  <div>
                    <label className="block text-xs font-medium mb-1">Full Name</label>
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Alex Morgan"
                      className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Email Address</label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="alex@example.com"
                      className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Password</label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="At least 6 characters"
                      className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full min-h-[48px] rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition-colors disabled:opacity-60"
                  >
                    {loading ? 'Creating account...' : 'Continue'}
                  </button>
                </form>
              )}
            </div>
          )}

          {/* Step 2: Personal Information */}
          {step === 2 && (
            <form onSubmit={handlePersonalInfoNext} className="space-y-4">
              <div>
                <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                  Personal Information
                </h1>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                  Confirm your details and select your age and country.
                </p>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Email Address
                </label>
                <input
                  type="email"
                  readOnly
                  value={email}
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-100 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-sm text-slate-500"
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
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Country</label>
                  <select
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
                  >
                    {COUNTRIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <button
                type="submit"
                className="w-full min-h-[48px] rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition-colors"
              >
                Continue to PIN Setup
              </button>
            </form>
          )}

          {/* Step 3: Transaction PIN */}
          {step === 3 && (
            <div>
              <button
                type="button"
                onClick={() => {
                  if (pinStage === 'confirm') {
                    setPinStage('create');
                    setConfirmPin('');
                  } else {
                    setStep(2);
                  }
                }}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 dark:hover:text-white mb-4"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back</span>
              </button>

              <PinPad
                title={pinStage === 'create' ? 'Set Transaction PIN' : 'Confirm Transaction PIN'}
                subtitle={
                  pinStage === 'create'
                    ? 'Choose a 4-digit PIN to authorize your transfers.'
                    : 'Re-enter your 4-digit PIN to confirm.'
                }
                value={pinStage === 'create' ? pin : confirmPin}
                onChange={handlePinChange}
                disabled={loading}
              />

              {pinStage === 'confirm' && (
                <button
                  type="button"
                  disabled={loading || confirmPin.length !== 4}
                  onClick={handleCompleteRegistration}
                  className="mt-6 w-full min-h-[48px] rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition-colors disabled:opacity-50"
                >
                  {loading ? 'Finishing setup...' : 'Confirm PIN & Open Dashboard'}
                </button>
              )}
            </div>
          )}

          <p className="mt-6 text-center text-xs text-slate-500 dark:text-slate-400">
            Already have an account?{' '}
            <Link to="/login" className="font-semibold text-blue-600 dark:text-blue-400 hover:underline">
              Sign in
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
