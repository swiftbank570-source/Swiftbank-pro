import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Printer,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useSettings } from '../context/SettingsContext';
import { formatCurrency } from '../lib/crypto';
import {
  buildReceiptRows,
  buildReceiptText,
  downloadReceiptPng,
  fetchReceiptEnrichment,
  getReceiptReference,
  type ReceiptEnrichment,
} from '../lib/receipt';
import type { TransactionRecord } from '../types/banking';
import { SwiftLogo } from './SwiftLogo';
import { TransactionStatusBadge } from './TransactionStatusBadge';

interface TransactionReceiptModalProps {
  transaction: TransactionRecord | null;
  onClose: () => void;
}

export function TransactionReceiptModal({
  transaction,
  onClose,
}: TransactionReceiptModalProps) {
  const { profile } = useAuth();
  const { landing } = useSettings();
  const [enrichment, setEnrichment] = useState<ReceiptEnrichment | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [copiedRef, setCopiedRef] = useState(false);
  const [copiedFull, setCopiedFull] = useState(false);

  useEffect(() => {
    if (!transaction) {
      setEnrichment(null);
      return;
    }
    let active = true;
    fetchReceiptEnrichment(transaction).then((res) => {
      if (active) setEnrichment(res);
    });
    return () => {
      active = false;
    };
  }, [transaction]);

  useEffect(() => {
    if (!transaction) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [transaction, onClose]);

  const rows = useMemo(() => {
    if (!transaction) return [];
    return buildReceiptRows(transaction, profile, enrichment);
  }, [transaction, profile, enrichment]);

  if (!transaction) return null;

  const isCredit = transaction.direction === 'credit';
  const refCode = getReceiptReference(transaction);

  const handleDownloadPng = async () => {
    setDownloading(true);
    try {
      await downloadReceiptPng(transaction, profile, enrichment, landing);
    } finally {
      setDownloading(false);
    }
  };

  const handleCopyRef = async () => {
    try {
      await navigator.clipboard.writeText(refCode);
      setCopiedRef(true);
      setTimeout(() => setCopiedRef(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleCopyReceipt = async () => {
    try {
      await navigator.clipboard.writeText(
        buildReceiptText(transaction, profile, enrichment, landing),
      );
      setCopiedFull(true);
      setTimeout(() => setCopiedFull(false), 1800);
    } catch {
      // ignore
    }
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/65 backdrop-blur-sm sm:p-4 overflow-y-auto print:static print:bg-transparent print:p-0"
      role="dialog"
      aria-modal="true"
      aria-labelledby="receipt-modal-title"
      onClick={onClose}
    >
      <div
        id="swift-receipt-print-area"
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-md max-h-[92vh] sm:max-h-[90vh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden print:max-h-none print:shadow-none print:border-slate-300 print:bg-white print:text-slate-900"
      >
        {/* Top Navy Banking Header */}
        <div className="bg-gradient-to-br from-[#0b1324] via-[#111c33] to-[#172554] text-white px-5 pt-4 pb-5 shrink-0 relative">
          <div className="sm:hidden w-10 h-1 rounded-full bg-white/25 mx-auto mb-3 print:hidden" />
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <SwiftLogo size="sm" inverted />
              <p
                id="receipt-modal-title"
                className="text-xs text-blue-200/90 mt-1 font-medium"
              >
                Transaction Receipt
              </p>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close receipt"
              className="min-w-[40px] min-h-[40px] rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors shrink-0 print:hidden"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Ticket Body */}
        <div className="flex-1 overflow-y-auto print:overflow-visible">
          {/* Amount & Status Summary */}
          <div className="px-5 py-6 text-center bg-white dark:bg-slate-900 print:bg-white">
            <div className="inline-flex items-center justify-center px-3 py-1 rounded-full bg-slate-100 dark:bg-slate-800 print:bg-slate-100">
              <TransactionStatusBadge status={transaction.status} />
            </div>

            <p
              className={`mt-3 font-display text-3xl sm:text-4xl font-bold font-mono-num tracking-tight ${
                isCredit
                  ? 'text-emerald-600 dark:text-emerald-400 print:text-emerald-700'
                  : 'text-slate-900 dark:text-white print:text-slate-900'
              }`}
            >
              {isCredit ? '+' : '-'}
              {formatCurrency(transaction.amount)}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {isCredit ? 'Amount credited to account' : 'Amount debited from account'}
            </p>
          </div>

          {/* Perforated Banking Receipt Tear Line */}
          <div className="relative flex items-center" aria-hidden="true">
            <div className="w-3.5 h-7 rounded-r-full bg-slate-200 dark:bg-slate-950/90 border-y border-r border-slate-200 dark:border-slate-800 -ml-px shrink-0 print:bg-white" />
            <div className="flex-1 border-t-2 border-dashed border-slate-200 dark:border-slate-700 mx-2" />
            <div className="w-3.5 h-7 rounded-l-full bg-slate-200 dark:bg-slate-950/90 border-y border-l border-slate-200 dark:border-slate-800 -mr-px shrink-0 print:bg-white" />
          </div>

          {/* Structured Key-Value Ledger Rows */}
          <div className="px-5 py-4 divide-y divide-slate-100 dark:divide-slate-800/80">
            {rows.map((row) => (
              <div
                key={row.label}
                className="py-3 flex items-start justify-between gap-4 text-xs sm:text-sm"
              >
                <span className="text-slate-500 dark:text-slate-400 shrink-0">
                  {row.label}
                </span>
                <span
                  className={`text-right font-semibold text-slate-900 dark:text-slate-100 min-w-0 break-words print:text-slate-900 ${
                    row.mono ? 'font-mono-num text-xs sm:text-[13px]' : ''
                  }`}
                >
                  {row.value}
                </span>
              </div>
            ))}
          </div>

          {/* Verification Stamp & Barcode Footer */}
          <div className="mx-5 mb-5 mt-1 p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-3 print:bg-slate-50 print:border-slate-200">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200 print:text-slate-800">
                <ShieldCheck className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                <span>Verified Record</span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                {landing.contactEmail || 'support@xyz.com'} · Electronic Receipt
              </p>
            </div>

            {/* Clean Vector Receipt Barcode */}
            <svg
              viewBox="0 0 88 28"
              className="w-20 h-7 text-slate-800 dark:text-slate-200 shrink-0 print:text-slate-900"
              aria-hidden="true"
            >
              <rect x="0" y="2" width="3" height="24" fill="currentColor" />
              <rect x="5" y="2" width="1.5" height="24" fill="currentColor" />
              <rect x="9" y="2" width="4" height="24" fill="currentColor" />
              <rect x="16" y="2" width="2" height="24" fill="currentColor" />
              <rect x="21" y="2" width="1.5" height="24" fill="currentColor" />
              <rect x="25" y="2" width="3.5" height="24" fill="currentColor" />
              <rect x="31" y="2" width="2" height="24" fill="currentColor" />
              <rect x="36" y="2" width="4" height="24" fill="currentColor" />
              <rect x="43" y="2" width="1.5" height="24" fill="currentColor" />
              <rect x="47" y="2" width="3" height="24" fill="currentColor" />
              <rect x="53" y="2" width="2" height="24" fill="currentColor" />
              <rect x="58" y="2" width="4" height="24" fill="currentColor" />
              <rect x="65" y="2" width="1.5" height="24" fill="currentColor" />
              <rect x="69" y="2" width="3" height="24" fill="currentColor" />
              <rect x="75" y="2" width="2" height="24" fill="currentColor" />
              <rect x="80" y="2" width="3.5" height="24" fill="currentColor" />
              <rect x="86" y="2" width="2" height="24" fill="currentColor" />
            </svg>
          </div>
        </div>

        {/* Sticky Bottom Receipt Actions */}
        <div className="p-4 sm:px-5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-900/95 shrink-0 space-y-2.5 print:hidden">
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handleDownloadPng}
              disabled={downloading}
              className="min-h-[46px] px-3.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
            >
              <Download className="w-4 h-4 shrink-0" />
              <span>{downloading ? 'Saving...' : 'Download Image'}</span>
            </button>

            <button
              type="button"
              onClick={handlePrint}
              className="min-h-[46px] px-3.5 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-slate-800 dark:hover:bg-slate-700 text-white text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
            >
              <Printer className="w-4 h-4 shrink-0" />
              <span>Print / PDF</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handleCopyRef}
              className="min-h-[40px] px-3 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-medium flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
            >
              {copiedRef ? (
                <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
              ) : (
                <Copy className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>{copiedRef ? 'Reference Copied' : 'Copy Reference'}</span>
            </button>

            <button
              type="button"
              onClick={handleCopyReceipt}
              className="min-h-[40px] px-3 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-medium flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
            >
              {copiedFull ? (
                <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
              ) : (
                <Copy className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>{copiedFull ? 'Summary Copied' : 'Copy Receipt Text'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
