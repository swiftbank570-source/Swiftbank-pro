import type { Timestamp } from 'firebase/firestore';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export type AccountStatus = 'active' | 'restricted' | 'blocked';
export type TxStatus = 'Successful' | 'Pending' | 'Processing' | 'Failed';
export type DepositMethodKey =
  | 'bank_transfer'
  | 'card'
  | 'btc'
  | 'usdt_trc20'
  | 'usdt_erc20'
  | 'usdt_bep20';

export interface UserProfile {
  uid: string;
  fullName: string;
  email: string;
  age: number;
  country: string;
  accountNumber: string;
  accountStatus: AccountStatus;
  balance: number;
  avatarUrl?: string;
  pinHash: string;
  pinSet: boolean;
  role: 'user' | 'admin';
  transferCount: number;
  lastTransferId?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface AccountLookup {
  uid: string;
  fullName: string;
  accountNumber: string;
}

export interface DepositRecord {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  amount: number;
  method: DepositMethodKey;
  txHash?: string;
  receiptUrl?: string;
  status: TxStatus;
  adminNote?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface TransferRecord {
  id: string;
  senderId: string;
  senderName: string;
  senderAccount: string;
  recipientId?: string;
  recipientName: string;
  recipientAccount: string;
  transferType: 'local' | 'international';
  channel: 'local' | 'wire' | 'crypto' | 'paypal' | 'wise' | 'cashapp' | 'other';
  amount: number;
  note?: string;
  detailsSummary?: string;
  status: TxStatus;
  transferNumber: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface TransactionRecord {
  id: string;
  userId: string;
  type: 'deposit' | 'transfer_out' | 'transfer_in' | 'card_payment';
  title: string;
  subtitle?: string;
  amount: number;
  direction: 'credit' | 'debit';
  status: TxStatus;
  referenceId?: string;
  cardId?: string;
  createdAt?: Timestamp;
}

export type CardNetwork = 'Visa' | 'Mastercard' | 'American Express';
export type CardLevel = 'Standard' | 'Gold' | 'Platinum';

export interface VirtualCard {
  id: string;
  userId: string;
  cardholderName: string;
  network: CardNetwork;
  level: CardLevel;
  currency: 'USD';
  last4: string;
  maskedNumber: string;
  expiry: string;
  dailyLimit: number;
  balance: number;
  status: 'active' | 'suspended';
  billingAddress: string;
  billingCity: string;
  billingZip: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface CardApplication {
  id: string;
  userId: string;
  userEmail: string;
  network: CardNetwork;
  level: CardLevel;
  currency: 'USD';
  dailyLimit: number;
  cardholderName: string;
  billingAddress: string;
  billingCity: string;
  billingZip: string;
  agreedToTerms: boolean;
  status: 'Pending' | 'Approved' | 'Rejected';
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface MessageThread {
  userId: string;
  userName: string;
  userEmail: string;
  userAvatar?: string;
  lastMessage: string;
  lastSenderRole: 'user' | 'admin';
  unreadByAdmin: boolean;
  unreadByUser: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderRole: 'user' | 'admin';
  senderName: string;
  text: string;
  createdAt?: Timestamp;
}

export interface SecurityReview {
  userId: string;
  isRestricted: boolean;
  restrictionTitle: string;
  restrictionMessage: string;
  triggerTransferNumber: number;
  updatedAt?: Timestamp;
}

export interface NotificationItem {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: 'info' | 'success' | 'warning';
  read: boolean;
  createdAt?: Timestamp;
}

export interface FaqItem {
  question: string;
  answer: string;
}

export interface LandingSettings {
  logoUrl?: string;
  faviconUrl?: string;
  heroHeading: string;
  heroDescription: string;
  aboutUsContent: string;
  contactAddress: string;
  contactPhone: string;
  contactEmail: string;
  companyLinks: { label: string; target: string }[];
  supportLinks: { label: string; target: string }[];
  faqs: FaqItem[];
  updatedAt?: Timestamp;
}

export interface BankTransferSetting {
  enabled: boolean;
  bankName: string;
  accountName: string;
  accountNumber: string;
  routingNumber: string;
  swiftCode: string;
  bankAddress: string;
}

export interface CryptoMethodSetting {
  enabled: boolean;
  walletAddress: string;
  qrUrl: string;
  networkLabel?: string;
}

export interface CardDepositSetting {
  enabled: boolean;
  instructions: string;
  checkoutNote: string;
}

export interface DepositMethodsSettings {
  bankTransfer: BankTransferSetting;
  card: CardDepositSetting;
  btc: CryptoMethodSetting;
  usdtTrc20: CryptoMethodSetting;
  usdtErc20: CryptoMethodSetting;
  usdtBep20: CryptoMethodSetting;
  updatedAt?: Timestamp;
}
