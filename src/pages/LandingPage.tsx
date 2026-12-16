import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ChevronDown,
  CreditCard,
  Globe,
  Headphones,
  Lock,
  Menu,
  Moon,
  Send,
  ShieldCheck,
  Smartphone,
  Sun,
  X,
} from 'lucide-react';
import { motion } from 'motion/react';
import {
  CARDS_IMAGE_URL,
  GLOBAL_IMAGE_URL,
  HERO_IMAGE_URL,
} from '../constants/defaults';
import { useAuth } from '../context/AuthContext';
import { useSettings } from '../context/SettingsContext';
import { useTheme } from '../context/ThemeContext';
import { SwiftLogo } from '../components/SwiftLogo';

export default function LandingPage() {
  const { user, profile } = useAuth();
  const { landing } = useSettings();
  const { theme, toggleTheme } = useTheme();
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const features = [
    {
      num: '01',
      title: 'Banking Made Simple',
      description:
        'Check your balance, review recent activity, and fund your account with clear steps and plain language.',
      icon: Smartphone,
    },
    {
      num: '02',
      title: 'Secure Account Access',
      description:
        'Protected sign-in, four-digit transaction PIN checks, and automated account security reviews on transfers.',
      icon: Lock,
    },
    {
      num: '03',
      title: 'Easy Money Transfers',
      description:
        'Send funds locally to another Swift Bank account with instant recipient name verification.',
      icon: Send,
    },
    {
      num: '04',
      title: 'Virtual Cards',
      description:
        'Apply for Visa, Mastercard, or American Express virtual cards with custom daily spending limits.',
      icon: CreditCard,
    },
    {
      num: '05',
      title: 'Global Payments',
      description:
        'Initiate international wire, crypto, PayPal, Wise, and Cash App transfers from one streamlined hub.',
      icon: Globe,
    },
    {
      num: '06',
      title: 'Customer Support',
      description:
        'Reach our support team anytime with built-in 24/7 live chat directly inside your dashboard.',
      icon: Headphones,
    },
  ];

  return (
    <div className="w-full max-w-full min-h-screen overflow-x-clip bg-slate-100 dark:bg-[#070b14] text-slate-900 dark:text-slate-100">
      {/* Top Bar (Strict 3-zone layout) */}
      <header className="sticky top-0 z-30 bg-slate-100/90 dark:bg-[#070b14]/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2 sm:gap-8">
          <Link to="/" className="min-w-0 whitespace-nowrap shrink-0">
            <span className="sm:hidden">
              <SwiftLogo size="sm" />
            </span>
            <span className="hidden sm:inline-flex">
              <SwiftLogo size="md" />
            </span>
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-300">
            <a href="#features" className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              Features
            </a>
            <a href="#cards" className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              Virtual Cards
            </a>
            <a href="#about" className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              About Us
            </a>
            <a href="#faqs" className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              FAQs
            </a>
          </nav>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle color theme"
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-center text-slate-700 dark:text-slate-300 hover:bg-blue-50 dark:hover:bg-slate-800 transition-colors shrink-0"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {user && profile ? (
              <Link
                to="/dashboard"
                className="px-2.5 sm:px-4 py-2 sm:py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0"
              >
                Dashboard
              </Link>
            ) : (
              <Link
                to="/signup"
                className="px-2.5 sm:px-4 py-2 sm:py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0"
              >
                Open Account
              </Link>
            )}

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              className="md:hidden w-9 h-9 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-center shrink-0"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="md:hidden border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-4 space-y-2">
            <a href="#features" onClick={() => setMobileMenuOpen(false)} className="block py-2 text-sm font-medium">
              Features
            </a>
            <a href="#cards" onClick={() => setMobileMenuOpen(false)} className="block py-2 text-sm font-medium">
              Virtual Cards
            </a>
            <a href="#about" onClick={() => setMobileMenuOpen(false)} className="block py-2 text-sm font-medium">
              About Us
            </a>
            <a href="#faqs" onClick={() => setMobileMenuOpen(false)} className="block py-2 text-sm font-medium">
              FAQs
            </a>
            <Link to="/login" onClick={() => setMobileMenuOpen(false)} className="block py-2 text-sm font-semibold text-blue-600 dark:text-blue-400">
              Login
            </Link>
          </div>
        )}
      </header>

      {/* Hero Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-12 sm:pt-10 sm:pb-14 lg:pt-16 lg:pb-20">
        <div className="grid lg:grid-cols-12 gap-7 lg:gap-12 items-stretch">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-6 min-w-0 flex flex-col justify-center"
          >
            <p className="text-xs font-medium text-blue-700 dark:text-blue-400 mb-3 break-words">
              Personal Checking · Instant Transfers · Virtual Cards
            </p>
            <h1 className="font-display font-bold tracking-tight text-slate-900 dark:text-white text-[clamp(1.75rem,7vw,3.75rem)] leading-[1.1] text-balance break-words [overflow-wrap:anywhere]">
              {landing.heroHeading}
            </h1>
            <p className="mt-4 sm:mt-5 text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl break-words [overflow-wrap:anywhere]">
              {landing.heroDescription}
            </p>

            <div className="mt-7 sm:mt-8 flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3">
              <Link
                to={user && profile ? '/dashboard' : '/signup'}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[48px] px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm shadow-sm transition-colors whitespace-nowrap"
              >
                <span>Open Account</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/login"
                className="w-full sm:w-auto inline-flex items-center justify-center min-h-[48px] px-6 py-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-blue-50 dark:hover:bg-slate-800 text-slate-900 dark:text-white font-semibold text-sm transition-colors whitespace-nowrap"
              >
                Login
              </Link>
            </div>

            <div className="mt-7 sm:mt-8 pt-5 sm:pt-6 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-x-4 sm:gap-x-6 gap-y-2 text-xs text-slate-500 dark:text-slate-400">
              <span>4-Digit PIN Protection</span>
              <span aria-hidden="true">·</span>
              <span>25+ Supported Countries</span>
              <span aria-hidden="true">·</span>
              <span>24/7 Live Chat Support</span>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-6 min-w-0"
          >
            <div className="relative h-64 sm:h-96 lg:h-full min-h-[260px] sm:min-h-[340px] rounded-3xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-900">
              <img
                src={HERO_IMAGE_URL}
                alt="Swift Bank modern financial lounge"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/20 to-transparent" />
              <div className="absolute bottom-4 left-4 right-4 sm:bottom-5 sm:left-5 sm:right-5 flex flex-wrap items-end justify-between gap-2 sm:gap-4 text-white">
                <div className="min-w-0 flex-1">
                  <p className="text-xs text-blue-300 font-medium break-words">Swift Checking & Virtual Cards</p>
                  <p className="text-base sm:text-lg font-display font-semibold mt-0.5 break-words">
                    Everyday money management in one place
                  </p>
                </div>
                <span className="text-xs font-mono-num text-slate-200 bg-black/40 backdrop-blur-sm px-3 py-1.5 rounded-lg border border-white/10 shrink-0">
                  24/7 Digital Access
                </span>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Core Banking Capabilities */}
      <section id="features" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 border-t border-slate-200 dark:border-slate-800">
        <div className="max-w-2xl mb-10">
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            Designed for clear, everyday banking
          </h2>
          <p className="mt-2.5 text-sm sm:text-base text-slate-600 dark:text-slate-400">
            Simple workflows for funding your account, moving money locally or globally, and managing virtual cards.
          </p>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {features.map((feat) => {
            const Icon = feat.icon;
            return (
              <div
                key={feat.num}
                className="min-w-0 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 flex flex-col justify-between"
              >
                <div className="min-w-0">
                  <div className="flex items-center justify-between mb-4">
                    <span className="text-xs font-mono-num font-medium text-blue-600 dark:text-blue-400">
                      {feat.num}.
                    </span>
                    <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                      <Icon className="w-5 h-5" />
                    </div>
                  </div>
                  <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white break-words">
                    {feat.title}
                  </h3>
                  <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed break-words">
                    {feat.description}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Virtual Cards & Global Payments Split Showcase */}
      <section id="cards" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 border-t border-slate-200 dark:border-slate-800">
        <div className="grid lg:grid-cols-2 gap-8 items-stretch">
          <div className="min-w-0 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col">
            <div className="h-56 sm:h-64 bg-slate-900 overflow-hidden">
              <img
                src={CARDS_IMAGE_URL}
                alt="Swift Bank virtual cards"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="p-5 sm:p-8 flex-1 flex flex-col justify-between min-w-0">
              <div className="min-w-0">
                <h3 className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-white break-words">
                  Virtual Cards Tailored to Your Limit
                </h3>
                <p className="mt-2.5 text-sm text-slate-600 dark:text-slate-400 leading-relaxed break-words">
                  Choose between Visa, Mastercard, or American Express in Standard, Gold, or Platinum levels. Inspect billing details and flip cards in 3D right from your mobile screen.
                </p>
              </div>
              <div className="mt-6">
                <Link
                  to="/signup"
                  className="inline-flex flex-wrap items-center gap-2 text-sm font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                >
                  <span>Apply after opening an account</span>
                  <ArrowRight className="w-4 h-4 shrink-0" />
                </Link>
              </div>
            </div>
          </div>

          <div className="min-w-0 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col">
            <div className="h-56 sm:h-64 bg-slate-900 overflow-hidden">
              <img
                src={GLOBAL_IMAGE_URL}
                alt="Global banking transfers"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="p-5 sm:p-8 flex-1 flex flex-col justify-between min-w-0">
              <div className="min-w-0">
                <h3 className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-white break-words">
                  Local & International Transfers
                </h3>
                <p className="mt-2.5 text-sm text-slate-600 dark:text-slate-400 leading-relaxed break-words">
                  Send money directly to Swift Bank account numbers or initiate international payouts via Wire Transfer, Cryptocurrency, PayPal, Wise, or Cash App with PIN verification.
                </p>
              </div>
              <div className="mt-6">
                <Link
                  to="/login"
                  className="inline-flex flex-wrap items-center gap-2 text-sm font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                >
                  <span>Sign in to make a transfer</span>
                  <ArrowRight className="w-4 h-4 shrink-0" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* About Us */}
      <section id="about" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 border-t border-slate-200 dark:border-slate-800">
        <div className="rounded-3xl bg-blue-50/70 dark:bg-slate-900 border border-blue-200/70 dark:border-slate-800 p-5 sm:p-10 grid lg:grid-cols-12 gap-6 sm:gap-8 items-center">
          <div className="lg:col-span-8 min-w-0">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-blue-700 dark:text-blue-400 mb-3">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>About Swift Bank</span>
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white break-words [overflow-wrap:anywhere]">
              Modern Digital Banking Built Around You
            </h2>
            <p className="mt-3 text-sm sm:text-base text-slate-700 dark:text-slate-300 leading-relaxed break-words [overflow-wrap:anywhere]">
              {landing.aboutUsContent}
            </p>
          </div>
          <div className="lg:col-span-4 min-w-0 flex lg:justify-end">
            <Link
              to="/signup"
              className="w-full sm:w-auto max-w-full inline-flex items-center justify-center min-h-[48px] px-6 py-3 rounded-xl bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-700 text-white text-sm font-semibold transition-colors whitespace-nowrap"
            >
              Get Started Today
            </Link>
          </div>
        </div>
      </section>

      {/* FAQs */}
      <section id="faqs" className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="text-center mb-8">
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
            Frequently Asked Questions
          </h2>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
            Clear answers about Swift Bank accounts, transfers, and virtual cards.
          </p>
        </div>

        <div className="space-y-3">
          {landing.faqs.map((faq, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div
                key={idx}
                className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  className="w-full px-4 sm:px-5 py-4 text-left flex items-center justify-between gap-3 sm:gap-4 min-h-[52px]"
                >
                  <span className="min-w-0 flex-1 text-sm sm:text-base font-semibold text-slate-900 dark:text-white break-words [overflow-wrap:anywhere]">
                    {faq.question}
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 shrink-0 text-slate-500 transition-transform ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="px-4 sm:px-5 pb-4 text-sm text-slate-600 dark:text-slate-400 leading-relaxed border-t border-slate-100 dark:border-slate-800 pt-3 break-words [overflow-wrap:anywhere]">
                    {faq.answer}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Privacy & Security Section */}
      <section id="privacy" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-12">
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed break-words">
          <strong className="text-slate-900 dark:text-white">Privacy & Security Policy:</strong>{' '}
          Swift Bank protects your account access with encrypted authentication, four-digit transaction PIN confirmation, and dedicated security review controls on transfers. Review your account activity anytime and reach out to our 24/7 support desk if you ever notice unfamiliar activity.
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid sm:grid-cols-2 lg:grid-cols-4 gap-8">
          <div className="min-w-0">
            <SwiftLogo size="md" />
            <p className="mt-3 text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed break-words">
              Modern mobile-first digital banking for everyday accounts, transfers, and virtual cards.
            </p>
          </div>

          <div className="min-w-0">
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white mb-3">
              Company
            </h3>
            <ul className="space-y-2 text-sm text-slate-600 dark:text-slate-400">
              {landing.companyLinks.map((link) => (
                <li key={link.label} className="min-w-0">
                  <a href={link.target} className="hover:text-blue-600 dark:hover:text-blue-400 transition-colors break-words">
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div className="min-w-0">
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white mb-3">
              Support
            </h3>
            <ul className="space-y-2 text-sm text-slate-600 dark:text-slate-400">
              {landing.supportLinks.map((link) => (
                <li key={link.label} className="min-w-0">
                  <a href={link.target} className="hover:text-blue-600 dark:hover:text-blue-400 transition-colors break-words">
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div className="min-w-0">
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white mb-3">
              Contact
            </h3>
            <div className="space-y-2 text-sm text-slate-600 dark:text-slate-400 break-words [overflow-wrap:anywhere]">
              <p>{landing.contactAddress}</p>
              <p>Phone: {landing.contactPhone}</p>
              <p className="break-all">Email: {landing.contactEmail}</p>
            </div>
          </div>
        </div>

        <div className="border-t border-slate-200 dark:border-slate-800 py-5 px-4 sm:px-6 lg:px-8">
          <div className="max-w-7xl mx-auto flex items-center justify-between gap-3 sm:gap-4">
            <span className="hidden sm:block w-11 shrink-0" aria-hidden="true" />
            <p className="min-w-0 flex-1 text-left sm:text-center text-xs text-slate-500 dark:text-slate-400 break-words">
              © {new Date().getFullYear()} Swift Bank. All rights reserved.
            </p>
            <Link
              to="/admin/login"
              aria-label="Administrator login"
              title="Admin Access"
              className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-slate-400 dark:text-slate-600 opacity-20 hover:opacity-100 focus:opacity-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-opacity shrink-0"
            >
              <Lock className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
