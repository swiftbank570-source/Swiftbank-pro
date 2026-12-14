import React, { useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LoadingScreen } from './components/LoadingScreen';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ChatProvider } from './context/ChatContext';
import { SettingsProvider } from './context/SettingsContext';
import { ThemeProvider } from './context/ThemeContext';
import CardDetailsPage from './pages/CardDetailsPage';
import CardsPage from './pages/CardsPage';
import DashboardPage from './pages/DashboardPage';
import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';
import ProfilePage from './pages/ProfilePage';
import SignupPage from './pages/SignupPage';
import TopUpPage from './pages/TopUpPage';
import TransactionsPage from './pages/TransactionsPage';
import TransferPage from './pages/TransferPage';
import AdminCardsPage from './pages/admin/AdminCardsPage';
import AdminDepositSettingsPage from './pages/admin/AdminDepositSettingsPage';
import AdminDepositsPage from './pages/admin/AdminDepositsPage';
import AdminLandingPage from './pages/admin/AdminLandingPage';
import AdminLoginPage from './pages/admin/AdminLoginPage';
import AdminMessagesPage from './pages/admin/AdminMessagesPage';
import AdminOverviewPage from './pages/admin/AdminOverviewPage';
import AdminSecurityPage from './pages/admin/AdminSecurityPage';
import AdminSettingsPage from './pages/admin/AdminSettingsPage';
import AdminTransfersPage from './pages/admin/AdminTransfersPage';
import AdminUsersPage from './pages/admin/AdminUsersPage';

function RequireUser({ children }: { children: React.ReactNode }) {
  const { user, profile, authReady, profileLoading } = useAuth();
  if (!authReady || profileLoading) {
    return <LoadingScreen label="Loading your account..." />;
  }
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  if (!profile) {
    return <Navigate to="/signup" replace />;
  }
  return <>{children}</>;
}

function RequireAdmin({ children }: { children: React.ReactNode }) {
  const { user, isAdmin, authReady } = useAuth();
  if (!authReady) {
    return <LoadingScreen label="Verifying administrator session..." />;
  }
  if (!user || !isAdmin) {
    return <Navigate to="/admin/login" replace />;
  }
  return <>{children}</>;
}

function AnimatedRoutes() {
  const location = useLocation();
  const { authReady } = useAuth();
  const [splashDone, setSplashDone] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setSplashDone(true), 550);
    return () => clearTimeout(timer);
  }, []);

  if (!authReady || !splashDone) {
    return <LoadingScreen label="Loading Swift Bank..." />;
  }

  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={location.pathname}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.16, ease: 'easeOut' }}
      >
        <Routes location={location}>
          {/* Public Routes */}
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/signup" element={<SignupPage />} />

          {/* User Protected Banking Routes */}
          <Route path="/dashboard" element={<RequireUser><DashboardPage /></RequireUser>} />
          <Route path="/topup" element={<RequireUser><TopUpPage /></RequireUser>} />
          <Route path="/transfer" element={<RequireUser><TransferPage /></RequireUser>} />
          <Route path="/cards" element={<RequireUser><CardsPage /></RequireUser>} />
          <Route path="/cards/:id" element={<RequireUser><CardDetailsPage /></RequireUser>} />
          <Route path="/profile" element={<RequireUser><ProfilePage /></RequireUser>} />
          <Route path="/transactions" element={<RequireUser><TransactionsPage /></RequireUser>} />

          {/* Admin Routes (Hidden from public navigation) */}
          <Route path="/admin/login" element={<AdminLoginPage />} />
          <Route path="/admin" element={<RequireAdmin><AdminOverviewPage /></RequireAdmin>} />
          <Route path="/admin/users" element={<RequireAdmin><AdminUsersPage /></RequireAdmin>} />
          <Route path="/admin/deposits" element={<RequireAdmin><AdminDepositsPage /></RequireAdmin>} />
          <Route path="/admin/transfers" element={<RequireAdmin><AdminTransfersPage /></RequireAdmin>} />
          <Route path="/admin/cards" element={<RequireAdmin><AdminCardsPage /></RequireAdmin>} />
          <Route path="/admin/security" element={<RequireAdmin><AdminSecurityPage /></RequireAdmin>} />
          <Route path="/admin/messages" element={<RequireAdmin><AdminMessagesPage /></RequireAdmin>} />
          <Route path="/admin/landing" element={<RequireAdmin><AdminLandingPage /></RequireAdmin>} />
          <Route path="/admin/deposit-settings" element={<RequireAdmin><AdminDepositSettingsPage /></RequireAdmin>} />
          <Route path="/admin/settings" element={<RequireAdmin><AdminSettingsPage /></RequireAdmin>} />

          {/* Fallback */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </motion.div>
    </AnimatePresence>
  );
}

function getRouterBasename(): string | undefined {
  const baseUrl = import.meta.env.BASE_URL;
  if (!baseUrl || baseUrl === '/' || baseUrl === './') {
    return undefined;
  }
  return baseUrl.replace(/\/+$/, '');
}

export default function App() {
  const basename = getRouterBasename();

  return (
    <ErrorBoundary>
      <ThemeProvider>
        <AuthProvider>
          <SettingsProvider>
            <ChatProvider>
              <BrowserRouter basename={basename}>
                <AnimatedRoutes />
              </BrowserRouter>
            </ChatProvider>
          </SettingsProvider>
        </AuthProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
