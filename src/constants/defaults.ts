import type { DepositMethodsSettings, LandingSettings } from '../types/banking';

export const COUNTRIES: string[] = [
  'USA',
  'Nigeria',
  'UK',
  'Canada',
  'Ghana',
  'Kenya',
  'South Africa',
  'Australia',
  'Germany',
  'France',
  'Italy',
  'Spain',
  'Netherlands',
  'Ireland',
  'Switzerland',
  'Sweden',
  'Norway',
  'Denmark',
  'UAE',
  'Saudi Arabia',
  'India',
  'Singapore',
  'Malaysia',
  'Japan',
  'Brazil',
];

const ASSET_BASE = import.meta.env.BASE_URL.endsWith('/')
  ? import.meta.env.BASE_URL
  : `${import.meta.env.BASE_URL}/`;

export const DEFAULT_AVATAR_URL = `${ASSET_BASE}src/assets/images/default_user_avatar_1797003362741.jpg`;
export const HERO_IMAGE_URL = `${ASSET_BASE}src/assets/images/hero_swift_banking_1797003363373.jpg`;
export const CARDS_IMAGE_URL = `${ASSET_BASE}src/assets/images/card_showcase_metallic_1797003363647.jpg`;
export const GLOBAL_IMAGE_URL = `${ASSET_BASE}src/assets/images/global_transfers_visual_1797003364847.jpg`;

export const DEFAULT_LANDING_SETTINGS: LandingSettings = {
  logoUrl: '',
  faviconUrl: '',
  heroHeading: 'Bank Smarter. Live Better.',
  heroDescription:
    'Manage your money, fund your account, make transfers and access your banking services from one place.',
  aboutUsContent:
    'Swift Bank is an interactive online banking demonstration platform built to showcase modern personal finance tools, virtual card management, transparent transfer workflows, and responsive 24/7 customer support. This demo does not represent a licensed financial institution or provide real banking services.',
  contactAddress: '1251 Avenue of the Americas, New York, NY 10020-1104',
  contactPhone: '929 126 0000',
  contactEmail: 'support@xyz.com',
  companyLinks: [
    { label: 'About Us', target: '#about' },
    { label: 'Savings', target: '#features' },
    { label: 'Checking', target: '#features' },
  ],
  supportLinks: [
    { label: 'FAQs', target: '#faqs' },
    { label: 'Privacy Policy', target: '#privacy' },
  ],
  faqs: [
    {
      question: 'Is Swift Bank a real licensed bank?',
      answer:
        'No. Swift Bank is an interactive digital banking demonstration app. All account balances, deposits, and virtual cards are simulated for demonstration purposes only.',
    },
    {
      question: 'How long does account funding take?',
      answer:
        'Once you submit your deposit details and payment receipt, an administrator reviews and verifies the payment before updating your account balance.',
    },
    {
      question: 'How do I request a virtual card?',
      answer:
        'Open the Cards page from your dashboard, select your preferred card network and level, set a daily spending limit, and submit your application for review.',
    },
    {
      question: 'How can I reach customer support?',
      answer:
        'Our support team is available 24/7 through the live chat widget inside your dashboard or from your Profile page.',
    },
  ],
};

export const DEFAULT_DEPOSIT_SETTINGS: DepositMethodsSettings = {
  bankTransfer: {
    enabled: true,
    bankName: 'Configure in Admin Deposit Settings',
    accountName: 'Swift Bank Demo Treasury',
    accountNumber: 'Not configured yet',
    routingNumber: 'Not configured yet',
    swiftCode: 'Not configured yet',
    bankAddress: '1251 Avenue of the Americas, New York, NY 10020-1104',
  },
  card: {
    enabled: true,
    instructions: 'Card funding details can be updated by the administrator in Deposit Settings.',
    checkoutNote: 'Submit your payment reference and receipt below for verification.',
  },
  btc: {
    enabled: true,
    walletAddress: 'Not configured yet — ask admin to set BTC wallet',
    qrUrl: '',
    networkLabel: 'Bitcoin (BTC)',
  },
  usdtTrc20: {
    enabled: true,
    walletAddress: 'Not configured yet — ask admin to set USDT TRC20 wallet',
    qrUrl: '',
    networkLabel: 'TRC20 (Tron)',
  },
  usdtErc20: {
    enabled: true,
    walletAddress: 'Not configured yet — ask admin to set USDT ERC20 wallet',
    qrUrl: '',
    networkLabel: 'ERC20 (Ethereum)',
  },
  usdtBep20: {
    enabled: true,
    walletAddress: 'Not configured yet — ask admin to set USDT BEP20 wallet',
    qrUrl: '',
    networkLabel: 'BEP20 (BNB Smart Chain)',
  },
};

export const PRIMARY_ADMIN_EMAIL = 'swiftbank570@gmail.com';
export const ADMIN_EMAILS: string[] = [
  'swiftbank570@gmail.com',
  'benjamingeorge138@gmail.com',
];
export const ADMIN_EMAIL = PRIMARY_ADMIN_EMAIL;

