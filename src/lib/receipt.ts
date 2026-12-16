import { doc, getDoc } from 'firebase/firestore';
import { formatCurrency, formatTimestamp } from './crypto';
import { db } from './firebase';
import type {
  DepositMethodKey,
  DepositRecord,
  LandingSettings,
  TransactionRecord,
  TransferRecord,
  UserProfile,
} from '../types/banking';

export interface ReceiptEnrichment {
  channelLabel?: string;
  senderName?: string;
  senderAccount?: string;
  recipientName?: string;
  recipientAccount?: string;
  note?: string;
  txHash?: string;
}

const DEPOSIT_METHOD_LABELS: Record<DepositMethodKey, string> = {
  bank_transfer: 'Bank Transfer (Wire / ACH)',
  card: 'Credit / Debit Card',
  btc: 'Bitcoin (BTC)',
  usdt_trc20: 'USDT (TRC20)',
  usdt_erc20: 'USDT (ERC20)',
  usdt_bep20: 'USDT (BEP20)',
};

const TRANSFER_CHANNEL_LABELS: Record<TransferRecord['channel'], string> = {
  local: 'Swift Bank Local Transfer',
  wire: 'International Wire Transfer',
  crypto: 'Cryptocurrency Transfer',
  paypal: 'PayPal Payout',
  wise: 'Wise Transfer',
  cashapp: 'Cash App Transfer',
  other: 'International Transfer',
};

export function getTransactionTypeLabel(type: TransactionRecord['type']): string {
  switch (type) {
    case 'deposit':
      return 'Account Deposit';
    case 'transfer_out':
      return 'Outgoing Transfer';
    case 'transfer_in':
      return 'Incoming Transfer';
    case 'card_payment':
      return 'Virtual Card Payment';
    default:
      return 'Account Transaction';
  }
}

export function getReceiptReference(tx: TransactionRecord): string {
  return (tx.referenceId || tx.id).toUpperCase();
}

export function getDateGroupLabel(ts?: { toDate?: () => Date } | Date | null): string {
  if (!ts) return 'Recent';
  const date =
    typeof (ts as { toDate?: () => Date }).toDate === 'function'
      ? (ts as { toDate: () => Date }).toDate()
      : ts instanceof Date
        ? ts
        : null;
  if (!date) return 'Recent';

  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const targetStart = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const diffDays = Math.round((todayStart - targetStart) / 86400000);

  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  return date.toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
}

export async function fetchReceiptEnrichment(
  tx: TransactionRecord,
): Promise<ReceiptEnrichment | null> {
  if (!tx.referenceId) return null;
  try {
    if ((tx.type === 'transfer_out' || tx.type === 'transfer_in') && tx.referenceId.startsWith('trf_')) {
      const snap = await getDoc(doc(db, 'transfers', tx.referenceId));
      if (!snap.exists()) return null;
      const trf = snap.data() as TransferRecord;
      return {
        channelLabel: TRANSFER_CHANNEL_LABELS[trf.channel] || 'Bank Transfer',
        senderName: trf.senderName,
        senderAccount: trf.senderAccount,
        recipientName: trf.recipientName,
        recipientAccount: trf.recipientAccount,
        note: trf.note || undefined,
      };
    }
    if (tx.type === 'deposit' && tx.referenceId.startsWith('dep_')) {
      const snap = await getDoc(doc(db, 'deposits', tx.referenceId));
      if (!snap.exists()) return null;
      const dep = snap.data() as DepositRecord;
      return {
        channelLabel: DEPOSIT_METHOD_LABELS[dep.method] || 'Deposit',
        recipientName: dep.userName,
        txHash: dep.txHash || undefined,
        note: dep.adminNote || undefined,
      };
    }
  } catch {
    // Gracefully fall back to primary TransactionRecord fields
  }
  return null;
}

export function buildReceiptRows(
  tx: TransactionRecord,
  profile: UserProfile | null,
  enrichment: ReceiptEnrichment | null,
): { label: string; value: string; mono?: boolean }[] {
  const rows: { label: string; value: string; mono?: boolean }[] = [
    { label: 'Transaction Type', value: getTransactionTypeLabel(tx.type) },
    { label: 'Description', value: tx.title },
  ];

  if (tx.subtitle) {
    rows.push({ label: 'Details', value: tx.subtitle });
  }
  if (enrichment?.channelLabel) {
    rows.push({ label: 'Channel / Method', value: enrichment.channelLabel });
  }
  if (enrichment?.senderName && tx.type === 'transfer_in') {
    rows.push({
      label: 'From',
      value: enrichment.senderAccount
        ? `${enrichment.senderName} (${enrichment.senderAccount})`
        : enrichment.senderName,
    });
  }
  if (enrichment?.recipientName && tx.type === 'transfer_out') {
    rows.push({
      label: 'To Recipient',
      value: enrichment.recipientAccount
        ? `${enrichment.recipientName} · ${enrichment.recipientAccount}`
        : enrichment.recipientName,
    });
  }
  if (profile) {
    rows.push({
      label: 'Account Holder',
      value: `${profile.fullName} · ${profile.accountNumber}`,
      mono: true,
    });
  }
  if (enrichment?.note) {
    rows.push({ label: 'Note', value: enrichment.note });
  }
  if (enrichment?.txHash) {
    rows.push({ label: 'Payment Reference', value: enrichment.txHash, mono: true });
  }

  rows.push(
    { label: 'Date & Time', value: formatTimestamp(tx.createdAt) },
    { label: 'Reference ID', value: getReceiptReference(tx), mono: true },
    { label: 'Currency', value: 'USD · Swift Checking' },
  );

  return rows;
}

export function buildReceiptText(
  tx: TransactionRecord,
  profile: UserProfile | null,
  enrichment: ReceiptEnrichment | null,
  landing?: LandingSettings,
): string {
  const sign = tx.direction === 'credit' ? '+' : '-';
  const rows = buildReceiptRows(tx, profile, enrichment);
  const lines = [
    'SWIFT BANK — TRANSACTION RECEIPT',
    '================================',
    `Amount: ${sign}${formatCurrency(tx.amount)}`,
    `Status: ${tx.status}`,
    ...rows.map((r) => `${r.label}: ${r.value}`),
    '--------------------------------',
    landing?.contactAddress || '1251 Avenue of the Americas, New York, NY 10020-1104',
    `Support: ${landing?.contactEmail || 'support@xyz.com'}`,
    'Electronic Transaction Receipt',
  ];
  return lines.join('\n');
}

export function exportTransactionsCsv(
  transactions: TransactionRecord[],
  accountNumber?: string,
): void {
  const escape = (val: string | number) => `"${String(val).replace(/"/g, '""')}"`;
  const header = ['Reference ID', 'Date', 'Type', 'Title', 'Details', 'Direction', 'Amount (USD)', 'Status'];
  const rows = transactions.map((tx) => [
    getReceiptReference(tx),
    formatTimestamp(tx.createdAt),
    getTransactionTypeLabel(tx.type),
    tx.title,
    tx.subtitle || '',
    tx.direction === 'credit' ? 'Credit' : 'Debit',
    (tx.direction === 'credit' ? tx.amount : -tx.amount).toFixed(2),
    tx.status,
  ]);

  const csv = [header, ...rows].map((row) => row.map(escape).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const dateTag = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `SwiftBank-Statement-${accountNumber || 'Account'}-${dateTag}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      if (current) lines.push(current);
      if (ctx.measureText(word).width > maxWidth) {
        let slice = '';
        for (const ch of word) {
          if (ctx.measureText(slice + ch).width > maxWidth) {
            lines.push(slice);
            slice = ch;
          } else {
            slice += ch;
          }
        }
        current = slice;
      } else {
        current = word;
      }
    }
  }
  if (current) lines.push(current);
  return lines.length > 0 ? lines : [''];
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export async function downloadReceiptPng(
  tx: TransactionRecord,
  profile: UserProfile | null,
  enrichment: ReceiptEnrichment | null,
  landing?: LandingSettings,
): Promise<void> {
  const rows = buildReceiptRows(tx, profile, enrichment);
  const width = 960;
  const cardX = 56;
  const cardW = width - cardX * 2;
  const innerPad = 52;

  // Measure dynamic row heights before rendering
  const measureCanvas = document.createElement('canvas');
  const mctx = measureCanvas.getContext('2d');
  if (!mctx) return;

  mctx.font = '600 22px system-ui, -apple-system, sans-serif';
  const rowMetrics = rows.map((row) => {
    mctx.font = row.mono
      ? '600 20px ui-monospace, SFMono-Regular, monospace'
      : '600 21px system-ui, -apple-system, sans-serif';
    const wrapped = wrapCanvasText(mctx, row.value, cardW - innerPad * 2 - 230);
    const height = Math.max(52, wrapped.length * 28 + 26);
    return { ...row, wrapped, height };
  });

  const rowsTotalHeight = rowMetrics.reduce((sum, r) => sum + r.height, 0);
  const headerH = 196;
  const heroH = 210;
  const footerH = 164;
  const cardH = headerH + heroH + rowsTotalHeight + footerH + 40;
  const totalH = cardH + 112;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = totalH;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Outer canvas background
  ctx.fillStyle = '#E2E8F0';
  ctx.fillRect(0, 0, width, totalH);

  const cardY = 56;

  // Subtle card shadow
  ctx.save();
  ctx.shadowColor = 'rgba(15, 23, 42, 0.14)';
  ctx.shadowBlur = 34;
  ctx.shadowOffsetY = 14;
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 32);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.restore();

  // Clip receipt card
  ctx.save();
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 32);
  ctx.clip();

  // White body fill
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(cardX, cardY, cardW, cardH);

  // Header Navy Gradient
  const grad = ctx.createLinearGradient(cardX, cardY, cardX + cardW, cardY + headerH);
  grad.addColorStop(0, '#0B1324');
  grad.addColorStop(0.55, '#111C33');
  grad.addColorStop(1, '#172554');
  ctx.fillStyle = grad;
  ctx.fillRect(cardX, cardY, cardW, headerH);

  // Subtle top glow
  const glow = ctx.createRadialGradient(cardX + cardW - 60, cardY + 20, 10, cardX + cardW - 60, cardY + 20, 220);
  glow.addColorStop(0, 'rgba(59, 130, 246, 0.25)');
  glow.addColorStop(1, 'rgba(59, 130, 246, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(cardX, cardY, cardW, headerH);

  // Brand emblem box
  const logoX = cardX + innerPad;
  const logoY = cardY + 46;
  drawRoundedRect(ctx, logoX, logoY, 54, 54, 14);
  ctx.fillStyle = '#2563EB';
  ctx.fill();

  // Lightning bolt glyph inside logo box
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.moveTo(logoX + 14, logoY + 34);
  ctx.lineTo(logoX + 27, logoY + 14);
  ctx.lineTo(logoX + 29, logoY + 24);
  ctx.lineTo(logoX + 41, logoY + 20);
  ctx.lineTo(logoX + 28, logoY + 40);
  ctx.lineTo(logoX + 26, logoY + 30);
  ctx.closePath();
  ctx.fill();

  // Brand text
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 30px system-ui, -apple-system, sans-serif';
  ctx.fillText('Swift Bank', logoX + 72, logoY + 30);
  ctx.fillStyle = '#93C5FD';
  ctx.font = '500 18px system-ui, -apple-system, sans-serif';
  ctx.fillText('Transaction Receipt', logoX + 72, logoY + 56);

  // Right receipt badge
  ctx.textAlign = 'right';
  ctx.fillStyle = '#CBD5E1';
  ctx.font = '500 17px system-ui, -apple-system, sans-serif';
  ctx.fillText('Reference', cardX + cardW - innerPad, logoY + 24);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 19px ui-monospace, SFMono-Regular, monospace';
  ctx.fillText(getReceiptReference(tx).slice(0, 20), cardX + cardW - innerPad, logoY + 52);
  ctx.textAlign = 'left';

  // Status Pill in Hero Section
  const heroTop = cardY + headerH;
  const statusPalette: Record<
    TransactionRecord['status'],
    { bg: string; border: string; text: string }
  > = {
    Successful: { bg: '#ECFDF5', border: '#A7F3D0', text: '#047857' },
    Pending: { bg: '#FFFBEB', border: '#FDE68A', text: '#B45309' },
    Processing: { bg: '#EFF6FF', border: '#BFDBFE', text: '#1D4ED8' },
    Failed: { bg: '#FEF2F2', border: '#FECACA', text: '#B91C1C' },
  };
  const pal = statusPalette[tx.status] || statusPalette.Pending;

  ctx.font = '700 19px system-ui, -apple-system, sans-serif';
  const statusText = `Status: ${tx.status}`;
  const pillW = ctx.measureText(statusText).width + 44;
  const pillX = width / 2 - pillW / 2;
  const pillY = heroTop + 34;

  drawRoundedRect(ctx, pillX, pillY, pillW, 42, 21);
  ctx.fillStyle = pal.bg;
  ctx.fill();
  ctx.strokeStyle = pal.border;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = pal.text;
  ctx.fillText(statusText, width / 2, pillY + 28);

  // Hero Amount
  const isCredit = tx.direction === 'credit';
  ctx.fillStyle = isCredit ? '#059669' : '#0F172A';
  ctx.font = '800 58px ui-monospace, SFMono-Regular, monospace';
  ctx.fillText(`${isCredit ? '+' : '-'}${formatCurrency(tx.amount)}`, width / 2, heroTop + 144);

  ctx.fillStyle = '#64748B';
  ctx.font = '500 20px system-ui, -apple-system, sans-serif';
  ctx.fillText(
    isCredit ? 'Amount Credited to Account' : 'Amount Debited from Account',
    width / 2,
    heroTop + 180,
  );
  ctx.textAlign = 'left';

  // Perforated tear-line separator
  const dividerY = heroTop + heroH + 8;
  ctx.save();
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 8]);
  ctx.beginPath();
  ctx.moveTo(cardX + 26, dividerY);
  ctx.lineTo(cardX + cardW - 26, dividerY);
  ctx.stroke();
  ctx.restore();

  // Semicircular notches
  ctx.fillStyle = '#E2E8F0';
  ctx.beginPath();
  ctx.arc(cardX, dividerY, 16, -Math.PI / 2, Math.PI / 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cardX + cardW, dividerY, 16, Math.PI / 2, (Math.PI * 3) / 2);
  ctx.fill();

  // Detail Rows
  let curY = dividerY + 30;
  rowMetrics.forEach((row, idx) => {
    if (idx > 0) {
      ctx.strokeStyle = '#F1F5F9';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(cardX + innerPad, curY);
      ctx.lineTo(cardX + cardW - innerPad, curY);
      ctx.stroke();
    }

    ctx.fillStyle = '#64748B';
    ctx.font = '500 20px system-ui, -apple-system, sans-serif';
    ctx.fillText(row.label, cardX + innerPad, curY + 34);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#0F172A';
    ctx.font = row.mono
      ? '600 20px ui-monospace, SFMono-Regular, monospace'
      : '600 21px system-ui, -apple-system, sans-serif';

    row.wrapped.forEach((line, lineIdx) => {
      ctx.fillText(line, cardX + cardW - innerPad, curY + 34 + lineIdx * 28);
    });
    ctx.textAlign = 'left';

    curY += row.height;
  });

  // Footer band inside card
  const footY = curY + 18;
  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(cardX, footY, cardW, cardY + cardH - footY);

  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(cardX, footY);
  ctx.lineTo(cardX + cardW, footY);
  ctx.stroke();

  // Geometric verification bars (left)
  const barX = cardX + innerPad;
  const barY = footY + 34;
  const barWidths = [4, 2, 6, 3, 2, 5, 2, 4, 6, 2, 3, 5, 2, 4, 2, 6, 3, 2, 4];
  let bx = barX;
  ctx.fillStyle = '#0F172A';
  barWidths.forEach((bw, idx) => {
    if (idx % 2 === 0) {
      ctx.fillRect(bx, barY, bw * 1.8, 36);
    }
    bx += bw * 2.4 + 2;
  });

  ctx.fillStyle = '#475569';
  ctx.font = '600 18px system-ui, -apple-system, sans-serif';
  ctx.fillText('Swift Bank Digital Banking', barX, barY + 62);
  ctx.fillStyle = '#64748B';
  ctx.font = '400 16px system-ui, -apple-system, sans-serif';
  ctx.fillText(
    `${landing?.contactAddress || '1251 Avenue of the Americas, New York, NY'} · ${
      landing?.contactEmail || 'support@xyz.com'
    }`,
    barX,
    barY + 88,
  );

  ctx.textAlign = 'right';
  ctx.fillStyle = '#64748B';
  ctx.font = '500 16px system-ui, -apple-system, sans-serif';
  ctx.fillText('Electronic Receipt', cardX + cardW - innerPad, barY + 24);
  ctx.textAlign = 'left';

  ctx.restore();

  const fileName = `SwiftBank-Receipt-${getReceiptReference(tx).slice(0, 24)}.png`;

  await new Promise<void>((resolve) => {
    canvas.toBlob((blob) => {
      if (blob) {
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = fileName;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
      } else {
        const url = canvas.toDataURL('image/png');
        const link = document.createElement('a');
        link.href = url;
        link.download = fileName;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      }
      resolve();
    }, 'image/png');
  });
}
