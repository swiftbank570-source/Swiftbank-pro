import React, { createContext, useContext, useEffect, useState } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { DEFAULT_DEPOSIT_SETTINGS, DEFAULT_LANDING_SETTINGS } from '../constants/defaults';
import { db } from '../lib/firebase';
import type { DepositMethodsSettings, LandingSettings } from '../types/banking';
import { useAuth } from './AuthContext';

interface SettingsContextValue {
  landing: LandingSettings;
  depositMethods: DepositMethodsSettings;
  settingsLoaded: boolean;
}

const SettingsContext = createContext<SettingsContextValue | null>(null);

export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const { authReady, user } = useAuth();
  const [landing, setLanding] = useState<LandingSettings>(DEFAULT_LANDING_SETTINGS);
  const [depositMethods, setDepositMethods] = useState<DepositMethodsSettings>(DEFAULT_DEPOSIT_SETTINGS);
  const [settingsLoaded, setSettingsLoaded] = useState(false);

  // Public landing settings listener
  useEffect(() => {
    const unsub = onSnapshot(
      doc(db, 'settings', 'landing'),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as Partial<LandingSettings>;
          const rawAbout = (data.aboutUsContent || '').trim();
          const hasLegacyDemoAbout =
            !rawAbout ||
            rawAbout.includes('interactive online banking demonstration platform') ||
            rawAbout.includes('This demo does not represent a licensed financial institution');

          const rawFaqs =
            Array.isArray(data.faqs) && data.faqs.length > 0
              ? data.faqs
              : DEFAULT_LANDING_SETTINGS.faqs;
          const cleanedFaqs = rawFaqs.map((faq) => {
            if (
              faq.question.trim() === 'Is Swift Bank a real licensed bank?' ||
              faq.answer.includes('simulated for demonstration purposes only')
            ) {
              return DEFAULT_LANDING_SETTINGS.faqs[0];
            }
            return faq;
          });

          setLanding({
            ...DEFAULT_LANDING_SETTINGS,
            ...data,
            aboutUsContent: hasLegacyDemoAbout
              ? DEFAULT_LANDING_SETTINGS.aboutUsContent
              : rawAbout,
            faqs: cleanedFaqs,
            companyLinks:
              Array.isArray(data.companyLinks) && data.companyLinks.length > 0
                ? data.companyLinks
                : DEFAULT_LANDING_SETTINGS.companyLinks,
            supportLinks:
              Array.isArray(data.supportLinks) && data.supportLinks.length > 0
                ? data.supportLinks
                : DEFAULT_LANDING_SETTINGS.supportLinks,
          });
        }
        setSettingsLoaded(true);
      },
      () => {
        setSettingsLoaded(true);
      },
    );
    return unsub;
  }, []);

  // Deposit methods settings listener (for authenticated users / admins)
  useEffect(() => {
    if (!authReady || !user) return;
    const unsub = onSnapshot(
      doc(db, 'settings', 'depositMethods'),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as Partial<DepositMethodsSettings>;
          setDepositMethods({
            bankTransfer: { ...DEFAULT_DEPOSIT_SETTINGS.bankTransfer, ...(data.bankTransfer || {}) },
            card: { ...DEFAULT_DEPOSIT_SETTINGS.card, ...(data.card || {}) },
            btc: { ...DEFAULT_DEPOSIT_SETTINGS.btc, ...(data.btc || {}) },
            usdtTrc20: { ...DEFAULT_DEPOSIT_SETTINGS.usdtTrc20, ...(data.usdtTrc20 || {}) },
            usdtErc20: { ...DEFAULT_DEPOSIT_SETTINGS.usdtErc20, ...(data.usdtErc20 || {}) },
            usdtBep20: { ...DEFAULT_DEPOSIT_SETTINGS.usdtBep20, ...(data.usdtBep20 || {}) },
            updatedAt: data.updatedAt,
          });
        }
      },
      () => {
        // Fallback to default deposit settings if unreadable
      },
    );
    return unsub;
  }, [authReady, user]);

  // Apply dynamic favicon if customized by admin
  useEffect(() => {
    if (!landing.faviconUrl) return;
    let link = document.querySelector("link[rel~='icon']") as HTMLLinkElement | null;
    if (!link) {
      link = document.createElement('link');
      link.rel = 'icon';
      document.head.appendChild(link);
    }
    link.href = landing.faviconUrl;
  }, [landing.faviconUrl]);

  return (
    <SettingsContext.Provider value={{ landing, depositMethods, settingsLoaded }}>
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings() {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error('useSettings must be used within SettingsProvider');
  return ctx;
}
