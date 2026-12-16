import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowLeftRight,
  Bell,
  CreditCard,
  History,
  Home,
  LogOut,
  Moon,
  PlusCircle,
  Sun,
  User,
} from 'lucide-react';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  updateDoc,
  where,
} from 'firebase/firestore';
import { DEFAULT_AVATAR_URL } from '../constants/defaults';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { formatTimestamp, sortByCreatedDesc } from '../lib/crypto';
import { db, handleFirestoreError } from '../lib/firebase';
import { OperationType, type NotificationItem } from '../types/banking';
import { LiveChatWidget } from './LiveChatWidget';
import { SwiftLogo } from './SwiftLogo';

interface AppShellProps {
  children: React.ReactNode;
  title?: string;
}

export function AppShell({ children, title }: AppShellProps) {
  const { user, profile, authReady, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();

  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [notifOpen, setNotifOpen] = useState(false);

  useEffect(() => {
    if (!authReady || !user) return;
    const q = query(
      collection(db, 'notifications'),
      where('userId', '==', user.uid),
      limit(30),
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const items: NotificationItem[] = [];
        snap.forEach((d) => items.push(d.data() as NotificationItem));
        setNotifications(sortByCreatedDesc(items).slice(0, 15));
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'notifications');
      },
    );
    return unsub;
  }, [authReady, user]);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const markRead = async (item: NotificationItem) => {
    if (item.read) return;
    try {
      await updateDoc(doc(db, 'notifications', item.id), { read: true });
    } catch {
      // non-fatal
    }
  };

  const navItems = [
    { path: '/dashboard', label: 'Dashboard', icon: Home },
    { path: '/topup', label: 'Top Up', icon: PlusCircle },
    { path: '/transfer', label: 'Transfer', icon: ArrowLeftRight },
    { path: '/cards', label: 'Cards', icon: CreditCard },
    { path: '/transactions', label: 'Activity', icon: History },
    { path: '/profile', label: 'Profile', icon: User },
  ];

  const mobileTabs = [
    { path: '/dashboard', label: 'Home', icon: Home },
    { path: '/topup', label: 'Top Up', icon: PlusCircle },
    { path: '/transfer', label: 'Transfer', icon: ArrowLeftRight },
    { path: '/cards', label: 'Cards', icon: CreditCard },
    { path: '/profile', label: 'Profile', icon: User },
  ];

  const avatarSrc = profile?.avatarUrl || DEFAULT_AVATAR_URL;
  const firstName = profile?.fullName?.split(' ')[0] || 'Customer';

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen overflow-x-clip bg-slate-100 dark:bg-[#070b14] text-slate-900 dark:text-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 z-30">
        <div className="h-16 px-6 flex items-center border-b border-slate-200 dark:border-slate-800">
          <Link to="/dashboard">
            <SwiftLogo size="sm" />
          </Link>
        </div>

        <nav className="flex-1 p-4 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active =
              location.pathname === item.path ||
              (item.path === '/cards' && location.pathname.startsWith('/cards/'));
            return (
              <Link
                key={item.path}
                to={item.path}
                className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-400'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-slate-600 dark:text-slate-400 hover:bg-red-50 dark:hover:bg-red-950/40 hover:text-red-600 dark:hover:text-red-400 transition-colors"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0 max-w-full">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 h-14 lg:h-16 bg-slate-100/90 dark:bg-[#070b14]/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 px-3.5 sm:px-4 lg:px-8 flex items-center justify-between gap-2.5 sm:gap-4">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
            <Link to="/dashboard" className="lg:hidden shrink-0">
              <SwiftLogo size="sm" showText={false} />
            </Link>
            <Link to="/profile" className="shrink-0">
              <img
                src={avatarSrc}
                alt={profile?.fullName || 'User profile'}
                referrerPolicy="no-referrer"
                className="w-9 h-9 rounded-full object-cover border border-slate-200 dark:border-slate-700 bg-blue-50 dark:bg-slate-800"
              />
            </Link>
            <div className="min-w-0">
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                Welcome back,
              </p>
              <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                {title || firstName}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Notifications */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((v) => !v)}
                aria-label="Notifications"
                className="relative min-w-[44px] min-h-[44px] rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-center text-slate-700 dark:text-slate-300 hover:bg-blue-50 dark:hover:bg-slate-800 transition-colors"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-blue-600" />
                )}
              </button>

              {notifOpen && (
                <>
                  <div
                    className="fixed inset-0 z-30"
                    onClick={() => setNotifOpen(false)}
                  />
                  <div className="fixed top-14 left-3.5 right-3.5 sm:absolute sm:top-full sm:left-auto sm:right-0 sm:mt-2 sm:w-80 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl z-40 overflow-hidden">
                    <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                      <span className="text-sm font-semibold">Notifications</span>
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        {unreadCount} unread
                      </span>
                    </div>
                    <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                      {notifications.length === 0 ? (
                        <p className="p-4 text-xs text-slate-500 dark:text-slate-400 text-center">
                          No notifications yet.
                        </p>
                      ) : (
                        notifications.map((n) => (
                          <button
                            key={n.id}
                            type="button"
                            onClick={() => void markRead(n)}
                            className={`w-full text-left p-3.5 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors ${
                              !n.read ? 'bg-blue-50/60 dark:bg-blue-950/20' : ''
                            }`}
                          >
                            <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                              {n.title}
                            </p>
                            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                              {n.message}
                            </p>
                            <p className="text-[11px] text-slate-400 mt-1">
                              {formatTimestamp(n.createdAt)}
                            </p>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Theme Switch */}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="min-w-[44px] min-h-[44px] rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-center text-slate-700 dark:text-slate-300 hover:bg-blue-50 dark:hover:bg-slate-800 transition-colors"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 px-3.5 sm:px-4 py-5 pb-24 lg:px-8 lg:py-8 lg:pb-12 max-w-6xl w-full mx-auto min-w-0">
          {children}
        </main>
      </div>

      {/* Mobile Fixed Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 pb-safe"
      >
        <div className="grid grid-cols-5 h-16 items-center">
          {mobileTabs.map((tab) => {
            const Icon = tab.icon;
            const active =
              location.pathname === tab.path ||
              (tab.path === '/cards' && location.pathname.startsWith('/cards/'));
            return (
              <Link
                key={tab.path}
                to={tab.path}
                className={`flex flex-col items-center justify-center min-h-[44px] min-w-0 px-1 text-[11px] font-medium transition-colors ${
                  active
                    ? 'text-blue-600 dark:text-blue-400'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Icon className="w-5 h-5 mb-0.5 shrink-0" />
                <span className="truncate max-w-full">{tab.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>

      {/* Floating 24/7 Live Chat */}
      <LiveChatWidget />
    </div>
  );
}
